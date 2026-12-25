import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  puzzles,
  puzzleById,
  candidates,
  matchingPuzzles,
  record,
  type Attempt,
  type Puzzle,
} from '../src/academy'
import { rememberPuzzles, rotatePuzzles, pickPuzzle, signature, setNames } from '../src/puzzleMix'

test('Adaptive shortlist keeps the same order as a stable full ranking, even at a tied cutoff', () => {
  const pool = puzzles.slice(0, 200).map((p, i) => ({ ...p, rating: 600 + (i % 12) - 3 }))
  const index = new Map(pool.map((p) => [p.id, p]))
  const sorted = [...pool].sort((a, b) => Math.abs(a.rating - 600) - Math.abs(b.rating - 600))
  assert.deepEqual(rotatePuzzles(pool, index, []), sorted.slice(0, 22))
  assert.deepEqual(rotatePuzzles(pool.slice(0, 2), index, []), [pool[1], pool[0]])
  assert.deepEqual(rotatePuzzles([], index, []), [])
})

test('Resume prefers a saved retry. The mistakes queue respects the latest puzzle attempt.', () => {
  const first = puzzles[0],
    second = puzzles[1]
  const retry = { ...first, themes: ['personal'] }
  assert.equal(puzzleById(first.id), first)
  assert.equal(puzzleById(first.id, [retry]), retry)
  assert.equal(puzzleById('missing'), undefined)
  const attempts = [
    record([], 'puzzle', first.id, first.themes, 'incorrect', 1),
    record([], 'puzzle', second.id, second.themes, 'hinted', 2),
    record([], 'puzzle', first.id, first.themes, 'independent', 3),
  ]
  assert.deepEqual(matchingPuzzles({ queue: 'My mistakes' }, attempts, [retry]), [retry, second])
})

test('Every puzzle set offers distinct boards from both perspectives', () => {
  for (const pack of setNames) {
    const options = matchingPuzzles({ pack }, [], [])
    assert(options.length >= 30, pack)
    assert.equal(new Set(options.map((p) => p.id)).size, options.length)
    for (const side of ['w', 'b']) assert(options.some((x) => x.fen.split(' ')[1] === side))
    if (pack === 'mixed') assert.equal(options.length, puzzles.length)
    if (pack === 'quick') assert(options.every((p) => p.rating! <= 950 && p.moves.length <= 3))
    if (pack === 'deep') assert(options.every((p) => p.moves.length >= 7))
    if (pack === 'tactics')
      assert(options.every((p) => p.themes.includes('fork') || p.themes.includes('pin')))
  }
})

test('Mixed warmup rotates colours, skills, ratings and lengths without repeating after a restart', () => {
  const seen: Puzzle[] = []
  const attempts: Attempt[] = []
  let history: string[] = []
  for (let n = 0; n < 25; n++) {
    const last = seen.at(-1)?.id
    const x = candidates({}, attempts, [], last, history)[0]
    assert(!seen.some((y) => x.id === y.id))
    seen.push(x)
    history = rememberPuzzles(history, x.id)
    attempts.push(record(attempts, 'puzzle', x.id, x.themes, 'skipped'))
    if (n === 10) history = JSON.parse(JSON.stringify(history))
  }
  assert(new Set(seen.map(signature)).size >= 6)
  assert(new Set(seen.map((x) => x.moves.length)).size >= 3)
  assert(new Set(seen.map((x) => x.rating)).size >= 6)
  const white = seen.filter((x) => x.fen.split(' ')[1] === 'w').length
  assert(white >= 8 && white <= 17)
})

test('Themed filters and review queues stay exact when recent puzzles are excluded', () => {
  const filters = { pack: 'tactics' as const, theme: 'fork', side: 'b', min: 800, max: 1800 }
  const options = candidates(filters, [], [])
  assert(options.length > 0)
  assert(
    options.every(
      (x) =>
        x.themes.includes('fork') && x.fen.split(' ')[1] === 'b' && x.rating! >= 800 && x.rating! <= 1800,
    ),
  )
  const p = options[0]
  const record1 = record([], 'puzzle', p.id, p.themes, 'incorrect', 1)
  assert.deepEqual(candidates({ ...filters, queue: 'Due now' }, [record1], [], undefined, [p.id]), [p])
  assert.deepEqual(candidates({ ...filters, queue: 'Due now' }, [record1], [], p.id), [])
  assert.deepEqual(candidates({ queue: 'Personal' }, [record1], [p]), [p])
})

test('Shuffling exhausts a small set before revisiting the oldest position', () => {
  const pool = puzzles.slice(0, 3)
  const [x, y, z] = pool.map((q) => q.id)
  const initial = rememberPuzzles([], x, z)
  assert.equal(pickPuzzle(pool, true, initial)?.id, y)
  const exhausted = rememberPuzzles(initial, y)
  assert.equal(pickPuzzle(pool, true, exhausted)?.id, x)
  assert.deepEqual(rememberPuzzles(exhausted, x), [z, y, x])
  assert.equal(rememberPuzzles([], ...puzzles.slice(0, 90).map((q) => q.id)).length, 64)
  assert.equal(pickPuzzle([], true, exhausted), undefined)
})
