import { DEFAULT_POSITION } from 'chess.js'
import { defaults } from '../match'
import { button, square, css, selected, type Tour } from './model'

const star = (n: number) => (root: HTMLElement) =>
  !!root.querySelector('.qs-stars[aria-label="' + n + ' of 3 stars"]')
const day = (n: number) => (root: HTMLElement) =>
  button('Day ' + n)(root)?.getAttribute('aria-pressed') === 'true'

export const dashboard = {
  home: {
    seed: () => ({ page: 'learn', guideOpen: true }),
    steps: [
      {
        target: button('Square 2, b4'),
        say: 'The rook slides straight. Tap 2, three squares above it.',
        done: star(1),
      },
      {
        target: button('Next piece'),
        say: 'One star! Tap Next piece to meet the bishop.',
        done: (root) => !!css('.mini-piece[src$="wb.svg"]')(root),
      },
      {
        target: button('Square 3, c3'),
        say: 'Bishops move corner to corner. Follow that diagonal to 3.',
        done: star(2),
      },
      {
        target: button('Next piece'),
        say: 'Two stars! Tap Next piece for a jump.',
        done: (root) => !!css('.mini-piece[src$="wn.svg"]')(root),
      },
      {
        target: button('Square 1, c3'),
        say: 'The knight jumps in an L. Go two squares up and one right. Tap 1.',
        done: star(3),
      },
    ],
    win: 'Three stars! You moved a rook, a bishop and a knight. Try this warm-up anytime in Quick start.',
  },
  today: {
    seed: () => ({
      page: 'today',
      routine: 25,
      started: Date.now(),
      // These two completed practice games live only in the tour's temporary Desk.
      games: [1, 0].map((days) => ({
        ...defaults,
        id: 'tour-game-' + days,
        at: Date.now() - days * 86400000,
        fen: DEFAULT_POSITION,
        moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
        times: [1100, 1200, 1300, 1400],
        result: '0-1',
        reason: 'Checkmate',
      })),
    }),
    steps: [
      {
        target: css('.owl-focus[data-hits="2"] button[aria-label="Retry my move"]'),
        say: 'Two games, the same open diagonal. Tap Retry my move to practise defending your king.',
        done: (root) => !!css('.pattern-retry[data-phase="retry"]')(root),
      },
      {
        target: square('g2'),
        say: 'You pushed this pawn too far last time. Tap the pawn on g2.',
        done: selected('g2'),
      },
      {
        target: square('g3'),
        say: 'Tap g3. From there the pawn blocks the queen’s path to your king.',
        done: (root) => !!css('.pattern-retry[data-phase="solved"]')(root),
      },
      {
        target: button('Back to Today'),
        say: 'Tap Back to Today. You can also try a fresh puzzle or a lesson on this skill.',
        done: (root) => !!css('.owl-focus')(root),
      },
      {
        target: button('10 min'),
        say: 'Only a few minutes? Tap 10 min to split your time across three activities.',
        done: (_, p) => p.routine === 10,
      },
      {
        target: css('.today-reviews details:last-child summary'),
        say: 'Recall brings back old moves. Open the question to see when they return.',
        done: (root) => !!root.querySelector('.today-reviews details:last-child[open]'),
      },
      {
        target: button('Day 7'),
        say: 'Tap day 7 to see how the week ends with a game and a review.',
        done: day(7),
      },
      {
        target: button('Day 2'),
        say: 'You can jump to any day. Pick day 2 to find the pieces that can jump.',
        done: day(2),
      },
      {
        target: button('Jump with the knight'),
        say: 'Tap Jump with the knight to open that lesson straight from your plan.',
        done: (_, p) => p.page === 'learn' && p.train.learn?.id === 'c01-l05',
      },
    ],
    win: 'You found the knight lesson. Use Today to pick a practice time or go straight to the board.',
  },
  progress: {
    seed: () => {
      const now = Date.now()
      return {
        page: 'progress',
        started: now - 14 * 86_400_000,
        attempts: ['hinted', 'independent', 'incorrect', 'independent', 'independent'].map((outcome, i) => ({
          id: ['02u0t', '01o70', '0LC8t', '0Fww5', '03ZLx'][i],
          kind: 'puzzle',
          themes: ['fork'],
          outcome,
          at: now - (4 - i) * 2 * 86_400_000,
          due: now + 86_400_000,
          level: 0,
        })),
        games: [
          {
            ...defaults,
            id: 'sample-checkmate',
            at: now,
            fen: DEFAULT_POSITION,
            moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
            times: [14500, 11800, 13200, 9000],
            result: '0-1',
          },
        ],
      }
    },
    steps: [
      {
        target: button('28 days'),
        say: 'Each bar shows practice on one day. Tap 28 days for a wider view.',
        done: (root) => button('28 days')(root)?.getAttribute('aria-pressed') === 'true',
      },
      {
        target: css('.progress-score summary'),
        say: 'Three solo solves in five tries. Open the score to see the other two tries.',
        done: (root) => !!root.querySelector('.progress-score[open]'),
      },
      {
        target: css('.progress-games button.task'),
        say: 'Tap this sample loss to see where White went wrong.',
        done: (root, p) => p.page === 'review' && !!button('Latest')(root),
      },
      {
        target: button('Latest'),
        say: 'Jump to the end. Look for the black queen giving checkmate.',
        done: (root) => !!css('[data-square="h4"] img[src$="bq.svg"]')(root),
      },
      {
        target: button('Previous move'),
        say: 'The queen attacks along the diagonal. Step back once to undo checkmate.',
        done: (root) => !!css('[data-square="d8"] img[src$="bq.svg"]')(root),
      },
      {
        target: button('Previous move'),
        say: 'Step back again to undo White’s two-square pawn push.',
        done: (root) => !!css('[data-square="g2"] img[src$="wp.svg"]')(root),
      },
      { target: square('g2'), say: 'Try a safer move. Tap the white pawn on g2.', done: selected('g2') },
      {
        target: square('g3'),
        say: 'Move it just one square to g3. Can you see the diagonal it blocks?',
        done: (root) => !!css('[data-square="g3"] img[src$="wp.svg"]')(root),
      },
    ],
    win: 'The pawn on g3 blocks the queen’s path to the king. Review keeps the original game intact.',
  },
  settings: {
    seed: () => ({ page: 'settings' }),
    steps: [
      {
        target: css('#move-first'),
        say: 'Want to skip the opening question? Try Move first in this practice copy.',
        done: (_, p) => !!p.prefs.moveFirst,
      },
      {
        target: button('Move rook'),
        say: 'Preview a move here. Tap Move rook to slide it from column a to e.',
        done: (root) => !!root.querySelector('.settings-strip img.moved'),
      },
      {
        target: button('Move rook'),
        say: 'See the letters under the rook? Tap Move rook to bring it back to a.',
        done: (root) => !!root.querySelector('.settings-strip img:not(.moved)'),
      },
      {
        target: css('section[aria-labelledby="view-heading"] details summary'),
        say: 'Open How to use the board for the controls on this device.',
        done: (root) => !!root.querySelector('details[open] .settings-tips'),
      },
    ],
    win: 'You tried Move first and found the board controls. Your own settings are unchanged.',
  },
} satisfies Record<'home' | 'today' | 'settings' | 'progress', Tour>
