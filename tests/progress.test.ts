import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionScores, trainingDays } from '../src/progress'
import type { Attempt } from '../src/academy'

test('Practice totals include the full first and last local days and exclude neighbouring days', () => {
  const now = new Date(2026, 2, 10, 12)
  const attempt = (day: number, hour: number, outcome: Attempt['outcome'] = 'independent'): Attempt => ({
    id: 'example',
    at: new Date(2026, 2, day, hour).getTime(),
    kind: 'lesson',
    themes: [],
    due: 0,
    level: 0,
    review: false,
    outcome,
  })
  const tries = [attempt(3, 23), attempt(4, 0), attempt(10, 0, 'hinted'), attempt(10, 9), attempt(11, 0)]
  const week = trainingDays(tries, 7, now)
  assert.deepEqual(
    week.map((d) => d.total),
    [1, 0, 0, 0, 0, 0, 2],
  )
  assert.deepEqual(
    week.map((d) => d.solo),
    [1, 0, 0, 0, 0, 0, 1],
  )
  const month = trainingDays(tries, 28, now)
  assert.deepEqual(month.slice(-7), week)
  assert.equal(month[20].total, 1)
  assert.equal(month[0].date.getMonth(), 1)
  assert.equal(
    trainingDays([], 7, now).every((d) => !d.total),
    true,
  )
})

test('Calculation aggregates decisions by chosen length, keeping verified shorter mates', () => {
  assert.deepEqual(
    decisionScores([
      { length: 5, correct: 2, actualLength: 2 },
      { length: 3, correct: 1 },
      { length: 5, correct: 4 },
      { length: 3, correct: 2, unverified: true },
    ]),
    [
      { length: 3, drills: 1, hits: 1, total: 3 },
      { length: 5, drills: 2, hits: 6, total: 7 },
    ],
  )
  assert.deepEqual(decisionScores([{ length: 7, correct: 7, unverified: true }]), [])
})
