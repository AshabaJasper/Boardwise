import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { lessons, replay } from '../src/academy'
import { lessonFeedback } from '../src/lessonFeedback'
import { lessonFilm } from '../src/lessonFilm'
import { passingPush } from '../src/passingPush'
import { moveChoices, quickReason } from '../src/round'
import { specialCorrection, teachPlan } from '../src/teachPlan'

const lesson = (id: string) => lessons.find((l) => l.id === id)!
function choice(id: string, ply = 0) {
  const l = lesson(id)
  const plan = teachPlan(
    l,
    l.steps.slice(0, ply).map((s) => s.move),
  )
  return plan.choices!.options.find((o) => o.correct)!
}

test('Both preparatory moves reproduce the real lesson position, including the one-turn capture right', () => {
  for (const [id, move, passed] of [
    ['c03-l03', 'd7d5', 'd6'],
    ['bw-window', 'c7c5', 'c6'],
  ]) {
    const l = lesson(id)
    const original = JSON.stringify(l)
    const preview = passingPush(l)!
    assert.equal(preview.move.color, 'b')
    assert.equal(preview.move.lan, move)
    assert.equal(preview.crossed, passed)
    assert.equal(new Chess(preview.move.before).move(move).after, l.fen)
    const board = new Chess(l.fen)
    assert.equal(board.moves({ verbose: true }).find((m) => m.isEnPassant())?.to, passed)
    assert.equal(JSON.stringify(l), original)
    assert.deepEqual(passingPush(l), preview)
  }
  assert.equal(passingPush(lesson('c01-l01')), undefined)
  assert.equal(passingPush({ ...lesson('c03-l03'), fen: new Chess().fen() }), undefined)
})

test('Spot the crossed square, then play the take. Attacking f6 does not permit a capture there', () => {
  const l = lesson('c03-l03')
  const step = l.steps[0]
  const plan = teachPlan(l, [])
  const q = plan.choices!
  const board = new Chess(l.fen)
  assert.match(plan.idea, /d7.*d5.*one turn/)
  assert.match(q.prompt, /empty square.*cross/)
  assert.equal(choice(l.id).square, 'd6')
  assert.match(plan.task, /e5.*d6.*d5/)
  for (const square of ['d6', 'f6'] as const) assert(board.attackers(square, 'w').includes('e5'))
  assert.match(q.options.find((o) => o.square === 'f6')!.why, /d-column/)
  assert.match(q.options.find((o) => o.square === 'd5')!.why, /stopped/)
  assert.match(specialCorrection(l, 0, 'e5d5')!, /empty square/)
  assert.match(specialCorrection(l, 0, 'e5f6')!, /other diagonal/)
  assert.match(specialCorrection(l, 0, 'e5e6')!, /straight/)
  assert.match(quickReason(l.fen, 'e5e6', step), /empty square it crossed/)
  assert.deepEqual(
    moveChoices(l.fen, step)
      .map((m) => m.to)
      .sort(),
    ['d6', 'e6'],
  )
  const m = board.move('e5d6')
  assert(m.isEnPassant())
  assert.equal(board.get('d5'), undefined)
  assert.equal(board.get('d6')?.color, 'w')
  assert.match(lessonFeedback(l, true), /e5.*d6.*d5.*very next move/)
  const [before, travel, after] = lessonFilm(m, step.why)
  assert.match(before.text, /d7.*d5.*d6/)
  assert.deepEqual(travel.arrows, ['e5d6'])
  assert.deepEqual(after.focus, ['d6', 'd5'])
  assert.deepEqual(after.arrows, [])
  assert.match(after.title, /One turn/)
})

test('Waiting one move removes the capture even when both pawns stay where they were', () => {
  const l = lesson('bw-window')
  const b = new Chess(l.fen)
  assert.equal(choice(l.id).square, 'c6')
  assert.match(specialCorrection(l, 0, 'd5c6')!, /works now/)
  assert(b.moves().includes('dxc6'))
  const decline = b.move('f2f3')
  const [before, , after] = lessonFilm(decline, '')
  assert.match(before.text, /d5.*c6/)
  assert.match(after.text, /f3.*c6/)
  b.move('h8h7')
  assert.equal(b.get('c5')?.type, 'p')
  assert.equal(b.get('d5')?.type, 'p')
  assert.deepEqual(b.moves({ square: 'd5' }), ['d6'])
  assert.equal(choice(l.id, 2).square, 'c6')
  assert.match(choice(l.id, 2).why, /too late/)
  assert.match(specialCorrection(l, 2, 'd5c6')!, /passed/)
  assert.match(teachPlan(l, ['f2f3', 'h8h7']).task, /expired.*straight ahead/)
})

test('Castling follows the path of the king and distinguishes a rook crossing an attacked square', () => {
  for (const [id, crossing, reason] of [
    ['c03-l01', 'f1', /O-O/],
    ['c03-l02', 'b1', /b1/],
    ['bw-transit', 'f1', /f1/],
  ] as const) {
    const l = lesson(id)
    const b = new Chess(l.fen)
    assert.equal(choice(id).square, crossing)
    const [before, travel, after] = lessonFilm(b.move(l.steps[0].move), '')
    assert.match(before.text, /haven’t moved.*safe/)
    assert.match(travel.text, /king crosses.*rook moves/)
    assert.equal(travel.arrows.length, 2)
    assert.match(after.title + after.text, reason)
  }
  assert.match(specialCorrection(lesson('bw-transit'), 0, 'e1g1')!, /f8.*f1/)
})

test('Promotion is immediate and the new knight attacks both the king and queen', () => {
  const queen = lesson('c03-l04')
  assert.equal(choice(queen.id).square, 'c7')
  const [, move, result] = lessonFilm(new Chess(queen.fen).move('c7c8q'), '')
  assert.match(move.text, /queen.*c8.*same move/)
  assert.match(result.text, /other side moves next/)
  const fork = lesson('c03-l05')
  const b = replay(fork.fen, ['f7f8n'])
  assert.equal(choice(fork.id).square, 'd7')
  const effect = lessonFilm(b.history({ verbose: true })[0], '')[2]
  assert.match(effect.title, /knight fork/)
  for (const square of ['h7', 'd7'] as const) {
    assert(b.attackers(square, 'w').includes('f8'))
    assert(effect.path.includes(square))
  }
  assert.match(specialCorrection(fork, 0, 'f7f8q')!, /L-shaped/)
})
