import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { DEFAULT_POSITION } from 'chess.js'
import type { search, SearchResult } from '../src/desk'
import { replay } from '../src/match'
import { checkRetry, reviewTurns, scanGame } from '../src/reviewCoach'

const signal = new AbortController().signal
const noop = () => {}
const unexpected: typeof search = async () => {
  throw Error('Unexpected search')
}
const score = (best: string, cp: number, reply?: string): SearchResult => ({
  best,
  cp,
  depth: 9,
  pv: reply ? [best, reply] : [best],
})
const paired =
  (candidate: SearchResult, actual: SearchResult): typeof search =>
  async (...args) =>
    args[6] ? actual : candidate

test('The bundled engine spots Fool’s mate, replays the threat and accepts several defences', async (t) => {
  const { Engine } = createRequire(import.meta.url)('../desktop/engine.cjs')
  const engine = new Engine(fileURLToPath(new URL('../engine/stockfish-19-lite-single.js', import.meta.url)))
  t.after(() => engine.close())
  const run: typeof search = (fen, moves, depth, ms, skill, _, searchmoves) =>
    engine.search({ id: crypto.randomUUID(), fen, moves, depth, ms, skill, searchmoves })
  const line = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
  const progress: number[][] = []
  const report = await scanGame(run, DEFAULT_POSITION, line, 'w', signal, (at, total) =>
    progress.push([at, total]),
  )
  assert.deepEqual(progress, [
    [0, 2],
    [1, 2],
    [2, 2],
  ])
  assert.deepEqual(
    report.map((f) => f.i),
    [0, 2],
  )
  const f = reviewTurns(report).find((turn) => turn.i === 2)!
  assert.equal(f.actual?.mate, -1)
  assert.equal(f.candidate?.depth, f.actual?.depth)
  assert.deepEqual(await checkRetry(unexpected, DEFAULT_POSITION, line, f, 'g2g4', signal), {
    kind: 'again',
    reply: 'd8h4',
  })
  for (const u of ['g2g3', 'e2e4', 'b1c3']) {
    const retry = await checkRetry(run, DEFAULT_POSITION, line, f, u, signal)
    assert.equal(retry.kind, 'solved', u)
    if (retry.reply) replay(f.fen, [u, retry.reply])
  }
  assert.deepEqual(line, ['f2f3', 'e7e5', 'g2g4', 'd8h4'])
})

test('Black retries use the original root, side, depth, history and their own continuation', async () => {
  const moves = ['e2e4', 'f7f5']
  const run = paired(score('e7e5', -30, 'g1f3'), score('f7f5', 240, 'e4f5'))
  const [f] = await scanGame(run, DEFAULT_POSITION, moves, 'b', signal, noop)
  assert.equal(f.i, 1)
  assert.equal(f.side, 'b')
  assert(f.significance > 0)
  const engine: typeof search = async (root, history, depth, _, skill, abort, forced) => {
    assert.equal(root, DEFAULT_POSITION)
    assert.deepEqual(history, ['e2e4'])
    assert.equal(depth, 9)
    assert.equal(skill, 20)
    assert.equal(abort, signal)
    return forced === 'c7c5' ? score('c7c5', -5, 'b1c3') : score('g7g5', 190, 'd2d4')
  }
  const retry = (u: string) => checkRetry(engine, DEFAULT_POSITION, moves, f, u, signal)
  assert.deepEqual(await retry('c7c5'), { kind: 'solved', reply: 'b1c3' })
  assert.deepEqual(await retry('g7g5'), { kind: 'again', reply: 'd2d4' })
  assert.deepEqual(await retry('e7e5'), { kind: 'solved', reply: 'g1f3' })
  assert.deepEqual(await retry('f7f5'), { kind: 'again', reply: 'e4f5' })
})

test('A different immediate mate is correct even without another engine search', async () => {
  const fen = '6k1/5ppp/8/8/8/8/8/R3R1K1 w - - 0 1'
  const line = ['a1a2']
  const run = paired({ best: 'a1a8', mate: 1, depth: 9, pv: ['a1a8'] }, score('a1a2', 120))
  const [f] = await scanGame(run, fen, line, 'w', signal, noop)
  assert.equal(f.significance, 9)
  assert.deepEqual(await checkRetry(unexpected, fen, line, f, 'e1e8', signal), { kind: 'solved' })
})

test('A black-to-move forced block, an empty game and automatic draws do not create mistakes', async () => {
  const fen = 'k3Q2K/pp6/N2r4/5n2/8/8/b4PPb/7r b - - 0 1'
  const forced = await scanGame(unexpected, fen, ['d6d8'], 'b', signal, noop)
  assert.equal(forced[0].label, 'Only legal move')
  assert.deepEqual(reviewTurns(forced), [])
  assert.deepEqual(await scanGame(unexpected, fen, [], 'b', signal, noop), [])
  const loop = Array(5).fill(['g1f3', 'g8f6', 'f3g1', 'f6g8']).flat()
  const report = await scanGame(
    async (_, path = []) => score(loop[path.length], 0),
    DEFAULT_POSITION,
    loop,
    'w',
    signal,
    noop,
  )
  // Threefold can be claimed, fivefold ends play automatically.
  assert.deepEqual(
    report.map((f) => f.i),
    [0, 2, 4, 6, 8, 10, 12, 14],
  )
  assert.deepEqual(reviewTurns(report), [])
})

test('Choose only three distinct positions, ranked by impact then shown in game order', async () => {
  const line = ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']
  const report = await scanGame(
    async (...args) => {
      const path = args[1] || []
      const forced = args[6]
      // The first and third turns have the same position despite different move counters.
      return forced ? score(forced, -[550, 350, 600, 220, 490][path.length / 2]) : score('d2d4', 0)
    },
    DEFAULT_POSITION,
    line,
    'w',
    signal,
    noop,
  )
  const picks = reviewTurns(report)
  assert.deepEqual(
    picks.map((f) => f.i),
    [2, 4, 8],
  )
  assert.deepEqual(
    report.map((f) => f.i),
    [0, 2, 4, 6, 8],
  )
})

test('Unscored, shallow and mismatched searches never become mistakes, even against a mate score', async () => {
  const mate = { best: 'f2f3', mate: -2, depth: 9, pv: ['f2f3'] }
  for (const candidate of [
    { best: 'e2e4', depth: 9, pv: ['e2e4'] },
    { ...score('e2e4', 60), depth: 5 },
    { ...score('e2e4', 60), depth: 8 },
  ]) {
    const [f] = await scanGame(paired(candidate, mate), DEFAULT_POSITION, ['f2f3'], 'w', signal, noop)
    assert.equal(f.significance, 0)
    assert.deepEqual(reviewTurns([f]), [])
  }
})

test('Unverified retry scores, stale history and stray replies never mark a move wrong or right', async () => {
  const moves = ['e2e4', 'f7f5']
  const [f] = await scanGame(
    paired(score('e7e5', 0), score('f7f5', 330)),
    DEFAULT_POSITION,
    moves,
    'b',
    signal,
    noop,
  )
  for (const answer of [score('e7e6', 12), score('c7c5', 8, 'e2e4'), { ...score('c7c5', 4), depth: 7 }]) {
    assert.deepEqual(await checkRetry(async () => answer, DEFAULT_POSITION, moves, f, 'c7c5', signal), {
      kind: 'uncertain',
    })
  }
  assert.deepEqual(await checkRetry(unexpected, DEFAULT_POSITION, moves, f, 'c7c5', signal), {
    kind: 'uncertain',
  })
  assert.deepEqual(await checkRetry(unexpected, DEFAULT_POSITION, ['d2d4', 'f7f5'], f, 'e7e5', signal), {
    kind: 'uncertain',
  })
})

test('Cancelling a game scan or a retry discards late results and stops further work', async () => {
  const line = ['f2f3', 'e7e5', 'g2g4']
  const stop = new AbortController()
  const ticks: number[] = []
  await assert.rejects(
    scanGame(
      async () => {
        stop.abort()
        return score('f2f3', 0)
      },
      DEFAULT_POSITION,
      line,
      'w',
      stop.signal,
      (n) => ticks.push(n),
    ),
    { name: 'AbortError' },
  )
  assert.deepEqual(ticks, [0])
  const [f] = await scanGame(
    paired(score('e2e4', 0), score('f2f3', -200)),
    DEFAULT_POSITION,
    ['f2f3'],
    'w',
    signal,
    noop,
  )
  const cancel = new AbortController()
  await assert.rejects(
    checkRetry(
      async () => {
        cancel.abort()
        return score('d2d4', 0)
      },
      DEFAULT_POSITION,
      line,
      f,
      'd2d4',
      cancel.signal,
    ),
    { name: 'AbortError' },
  )
})
