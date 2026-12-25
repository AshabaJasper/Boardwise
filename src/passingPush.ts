import { Chess } from 'chess.js'
import type { Lesson } from './academy'

// These lessons start after a double push. Reconstruct that one legal move for
// the demonstration without adding a move to the learner's saved game.
export function passingPush(lesson: Lesson) {
  const before =
    lesson.id === 'c03-l03'
      ? '7k/3p4/8/4P3/8/8/8/6K1 b - - 0 1'
      : lesson.id === 'bw-window'
        ? '7k/2p5/8/3P4/8/8/5P2/6K1 b - - 0 1'
        : undefined
  if (!before) return
  const move = new Chess(before).move(lesson.id === 'c03-l03' ? 'd7d5' : 'c7c5')
  if (move.after !== lesson.fen) return
  return { move, crossed: move.after.split(' ')[3] }
}
