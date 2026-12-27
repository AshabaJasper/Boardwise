import { button, square, css, selected, type Tour } from './model'

export const training = {
  learn: {
    seed: () => ({ page: 'learn', pathOpen: true }),
    steps: [
      {
        target: css('.lp-route button'),
        say: 'Pick Meet the rook. All lessons brings you back to this map.',
        done: (root, p) => !p.pathOpen && !!square('d5')(root),
      },
      {
        target: square('d5'),
        say: 'Spot a square first. Tap d5, just above the rook. The rook stays put.',
        done: (_, p) => p.train.learn?.spot === 'd5',
      },
      {
        target: button('Hint'),
        say: 'Now it’s your move. Tap Hint for a clue.',
        done: (_, p) => p.train.learn?.hint === 1,
      },
      {
        target: button('Which piece?'),
        say: 'Tap Which piece? to light up the piece to move.',
        done: (_, p) => p.train.learn?.hint === 2,
      },
      {
        target: button('Show arrow'),
        say: 'Tap Show arrow to trace its path. A move with help counts as practice.',
        done: (_, p) => p.train.learn?.hint === 3,
      },
      {
        target: square('d4'),
        say: 'Select the white rook on d4. It looks like a castle tower.',
        done: selected('d4'),
      },
      {
        target: square('d7'),
        say: 'Follow the arrow to d7. Tap column d, row 7. We write this rook move as Rd7.',
        done: (_, p) => p.train.learn?.moves?.[0] === 'd4d7',
      },
      {
        target: button(/The column was clear\.$/),
        say: 'Could the rook jump over a piece? No. Choose “The column was clear.”',
        done: (_, p) => p.train.learn?.quizAnswer === 'The column was clear.',
      },
    ],
    win: 'You spotted a square, played Rd7 and explained why it works. Next lesson keeps you moving.',
  },
  puzzles: {
    seed: () => ({ page: 'puzzles', train: { puzzles: { id: '02NvQ' } } }),
    steps: [
      {
        target: button('Filters'),
        say: 'Open Filters to choose what you want to practise.',
        done: (root) => !!button('Start practice')(root),
      },
      {
        target: button('Back'),
        say: 'Try Mate in one for a one-move win. For this puzzle, tap Back to keep the board.',
        done: (root) => !!button('Hint')(root),
      },
      {
        target: button('Hint'),
        say: 'Black to move. Tap Hint for a clue before choosing a piece.',
        done: (_, p) => p.train.puzzles?.hint === 1,
      },
      {
        target: square('e8'),
        say: 'Look for a capture. Tap Black’s rook on e8, at the bottom of the board.',
        done: selected('e8'),
      },
      {
        target: square('e1'),
        say: 'Tap e1 to take the bishop. Your rook will attack the king beside it.',
        done: (_, p) => p.train.puzzles?.moves?.[0] === 'e8e1' && p.train.puzzles.alternative === true,
      },
      {
        target: button('Why this move worked'),
        say: 'Checkmate! Tap Why this move worked to see how your rook trapped the king.',
        done: (root) => !!button('Show my move')(root),
      },
    ],
    win: 'The example turns a pawn into a queen. You found a different checkmate, and it counts!',
  },
  lab: {
    seed: () => ({
      page: 'lab',
      calcExplained: true,
      train: { lab: { id: '0Evtx', mode: 'guided', length: 2 } },
    }),
    steps: [
      {
        target: square('g7'),
        say: 'Predict the reply before you move. Tap Black’s rook on g7. Can you give check?',
        done: selected('g7'),
      },
      {
        target: square('g2'),
        say: 'Tap g2 to take the pawn. Your rook attacks the king, so White must respond.',
        done: (_, p) => p.train.lab?.moves?.[0] === 'g7g2',
      },
      {
        target: button('Show reply'),
        say: 'Where will the king go, f1 or h1? Picture the reply, then tap Show reply.',
        done: (_, p) => p.train.lab?.moves?.[1] === 'g1f1',
      },
      {
        target: square('g2'),
        say: 'White chose f1. Tap your rook on g2 again. Can you trap the king?',
        done: selected('g2'),
      },
      {
        target: square('g1'),
        say: 'Tap g1 to give check again. Your other rook guards g1 down the same column.',
        done: (_, p) => p.train.lab?.moves?.[2] === 'g2g1',
      },
      {
        target: button('Black'),
        say: 'White’s king has no escape. Choose Black as the winning side.',
        done: (_, p) => p.train.lab?.evaluation === 'Black',
      },
      {
        target: button('Submit prediction'),
        say: 'Tap Submit prediction to compare your moves with the training line.',
        done: (_, p) => p.train.lab?.submitted === true && p.lab.at(-1)?.correct === 2,
      },
      {
        target: css('.bw-line + .bw-line button:nth-child(2)'),
        say: 'Tap Kf1 under Training to replay White’s reply. K stands for king.',
        done: (_, p) => p.train.lab?.example === true && p.train.lab.cursor === 2,
      },
    ],
    win: 'You looked two moves ahead. Replay any move under Yours or Training to compare the two lines.',
  },
  arena: {
    seed: () => ({ page: 'puzzles', arenaOpen: true }),
    steps: [
      {
        target: button('Beat the trap'),
        say: 'Choose Beat the trap to practise stopping an attack.',
        done: (_, p) => p.arena?.run?.kind === 'trap',
      },
      {
        target: square('f7'),
        say: 'White’s queen and bishop both attack one pawn. Tap f7 to mark the danger.',
        done: (_, p) => p.arena?.run?.picked === 'f7',
      },
      {
        target: button('Hint'),
        say: 'How can you protect f7? Tap Hint for a defensive idea.',
        done: (_, p) => p.arena?.run?.hint === 1,
      },
      {
        target: square('g7'),
        say: 'Select the black pawn on g7. It can get in the queen’s way.',
        done: selected('g7'),
      },
      {
        target: square('g6'),
        say: 'Tap g6 to block the queen’s path from h5 to f7.',
        done: (_, p) => p.arena?.run?.done === true && p.arena.run.moves?.[0] === 'g7g6',
      },
    ],
    win: 'Your pawn blocks the queen and attacks her at the same time. Next challenge gives you a new board.',
  },
} satisfies Record<'learn' | 'puzzles' | 'lab' | 'arena', Tour>
