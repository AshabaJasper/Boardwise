import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess, type Move, type Square } from 'chess.js'
import { lessons } from '../src/academy'
import { moveChoices } from '../src/round'
import { teachPlan } from '../src/teachPlan'

function decision(id: string, move: string) {
  const lesson = lessons.find((l) => l.id === id)!
  const index = lesson.steps.findIndex((s) => !s.auto && s.move === move)
  assert(index >= 0, id + ' ' + move)
  const moves = lesson.steps.slice(0, index).map((s) => s.move)
  const board = new Chess(lesson.fen)
  for (const u of moves) board.move(u)
  const { task } = teachPlan(lesson, moves)
  return { board, task, step: lesson.steps[index] }
}

test('A distinguishing clue picks one of the numbered moves even when several satisfy the broad goal', () => {
  const distance = (m: Move) => Math.abs(+m.from[1] - +m.to[1])
  const targets = (square: Square) => (m: Move) =>
    new Chess(m.after).attackers(square, m.color).includes(m.to)
  const cases: [string, string, RegExp, (m: Move) => boolean][] = [
    // Qg5+ and Qf5+ both check on row 5. Only Qf5+ stays on the same file.
    [
      'c04-l05',
      'f6f5',
      /same column.*row 5/,
      (m) => m.to[0] === m.from[0] && m.to[1] === '5' && m.san.endsWith('+'),
    ],
    ['c05-l03', 'e2e4', /two squares/, (m) => distance(m) === 2],
    ['c05-l04', 'e2e4', /two-square/, (m) => distance(m) === 2],
    ['c08-l02', 'c1f4', /one square past e3/, (m) => m.to[1] === '4' && targets('e3')(m)],
    ['c08-l05', 'c8f5', /controls e4/, targets('e4')],
    ['c09-l03', 'h2h3', /one square/, (m) => distance(m) === 1],
    ['bw-plan-test', 'h2h3', /one square/, (m) => distance(m) === 1],
    ['bw-repertoire', 'f1d3', /h7/, targets('h7')],
    ['bw-sleeping', 'b1c3', /attack d5/, targets('d5')],
    ['bw-club-test', 'b1c3', /defend your central pawn/, targets('e4')],
    ['bw-opera', 'b1c3', /attack d5 and guard e4/, (m) => targets('e4')(m) && targets('d5')(m)],
  ]
  for (const [id, move, clue, matches] of cases) {
    const { board, step, task } = decision(id, move)
    const options = moveChoices(board.fen(), step)
    assert(options.length > 1, id)
    assert.match(task, clue, id)
    assert.deepEqual(
      options.filter(matches).map((m) => m.lan),
      [move],
      id,
    )
  }
})

test('A learner moves the pawn before being asked to choose a promotion', () => {
  for (const [id, move] of [
    ['c03-l05', 'f7f8n'],
    ['c10-l06', 'c7c8n'],
  ]) {
    const { board, task } = decision(id, move)
    assert.match(task, /pawn.*last row.*[Cc]hoose.*king and queen/)
    const queen = board.findPiece({ type: 'q', color: 'b' })[0]
    const forks = board.moves({ verbose: true }).filter((m) => {
      if (!m.promotion) return false
      const next = new Chess(m.after)
      return next.isCheck() && next.attackers(queen, m.color).includes(m.to)
    })
    assert.deepEqual(
      forks.map((m) => m.lan),
      [move],
      id,
    )
  }
  // Both rook and queen give check here. The prompt must say which to pick.
  const { board, task } = decision('c09-l05', 'a7a8q')
  assert.deepEqual(
    board
      .moves()
      .filter((san) => san.startsWith('a8=') && san.endsWith('+'))
      .sort(),
    ['a8=Q+', 'a8=R+'],
  )
  assert.match(task, /pawn.*[Cc]hoose a queen/)
})
