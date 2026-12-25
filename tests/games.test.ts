import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import {
  advance,
  apply,
  claim,
  clock,
  defaults,
  finish,
  flag,
  gamePgn,
  novice,
  replay,
  sideAt,
  startGame,
  terminal,
  undo,
} from '../src/match'
import { parsePgn, writePgn, branch, tree, position, checkPosition, editPlacement } from '../src/notation'
import {
  compare,
  alternative,
  analyseAt,
  priorities,
  san,
  evaluation,
  difference,
  type Finding,
} from '../src/analysis'
import type { search } from '../src/desk'
const { Engine } = createRequire(import.meta.url)('../desktop/engine.cjs')
const script = fileURLToPath(new URL('../engine/stockfish-19-lite-single.js', import.meta.url))
const study = 'k3Q2K/pp6/N2r4/5n2/8/8/b4PPb/7r b - - 0 1'

test('20 opening moves and perft depth 2 and 3', () => {
  const b = new Chess()
  assert.equal(b.moves().length, 20)
  assert.equal(b.perft(2), 400)
  assert.equal(b.perft(3), 8902)
})
test('Pinned rook, discovered and double check, illegal en passant and castling through attack', () => {
  const pin = new Chess('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1')
  assert.throws(() => apply(pin, 'e2d2'))
  for (const [u, n] of [
    ['e2d3', 1],
    ['e2b5', 2],
  ] as const) {
    const b = new Chess('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1')
    apply(b, u)
    assert(b.isCheck())
    assert.equal(b.attackers('e8', 'w').length, n)
  }
  const ep = new Chess('k7/8/8/4KPpr/8/8/8/8 w - g6 0 1')
  assert.throws(() => apply(ep, 'f5g6'))
  assert.throws(() => apply(new Chess('k4r2/8/8/8/8/8/8/4K2R w K - 0 1'), 'e1g1'))
})
test('Separate threefold claims from fivefold, 50 from 75 moves, and checkmate from stalemate', () => {
  const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  let g = startGame()
  for (let repeat = 1; repeat <= 4; repeat++) {
    for (const u of cycle) g = advance(g, u, 100)
    const { board, count } = replay(g.fen, g.moves)
    assert.equal(count, repeat + 1)
    assert.equal(!!claim(board, count), repeat >= 2)
    assert.equal(!!g.result, repeat === 4)
    if (repeat === 2) assert.equal(new Chess(board.fen()).isThreefoldRepetition(), false)
  }
  const fifty = new Chess('6k1/8/8/8/3R4/8/8/6K1 w - - 100 51')
  assert(claim(fifty, 1))
  assert(!terminal(fifty, 1))
  const seventyFive = new Chess('6k1/8/8/8/3R4/8/8/6K1 w - - 150 76')
  assert.equal(terminal(seventyFive, 1)?.reason, '75-move rule')
  assert.equal(terminal(new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 150 76'), 1)?.result, '1-0')
  assert.equal(terminal(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 1)?.reason, 'Stalemate')
})
test('Clocks deduct think time, increment once, pause/reload, flag and bare king', () => {
  const g = startGame(DEFAULT_POSITION, { ...defaults, base: 600000, inc: 5000 })
  const m = advance(g, 'e2e4', 8000)
  assert.deepEqual(clock(m), { w: 597000, b: 600000 })
  const saved = JSON.stringify({ ...m, pending: 4000 })
  const resumed = JSON.parse(saved)
  assert.deepEqual(clock(resumed), { w: 597000, b: 596000 })
  const next = advance(resumed, 'e7e5', 3000)
  assert.deepEqual(clock(next), { w: 597000, b: 598000 })
  assert.equal(next.times[1], 7000)
  assert.deepEqual(undo(next).moves, [])
  const out = advance(next, 'g1f3', 597000)
  assert.equal(out.result, '0-1')
  assert.equal(out.moves.length, 2)
  assert.equal(flag(new Chess('6k1/8/8/8/3R4/8/8/6K1 w - - 0 1')).result, '1/2-1/2')
})
test('Two players rotate colour, competitive takebacks stay blocked and rematch has a fresh result', () => {
  let g = startGame(DEFAULT_POSITION, { ...defaults, mode: 'cousin' })
  const line = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
  for (const [i, u] of line.entries()) {
    assert.equal(sideAt(g, i), i % 2 ? 'b' : 'w')
    g = advance(g, u, 18)
    assert.equal(undo(g), g)
  }
  assert.equal(g.result, '0-1')
  const re = startGame(g.fen, { ...g, side: 'b' })
  assert.notEqual(re.id, g.id)
  assert.equal(re.result, undefined)
  assert.equal(re.moves.length, 0)
  assert.equal(re.side, 'b')
  assert.equal(parsePgn(gamePgn(g)).tags.Result, '0-1')
  assert.throws(() => advance(g, 'e2e4', 1))
  assert.equal(finish(re, { result: '1/2-1/2', reason: 'Agreement' }).result, '1/2-1/2')
})
test('Novice always produces legal moves for either side, including a forced reply', () => {
  for (const b of [new Chess(), new Chess(study), replay(DEFAULT_POSITION, ['e2e4']).board]) {
    const options = b.moves({ verbose: true }).map((m) => m.lan)
    for (const sample of [0, 0.1, 0.65, 0.999]) assert(options.includes(novice(b, () => sample)))
  }
})
test('PGN round trip with custom FEN, underpromotion, comments, arrows and exact cursor', () => {
  const fen = '7k/P7/8/8/8/8/5p2/7K w - - 0 32'
  const first = tree(fen)
  const main = branch(first, ['a7a8n'])
  main.notes['a7a8n'] = 'Avoid an immediate draw?'
  main.arrows['a7a8n'] = ['a8b6']
  const alt = branch({ ...main, cursor: 0 }, ['a7a8r'])
  assert.equal(alt.line, 1)
  assert.deepEqual(alt.lines[0], ['a7a8n'])
  const pgn = writePgn(alt)
  const loaded = parsePgn(pgn)
  assert.deepEqual(loaded.lines, alt.lines)
  assert.equal(position(loaded), fen)
  assert.deepEqual(loaded.notes, main.notes)
  assert.deepEqual(loaded.arrows, main.arrows)
  assert.equal(position({ ...loaded, cursor: 1 }), position(main))
  assert.equal(position({ ...loaded, line: 1, cursor: 1 }), position(alt))
  assert.equal(position(main).split('/')[0], 'N6k')
  assert.throws(() => branch(first, ['a7a8']))
})
test('Nested variations are legal and round-trip without changing the played game', () => {
  const t = parsePgn('1.e4 e5 (1...c5 2.Nf3 (2.Nc3) d6) 2.Nf3 Nc6 (2...Nf6) *')
  assert.equal(t.lines.length, 4)
  assert.deepEqual(t.lines[0], ['e2e4', 'e7e5', 'g1f3', 'b8c6'])
  assert.deepEqual(parsePgn(writePgn(t)).lines, t.lines)
  const branch2 = branch({ ...t, cursor: 1 }, ['e7e6'])
  assert.deepEqual(branch2.lines[0], t.lines[0])
  const c = new Chess()
  c.loadPgn(writePgn(branch2))
  assert.deepEqual(c.history(), ['e4', 'e5', 'Nf3', 'Nc6'])
  const b = parsePgn('[FEN "' + study + '"]\n[SetUp "1"]\n\n1... Rd8 2. Qxd8+ Bb8+ 3. Qh4 Rxh4# 0-1')
  assert.equal(parsePgn(writePgn(b)).lines[0].length, 5)
})
test('Treat hostile headers and notes as text and reject malformed imports, invalid setups and moves', () => {
  const text = '[Event "<svg onload=evil()>"]\n\n1. e4 {<script>evil()</script>} *'
  const t = parsePgn(text)
  assert.equal(t.title, '<svg onload=evil()>')
  assert.equal(t.notes['e2e4'], '<script>evil()</script>')
  assert.equal(parsePgn(writePgn(t)).title, t.title)
  for (const input of [
    '',
    '1. e5 *',
    '1. e4 ( c5',
    '1. -- *',
    '1. e4 1-0 2. Nf3',
    '[SetUp "1"]\n\n1. e4 *',
    '1. e4 (1. d4) } *',
    'a'.repeat(250001),
  ])
    assert.throws(() => parsePgn(input), input.slice(0, 25))
  const empty = '8/8/8/8/8/8/8/8'
  const kings = editPlacement(editPlacement(empty, 'a8', 'K'), 'h1', 'k')
  assert.equal(checkPosition(kings + ' b - - 0 1'), 'K7/8/8/8/8/8/8/7k b - - 0 1')
  for (const fen of [
    empty + ' w - - 0 1',
    kings + ' w K - 0 1',
    kings + ' w - e6 0 1',
    'Kk6/8/8/8/8/8/8/8 b - - 0 1',
  ])
    assert.throws(() => checkPosition(fen))
})
test('White perspective, forced moves, lost positions, mates and unequal depths', async () => {
  const controller = new AbortController()
  const f: Finding = {
    fen: DEFAULT_POSITION,
    side: 'b',
    i: 0,
    move: 'e2e4',
    label: '',
    num: '1.',
    significance: 0,
    actual: { best: 'e2e4', pv: ['e2e4'], depth: 11, cp: 200 },
    candidate: { best: 'd2d4', pv: ['d2d4'], depth: 11, cp: 0 },
  }
  assert(compare(f).significance > 0)
  assert.equal(compare({ ...f, side: 'w' }).significance, 0)
  assert.equal(compare({ ...f, candidate: { ...f.candidate!, depth: 10 } }).significance, 0)
  assert.equal(
    compare({ ...f, actual: { ...f.actual!, cp: 1000 }, candidate: { ...f.candidate!, cp: 800 } })
      .significance,
    0,
  )
  assert.equal(evaluation({ ...f.actual!, mate: -2 }), 'Black mates in 2')
  const forced = await analyseAt(
    async () => {
      throw Error('Should skip forced moves')
    },
    study,
    ['d6d8'],
    0,
    false,
    controller.signal,
  )
  assert.equal(forced.label, 'Only legal move')
})
test('Stockfish verifies Fool’s Mate oversight, creates an exact retry, then cancels a deeper job', async (t) => {
  const engine = new Engine(script)
  t.after(() => engine.close())
  const run: typeof search = async (
    fen,
    moves = [],
    depth = 8,
    ms = 1000,
    skill = 20,
    signal,
    searchmoves,
  ) => {
    const id = crypto.randomUUID()
    const cancel = () => engine.cancel(id)
    signal?.addEventListener('abort', cancel)
    try {
      return await engine.search({ id, fen, moves, depth, ms, skill, searchmoves })
    } finally {
      signal?.removeEventListener('abort', cancel)
    }
  }
  const line = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
  const control = new AbortController()
  const f = await analyseAt(run, DEFAULT_POSITION, line, 2, false, control.signal)
  assert(f.significance > 0, JSON.stringify(f))
  assert.equal(f.actual?.mate, -1)
  assert.equal(san(f.fen, f.actual!.pv)[1], 'Qh4#')
  assert.match(difference(f), /no longer|cannot answer/)
  assert.equal(f.actual?.depth, f.candidate?.depth)
  const puzzle = alternative(f)!
  assert.equal(puzzle.fen, replay(DEFAULT_POSITION, line, 2).board.fen())
  assert.equal(puzzle.moves.length % 2, 1)
  replay(puzzle.fen, puzzle.moves)
  assert.equal(priorities([f], 'w').turns[0].i, 2)
  const pending = analyseAt(run, DEFAULT_POSITION, line, 0, true, control.signal)
  control.abort()
  await assert.rejects(pending)
  const b = new Chess()
  for (const skill of [20, 2]) {
    const r = await run(
      DEFAULT_POSITION,
      b.history({ verbose: true }).map((m) => m.lan),
      10,
      350,
      skill,
    )
    apply(b, r.best)
  }
  assert.equal(b.history().length, 2)
})
