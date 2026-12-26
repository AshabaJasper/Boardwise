import { Chess, SQUARES, type Square, type Color, type Move, type PieceSymbol } from 'chess.js'
import { illegal } from '../tutor.js'
import { traceLine } from './trails'

export type Tip = { title: string; text: string; arrows?: string[]; highlights?: string[] }
export type Clues = Pick<Tip, 'arrows' | 'highlights'>

// An arrow is a pair of squares, never a promotion suffix. Castling moves two pieces.
export function moveClues(m: Move) {
  const arrows = [m.from + m.to]
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const [from, to] = m.isKingsideCastle() ? ['h', 'f'] : ['a', 'd']
    arrows.push(from + m.from[1] + to + m.to[1])
  }
  return { arrows, highlights: arrows.map((a) => a.slice(2)) }
}

// The learner still sees the *before* board in a preview. Illustrate only
// the actual motion (both pieces for castling). Arrows from new attackers
// belong to the position after the move is played, never the empty squares
// or opposing pieces that currently occupy those origins.
export function previewMove(after: Chess, m: Move) {
  const clues = moveClues(m)
  const action = m.isEnPassant()
    ? ' and take the adjacent pawn en passant'
    : m.captured
      ? ' and take the ' + names[m.captured]
      : ''
  let text =
    side(m.color) + '’s ' + names[m.piece] + ' would move from ' + m.from + ' to ' + m.to + action + '.'
  if (clues.arrows.length === 2)
    text += ' The rook would cross from ' + clues.arrows[1].slice(0, 2) + ' to ' + clues.highlights[1] + '.'
  if (m.promotion) text += ' The pawn would become a ' + names[m.promotion] + '.'
  if (after.isCheckmate()) text += ' That would be checkmate.'
  else if (after.isStalemate()) text += ' That would leave a stalemate.'
  else if (after.isInsufficientMaterial()) text += ' Neither side would have enough material for mate.'
  else if (after.isCheck()) {
    const count = after.attackers(kingOf(after, after.turn()), m.color).length
    text +=
      count > 1
        ? ' That would give double check. Only a king move could answer it.'
        : ' That would give check.'
  }
  return { ...clues, text }
}

// The last try can be a legal alternative. Use the actual move spelling,
// including promotion and disambiguation, instead of calling it illegal.
export function attemptQuestion(board: Chess, attempt?: string) {
  if (!attempt) return undefined
  const legal = board
    .moves({ square: attempt.slice(0, 2) as Square, verbose: true })
    .find((m) => m.lan === attempt)
  return { legal: !!legal, question: legal ? 'What if ' + legal.san + '?' : 'Why is this illegal?' }
}

export function coachTrace({ arrows, highlights }: Clues) {
  return arrows?.length ? [...new Set(arrows.flatMap(traceLine))] : highlights || []
}

// Only call with legal captures. An en passant target in a FEN can be pinned.
export const passedPawn = (m: Move) => m.to[0] + m.from[1]
export function passingCapture(options: Move[]): Tip {
  const { color, to } = options[0]
  const from = options.map((m) => m.from).join(' or ')
  return {
    title: 'En passant',
    text: `${side(opposite(color))}’s pawn crossed ${to} and stopped on ${passedPawn(options[0])}. This turn only, move diagonally from ${from} to the empty square ${to} to capture it.`,
    arrows: options.map((m) => m.lan),
    highlights: [to],
  }
}

type Topic = 'changed' | 'threat' | 'loose' | 'simple' | 'hint' | 'illegal'
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const side = (c: Color) => (c === 'w' ? 'White' : 'Black')
const opposite = (c: Color) => (c === 'w' ? 'b' : 'w')
const kingOf = (b: Chess, c: Color) => b.findPiece({ type: 'k', color: c })[0]
const label = (b: Chess, s: Square) => names[b.get(s)!.type] + ' on ' + s
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const first = '6k1/8/8/8/3R4/8/8/6K1 w'
const cut = '6k1/3R4/8/8/8/8/8/6K1 b'
const initial = new Chess().fen().split(' ').slice(0, 2).join(' ')

function ending(b: Chess, history: Move[]): Tip | undefined {
  const us = b.turn(),
    king = kingOf(b, us)
  if (b.isCheckmate())
    return {
      title: 'Checkmate · ' + side(opposite(us)) + ' wins',
      text: side(us) + '’s king on ' + king + ' is under attack. No legal move can save it.',
      arrows: b.attackers(king, opposite(us)).map((s) => s + king),
      highlights: [king],
    }
  if (b.isStalemate())
    return {
      title: 'Stalemate · draw',
      text: side(us) + ' has no legal move. The king on ' + king + ' is safe, so the game is drawn.',
      highlights: [king],
    }
  if (b.isInsufficientMaterial())
    return { title: 'Draw', text: 'Neither side has enough pieces left to give checkmate.' }
  if (+b.fen().split(' ')[4] >= 150)
    return { title: 'Draw', text: 'Both sides have played 75 moves without a pawn move or capture.' }
  if (history.length >= 8 && b.isThreefoldRepetition()) {
    const current = key(b.fen())
    const occurrences = 1 + history.filter((m) => key(m.before) === current).length
    if (occurrences >= 5)
      return {
        title: 'Draw',
        text: 'The same position with the same turn and choices has occurred five times.',
      }
  }
}

function check(b: Chess, topic: Topic): Tip {
  const king = kingOf(b, b.turn()),
    sources = b.attackers(king, opposite(b.turn()))
  const double = sources.length > 1
  const attack = double
    ? 'Two pieces attack the king on ' + king + '.'
    : 'The ' + label(b, sources[0]) + ' attacks the king on ' + king + '.'
  return {
    title: double ? 'Two checks at once' : side(b.turn()) + ' is in check',
    text:
      attack +
      ' ' +
      (double
        ? 'Only a king move can stop both checks.'
        : topic === 'hint'
          ? 'Trace the attack first. What must change to make the king safe?'
          : sources.some((s) => ['n', 'p'].includes(b.get(s)!.type))
            ? 'You cannot block that attack. Look for a king move or a way to take the attacker.'
            : 'Look for a safe king move, a way to take the attacker or a block.'),
    highlights: [king],
    arrows: sources.map((s) => s + king),
  }
}

const basics: Record<PieceSymbol, string> = {
  r: 'A rook slides straight along a row or column. It cannot jump or turn a corner.',
  b: 'A bishop travels diagonally, crossing corners of squares of one colour.',
  n: 'The knight is the horse. Its jump is shaped like an L, two squares one way and one sideways.',
  q: 'The queen can travel straight or diagonally. She needs a clear path.',
  p: 'A pawn walks straight ahead into an empty square. It takes a piece one step diagonally forward.',
  k: 'The king can step one square in any direction. The new square must be safe.',
}
function describe(m: Move): string {
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const r = m.isKingsideCastle()
    return (
      side(m.color) +
      ' castled. The king went to ' +
      m.to +
      ' and the rook went to ' +
      (r ? 'f' : 'd') +
      m.to[1] +
      '.'
    )
  }
  const capturedOn = m.isEnPassant() ? passedPawn(m) : m.to
  return (
    side(m.color) +
    ' moved the ' +
    names[m.piece] +
    ' from ' +
    m.from +
    ' to ' +
    m.to +
    (m.captured ? ', taking the ' + names[m.captured] + ' on ' + capturedOn : '') +
    '.' +
    (m.promotion ? ' The pawn became a ' + names[m.promotion] + '.' : '')
  )
}

function changed(b: Chess, m: Move, simple: boolean): Tip {
  const text = describe(m)
  const result = { title: 'Last move', text, ...moveClues(m) }
  if (m.isEnPassant()) result.highlights.push(passedPawn(m))
  if (b.isCheck()) {
    const king = kingOf(b, b.turn()),
      attacks = b.attackers(king, m.color)
    result.text +=
      ' ' +
      (attacks.length > 1
        ? 'Two pieces now attack the king on ' + king + '.'
        : 'The ' + label(b, attacks[0]) + ' now checks the king on ' + king + '.')
    result.arrows.push(...attacks.map((s) => s + king))
    result.highlights.push(king)
    return result
  }
  if (simple) {
    result.text += ' ' + side(b.turn()) + ' moves next.'
    return result
  }
  const before = new Chess(m.before)
  const targets = b
    .board()
    .flat()
    .flatMap((p) => (p && p.color === b.turn() ? [p] : []))
    .sort((a, c) => value[c.type] - value[a.type])
  for (const p of targets) {
    const attack = b
      .attackers(p.square, m.color)
      .find((s) => s === m.to || !before.attackers(p.square, m.color).includes(s))
    if (!attack) continue
    result.text += ' The ' + label(b, attack) + ' now attacks the ' + names[p.type] + ' on ' + p.square + '.'
    result.arrows.push(attack + p.square)
    result.highlights.push(p.square)
    return result
  }
  if (m.piece === 'p' && !m.promotion) {
    const attacked = SQUARES.filter((s) => b.attackers(s, m.color).includes(m.to))
    if (attacked.length) result.text += ' That pawn now attacks ' + attacked.join(' and ') + '.'
    result.highlights.push(...attacked)
  } else if (!m.captured && !m.promotion) result.text += ' ' + side(b.turn()) + ' moves next.'
  return result
}

// An attack line is a geometric fact. A pinned attacker may have no legal
// capture, so do not promise a gain or a particular continuation.
function pressure(b: Chess, loose: boolean): Tip {
  const us = b.turn(),
    them = opposite(us),
    king = kingOf(b, us)
  const targets = b
    .board()
    .flat()
    .flatMap((p) => {
      if (!p || p.type === 'k' || (!loose && p.color !== us)) return []
      const attackers = b.attackers(p.square, opposite(p.color))
      if (!attackers.length) return []
      const defenders = b.attackers(p.square, p.color)
      if (loose && defenders.length) return []
      return [{ p, attacker: attackers[0], guard: defenders[0] }]
    })
  targets.sort(
    (a, c) =>
      Number(!!a.guard) - Number(!!c.guard) ||
      Number(c.p.color === us) - Number(a.p.color === us) ||
      value[c.p.type] - value[a.p.type],
  )
  const target = targets[0]
  if (target) {
    const { p, attacker, guard } = target
    return {
      title: guard ? 'Attacked and guarded' : 'An unguarded ' + names[p.type],
      text:
        side(opposite(p.color)) +
        '’s ' +
        label(b, attacker) +
        ' attacks the ' +
        label(b, p.square) +
        '. ' +
        (guard ? 'The ' + label(b, guard) + ' guards it.' : 'No friendly piece guards that square.'),
      arrows: [attacker + p.square, ...(guard ? [guard + p.square] : [])],
      highlights: [p.square],
    }
  }
  if (loose)
    return {
      title: 'No exposed target',
      text: 'I see no piece that is both attacked and unguarded. A guarded piece can still be at risk if its defender moves.',
    }
  const near = SQUARES.find(
    (s) =>
      s !== king &&
      Math.abs(s.charCodeAt(0) - king.charCodeAt(0)) <= 1 &&
      Math.abs(+s[1] - +king[1]) <= 1 &&
      b.isAttacked(s, them),
  )
  if (near) {
    const source = b.attackers(near, them)[0]
    return {
      title: 'Watch the king',
      text:
        'The ' +
        label(b, source) +
        ' attacks ' +
        near +
        ', next to the king on ' +
        king +
        '. The king cannot step there.',
      arrows: [source + near],
      highlights: [king, near],
    }
  }
  return {
    title: 'Check the next threat',
    text:
      side(us) +
      '’s king on ' +
      king +
      ' is safe right now. Which line would open if you moved a piece in front of it?',
    highlights: [king],
  }
}

function attemptFact(b: Chess, attempt?: string): Tip {
  const none = {
    title: 'Which move?',
    text: 'Try the move on the board. Select the piece first, then the square where you want it to go.',
  }
  if (typeof attempt !== 'string' || !attempt || attempt.length > 18) return none
  const raw = attempt.trim()
  if (!raw || raw === '--') return none
  let u = raw.toLowerCase().replace(/[ -]/g, '')
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) {
    try {
      u = new Chess(b.fen()).move(raw, { strict: true }).lan
    } catch {
      return none
    }
  }
  const from = u.slice(0, 2) as Square,
    to = u.slice(2, 4) as Square
  const piece = b.get(from),
    dest = b.get(to),
    us = b.turn(),
    them = opposite(us)
  const available = b.moves({ verbose: true, square: from })
  const passing = available.find((m) => m.isEnPassant() && passedPawn(m) === to)
  if (passing) return passingCapture([passing])
  const moves = available.filter((m) => m.to === to)
  if (moves.length) {
    const legal = moves.find((m) => m.lan === u)
    if (!legal) {
      return {
        title: 'Finish the move',
        text: moves[0].promotion
          ? 'Choose a queen, rook, bishop or knight for your pawn on ' + to + '.'
          : 'This move does not include a promotion.',
        highlights: [from, to],
      }
    }
    const trial = new Chess(b.fen())
    trial.move(legal.lan)
    return { title: 'That move is legal', ...previewMove(trial, legal) }
  }
  const tip: Tip = {
    title: 'Why that move stops',
    text: illegal(b.fen({ forceEnpassantSquare: true }), from, to),
    highlights: [from, to],
  }
  if (!piece || piece.color !== us || from === to) return tip
  const dx = to.charCodeAt(0) - from.charCodeAt(0),
    dy = +to[1] - +from[1]
  if (piece.type === 'r' && dx && dy && dest?.color !== us) {
    tip.text =
      'Your rook on ' +
      from +
      ' moves straight. ' +
      to +
      ' is in a different row and column. Keep the same letter or the same number.'
    return tip
  }
  if (piece.type === 'k' && Math.abs(dx) === 2 && !dy) {
    if (tip.text.includes('out of check')) return check(b, 'illegal')
    if (tip.text.includes('blocks castling')) {
      const rook = (dx > 0 ? 'h' : 'a') + from[1]
      const block = traceLine(from + rook)
        .slice(1, -1)
        .find((s) => b.get(s as Square))
      if (block) tip.highlights = [from, block]
      return tip
    }
    const transit = (dx > 0 ? 'f' : 'd') + from[1]
    const danger = [transit as Square, to].find((s) => b.isAttacked(s, them))
    if (danger && tip.text.includes('attacks')) {
      tip.arrows = [b.attackers(danger, them)[0] + danger]
      tip.highlights = [from, danger]
    }
    return tip
  }
  if (dest?.color === us) return tip
  if (['r', 'b', 'q', 'p'].includes(piece.type) && (!dx || !dy || Math.abs(dx) === Math.abs(dy))) {
    for (let i = 1; i < Math.max(Math.abs(dx), Math.abs(dy)); i++) {
      const sq = (String.fromCharCode(from.charCodeAt(0) + i * Math.sign(dx)) +
        (+from[1] + i * Math.sign(dy))) as Square
      if (b.get(sq) && tip.text.includes('blocks')) {
        tip.highlights = [from, sq]
        tip.arrows = [from + sq]
        return tip
      }
    }
  }
  if (/exposes|still be in check|cannot move into check/.test(tip.text)) {
    const trial = new Chess(b.fen({ forceEnpassantSquare: true }))
    trial.remove(from)
    if (piece.type === 'p' && dx && !dest) trial.remove((to[0] + from[1]) as Square)
    trial.remove(to)
    trial.put(piece, to)
    const king = piece.type === 'k' ? to : kingOf(trial, us)
    const attacks = trial.attackers(king, them)
    tip.title = 'Keep your king safe'
    tip.arrows = attacks.map((s) => s + king)
    tip.highlights = [from, king]
  }
  return tip
}

export function coachFact(b: Chess, topic: Topic, attempt?: string): Tip {
  const history = b.history({ verbose: true })
  const recent = history.at(-1)
  const last = recent && recent.san !== '--' && b.get(recent.to) ? recent : undefined
  const terminal = ending(b, history)
  if (terminal && topic === 'changed' && last) {
    const move = moveClues(last)
    if (last.isEnPassant()) move.highlights.push(passedPawn(last))
    return {
      ...terminal,
      text: describe(last) + ' ' + terminal.text,
      arrows: [...move.arrows, ...(terminal.arrows || [])],
      highlights: [...move.highlights, ...(terminal.highlights || [])],
    }
  }
  if (terminal) return terminal
  if (topic === 'illegal') return attemptFact(b, attempt)
  const position = b.fen().split(' ').slice(0, 2).join(' ')
  const own = side(b.turn()),
    king = kingOf(b, b.turn())
  if (topic === 'changed' && last && !(position === cut && last.lan === 'd4d7'))
    return changed(b, last, false)
  if (position === first)
    return {
      title: 'Meet the rook',
      text: 'The white piece shaped like a castle on d4 is your rook. It slides straight up, down or sideways. Keep the same letter or the same number.',
      highlights: ['d4'],
    }
  if (position === cut) {
    if (topic === 'hint')
      return {
        title: 'Look along the row',
        text: 'Trace the row through the white rook. Which squares near Black’s king does that rook attack?',
        highlights: ['d7', 'g8'],
      }
    if (topic === 'loose')
      return {
        title: 'Nothing to take',
        text: 'The rook on d7 is out of reach of Black’s king on g8. Neither king is in check.',
        highlights: ['d7', 'g8'],
      }
    const travel =
      last?.lan === 'd4d7' ? 'White’s rook moved three squares up from d4 to d7. ' : 'White’s rook is on d7. '
    return {
      title: 'The rook cuts off row 7',
      text:
        travel +
        'Black’s king on g8 is not in check, but it cannot step onto row 7. The rook attacks that whole row.',
      arrows: ['d7a7', 'd7h7'],
      highlights: last?.lan === 'd4d7' ? ['d4', 'd7', 'g8'] : ['d7', 'g8'],
    }
  }
  if (b.isCheck()) return check(b, topic)
  if (topic === 'hint') {
    return {
      title: 'Before you move',
      text: last
        ? 'Look at the ' +
          label(b, last.to) +
          '. What can it reach now? Check your king first, then look for any piece left unguarded.'
        : 'Start with ' +
          own +
          '’s king on ' +
          king +
          '. Which pieces protect it? Check both sides for attacks before choosing a move.',
      highlights: [last?.to || king],
    }
  }
  if (topic === 'threat' || topic === 'loose') return pressure(b, topic === 'loose')
  if (last) return changed(b, last, true)
  if (position === initial)
    return {
      title: 'White moves first',
      text: 'The small pieces in front are pawns. The two horses are knights. They can jump over the pawns.',
      highlights: ['b1', 'g1'],
    }
  if (topic === 'simple') {
    const piece = b
      .board()
      .flat()
      .find((p) => p && p.color === b.turn() && p.type !== 'k')
    if (piece)
      return {
        title: own + ' to move',
        text: 'Find the ' + names[piece.type] + ' on ' + piece.square + '. ' + basics[piece.type],
        highlights: [piece.square],
      }
  }
  return {
    title: own + ' to move',
    text:
      'There is no earlier move in this position. The ' +
      own.toLowerCase() +
      ' king on ' +
      king +
      ' is safe right now.',
    highlights: [king],
  }
}
