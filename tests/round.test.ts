import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { accepted, lessons } from '../src/academy'
import { freePlayCues, moveChoices, quickReason, rehearsalCues } from '../src/round'
import { reactToMove } from '../src/gameReactions'
import { teachPlan } from '../src/teachPlan'

test('Guided choices play only legal moves with one accepted answer and relevant feedback', () => {
  let rounds = 0,
    turns = 0,
    lessonsWithNumbers = 0
  for (const lesson of lessons) {
    const b = new Chess(lesson.fen)
    const history: string[] = []
    const before = rounds
    for (const step of lesson.steps) {
      const pos = b.fen()
      const plan = teachPlan(lesson, history)
      const m = new Chess(pos).move(step.move)
      const reveal = rehearsalCues(plan, m, true, false)
      assert.equal(reveal.move, step.move)
      assert.deepEqual(reveal.arrows, [m.from + m.to])
      assert.deepEqual(reveal.focus, [m.from, m.to])
      assert.equal(reveal.path[0], m.from)
      assert.equal(reveal.path.at(-1), m.to)
      const retry = rehearsalCues(plan, m, false, true)
      assert.deepEqual(retry.arrows, [])
      assert.equal(retry.move, undefined)
      const task = rehearsalCues(plan, m, false, false)
      const king = b.findPiece({ type: 'k', color: b.turn() })[0]
      for (const a of task.arrows) {
        assert.equal(a.slice(2), king)
        assert(b.attackers(king, m.color === 'w' ? 'b' : 'w').some((s) => s === a.slice(0, 2)))
      }
      if (m.isEnPassant()) assert(!task.focus.includes(m.to[0] + m.from[1]))
      if (!lesson.test && !step.auto) {
        turns++
        const list = moveChoices(pos, step)
        if (list.length && plan.choices) {
          rounds++
          assert(list.length === 2 || list.length === 3)
          assert.equal(new Set(list.map((m) => m.to)).size, list.length)
          assert.deepEqual(
            list.filter((m) => accepted(pos, m.lan, step.move, step.any)).map((m) => m.lan),
            [step.move],
          )
          for (const m of list) {
            assert.equal(new Chess(pos).move(m.lan).after, m.after)
            if (m.lan !== step.move) {
              const why = quickReason(pos, m.lan, step)
              assert(why.length > 10 && !/undefined|null|NaN/.test(why))
            }
          }
        }
      }
      if (step.auto || step.move.length > 4) assert.deepEqual(moveChoices(pos, step), [])
      b.move(step.move)
      history.push(step.move)
    }
    if (rounds > before) lessonsWithNumbers++
  }
  console.log({ lessonsWithNumbers, rounds, turns })
  assert(rounds > 75)
})

test('Retry feedback accounts for the actual piece and the chosen promotion', () => {
  const reason = (id: string, move: string) => {
    const l = lessons.find((l) => l.id === id)!
    return quickReason(l.fen, move, l.steps[0])
  }
  assert.match(reason('c03-l01', 'h1f1'), /Start with the king/)
  assert.match(reason('c03-l04', 'c7c8r'), /right square.*queen/)
  assert.match(reason('c01-l01', 'g1g2'), /king.*rook/)
  assert.match(reason('bw-disambiguation', 'f1d2'), /different knight/)
})

test('Free play distinguishes a potential open line from a live attack and marks en passant removal', () => {
  const push = new Chess().move('f3')
  const open = freePlayCues(push, reactToMove(push))
  assert.deepEqual(open.arrows, [])
  assert.deepEqual(open.path, ['h4', 'g3', 'f2', 'e1'])
  const ep = new Chess('7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2').move('e5d6')
  const take = freePlayCues(ep, reactToMove(ep))
  assert.deepEqual(take.focus, ['d6', 'd5'])
  assert.deepEqual(take.arrows, ['e5d6'])
})
