import { lessons, puzzleById, puzzles, type Attempt, type Puzzle } from './academy'
import type { Finding } from './analysis'
import { positionKey, replay, type Game } from './match'
import { mergeMemory, type OwlMemory } from './owlMemory'
import { fitsPattern, patternFor, patterns, type PatternKey } from './patternFacts'
import { reviewTurns } from './reviewCoach'

// One Today retry per topic in a game, even if several moves were similar.
type Point = { topic: PatternKey; finding: Finding; rep?: string }
export type GameCache = { id: string; points: Point[]; moments?: Finding[] }[]
type History = {
  games: Game[]
  owlMemory?: OwlMemory
  owlCache?: GameCache
  attempts: Attempt[]
}
export type Retry = Point & { game: Game }
export const windowSize = 12

export function localGames(games: Game[]) {
  const recent = new Map<string, Game>()
  for (let i = games.length - 1; i >= 0 && recent.size < windowSize; i--) {
    const g = games[i]
    if (
      g?.result &&
      g.moves?.length &&
      !recent.has(g.id) &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(g.id) &&
      !(g.id in Object.prototype) &&
      Number.isSafeInteger(g.at) &&
      g.at >= 0 &&
      (g.side === 'w' || g.side === 'b')
    )
      recent.set(g.id, g)
  }
  return [...recent.values()]
}

export function rememberGame(p: History, game: Game, report: Finding[]) {
  const games = localGames(p.games)
  if (!games.includes(game) || p.owlCache?.some((c) => c.id === game.id)) return {}
  const points: Point[] = []
  const moments = reviewTurns(report).filter(
    (f) =>
      f.side === game.side &&
      game.moves[f.i] === f.move &&
      replay(game.fen, game.moves, f.i).board.fen() === f.fen,
  )
  for (const finding of [...moments].sort((a, b) => b.significance - a.significance)) {
    const topic = patternFor(finding)
    if (topic && !points.some((pt) => pt.topic === topic)) points.push({ topic, finding })
  }
  const observation = { id: game.id, at: game.at, topics: points.map((pt) => pt.topic) }
  const owlCache = [
    ...(p.owlCache ?? []).filter((c) => games.some((g) => g.id === c.id)),
    { id: game.id, points, moments },
  ]
  return { owlCache, owlMemory: mergeMemory(p.owlMemory, { games: [observation], reps: [] }) }
}

function position(point: Point) {
  return point.topic + ':' + positionKey(point.finding.fen)
}

export function recordRetry(p: History, solved: Retry, solo: boolean, at = Date.now()) {
  const cache = p.owlCache || []
  const point = cache
    .find((entry) => entry.id === solved.game.id)
    ?.points.find((x) => x.topic === solved.topic)
  if (!point || position(point) !== position(solved)) return {}
  // Replaying the same position can't fill the whole mastery meter. A guided
  // solve can still be upgraded by finding the move without help later.
  const memory = mergeMemory(p.owlMemory)
  const last = memory.games.findLast((g) => g.topics.includes(point.topic))?.at ?? 0
  const matches = (x: Point) => position(x) === position(point)
  const prior = cache
    .flatMap((c) => c.points)
    .filter(matches)
    .map((pt) => memory.reps.find((r) => r.id === pt.rep && r.at >= last))
    .find(Boolean)
  if (prior?.solo || (prior && !solo)) return {}
  const rep = { id: prior?.id ?? crypto.randomUUID(), at, topic: point.topic, solo }
  return {
    owlCache: cache.map((c) => ({
      ...c,
      points: c.points.map((x) => (matches(x) ? { ...x, rep: rep.id } : x)),
    })),
    owlMemory: mergeMemory(memory, { games: [], reps: [rep] }),
  }
}

function practiceCredit(topic: PatternKey, attempts: Attempt[], memory: OwlMemory, since: number) {
  const solo = new Set<string>()
  for (const a of attempts) {
    if (a.at < since || a.outcome !== 'independent' || solo.has(a.id)) continue
    if (a.kind === 'lesson') {
      if (patterns[topic].lessonIds.includes(a.id)) solo.add(a.id)
    } else {
      const puzzle = puzzleById(a.id)
      if (puzzle && fitsPattern(topic, puzzle)) solo.add(a.id)
    }
    if (solo.size >= 2) break
  }
  return Math.min(
    2,
    solo.size + memory.reps.filter((r) => r.topic === topic && r.solo && r.at >= since).length,
  )
}

function positions(p: History, memory: OwlMemory, topic: PatternKey, matches: Set<string>, since: number) {
  const choices = new Map<string, Retry>()
  for (const game of localGames(p.games)) {
    if (!matches.has(game.id)) continue
    const point = p.owlCache?.find((c) => c.id === game.id)?.points.find((pt) => pt.topic === topic)
    if (!point) continue
    const f = point.finding
    // Ignore a stale cache after importing an edited backup.
    try {
      if (
        game.side !== f.side ||
        game.moves[f.i] !== f.move ||
        replay(game.fen, game.moves, f.i).board.fen() !== f.fen ||
        patternFor(f) !== topic ||
        choices.has(position(point))
      )
        continue
      choices.set(position(point), { ...point, game })
    } catch {
      continue
    }
  }
  const tried = (r: Retry) => memory.reps.find((rep) => rep.id === r.rep && rep.at >= since)?.at ?? 0
  return [...choices.values()].sort((a, b) => tried(a) - tried(b))
}

export function focusList(p: History) {
  const memory = mergeMemory(p.owlMemory)
  const recent = memory.games.slice(-windowSize)
  const topics = new Set(recent.flatMap((g) => g.topics))
  return [...topics]
    .flatMap((topic) => {
      if (!Object.hasOwn(patterns, topic)) return []
      const hits = recent.filter((g) => g.topics.includes(topic))
      const last = hits.at(-1)!
      const gap = recent.length - 1 - recent.lastIndexOf(last)
      const solo = practiceCredit(topic, p.attempts, memory, last.at)
      const ids = new Set(hits.map((g) => g.id))
      // Repeated mistakes take priority. Two independent solutions or a run
      // of six games without this pattern let a different skill take the lead.
      const settled = solo === 2 || gap >= 6
      return [
        {
          topic,
          solo,
          settled,
          hits: hits.length,
          last: last.at,
          recent,
          ids,
          retries: positions(p, memory, topic, ids, last.at),
          score: hits.length * 4 - gap - solo * 2,
        },
      ]
    })
    .sort((a, b) => Number(a.settled) - Number(b.settled) || b.score - a.score || b.last - a.last)
}
export type Focus = ReturnType<typeof focusList>[number]

export function focusLesson(topic: PatternKey, done: Record<string, unknown>) {
  const ids = patterns[topic].lessonIds
  const id = ids.find((id) => !done[id]) ?? ids[0]
  return lessons.find((l) => l.id === id)!
}

// Pick a short related exercise, then cycle through unseen positions before
// returning to a familiar one. Do not draw a random item on each render.
const pools = new Map<PatternKey, Puzzle[]>()
export function focusPuzzle(topic: PatternKey, attempts: Attempt[]) {
  let pool = pools.get(topic)
  if (!pool) {
    const { themes } = patterns[topic]
    pool = puzzles
      .filter((p) => p.themes.some((t) => themes.includes(t)))
      .sort((a, b) => a.moves.length - b.moves.length || (a.rating || 1000) - (b.rating || 1000))
    pools.set(topic, pool)
  }
  const tried = new Map(attempts.filter((a) => a.kind === 'puzzle').map((a) => [a.id, a.at]))
  let oldest: Puzzle | undefined
  for (const puzzle of pool) {
    if (!fitsPattern(topic, puzzle)) continue
    if (!tried.has(puzzle.id)) return puzzle
    if (!oldest || tried.get(puzzle.id)! < tried.get(oldest.id)!) oldest = puzzle
  }
  return oldest
}
