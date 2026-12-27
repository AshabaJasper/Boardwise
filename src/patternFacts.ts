import { Chess, type Move } from 'chess.js'
import type { Puzzle } from './academy'
import type { Finding } from './analysis'
import { apply } from './match'
import { comparable } from './reviewCoach'

type Pattern = { title: string; tip: string; lessonIds: string[]; themes: string[] }

export const patterns = {
  missedMate: {
    title: 'Spot checkmate',
    tip: 'Can they move their king, block the check or take the attacker?',
    lessonIds: ['c02-l04', 'c07-l01', 'c07-l02'],
    themes: ['mateIn1', 'mateIn2'],
  },
  kingSafety: {
    title: 'Guard your king',
    tip: 'Before you move, look for their strongest check.',
    lessonIds: ['c05-l03', 'c09-l03', 'c02-l02', 'c02-l03'],
    themes: ['defensiveMove'],
  },
  loosePieces: {
    title: 'Spot loose pieces',
    tip: 'Scan both sides. What can be taken without a recapture?',
    lessonIds: ['c04-l04', 'c06-l03'],
    themes: ['hangingPiece'],
  },
  missedCapture: {
    title: 'Find the capture',
    tip: 'Which piece can you take? Check what it guards, too.',
    lessonIds: ['bw-simple', 'c06-l06'],
    themes: ['capturingDefender'],
  },
  promotion: {
    title: 'Choose a promotion',
    tip: 'Picture the new piece. What can it attack right away?',
    lessonIds: ['c03-l04', 'c03-l05', 'bw-promote-test'],
    themes: ['promotion', 'underPromotion'],
  },
  checks: {
    title: 'Find a forcing check',
    tip: 'Look for checks, then picture how they could reply.',
    lessonIds: ['c06-l05', 'c06-l04', 'bw-deflect'],
    themes: ['discoveredCheck', 'doubleCheck'],
  },
  trades: {
    title: 'Look past the trade',
    tip: 'Picture both captures. What can you do after they take back?',
    lessonIds: ['c04-l03', 'c04-l02', 'c09-l05'],
    themes: ['sacrifice'],
  },
  quietMoves: {
    title: 'Find a quiet move',
    tip: 'Can you improve your position without a check or capture?',
    lessonIds: ['bw-sleeping', 'c09-l02', 'c11-l01'],
    themes: ['quietMove'],
  },
} satisfies Record<string, Pattern>
export type PatternKey = keyof typeof patterns

const checks = (move: Move) => /[+#]$/.test(move.san)
const victim = (move: Move) => (move.isEnPassant() ? move.to[0] + move.from[1] : move.to)

// A pinned defender may attack the square but be unable to move there legally.
function canTakeBack(board: Chess, capture: Move) {
  return board
    .attackers(capture.to, board.turn())
    .some((square) => board.moves({ square, verbose: true }).some((move) => move.to === capture.to))
}

// Use the two lines at the same turn, never the opponent's move from a different variation.
export function patternFor(f: Finding): PatternKey | undefined {
  const { candidate, actual } = f
  if (!candidate || !actual || !(f.significance > 0) || candidate.best === f.move) return
  try {
    if (!comparable(f)) return
    const board = new Chess(f.fen)
    if (board.turn() !== f.side) return
    const played = apply(board, actual.best)
    const reply = actual.pv[1] ? apply(board, actual.pv[1]) : undefined
    const better = apply(new Chess(f.fen), candidate.best)
    const sign = f.side === 'w' ? 1 : -1
    if (better.san.endsWith('#')) return 'missedMate'
    if (reply?.san.endsWith('#')) return 'kingSafety'
    if (better.promotion) return 'promotion'
    if ((candidate.mate ?? 0) * sign > 0) return 'missedMate'
    if ((actual.mate ?? 0) * sign < 0) return 'kingSafety'
    if (reply?.captured) {
      if (played.captured && victim(reply) === played.to) return 'trades'
      if (!canTakeBack(board, reply)) return 'loosePieces'
    }
    if (checks(better) && !checks(played)) return 'checks'
    if (reply && checks(reply)) return 'kingSafety'
    if (better.captured && (!played.captured || victim(played) !== victim(better))) return 'missedCapture'
    if (reply?.captured || better.captured) return 'trades'
    if (!checks(better)) return 'quietMoves'
  } catch {
    // Stale or incomplete analysis should never create an exercise on the wrong board.
    return
  }
}

// Assign each library puzzle to one skill. A checking promotion, for example,
// should not settle both goals or get recommended twice on the same day.
const verified = new WeakMap<Puzzle, PatternKey | null>()
function tagged(key: PatternKey, puzzle: Puzzle) {
  return patterns[key].themes.some((theme) => puzzle.themes.includes(theme))
}

export function fitsPattern(key: PatternKey, puzzle: Puzzle): boolean {
  if (!tagged(key, puzzle)) return false
  if (!verified.has(puzzle)) verified.set(puzzle, puzzleSkill(puzzle))
  return verified.get(puzzle) === key
}

// A theme can appear late in the line or on the other side's turn. Only open
// the board for entries that need a check beyond the verified library tags.
function puzzleSkill(puzzle: Puzzle): PatternKey | null {
  const { fen, moves } = puzzle
  const has = (key: PatternKey) => tagged(key, puzzle)
  if (has('kingSafety') && new Chess(fen).isCheck()) return 'kingSafety'
  if (has('promotion') && moves.some((m, i) => i % 2 === 0 && m.length === 5)) return 'promotion'
  if (has('missedMate')) return 'missedMate'
  const trade = has('trades') && moves[0].slice(2, 4) === moves[1]?.slice(2, 4)
  if (!trade && !has('missedCapture') && !has('loosePieces') && !has('checks') && !has('quietMoves'))
    return null
  const board = new Chess(fen)
  const first = apply(board, moves[0])
  if (first.captured) {
    if (has('missedCapture')) return 'missedCapture'
    if (trade) return 'trades'
    if (has('loosePieces') && !canTakeBack(board, first)) return 'loosePieces'
  }
  if (has('checks') && checks(first)) return 'checks'
  if (has('quietMoves') && !checks(first) && !first.captured && !first.promotion) return 'quietMoves'
  return null
}
