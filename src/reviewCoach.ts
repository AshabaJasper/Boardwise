import { Chess, type Color } from 'chess.js'
import { analyseAt, compare, priorities, type Finding } from './analysis'
import type { search, SearchResult } from './desk'
import { apply, positionKey, replay, terminal } from './match'

type Retry = { kind: 'solved' | 'again' | 'uncertain'; reply?: string }

// A time limit can leave a move without its score, or only a shallow guess.
// In particular, a missing score is not evidence that a forced mate was avoided.
function scored(result: SearchResult) {
  return (
    result.depth >= 6 &&
    result.pv[0] === result.best &&
    (result.mate == null
      ? Number.isInteger(result.cp)
      : result.cp == null && Number.isInteger(result.mate) && result.mate !== 0)
  )
}

export function comparable({ candidate, actual, move }: Finding) {
  return (
    candidate &&
    actual &&
    move === actual.best &&
    candidate.depth === actual.depth &&
    scored(candidate) &&
    scored(actual)
  )
}

export async function scanGame(
  run: typeof search,
  fen: string,
  moves: string[],
  side: Color,
  signal: AbortSignal,
  progress: (checked: number, total: number) => void,
): Promise<Finding[]> {
  signal.throwIfAborted()
  const board = new Chess(fen)
  const seen = new Map<string, number>()
  const turns: number[] = []
  for (let i = 0; i < moves.length; i++) {
    const key = positionKey(board.fen())
    const count = (seen.get(key) ?? 0) + 1
    seen.set(key, count)
    if (terminal(board, count)) break
    if (board.turn() === side) turns.push(i)
    apply(board, moves[i])
  }
  // One worker is shared with Play and Analysis. Keep searches serial and preserve
  // the original game history in both the unrestricted and played-move searches.
  const quick: typeof search = (root, path, depth, _, skill, abort, forced) =>
    run(root, path, depth, 350, skill, abort, forced)
  const report: Finding[] = []
  progress(0, turns.length)
  for (const i of turns) {
    signal.throwIfAborted()
    const f = await analyseAt(quick, fen, moves, i, false, signal)
    signal.throwIfAborted()
    report.push(
      f.actual && !comparable(f)
        ? { ...f, significance: 0, priority: undefined, label: 'Not enough evidence to compare' }
        : f,
    )
    progress(report.length, turns.length)
  }
  signal.throwIfAborted()
  return report
}

// Pick the biggest swings first, then teach them in the order they happened.
export function reviewTurns(report: Finding[]): Finding[] {
  const chosen = new Map<string, Finding>()
  for (const f of priorities(report).turns) {
    if (!comparable(f) || f.candidate?.best === f.move) continue
    const key = positionKey(f.fen)
    if (!chosen.has(key)) chosen.set(key, f)
    if (chosen.size === 3) break
  }
  return [...chosen.values()].sort((a, b) => a.i - b.i)
}

export async function checkRetry(
  run: typeof search,
  fen: string,
  moves: string[],
  f: Finding,
  uci: string,
  signal: AbortSignal,
): Promise<Retry> {
  const uncertain: Retry = { kind: 'uncertain' }
  signal.throwIfAborted()
  try {
    const { candidate, actual } = f
    if (!candidate || !actual || !f.significance || !comparable(f) || moves[f.i] !== f.move) return uncertain
    const path = moves.slice(0, f.i)
    const { board, counts, count } = replay(fen, path)
    if (board.fen() !== f.fen || board.turn() !== f.side || terminal(board, count)) return uncertain
    const after = apply(board, uci).after
    const end = terminal(board, (counts.get(positionKey(after)) ?? 0) + 1)
    if (end && end.result !== '1/2-1/2') return { kind: 'solved' }

    // Never borrow a reply from a different line. For a new move, ask the engine
    // to play only that move from the same root at the original search depth.
    let attempt: SearchResult
    if (uci === candidate.best) attempt = candidate
    else if (uci === actual.best) attempt = actual
    else if (end) attempt = { best: uci, depth: candidate.depth, cp: 0, pv: [uci] }
    else attempt = await run(fen, path, candidate.depth, 850, 20, signal, uci)
    signal.throwIfAborted()
    const retry = { ...f, move: uci, actual: attempt }
    if (!comparable(retry)) return uncertain
    const kind = compare(retry).significance ? 'again' : 'solved'
    const reply = attempt.pv[1]
    if (!reply || end) return { kind }
    apply(board, reply)
    return { kind, reply }
  } catch {
    signal.throwIfAborted()
    return uncertain
  }
}
