import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { accepted, lessons } from '../src/academy'
import { moveChoices, quickReason } from '../src/round'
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
