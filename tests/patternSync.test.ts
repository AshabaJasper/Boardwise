import test from 'node:test'
import assert from 'node:assert/strict'
import { initial } from '../src/desk'
import { patterns, type PatternKey } from '../src/patternFacts'
import { applyProgress, captureProgress, mergeProgress, parseProgress } from '../src/syncProgress'

const [topic, second] = Object.keys(patterns) as PatternKey[]
const profile = () => ({ ...initial(), started: 10 })
const game = (at: number) => ({ id: 'game-' + at, at, topics: [topic] })
const rep = (at: number) => ({ id: 'practice-' + at, at, topic, solo: true })
const wire = (v: unknown) => parseProgress(JSON.parse(JSON.stringify(v)))

test('Only topic observations and practice results travel, including a game with no mistakes', () => {
  const hidden = { moves: ['e2e4'], fen: 'private position', name: 'private opponent', note: 'private note' }
  const owlMemory = {
    games: [{ ...game(20), ...hidden }, { ...game(30), topics: [] }],
    reps: [{ ...rep(40), solo: false, ...hidden }],
    ...hidden,
  }
  const local = { ...profile(), games: [hidden], owlMemory, owlCache: [hidden] }
  const original = structuredClone(local)
  const payload = captureProgress(local)
  assert.deepEqual(payload.owlMemory, {
    games: [game(20), { ...game(30), topics: [] }],
    reps: [{ ...rep(40), solo: false }],
  })
  assert(!JSON.stringify(payload).includes('private'))
  assert(!JSON.stringify(payload).includes('e2e4'))
  assert(!Object.hasOwn(payload, 'owlCache'))
  assert.deepEqual(local, original)
  const remote = wire({ ...payload, owlMemory })
  assert.deepEqual(remote, payload)
  const phone = { ...profile(), owlCache: [] }
  const synced = applyProgress(phone, remote)
  assert.deepEqual(synced.owlMemory, payload.owlMemory)
  assert.equal(synced.games, phone.games)
  assert.equal(synced.owlCache, phone.owlCache)
  assert.equal(synced.train, phone.train)
  assert.equal(applyProgress(synced, remote), synced)
})

test('A version 1 device without owl memory can still sync and cannot erase local topics', () => {
  const old = wire(captureProgress(profile()))
  assert.equal(Object.hasOwn(old, 'owlMemory'), false)
  assert.deepEqual(wire({ ...old, owlMemory: { games: [], reps: [] } }), old)
  assert.deepEqual(mergeProgress(old, old), old)
  const current = { ...profile(), owlMemory: { games: [game(20)], reps: [rep(30)] } }
  const next = captureProgress(current, old)
  assert.equal(next.version, 1)
  assert.deepEqual(mergeProgress(next, old), next)
  assert.deepEqual(mergeProgress(old, next), next)
  assert.equal(applyProgress(current, old), current)
})

test('Independent owl observations converge after offline play, including equal timestamps', () => {
  const laptop = {
    ...profile(),
    owlMemory: { games: [game(5), game(10)], reps: [rep(15), rep(20)] },
  }
  const phone = {
    ...profile(),
    owlMemory: {
      games: [game(5), { id: 'a', at: 10, topics: [second] }],
      reps: [rep(15), { id: 'z', at: 20, topic: second, solo: false }],
    },
  }
  const left = captureProgress(laptop)
  const right = captureProgress(phone)
  const merged = mergeProgress(left, right)
  assert.equal(JSON.stringify(merged), JSON.stringify(mergeProgress(right, left)))
  assert.deepEqual(merged.owlMemory?.games.map((g) => g.id), ['game-5', 'a', 'game-10'])
  assert.deepEqual(merged.owlMemory?.reps.map((r) => r.id), ['practice-15', 'practice-20', 'z'])
  assert.deepEqual(mergeProgress(merged, left), merged)
  assert.deepEqual(mergeProgress(merged, right), merged)
  const restored = applyProgress(laptop, wire(merged))
  assert.equal(JSON.stringify(captureProgress(restored, merged)), JSON.stringify(merged))
  assert.equal(applyProgress(restored, merged), restored)
})

test('Two analyses of the same copied game count once, even when local keys are ordered differently', () => {
  const { id, at } = game(8)
  const [first, last] = [topic, second].sort()
  const a = {
    ...profile(),
    owlMemory: { games: [{ topics: [first], id, at }], reps: [] },
  }
  const b = {
    ...profile(),
    owlMemory: { games: [{ id, at, topics: [last] }], reps: [] },
  }
  const laptop = captureProgress(a)
  const phone = captureProgress(b)
  const merged = mergeProgress(laptop, phone)
  assert.equal(merged.owlMemory?.games.length, 1)
  assert.deepEqual(mergeProgress(phone, laptop), merged)
  assert.deepEqual(captureProgress(applyProgress(a, merged)), merged)
  assert.deepEqual(captureProgress(applyProgress(b, merged)), merged)
})

test('Merging two full devices keeps the newest observations in a bounded, repeatable window', () => {
  const device = (base: number) =>
    captureProgress({
      ...profile(),
      owlMemory: {
        games: Array.from({ length: 40 }, (_, i) => game(2 * i + base)),
        reps: Array.from({ length: 120 }, (_, i) => rep(2 * i + base)),
      },
    })
  const a = device(1)
  const b = device(2)
  const merged = wire(mergeProgress(a, b))
  assert.deepEqual(merged.owlMemory?.games, Array.from({ length: 40 }, (_, i) => game(41 + i)))
  assert.deepEqual(merged.owlMemory?.reps, Array.from({ length: 120 }, (_, i) => rep(121 + i)))
  assert.deepEqual(mergeProgress(a, merged), merged)
  assert.deepEqual(mergeProgress(merged, b), merged)
})

test('Reject malformed topics, unbounded lists and invalid practice records before applying a sync', () => {
  const old = captureProgress(profile())
  const badGames = [
    null,
    { ...game(1), id: '' },
    { ...game(1), id: 'a'.repeat(65) },
    { ...game(1), id: 'two words' },
    { ...game(1), id: '__proto__' },
    game(-1),
    game(1.5),
    { ...game(1), topics: [topic, topic] },
    { ...game(1), topics: ['not-a-topic'] },
    { ...game(1), topics: ['constructor'] },
    { ...game(1), topics: topic },
    { ...game(1), topics: Object.keys(patterns).slice(0, 4).concat([topic]) },
  ]
  const badReps = [
    { ...rep(1), id: 7 },
    { ...rep(1), topic: 'unknown' },
    { ...rep(1), solo: 'yes' },
    rep(Number.MAX_VALUE),
  ]
  for (const owlMemory of [
    null,
    {},
    ...badGames.map((row) => ({ games: [row], reps: [] })),
    ...badReps.map((row) => ({ games: [], reps: [row] })),
    { games: Array.from({ length: 41 }, (_, i) => game(i)), reps: [] },
    { games: [], reps: Array.from({ length: 121 }, (_, i) => rep(i)) },
  ])
    assert.throws(() => wire({ ...old, owlMemory }), /Invalid Boardwise learning progress/)
})
