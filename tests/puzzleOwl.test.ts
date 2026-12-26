import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Move, type Square } from 'chess.js'
import { askChess } from '../src/askChess'
import { attemptQuestion, coachFact, coachTrace, previewMove, type Tip } from '../src/coachFacts'
import { challenge, challengeClues } from '../src/coachChallenge'
import { demos } from '../src/calculationExamples'
import bank from '../content/puzzles.json'
import variety from '../content/variety.json'
import { explain } from '../tutor.js'

function marked(tip: Pick<Tip, 'arrows' | 'highlights' | 'text'>, label: string) {
  const lit = new Set([...coachTrace(tip), ...(tip.highlights || [])])
  for (const square of tip.text.match(/\b[a-h][1-8]\b/g) || [])
    assert(lit.has(square), label + ' misses ' + square + ' in ' + tip.text)
}

function checkMove(after: Chess, m: Move, id: string) {
  const tag = id + ' ' + m.san
  const paths = [m.from + m.to]
  const row = m.from[1]
  if (m.isKingsideCastle()) paths.push('h' + row + 'f' + row)
  if (m.isQueensideCastle()) paths.push('a' + row + 'd' + row)
  // A preview is drawn on the original board and must not launch a second
  // arrow from a piece that has yet to arrive.
  const preview = previewMove(after, m)
  assert.deepEqual(preview.arrows, paths, tag)
  marked(preview, tag)
  const notation = askChess(after, 'What does ' + m.san + ' mean?')
  assert.equal(notation.title, 'Reading ' + m.san, tag)
  assert.deepEqual(notation.arrows, paths, tag)
  marked(notation, tag)
  const actual = coachFact(after, 'changed')
  marked(actual, tag)
  assert.deepEqual(actual.arrows?.slice(0, paths.length), paths, tag)
  const effects = actual.arrows?.slice(paths.length) || []
  for (const arrow of effects) {
    const from = arrow.slice(0, 2) as Square,
      to = arrow.slice(2) as Square
    assert.equal(after.get(from)?.color, m.color, tag)
    assert(after.attackers(to, m.color).includes(from), tag + ' false attack ' + arrow)
  }
  const text = explain(m.before, m.lan)
  assert.doesNotMatch(text, /undefined|NaN|Load a position/, tag)
  if (after.isCheck()) {
    const king = after.findPiece({ type: 'k', color: after.turn() })[0]
    assert.deepEqual(
      effects,
      after.attackers(king, m.color).map((s) => s + king),
      tag,
    )
    assert.match(text, after.isCheckmate() ? /checkmate/i : /check/i, tag)
  }
  if (m.isEnPassant()) {
    const removed = m.to[0] + m.from[1]
    assert(actual.highlights?.includes(removed), tag)
    assert(!after.get(removed as Square), tag)
    assert(text.includes(removed), tag)
  }
  if (m.promotion || /^[Bb]x/.test(m.san)) {
    const b = new Chess(m.before)
    const { question: query, legal } = attemptQuestion(b, m.lan)!
    assert(legal, tag)
    assert.equal(query, 'What if ' + m.san + '?', tag)
    assert.equal(askChess(b, query).move, m.lan, tag)
    assert.deepEqual(askChess(b, 'What does ' + m.san + ' mean?').arrows, paths, tag)
    assert.equal(b.fen(), m.before, tag)
  }
  assert.equal(after.fen(), m.after, tag)
}

test('Every puzzle and Calculation example has truthful previews, notation, move effects and spoiler-free owl choices', () => {
  const drills = [
    ...bank,
    ...variety,
    ...demos.map((d) => ({ id: d.title, fen: d.fen, moves: d.steps.map((s) => s.move) })),
  ]
  let count = 0,
    alternateMates = 0
  for (const x of drills) {
    let b = new Chess(x.fen)
    for (const [ply, move] of x.moves.entries()) {
      const quiz = challenge(b, true)
      assert.equal(quiz.from, undefined, x.id)
      const king = b.findPiece({ type: 'k', color: b.turn() })[0]
      for (const o of quiz.options) {
        assert.equal(o.correct, o.square === king, x.id)
        assert.deepEqual(challengeClues(b, quiz, o).highlights, [o.square], x.id)
      }
      // The puzzle's preferred line is only one possible solution. No
      // engine is needed to verify a different immediate mate.
      if (ply % 2 === 0)
        for (const san of b.moves().filter((s) => s.endsWith('#'))) {
          const candidate = b.move(san)
          if (candidate.lan !== move) {
            checkMove(b, candidate, x.id + ' alternate')
            assert.match(coachFact(b, 'changed').title, /Checkmate/)
            alternateMates++
          }
          b.undo()
        }
      const m = b.move(move)
      checkMove(b, m, x.id)
      // Give the next assertion only the current position and actual move.
      // Repetition history is checked separately in coachFacts.test.ts.
      b = new Chess(m.after)
      count++
    }
  }
  assert(alternateMates > 0)
  assert.equal(bank.length + variety.length, 6000)
  assert.equal(count, 25186 + demos.reduce((sum, d) => sum + d.steps.length, 0))
})

test('Alternative moves to the same square get the right piece, including b-file promotions', () => {
  const capture = new Chess('r1b1k1nr/pp1p1ppp/2n1p3/q7/8/2b2NP1/PPPBPPBP/R2QK2R w KQkq - 0 9')
  for (const [san, lan] of [
    ['Bxc3', 'd2c3'],
    ['bxc3', 'b2c3'],
  ]) {
    assert.deepEqual(askChess(capture, 'Explain ' + san).arrows, [lan])
    assert.equal(askChess(capture, 'What if ' + san).move, lan)
    checkMove(capture, capture.move(lan), 'ambiguous')
    capture.undo()
  }
  const promotion = new Chess('1r5k/5Q1p/3p4/3Pp2P/8/P7/Kp1n4/2R5 b - - 2 38')
  for (const code of ['n', 'q', 'b', 'r']) {
    const m = promotion.move('b2c1' + code)
    checkMove(promotion, m, 'underpromotion')
    promotion.undo()
  }
  const double = new Chess('5kr1/5P2/8/8/8/8/8/K4R2 w - - 0 1')
  const m = double.move('f7g8q')
  assert.match(explain(m.before, m.lan), /Double check.*promotes to a queen.*rook on f1/)
  checkMove(double, m, 'promotion with discovered check')
})
