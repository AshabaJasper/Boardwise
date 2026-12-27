import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_POSITION } from 'chess.js'
import { puzzles, record, type Attempt } from '../src/academy'
import { compare, type Finding } from '../src/analysis'
import { defaults, replay, type Game } from '../src/match'
import { mergeMemory } from '../src/owlMemory'
import { fitsPattern, patterns, type PatternKey } from '../src/patternFacts'
import {
  focusLesson,
  focusList,
  focusPuzzle,
  localGames,
  recordRetry,
  rememberGame,
  windowSize,
} from '../src/personalPlan'

type Profile = Parameters<typeof focusList>[0]
const empty = (): Profile => ({ games: [], attempts: [] })
const white = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
const black = ['e2e4', 'f7f6', 'd2d4', 'g7g5', 'd1h5']
function game(at: number, side: Game['side'] = 'w', moves = side === 'w' ? white : black): Game {
  return {
    ...defaults,
    side,
    at,
    id: 'game-' + at,
    fen: DEFAULT_POSITION,
    moves: [...moves],
    times: moves.map(() => 900),
    result: side === 'w' ? '0-1' : '1-0',
    reason: 'Checkmate',
  }
}

// Use the actual board immediately before the mistake. Simulate just the two
// scored engine lines so the history and selection tests need no worker.
function threat(g: Game, i = g.moves.length - 2, defence = g.side === 'w' ? 'g2g3' : 'g7g6'): Finding {
  const before = replay(g.fen, g.moves, i).board
  const fen = before.fen()
  const move = g.moves[i]
  const line = [move, g.side === 'w' ? 'd8h4' : 'd1h5']
  assert.equal(before.turn(), g.side)
  assert(replay(fen, line).board.isCheckmate())
  assert(!replay(fen, [defence]).board.isCheckmate())
  return compare({
    i,
    fen,
    move,
    side: g.side,
    num: String(before.moveNumber()),
    label: '',
    significance: 0,
    actual: { best: move, pv: line, depth: 9, mate: g.side === 'w' ? -1 : 1 },
    candidate: { best: defence, pv: [defence], depth: 9, cp: 0 },
  })
}

function add(p: Profile, g: Game, report = [threat(g)]): Profile {
  const before = { ...p, games: [...p.games, g] }
  return { ...before, ...rememberGame(before, g, report) }
}

function remote(at: number, ...topics: PatternKey[]) {
  return { id: 'remote-' + at, at, topics }
}

const tried = (
  id: string,
  at: number,
  outcome: Attempt['outcome'] = 'independent',
  kind: Attempt['kind'] = 'puzzle',
) => record([], kind, id, ['defensiveMove'], outcome, at)

test('Only completed games with moves enter the recent window and repeated IDs count once', () => {
  const games = Array.from({ length: windowSize + 2 }, (_, i) => game(i))
  const latest = structuredClone(games.at(-1)!)
  const g = game(50)
  const unfinished = { ...g, result: undefined }
  const history = [...games, latest, unfinished, { ...g, moves: [] }, { ...g, id: '__proto__' }]
  const eligible = localGames(history)
  assert.equal(eligible.length, windowSize)
  assert.equal(eligible[0], latest)
  assert.equal(eligible.at(-1)!.at, 2)
  assert.equal(new Set(eligible.map((entry) => entry.id)).size, windowSize)
  const p = { ...empty(), games: history }
  assert.deepEqual(rememberGame(p, games[0], [threat(games[0])]), {})
  assert.deepEqual(rememberGame(p, unfinished, [threat(g)]), {})
  assert.deepEqual(focusList(empty()), [])
})

test('Unscored comparisons, another side and stale findings cannot create a personal goal', () => {
  const g = game(10)
  const f = threat(g)
  const stale = threat(game(20, 'w', ['f2f4', 'e7e5', 'g2g4', 'd8h4']))
  assert.equal(stale.move, f.move)
  assert.notEqual(stale.fen, f.fen)
  const unsupported: Finding[] = [
    { ...f, significance: 0 },
    { ...f, actual: { ...f.actual!, mate: undefined } },
    { ...f, side: 'b' },
    { ...f, i: 0 },
    stale,
  ]
  for (const row of unsupported) {
    const p = add(empty(), g, [row])
    assert.deepEqual(focusList(p), [], row.fen)
    assert.deepEqual(p.owlMemory?.games.flatMap((entry) => entry.topics) ?? [], [])
  }
})

test('One game contributes once per topic, even after repeated mistakes and rescans', () => {
  const g = game(10, 'w', ['f2f3', 'e7e5', 'g2g4', 'b7b6', 'a2a3', 'd8h4'])
  const report = [threat(g, 2), threat(g, 4, 'e2e3')]
  const p = add(empty(), g, report)
  assert.deepEqual(rememberGame(p, g, report), {})
  assert.deepEqual(p.owlMemory?.games, [{ id: g.id, at: g.at, topics: ['kingSafety'] }])
  assert.equal(focusList(p)[0].hits, 1)
  assert.equal(focusList(p)[0].retries.length, 1)
  const repeated = add(p, structuredClone(g), report)
  assert.equal(focusList(repeated)[0].hits, 1)
})

test('Two games with the same position get one retry, and a guided retry can be upgraded only once', () => {
  const first = game(10)
  const later = game(20)
  const p = add(add(empty(), first), later)
  const [focus] = focusList(p)
  assert.equal(focus.hits, 2)
  assert.equal(focus.retries.length, 1)
  const [retry] = focus.retries
  assert.equal(retry.game.id, later.id)
  const aided = { ...p, ...recordRetry(p, retry, false, 21) }
  assert.equal(focusList(aided)[0].solo, 0)
  assert.deepEqual(recordRetry(aided, retry, false, 22), {})
  const solo = { ...aided, ...recordRetry(aided, retry, true, 23) }
  assert.equal(solo.owlMemory!.reps.length, 1)
  assert.equal(focusList(solo)[0].solo, 1)
  assert.deepEqual(recordRetry(solo, { ...retry, game: first }, true, 24), {})
  assert.deepEqual(recordRetry(solo, retry, false, 25), {})
  assert.equal(focusList(solo)[0].settled, false)
})

test('An untried position moves to the front. Two solo solutions settle it until the next game repeats it', () => {
  const p = add(add(empty(), game(10)), game(20, 'b'))
  const [a, b] = focusList(p)[0].retries
  assert.deepEqual([a.game.side, b.game.side], ['b', 'w'])
  const one = { ...p, ...recordRetry(p, a, true, 21) }
  assert.equal(focusList(one)[0].retries[0].game.id, b.game.id)
  const both = { ...one, ...recordRetry(one, b, true, 22) }
  assert.equal(focusList(both)[0].solo, 2)
  assert(focusList(both)[0].settled)
  const again = add(both, game(30))
  const [goal] = focusList(again)
  assert.equal(goal.hits, 3)
  assert.equal(goal.retries.length, 2)
  assert.equal(goal.solo, 0)
  assert(!goal.settled)
  const earned = { ...again, ...recordRetry(again, goal.retries[0], true, 31) }
  assert.equal(focusList(earned)[0].solo, 1)
})

test('Repeated issues rank first, then yield to a different goal after two distinct independent exercises', () => {
  const games = [remote(10, 'kingSafety'), remote(20, 'kingSafety'), remote(30, 'checks')]
  const puzzle = focusPuzzle('kingSafety', [])!
  const lesson = focusLesson('kingSafety', {})
  const unrelated = puzzles.find((p) => p.themes.includes('defensiveMove') && !fitsPattern('kingSafety', p))!
  const p = { ...empty(), owlMemory: { games, reps: [] } }
  assert.deepEqual(
    focusList(p).map((f) => f.topic),
    ['kingSafety', 'checks'],
  )
  p.attempts.push(
    tried(puzzle.id, 19),
    tried(puzzle.id, 31, 'hinted'),
    tried(unrelated.id, 32),
    tried(lesson.id, 33, 'revealed', 'lesson'),
    tried('unknown', 34),
  )
  assert.equal(focusList(p)[0].solo, 0)
  p.attempts.push(tried(puzzle.id, 35), tried(puzzle.id, 36))
  assert.equal(focusList(p)[0].solo, 1)
  p.attempts.push(tried(lesson.id, 37, 'independent', 'lesson'))
  assert.deepEqual(
    focusList(p).map((f) => [f.topic, f.solo, f.settled]),
    [
      ['checks', 0, false],
      ['kingSafety', 2, true],
    ],
  )
  const next = add(p, game(40))
  assert.equal(focusList(next)[0].topic, 'kingSafety')
  assert.equal(focusList(next)[0].solo, 0)
})

test('Six later games without the issue settle it. Older observations eventually leave the window', () => {
  const games = [remote(1, 'kingSafety'), ...Array.from({ length: 5 }, (_, i) => remote(i + 2))]
  const p = { ...empty(), owlMemory: { games, reps: [] } }
  assert(!focusList(p)[0].settled)
  games.push(remote(7))
  assert(focusList(p)[0].settled)
  while (games.length <= windowSize) games.push(remote(games.length + 1))
  assert.deepEqual(focusList(p), [])
})

test('A phone gets the topic, lesson and fresh puzzle without the private game. A matching local replay restores the retry', () => {
  const laptop = add(empty(), game(10))
  const one = focusList(laptop)[0]
  const phone = { ...empty(), owlMemory: mergeMemory(laptop.owlMemory) }
  const paired = focusList(phone)[0]
  assert.equal(paired.topic, one.topic)
  assert.equal(paired.hits, 1)
  assert.deepEqual(paired.retries, [])
  assert.equal(focusLesson(paired.topic, {}).id, focusLesson(one.topic, {}).id)
  assert.equal(focusPuzzle(paired.topic, [])!.id, focusPuzzle(one.topic, [])!.id)
  const copied = add(phone, game(10))
  assert.equal(focusList(copied)[0].retries.length, 1)
  assert.equal(focusList(copied)[0].hits, 1)
  const stale = { ...copied, games: [game(10, 'w', ['f2f4', 'e7e5', 'g2g4', 'd8h4'])] }
  assert.deepEqual(focusList(stale)[0].retries, [])
  const merged = mergeMemory(phone.owlMemory, {
    games: [remote(20, 'checks'), remote(30, 'checks')],
    reps: [],
  })
  const [first, second] = focusList({ ...laptop, owlMemory: merged })
  assert.deepEqual(
    [first.topic, first.retries.length, second.topic, second.retries.length],
    ['checks', 0, 'kingSafety', 1],
  )
})

test('Each skill serves an unfinished lesson and a genuinely matched, unseen puzzle before recycling the oldest', () => {
  for (const key of Object.keys(patterns) as PatternKey[]) {
    const ids = patterns[key].lessonIds
    const allDone = Object.fromEntries(ids.map((id) => [id, true]))
    assert.equal(focusLesson(key, {}).id, ids[0])
    assert.equal(focusLesson(key, { [ids[0]]: true }).id, ids[1])
    assert.equal(focusLesson(key, allDone).id, ids[0])
    const pool = puzzles.filter((p) => fitsPattern(key, p))
    const first = focusPuzzle(key, [])!
    assert.equal(focusPuzzle(key, [])?.id, first.id)
    assert(fitsPattern(key, first))
    assert.equal(first.moves.length, Math.min(...pool.map((p) => p.moves.length)))
    const next = focusPuzzle(key, [tried(first.id, 1, 'skipped')])!
    assert.notEqual(next.id, first.id)
    assert(fitsPattern(key, next))
    const attempts = pool.slice(1).map((p, i) => tried(p.id, i + 1))
    assert.equal(focusPuzzle(key, attempts)?.id, pool[0].id)
    attempts.push(tried(pool[0].id, pool.length))
    assert.equal(focusPuzzle(key, attempts)?.id, pool[1].id)
  }
})
