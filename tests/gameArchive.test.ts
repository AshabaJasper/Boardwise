import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_POSITION } from 'chess.js'
import { advance, clock, defaults, finish, gamePgn, replay, startGame, type Game } from '../src/match'
import {
  applyGames,
  captureGames,
  gameByteLimit,
  gameLimit,
  mergeGames,
  parseGames,
} from '../src/gameArchive'

function game(at = 100): Game {
  return {
    ...defaults,
    id: 'game-' + at,
    at,
    fen: DEFAULT_POSITION,
    moves: ['e2e4', 'e7e5'],
    times: [923, 1234.25],
    pending: 231.25,
    result: '1/2-1/2',
    reason: 'Draw by agreement',
  }
}
const wire = (v: Game[]) => parseGames(JSON.parse(JSON.stringify(v)))

test('Finish a clocked game as Black and restore the entire replay on the paired device', () => {
  let g = startGame(DEFAULT_POSITION, {
    ...defaults,
    side: 'b',
    mode: 'cousin',
    base: 600000,
    inc: 3000,
    autoFlip: false,
  })
  for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) g = advance(g, m, 1123.125)
  assert.equal(g.reason, 'Checkmate')
  const [received] = wire(captureGames([g]))
  assert.deepEqual(received, g)
  assert.deepEqual(clock(received), clock(g))
  assert.equal(gamePgn(received), gamePgn(g))
  assert(replay(received.fen, received.moves).board.isCheckmate())
  assert.notEqual(received.moves, g.moves)
  assert.notEqual(received.times, g.times)
})

test('Custom positions, a black first move, old difficulty, resignation, flag and draw claims survive', () => {
  const fromBlack = '6k1/8/8/8/3R4/8/8/6K1 b - - 99 51'
  const game0 = startGame(fromBlack, { ...defaults, mode: 'quiet', side: 'b', level: 'Strong', base: 30000 })
  const resign = finish(advance(game0, 'g8f8', 1123.3), { result: '0-1', reason: 'White resigned' })
  assert.deepEqual(wire(captureGames([resign])), [resign])
  const out = advance(game0, 'g8f8', 30012.85)
  assert.equal(out.reason, 'Black ran out of time')
  assert.deepEqual(wire(captureGames([out])), [out])
  const intended = finish(game0, { result: '1/2-1/2', reason: '50-move draw claimed' })
  assert.deepEqual(wire(captureGames([intended])), [intended])
  const bareKing = advance(
    startGame('6k1/8/8/8/3R4/8/8/6K1 w - - 1 1', { ...defaults, base: 30000 }),
    'd4d6',
    32000,
  )
  assert.equal(bareKing.reason, 'Time expired with no mating material')
  assert.deepEqual(wire(captureGames([bareKing])), [bareKing])
})

test('Drafts and private fields never travel, malformed local history stays intact', () => {
  const privateGame = {
    ...game(),
    notes: 'private',
    tags: { Player: 'private' },
    coach: 'private',
    review: { score: 0 },
    reason: 'private resignation',
  }
  const active = startGame()
  const missing = { id: 'old', at: 1 } as Game
  const local = [missing, privateGame, active]
  const original = structuredClone(local)
  const payload = captureGames(local)
  assert.equal(payload.length, 1)
  assert(!JSON.stringify(payload).includes('private'))
  assert.deepEqual(parseGames([privateGame]), payload)
  assert.deepEqual(local, original)
  assert.equal(applyGames(local, payload), local)
  assert.equal(applyGames(local, parseGames(undefined)), local)
  const plus = applyGames(local, [game(30)])
  assert.equal(plus.length, 4)
  for (const row of local) assert(plus.includes(row))
  assert.throws(() => parseGames([active]))
  assert.throws(() => parseGames([missing]))
})

test('Replaying a custom board keeps en passant, castling and promotion choices intact', () => {
  for (const [fen, move] of [
    ['7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2', 'e5d6'],
    ['6k1/8/8/8/8/8/8/4K2R w K - 2 7', 'e1g1'],
    ['7k/1P6/8/8/8/8/8/6K1 w - - 0 12', 'b7b8r'],
  ]) {
    const local = finish(advance(startGame(fen), move, 23.5), { result: '0-1', reason: 'White resigned' })
    const [received] = wire(captureGames([local]))
    assert.equal(received.fen, fen)
    assert.deepEqual(received.moves, [move])
    assert.equal(gamePgn(received), gamePgn(local))
  }
})

test('Invalid clocks, results, metadata, impossible or mutated lines are rejected before applying', () => {
  const base = game()
  parseGames([base])
  for (const patch of [
    { id: '__proto__' },
    { id: 'the player' },
    { mode: 'public' },
    { level: 'Unknown' },
    { side: 'x' },
    { at: NaN },
    { at: -1 },
    { result: '*' },
    { base: -1 },
    { base: 24 * 60 * 60000 },
    { inc: 301000 },
    { autoFlip: 1 },
    { times: [0] },
    { times: [0, -1] },
    { times: [NaN, 0] },
    { pending: Infinity },
    { fen: DEFAULT_POSITION + ' extra' },
    { fen: ' ' + DEFAULT_POSITION },
    { fen: '6k1/8/8/8/8/8/8/6K1 w K - 0 1' },
    { reason: 'Checkmate' },
    { reason: 'White resigned' },
    { result: '1-0', reason: 'Draw by agreement' },
    { moves: ['e2e5', 'e7e5'] },
    { moves: ['e2e4', 'e7e5q'] },
    { moves: ['e2e4', 'e7e5\nposition'] },
    { moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'], times: [1, 2, 3, 4], reason: 'Checkmate', result: '1-0' },
    { moves: Array(2049).fill('e2e4'), times: Array(2049).fill(0) },
  ]) {
    const bad = { ...base, ...patch }
    assert.throws(() => parseGames([bad]), JSON.stringify(patch).slice(0, 90))
    assert.deepEqual(captureGames([bad as Game]), [])
  }
  assert.throws(() => parseGames(null))
  assert.throws(() => parseGames({}))
  assert.throws(() => parseGames(Array(101).fill(base)))
  const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  const moves = Array.from({ length: 4 }, () => cycle).flat()
  const five = { ...game(), moves, times: moves.map(() => 0), reason: 'Fivefold repetition' }
  assert.deepEqual(parseGames([five]), [five])
  assert.throws(() => parseGames([{ ...five, moves: [...moves, 'd2d4'], times: [...five.times, 100] }]))
})

test('Offline additions and same-ID conflicts merge deterministically, with stable no-op references', () => {
  const same = { ...game(1), level: 'Grandmaster' as const }
  const newer = { ...game(3), id: game(2).id }
  const left = captureGames([game(1), game(2), game(4)])
  const right = captureGames([game(5), newer, same])
  const merged = mergeGames(left, right)
  assert.deepEqual(
    merged.map((x) => x.at),
    [1, 3, 4, 5],
  )
  assert.deepEqual(mergeGames(right, left), merged)
  assert.deepEqual(captureGames([...right, ...left]), merged)
  assert.deepEqual(parseGames([...left, ...right]), merged)
  const real = [game(1), { ...game(2), extra: 'local-only' }, game(4)]
  const combined = applyGames(real, merged)
  assert.deepEqual(captureGames(combined), merged)
  assert.equal((combined[1] as any).extra, 'local-only')
  assert.equal(applyGames(combined, wire(merged)), combined)
  assert.equal(combined[2], real[2])
  assert.equal(applyGames(combined, left), combined)
})

test('Only the latest bounded window travels, without truncating either local archive', () => {
  const local = Array.from({ length: gameLimit + 8 }, (_, i) => game(i))
  const full = captureGames(local)
  assert.equal(full.length, gameLimit)
  assert.equal(full[0].at, 8)
  const remote = mergeGames(full, [game(120)])
  const after = applyGames(local, remote)
  assert.equal(after.length, local.length + 1)
  for (let i = 0; i < local.length; i++) assert.equal(after[i], local[i])
  assert.deepEqual(captureGames(after), remote)
  const lastTwo = remote.slice(-2)
  const exact = Buffer.byteLength(JSON.stringify(lastTwo))
  assert.deepEqual(mergeGames(remote, [], exact), lastTwo)
  assert.deepEqual(mergeGames(remote, [], exact - 1), lastTwo.slice(-1))
  assert.deepEqual(captureGames(after, exact), lastTwo)
  assert.deepEqual(captureGames(after, 0), [])
})

test('Long clocked games approach the byte cap without ever splitting a replay', () => {
  const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  const round = Array.from({ length: 3 }, () => cycle).flat()
  const moves = [...round]
  for (const file of 'abcdegh') {
    for (const [w, b] of [
      [2, 7],
      [3, 6],
    ])
      moves.push(file + w + file + (w + 1), file + b + file + (b - 1), ...round)
  }
  const [long] = captureGames([{ ...game(), moves, times: moves.map(() => 1000.123456789012) }])
  assert(long)
  const list = Array.from({ length: gameLimit }, (_, i) => ({ ...long, id: 'g-' + i, at: i }))
  assert(Buffer.byteLength(JSON.stringify(list)) > gameByteLimit)
  assert.throws(() => parseGames(list))
  const trimmed = mergeGames(list)
  assert.deepEqual(captureGames(list), trimmed)
  assert.deepEqual(wire(trimmed), trimmed)
  const bytes = Buffer.byteLength(JSON.stringify(trimmed))
  assert(bytes <= gameByteLimit && bytes > gameByteLimit * 0.98)
  assert.equal(trimmed.at(-1), list.at(-1))
  assert.equal(trimmed[0].moves.length, moves.length)
})
