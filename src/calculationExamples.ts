import { traceLine } from './trails'

// The first three examples are deliberately small enough to play without notation.
// Keep the prompts and corrections attached to the actual square being tapped.
interface Question {
  move: string
  squares: [string, string]
  ask: string
  retry: string
  feedback: string
  arrows?: string[]
  focus?: string[]
  retryFocus?: string[]
}

export type Demo = {
  title: string
  fen: string
  steps: [Question, Question, Question]
  takeaway: string
  finish: string[]
  finalFocus?: string[]
}

export const demos: Demo[] = [
  {
    title: 'Win the queen',
    fen: '3q3k/7p/5P2/4N3/8/8/8/6K1 w - - 0 1',
    steps: [
      {
        move: 'e5f7',
        squares: ['g6', 'f7'],
        ask: 'Where can you attack king and queen?',
        retryFocus: ['h8', 'd8'],
        retry: 'g6 checks the king. The queen on d8 is too far away.',
        feedback: 'Pick your move. Predict their reply. Then find your next move.',
      },
      {
        move: 'h8g8',
        squares: ['g8', 'h7'],
        ask: 'Where can Black’s king escape?',
        retry: 'Black’s own pawn blocks h7. Try the empty square.',
        feedback: 'Two attacks! This is called a fork. Black must save the king.',
        arrows: ['f7h8', 'f7d8'],
        focus: ['f7', 'd8'],
      },
      {
        move: 'f7d8',
        squares: ['h6', 'd8'],
        ask: 'Which square wins the queen?',
        retry: 'h6 gives check again. Can you take the queen?',
        retryFocus: ['g8'],
        feedback: 'Your pawn guards g7. Black’s pawn blocks h7. Only g8 was safe.',
        arrows: ['f6g7'],
        focus: ['f6', 'g7', 'h7', 'g8'],
      },
    ],
    takeaway: 'The king escaped. Your knight took the queen on d8.',
    finish: ['f7d8'],
  },
  {
    title: 'Trap the king',
    fen: 'Rr4k1/5ppp/4r3/8/8/8/8/6K1 w - - 0 1',
    steps: [
      {
        move: 'a8b8',
        squares: ['b8', 'a7'],
        ask: 'Where can you take a rook with check?',
        retry: 'a7 misses the rook on b8. Look along row 8.',
        retryFocus: ['b8'],
        focus: ['g8', 'f7', 'g7', 'h7'],
        feedback: 'Pawns trap the king. Look along the back row.',
      },
      {
        move: 'e6e8',
        squares: ['e7', 'e8'],
        ask: 'Where can Black’s rook block the check?',
        retry: 'The check runs along row 8. The rook on e7 would miss it.',
        feedback: 'Check! The king can’t escape. Black needs a blocker.',
        arrows: ['b8g8'],
        focus: ['b8', 'g8'],
        retryFocus: ['b8', 'g8'],
      },
      {
        move: 'b8e8',
        squares: ['e8', 'd8'],
        ask: 'How can your rook remove the shield?',
        retry: 'd8 stops short. Land on the blocker to take it.',
        feedback: 'Only Black’s rook stands between you and the king.',
        arrows: ['e6e8'],
        focus: ['e8', 'g8'],
        retryFocus: ['e8'],
      },
    ],
    takeaway: 'Checkmate! The pawns trap the king. No rook can block.',
    finish: ['e8g8'],
    finalFocus: ['f7', 'g7', 'h7'],
  },
  {
    title: 'Race to a queen',
    fen: '5k2/8/7P/8/8/2p5/8/K7 b - - 0 1',
    steps: [
      {
        move: 'c3c2',
        squares: ['c2', 'c4'],
        ask: 'Where can your black pawn advance?',
        retry: 'Black heads for row 1. A move to c4 would go backwards.',
        focus: ['h6'],
        feedback: 'Both pawns need two steps to become queens. Black goes first.',
      },
      {
        move: 'h6h7',
        squares: ['h5', 'h7'],
        ask: 'Where can White’s pawn advance?',
        retry: 'White heads for row 8, even on a flipped board.',
        feedback: 'One more step to a queen. Can White keep up?',
        arrows: ['c3c2'],
        focus: ['c2'],
      },
      {
        move: 'c2c1q',
        squares: ['c3', 'c1'],
        ask: 'Where does your pawn become a queen?',
        retry: 'You started on c3. Keep going towards the last row.',
        feedback: 'Both pawns are one step away. You move first.',
        arrows: ['h6h7'],
        focus: ['h7'],
      },
    ],
    takeaway: 'You promoted first, with check! White must move the king.',
    finish: ['c1a1'],
  },
]

// Only draw a played move or a live attack. The wrong option is a pin,
// never a suggested move. The trail follows the same line as the caption.
export function exampleCue(demo: Demo, step: number, wrong = '') {
  const q = demo.steps[step]
  const arrows = wrong ? [] : q ? (q.arrows ?? []) : demo.finish
  const focus = q
    ? [q.move.slice(0, 2), ...(wrong ? (q.retryFocus ?? []) : (q.focus ?? []))]
    : (demo.finalFocus ?? [])
  const path = [...new Set(arrows.flatMap(traceLine))]
  return {
    text: q ? (wrong ? q.retry : q.feedback) : demo.takeaway,
    arrows,
    highlights: [...new Set([...focus, ...arrows.flatMap((a) => [a.slice(0, 2), a.slice(2)])])],
    trail: { squares: path, mood: 'ready' as const, id: demo.title + step + wrong },
  }
}

export function nextDrill<T extends { id: string }>(
  pool: T[],
  current: string,
  history: { id: string }[],
  random = Math.random,
) {
  // Rotate through the available positions before repeating one. Keep the oldest
  // position available when the entire pool has already appeared in recent history.
  const seen = new Map(history.map((item, i) => [item.id, i]))
  const available = pool.filter((d) => d.id !== current)
  if (!available.length) return pool[0]
  const unseen = available.filter((d) => !seen.has(d.id))
  if (unseen.length) return unseen[Math.floor(random() * unseen.length)]
  return available.reduce((a, b) => (seen.get(a.id)! < seen.get(b.id)! ? a : b))
}
