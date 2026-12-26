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
        ask: 'Where can your knight attack both the king and the queen?',
        retryFocus: ['h8', 'd8'],
        retry: 'From g6 your knight would check only the king. The queen on d8 is too far away.',
        feedback: 'Picture your move, their reply and what you’ll do next. That’s calculation.',
      },
      {
        move: 'h8g8',
        squares: ['g8', 'h7'],
        ask: 'You’re Black for one turn. Where can the king escape?',
        retry: 'Black’s own pawn blocks h7. Find the empty square beside the king.',
        feedback: 'Two attacks at once! Black must save the king first. This is called a fork.',
        arrows: ['f7h8', 'f7d8'],
        focus: ['f7', 'd8'],
      },
      {
        move: 'f7d8',
        squares: ['h6', 'd8'],
        ask: 'Which square wins the queen?',
        retry: 'From h6 you’d check the king again. Look for the queen instead.',
        retryFocus: ['g8'],
        feedback: 'Your pawn guards g7 and Black’s pawn blocks h7. You found the only escape.',
        arrows: ['f6g7'],
        focus: ['f6', 'g7', 'h7', 'g8'],
      },
    ],
    takeaway: 'Your knight took the queen on d8 after the king escaped the fork.',
    finish: ['f7d8'],
  },
  {
    title: 'Trap the king',
    fen: 'Rr4k1/5ppp/4r3/8/8/8/8/6K1 w - - 0 1',
    steps: [
      {
        move: 'a8b8',
        squares: ['b8', 'a7'],
        ask: 'Where can your rook capture a rook and check the king?',
        retry: 'Going to a7 would leave the other rook on b8. Look along row 8.',
        retryFocus: ['b8'],
        focus: ['g8', 'f7', 'g7', 'h7'],
        feedback: 'The king’s own pawns block its escape. Look for a check along the back row.',
      },
      {
        move: 'e6e8',
        squares: ['e7', 'e8'],
        ask: 'Where can Black’s rook block the check?',
        retry: 'The check runs along row 8. The rook on e7 would miss it.',
        feedback: 'That’s check! The black king can’t escape. Imagine putting the other rook in the way.',
        arrows: ['b8g8'],
        focus: ['b8', 'g8'],
        retryFocus: ['b8', 'g8'],
      },
      {
        move: 'b8e8',
        squares: ['e8', 'd8'],
        ask: 'How can your rook remove the shield?',
        retry: 'On d8 your rook would be next to the blocker. Land on it to capture it.',
        feedback: 'Exactly. The black rook is the last shield between your rook and the king.',
        arrows: ['e6e8'],
        focus: ['e8', 'g8'],
        retryFocus: ['e8'],
      },
    ],
    takeaway: 'Checkmate! The pawns trap the king, and there’s no second rook to block the check.',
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
        feedback: 'You’re Black. Both pawns are two steps from becoming queens. You move first.',
      },
      {
        move: 'h6h7',
        squares: ['h5', 'h7'],
        ask: 'Where does White’s pawn go to stay in the race?',
        retry: 'White moves towards row 8, even when you view the board from Black’s side.',
        feedback: 'One more step and you can promote. Imagine White racing you to the other end.',
        arrows: ['c3c2'],
        focus: ['c2'],
      },
      {
        move: 'c2c1q',
        squares: ['c3', 'c1'],
        ask: 'Where does your pawn become a queen?',
        retry: 'You started on c3. Keep going towards the last row.',
        feedback: 'Both pawns are one step away now. It’s Black’s turn again.',
        arrows: ['h6h7'],
        focus: ['h7'],
      },
    ],
    takeaway: 'You promoted first, with check! White must move the king before pushing the pawn again.',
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
