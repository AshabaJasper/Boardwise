import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { chapters, lessons } from '../src/academy'
import { initial, hydrate } from '../src/desk'
import { warmups, showWelcome, recommendation, startPatch, goalFor } from '../src/journey'
import { goals } from '../src/lessonGoals'

test('All six cropped board exercises have one legal target and a clue for each miss', () => {
  assert.equal(warmups.length, 6)
  for (const q of warmups) {
    const board = new Chess('7k/8/8/8/8/8/8/7K w - - 0 1')
    if (q.piece === 'k') board.remove('h1')
    board.put({ type: q.piece, color: 'w' }, q.from as Square)
    const legal = new Set(board.moves({ square: q.from as Square, verbose: true }).map((m) => m.to))
    assert.equal(new Set(q.targets).size, 3)
    assert.deepEqual(
      q.targets.filter((s) => legal.has(s as Square)),
      [q.answer],
    )
    for (const s of q.targets) {
      assert.match(s, /^[a-d][1-4]$/)
      if (s !== q.answer) assert(q.misses[s]?.length > 8)
    }
  }
})
test('The guide appears once, preserves an in-progress lesson and leaves games and drills alone', () => {
  const p = initial()
  assert(showWelcome(p))
  assert(!showWelcome({ ...p, guideSeen: true }))
  assert(!showWelcome({ ...p, guideOpen: true, game: { mode: 'competitive' } }))
  assert(!showWelcome({ ...p, game: { mode: 'friendly' } }))
  for (const page of ['puzzles', 'review', 'study', 'lab', 'play']) assert(!showWelcome({ ...p, page }))
  const old = {
    ...p,
    prefs: { ...p.prefs, narrate: true },
    train: { learn: { id: 'c01-l04', moves: ['d1a4', 'c7c6'], cursor: 2, helped: true } },
  }
  const prev = hydrate(old),
    rec = recommendation(prev)
  assert.equal(rec.lesson.id, old.train.learn.id)
  assert(rec.resuming)
  assert.deepEqual(startPatch(prev, rec.lesson), {})
  const next = { ...prev, ...startPatch(prev, lessons[0]) }
  assert.deepEqual(startPatch(next, rec.lesson).train?.learn, old.train.learn)
  assert.deepEqual(startPatch(next, rec.lesson, true).train?.learn, { id: rec.lesson.id, practice: false })
  assert.deepEqual(prev.train, old.train)
})
test('Progress points to the next chapter after completion, every built-in goal is present', () => {
  const p = initial(),
    done: Record<string, object> = {}
  for (const chapter of chapters) {
    for (const lesson of chapter.lessons) {
      if (lesson.id in goals) assert(goalFor(lesson).length >= 10, lesson.id)
      assert.equal(recommendation({ ...p, done }).lesson.id, lesson.id)
      done[lesson.id] = { independent: true }
    }
  }
  assert.equal(lessons.filter((l) => Object.hasOwn(goals, l.id)).length, 103)
  assert(recommendation({ ...p, done }).allDone)
})
