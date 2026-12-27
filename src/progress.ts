import type { Attempt } from './academy'

// Compare local calendar dates so the day stays intact when the clocks change.
const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000

export function trainingDays(tries: Attempt[], count: 7 | 28, now: Date) {
  const first = dayNumber(now) - count + 1
  const days = Array.from({ length: count }, (_, i) => ({
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - count + 1),
    total: 0,
    solo: 0,
  }))
  for (const attempt of tries) {
    const day = days[dayNumber(new Date(attempt.at)) - first]
    if (!day) continue
    day.total++
    if (attempt.outcome === 'independent') day.solo++
  }
  return days
}

type Calculation = { correct: number; length: number; actualLength?: number; unverified?: boolean }

export function decisionScores(lab: Calculation[]) {
  const scores = new Map<number, { length: number; drills: number; hits: number; total: number }>()
  for (const run of lab) {
    if (run.unverified) continue
    const length = run.length
    const score = scores.get(length) ?? { length, drills: 0, hits: 0, total: 0 }
    score.drills++
    score.hits += run.correct
    score.total += run.actualLength ?? length
    scores.set(length, score)
  }
  return [...scores.values()].sort((a, b) => a.length - b.length)
}
