import { Chess, SQUARES, type Move, type Square } from 'chess.js'
import { pieceNames } from './academy'
import { traceLine } from './trails'

export type Frame = { title: string; text: string; focus: string[]; arrows: string[]; path: string[] }
export function lessonFilm(m: Move, explanation: string): Frame[] {
  const b = new Chess(m.after)
  const name = pieceNames[m.piece]
  const owner = m.color === 'w' ? 'White' : 'Black'
  const castle = m.isKingsideCastle() || m.isQueensideCastle()
  const taken = m.isEnPassant() ? m.to[0] + m.from[1] : m.to
  const start = owner + '’s ' + name + ' starts on ' + m.from + '. '
  const route = traceLine(m.lan)
  const change = m.promotion
    ? 'The pawn turns into a ' + pieceNames[m.promotion] + ' on ' + m.to + '.'
    : m.captured
      ? 'The ' + pieceNames[m.captured] + ' leaves ' + taken + '. The ' + name + ' lands on ' + m.to + '.'
      : castle
        ? 'The king and rook move in a single turn.'
        : name === 'knight'
          ? 'Two steps one way and one to the side. The knight jumps from ' + m.from + ' to ' + m.to + '.'
          : route.length > 2
            ? 'Follow the ' +
              name +
              ' from ' +
              m.from +
              ' through ' +
              route.slice(1, -1).join(', ') +
              ' to ' +
              m.to +
              '.'
            : 'The ' + name + ' moves from ' + m.from + ' to ' + m.to + '.'
  const arrows = [m.from + m.to]
  if (castle)
    arrows.push((m.isKingsideCastle() ? 'h' : 'a') + m.to[1] + (m.isKingsideCastle() ? 'f' : 'd') + m.to[1])
  const frames: Frame[] = [
    {
      title: 'Before the move',
      text:
        start +
        (m.captured
          ? 'Look for the ' + pieceNames[m.captured] + ' on ' + taken + '.'
          : 'Find ' + m.to + ' on the board.'),
      focus: [m.from, m.captured ? taken : m.to],
      arrows: [],
      path: [m.from],
    },
    { title: m.captured ? 'The capture' : 'The move', text: change, focus: [m.to], arrows, path: route },
  ]
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const covered = SQUARES.filter((s) => b.attackers(s, m.color).includes(m.to))
  const closest = (s: Square) =>
    Math.max(Math.abs(+s[1] - +m.to[1]), Math.abs(s.charCodeAt(0) - m.to.charCodeAt(0)))
  covered.sort((x, y) => closest(x) - closest(y))
  const key = covered.filter((s) => b.get(s)?.color === b.turn())
  let effect: Frame = {
    title: 'What changed?',
    text: explanation,
    focus: [m.to, ...key],
    arrows: key.slice(0, 2).map((s) => m.to + s),
    path: covered,
  }
  if (b.isCheck()) {
    const attackers = b.attackers(king, m.color)
    const shots = attackers.map((s) => s + king)
    effect = {
      title: b.isCheckmate() ? 'Checkmate' : attackers.length > 1 ? 'Double check' : 'Check',
      text:
        'The king on ' +
        king +
        ' is attacked from ' +
        attackers.join(' and ') +
        '. ' +
        (b.isCheckmate() ? 'There is no legal escape.' : 'The next move must make the king safe.'),
      arrows: shots,
      focus: [king],
      path: shots.flatMap(traceLine),
    }
  } else if (b.isStalemate()) {
    effect = {
      title: 'Stalemate',
      text: 'The king on ' + king + ' is safe, but its side has no legal move. That makes this a draw.',
      arrows: [],
      focus: [king],
      path: [king],
    }
  } else if (m.after.startsWith('6k1/3R4/8/8/8/8/8/6K1 b')) {
    effect = {
      title: 'A wall across row 7',
      text: 'The rook guards the whole row. Black’s king can stay on row 8, but it cannot step down to g7.',
      focus: ['g8', 'g7'],
      arrows: ['d7g7'],
      path: 'defghcba'.split('').map((c) => c + '7'),
    }
  } else if (m.after.startsWith('6k1/5p2/8/8/8/5R2/8/7K b')) {
    effect = {
      title: 'Look up the column',
      text: 'The knight is gone. From f3 the rook now attacks the black pawn on f7.',
      focus: ['f3', 'f7'],
      arrows: ['f3f7'],
      path: traceLine('f3f7'),
    }
  } else if (m.after.startsWith('4k3/8/7B/8/8/8/4P3/4K3 b')) {
    effect = {
      title: 'One colour all the way',
      text: 'Notice the colour of every square on that diagonal. The bishop will always stay on that colour.',
      focus: ['h6'],
      arrows: [],
      path: covered,
    }
  } else if (covered.length && !b.isInsufficientMaterial()) {
    const n = pieceNames[m.promotion || m.piece]
    effect.text = key.length
      ? 'From ' +
        m.to +
        ' the ' +
        n +
        ' now attacks the ' +
        pieceNames[b.get(key[0])!.type] +
        ' on ' +
        key[0] +
        '.'
      : 'These are the squares the ' +
        n +
        ' on ' +
        m.to +
        ' now guards. It can protect a friendly piece on any of them.'
  }
  return [...frames, effect]
}
