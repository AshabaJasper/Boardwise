import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import base from '../content/lessons.json'
import extra from '../content/extension.json'
import { lessons, type Lesson } from '../src/academy'
import { recall } from '../src/recall'
import { lessonFeedback, lessonHints } from '../src/lessonFeedback'

const builtIn = new Set([...base, ...extra].flatMap((c) => c.lessons.map((l) => l.id)))
const course = lessons.filter((l) => builtIn.has(l.id))
function lesson(id: string) {
  return course.find((l) => l.id === id)!
}
function board(id: string, steps = Infinity) {
  const l = lesson(id),
    b = new Chess(l.fen)
  for (const s of l.steps.slice(0, steps)) assert.equal(b.move(s.move).lan, s.move, id)
  return b
}

test('Every built-in recall question has a distinct one-sentence clue and a separate short explanation', () => {
  assert.equal(course.length, 103)
  assert.deepEqual(Object.keys(lessonHints).sort(), [...builtIn].sort())
  assert.equal(new Set(Object.values(lessonHints)).size, course.length)
  for (const l of course) {
    board(l.id)
    const quiz = l.quiz || recall[l.id]
    assert(quiz, l.id)
    const hint = lessonFeedback(l, false),
      answer = lessonFeedback(l, true)
    assert.equal(hint, lessonHints[l.id])
    assert.match(hint, /^[^.!?]+[.!?]$/, l.id)
    assert(hint.length <= 115, l.id)
    assert(answer.length > 15 && answer.length <= 125, l.id)
    assert.notEqual(hint, answer)
    for (const option of quiz.slice(1)) assert(!hint.toLowerCase().includes(option.toLowerCase()), l.id)
  }
})

test('The rook can repeat the trip through d5 and d6 even after leaving its initial square', () => {
  const l = lesson('c01-l01'),
    b = board(l.id, 0)
  assert.equal(b.get('d4')?.type, 'r')
  assert.equal(b.get('d5'), undefined)
  assert.equal(b.get('d6'), undefined)
  for (const san of ['Rd7', 'Kh8', 'Rd4', 'Kg8', 'Rd7']) b.move(san)
  for (const correct of [true, false]) {
    const feedback = lessonFeedback(l, correct)
    assert.match(feedback, /d5.*d6/)
    assert.match(feedback, /later turn|any turn/)
  }
})

test('Opening explanations match the capture, diagonal, queen turns, knight, pawns, kings and transfer', () => {
  assert.equal(board('c01-l02', 0).get('f3')?.type, 'n')
  assert.equal(board('c01-l02').get('f3')?.type, 'r')
  const bishop = board('c01-l03')
  assert.equal(bishop.squareColor('c1'), bishop.squareColor('h6'))
  assert.deepEqual(board('c01-l04').history(), ['Qa4+', 'c6', 'Qxa6'])
  const jump = board('c01-l05')
  assert.equal(jump.get('f3')?.type, 'n')
  assert.equal(jump.findPiece({ type: 'p', color: 'w' }).length, 8)
  assert.equal(board('c01-l06').get('e6')?.type, 'p')
  assert.equal(board('c01-l07').history({ verbose: true })[0].captured, 'n')
  const kings = board('c01-l08')
  assert(kings.attackers('d3', 'b').includes('c4'))
  assert(!kings.isAttacked('d2', 'b'))
  const rook = board('bw-board-test', 0)
  assert(rook.moves({ square: 'c2' }).includes('Rxf2'))
  assert(!rook.moves({ square: 'c2', verbose: true }).some((m) => m.to === 'f7'))
  for (const l of course.slice(0, 9)) {
    const text = lessonFeedback(l, true)
    assert.notEqual(text, l.takeaway)
    assert.notEqual(text, l.steps.at(-1)?.why)
  }
})

test('Tactical hints match the two checks, exposed rook, overload, opened bishop diagonal and bridge', () => {
  assert.equal(board('bw-two-checks', 0).attackers('e1', 'b').length, 2)
  assert(board('c06-l05', 1).attackers('e8', 'w').includes('e1'))
  const overload = board('bw-overload-test')
  for (const m of ['Qxd7', 'Ra8+', 'Qe8', 'Rxe8#']) overload.move(m)
  assert(overload.isCheckmate())
  const before = board('bw-bishop-pair', 0),
    after = board('bw-bishop-pair', 1)
  assert.notEqual(before.squareColor('b1'), before.squareColor('c3'))
  assert(!before.attackers('h7', 'w').includes('b1'))
  assert(after.attackers('h7', 'w').includes('b1'))
  assert(board('bw-lucena').attackers('b4', 'w').includes('b5'))
  assert(board('c11-l04').attackers('h7', 'b').includes('h1'))
  assert(board('bw-club-test', 9).moves().includes('Nxe5'))
})

test('Imported lessons fall back to their own hints and explanations', () => {
  const original = lesson('c01-l01')
  for (const id of ['imported-rook', 'constructor']) {
    const local: Lesson = { ...original, id }
    assert.equal(lessonFeedback(local, false), local.steps[0].hint)
    assert.equal(lessonFeedback(local, true), local.steps[0].why)
  }
})
