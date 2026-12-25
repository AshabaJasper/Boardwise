import { Chess, SQUARES, type Move, type Square } from 'chess.js'
import { pieceNames } from './academy'
import { traceLine } from './trails'

export type Frame = { title: string; text: string; focus: string[]; arrows: string[]; path: string[] }

// Each scene describes the position Stage will actually show. The move scene
// can animate both pieces of a castle, while the effect scene only draws live
// attacks. The missing pawn in en passant is marked with a square, not an arrow.
function specialFrames(
  m: Move,
  board: Chess,
  before: Frame,
  travel: Frame,
  covered: Square[],
): Frame | undefined {
  if (m.isEnPassant()) {
    const start = m.to[0] + (m.color === 'w' ? '7' : '2')
    const taken = m.to[0] + m.from[1]
    before.title = 'A pawn just passed yours'
    before.text = 'The pawn moved from ' + start + ' to ' + taken + '. It crossed ' + m.to + ' in one turn.'
    before.path = [start, m.to, taken]
    travel.title = 'Take it in passing'
    travel.text =
      'The pawn on ' + taken + ' crossed ' + m.to + '. Move diagonally from ' + m.from + ' to ' + m.to + '.'
    travel.focus = [m.to, taken]
    return {
      title: 'One turn to take it',
      text:
        'Your pawn is on ' +
        m.to +
        '. The pawn on ' +
        taken +
        ' is gone. Play anything else first and you lose this capture.',
      focus: [m.to, taken],
      path: [taken, m.to],
      arrows: [],
    }
  }

  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const short = m.isKingsideCastle()
    const row = m.from[1]
    const rook = (short ? 'h' : 'a') + row
    const through = (short ? 'f' : 'd') + row
    const safe = travel.path.join(', ')
    before.title = short ? 'Castle kingside' : 'Castle queenside'
    before.focus = [m.from, rook]
    before.path = travel.path
    before.text =
      'The king and rook haven’t moved. The way is clear, and the king is safe on all three squares (' +
      safe +
      ').'
    travel.title = 'Two pieces, one turn'
    travel.text =
      'The king crosses ' +
      through +
      ' to reach ' +
      m.to +
      '. The rook moves from ' +
      rook +
      ' to ' +
      through +
      '.'
    travel.focus = [m.to, through, rook]
    travel.arrows.push(rook + through)
    const start = new Chess(m.before)
    const enemy = m.color === 'w' ? 'b' : 'w'
    const other = ('f' + row) as Square
    const outside = ('b' + row) as Square
    const danger = (square: Square) => {
      const arrows = board.attackers(square, enemy).map((s) => s + square)
      return { arrows, path: arrows.flatMap(traceLine) }
    }
    if (!short && start.isAttacked(outside, enemy))
      return {
        title: 'Only the rook crosses here',
        text:
          'The attack on ' +
          outside +
          ' is harmless for castling. The king stops on ' +
          m.to +
          ' before it reaches ' +
          outside +
          '.',
        focus: [outside, m.to],
        ...danger(outside),
      }
    if (!short && start.getCastlingRights(m.color).k && start.isAttacked(other, enemy))
      return {
        title: 'The safe route',
        text:
          'An attack on ' +
          other +
          ' ruled out the short route. The king crossed ' +
          through +
          ' safely instead.',
        focus: [other, through],
        ...danger(other),
      }
    return {
      title: short ? 'Read O-O' : 'Read O-O-O',
      text: 'The rook now stands beside the king. Both pieces moved in one turn, so the other side moves next.',
      focus: [m.to, through],
      path: [m.to, through],
      arrows: [],
    }
  }

  if (m.promotion) {
    const name = pieceNames[m.promotion]
    before.title = 'One step from promotion'
    before.text = 'When the pawn reaches row ' + m.to[1] + ', choose a queen, rook, bishop or knight.'
    travel.title = 'The pawn becomes a ' + name
    travel.text =
      'The pawn ' +
      (m.captured ? 'takes the ' + pieceNames[m.captured] + ' and ' : '') +
      'becomes a ' +
      name +
      ' on ' +
      m.to +
      ' in the same move.'
    return {
      title: 'A ' + name + ' straight away',
      text:
        'The ' +
        name +
        ' on ' +
        m.to +
        ' already guards these squares. Promotion ends the turn, so the other side moves next.',
      focus: [m.to],
      path: covered,
      arrows: [],
    }
  }

  // The alternative exercise begins with a legal en passant target, then
  // deliberately plays a different move. Validate that it really was legal.
  if (m.before.split(' ')[3] !== '-') {
    const option = new Chess(m.before).moves({ verbose: true }).find((x) => x.isEnPassant())
    if (option) {
      before.title = 'A choice to make'
      before.focus = [option.from, option.to]
      before.path = [option.from, option.to]
      before.text =
        'The pawn on ' +
        option.from +
        ' can capture on ' +
        option.to +
        ' right now. What happens if you wait?'
      return {
        title: 'The chance has passed',
        text:
          'You chose ' +
          m.san +
          '. The next time you move, ' +
          option.to +
          ' will no longer be available for that passing capture.',
        focus: [m.to, option.to],
        path: travel.path,
        arrows: [],
      }
    }
  }
}

export function lessonFilm(m: Move, b = new Chess(m.after)): Frame[] {
  const name = pieceNames[m.piece]
  const owner = m.color === 'w' ? 'White' : 'Black'
  const taken = m.isEnPassant() ? m.to[0] + m.from[1] : m.to
  const start = owner + '’s ' + name + ' starts on ' + m.from + '. '
  const route = traceLine(m.lan)
  const change = m.captured
    ? 'The ' + pieceNames[m.captured] + ' leaves ' + taken + '. The ' + name + ' lands on ' + m.to + '.'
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
  const special = specialFrames(m, b, frames[0], frames[1], covered)
  const key = covered.filter((s) => b.get(s)?.color === b.turn())
  // The same checking move can appear several times in a repetition lesson.
  // Only the full line can distinguish a fresh check from a draw claim.
  const draw = b.isThreefoldRepetition()
    ? 'This is the third visit to this position. A draw can be claimed.'
    : b.isDrawByFiftyMoves()
      ? 'Fifty moves each without a capture or pawn move. A draw can be claimed.'
      : b.isInsufficientMaterial()
        ? 'The remaining pieces cannot give checkmate. The game is drawn.'
        : ''
  let effect: Frame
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
        (b.isCheckmate() ? 'There is no legal escape.' : draw || 'The next move must make the king safe.'),
      arrows: shots,
      focus: [king],
      path: shots.flatMap(traceLine),
    }
    const queen = key.find((s) => b.get(s)?.type === 'q')
    if (
      m.promotion === 'n' &&
      queen &&
      attackers.length === 1 &&
      attackers.includes(m.to) &&
      !b.isGameOver()
    ) {
      effect.title = 'A knight fork'
      effect.text =
        'From ' +
        m.to +
        ' the knight checks the king on ' +
        king +
        ' and attacks the queen on ' +
        queen +
        '. The king needs help first.'
      effect.focus.push(queen)
      effect.arrows.push(m.to + queen)
      effect.path.push(queen)
    }
  } else if (b.isStalemate()) {
    effect = {
      title: 'Stalemate',
      text: 'The king on ' + king + ' is safe, but its side has no legal move. That makes this a draw.',
      arrows: [],
      focus: [king],
      path: [king],
    }
  } else if (draw) {
    effect = {
      title: 'Draw',
      text: draw,
      focus: b.isInsufficientMaterial() ? SQUARES.filter((s) => b.get(s)) : [m.to],
      arrows: [],
      path: [],
    }
  } else if (special) {
    effect = special
  } else if (m.lan === 'd4d7' && m.after.startsWith('6k1/3R4/8/8/8/8/8/6K1 b')) {
    effect = {
      title: 'A wall across row 7',
      text: 'The rook guards the whole row. Black’s king can stay on row 8, but it cannot step onto g7.',
      focus: ['g8', 'g7'],
      arrows: ['d7g7'],
      path: 'defghcba'.split('').map((c) => c + '7'),
    }
  } else if (m.lan === 'b3f3' && m.captured === 'n' && m.after.startsWith('6k1/5p2/8/8/8/5R2/8/7K b')) {
    effect = {
      title: 'Look up the column',
      text: 'The knight is gone. From f3 the rook now attacks the black pawn on f7.',
      focus: ['f3', 'f7'],
      arrows: ['f3f7'],
      path: traceLine('f3f7'),
    }
  } else if (m.lan === 'c1h6' && m.after.startsWith('4k3/8/7B/8/8/8/4P3/4K3 b')) {
    effect = {
      title: 'One colour all the way',
      text: 'Notice the colour of every square on that diagonal. The bishop will always stay on that colour.',
      focus: ['h6'],
      arrows: [],
      path: route,
    }
  } else if (key.length) {
    const targets = key.slice(0, 2)
    const arrows = targets.map((s) => m.to + s)
    const pieces = targets.map((s) => 'the ' + pieceNames[b.get(s)!.type] + ' on ' + s)
    effect = {
      title: 'What changed?',
      text: 'From ' + m.to + ' the ' + name + ' now attacks ' + pieces.join(' and ') + '.',
      focus: [m.to, ...targets],
      arrows,
      path: arrows.flatMap(traceLine),
    }
  } else {
    effect = {
      title: 'What changed?',
      text: 'These are the squares the ' + name + ' on ' + m.to + ' now guards.',
      focus: [m.to],
      path: covered,
      arrows: [],
    }
  }
  return [...frames, effect]
}
