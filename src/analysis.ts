import { Chess, type Color } from 'chess.js'
import type { SearchResult, search } from './desk'
import { apply, replay, terminal } from './match'

export type Finding = {
  i: number
  fen: string
  side: Color
  num: string
  move?: string
  candidate?: SearchResult
  actual?: SearchResult
  label: string
  significance: number
  priority?: string
}
export function evaluation(line: SearchResult) {
  if (line.mate != null) return (line.mate > 0 ? 'White' : 'Black') + ' mates in ' + Math.abs(line.mate)
  if (line.cp == null) return 'Score unavailable'
  const points = Math.round(line.cp / 10) / 10
  return (points > 0 ? '+' : '') + points.toFixed(1) + ' for White'
}
export function san(fen: string, line: string[]) {
  const b = new Chess(fen)
  return line.map((u) => apply(b, u).san)
}
// Replay the punishment on the other board. Only describe a defence if the
// rules actually allow it. A legal escape need not be the best continuation.
export function difference(f: Finding) {
  const { actual, candidate } = f
  if (!actual || !candidate || actual.best === candidate.best) return ''
  const response = actual.pv[1]
  if (!response) return ''
  const played = new Chess(f.fen),
    other = new Chess(f.fen)
  apply(played, actual.best)
  const threat = apply(played, response)
  const better = apply(other, candidate.best)
  if (other.isCheckmate()) return better.san + ' ends the game before the reply.'
  if (!threat.captured && !played.isCheck()) return ''
  const repeat = other.moves({ verbose: true }).find((m) => m.lan === response)
  if (!repeat) {
    if (other.isCheck()) return better.san + ' gives check. ' + threat.san + ' cannot answer it.'
    return 'After ' + better.san + ', ' + threat.san + ' is no longer a legal reply.'
  }
  apply(other, response)
  if (played.isCheckmate() && !other.isCheckmate()) {
    const exits = other.moves()
    if (exits.length)
      return (
        'After ' +
        better.san +
        ', ' +
        repeat.san +
        ' no longer mates. You can answer with ' +
        exits.slice(0, 2).join(' or ') +
        '.'
      )
  }
  if (played.isCheck() && !other.isCheck())
    return 'After ' + better.san + ', ' + repeat.san + ' no longer gives check.'
  if (threat.captured && !repeat.captured) return better.san + ' saves the piece on ' + threat.to + '.'
  if (threat.captured && repeat.captured) {
    const recapture = (b: Chess) => b.moves({ verbose: true }).find((m) => m.to === threat.to && m.captured)
    const now = recapture(other)
    if (now && !recapture(played))
      return 'After ' + better.san + ' and ' + repeat.san + ' you can now recapture with ' + now.san + '.'
  }
  return ''
}
export function alternative(f: Finding) {
  const pv = f.candidate?.pv || []
  if (!pv.length || !f.significance || f.candidate?.best === f.move) return
  const n = Math.min(5, pv.length)
  const moves = pv.slice(0, n % 2 === 0 ? n - 1 : n)
  replay(f.fen, moves)
  return { fen: f.fen, moves, themes: ['personal'] }
}
const attack = 'List all checks first. Draw the king’s exits before choosing a move.'
const defence = 'Before committing, spend one minute finding your opponent’s most forcing check.'
const value = 'Before a capture, count all the attackers and defenders on the landing square.'
const quiet = 'Compare two candidates and write down the best reply to each before moving.'
export function compare(f: Finding): Finding {
  const { actual: a, candidate: b, side, fen } = f
  const result = (label: string, significance = 0, priority?: string) => ({
    ...f,
    label,
    significance,
    priority,
  })
  if (!b) return f
  if (!a) return result('Candidate from this position')
  if (a.best === b.best) return result('Matched this search')
  if (!a.depth || !b.depth || a.depth !== b.depth) return result('Depths differ. Compare lines only.')
  const sign = side === 'w' ? 1 : -1
  const us = (b.mate || 0) * sign,
    them = (a.mate || 0) * sign
  if (us > 0 && them <= 0) return result('A mating line was available', 9, attack)
  if (them < 0 && us >= 0) return result('The reply sets up mate', 10, defence)
  if (us > 0 && them > 0) return result('Both lines lead to mate')
  if (us < 0 && them < 0) return result('Already facing mate')
  if (us || them || a.cp == null || b.cp == null) return result('Uncertain score. Compare lines only.')
  const good = b.cp * sign,
    played = a.cp * sign
  if (good < -550 && played < -550) return result('Already far behind')
  if (good > 550 && played > 550) return result('Both lines still favourable')
  const loss = good - played
  if (loss < 85) return result('No clear swing at this depth')
  const idea = san(fen, b.pv)
  const reply = san(fen, a.pv)[1]
  const rank = 1 + Math.min(6, Math.floor(loss / 100))
  if (idea[0].includes('='))
    return result(
      'A promotion to compare',
      rank,
      'Practise one promotion. Check for stalemate and a knight fork.',
    )
  if (/[+#]/.test(idea[0])) return result('A forcing check to consider', rank, attack)
  if (reply && /[+#]/.test(reply)) return result('A dangerous check in reply', rank, defence)
  if (reply?.includes('x')) return result('A costly capture in reply', rank, value)
  if (idea[0].includes('x')) return result('A capture worth checking', rank, value)
  return result('A quieter alternative', rank, quiet)
}

// Both searches start at the same root with the same history, depth and skill.
// The second limits the root choice to the actual move. If a time cap truncated
// one side we repeat at the lower depth, or suppress the comparison.
export async function analyseAt(
  run: typeof search,
  fen: string,
  moves: string[],
  i: number,
  deep: boolean,
  signal: AbortSignal,
): Promise<Finding> {
  const path = moves.slice(0, i),
    move = moves[i]
  const { board, count } = replay(fen, path)
  const side = board.turn()
  const f: Finding = {
    fen: board.fen(),
    i,
    move,
    side,
    significance: 0,
    label: '',
    num: board.moveNumber() + (side === 'w' ? '.' : '…'),
  }
  const end = terminal(board, count)
  if (end) return { ...f, label: end.reason }
  if (board.moves().length === 1 && move) return { ...f, label: 'Only legal move' }
  const ms = deep ? 3200 : 1000
  async function send(depth: number, forced?: string) {
    signal.throwIfAborted()
    const r = await run(fen, path, depth, ms, 20, signal, forced)
    signal.throwIfAborted()
    if (r.pv[0] !== r.best || (forced && r.best !== forced)) throw Error('Search returned a different move.')
    replay(f.fen, r.pv)
    return r
  }
  let candidate = await send(deep ? 15 : 9)
  if (!move) return compare({ ...f, candidate })
  let actual = candidate.best === move ? candidate : await send(candidate.depth || 1, move)
  const lower = Math.min(candidate.depth, actual.depth)
  if (lower > 0 && actual.depth !== candidate.depth) {
    if (actual.depth > lower) actual = await send(lower, move)
    if (candidate.depth > lower) candidate = await send(lower)
  }
  return compare({ ...f, candidate, actual })
}
export function priorities(report: Finding[], side?: Color) {
  const mine = side ? report.filter((f) => f.side === side) : report
  const turns = mine.filter((f) => f.significance).sort((a, b) => b.significance - a.significance)
  const counts = new Map<string, number>()
  for (const f of turns) if (f.priority) counts.set(f.priority, (counts.get(f.priority) || 0) + 1)
  const [first] = [...counts].sort((a, b) => b[1] - a[1])
  return { turns, priority: first?.[0] || quiet, count: first?.[1] || 0, sample: mine.length }
}
