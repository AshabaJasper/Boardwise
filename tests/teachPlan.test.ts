import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { lessons } from '../src/academy'
import { teachPlan } from '../src/teachPlan'
import base from '../content/lessons.json'
import extra from '../content/extension.json'

const IDs = new Set([...base, ...extra].flatMap((x) => x.lessons.map((l) => l.id)))
const course = lessons.filter((l) => IDs.has(l.id))
const get = (id: string) => course.find((l) => l.id === id)!
const square = /^[a-h][1-8]$/
const arrow = /^[a-h][1-8][a-h][1-8]$/

test('Each of the 260 decisions and 160 replies has a playable, spoiler-safe teaching plan', () => {
  let decisions = 0,
    replies = 0
  assert.equal(course.length, 103)
  for (const l of course) {
    const b = new Chess(l.fen)
    const moves: string[] = []
    const initial = JSON.stringify(l)
    for (let i = 0; i <= l.steps.length; i++) {
      const s = l.steps[i]
      const tag = l.id + ' step ' + i
      const saved = moves.slice()
      const plan = teachPlan(l, moves)
      assert.deepEqual(moves, saved)
      for (const sq of [...plan.focus, ...plan.afterFocus]) assert.match(sq, square, tag)
      for (const u of [...plan.arrows, ...plan.afterArrows]) {
        assert.match(u, arrow, tag)
        assert.notEqual(u.slice(0, 2), u.slice(2), tag)
      }
      if (i) {
        const prior = moves.at(-1)!.slice(0, 4)
        assert(plan.afterArrows.includes(prior), tag)
        assert(plan.afterFocus.includes(prior.slice(0, 2)) && plan.afterFocus.includes(prior.slice(2)), tag)
        assert.match(plan.after, /^[^.!?]+[.!?]$/, tag + ' ' + plan.after)
        assert(!plan.after.includes('undefined'), tag)
        assert(
          plan.after.includes(prior.slice(0, 2)) && plan.after.includes(prior.slice(2)),
          tag + ' ' + plan.after,
        )
      } else {
        assert.equal(plan.after, '')
        assert.deepEqual(plan.afterArrows, [])
      }
      if (!s) {
        assert.equal(plan.choices, undefined)
        continue
      }
      assert(plan.focus.length > 0)
      assert.match(plan.idea, /^[^.!?]+[.!?]$/, tag + ' ' + plan.idea)
      assert(plan.task.length > 4)
      const q = plan.choices!
      assert(q.hint && q.prompt, tag)
      assert.equal(q.options.length, 3, tag)
      const squares = q.options.map((o) => o.square)
      assert.equal(new Set(squares).size, 3, tag)
      assert.equal(q.options.filter((o) => o.correct).length, 1, tag)
      for (const o of q.options) {
        assert.match(o.square, square)
        assert(o.why.length >= 10, tag + ' ' + o.why)
        assert(!o.why.includes('undefined'), tag)
      }
      const src = s.move.slice(0, 2) as Square,
        dst = s.move.slice(2, 4)
      assert(!plan.focus.includes(dst), tag)
      assert(!plan.arrows.some((a) => a.includes(dst)), tag)
      if (s.auto) {
        replies++
        const legal = b.moves({ square: src, verbose: true })
        for (const o of q.options)
          assert.equal(
            o.correct,
            legal.some((m) => m.to === o.square),
            tag,
          )
        assert.equal(q.options.find((o) => o.correct)?.square, dst)
      } else {
        decisions++
        // En passant explicitly teaches the difference between the occupied
        // square and the empty one crossed in the immediately preceding move.
        if (l.id === 'c03-l03' && i === 0) {
          assert.equal(dst, 'd6')
          assert.equal(q.options.find((o) => o.correct)?.square, dst)
          assert(b.moves({ verbose: true }).some((m) => m.lan === s.move && m.isEnPassant()))
        } else {
          assert(!squares.includes(dst), tag)
          assert(!JSON.stringify(q).includes(dst), tag + ' reveals the answer in its feedback')
        }
        if (l.test) {
          assert(!squares.includes(src), tag)
          assert(!JSON.stringify(q).includes(src), tag)
          assert(!plan.focus.includes(src), tag)
          assert(!plan.task.includes(dst), tag)
        }
        const attack = q.prompt.match(/on ([a-h][1-8]) attack/)
        if (attack) {
          const origin = attack[1] as Square
          const p = b.get(origin)!
          for (const o of q.options)
            assert.equal(b.attackers(o.square as Square, p.color).includes(origin), o.correct, tag)
        }
      }
      b.move(s.move)
      moves.push(s.move)
    }
    assert.equal(initial, JSON.stringify(l))
  }
  assert.deepEqual({ decisions, replies }, { decisions: 260, replies: 160 })
})

test('First tasks and capture questions give concrete feedback without revealing the next destination', () => {
  const rook = teachPlan(get('c01-l01'), [])
  assert.match(rook.idea, /tower/)
  assert.equal(rook.choices?.options.find((o) => o.correct)?.square, 'd5')
  assert.match(teachPlan(get('c01-l01'), ['d4d7']).after, /d5 and d6/)
  const next = teachPlan(get('c01-l02'), [])
  assert.equal(next.task, 'Which black piece can your rook take?')
  assert(!JSON.stringify(next).includes('f3'))
  const bishop = teachPlan(get('c01-l03'), [])
  assert.equal(bishop.task, 'Take the black pawn with your bishop.')
  assert(!JSON.stringify(bishop).includes('h6'))
  assert.deepEqual(bishop, teachPlan(get('c01-l03'), []))
})

test('Every allowed alternative gets its own explanation and animation, including all promotions', () => {
  for (const l of course) {
    for (const [i, s] of l.steps.entries()) {
      for (const u of s.any || []) {
        const p = teachPlan(l, [...l.steps.slice(0, i).map((s) => s.move), u])
        assert.equal(p.afterArrows[0], u.slice(0, 4))
        assert(p.after.includes(u.slice(2, 4)))
        if (u[4])
          assert(
            p.after.includes(
              ({ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' } as Record<string, string>)[u[4]],
            ),
          )
      }
    }
  }
  const castle = teachPlan(get('c03-l01'), ['e1g1'])
  assert.deepEqual(castle.afterArrows, ['e1g1', 'h1f1'])
  const ep = teachPlan(get('c03-l03'), ['e5d6'])
  assert(ep.after.includes('d5'))
  const uncovered = teachPlan(get('c11-l02'), ['h2b8'])
  assert(uncovered.afterArrows.includes('h1h8'))
})
