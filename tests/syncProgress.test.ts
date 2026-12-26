import test from 'node:test'
import assert from 'node:assert/strict'
import { chapters, lessons, puzzles, record } from '../src/academy'
import { initial } from '../src/desk'
import { recommendation, startPatch } from '../src/journey'
import { recall } from '../src/recall'
import kh7 from '../content/kh7.json'
import {
  applyProgress,
  captureProgress,
  mergeProgress,
  parseProgress,
  type Progress,
} from '../src/syncProgress'

const profile = (train = {}) => ({ ...initial(), started: 10, train })
const wire = (p: Progress) => parseProgress(JSON.parse(JSON.stringify(p)))
const [rook, capture, , queen] = lessons
const puzzle = puzzles.find((p) => p.moves.length === 3)!
const lesson = { id: queen.id, moves: ['d1a4', 'c7c6'], cursor: 2, hint: 1, helped: true }
const rookie = { id: rook.id, spot: 'd5', quick: true }

test('A paired phone can continue the exact lesson, reply, hint, cursor and quick check', () => {
  const laptop = profile({ learn: lesson, bookmarks: { [rook.id]: rookie } })
  const remote = wire(captureProgress(laptop, undefined, 100))
  const phone = profile({ learn: { id: capture.id } })
  const joined = mergeProgress(remote, captureProgress(phone, undefined, 0))
  const resumed = applyProgress(phone, joined)
  assert.deepEqual(resumed.train.learn, lesson)
  assert.equal(recommendation(resumed).lesson, queen)
  assert.equal(recommendation(resumed).resuming, true)
  assert.deepEqual(startPatch(resumed, rook).train?.learn, rookie)
  assert.deepEqual(captureProgress(resumed, joined, 500), joined)

  const solved = {
    ...lesson,
    moves: queen.steps.map((s) => s.move),
    cursor: 3,
    hint: 0,
    quizAnswer: recall[queen.id][1],
  }
  const updated = captureProgress(
    {
      ...resumed,
      train: { ...resumed.train, learn: solved },
      done: { [queen.id]: { at: 550, independent: false } },
    },
    joined,
    555,
  )
  const back = applyProgress(laptop, mergeProgress(remote, wire(updated)))
  assert.deepEqual(back.train.learn, solved)
  assert.deepEqual(back.done[queen.id], { at: 550, independent: false })
  assert.notEqual(recommendation(back).lesson, queen)
})

test('Independent work converges in either order and duplicate uploads keep badges, retries and attempt dates intact', () => {
  const common = record([], 'lesson', rook.id, [chapters[0].name], 'independent', 1000)
  const miss = record([], 'puzzle', puzzle.id, puzzle.themes, 'incorrect', 2000)
  const saved = { id: 'review-1', fen: puzzle.fen, moves: puzzle.moves, themes: ['personal'] }
  const hint = record([], 'puzzle', saved.id, saved.themes, 'revealed', 3000)
  const drill = {
    id: puzzle.id,
    at: 55,
    length: 2,
    correct: 1,
    assisted: true,
    mode: 'frozen',
    evaluation: 'White',
  }
  const a = captureProgress(
    {
      ...profile({ learn: rookie }),
      done: { [rook.id]: { at: 1000, independent: true } },
      attempts: [common, miss],
      lab: [drill],
      arena: { marks: { 'trap-1': 'clean', 'trap-2': 'tried' }, solvedAt: { 'trap-1': 23 } },
    },
    undefined,
    100,
  )
  const b = captureProgress(
    {
      ...profile({ learn: lesson }),
      started: 4,
      done: { [rook.id]: { at: 2000, independent: false }, [capture.id]: { at: 2, independent: true } },
      attempts: [common, hint],
      lab: [drill],
      retries: [saved],
      arena: {
        marks: { 'trap-1': 'practice', 'trap-2': 'practice', 'personal-review-1': 'tried' },
        solvedAt: { 'trap-1': 34, 'trap-2': 12 },
      },
    },
    undefined,
    200,
  )
  const merged = mergeProgress(a, b)
  assert.equal(JSON.stringify(merged), JSON.stringify(mergeProgress(b, a)))
  assert.deepEqual(mergeProgress(merged, wire(b)), merged)
  assert.deepEqual(mergeProgress(merged, a), merged)
  assert.deepEqual(wire(merged), merged)
  assert.equal(merged.started, 4)
  assert.deepEqual(merged.done[rook.id], { at: 2000, independent: true })
  assert.equal(merged.done[capture.id].independent, true)
  assert.deepEqual(merged.attempts, [common, miss, hint])
  assert.deepEqual(merged.lab, [drill])
  assert.deepEqual(merged.retries, [saved])
  assert.deepEqual(merged.marks, { 'trap-1': 'clean', 'trap-2': 'practice', 'personal-review-1': 'tried' })
  assert.deepEqual(merged.solvedAt, { 'trap-1': 34, 'trap-2': 12 })
  const state = applyProgress(profile(), merged)
  assert.deepEqual(state.train.learn, lesson)
  assert.deepEqual(state.train.bookmarks[rook.id], rookie)
  assert.deepEqual(captureProgress(state, merged, 9000), merged)
})

test('Closing an old device, changing volume or viewing a different tab never promotes an outdated board', () => {
  const p = profile({ learn: lesson })
  const first = captureProgress(p, undefined, 10)
  const phone = captureProgress(profile({ learn: rookie }), first, 20)
  const laptop = captureProgress({ ...p, page: 'settings', prefs: { volume: 55 } }, first, 1000)
  assert.deepEqual(laptop, first)
  assert.equal(mergeProgress(laptop, phone).active?.value, rook.id)
  const completed = captureProgress(profile({ learn: { ...rookie, moves: ['d4d7'] } }), phone, 21)
  const next = captureProgress(profile({ learn: { id: capture.id } }), completed, 22)
  const resolved = applyProgress(p, mergeProgress(phone, next))
  assert.equal(resolved.train.learn.id, capture.id)
  assert.equal(resolved.train.bookmarks[rook.id], undefined)
  const slower = captureProgress(profile({ learn: lesson }), next, 1)
  assert.equal(mergeProgress(slower, next).active?.value, queen.id)
})

test('Each training mode advances independently and local-only fields survive incoming changes', () => {
  const puzzles = {
    id: puzzle.id,
    moves: puzzle.moves.slice(0, 1),
    cursor: 1,
    paused: true,
    filter: { pack: 'mate', queue: 'Due now' },
  }
  const lab = { id: puzzle.id, length: 2, mode: 'frozen', moves: puzzle.moves.slice(0, 2), stopAt: 0 }
  const study = { branch: 1, mode: 'white', moves: kh7.branches[1].moves.slice(0, 4), cursor: 1 }
  const local = {
    ...profile({ learn: lesson }),
    page: 'play',
    game: { moves: ['e2e4'] },
    timer: { running: true },
    review: { notes: 'local only' },
    arena: { run: { id: 'trap-3' } },
  }
  const first = captureProgress(local, undefined, 11)
  const a = captureProgress(profile({ learn: lesson, puzzles, study }), first, 20)
  const b = captureProgress(profile({ learn: rookie, lab }), first, 30)
  const merged = wire(mergeProgress(a, b))
  const restored = applyProgress(local, merged)
  for (const k of ['page', 'game', 'timer', 'prefs', 'review', 'arena']) assert.equal(restored[k], local[k])
  assert.deepEqual(restored.train.learn, rookie)
  assert.deepEqual(restored.train.puzzles, puzzles)
  assert.deepEqual(restored.train.lab, lab)
  assert.deepEqual(restored.train.study, study)
  assert.deepEqual(captureProgress(restored, merged, 600), merged)
  assert.equal(applyProgress(restored, wire(merged)), restored)
})

test('The learning projection omits private fields at every level and does not mutate the source', () => {
  const secret = 'private note'
  const hidden = { notes: secret }
  const local = {
    ...profile({
      learn: { ...lesson, ...hidden },
      puzzles: { id: puzzle.id, filter: { ...hidden } },
      ...hidden,
    }),
    sync: { key: secret },
    prefs: { ...hidden },
    plans: { idea: secret },
    game: hidden,
    coach: hidden,
    games: [hidden],
    review: hidden,
    reviews: [hidden],
    position: hidden,
    arena: { run: { note: secret } },
    attempts: [{ ...record([], 'puzzle', puzzle.id, [secret], 'incorrect'), ...hidden }],
    retries: [{ ...hidden, id: 'review', fen: puzzle.fen, moves: puzzle.moves, themes: [secret] }],
  }
  const original = structuredClone(local)
  const payload = captureProgress(local)
  assert(!JSON.stringify(payload).includes(secret))
  assert.deepEqual(local, original)
  const receive = parseProgress({ ...payload, page: 'play', game: hidden, prefs: hidden })
  assert.deepEqual(receive, payload)
  assert.equal(applyProgress(local, receive).game, local.game)
})

test('Bad moves, malformed clocks and unknown records are rejected before touching the local profile', () => {
  const base = captureProgress(
    profile({ learn: lesson, puzzles: { id: puzzle.id }, study: { branch: 2, mode: 'watch' } }),
  )
  const faults = [
    (p) => (p.version = 2),
    (p) => (p.started = Number.MAX_VALUE),
    (p) => (p.done = { __proto__: { bad: true } }),
    (p) => (p.marks = JSON.parse('{"__proto__":"clean"}')),
    (p) => (p.solvedAt = { unknown: 5 }),
    (p) => (p.active.at = -1),
    (p) => (p.active.value = 'unknown'),
    (p) => (p.lessons = {}),
    (p) => (p.lessons[queen.id].value.moves = ['c1a1']),
    (p) => (p.lessons[queen.id].value.cursor = 15),
    (p) => (p.lessons[queen.id].value.hint = 8),
    (p) => (p.puzzles.value.moves = ['a1a1']),
    (p) => (p.puzzles.value.filter = { pack: 'garbage' }),
    (p) => (p.puzzles.value.id = 'unknown'),
    (p) => (p.retries = [{ id: 'retry', fen: puzzle.fen, moves: ['a1a1'] }]),
    (p) => (p.lab = [{ id: puzzle.id, length: 2, correct: 88 }]),
    (p) => (p.study.value.branch = 10),
    (p) => (p.study.value.moves = ['a1a1']),
  ]
  for (const corrupt of faults) {
    const copy = structuredClone(base)
    corrupt(copy)
    assert.throws(() => parseProgress(copy), String(corrupt))
  }
})

test('Simultaneous edits with equal clock values resolve the same way on every peer', () => {
  const [a, b, c] = [rookie, { id: rook.id, hint: 1, helped: true }, lesson].map((learn) =>
    captureProgress(profile({ learn }), undefined, 5),
  )
  assert.deepEqual(mergeProgress(a, b), mergeProgress(b, a))
  assert.deepEqual(mergeProgress(a, mergeProgress(b, c)), mergeProgress(mergeProgress(c, a), b))
})

test('Every built-in lesson and final quiz can transfer to another device', () => {
  for (const l of lessons) {
    const learn = {
      id: l.id,
      moves: l.steps.map((s) => s.move),
      cursor: l.steps.length,
      quizAnswer: (l.quiz || recall[l.id])?.[1] || '',
    }
    const payload = captureProgress(profile({ learn }))
    assert.deepEqual(applyProgress(profile(), wire(payload)).train.learn, learn)
  }
})
test('An incoming badge preserves local training references and a playing animation', () => {
  const active = {
    ...profile({
      learn: { ...lesson, thought: 'local', waiting: false },
      study: { branch: 1, mode: 'watch', run: true, moves: kh7.branches[1].moves.slice(0, 2) },
      puzzles: { id: puzzle.id, theme: 'fork' },
    }),
    arena: { run: { id: 'trap-3' } },
  }
  const snapshot = captureProgress(active, undefined, 50)
  const update = captureProgress({ ...profile(), arena: { marks: { 'trap-1': 'clean' } } })
  const merged = mergeProgress(snapshot, update)
  const next = applyProgress(active, wire(merged))
  assert.equal(next.train, active.train)
  assert.equal(next.arena.run, active.arena.run)
  assert.equal(next.arena.marks['trap-1'], 'clean')
  assert.equal(applyProgress(next, wire(merged)), next)
})

test('Saved retries cannot reuse a previously validated ID with different or illegal moves', () => {
  const retry = { id: 'personal-a', fen: puzzle.fen, moves: puzzle.moves }
  const first = captureProgress({ ...profile(), retries: [retry] })
  const copy = captureProgress({ ...profile(), retries: [structuredClone(retry)] }, first)
  assert.equal(copy.retries[0], first.retries[0])
  const shorter = captureProgress(
    { ...profile(), retries: [{ ...retry, moves: puzzle.moves.slice(0, 1) }] },
    first,
  )
  assert.throws(() => mergeProgress(shorter, first))
  assert.throws(() => captureProgress({ ...profile(), retries: [{ ...retry, moves: ['a1a1'] }] }, first))
})

test('An alternative and its continuation resume together, with the player’s board selected', () => {
  const line = ['g7g2', 'g1h1', 'g2h2']
  const id = '0Evtx'
  const puzzle = { id, moves: line.slice(0, 2), line, cursor: 2, alternative: true, hint: 3 }
  const lab = {
    id,
    moves: line,
    line,
    length: 2,
    mode: 'frozen',
    verdict: 'alternative',
    submitted: true,
    example: false,
    cursor: 3,
  }
  const desktop = {
    ...profile({ puzzles: puzzle, lab }),
    lab: [
      { id, at: 20, correct: 1, length: 2, actualLength: 1, mode: 'guided', assisted: false },
      { id, at: 30, correct: 0, length: 2, mode: 'frozen', assisted: false, unverified: true },
    ],
  }
  const saved = wire(captureProgress(desktop, undefined, 100))
  const phone = applyProgress(profile(), saved)
  assert.deepEqual(phone.train.puzzles, puzzle)
  assert.deepEqual(phone.train.lab, lab)
  assert.deepEqual(phone.lab, desktop.lab)
  for (const invalid of [
    ['g7g2', 'g1h1', 'g2g1'],
    ['g7g2', 'g1h1'],
    ['g7g2'],
    ['a1a8'],
    ['g7g2', 'g1f1', 'g2g1'],
  ]) {
    const bad = structuredClone(saved)
    bad.puzzles!.value!.line = invalid
    assert.throws(() => wire(bad))
  }
  const knownMate = { id: '02NvQ', moves: ['e8e1'], alternative: true }
  const legacy = wire(captureProgress(profile({ puzzles: knownMate }), undefined, 1))
  assert.deepEqual(applyProgress(profile(), legacy).train.puzzles, knownMate)
})
