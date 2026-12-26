import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { puzzleById, replay } from '../src/academy'
import type { SearchResult, search } from '../src/desk'
import { checkMove, checkPrediction } from '../src/solutions'
import { alternateMates } from './alternateMates'

const example = ['g6h6', 'h8g8', 'h6g7']
const corner = '7k/8/5KQ1/8/8/8/8/R7 w - - 0 1'
const start = new Chess().fen()
const white = ['e2e4', 'e7e5', 'g1f3']
const other = ['d2d4', 'd7d5', 'c2c4']
const result = (pv: string[], cp: number, depth = 12): SearchResult => ({ best: pv[0], pv, cp, depth })
const compare =
  (best: SearchResult, actual: SearchResult): typeof search =>
  async (...args) =>
    args[6] ? actual : best

test('Every alternate immediate checkmate in the 6,000-puzzle bank works in Puzzles and Calculation', () => {
  const alternatives = alternateMates()
  const positions = new Set<string>()
  let promotions = 0
  for (const { id, moves } of alternatives) {
    const p = puzzleById(id)!
    const u = moves.at(-1)!
    positions.add(id + '/' + moves.length)
    if (u.length === 5) promotions++
    const prefix = moves.slice(0, -1)
    const expected = { kind: 'mate', line: moves }
    assert.deepEqual(checkMove(p.fen, p.moves, prefix, u), expected, id)
    assert.deepEqual(checkPrediction(p.fen, p.moves, moves), expected, id)
    assert(replay(p.fen, moves).isCheckmate(), id)
  }
  assert.deepEqual([alternatives.length, positions.size, promotions], [75, 60, 10])
})

test('A learner can mate sooner or force another mate against every defence, but stalemate is not mate', () => {
  assert.deepEqual(checkMove(corner, example, [], 'a1a8'), { kind: 'mate', line: ['a1a8'] })
  assert.deepEqual(checkMove(corner, example, [], 'a1c1'), { kind: 'different', line: example })
  assert.deepEqual(checkMove(corner, example, [], 'g6e8'), {
    kind: 'alternative',
    line: ['g6e8', 'h8h7', 'a1h1'],
  })
  assert.deepEqual(checkMove(corner, ['a1a8'], [], 'g6e8'), { kind: 'different', line: ['a1a8'] })
  assert.deepEqual(checkPrediction(corner, example, example), { kind: 'line', line: example })
})

test('A predicted alternative defence must withstand comparison even if a later move mates', async () => {
  const p = puzzleById('0Evtx')!
  const defence = ['g7g2', 'g1h1', 'g2h2']
  assert.deepEqual(checkPrediction(p.fen, p.moves, defence), { kind: 'alternative', line: defence })
  // After 1.f3 e5, only the cooperative 2.g4 allows the immediate queen mate.
  const fen = replay(start, ['f2f3']).fen()
  const target = ['e7e5', 'g2g3', 'b8c6']
  const predicted = ['e7e5', 'g2g4', 'd8h4']
  assert(replay(fen, predicted).isCheckmate())
  const run = compare(result(target.slice(1), -80), {
    best: 'g2g4',
    pv: predicted.slice(1),
    depth: 12,
    mate: -1,
  })
  assert.deepEqual(await checkPrediction(fen, target, predicted, undefined, run), {
    kind: 'different',
    line: target,
  })
})

test('Equivalent Stockfish wins use the actual legal replacement and compare White scores from both sides', async () => {
  const black = start.replace(' w ', ' b ')
  const confirmed = compare(result(white, 250), result(other, 225))
  const approved = { kind: 'alternative', line: other }
  assert.deepEqual(await checkMove(start, white, [], 'd2d4', undefined, confirmed), approved)
  assert.deepEqual(await checkPrediction(start, white, other, undefined, confirmed), approved)
  const blackExample = ['e7e5'],
    blackOther = ['d7d5']
  assert.deepEqual(
    await checkMove(
      black,
      blackExample,
      [],
      'd7d5',
      undefined,
      compare(result(blackExample, -250), result(blackOther, -220)),
    ),
    { kind: 'alternative', line: blackOther },
  )
  const loss = compare(result(white, 600), result(other, 300))
  assert.equal((await checkMove(start, white, [], 'd2d4', undefined, loss)).kind, 'different')
  const defenders = compare(result(white, 8), result(other, 0))
  assert.equal((await checkMove(start, white, [], 'd2d4', undefined, defenders)).kind, 'unverified')
})

test('An engine-approved transposition can resume the example only after the actual positions match', async () => {
  const target = [...white, 'b8c6', 'f1c4']
  const reordered = ['g1f3', 'e7e5', 'e2e4']
  const run = compare(result(target, 245), result(reordered, 235))
  assert.deepEqual(await checkMove(start, target, [], 'g1f3', undefined, run), {
    kind: 'alternative',
    line: [...reordered, ...target.slice(3)],
  })
  const incomplete = compare(result(target, 245), result(other, 235))
  assert.deepEqual(await checkMove(start, target, [], 'd2d4', undefined, incomplete), {
    kind: 'unverified',
    line: target,
  })
})

test('Mismatched, shallow, malformed or cancelled searches cannot award a win', async () => {
  const best = result(white, 240)
  for (const invalid of [
    result(other, 225, 8),
    result(other, 225, 11),
    result(['d2d4', 'd7d3', 'c2c4'], 225),
    result(['a2a3'], 225),
    result(other, Number.NaN),
    { ...result(other, 225), mate: 2 },
    { ...result(other, 225), cp: undefined },
  ]) {
    assert.deepEqual(await checkMove(start, white, [], 'd2d4', undefined, compare(best, invalid)), {
      kind: 'unverified',
      line: white,
    })
  }
  const abort = new AbortController()
  let calls = 0
  const delayed: typeof search = async () => {
    calls++
    abort.abort()
    return best
  }
  assert.deepEqual(await checkMove(start, white, [], 'd2d4', abort.signal, delayed), {
    kind: 'unverified',
    line: white,
  })
  assert.equal(calls, 1)
  const offline: typeof search = async () => {
    throw Error('No worker')
  }
  assert.deepEqual(await checkMove(start, white, [], 'd2d4', undefined, offline), {
    kind: 'unverified',
    line: white,
  })
})
