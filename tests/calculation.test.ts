import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { demos, nextDrill, exampleCue } from '../src/calculationExamples'
import {
  predictionGrade,
  activeTarget,
  comparisonText,
  undoPrediction,
  candidateCue,
} from '../src/calculationLine'
import { puzzleById, replay } from '../src/academy'
import { traceLine } from '../src/trails'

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
test('Calculation diagrams show the active question, live attacks and the complete trail, including retries', () => {
  for (const demo of demos) {
    const b = new Chess(demo.fen)
    for (let step = 0; step <= demo.steps.length; step++) {
      const current = demo.steps[step]
      const wrong = current?.squares.find((s) => s !== current.move.slice(2, 4))
      for (const miss of wrong ? ['', wrong] : ['']) {
        const cue = exampleCue(demo, step, miss)
        const labels = new Set([...cue.highlights, ...cue.trail.squares, ...(current?.squares || [])])
        for (const sq of cue.text.match(/\b[a-h][1-8]\b/g) || [])
          assert(labels.has(sq), cue.text + ' misses ' + sq)
        if (current) assert(cue.highlights.includes(current.move.slice(0, 2)))
        if (miss) assert.deepEqual(cue.arrows, [])
        assert.deepEqual(cue.trail.squares, [...new Set(cue.arrows.flatMap(traceLine))])
        for (const arrow of cue.arrows) {
          const from = arrow.slice(0, 2) as Square
          const to = arrow.slice(2) as Square
          const previous = b.history({ verbose: true }).at(-1)
          if (previous && arrow === previous.from + previous.to) continue
          const piece = b.get(from)
          assert(piece && b.attackers(to, piece.color).includes(from), demo.title + ' ' + step + ' ' + arrow)
        }
      }
      if (current) b.move(current.move)
    }
  }
})

test('An alternate mate keeps its own checker, even on a restored prediction without a replacement line', () => {
  const { fen, moves } = puzzleById('02NvQ')!
  for (const u of ['e8e1', 'd2e1r']) {
    const b = replay(fen, [u])
    const target = activeTarget(moves, [u], b)
    const score = predictionGrade(moves, [u], target)
    assert.deepEqual(score, {
      correct: 1,
      first: -1,
      accepted: true,
      alternative: true,
      cursor: 1,
      length: 1,
    })
    assert.equal(comparisonText(score, b, false), 'Another mate!')
    assert.equal(comparisonText(score, replay(fen, moves), true), 'Training')
    assert.equal(comparisonText(score, new Chess(fen), false), 'Yours')
    assert.equal(predictionGrade(moves, [u], target, 0).correct, 0)
    assert.deepEqual(undoPrediction(moves, [u], target, false), {
      moves: [],
      line: undefined,
      verdict: undefined,
    })
  }
})

test('A shorter winning line counts actual decisions. An earlier miss cannot be erased by a later mate', () => {
  const fen = '7k/8/5KQ1/8/8/8/8/R7 w - - 0 1'
  const example = ['g6h6', 'h8g8', 'h6g7']
  const branch = ['a1a8']
  const grade = predictionGrade(example, branch, activeTarget(example, branch, replay(fen, branch)))
  assert.equal(grade.length, 1)
  assert.equal(grade.correct, 1)
  assert.equal(grade.first, -1)
  assert.equal(grade.cursor, 1)
  const other = ['g6e8', 'h8h7', 'a1h1']
  assert.deepEqual(undoPrediction(example, other, other, false).line, other)
  assert.equal(undoPrediction(example, other, other, true).line, undefined)

  const before = new Chess()
  before.move('f2f3')
  const actual = ['e7e5', 'g2g4', 'd8h4']
  const defended = ['e7e5', 'g2g3', 'b8c6']
  const b = replay(before.fen(), actual)
  assert(b.isCheckmate())
  assert.deepEqual(activeTarget(defended, actual, b), defended)
  const divergent = predictionGrade(defended, actual, defended)
  assert.equal(divergent.correct, 1)
  assert.equal(divergent.cursor, 2)
})

test('Engine previews draw only pieces moving on the current board and leave its position untouched', () => {
  const b = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  const key = b.fen()
  const castle = candidateCue(b, 'e1g1')
  assert.deepEqual(castle.arrows, ['e1g1', 'h1f1'])
  assert.match(castle.text, /would.*h1.*f1/)
  assert.equal(b.fen(), key)
  const alt = new Chess(puzzleById('02NvQ')!.fen)
  assert.deepEqual(candidateCue(alt, 'd2e1r').arrows, ['d2e1'])
  assert.deepEqual(candidateCue(alt, 'e8e1').arrows, ['e8e1'])
})

test('New drills prefer unseen positions then return to the oldest one, even with a short bank', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id }))
  assert.equal(nextDrill([a, b, c], a.id, [b]), c)
  assert.equal(nextDrill([a, b, c], a.id, [c, b, a]), c)
  assert.equal(nextDrill([a, b, c], a.id, [c, b, a, c]), b)
  assert.equal(nextDrill([a], a.id, [a]), a)
})
