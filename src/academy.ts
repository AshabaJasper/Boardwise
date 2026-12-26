import { Chess, type Square } from 'chess.js'
import { puzzleSets, rotatePuzzles, type PuzzleSet } from './puzzleMix'
import base from '../content/lessons.json'
import additions from '../content/extension.json'
import bank from '../content/puzzles.json'
import variety from '../content/variety.json'
import custom from '../content/custom.json'

export interface Step {
  move: string
  prompt: string
  hint: string
  why: string
  auto: boolean
  any?: string[]
}
export interface Lesson {
  title: string
  id: string
  intro: string
  fen: string
  steps: Step[]
  takeaway: string
  test?: boolean
  quiz?: [string, string, string]
}
export interface Chapter {
  name: string
  lessons: Lesson[]
}
export interface Puzzle {
  id: string
  fen: string
  moves: string[]
  themes: string[]
  rating?: number
}
export interface Attempt {
  id: string
  kind: 'lesson' | 'puzzle'
  at: number
  themes: string[]
  outcome: 'independent' | 'hinted' | 'revealed' | 'incorrect' | 'skipped'
  due: number
  level: number
  review: boolean
}

export const chapters: Chapter[] = base.map((c) => ({ ...c, lessons: [...c.lessons] }))
for (const item of [...additions, ...custom.chapters] as Chapter[]) {
  const chapter = chapters.find((c) => c.name === item.name)
  if (chapter) chapter.lessons.push(...item.lessons)
  else chapters.push(item)
}
export const lessons = chapters.flatMap((c) => c.lessons)
// In the source bank the "mateIn5" bucket includes longer combinations.
// Show the actual number of learner decisions in the supplied line.
export const puzzles: Puzzle[] = [
  ...bank.map((p) => ({
    ...p,
    themes: p.themes.map((t) => (t === 'mateIn5' ? 'mateIn' + (p.moves.length + 1) / 2 : t)),
  })),
  ...variety,
  ...custom.puzzles,
]
export const importedIds = new Set<string>((custom.puzzles as Puzzle[]).map((p) => p.id))
export const pieceNames = { p: 'pawn', b: 'bishop', n: 'knight', r: 'rook', q: 'queen', k: 'king' }
export const readable = (s: string) =>
  s.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (x) => x.toUpperCase())
export const sideName = (fen: string) => (fen.split(' ')[1] === 'w' ? 'White' : 'Black')
export function replay(fen: string, moves: string[]) {
  const b = new Chess(fen)
  for (const m of moves) b.move(m)
  return b
}
// The library is immutable. Build one index on first use for both practice rooms.
let puzzleIndex: Map<string, Puzzle> | undefined
function library() {
  return (puzzleIndex ??= new Map(puzzles.map((p) => [p.id, p])))
}
export function puzzleById(id: string, retries?: Puzzle[]) {
  return retries?.find((p) => p.id === id) ?? library().get(id)
}

export interface Filter {
  pack?: PuzzleSet
  theme?: string
  min?: number
  max?: number
  side?: string
  queue?: string
  size?: string
}

export function matchingPuzzles(filter: Filter, attempts: Attempt[], retries: Puzzle[], exclude?: string) {
  let pool = puzzles
  if (filter.queue === 'Personal') pool = retries
  else if (filter.queue === 'My mistakes') {
    const mine = new Set<string>()
    for (const a of attempts)
      if (a.kind === 'puzzle') {
        if (a.outcome === 'independent') mine.delete(a.id)
        else mine.add(a.id)
      }
    pool = [...retries, ...puzzles.filter((x) => mine.has(x.id))]
  } else if (filter.queue === 'Due now') {
    const due = new Set(dueNow(attempts).map((a) => a.id))
    pool = [...puzzles, ...retries].filter((x) => due.has(x.id))
  }
  return pool.filter(
    (x) =>
      x.id !== exclude &&
      (!filter.pack || puzzleSets[filter.pack]?.matches(x)) &&
      (!filter.theme || x.themes?.includes(filter.theme)) &&
      (!filter.side || x.fen[x.fen.indexOf(' ') + 1] === filter.side) &&
      (!x.rating || (x.rating >= (filter.min || 0) && x.rating <= (filter.max || 5000))) &&
      (!filter.size || (filter.size === 'long' ? x.moves.length >= 7 : x.themes?.includes(filter.size))),
  )
}

export function candidates(
  filter: Filter,
  attempts: Attempt[],
  retries: Puzzle[],
  exclude?: string,
  history?: string[],
) {
  const pool = matchingPuzzles(filter, attempts, retries, exclude)
  return !filter.queue || filter.queue === 'Adaptive'
    ? rotatePuzzles(pool, library(), attempts, history, exclude)
    : pool
}

export function independentCount(expected: string[], actual: string[], stopAt = Infinity) {
  const first = actual.findIndex((u, i) => expected[i] !== u)
  const match = first < 0 ? actual.length : first
  return { correct: Math.min(stopAt, Math.ceil(match / 2)), first }
}

export function accepted(fen: string, u: string, target: string, any: string[] = []) {
  const b = replay(fen, [u])
  return u === target || any.includes(u) || (b.isCheckmate() && replay(fen, [target]).isCheckmate())
}

export function canEarn(attempts: Attempt[], id: string, at = Date.now()) {
  const prior = attempts.findLast((a) => a.id === id)
  return !prior || prior.due <= at
}
export function dueNow(attempts: Attempt[], now = Date.now()) {
  const last = new Map<string, Attempt>()
  for (const a of attempts) last.set(a.id, a)
  return [...last.values()].filter((a) => a.due <= now).sort((a, b) => a.due - b.due)
}
export function record(
  attempts: Attempt[],
  kind: Attempt['kind'],
  id: string,
  themes: string[],
  outcome: Attempt['outcome'],
  at = Date.now(),
): Attempt {
  const last = attempts.findLast((a) => a.id === id)
  const review = !!last && last.due <= at
  const level = outcome === 'independent' ? Math.min(5, review ? last.level + 1 : (last?.level ?? 0)) : 0
  const due = new Date(at)
  if (!level) due.setMinutes(due.getMinutes() + (outcome === 'independent' ? 90 : 20))
  else due.setDate(due.getDate() + [0, 1, 3, 7, 14, 30][level])
  return { id, themes, kind, at, outcome, due: due.getTime(), level, review }
}
export function obstacle(fen: string, u: string) {
  const b = new Chess(fen),
    from = u.slice(0, 2) as Square,
    to = u.slice(2, 4) as Square
  const moving = b.get(from)
  if (!moving || moving.color !== b.turn() || from === to || b.get(to)?.color === b.turn()) return []
  const king = moving.type === 'k' ? to : b.findPiece({ type: 'k', color: b.turn() })[0]
  const ep = b.fen().split(' ')[3]
  if (moving.type === 'p' && to === ep) b.remove((to[0] + from[1]) as Square)
  b.remove(from)
  b.remove(to)
  b.put(moving, to)
  return b.attackers(king, b.turn() === 'w' ? 'b' : 'w').map((a) => a + king)
}
export function aid(fen: string, u: string, level: number, first: string) {
  const from = u.slice(0, 2) as Square
  const name = pieceNames[new Chess(fen).get(from)!.type]
  function reveal() {
    const m = replay(fen, [u]).history({ verbose: true })[0]
    const action =
      m.isKingsideCastle() || m.isQueensideCastle()
        ? ' The rook moves automatically.'
        : m.promotion
          ? ' Choose a ' + pieceNames[m.promotion] + '.'
          : m.isEnPassant()
            ? ' Land on the empty square to take the pawn beside yours.'
            : ''
    return 'Move the ' + name + ' from ' + from + ' to ' + m.to + ' (' + m.san + ').' + action
  }
  const words =
    level === 1
      ? first
      : level === 2
        ? 'Look at the ' + name + ' on ' + from + '.'
        : level === 3
          ? 'Trace the arrow from ' + from + ' to ' + u.slice(2, 4) + '.'
          : level >= 4
            ? reveal()
            : ''
  return {
    words,
    highlights: level >= 2 ? [from] : (words.match(/\b[a-h][1-8]\b/g) ?? []),
    arrows: level >= 3 ? [u.slice(0, 4)] : [],
  }
}
