import { accepted, chapters, lessons, puzzleById, replay, type Attempt, type Puzzle } from './academy'
import { applyHandoff, captureHandoff, mergeHandoff, readHandoff, type Handoff } from './gameHandoff'
import { deck } from './arenaBank'
import { memoryGames, memoryReps, mergeMemory, type OwlMemory } from './owlMemory'
import { patterns, type PatternKey } from './patternFacts'
import { puzzleSets } from './puzzleMix'
import { recall } from './recall'
import escape from '../content/kh7.json'

// Deliberately separate from a backup. The wire format has no settings, live game,
// review, name, coach conversations, free-text plan, navigation, timer or device credentials.
type Row = Record<string, any>
type Edit<T> = { at: number; value: T }
type Board = Edit<Row>
type Mark = 'tried' | 'practice' | 'clean'
type Badge = { at: number; independent: boolean }
export interface Progress extends Handoff {
  version: 1
  started: number
  done: Record<string, Badge>
  attempts: Attempt[]
  lab: ReturnType<typeof drill>[]
  retries: Puzzle[]
  marks: Record<string, Mark>
  solvedAt: Record<string, number>
  owlMemory?: OwlMemory
  active: Edit<string> | null
  lessons: Record<string, Board>
  puzzles: Board | null
  calculation: Board | null
  study: Board | null
}

const course = new Map(
  chapters.flatMap((c) => c.lessons.map((l) => [l.id, { lesson: l, chapter: c.name }] as const)),
)
const outcomes = ['incorrect', 'independent', 'revealed', 'hinted', 'skipped'] as const
const ranks = ['tried', 'practice', 'clean'] as const
const modes = ['guided', 'fading', 'frozen']
const assessments = ['', 'White', 'Black', 'Level', 'Unsure']
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid Boardwise learning progress. Your local work was kept.')
}
function object(v: any): Row {
  check(v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype)
  return v
}
function integer(v: any, limit = 8_640_000_000_000_000): number {
  check(Number.isSafeInteger(v) && v >= 0 && v <= limit)
  return v
}
function bool(v: any): boolean {
  check(typeof v === 'boolean')
  return v
}
function oneOf<T extends string>(v: any, options: readonly T[]): T {
  check(options.includes(v))
  return v
}
function list<T>(v: any, read: (x: any) => T, limit = 100000): T[] {
  check(Array.isArray(v) && v.length <= limit)
  return v.map(read)
}
function moves(v: any, limit: number) {
  return list<string>(
    v,
    (m) => {
      check(typeof m === 'string' && uci.test(m))
      return m
    },
    limit,
  )
}
function mapRows<T>(rows: any, read: (x: Row, key: string) => T): Record<string, T> {
  return Object.fromEntries(
    Object.keys(object(rows))
      .sort()
      .map((k) => [k, read(rows[k], k)]),
  )
}
function lessonById(id: any) {
  const item = course.get(id)
  check(item)
  return item
}
function puzzle(id: string, retries: Puzzle[] = []) {
  const item = puzzleById(id) || retries.find((p) => p.id === id)
  check(item)
  return item
}

// Explicitly saved puzzles are independent of game history.
// Strip everything except the position, the suggested moves and the retry ID.
function retry(v: Row, previous?: Puzzle): Puzzle {
  const { id, fen } = object(v)
  check(
    typeof id === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(id) &&
      !(id in Object.prototype) &&
      !course.has(id) &&
      !puzzleById(id),
  )
  check(
    typeof fen === 'string' &&
      fen.length < 128 &&
      /^[prnbqkPRNBQK1-8/]+ [wb] [KQkq-]+ (-|[a-h][36]) \d+ \d+$/.test(fen),
  )
  const line = moves(v.moves, 5)
  check(line.length % 2 === 1)
  if (previous?.fen === fen && previous.moves.join(' ') === line.join(' ')) return previous
  replay(fen, line)
  return { id, fen, moves: line, themes: ['personal'] }
}
function attempt(v: Row, retries: Puzzle[]): Attempt {
  const { id } = object(v)
  const kind = oneOf(v.kind, ['lesson', 'puzzle'] as const)
  const themes = kind === 'lesson' ? [lessonById(id).chapter] : puzzle(id, retries).themes
  return {
    id,
    themes,
    kind,
    at: integer(v.at),
    outcome: oneOf(v.outcome, outcomes),
    due: integer(v.due),
    level: integer(v.level, 5),
    review: bool(v.review),
  }
}
function drill(v: Row) {
  const { id } = object(v)
  const length = Math.ceil(puzzle(id).moves.length / 2)
  check(v.length === length)
  const actualLength = v.actualLength === undefined ? length : integer(v.actualLength, length)
  check(actualLength > 0)
  return {
    id,
    at: integer(v.at),
    length,
    ...(actualLength !== length ? { actualLength } : {}),
    ...(v.unverified === undefined ? {} : { unverified: bool(v.unverified) }),
    correct: integer(v.correct, actualLength),
    mode: oneOf(v.mode, modes),
    assisted: bool(v.assisted),
    ...(v.evaluation === undefined ? {} : { evaluation: oneOf(v.evaluation, assessments) }),
  }
}

function board(v: Row, flags: string[], limit: number, example = false) {
  const out: Row = {}
  for (const k of flags) if (v[k] !== undefined) out[k] = bool(v[k])
  if (v.moves !== undefined) out.moves = moves(v.moves, limit)
  if (v.cursor !== undefined) out.cursor = integer(v.cursor, example ? limit : out.moves?.length || 0)
  if (v.hint !== undefined) out.hint = integer(v.hint, 4)
  if (v.attempt !== undefined) {
    check(v.attempt === '' || (typeof v.attempt === 'string' && uci.test(v.attempt)))
    out.attempt = v.attempt
  }
  if (v.lines !== undefined) out.lines = moves(v.lines, 32)
  // Messages generated by Boardwise during an incorrect move or a replay.
  for (const k of ['feedback', 'why', 'earlier', 'error'])
    if (v[k] !== undefined) {
      check(typeof v[k] === 'string' && v[k].length <= 2048)
      out[k] = v[k]
    }
  if (out.feedback && !out.attempt) delete out.feedback
  return out
}

const flags = ['helped', 'revealed', 'missed', 'practice']
function learn(v: Row) {
  const { id } = object(v)
  const { lesson } = lessonById(id)
  const state = board(
    v,
    [...flags, 'quick', 'numbered', 'spotted', 'skipped', 'independent'],
    lesson.steps.length,
  )
  if (v.spot !== undefined) {
    check(v.spot === '' || (typeof v.spot === 'string' && /^[a-h][1-8]$/.test(v.spot)))
    state.spot = v.spot
  }
  if (v.quizAnswer !== undefined)
    state.quizAnswer = oneOf(v.quizAnswer, ['', ...(lesson.quiz || recall[id] || []).slice(1)])
  for (const [i, u] of (state.moves || []).entries()) {
    const target = lesson.steps[i]
    if (u !== target.move)
      check(accepted(replay(lesson.fen, state.moves.slice(0, i)).fen(), u, target.move, target.any))
  }
  if (state.moves?.some((m: string, i: number) => m !== lesson.steps[i].move)) replay(lesson.fen, state.moves)
  return { id, ...state }
}
// A checked variation carries its own continuation. A phone must never
// append the original puzzle reply to a different position.
function variation(raw: unknown, item: Puzzle) {
  const line = moves(raw, item.moves.length)
  check(line.length % 2 === 1)
  const b = replay(item.fen, [])
  for (const u of line) {
    check(!b.isGameOver())
    b.move(u)
  }
  if (line.length !== item.moves.length) check(b.isGameOver())
  // A legal branch can still drop a required mate, e.g. when the defending
  // king chooses the other escape square. Never resume that as the solution.
  if (replay(item.fen, item.moves).isCheckmate()) check(b.isCheckmate())
  return line
}
function puzzles(v: Row, retries: Puzzle[]) {
  const { id } = object(v)
  const item = id === undefined ? null : puzzle(id, retries)
  const state = board(v, [...flags, 'paused', 'empty', 'alternative', 'unverified'], item?.moves.length ?? 0)
  if (item) {
    state.id = id
    const line = state.moves || []
    if (v.line !== undefined) {
      state.line = variation(v.line, item)
      check(line.every((u: string, j: number) => state.line[j] === u))
      check(!!state.alternative && line.some((u: string, j: number) => item.moves[j] !== u))
    } else if (line.some((m: string, i: number) => m !== item.moves[i])) {
      check(
        line.slice(0, -1).every((m: string, i: number) => m === item.moves[i]) &&
          replay(item.fen, line).isCheckmate(),
      )
    }
  }
  if (v.outcome !== undefined) state.outcome = oneOf(v.outcome, outcomes)
  if (v.theme !== undefined || v.filter !== undefined) {
    const f: Row = { theme: v.theme, ...(v.filter === undefined ? {} : object(v.filter)) }
    const filter: Row = {}
    if (f.pack !== undefined) filter.pack = oneOf(f.pack, Object.keys(puzzleSets))
    if (f.queue !== undefined)
      filter.queue = oneOf(f.queue, ['', 'Adaptive', 'Random', 'Due now', 'Personal', 'My mistakes'])
    if (f.theme !== undefined) {
      check(typeof f.theme === 'string' && /^[a-zA-Z0-9_-]{0,64}$/.test(f.theme))
      filter.theme = f.theme
    }
    if (f.size !== undefined)
      filter.size = oneOf(f.size, [
        '',
        'long',
        'mateIn1',
        'mateIn2',
        'mateIn3',
        'mateIn4',
        'mateIn5',
        'mateIn6',
      ])
    if (f.side !== undefined) filter.side = oneOf(f.side, ['', 'b', 'w'])
    for (const k of ['min', 'max'])
      if (f[k] !== undefined) {
        check(Number.isFinite(f[k]))
        filter[k] = f[k]
      }
    state.filter = filter
  }
  return state
}
function calculation(v: Row) {
  const { id } = object(v)
  const entry = id === undefined ? null : puzzle(id)
  const state = board(v, ['paused', 'submitted', 'example', 'helped'], entry?.moves.length || 0, v.example)
  if (entry) {
    check(entry.moves.length === 2 * v.length - 1)
    state.id = id
    state.length = v.length
    if (state.moves?.length) replay(entry.fen, state.moves)
    if (v.line !== undefined) state.line = variation(v.line, entry)
    if (v.verdict !== undefined)
      state.verdict = oneOf(v.verdict, ['line', 'mate', 'alternative', 'different', 'unverified'])
  }
  if (v.mode !== undefined) state.mode = oneOf(v.mode, modes)
  if (v.evaluation !== undefined) state.evaluation = oneOf(v.evaluation, assessments)
  if (v.stopAt !== undefined) state.stopAt = integer(v.stopAt, entry?.moves.length ?? 0)
  if (v.recent !== undefined) state.recent = list(v.recent, (k) => puzzle(k).id, 12)
  return state
}
function study(v: Row) {
  const branch = integer(object(v).branch ?? 2, escape.branches.length - 1)
  const mode = oneOf(v.mode ?? 'watch', ['watch', 'white', 'black', 'explore'])
  const route = escape.branches[branch].moves
  const state = board(v, ['paused'], mode === 'explore' ? 1024 : route.length)
  if (mode === 'explore') replay(escape.fen, state.moves || [])
  else check((state.moves || []).every((m: string, i: number) => m === route[i]))
  return { branch, mode, ...state }
}

// Attempt times are generated once when the answer is saved. Deduplication by
// event (including outcome) handles replays of the same upload and copied saves.
function history<T extends { at: number }>(rows: T[]): T[] {
  // The normal case is an already-ordered local history. Avoid building
  // thousands of string keys every time the player taps a square.
  if (rows.every((row, i) => i === 0 || row.at > rows[i - 1].at)) return rows
  return [...new Map(rows.map((row) => [JSON.stringify(row), row])).entries()]
    .sort(([x, a], [y, b]) => a.at - b.at || (x < y ? -1 : x > y ? 1 : 0))
    .map(([, row]) => row)
}
function retriesById(entries: Puzzle[]) {
  const set = new Map<string, Puzzle>()
  for (const row of entries) {
    const prev = set.get(row.id)
    check(!prev || JSON.stringify(row) === JSON.stringify(prev))
    set.set(row.id, row)
  }
  return [...set.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
}

// This part contains only topic observations. Game handoff is validated separately.
const topicKeys = Object.keys(patterns) as PatternKey[]
function readMemory(value: unknown): OwlMemory | undefined {
  if (value === undefined) return
  const memory = object(value)
  function event(entry: unknown) {
    const { id, at } = object(entry)
    check(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id) && !(id in Object.prototype))
    return { id, at: integer(at) }
  }
  const games = list(
    memory.games,
    (v) => {
      const base = event(v)
      const topics = list(v.topics, (topic) => oneOf(topic, topicKeys), 3)
      check(new Set(topics).size === topics.length)
      return { ...base, topics }
    },
    memoryGames,
  )
  const reps = list(
    memory.reps,
    (v) => ({ ...event(v), topic: oneOf(v.topic, topicKeys), solo: bool(v.solo) }),
    memoryReps,
  )
  return { games, reps }
}

// Omit this optional v1 field entirely until the player has observations.
function memoryPatch(a?: OwlMemory, b?: OwlMemory) {
  if (!a && !b) return {}
  const owlMemory = mergeMemory(a, b)
  return owlMemory.games.length || owlMemory.reps.length ? { owlMemory } : {}
}

let cardIds: Set<string> | undefined
function stats(raw: Row, previous?: Progress) {
  const prior = new Map(previous?.retries.map((r) => [r.id, r]))
  const retries = retriesById(list(raw.retries, (v) => retry(v, prior.get(v?.id)), 10000))
  const done = mapRows(raw.done, (v, k) => {
    lessonById(k)
    return { at: integer(v.at ?? 0), independent: bool(v.independent) }
  })
  const card = (id: string) => {
    cardIds ??= new Set(
      Object.values(deck())
        .flat()
        .map((c) => c.id),
    )
    check(cardIds.has(id) || (id.startsWith('personal-') && retries.some((r) => r.id === id.slice(9))))
  }
  const marks = mapRows(raw.marks, (v, k) => {
    card(k)
    return oneOf(v, ranks)
  })
  const solvedAt = mapRows(raw.solvedAt, (v, k) => {
    card(k)
    return integer(v)
  })
  const attempts = history(list(raw.attempts, (v) => attempt(v, retries)))
  const lab = history(list(raw.lab, drill))
  return {
    version: 1 as const,
    started: integer(raw.started),
    done,
    attempts,
    lab,
    retries,
    marks,
    solvedAt,
    ...memoryPatch(readMemory(raw.owlMemory)),
  }
}

function readEdit<T>(v: any, read: (value: any) => T): Edit<T> {
  return { at: integer(object(v).at), value: read(v.value) }
}
export function parseProgress(raw: unknown): Progress {
  const data = object(raw)
  check(data.version === 1)
  const core = stats(data)
  const active = data.active === null ? null : readEdit(data.active, (id) => lessonById(id).lesson.id)
  const lessons = mapRows(data.lessons, (v, id) => {
    const entry = readEdit(v, learn)
    check(entry.value.id === id)
    return entry
  })
  check(!active || Object.hasOwn(lessons, active.value))
  return readHandoff(
    {
      ...core,
      active,
      lessons,
      puzzles: data.puzzles === null ? null : readEdit(data.puzzles, (v) => puzzles(v, core.retries)),
      calculation: data.calculation === null ? null : readEdit(data.calculation, calculation),
      study: data.study === null ? null : readEdit(data.study, study),
    },
    data,
  )
}

// An unchanged board never updates its clock on launch, a settings change, or
// an incoming sync. Only an actual edit may move the saved place forward.
function edit<T>(value: T, old: Edit<T> | null | undefined, now: number, changed = false): Edit<T> {
  if (!changed && old && JSON.stringify(old.value) === JSON.stringify(value)) return old
  return { at: Math.max(now, (old?.at ?? -1) + 1), value }
}
export function captureProgress(profile: any, previous?: Progress, now = Date.now()): Progress {
  integer(now)
  const { train, arena } = profile
  const core = stats({ ...profile, marks: arena?.marks ?? {}, solvedAt: arena?.solvedAt ?? {} }, previous)
  // Keep completed entries as records of the last edit, even after the user
  // advances. Otherwise a delayed offline upload could reopen a stale bookmark.
  const entries = { ...previous?.lessons }
  for (const [id, state] of Object.entries<Row>(train.bookmarks ?? {})) {
    check(state.id === id)
    entries[id] = edit(learn(state), entries[id], now)
  }
  let active: Edit<string> | null = null
  if (train.learn) {
    const value = learn({ id: lessons[0].id, ...train.learn })
    const prior = entries[value.id]
    const current = edit(value, prior, now)
    entries[value.id] = current
    active = edit(value.id, previous?.active, now, current !== prior)
  }
  return captureHandoff(
    {
      ...core,
      active,
      lessons: mapRows(entries, (_, id) => entries[id]),
      puzzles: train.puzzles ? edit(puzzles(train.puzzles, core.retries), previous?.puzzles, now) : null,
      calculation: train.lab ? edit(calculation(train.lab), previous?.calculation, now) : null,
      study: train.study ? edit(study(train.study), previous?.study, now) : null,
    },
    profile,
  )
}

function latest<T>(a: Edit<T>, b: Edit<T>): Edit<T>
function latest<T>(a: Edit<T> | null, b: Edit<T> | null): Edit<T> | null
function latest<T>(a: Edit<T> | null, b: Edit<T> | null) {
  if (!a || !b) return a ?? b
  if (a.at !== b.at) return a.at > b.at ? a : b
  return JSON.stringify(a.value) > JSON.stringify(b.value) ? a : b
}
function union<T>(a: Record<string, T>, b: Record<string, T>, both: (x: T, y: T) => T): Record<string, T> {
  return mapRows({ ...a, ...b }, (_, id) =>
    a[id] === undefined ? b[id] : b[id] === undefined ? a[id] : both(a[id], b[id]),
  )
}
export function mergeProgress(a: Progress, b: Progress): Progress {
  return mergeHandoff(
    {
      version: 1 as const,
      started: Math.min(a.started, b.started),
      done: union(a.done, b.done, (x, y) => ({
        at: Math.max(x.at, y.at),
        independent: x.independent || y.independent,
      })),
      attempts: history([...a.attempts, ...b.attempts]),
      lab: history([...a.lab, ...b.lab]),
      retries: retriesById([...a.retries, ...b.retries]),
      marks: union(a.marks, b.marks, (x, y) => (ranks.indexOf(x) > ranks.indexOf(y) ? x : y)),
      solvedAt: union(a.solvedAt, b.solvedAt, Math.max),
      ...memoryPatch(a.owlMemory, b.owlMemory),
      active: latest(a.active, b.active),
      lessons: union(a.lessons, b.lessons, (x, y) => latest(x, y)),
      puzzles: latest(a.puzzles, b.puzzles),
      calculation: latest(a.calculation, b.calculation),
      study: latest(a.study, b.study),
    },
    a,
    b,
  )
}

// Preserve local references on equal data. This also prevents a sync poll
// from restarting a delayed reply, animation or search in another activity.
function patch<T extends Row>(base: T, changes: Row): T {
  let result = base
  for (const k of Object.keys(changes)) {
    if (base[k] === changes[k] || JSON.stringify(base[k]) === JSON.stringify(changes[k])) continue
    if (result === base) result = { ...base }
    result[k as keyof T] = changes[k]
  }
  return result
}
export function applyProgress(profile: any, merged: Progress): any {
  const { train, arena } = profile
  const active = merged.active?.value
  const bookmarks = Object.fromEntries(
    Object.entries(merged.lessons)
      .filter(
        ([id, { value }]) => active !== id && (value.moves?.length || 0) < lessonById(id).lesson.steps.length,
      )
      .map(([id, { value }]) => [id, value]),
  )
  // Compare the same projection on both sides. The full local value can have
  // extra fields, e.g. a running playback flag, that never leave the device.
  const boards: Row = {}
  const update = (key: string, incoming: Board | null, read: (v: Row) => Row) => {
    if (!incoming || train[key] === incoming.value) return
    if (train[key] && JSON.stringify(read(train[key])) === JSON.stringify(incoming.value)) return
    boards[key] = incoming.value
  }
  update('learn', active ? merged.lessons[active] : null, (v) => learn({ id: lessons[0].id, ...v }))
  update('puzzles', merged.puzzles, (v) => puzzles(v, merged.retries))
  update('lab', merged.calculation, calculation)
  update('study', merged.study, study)
  const next = patch(train, {
    ...boards,
    ...(train.bookmarks || Object.keys(bookmarks).length ? { bookmarks } : {}),
  })
  const room = patch(arena || {}, {
    ...(Object.keys(merged.marks).length ? { marks: merged.marks } : {}),
    ...(Object.keys(merged.solvedAt).length ? { solvedAt: merged.solvedAt } : {}),
  })
  const { started, done, attempts, lab, retries } = merged
  const parent = patch(profile, {
    ...applyHandoff(profile, merged),
    started,
    done,
    attempts,
    lab,
    retries,
    ...(merged.owlMemory ? memoryPatch(readMemory(profile.owlMemory), merged.owlMemory) : {}),
  })
  return next === train && ((!arena && !Object.keys(room).length) || room === arena)
    ? parent
    : { ...parent, train: next, ...(arena || Object.keys(room).length ? { arena: room } : {}) }
}
