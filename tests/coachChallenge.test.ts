import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { challenge, type Challenge } from '../src/coachChallenge'
import bank from '../content/puzzles.json'
import kh7 from '../content/kh7.json'

const rookFen = '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1'
const escapeFen = '6k1/3R4/8/8/8/8/8/6K1 b - - 1 1'
const right = (c: Challenge) => c.options.find((o) => o.correct)!.square

function check(b: Chess, spoilerFree = false) {
  const before = b.fen()
  const c = challenge(b, spoilerFree)
  assert.equal(c.options.length, 3)
  assert.equal(new Set(c.options.map((o) => o.square)).size, 3)
  assert.equal(c.options.filter((o) => o.correct).length, 1)
  assert(c.prompt && c.hint && c.success)
  for (const o of c.options) {
    assert.match(o.square, /^[a-h][1-8]$/)
    assert(o.why.length > 10)
    assert(!o.why.includes('undefined'))
  }
  if (c.from) {
    const options = b.moves({ square: c.from as Square, verbose: true })
    assert.equal(b.get(c.from as Square)!.color, b.turn())
    for (const o of c.options) {
      assert.equal(
        options.some((m) => m.to === o.square),
        o.correct,
        before + ' ' + c.from + ' ' + o.square,
      )
    }
  } else if (b.findPiece({ type: 'k', color: b.turn() }).length === 1) {
    assert.deepEqual(b.get(right(c) as Square), { color: b.turn(), type: 'k' })
  }
  assert.equal(b.fen(), before)
  return c
}

test('The rook transfer gives two diagonal distractors and a different straight move from the lesson', () => {
  const b = new Chess(rookFen)
  const c = check(b)
  assert.equal(c.from, 'd4')
  assert(!JSON.stringify(c).includes('d7'))
  assert.equal(right(c), 'g4')
  for (const o of c.options.filter((o) => !o.correct)) {
    assert.equal(Math.abs(o.square.charCodeAt(0) - 100), Math.abs(+o.square[1] - 4))
    assert.match(o.why, /diagonal/)
  }
  assert.deepEqual(challenge(b), c)
})

test('After Rd7 both row-seven answers explain the attacking rook, and h8 is safe', () => {
  const b = new Chess(rookFen)
  b.move('Rd7')
  assert.equal(b.fen(), escapeFen)
  const c = check(b)
  assert.deepEqual(c, challenge(new Chess(escapeFen)))
  assert.equal(c.from, 'g8')
  assert.match(c.prompt, /Black’s king/)
  assert.deepEqual(
    c.options.map((o) => o.square),
    ['f7', 'g7', 'h8'],
  )
  assert.equal(right(c), 'h8')
  for (const o of c.options.filter((o) => !o.correct)) {
    assert.match(o.why, /rook on d7/)
    assert(o.why.includes(o.square))
  }
  assert.deepEqual(b.history(), ['Rd7'])
})

test('Checked king, double check, pins, en passant and all three Kh7 endings respect legal moves', () => {
  for (const fen of [
    '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1',
    '4k3/8/8/1B6/8/8/8/4R1K1 b - - 0 1',
    'k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1',
    'k7/8/8/4KPpr/8/8/8/8 w - g6 0 1',
    'k4r2/8/8/8/8/8/8/4K2R w K - 0 1',
    '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
  ])
    check(new Chess(fen))
  for (const branch of kh7.branches) {
    const b = new Chess(kh7.fen)
    assert.equal(check(b).from, undefined, 'Avoid revealing the unique block.')
    for (const u of branch.moves) {
      b.move(u)
      check(b)
    }
    assert(b.isCheckmate())
    assert.equal(challenge(b).from, undefined)
  }
})

test('Spoiler-free, drawn and incomplete boards ask a reading question instead of proposing a move', () => {
  assert.equal(check(new Chess(), true).from, undefined)
  const board = new Chess()
  for (let i = 0; i < 2; i++) for (const u of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) board.move(u)
  assert.equal(check(board).from, undefined)
  for (const fen of ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', '6k1/8/8/8/8/8/8/6K1 w - - 0 1'])
    assert.equal(check(new Chess(fen)).from, undefined)
  board.clear()
  assert.equal(right(check(board)), 'c5')
})

test('Representative puzzles for both colours always have exactly one valid square answer', () => {
  for (const [index, p] of bank.entries()) if (index % 7 === 0) check(new Chess(p.fen))
})
