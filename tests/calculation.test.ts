import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { demos, nextDrill } from '../src/calculationExamples'

test('Calculation warm-ups model two decisions and one legal reply on the illustrated board', () => {
  for (const demo of demos) {
    const b = new Chess(demo.fen)
    const first = b.turn()
    for (const [j, q] of demo.steps.entries()) {
      assert.equal(b.turn() === first, j !== 1)
      assert.equal(new Set(q.squares).size, 2)
      assert(q.squares.includes(q.move.slice(2, 4)))
      assert(
        b.moves({ verbose: true }).some((m) => m.lan === q.move),
        q.move,
      )
      if (j === 1 && first === 'w')
        assert.deepEqual(
          b.moves({ verbose: true }).map((m) => m.lan),
          [q.move],
        )
      b.move(q.move)
    }
    assert.equal(b.history().length, 3)
  }
})
test('Illustrated threats and answers are real on the knight, rook and black pawn examples', () => {
  const [fork, mate, race] = demos.map((d) => new Chess(d.fen))
  const wrong = new Chess(fork.fen())
  wrong.move('e5g6')
  assert(wrong.isCheck())
  assert(!wrong.attackers('d8', 'w').includes('g6'))
  demos.forEach((d, i) => {
    const b = [fork, mate, race][i]
    b.move(d.steps[0].move)
    if (b === fork)
      for (const square of ['h8', 'd8']) assert(b.attackers(square as Square, 'w').includes('f7'))
    b.move(d.steps[1].move)
    const result = b.move(d.steps[2].move)
    if (b === fork) assert.equal(result.captured, 'q')
    if (b === mate) assert(b.isCheckmate())
    if (b === race) {
      assert.equal(result.promotion, 'q')
      assert(b.isCheck())
      assert.deepEqual(b.moves(), ['Ka2'])
    }
  })
})
test('New drills prefer unseen positions then return to the oldest one, even with a short bank', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id }))
  assert.equal(nextDrill([a, b, c], a.id, [b]), c)
  assert.equal(nextDrill([a, b, c], a.id, [c, b, a]), c)
  assert.equal(nextDrill([a, b, c], a.id, [c, b, a, c]), b)
  assert.equal(nextDrill([a], a.id, [a]), a)
})
