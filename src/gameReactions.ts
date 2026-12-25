import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import { apply, names, replay, winner, type Game } from './match'
import { traceLine } from './trails'

const piece: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const centre = ['e4', 'e5', 'd4', 'd5']
const victim = (m: Move) => (m.isEnPassant() ? ((m.to[0] + m.from[1]) as Square) : m.to)
const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1)
const captures = (b: Chess) => b.moves({ verbose: true }).filter((m) => m.captured)
const canTakeBack = (capture: Move) =>
  captures(new Chess(capture.after)).some((m) => victim(m) === capture.to)
type Kind =
  | 'mate'
  | 'draw'
  | 'check'
  | 'exposed'
  | 'danger'
  | 'promotion'
  | 'castle'
  | 'capture'
  | 'attack'
  | 'fork'
  | 'defence'
  | 'centre'
  | 'develop'
  | 'move'
export type Reaction = {
  kind: Kind
  san: string
  side: string
  label: string
  text: string
  arrows: string[]
  mood: 'again' | 'ready' | 'right'
}

// Describe the exact position just after the move. Any reply we name is
// generated from that position. No engine quality grade is implied.
export function reactToMove(m: Move): Reaction {
  const board = new Chess(m.after),
    before = new Chess(m.before)
  const us = names[m.color],
    them = names[board.turn()]
  const unit = piece[m.promotion || m.piece]
  const king = board.findPiece({ type: 'k', color: board.turn() })[0]
  const fact = (
    kind: Kind,
    label: string,
    text: string,
    arrows = [m.from + m.to],
    mood: Reaction['mood'] = 'ready',
  ): Reaction => ({ kind, label, text, arrows, mood, san: m.san, side: us })
  const replies = board.moves({ verbose: true })
  if (board.isCheck()) {
    const from = board.attackers(king, m.color)
    const lines = from.map((s) => s + king)
    const attack =
      from.length > 1
        ? 'Two pieces attack the king on ' + king
        : 'The ' + piece[board.get(from[0])!.type] + ' on ' + from[0] + ' attacks the king on ' + king
    if (!replies.length)
      return fact('mate', 'Checkmate', attack + '. No legal move can save it.', lines, 'right')
    const ways = [
      replies.some((r) => r.captured && from.includes(victim(r))) ? 'capture the attacker' : '',
      replies.some((r) => r.piece === 'k' && !(r.captured && from.includes(victim(r))))
        ? 'move the king'
        : '',
      replies.some((r) => r.piece !== 'k' && !(r.captured && from.includes(victim(r))))
        ? 'block the line'
        : '',
    ].filter(Boolean)
    const options = ways.length < 3 ? ways.join(' or ') : 'capture, block or move the king'
    return fact(
      'check',
      from.length > 1
        ? 'Double check'
        : from[0] !== m.to && !m.isKingsideCastle() && !m.isQueensideCastle()
          ? 'Discovered check'
          : 'Check',
      attack + '. ' + them + ' can ' + options + '.',
      lines,
    )
  }
  if (!replies.length)
    return fact('draw', 'Stalemate', them + ' has no legal move. The king is safe, so this is a draw.')
  if (board.isInsufficientMaterial())
    return fact('draw', 'Draw', 'There are too few pieces left to give checkmate.')
  const mate = replies.find((r) => r.san.endsWith('#'))
  if (mate)
    return fact(
      'danger',
      'Mate in one',
      them +
        ' can give checkmate with the ' +
        piece[mate.piece] +
        ' from ' +
        mate.from +
        ' to ' +
        mate.to +
        '.',
      [mate.from + mate.to],
      'again',
    )
  // A geometrical defender can be pinned. Require a legal capture and
  // check legal recaptures on the position after that capture.
  const newlyAvailable = replies
    .filter(
      (r) =>
        r.captured &&
        (victim(r) === m.to ||
          before.attackers(victim(r), m.color).includes(m.from) ||
          !before.attackers(victim(r), r.color).includes(r.from)),
    )
    .sort((a, b) => value[b.captured!] - value[a.captured!])
    .filter((r) => !m.captured || value[r.captured!] > value[m.captured])
  const risk = newlyAvailable.find((r) => !canTakeBack(r))
  if (risk) {
    const sq = victim(risk)
    const left =
      sq !== m.to && before.attackers(sq, m.color).includes(m.from) && !board.attackers(sq, m.color).length
    return fact(
      'exposed',
      left ? 'Defender moved' : titleCase(piece[risk.captured!]) + ' at risk',
      (left ? 'The ' + piece[m.piece] + ' left ' + sq + ' unguarded. ' : '') +
        them +
        ' can take the ' +
        piece[risk.captured!] +
        ' on ' +
        sq +
        (risk.isEnPassant() ? ' en passant' : '') +
        '. ' +
        us +
        ' cannot take back.',
      [risk.from + risk.to],
      'again',
    )
  }
  const trade = newlyAvailable.find(
    (r) =>
      r.piece !== 'k' &&
      !r.promotion &&
      value[r.captured!] > value[r.piece] + (m.captured ? value[m.captured] : 0),
  )
  if (trade)
    return fact(
      'danger',
      'Count the trade',
      them +
        ' can trade a ' +
        piece[trade.piece] +
        ' (about ' +
        value[trade.piece] +
        ') for the ' +
        piece[trade.captured!] +
        ' on ' +
        trade.to +
        ' (about ' +
        value[trade.captured!] +
        ').',
      [trade.from + trade.to],
      'again',
    )
  if (m.promotion)
    return fact('promotion', 'Promotion', 'The pawn reached ' + m.to + ' and became a ' + unit + '.')
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const short = m.isKingsideCastle()
    const rook = (short ? 'f' : 'd') + m.to[1]
    return fact(
      'castle',
      'Castled',
      'One turn moved the king to ' + m.to + ' and the rook to ' + rook + '.',
      [m.from + m.to, (short ? 'h' : 'a') + m.to[1] + rook],
    )
  }
  if (m.isEnPassant())
    return fact(
      'capture',
      'En passant',
      'The pawn landed on ' +
        m.to +
        ' and removed the pawn on ' +
        victim(m) +
        '. This capture was only available now.',
    )
  if (before.isCheck()) {
    const action =
      m.piece === 'k'
        ? 'The king moved out of check to ' + m.to
        : m.captured
          ? 'The ' + unit + ' captured the ' + piece[m.captured] + ' on ' + m.to + ' and ended the check'
          : 'The ' + unit + ' blocked the check on ' + m.to
    return fact('defence', 'Check answered', action + '.')
  }
  // Hypothetical next turn, with the opponent's chance to intervene stated
  // explicitly. Clearing the en passant target prevents a spurious capture.
  const targets = board
    .board()
    .flat()
    .flatMap((p) => {
      if (!p || p.color === m.color || p.type === 'k') return []
      const newLine = board
        .attackers(p.square, m.color)
        .find((s) => s === m.to || !before.attackers(p.square, m.color).includes(s))
      return newLine ? [{ from: newLine, to: p.square, piece: p.type }] : []
    })
    .sort((a, b) => value[b.piece] - value[a.piece])
  if (targets.length) {
    const fields = m.after.split(' ')
    fields[1] = m.color
    fields[3] = '-'
    const options = captures(new Chess(fields.join(' ')))
    const threats = targets.filter((t) => options.some((r) => r.from === t.from && r.to === t.to))
    const first = threats[0]
    if (first) {
      const more = threats.find((t) => t.from === first.from && t !== first)
      const who = 'The ' + piece[board.get(first.from)!.type] + ' on ' + first.from
      if (more)
        return fact(
          'fork',
          'Fork',
          who +
            ' attacks the ' +
            piece[first.piece] +
            ' on ' +
            first.to +
            ' and the ' +
            piece[more.piece] +
            ' on ' +
            more.to +
            '.',
          [first.from + first.to, first.from + more.to],
        )
      if (!m.captured || first.piece !== 'p')
        return fact(
          'attack',
          first.from === m.to ? 'New attack' : 'Line opened',
          who +
            ' now attacks the ' +
            piece[first.piece] +
            ' on ' +
            first.to +
            '. ' +
            them +
            ' gets to respond.',
          [first.from + first.to],
        )
    }
  }
  if (m.captured) {
    const back = replies.find((r) => r.captured && victim(r) === m.to)
    return fact(
      'capture',
      'Capture',
      'The ' +
        unit +
        ' took the ' +
        piece[m.captured] +
        ' on ' +
        m.to +
        '. ' +
        (back
          ? them + ' can take back with the ' + piece[back.piece] + ' from ' + back.from + '.'
          : them + ' cannot take it straight back.'),
      back ? [back.from + back.to] : [m.from + m.to],
    )
  }
  if (m.piece === 'p' && m.from === (m.color === 'w' ? 'f2' : 'f7')) {
    const [home, tip] = m.color === 'w' ? ['e1', 'h4'] : ['e8', 'h5']
    const lane = tip + home
    if (
      board.findPiece({ type: 'k', color: m.color })[0] === home &&
      traceLine(lane)
        .slice(0, -1)
        .every((s) => !board.get(s as Square))
    ) {
      return fact(
        'move',
        'Open diagonal',
        'Moving the pawn from ' +
          m.from +
          ' opened the diagonal from ' +
          tip +
          ' to the king on ' +
          home +
          '. Watch for a queen check.',
        [lane],
      )
    }
  }
  const reach = centre.filter((s) => board.attackers(s as Square, m.color).includes(m.to))
  if (centre.includes(m.to) || reach.length) {
    const action = centre.includes(m.to) ? 'occupies a central square' : 'covers the centre'
    return fact(
      'centre',
      'Centre control',
      'The ' +
        unit +
        ' on ' +
        m.to +
        ' ' +
        action +
        (reach.length
          ? (centre.includes(m.to) ? ' and attacks ' : ' at ') + new Intl.ListFormat('en-GB').format(reach)
          : '') +
        '.',
      reach.length ? reach.map((s) => m.to + s) : undefined,
    )
  }
  if (
    (m.piece === 'n' || m.piece === 'b') &&
    m.from[1] === (m.color === 'w' ? '1' : '8') &&
    m.to[1] !== m.from[1]
  )
    return fact(
      'develop',
      'Development',
      'The ' + unit + ' came off the back row. Its old square on ' + m.from + ' is free.',
    )
  const guarded = board
    .board()
    .flat()
    .find(
      (p) =>
        p &&
        p.color === m.color &&
        p.type !== 'k' &&
        board.attackers(p.square, m.color).includes(m.to) &&
        board.isAttacked(p.square, board.turn()),
    )
  if (guarded)
    return fact(
      'defence',
      'Cover added',
      'The ' +
        unit +
        ' on ' +
        m.to +
        ' now guards the attacked ' +
        piece[guarded.type] +
        ' on ' +
        guarded.square +
        '.',
      [m.to + guarded.square],
    )
  return fact(
    'move',
    titleCase(unit) + ' move',
    'The ' + unit + ' moved from ' + m.from + ' to ' + m.to + '. What can it reach now?',
  )
}

export function friendlyNotes(game: Game, history: Move[]) {
  if (game.mode !== 'friendly' || game.result || !history.length) return []
  const last = history.at(-1)!
  return history.slice(last.color === game.side ? -1 : -2).map(reactToMove)
}

export function cousinTally(games: Game[]) {
  const record = games.filter((g) => g.mode === 'cousin' && g.result)
  const wins = record.filter((g) => g.result === winner(g.side)).length
  const draws = record.filter((g) => g.result === '1/2-1/2').length
  return { record, wins, draws, losses: record.length - wins - draws }
}

export type Drill = {
  kind: 'mate' | 'stop' | 'save'
  index: number
  move: Move
  reply?: Move
  lesson: string
  goal: string
}

// Look for any immediate mate and any capture on the original target.
// The learner can meet this narrow goal without finding the strongest move.
function stoppedMate(drill: Drill, response?: Move) {
  const original = drill.reply!
  if (!response)
    return 'The ' + piece[original.piece] + ' can no longer play that move. No reply gives immediate mate.'
  const before = new Chess(original.after),
    after = new Chess(response.after)
  const king = before.findPiece({ type: 'k', color: drill.move.color })[0]
  if (after.isCheck()) {
    const answer = after.moves({ verbose: true })[0]
    if (answer)
      return (
        'It’s still check, but the ' +
        piece[answer.piece] +
        ' can go from ' +
        answer.from +
        ' to ' +
        answer.to +
        '.'
      )
  }
  if (
    before.attackers(king, original.color).includes(original.to) &&
    after.findPiece({ type: 'k', color: drill.move.color })[0] === king
  ) {
    const blocker = traceLine(original.to + king)
      .slice(1, -1)
      .find((s) => after.get(s as Square)?.color === drill.move.color)
    if (blocker)
      return (
        'Your ' +
        piece[after.get(blocker as Square)!.type] +
        ' on ' +
        blocker +
        ' blocks the path from ' +
        original.to +
        ' to your king on ' +
        king +
        '.'
      )
  }
  return 'You stopped mate in one. Keep checking for other threats.'
}

export function checkDrill(drill: Drill, attempt: string) {
  const played = apply(new Chess(drill.move.before), attempt)
  const next = new Chess(played.after)
  if (next.isCheckmate()) return { right: true, text: 'Checkmate! You found a finish.' }
  if (drill.kind === 'mate') return { right: false, text: 'Look for a check that leaves no escape.' }
  const original = drill.reply!
  const replies = next.moves({ verbose: true })
  const response = replies.find((m) => m.lan === original.lan)
  const mate = response?.san.endsWith('#') ? response : replies.find((r) => r.san.endsWith('#'))
  if (mate)
    return {
      right: false,
      text:
        (mate.lan === original.lan ? 'The same move' : 'A different move') +
        ' still gives mate. Watch the ' +
        piece[mate.piece] +
        ' going to ' +
        mate.to +
        '.',
      reply: mate.lan,
    }
  if (drill.kind === 'save') {
    const capture = replies.find((r) => r.captured && victim(r) === victim(original) && !canTakeBack(r))
    if (capture)
      return {
        right: false,
        text:
          'The ' +
          piece[capture.piece] +
          ' can still take on ' +
          victim(original) +
          '. You cannot take back.',
        reply: capture.lan,
      }
  }
  return {
    right: true,
    text:
      drill.kind === 'stop'
        ? stoppedMate(drill, response)
        : response?.captured && victim(response) === victim(original)
          ? 'If they take on ' + victim(original) + ', you can now take back.'
          : 'Your move prevents that same capture on ' + victim(original) + '.',
    reply: response?.lan,
  }
}

export function rematchDrill(game: Game): Drill | undefined {
  if (!game.result || !game.moves.length) return
  const history = replay(game.fen, game.moves).board.history({ verbose: true })
  const last = history.at(-1)!
  if (last.san.endsWith('#') && last.color === game.side)
    return {
      kind: 'mate',
      index: history.length - 1,
      move: last,
      lesson: 'You finished with the ' + piece[last.piece] + ' on ' + last.to + '.',
      goal: 'Can you find checkmate again?',
    }
  const candidates = history
    .flatMap((r, i) => {
      if (!i || r.color === game.side) return []
      const mate = r.san.endsWith('#')
      if (!mate && (!r.captured || r.captured === 'p')) return []
      return [{ i, r, mate, weight: mate ? 100 : value[r.captured!] }]
    })
    .sort((a, b) => b.weight - a.weight || b.i - a.i)
  for (const { i, r, mate } of candidates.slice(0, 6)) {
    const move = history[i - 1]
    if (!mate && (canTakeBack(r) || (move.captured && value[move.captured] >= value[r.captured!]))) continue
    const drill: Drill = {
      kind: mate ? 'stop' : 'save',
      index: i - 1,
      move,
      reply: r,
      lesson: mate
        ? names[r.color] +
          ' moved the ' +
          piece[r.piece] +
          ' to ' +
          r.to +
          ' for mate. Look for checks against your king before you move.'
        : 'Your ' + piece[r.captured!] + ' fell on ' + victim(r) + '. You couldn’t take back right away.',
      goal: mate
        ? 'Stop mate in one. Watch the ' + piece[r.piece] + ' moving to ' + r.to + '.'
        : 'Avoid that capture on ' + victim(r) + ' or make it possible to take back.',
    }
    if (
      new Chess(move.before)
        .moves({ verbose: true })
        .some((m) => m.lan !== move.lan && checkDrill(drill, m.lan).right)
    )
      return drill
  }
}

export function reactionTrail(f: Reaction, key: string) {
  return { squares: [...new Set(f.arrows.flatMap(traceLine))], mood: f.mood, id: key }
}
