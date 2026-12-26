import { Chess } from 'chess.js'
import { coachTrace, previewMove } from './coachFacts'
import type { PracticeCue } from './practiceCues'
import { independentCount } from './academy'

export function candidateCue(before: Chess, u: string): PracticeCue {
  const after = new Chess(before.fen())
  const m = after.move(u)
  const clue = previewMove(after, m)
  return {
    ...clue,
    highlights: clue.arrows.flatMap((a) => [a.slice(0, 2), a.slice(2)]),
    trail: { squares: coachTrace(clue), mood: 'ready', id: 'candidate-' + u },
  }
}

// Earlier versions saved only the learner's moves. A legal mating finish
// is conclusive when every preceding move followed the verified branch.
export function activeTarget(target: string[], moves: string[], board: Chess) {
  const last = moves.length - 1
  return last >= 0 &&
    last % 2 === 0 &&
    last < target.length &&
    moves[last] !== target[last] &&
    moves.slice(0, last).every((u, i) => target[i] === u) &&
    board.isCheckmate()
    ? moves
    : target
}

// The example is immutable. A verified alternative changes the grading key,
// not the moves displayed in the Training column.
export function predictionGrade(example: string[], actual: string[], target: string[], stopAt?: number) {
  const { correct, first } = independentCount(target, actual, stopAt)
  const accepted = first === -1 && actual.length === target.length
  const alternative = accepted && actual.some((u, i) => u !== example[i])
  const length = Math.ceil((accepted ? target.length : example.length) / 2)
  return {
    correct,
    first,
    accepted,
    alternative,
    length,
    // On a miss show the board AFTER the different move so the explanation
    // and suggested response are attached to the visible position.
    cursor: first < 0 ? actual.length : first + 1,
  }
}

// Preserve a branch only if an earlier alternative is still on the board.
// Falling back to a line from a different position can make a hint illegal.
export function undoPrediction(example: string[], actual: string[], target: string[], frozen: boolean) {
  const moves = actual.slice(0, frozen || actual.length % 2 ? -1 : -2)
  const branch = !frozen && moves.some((u, i) => u !== example[i]) && moves.every((u, i) => u === target[i])
  return { moves, line: branch ? target : undefined, verdict: branch ? ('alternative' as const) : undefined }
}

export function comparisonText(grade: ReturnType<typeof predictionGrade>, current: Chess, example: boolean) {
  const label = example ? 'Training' : 'Yours'
  if (example || current.history().length !== grade.cursor) return label
  if (grade.alternative) return current.isCheckmate() ? 'Another mate!' : 'Another correct line'
  if (grade.accepted) return label
  if (grade.first < 0) return 'Incomplete line'
  return 'First difference at half-move ' + (grade.first + 1)
}
