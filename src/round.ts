import { Chess, type Square } from 'chess.js'
import { type Step, accepted, pieceNames } from './academy'

// Offer legal destinations for one piece. Keep promotion choices and forced moves
// on the full board. The same position keeps its numbers across restarts.
export function moveChoices(fen: string, step?: Step) {
  if (!step || step.auto || step.move.length !== 4) return []
  const board = new Chess(fen)
  const from = step.move.slice(0, 2) as Square
  const moves = board.moves({ square: from, verbose: true }).filter((x) => !x.promotion)
  const goal = moves.find((x) => x.lan === step.move)
  if (!goal) return []
  const seed = Array.from(fen + step.move).reduce((a, s) => (a * 31 + s.charCodeAt(0)) >>> 0, 0)
  const dist = (sq: string) =>
    Math.abs(goal.to.charCodeAt(0) - sq.charCodeAt(0)) + Math.abs(+goal.to[1] - Number(sq[1]))
  const alt = moves
    .filter((m) => m !== goal && !accepted(fen, m.lan, step.move, step.any))
    .sort((a, b) => dist(a.to) - dist(b.to))
    .slice(0, 2)
  if (!alt.length) return []
  alt.splice(seed % (alt.length + 1), 0, goal)
  return alt
}

export function quickReason(fen: string, attempt: string, step: Step) {
  const m = new Chess(fen).move(attempt)
  const goal = new Chess(fen).move(step.move)
  const after = new Chess(m.after)
  const name = pieceNames[m.piece]
  if (goal.piece === 'r' && goal.lan === 'd4d7' && m.from[0] === m.to[0])
    return (
      'You went ' + Math.abs(Number(m.from[1]) - Number(m.to[1])) + ' squares. Count three up from row 4.'
    )
  if (after.isCheckmate()) return 'You found mate! Try the lesson’s other idea too.'
  if (after.isStalemate()) return 'That leaves no move and no check. Stalemate is a draw.'
  if (goal.isKingsideCastle() || goal.isQueensideCastle())
    return 'That’s a king step. For castling, move the king two squares.'
  if (goal.isEnPassant())
    return 'Take the passing pawn now. Move diagonally to the empty square it crossed.'
  if (goal.captured && !m.captured) return 'That square is empty. Land on the piece to take it.'
  if (goal.san.endsWith('#'))
    return after.inCheck() ? 'That’s check, but there’s still a reply.' : 'The king isn’t in check yet.'
  if (goal.san.endsWith('+') && !after.inCheck()) return 'That’s legal, but the king isn’t in check.'
  if (goal.captured && m.captured !== goal.captured)
    return 'You took a ' + pieceNames[m.captured!] + '. Look for the ' + pieceNames[goal.captured] + '.'
  if (goal.from[0] === goal.to[0] && m.from[0] !== m.to[0])
    return 'Stay in the same column. Keep the letter ' + m.from[0] + '.'
  if (goal.from[1] === goal.to[1] && m.from[1] !== m.to[1]) return 'Stay on row ' + m.from[1] + '.'
  return 'The ' + name + ' can go to ' + m.to + '. Try a different square for this goal.'
}
