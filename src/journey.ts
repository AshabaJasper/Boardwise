import { chapters, lessons, type Lesson } from './academy'
import { locked } from './desk'
import { goals } from './lessonGoals'

// The guide is never a prerequisite, and never displaces a game, review or drill.
export function showWelcome(p: any) {
  return (
    !locked(p) &&
    (p.guideOpen === true ||
      (!p.guideSeen && ['learn', 'today'].includes(p.page) && (!p.game || !!p.game.result)))
  )
}
export function recommendation(p: any) {
  const active = p.train.learn
  const last = lessons.find((l) => l.id === active?.id)
  const unfinished = last && (active?.moves?.length || 0) < last.steps.length
  const pending = lessons.find((l) => !p.done[l.id])
  const lesson = (unfinished && last) || pending || lessons[0]
  const chapter = chapters.find((c) => c.lessons.includes(lesson))!
  const count = chapter.lessons.filter((l) => p.done[l.id]).length
  const resuming = !!(
    unfinished &&
    (active.moves?.length ||
      active.spot ||
      active.hint ||
      active.attempt ||
      active.skipped ||
      active.practice ||
      active.helped)
  )
  return { lesson, chapter, count, resuming, allDone: !pending }
}
export function startPatch(p: any, lesson: Lesson, restart = false, practice = false) {
  const prev = p.train.learn
  if (
    !restart &&
    (prev?.id || lessons[0].id) === lesson.id &&
    (prev?.moves?.length || 0) < lesson.steps.length
  )
    return {}
  const bookmarks = { ...p.train.bookmarks }
  const last = lessons.find((l) => l.id === prev?.id)
  if (
    last &&
    last !== lesson &&
    (prev.moves?.length || 0) < last.steps.length &&
    (prev.moves?.length ||
      prev.spot ||
      prev.skipped ||
      prev.feedback ||
      prev.helped ||
      prev.missed ||
      prev.hint)
  ) {
    bookmarks[last.id] = prev
  }
  const saved = !restart && !practice && bookmarks[lesson.id]
  delete bookmarks[lesson.id]
  const learn = saved || { id: lesson.id, practice }
  return { train: { ...p.train, bookmarks, learn } }
}
export const goalFor = (l: Lesson) => {
  if (l.id === 'c01-l01') return 'Make your first move with the castle-shaped rook.'
  if (l.id === 'bw-board-test') return 'Find a piece your rook can take in one straight move.'
  return goals[l.id] || l.intro.match(/^[^.!?]+[.!?]?/)?.[0] || l.title
}

// A cropped board for an optional three-question drill. All targets are local
// to the a1–d4 corner. No tutorial choice is counted as an independent lesson.
type Snapshot = {
  piece: 'r' | 'b' | 'n' | 'p' | 'k' | 'q'
  from: string
  targets: string[]
  answer: string
  rule: string
  why: string
  misses: Record<string, string>
}
export const warmups: Snapshot[] = [
  {
    piece: 'r',
    from: 'b1',
    targets: ['a3', 'b4', 'd3'],
    answer: 'b4',
    rule: 'A rook slides straight.',
    why: 'The rook stays in one column all the way up.',
    misses: {
      a3: 'That also goes left. Try going straight up.',
      d3: 'That’s diagonal. A rook needs a straight line.',
    },
  },
  {
    piece: 'b',
    from: 'a1',
    targets: ['a3', 'd2', 'c3'],
    answer: 'c3',
    rule: 'A bishop moves diagonally.',
    why: 'Two up, two across. The bishop stays on the same colour.',
    misses: {
      a3: 'Straight up is a rook move. Follow the corners.',
      d2: 'Go the same distance up and across.',
    },
  },
  {
    piece: 'n',
    from: 'b1',
    targets: ['c3', 'b4', 'd3'],
    answer: 'c3',
    rule: 'A knight jumps in an L.',
    why: 'Two squares up and one across make an L.',
    misses: {
      b4: 'Three straight steps. Turn after the second one.',
      d3: 'Two up and two across is diagonal. Try two and one.',
    },
  },
  {
    piece: 'k',
    from: 'c1',
    targets: ['a1', 'c4', 'b2'],
    answer: 'b2',
    rule: 'The king steps one square.',
    why: 'A king can step one square diagonally.',
    misses: {
      a1: 'That is two steps to the left. Take just one.',
      c4: 'That is three steps. Find a neighbour.',
    },
  },
  {
    piece: 'p',
    from: 'b3',
    targets: ['b4', 'c3', 'd4'],
    answer: 'b4',
    rule: 'A white pawn walks up.',
    why: 'One empty square ahead is a legal pawn move.',
    misses: { c3: 'A pawn cannot step sideways. Try forward.', d4: 'Stay in the same column when you walk.' },
  },
  {
    piece: 'q',
    from: 'c1',
    targets: ['b3', 'a3', 'd4'],
    answer: 'a3',
    rule: 'A queen can slide diagonally.',
    why: 'A queen can follow a bishop’s diagonal or a rook’s straight line.',
    misses: {
      b3: 'An L is a knight jump. Try equally far up and across.',
      d4: 'Three up and one across is not a diagonal.',
    },
  },
]
