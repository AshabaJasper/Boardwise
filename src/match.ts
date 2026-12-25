import { Chess, DEFAULT_POSITION, type Color, type Move } from 'chess.js'

export type Result = '1-0' | '0-1' | '1/2-1/2'
export type Mode = 'friendly' | 'quiet' | 'cousin'
export const levels = ['Easy', 'Casual', 'Club', 'Hard', 'Expert', 'Grandmaster'] as const
export type Opponent = (typeof levels)[number]
// Keep the previous Strong search settings for saved games and rematches.
export type Level = Opponent | 'Strong'
// Search limits by depth, milliseconds and Stockfish Skill Level. The live
// clock and the desktop battery setting can shorten the time per move.
export const budgets = {
  Casual: [7, 300, 2],
  Club: [12, 750, 10],
  Hard: [15, 1300, 14],
  Expert: [19, 2200, 18],
  Grandmaster: [99, 4200, 20],
  Strong: [19, 2200, 20],
} as const

export type Game = {
  id: string
  fen: string
  moves: string[]
  times: number[]
  base: number
  inc: number
  side: Color
  mode: Mode
  level: Level
  autoFlip: boolean
  at: number
  result?: Result
  reason?: string
  pending?: number
}
export type Settings = Pick<Game, 'base' | 'inc' | 'side' | 'mode' | 'level' | 'autoFlip'>
export const defaults: Settings = {
  base: 0,
  inc: 0,
  side: 'w',
  mode: 'friendly',
  level: 'Easy',
  autoFlip: true,
}
export const names = { w: 'White', b: 'Black' }
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
export const winner = (c: Color): Result => (c === 'w' ? '1-0' : '0-1')
export function startGame(fen = DEFAULT_POSITION, settings: Settings = defaults): Game {
  const board = new Chess(fen)
  if (terminal(board, 1)) throw Error('This position is over. Step back before playing from here.')
  const { base, inc, side, mode, level, autoFlip } = settings
  return {
    base,
    inc,
    side,
    mode,
    level,
    autoFlip,
    fen,
    id: crypto.randomUUID(),
    at: Date.now(),
    moves: [],
    times: [],
    pending: 0,
  }
}
export function apply(board: Chess, u: string) {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) throw Error('Invalid move format.')
  const m = board.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  if (m.lan !== u) throw Error('Invalid promotion.')
  return m
}
// Include only legal en passant captures. An uncapturable target does not change repetition.
export const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
export function replay(fen: string, moves: string[], cursor = moves.length) {
  const board = new Chess(fen)
  const counts = new Map<string, number>([[positionKey(board.fen()), 1]])
  for (const u of moves.slice(0, cursor)) {
    const key = positionKey(apply(board, u).after)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return { board, counts, count: counts.get(positionKey(board.fen())) || 1 }
}
const drawn = (reason: string) => ({ result: '1/2-1/2' as Result, reason })
export function claim(board: Chess, count: number) {
  if (count >= 3) return drawn('Threefold repetition claimed')
  if (board.isDrawByFiftyMoves()) return drawn('50-move draw claimed')
}
export function terminal(board: Chess, count: number) {
  if (board.isCheckmate()) return { result: winner(other(board.turn())), reason: 'Checkmate' }
  if (board.isStalemate()) return drawn('Stalemate')
  if (board.isInsufficientMaterial()) return drawn('Insufficient material')
  if (count >= 5) return drawn('Fivefold repetition')
  if (+board.fen().split(' ')[4] >= 150) return drawn('75-move rule')
}
// Covers bare kings and standard insufficient material. Fortresses and other exceptional
// dead positions still need human adjudication. A possible helpmate counts on flag fall.
export function flag(board: Chess) {
  const side = other(board.turn())
  const pieces = board
    .board()
    .flat()
    .filter((p) => !!p && p.color === side && p.type !== 'k')
  if (!pieces.length || board.isInsufficientMaterial()) return drawn('Time expired with no mating material')
  return { result: winner(side), reason: names[board.turn()] + ' ran out of time' }
}
export function sideAt(g: Game, ply: number): Color {
  return (g.fen.split(' ')[1] === 'w') === (ply % 2 === 0) ? 'w' : 'b'
}
export function clock(g: Game, elapsed = 0) {
  const remaining = { w: g.base, b: g.base }
  if (!g.base) return remaining
  g.times.forEach((time, i) => {
    remaining[sideAt(g, i)] += g.inc - time
  })
  remaining[sideAt(g, g.moves.length)] -= (g.pending || 0) + elapsed
  return remaining
}
export function finish(g: Game, outcome: { result: Result; reason: string }): Game {
  return { ...g, ...outcome, at: Date.now() }
}
export function advance(g: Game, uci: string, elapsed: number): Game {
  if (g.result) throw Error('Game is over.')
  const { board, counts } = replay(g.fen, g.moves)
  if (g.base && clock(g, elapsed)[board.turn()] <= 0)
    return finish({ ...g, pending: (g.pending || 0) + elapsed }, flag(board))
  const key = positionKey(apply(board, uci).after)
  const end = terminal(board, (counts.get(key) || 0) + 1)
  const next = { ...g, moves: [...g.moves, uci], times: [...g.times, elapsed + (g.pending || 0)], pending: 0 }
  return end ? finish(next, end) : next
}
export function undo(g: Game): Game {
  if (g.mode !== 'friendly' || g.result) return g
  const i = g.moves.length - (sideAt(g, g.moves.length) === g.side ? 2 : 1)
  if (i < 0) return g
  return { ...g, moves: g.moves.slice(0, i), times: g.times.slice(0, i), pending: 0 }
}
export function timeLabel(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 12 }
// A one-turn novice: values captures and active moves, occasionally misses threats.
export function novice(board: Chess, random = Math.random) {
  const rated = board
    .moves({ verbose: true })
    .map((m: Move) => {
      const active = ['c3', 'f3', 'c6', 'f6', 'd5', 'd4', 'e4', 'e5'].includes(m.to)
      let score =
        (m.captured ? values[m.captured] * 1.25 : 0) +
        (m.promotion ? values[m.promotion] : 0) +
        (active ? 1 : 0) +
        (m.isKingsideCastle() || m.isQueensideCastle() ? 2 : 0) +
        (m.san.endsWith('#') ? 15 : m.san.endsWith('+') ? 0.7 : 0)
      if (board.moveNumber() < 7 && !m.captured && /[qrk]/.test(m.piece)) score -= 1
      if (board.isAttacked(m.to, other(m.color)) && !board.isAttacked(m.to, m.color))
        score -= values[m.piece] * 0.65
      return { uci: m.lan, score: score + random() * 2.5 }
    })
    .sort((a, b) => b.score - a.score)
  if (!rated.length) throw Error('No moves remain.')
  return rated[Math.floor(random() ** 2 * Math.min(5, rated.length))].uci
}
export function gamePgn(g: Game) {
  const b = replay(g.fen, g.moves).board
  b.setHeader('Event', g.mode === 'cousin' ? 'Boardwise • Same laptop' : 'Boardwise • Practice')
  const rival = g.mode === 'cousin' ? 'Cousin' : 'Computer (' + g.level + ')'
  b.setHeader('White', g.side === 'w' ? 'Player' : rival)
  b.setHeader('Black', g.side === 'b' ? 'Player' : rival)
  b.setHeader('TimeControl', g.base ? g.base / 1000 + '+' + g.inc / 1000 : '-')
  b.setHeader('Result', g.result || '*')
  const date = new Date(g.at)
  b.setHeader(
    'Date',
    [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('.'),
  )
  return b.pgn()
}
