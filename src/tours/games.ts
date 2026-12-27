import { DEFAULT_POSITION } from 'chess.js'
import { tree } from '../notation'
import { button, css, selected, square, text, type Step, type Target, type Tour } from './model'

const press = (target: Target, say: string): Step => ({
  target,
  say,
  done: (root) => target(root)?.getAttribute('aria-pressed') === 'true',
})

// File and rank labels on the board use the same letters and digits.
const symbol = (value: string) => text(value, '.notation-parts button')

const showMove = (index: number, move: string, say: string): Step => ({
  target: button('Show move'),
  say,
  done: (_, p) => p.train.study.moves?.[index] === move,
})

const inspectExit = (guard: string, exit: string, say: string): Step => ({
  target: square(exit),
  say,
  done: (_, p) => p.train.study.square === exit && !!p.train.study.arrows?.includes(guard + exit),
})

export const games = {
  play: {
    seed: () => ({ page: 'play' }),
    steps: [
      press(button('Casual'), 'Tap Casual. The tip below the levels tells you how this opponent plays.'),
      press(button('Easy'), 'Choose Easy for our first game. Watch for mistakes you can use.'),
      {
        target: button('Start game'),
        say: 'Tap Start game. You have White, so you go first.',
        done: (_, p) => p.game?.mode === 'friendly' && p.game?.level === 'Easy',
      },
      {
        target: square('e2'),
        say: 'Tap the pawn in front of your king. The dots show where it can go.',
        done: selected('e2'),
      },
      {
        target: square('e4'),
        say: 'Tap e4 to move two squares into the centre. Watch for Black’s reply.',
        done: (_, p) => p.game?.moves[0] === 'e2e4' && p.game.moves.length === 2,
      },
      {
        target: css('.reaction-why'),
        say: 'Tap Why? I’ll explain what changed after those two moves.',
        done: (root) => !!css('.reaction-explanation')(root),
      },
      {
        target: css('.reaction-show'),
        say: 'Tap Show on board to see the idea behind Black’s move.',
        done: (root) => !!css('.reaction-show[aria-pressed="true"]')(root),
      },
      {
        target: button('Take back'),
        say: 'Want another try? Tap Take back to undo both moves.',
        done: (_, p) => p.game?.moves.length === 0,
      },
    ],
    win: 'Your pawn is back on e2. In friendly games you can try a new move after seeing the reply.',
  },
  review: {
    seed: () => ({
      page: 'review',
      review: tree(DEFAULT_POSITION, ['f2f3', 'e7e5', 'g2g4', 'd8h4'], 4, 'Find a safer move'),
    }),
    steps: [
      {
        target: button('Review with owl'),
        say: 'Tap Review with owl. I’ll check White’s moves in this short game.',
        done: (root) => !!css('.owl-review[data-phase="played"]')(root),
      },
      {
        target: button('See the reply'),
        say: 'The red arrow shows the pawn move that opened a diagonal. Tap See the reply.',
        done: (root) => !!css('.owl-review[data-phase="reply"]')(root),
      },
      {
        target: button('Watch reply'),
        say: 'Watch reply moves the black queen. Tap it to see the attack on the king.',
        done: (root) => !!css('.owl-review[data-phase="consequence"]')(root),
      },
      {
        target: button('Try again'),
        say: 'Checkmate! Tap Try again to rewind to the moment before the pawn moved.',
        done: (root) => !!css('.owl-review[data-phase="retry"]')(root),
      },
      {
        target: square('g2'),
        say: 'Tap the white pawn on g2. Which square blocks that diagonal?',
        done: selected('g2'),
      },
      {
        target: square('g3'),
        say: 'Tap g3. One square is enough to keep the queen out.',
        done: (root) => !!css('.owl-review[data-phase="solved"]')(root),
      },
      {
        target: button('Original'),
        say: 'Compare the two moves. Tap Original to see why pushing two squares was risky.',
        done: (root) => button('Original')(root)?.getAttribute('aria-pressed') === 'true',
      },
      {
        target: button('Your retry'),
        say: 'Tap Your retry. The green arrow shows the move you found.',
        done: (root) => button('Your retry')(root)?.getAttribute('aria-pressed') === 'true',
      },
      {
        target: button('Finish review'),
        say: 'Tap Finish review for a recap. Each move there lets you try it again.',
        done: (root) => !!css('.owl-review[data-phase="summary"]')(root),
      },
    ],
    win: 'The pawn on g3 protects your king. After a real game, use Review game to find your own turning points.',
  },
  board: {
    seed: () => ({ page: 'review', review: tree() }),
    steps: [
      {
        target: square('b1'),
        say: 'Tap the knight on b1. The letter names the column and the number names the row.',
        done: selected('b1'),
      },
      {
        target: square('c3'),
        say: 'Knights jump in an L. Tap c3, two rows up and one column right.',
        done: (_, p) => p.review.lines[0]?.[0] === 'b1c3',
      },
      press(button('Flip board'), 'Tap Flip to sit on Black’s side. Your knight is still on c3.'),
      press(
        button('Show opponent attacks'),
        'Black moves next. Tap Attacks to see the squares White guards.',
      ),
    ],
    win: 'The knight on c3 guards d5 with another L-shaped jump. Flipping keeps the square names the same.',
  },
  study: {
    seed: () => ({
      page: 'study',
      train: { study: { branch: 2, mode: 'watch' } },
    }),
    steps: [
      showMove(0, 'd6d8', 'Black’s king is in check. Tap Show move to see the rook block the queen.'),
      showMove(1, 'e8d8', 'Can White take the rook? Tap Show move to find out.'),
      showMove(2, 'h2b8', 'Tap Show move. Watch the bishop on h2 uncover the rook behind it.'),
      showMove(3, 'd8h4', 'Now the rook attacks White’s king. Tap Show move to see White block it.'),
      showMove(4, 'h1h4', 'Will the queen on h4 hold? Tap Show move to see Black’s answer.'),
      inspectExit('h4', 'h7', 'Checkmate! Tap h7 to see why the king can’t step down the column.'),
      inspectExit('f5', 'g7', 'What about the diagonal? Tap g7 to find the knight guarding it.'),
      inspectExit('a2', 'g8', 'One more exit. Tap g8 to trace the bishop’s long diagonal.'),
    ],
    win: 'The rook, knight and bishop cover all three exits. White can’t block or capture the rook.',
  },
  coach: {
    seed: () => ({
      page: 'coach',
      position: {
        fen: '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1',
        moves: ['d4d7'],
        title: 'Meet the rook',
      },
      returnPage: 'learn',
    }),
    steps: [
      {
        target: button('What does Rd7 mean?'),
        say: 'Tap “What does Rd7 mean?” to break the last move into three parts.',
        done: (root) => !!css('.notation-parts')(root),
      },
      press(symbol('R'), 'Tap R. That’s the rook, the piece shaped like a castle.'),
      press(symbol('d'), 'Tap d to light up the column where the rook landed.'),
      press(symbol('7'), 'Tap 7 for the row. Where they meet is d7.'),
      {
        target: button('Try a move'),
        say: 'Tap Try a move to experiment with Black’s reply.',
        done: (root) => !!button('Start over')(root),
      },
      {
        target: square('g8'),
        say: 'Tap the black king on g8. The white rook cuts off row 7.',
        done: selected('g8'),
      },
      {
        target: square('h8'),
        say: 'Tap h8 to stay safely on row 8.',
        done: (root) => !!css('[data-square="h8"] img[src$="bk.svg"]')(root),
      },
      {
        target: button('Restore original position'),
        say: 'Tap Reset to return to the position right after Rd7.',
        done: (root) => !!css('[data-square="g8"] img[src$="bk.svg"]')(root),
      },
    ],
    win: 'Rd7 means “rook to d7”. You read the move, tried a reply and put the king back on g8.',
  },
} satisfies Record<'play' | 'review' | 'board' | 'study' | 'coach', Tour>
