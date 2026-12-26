import type { Chess, Move, Square } from 'chess.js'
import { aid, pieceNames } from './academy'
import { coachFact, moveClues, passedPawn } from './coachFacts'
import { references } from './lessonCues'
import { traceLine } from './trails'

type Mood = 'ready' | 'right' | 'again'
export interface PracticeCue {
  text: string
  arrows: string[]
  highlights: string[]
  trail?: { squares: string[]; mood: Mood; id: string }
  lessonMove?: string
  retrySquare?: string
}

const distinct = (s: string[]) => [...new Set(s)]
const side = (c: string) => (c === 'w' ? 'White' : 'Black')

// Never infer arrows from words or a puzzle theme. Every path here comes
// from a played move, a live attack or an explicitly requested hint.
export function practiceCue(
  text: string,
  lines: string[],
  marks: string[],
  mood: Mood = 'ready',
): PracticeCue {
  const arrows = distinct(lines.map((u) => u.slice(0, 4)))
  const highlights = distinct(marks)
  const squares = distinct(arrows.flatMap(traceLine))
  return {
    text,
    arrows,
    highlights,
    trail: squares.length ? { squares, mood, id: mood + arrows.join('-') } : undefined,
  }
}

function travel(m: Move, paths: string[]) {
  const who = side(m.color)
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const rook = paths[1]
    return (
      who +
      ' castled. King ' +
      m.from +
      ' → ' +
      m.to +
      ', rook ' +
      rook.slice(0, 2) +
      ' → ' +
      rook.slice(2) +
      '.'
    )
  }
  const moved = who + '’s ' + pieceNames[m.piece] + ' moved from ' + m.from + ' to ' + m.to
  const capture = m.isEnPassant()
    ? ', taking the pawn on ' + passedPawn(m) + ' en passant'
    : m.captured
      ? ', taking the ' + pieceNames[m.captured]
      : ''
  return moved + capture + (m.promotion ? ' and became a ' + pieceNames[m.promotion] : '') + '.'
}

function checks(b: Chess) {
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const sources = b.attackers(king, b.turn() === 'w' ? 'b' : 'w')
  const lines = sources.map((s) => s + king)
  const names = sources.map((s) => 'the ' + pieceNames[b.get(s)!.type] + ' on ' + s).join(' and ')
  return { king, sources, lines, names }
}

// Use the history at the visible cursor. The hidden example and future
// continuation are deliberately not inputs to this function.
export function positionCue(
  b: Chess,
  solved = false,
  start = 'Look for a check, a capture or a threat.',
): PracticeCue {
  const m = b.history({ verbose: true }).at(-1)
  const arrows = m ? moveClues(m).arrows : []
  const marks = arrows.flatMap((u) => [u.slice(0, 2), u.slice(2, 4)])
  if (m?.isEnPassant()) marks.push(passedPawn(m))
  const move = m ? travel(m, arrows) : ''
  const mood = solved ? 'right' : 'ready'
  if (b.isCheck()) {
    const { king, sources, lines, names } = checks(b)
    const subject = names[0].toUpperCase() + names.slice(1)
    const fact = subject + (sources.length > 1 ? ' give double check' : ' gives check') + ' on ' + king + '.'
    const ending = b.isCheckmate() ? ' Checkmate. No legal reply.' : !m ? ' How can you escape?' : ''
    return practiceCue(
      [move, fact].filter(Boolean).join(' ') + ending,
      [...arrows, ...lines],
      [...marks, ...sources, king],
      mood,
    )
  }
  if (!m) return practiceCue(start, [], [])
  if (b.isStalemate() || b.isInsufficientMaterial()) {
    const king = b.findPiece({ type: 'k', color: b.turn() })[0]
    return practiceCue(
      move +
        (b.isStalemate()
          ? ' Stalemate. The king on ' + king + ' is safe but there is no legal move.'
          : ' Neither side has enough material to mate.'),
      arrows,
      [...marks, king],
      mood,
    )
  }
  if (solved && !m.isEnPassant() && !m.isQueensideCastle() && !m.isKingsideCastle()) {
    const effect = coachFact(b, 'changed')
    return practiceCue(
      effect.text,
      [...arrows, ...(effect.arrows || [])],
      [...marks, ...(effect.highlights || []), ...references(effect.text)],
      mood,
    )
  }
  return practiceCue(move, arrows, marks, mood)
}

export function hintCue(b: Chess, move: string, level: number, first?: string): PracticeCue {
  if (!level) return positionCue(b)
  if (level === 1) {
    if (b.isCheck()) {
      const { king, sources, lines } = checks(b)
      return practiceCue(
        sources.length > 1
          ? 'Two pieces check your king on ' + king + '. Look for a safe king move.'
          : 'Your king on ' + king + ' is in check. Follow the attack and find a way out.',
        lines,
        [king, ...sources],
      )
    }
    const text = first || 'Check your king’s safety. Then look for a check, a capture or a threat.'
    return practiceCue(text, [], references(text))
  }
  const h = aid(b.fen(), move, level, '')
  const from = move.slice(0, 2),
    to = move.slice(2, 4)
  if (level === 2) return practiceCue(h.words, [], [from])
  return { ...practiceCue(h.words, [move], [from, to]), lessonMove: move }
}

// An attempt has not been played. Its destination can be marked as a retry,
// but there is no piece there to launch a counterattack from a future board.
export function retryCue(b: Chess, attempted?: string, reason = 'Try another move.'): PracticeCue {
  const from = attempted?.slice(0, 2) as Square | undefined
  const to = attempted?.slice(2, 4)
  const origin = from && b.get(from) ? [from] : []
  return {
    ...practiceCue(
      reason,
      [],
      [...origin, ...references(reason)].filter((s) => s !== to),
      'again',
    ),
    retrySquare: to,
  }
}
