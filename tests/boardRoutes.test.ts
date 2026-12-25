import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SQUARES } from 'chess.js'
import { boardRoutes, centre, pinLeft, type Point } from '../src/boardRoutes'

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.3, actual + ' should be near ' + expected)

test('all drawn arrows clear both pieces and rotate with the board', () => {
  for (const from of SQUARES) {
    for (const to of SQUARES) {
      if (from === to) continue
      const pieces = { [from]: 'wn', [to]: 'bp' }
      const [r] = boardRoutes([from + to], false, pieces)
      const [f] = boardRoutes([from + to], true, pieces)
      near(gap(centre(from, false), r.tail), 38)
      near(gap(centre(to, false), r.tip), 38)
      near(r.tip.x + f.tip.x, 800)
      near(r.tip.y + f.tip.y, 800)
      near(r.tail.x + f.tail.x, 800)
      near(r.tail.y + f.tail.y, 800)
      near(Math.abs(r.angle - f.angle), 180)
      assert.ok(gap(r.tail, r.tip) >= 30 * r.size - 0.1)
      assert.doesNotMatch(r.path, /NaN|Infinity/)
    }
  }
})

test('a knight jumps on the long axis first, including after landing', () => {
  const [before] = boardRoutes(['b1c3'], false, { b1: 'wn' })
  const [after] = boardRoutes(['b1c3'], false, { c3: 'wn' })
  const [drawn] = boardRoutes(['b1c3'], false, { b1: 'wr' })
  assert.ok(before.knight && after.knight && !drawn.knight)
  const origin = centre('b1', false),
    target = centre('c3', false)
  assert.ok(origin.y - before.tail.y > 4 * (before.tail.x - origin.x))
  assert.ok(target.x - after.tip.x > 3 * (after.tip.y - target.y))
  assert.ok(after.angle > -30 && after.angle < 0)
  const [sideways] = boardRoutes(['d5f6'], false, { d5: 'bn' })
  const start = centre('d5', false)
  assert.ok(sideways.tail.x - start.x > 4 * (start.y - sideways.tail.y))
})

test('two castling arrows separate and single arrows remain straight', () => {
  const [king, rook] = boardRoutes(['e1g1', 'h1f1'], false, { g1: 'wk', f1: 'wr' })
  assert.ok(king.tip.y > 750 && rook.tip.y < 750)
  const [single] = boardRoutes(['e1g1'], false, { g1: 'wk' })
  near(single.tip.y, 750)
  near(single.angle, 0)
  const separate = boardRoutes(['b1a1', 'e1g1'], false, {})
  assert.ok(separate.every((r) => r.tip.y === 750))
})

test('pins clear the shaft and choose a free corner on an occupied square', () => {
  const pins = [{ square: 'f6' }]
  const [empty] = boardRoutes(['h8f6'], false, {}, pins)
  near(gap(centre('f6', false), empty.tip), 36)
  const occupied = boardRoutes(['h8f6'], false, { f6: 'bp' }, pins)
  assert.equal(pinLeft('f6', occupied, false), true)
  const flipped = boardRoutes(['h8f6'], true, { f6: 'bp' }, pins)
  assert.equal(pinLeft('f6', flipped, true), false)
  const [guided] = boardRoutes(['d4d7'], true, { d4: 'wr' }, [], 'd7')
  near(gap(centre('d7', true), guided.tip), 28)
})

test('invalid marks are skipped and promotions share one arrow', () => {
  const lines = boardRoutes(['h1h1', '', 'b7b8n', 'b7b8q', 'b7b8', 'i9h1', 'a4d4extra'], false, {})
  assert.deepEqual(
    lines.map((r) => r.move),
    ['b7b8'],
  )
})
