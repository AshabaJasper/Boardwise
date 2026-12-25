import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { coachFact, moveClues, type Clues } from './coachFacts'

export type Challenge = {
  prompt: string
  hint: string
  from?: string
  options: { square: string; correct: boolean; why: string }[]
  success: string
  highlights?: string[]
}

const side = { w: 'White', b: 'Black' }
const piece = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const hints: Record<PieceSymbol, string> = {
  k: 'Look one square away. Rule out squares the other side attacks.',
  q: 'Try a clear row, column or diagonal. A queen cannot turn a corner.',
  r: 'Look for the same letter or the same number. Check the path is clear.',
  b: 'Follow a diagonal of the same colour. Check for blockers.',
  n: 'Count two squares in one direction, then one to the side.',
  p: 'A pawn walks straight ahead. It captures diagonally.',
}

function distances(a: Square, b: Square) {
  const dx = Math.abs(a.charCodeAt(0) - b.charCodeAt(0))
  const dy = Math.abs(+a[1] - +b[1])
  return { dx, dy, steps: Math.max(dx, dy) }
}

// Keep the options stable when the learner flips the board, asks for help or retries.
function choices(correct: Square, wrong: Square[], why: (s: Square) => string) {
  return [correct, ...wrong].sort().map((square) => ({
    square,
    correct: square === correct,
    why: why(square),
  }))
}

function reading(b: Chess): Challenge {
  const own = b.turn()
  const king = b.findPiece({ type: 'k', color: own })
  // The board editor may contain no pieces yet.
  if (king.length !== 1) {
    return {
      prompt: 'Which square is in column c and row 5?',
      hint: 'Read the letter first and the number second.',
      success: 'c5 is where column c and row 5 meet.',
      options: choices('c5', ['c4', 'd5'], (s) => 'Column ' + s[0] + ', row ' + s[1] + '.'),
    }
  }
  const target = king[0]
  const nearby = SQUARES.filter((s) => distances(target, s).steps === 1)
  const wrong = [nearby.find((s) => s[0] === target[0])!, nearby.find((s) => s[1] === target[1])!]
  const success =
    side[own] + '’s king stands on ' + target + '. Column ' + target[0] + ', row ' + target[1] + '.'
  return {
    prompt: 'Which square holds ' + side[own] + '’s king?',
    hint: 'Find the king by the cross on top. Read the letter first, then the number.',
    success,
    options: choices(target, wrong, (s) => {
      if (s === target) return success
      const occupant = b.get(s)
      return occupant
        ? s + ' holds ' + side[occupant.color] + '’s ' + piece[occupant.type] + '. Look for the king.'
        : s + ' is empty. Trace the row and column from the king again.'
    }),
  }
}

// A nearby illegal destination is more instructive than an arbitrary square.
// Look for attacked king steps and common mistakes in the piece's movement.
function plausibility(type: PieceSymbol, color: Color, from: Square, to: Square) {
  const { dx, dy, steps } = distances(from, to)
  const straight = dx === 0 || dy === 0
  switch (type) {
    case 'k':
      return steps === 1 ? 4 : dx === 2 && dy === 0 ? 0 : 1
    case 'p':
      return dx <= 1 && (+to[1] - +from[1]) * (color === 'w' ? 1 : -1) === 1 ? 4 : steps === 1 ? 2 : 1
    case 'n':
      return steps === 2 && straight ? 4 : steps === 1 ? 3 : 1
    case 'r':
      return straight || dx === dy ? 4 : 1
    case 'b':
      return straight || dx === dy ? 4 : 1
    case 'q':
      return dx * dy === 2 ? 4 : straight || dx === dy ? 3 : 1
  }
}

function distractors(b: Chess, legal: Move[], answer: Move): Square[] {
  const { from, to, color, piece: type } = answer
  const possible = new Set(legal.filter((m) => m.from === from).map((m) => m.to))
  const length = distances(from, to).steps
  const ranked = SQUARES.filter((s) => s !== from && !possible.has(s) && b.get(s)?.type !== 'k')
    .map((s) => {
      const { steps } = distances(from, s)
      const fit = plausibility(type, color, from, s)
      const friend = b.get(s)?.color === color
      return { s, score: 10 * fit - Math.abs(length - steps) - (friend ? 6 : 0) }
    })
    .sort((a, b) => b.score - a.score)
  return ranked.slice(0, 2).map(({ s }) => s)
}

function reason(b: Chess, answer: Move, s: Square) {
  const { from, piece: type } = answer
  if (type === 'r') {
    const { dx, dy } = distances(from, s)
    if (dx === dy) return s + ' is diagonal from ' + from + '. A rook stays in one row or column.'
  }
  const fact = coachFact(b, 'illegal', from + s).text
  return fact.includes(s) ? fact : s + ' does not work. ' + fact
}

// The inline owl and full coach must teach the same move on the same board.
export function challengeClues(
  b: Chess,
  question: Challenge,
  answer?: { square: string; correct: boolean },
): Clues {
  if (!answer) return { highlights: question.highlights }
  if (!question.from) return { highlights: [answer.square] }
  if (!answer.correct) return coachFact(b, 'illegal', question.from + answer.square)
  const move = b.moves({ square: question.from as Square, verbose: true }).find((m) => m.to === answer.square)
  return move ? moveClues(move) : { highlights: [answer.square] }
}

function movement(b: Chess, answer: Move, wrong: Square[]): Challenge {
  const { from, to, color, piece: type } = answer
  const same = from[0] === to[0] ? 'column ' + from[0] : 'row ' + from[1]
  const explanations: Record<PieceSymbol, string> = {
    k: 'It is one step away and no opponent attacks it.',
    q: 'The queen has a clear, direct path.',
    r: 'The rook stays in ' + same + ' and the path is clear.',
    b: 'The bishop follows a clear diagonal.',
    n: 'The knight makes an L-shaped jump.',
    p:
      Math.abs(+to[1] - +from[1]) === 2
        ? 'Both squares ahead are clear, so the pawn can take two steps from its starting row.'
        : 'The square straight ahead is empty.',
  }
  const success = to + ' works. ' + explanations[type] + (b.isCheck() ? ' That would end the check.' : '')
  return {
    prompt:
      'Which of these squares can ' +
      side[color] +
      '’s ' +
      piece[type] +
      ' on ' +
      from +
      (type === 'k' ? ' safely move to?' : ' legally move to?'),
    hint: hints[type],
    from,
    highlights: [from],
    options: choices(to, wrong, (s) => (s === to ? success : reason(b, answer, s))),
    success,
  }
}

/** A rules question, never an engine recommendation. Pass true to avoid suggesting any move. */
export function challenge(b: Chess, spoilerFree = false): Challenge {
  if (
    spoilerFree ||
    !b.findPiece({ type: 'k', color: 'w' }).length ||
    !b.findPiece({ type: 'k', color: 'b' }).length ||
    b.isGameOver()
  )
    return reading(b)

  const legal = b.moves({ verbose: true })
  if (legal.length < 2) return reading(b)
  const diagram = b.fen().split(' ')[0]
  // The two opening positions test transfer and the effect of the rook on the seventh row.
  if (diagram === '6k1/8/8/8/3R4/8/8/6K1' && b.turn() === 'w') {
    const rook = legal.find((m) => m.lan === 'd4g4')
    if (rook) return movement(b, rook, ['b6', 'f2'])
  }
  if (diagram === '6k1/3R4/8/8/8/8/8/6K1' && b.turn() === 'b') {
    const escape = legal.find((m) => m.lan === 'g8h8')
    if (escape)
      return {
        ...movement(b, escape, ['f7', 'g7']),
        prompt: 'Where can Black’s king safely go?',
        hint: 'Trace the rook’s row from d7. Which squares does it cover?',
        success: 'h8 is safe. The rook on d7 attacks row 7, while h8 is on row 8.',
      }
  }
  // Quiet moves avoid revealing an immediate tactic. In check, prefer a king step.
  const quiet = legal.filter(
    (m) =>
      !m.captured && !m.promotion && !m.isKingsideCastle() && !m.isQueensideCastle() && !/[+#]/.test(m.san),
  )
  const answer = b.isCheck()
    ? quiet.find((m) => m.piece === 'k')
    : quiet.find((m) => m.piece !== 'p') || quiet[0]
  if (!answer) return reading(b)
  return movement(b, answer, distractors(b, legal, answer))
}
