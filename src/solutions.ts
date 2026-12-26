import type { Chess } from 'chess.js'
import { analyseAt } from './analysis'
import { search, type SearchResult } from './desk'
import { apply, positionKey, replay } from './match'

export type Solution = {
  kind: 'line' | 'mate' | 'alternative' | 'different' | 'unverified'
  // Entire playable variation, including the prefix already played. On a
  // mismatch this stays at the last verified line, never an untested guess.
  line: string[]
}

type Outcome = Solution | Promise<Solution>

// A second solution to mate in two must work against EVERY legal defence.
// For a frozen prediction we also check that the stated defence was forced
// to allow mate, rather than crediting a cooperative reply.
function mateAfterEveryReply(board: Chess, preferred?: string) {
  let pair: string[] | undefined
  for (const san of board.moves()) {
    const reply = board.move(san)
    const mate = !board.isDraw() && board.moves().find((s) => s.endsWith('#'))
    if (!mate) return
    if (!pair || reply.lan === preferred) {
      pair = [reply.lan, board.move(mate).lan]
      board.undo()
    }
    board.undo()
  }
  return pair
}

const depth = 12
const budget = 850
const minimumDepth = 10
const winning = 150
const margin = 35
type Decision = 'alternative' | 'different' | 'unverified'

// Both engine bridges report White's score. Compare from the learner's
// perspective, reversing which score is desirable for a predicted defence.
function compare(
  best: SearchResult,
  played: SearchResult,
  sign: number,
  learner: boolean,
  mateTask: boolean,
  remaining: number,
): Decision {
  if (best.depth !== played.depth || !(best.depth >= minimumDepth)) return 'unverified'
  for (const r of [best, played]) {
    const score = r.cp ?? r.mate
    if (!Number.isInteger(score) || (r.cp != null && r.mate != null) || r.mate === 0) return 'unverified'
  }
  const bestMate = (best.mate ?? 0) * sign
  const mate = (played.mate ?? 0) * sign
  if (mate < 0) return learner && bestMate >= 0 ? 'different' : 'unverified'
  if (mate > 0) {
    if (!learner && (bestMate <= 0 || mate < bestMate)) return 'different'
    if (mateTask && 2 * mate - Number(learner) > remaining) return 'different'
    return 'alternative'
  }
  if (bestMate > 0) return learner ? 'different' : 'unverified'
  if (best.cp == null || played.cp == null) return 'unverified'
  const top = best.cp * sign
  const actual = played.cp * sign
  const loss = learner ? top - actual : actual - top
  if (loss > margin) return 'different'
  // A close draw, uncertain defence or disagreement between the two
  // searches is not enough evidence to mark the learner right or wrong.
  if (loss < -margin || Math.min(top, actual) < winning || mateTask) return 'unverified'
  return 'alternative'
}

// Never splice the old example onto another board. A transposition includes
// the side to move, castling rights and legal en passant rights. Replay from
// the original FEN throughout so draw claims still use the actual history.
function continuation(
  fen: string,
  target: string[],
  moves: string[],
  played: SearchResult,
  mateTask: boolean,
) {
  const line = [...moves]
  const board = replay(fen, moves).board
  const example = replay(fen, moves).board
  const pv = played.pv
  let rejoined = false
  for (let i = moves.length; i < target.length; i++) {
    const next = rejoined ? target[i] : pv[i - moves.length]
    if (!next) return
    apply(board, next)
    line.push(next)
    if (board.isCheckmate()) {
      if (
        line.length % 2 === 1 &&
        played.mate &&
        Math.ceil((line.length - moves.length) / 2) === Math.abs(played.mate)
      )
        return line
      return
    }
    if (board.isDraw()) return
    if (!rejoined) {
      apply(example, target[i])
      rejoined = positionKey(board.fen()) === positionKey(example.fen())
    }
  }
  if (!mateTask && (!played.mate || Math.abs(played.mate) > Math.ceil((target.length - moves.length) / 2)))
    return line
}

async function evaluate(
  fen: string,
  target: string[],
  moves: string[],
  u: string,
  mateTask: boolean,
  signal: AbortSignal,
  run: typeof search,
): Promise<Solution> {
  const uncertain: Solution = { kind: 'unverified', line: target }
  try {
    const i = moves.length
    // Reuse Review's serial, same-root analysis and depth alignment. Desktop
    // and phone each have one engine, so parallel requests cancel each other.
    const bounded: typeof search = (root, path, n = depth, _, skill, abort, forced) =>
      run(root, path, Math.min(n, depth), budget, skill, abort, forced)
    const { candidate, actual } = await analyseAt(bounded, fen, [...moves, u], i, true, signal)
    if (signal.aborted || !candidate || !actual || actual.best !== u) return uncertain
    const verdict = compare(
      candidate,
      actual,
      fen.split(' ')[1] === 'w' ? 1 : -1,
      i % 2 === 0,
      mateTask,
      target.length - i,
    )
    if (verdict !== 'alternative') return { kind: verdict, line: target }
    const line = continuation(fen, target, moves, actual, mateTask)
    return line ? { kind: 'alternative', line } : uncertain
  } catch {
    return uncertain
  }
}

// Call only with the active, already verified target and a legal move. The
// usual path and immediate mates never start an engine or delay a reply.
export function checkMove(
  fen: string,
  target: string[],
  moves: string[],
  u: string,
  signal?: AbortSignal,
  run: typeof search = search,
): Outcome {
  const i = moves.length
  const different: Solution = { kind: 'different', line: target }
  const uncertain: Solution = { kind: 'unverified', line: target }
  if (signal?.aborted) return uncertain
  if (i >= target.length || target.length % 2 !== 1 || moves.some((m, j) => m !== target[j])) return different
  if (u === target[i]) return { kind: 'line', line: target }
  const learner = i % 2 === 0
  const remaining = target.length - i
  try {
    const board = replay(fen, moves).board
    if (board.isGameOver()) return different
    apply(board, u)
    if (board.isCheckmate()) return learner ? { kind: 'mate', line: [...moves, u] } : different
    const goal = replay(fen, target).board
    const mateTask = goal.isCheckmate()
    if (mateTask && remaining === 1) return different
    if (board.isDraw()) {
      if (learner && goal.isDraw() && !mateTask) return { kind: 'alternative', line: [...moves, u] }
      return mateTask ? different : uncertain
    }
    if (learner && remaining >= 3 && ((mateTask && remaining === 3) || board.isCheck())) {
      const pair = mateAfterEveryReply(board)
      if (pair) return { kind: 'alternative', line: [...moves, u, ...pair] }
      if (mateTask && remaining === 3) return different
    }
    if (!learner && mateTask && remaining === 2) {
      board.undo()
      const pair = mateAfterEveryReply(board, u)
      if (pair) return { kind: 'alternative', line: [...moves, ...pair] }
    }
    return evaluate(fen, target, moves, u, mateTask, signal ?? new AbortController().signal, run)
  } catch {
    return different
  }
}

// Frozen mode records both sides without giving hints. Check each divergence
// only on submission. A later mate cannot erase an earlier refutable move.
export function checkPrediction(
  fen: string,
  target: string[],
  moves: string[],
  signal?: AbortSignal,
  run: typeof search = search,
): Outcome {
  function compareLine(result: Solution): Outcome {
    if (result.kind === 'different' || result.kind === 'unverified') return result
    const i = moves.findIndex((m, j) => m !== result.line[j])
    if (i < 0) return result
    const checked = checkMove(fen, result.line, moves.slice(0, i), moves[i], signal, run)
    return checked instanceof Promise ? checked.then(compareLine) : compareLine(checked)
  }
  return compareLine({ kind: 'line', line: target })
}
