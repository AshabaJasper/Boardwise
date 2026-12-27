import { Chess } from 'chess.js'
import { apply, levels, positionKey, terminal, type Game } from './match'
import { checkPosition } from './notation'

// The cloud archive is a recent window. Never apply these limits to the
// player's own saved history. Leave room in the same record for training.
export const gameLimit = 100
export const gameByteLimit = 500_000
const plyLimit = 2048
const resultCodes = ['1-0', '0-1', '1/2-1/2']
const draws = [
  'Threefold repetition claimed',
  '50-move draw claimed',
  'Draw by agreement',
  'Time expired with no mating material',
]
const reasons = [
  ...draws,
  'Checkmate',
  'Stalemate',
  'Insufficient material',
  'Fivefold repetition',
  '75-move rule',
  'White resigned',
  'Black resigned',
  'White ran out of time',
  'Black ran out of time',
]

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid Boardwise game archive. Your local games were kept.')
}
function date(at: number) {
  return Number.isSafeInteger(at) && at >= 0 && at <= 8_640_000_000_000_000
}
// Move times come from performance.now() and can have fractional milliseconds.
function elapsed(ms: number) {
  return Number.isFinite(ms) && ms >= 0 && ms <= Number.MAX_SAFE_INTEGER
}
function order(a: Game, b: Game) {
  return a.at - b.at || (a.id === b.id ? 0 : a.id < b.id ? -1 : 1)
}

// Never spread an untrusted game. PGN headers, studies, notes, device state
// and arbitrary termination text have no place in a paired game record.
function fields(raw: unknown): Game {
  check(raw && typeof raw === 'object' && Object.getPrototypeOf(raw) === Object.prototype)
  const { id, fen, moves, times, base, inc, side, mode, level, autoFlip, at, result, reason, pending } =
    raw as Game
  check(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id) && !(id in Object.prototype))
  check(typeof fen === 'string' && fen.length < 120 && /^[\x21-\x7e]+(?: [\x21-\x7e]+){5}$/.test(fen))
  check(
    Array.isArray(moves) && moves.length <= plyLimit && Array.isArray(times) && times.length === moves.length,
  )
  for (const u of moves) check(typeof u === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))
  for (const ms of times) check(elapsed(ms))
  check(pending === undefined || elapsed(pending))
  check(Number.isSafeInteger(base) && base >= 0 && base <= 240 * 60000)
  check(Number.isSafeInteger(inc) && inc >= 0 && inc <= 300000)
  check(side === 'w' || side === 'b')
  check(mode === 'cousin' || mode === 'friendly' || mode === 'quiet')
  check(level === 'Strong' || levels.some((l) => l === level))
  check(typeof autoFlip === 'boolean' && date(at) && result && resultCodes.includes(result))
  return {
    id,
    fen,
    moves: [...moves],
    times: [...times],
    base,
    inc,
    side,
    mode,
    level,
    autoFlip,
    at,
    result,
    ...(reason && reasons.includes(reason) ? { reason } : {}),
    ...(pending !== undefined ? { pending } : {}),
  }
}

// The same finished games are projected on every lesson edit and received
// repeatedly on other devices. Reuse a validated line only on an exact match.
const checked = new Set<string>()
function validate(game: Game) {
  const line = JSON.stringify([game.fen, game.moves, game.result, game.reason])
  if (checked.has(line)) return
  const board = new Chess(checkPosition(game.fen))
  const counts = new Map([[positionKey(board.fen()), 1]])
  let end = terminal(board, 1)
  check(!end)
  for (const move of game.moves) {
    check(!end)
    const key = positionKey(apply(board, move).after)
    const count = (counts.get(key) || 0) + 1
    counts.set(key, count)
    end = terminal(board, count)
  }
  if (end) {
    check(end.result === game.result && (!game.reason || end.reason === game.reason))
  } else if (game.reason) {
    // A claimed draw can be made by announcing the next move. That move
    // isn't appended to the actual game, so it may still be a live position.
    if (game.reason.startsWith('White ')) check(game.result === '0-1')
    else if (game.reason.startsWith('Black ')) check(game.result === '1-0')
    else check(game.result === '1/2-1/2' && draws.includes(game.reason))
  }
  if (checked.size >= gameLimit * 2) checked.delete(checked.values().next().value!)
  checked.add(line)
}

function fromLocal(value: Game) {
  try {
    const game = fields(value)
    validate(game)
    return game
  } catch {
    // A partial local record stays on this device without blocking sync.
    return undefined
  }
}

function winner(a: Game, b: Game) {
  if (a.at !== b.at) return a.at > b.at ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

// Validated records contain only ASCII. Counting JSON characters also
// accounts for the decimal clock values, array delimiters and commas.
export function mergeGames(a: Game[] = [], b: Game[] = [], bytes = gameByteLimit): Game[] {
  const byId = new Map<string, Game>()
  for (const g of [...a, ...b]) {
    const old = byId.get(g.id)
    byId.set(g.id, old ? winner(old, g) : g)
  }
  const games = [...byId.values()].sort(order).slice(-gameLimit)
  let left = Math.min(bytes, gameByteLimit) - 2
  for (let i = games.length - 1; i >= 0; --i) {
    left -= JSON.stringify(games[i]).length + (i === games.length - 1 ? 0 : 1)
    if (left < 0) return games.slice(i + 1)
  }
  return games
}

export function captureGames(local: Game[] = [], bytes = gameByteLimit): Game[] {
  const recent = local.filter((g) => g?.result && date(g.at) && typeof g.id === 'string').sort(order)
  const rows = new Map<string, Game>()
  for (let i = recent.length - 1; i >= 0; i--) {
    const value = recent[i]
    const old = rows.get(value.id)
    if (rows.size >= gameLimit && !old) break
    if (old && old.at > value.at) continue
    const game = fromLocal(value)
    if (game) rows.set(game.id, old ? winner(old, game) : game)
  }
  return mergeGames([...rows.values()], [], bytes)
}

export function parseGames(raw: unknown): Game[] {
  if (raw === undefined) return []
  check(Array.isArray(raw) && raw.length <= gameLimit)
  const games = raw.map(fields)
  check(JSON.stringify(games).length <= gameByteLimit)
  for (const game of games) validate(game)
  return mergeGames(games)
}

export function applyGames(local: Game[], incoming: Game[] = []): Game[] {
  if (!incoming.length) return local
  const positions = new Map(local.map((g, i) => [g?.id, i]))
  const combined = [...local]
  let changed = false
  for (const game of incoming) {
    const i = positions.get(game.id)
    if (i === undefined) {
      positions.set(game.id, combined.length)
      combined.push(game)
      changed = true
    } else {
      // Preserve local metadata and references on an equal game. A bad
      // legacy row is left alone, even when it shares a synced identifier.
      const old = fromLocal(combined[i])
      if (!old || winner(old, game) === old) continue
      const { reason: _reason, pending: _pending, ...rest } = combined[i]
      combined[i] = { ...rest, ...game }
      changed = true
    }
  }
  if (!changed) return local
  return combined.sort((a, b) => {
    if (!date(a?.at)) return !date(b?.at) ? 0 : -1
    return !date(b?.at) ? 1 : order(a, b)
  })
}
