import test from 'node:test'
import assert from 'node:assert/strict'
import { chapters, lessons, type Lesson } from '../src/academy'
import { initial } from '../src/desk'
import { nextLesson, recommendation, savedLesson, startPatch } from '../src/journey'

const finished = (lesson: Lesson) => ({ id: lesson.id, moves: lesson.steps.map((s) => s.move) })
const completed = (course: Lesson[]) => Object.fromEntries(course.map((l) => [l.id, { independent: true }]))

test('A search jump stays in sequence after a break and skips previously solved lessons', () => {
  const chapter = chapters[4]
  const [first, second, third] = chapter.lessons
  const p = { ...initial(), train: { learn: finished(first) }, done: completed([first, second]) }
  assert.equal(nextLesson(p, first), third)
  const result = recommendation(p)
  assert.equal(result.lesson, third)
  assert.equal(result.chapter, chapter)
  assert.equal(result.count, 2)
  assert(!result.resuming)
  assert(!result.allDone)
})

test('The last challenge in a chapter leads straight into the next chapter', () => {
  for (const [index, chapter] of chapters.slice(0, -1).entries()) {
    const challenge = chapter.lessons.at(-1)!
    const p = { ...initial(), train: { learn: finished(challenge) }, done: completed(chapter.lessons) }
    assert.equal(nextLesson(p, challenge), chapters[index + 1].lessons[0])
    assert.equal(recommendation(p).chapter, chapters[index + 1])
  }
})

test('The final lesson circles back to the first gap, or stops when all badges are earned', () => {
  const last = lessons.at(-1)!
  const gap = lessons[3]
  const p = {
    ...initial(),
    train: { learn: finished(last) },
    done: completed(lessons.filter((l) => l !== gap)),
  }
  assert.equal(nextLesson(p, last), gap)
  assert.equal(recommendation(p).lesson, gap)
  assert.equal(nextLesson(p, gap), undefined)
  p.done[gap.id] = { independent: true }
  assert.equal(nextLesson(p, last), undefined)
  assert(recommendation(p).allDone)
  assert(!recommendation(p).resuming)
})

test('A paused exercise is restored exactly when it becomes the next lesson', () => {
  const [first, second] = lessons
  for (const work of [
    { spot: 'd5' },
    { feedback: 'Try again' },
    { numbered: true },
    { skipped: true },
    { hint: 2 },
  ]) {
    const state = { id: second.id, ...work }
    const p = { ...initial(), train: { learn: state } }
    const jump = startPatch(p, first).train!
    assert.deepEqual(jump.bookmarks[second.id], state)
    const after = { ...p, train: { ...jump, learn: finished(first) }, done: completed([first]) }
    const result = recommendation(after)
    assert.equal(result.lesson, second)
    assert(result.resuming)
    assert.deepEqual(savedLesson(after, second), state)
    const resumed = startPatch(after, second).train!
    assert.deepEqual(resumed.learn, state)
    assert.deepEqual(resumed.bookmarks, {})
    assert.deepEqual(startPatch(after, second, true).train!.learn, { id: second.id, practice: false })
    assert.deepEqual(p.train.learn, state)
  }
})

test('A finished or mismatched bookmark cannot reopen a result as the next exercise', () => {
  const [first, second] = lessons
  for (const stale of [finished(first), { id: second.id, hint: 2 }]) {
    const p = { ...initial(), train: { bookmarks: { [first.id]: stale } } }
    assert.equal(savedLesson(p, first), undefined)
    assert(!recommendation(p).resuming)
    assert.deepEqual(startPatch(p, first).train!.learn, { id: first.id, practice: false })
  }
})

test('An idle completed lesson advances, but a deliberate practice run can be resumed', () => {
  const [first, second] = lessons
  const p = { ...initial(), done: completed([first]), train: { learn: { id: first.id } } }
  assert.equal(recommendation(p).lesson, second)
  const practice = { ...p, ...startPatch(p, first, true, true) }
  assert.equal(recommendation(practice).lesson, first)
  assert(recommendation(practice).resuming)
})
