import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { coachFact, moveClues, previewMove, passedPawn, passingCapture, type Tip } from './coachFacts'

type Answer = Tip & { action?: 'engine' | 'challenge' | 'explore' | 'unknown'; move?: string }
const side = (c: Color) => (c === 'w' ? 'White' : 'Black')
const other = (c: Color) => (c === 'w' ? 'b' : 'w')
const names = { r: 'rook', n: 'knight', b: 'bishop', k: 'king', q: 'queen', p: 'pawn' }
const letter: Record<string, PieceSymbol> = {
  rook: 'r',
  rooks: 'r',
  tower: 'r',
  knight: 'n',
  knights: 'n',
  horse: 'n',
  bishop: 'b',
  bishops: 'b',
  queen: 'q',
  queens: 'q',
  king: 'k',
  kings: 'k',
  pawn: 'p',
  pawns: 'p',
}
const symbols = Object.keys(names) as PieceSymbol[]
const movement: Record<PieceSymbol, string> = {
  r: 'The castle-shaped piece is a rook. It slides straight up, down or sideways as far as the path is clear. It cannot move diagonally or jump over another piece.',
  k: 'The king has a cross on top. It normally moves one square in any direction, including diagonally. It cannot land on a square the other side attacks.',
  q: 'The queen has a pointed crown. She can move straight or diagonally as far as the path is clear. She cannot turn a corner in one move.',
  n: 'The knight looks like a horse. Its jump makes an L. Count two squares one way and one sideways. It can jump over other pieces.',
  b: 'The bishop wears a tall hat with a slit. It slides diagonally along squares of one colour until something blocks the way.',
  p: 'A pawn has a round head. It walks one square straight ahead, or two on its first move if clear. It takes a piece one square diagonally forward.',
}
const unknown: Answer = {
  title: 'Let’s narrow it down',
  text: 'I can explain this board, a chess rule or one move at a time. Try “What changed?” or name a piece and a square.',
  action: 'unknown',
}
const message = (title: string, text: string, highlights?: string[]): Answer => ({
  title,
  text,
  ...(highlights ? { highlights } : {}),
})
const pieceAt = (b: Chess, s: Square) => {
  const p = b.get(s)
  return p ? side(p.color) + '’s ' + names[p.type] : 'an empty square'
}
const king = (b: Chess, c: Color) => b.findPiece({ type: 'k', color: c })[0]
const sameSan = (a: string, b: string) =>
  a.toLowerCase().replace(/[+#]$/, '') === b.toLowerCase().replace(/[+#]$/, '')
const shape = (q: string) =>
  letter[q.match(/\b(?:rooks?|bishops?|queens?|kings?|knights?|pawns?|horse|tower)\b/)?.[0] || '']
const addressed = (q: string): Color | undefined => {
  if (/\bblack\b/.test(q)) return 'b'
  if (/\bwhite\b/.test(q)) return 'w'
}
const closed = (b: Chess) => {
  const status = coachFact(b, 'changed')
  return /^(Checkmate|Stalemate|Draw)\b/.test(status.title) ? status : undefined
}

function location(b: Chess, s: Square): Answer {
  const p = b.get(s)
  const column = s.charCodeAt(0) - 96
  return message(
    'Square ' + s,
    'Find column ' +
      s[0] +
      ' and row ' +
      s[1] +
      '. They meet at ' +
      s +
      '. From White’s side, count ' +
      column +
      ' from the left and ' +
      s[1] +
      ' from the bottom. ' +
      (p ? pieceAt(b, s) + ' is there.' : 'It’s empty.'),
    [s],
  )
}

function safety(b: Chess, s: Square, c: Color, kingMove: boolean): Answer {
  const from = king(b, c),
    own = b.get(s)?.color === c
  const distance = Math.max(Math.abs(+from[1] - +s[1]), Math.abs(from.charCodeAt(0) - s.charCodeAt(0)))
  if (kingMove && s !== from && own)
    return message(
      'That square is occupied',
      pieceAt(b, s) + ' already stands on ' + s + '. A king cannot take a friendly piece.',
      [from, s],
    )
  if (kingMove && distance > 1) {
    const castle = from === 'e' + (c === 'w' ? '1' : '8') && s[1] === from[1] && /[gc]/.test(s[0])
    if (castle && c === b.turn()) return candidate(b, { from, to: s, piece: 'k' })
    return message(
      'Too far in one step',
      side(c) + '’s king on ' + from + ' can only take one ordinary step. ' + s + ' is too far away.',
      [from, s],
    )
  }
  if (kingMove && b.get(s)?.type === 'k' && s !== from)
    return message(
      'Kings cannot meet',
      'Kings may never stand next to each other. You win by giving checkmate before a king can be taken.',
      [from, s],
    )
  // A king may uncover a slider behind its old square when it steps away.
  const trial = new Chess(b.fen())
  if (kingMove && distance === 1) {
    trial.remove(from)
    trial.remove(s)
  }
  const sources = trial.attackers(s, other(c))
  if (sources.length) {
    const attackers = sources.map((src) => pieceAt(b, src) + ' on ' + src)
    return {
      title: s + ' is attacked',
      text:
        attackers.join(' and ') +
        (sources.length > 1 ? ' attack ' : ' attacks ') +
        s +
        '. ' +
        (s === from ? 'That puts the king in check.' : side(c) + '’s king cannot step there.'),
      arrows: sources.map((a) => a + s),
      highlights: [s],
    }
  }
  if (kingMove && distance === 1 && c === b.turn()) {
    const move = b.moves({ square: from, verbose: true }).find((m) => m.to === s)
    if (move && !closed(b))
      return {
        title: 'A safe king step',
        text:
          side(c) +
          '’s king can move from ' +
          from +
          ' to ' +
          s +
          '. No opposing piece attacks ' +
          s +
          ' after the move.',
        move: move.lan,
        ...moveClues(move),
      }
  }
  const occupied = b.get(s) ? pieceAt(b, s) + ' stands on ' + s + '. ' : ''
  return message(
    'Looking at ' + s,
    occupied +
      'No ' +
      side(other(c)).toLowerCase() +
      ' piece attacks ' +
      s +
      ' right now. ' +
      (s === from
        ? 'The king is safe.'
        : distance > 1
          ? 'The king on ' + from + ' is too far away for a single step.'
          : 'A move can change which squares are attacked.'),
    distance > 1 ? [from, s] : [s],
  )
}

function notation(b: Chess, san: string, last?: Move): Answer {
  const token = san.toLowerCase().replace(/[+#]$/, '')
  // A bishop capture Bxc3 and a pawn capture bxc3 can both be legal.
  // Preserve the case the player typed, and prefer the actual last move
  // on a recapture only when the notation matches it.
  const recent =
    last && (last.san.toLowerCase() === san.toLowerCase() || (!/[+#]$/.test(san) && sameSan(last.san, token)))
      ? last
      : undefined
  const bishopOrPawn = /^bx/.test(token)
  const matchesCase = (m: Move) => !bishopOrPawn || m.san[0] === san[0]
  const exact = recent && matchesCase(recent) ? recent : undefined
  const candidates = exact ? [] : b.moves({ verbose: true }).filter((m) => sameSan(m.san, token))
  const here = exact || candidates.find(matchesCase) || recent || candidates[0]
  const prior = here && here === recent
  if (token === 'o-o' || token === 'o-o-o') {
    const short = token === 'o-o'
    const title = 'Reading ' + (here?.san || san.toUpperCase())
    const meaning = (short ? 'Kingside' : 'Queenside') + ' castling moves the king and rook in one turn.'
    if (!here) return message(title, meaning)
    const { arrows, highlights } = moveClues(here)
    return {
      title,
      text:
        meaning +
        ' King from ' +
        here.from +
        ' to ' +
        here.to +
        '. Rook from ' +
        arrows[1].slice(0, 2) +
        ' to ' +
        highlights[1] +
        '.',
      arrows,
      highlights,
    }
  }
  const to = token.match(/[a-h][1-8]/g)?.at(-1) as Square | undefined
  if (!to) return unknown
  const p =
    here?.piece ||
    (/^Bx/.test(san)
      ? 'b'
      : /^[a-h]x[a-h][1-8]/.test(token)
        ? 'p'
        : /^[kqrbn]/.test(token) && token.length > 2
          ? (token[0] as PieceSymbol)
          : 'p')
  const code = p.toUpperCase()
  const promo = token.match(/=([qrnb])$/)?.[1] as PieceSymbol | undefined
  const takes = token.includes('x')
  const heading =
    here?.san ||
    (p === 'p' ? token : code + token.slice(1)).replace(/=([qrnb])/g, (v) => v.toUpperCase()) +
      (san.endsWith('#') ? '#' : san.endsWith('+') ? '+' : '')
  const qualifier = p !== 'p' ? token.slice(1).split(to)[0].replace(/x$/, '') : ''
  const clarify = qualifier
    ? ' The extra ' +
      qualifier +
      ' helps identify the starting ' +
      (qualifier.length === 2 ? 'square' : /[1-8]/.test(qualifier) ? 'row' : 'column') +
      '. '
    : ''
  const meaning =
    (p === 'p' ? 'A pawn has no capital letter. ' : code + ' means ' + names[p] + '. ') +
    clarify +
    (takes ? 'The x means capture. ' : '') +
    to +
    ' is column ' +
    to[0] +
    ', row ' +
    to[1] +
    '.'
  const specify = here
    ? prior
      ? ' ' + side(here.color) + ' moved the ' + names[p] + ' from ' + here.from + ' to ' + to + '.'
      : ' Here the ' + names[p] + ' on ' + here.from + ' can reach ' + to + '.'
    : ' This describes a ' + names[p] + ' going to ' + to + '.'
  const illustration: { arrows?: string[]; highlights: string[] } = here
    ? moveClues(here)
    : { highlights: [to] }
  if (prior && here?.isEnPassant()) illustration.highlights.push(passedPawn(here))
  return {
    title: 'Reading ' + heading,
    text:
      meaning +
      specify +
      (here?.isEnPassant()
        ? prior
          ? ' En passant removed the pawn from ' + passedPawn(here) + '.'
          : ' En passant takes the pawn beside it.'
        : '') +
      (promo ? ' The pawn becomes a ' + names[promo] + '.' : '') +
      (heading.endsWith('#') ? ' # means checkmate.' : heading.endsWith('+') ? ' + means check.' : ''),
    ...illustration,
  }
}

interface Request {
  from?: Square
  to: Square
  piece?: PieceSymbol
  promotion?: string
  san?: string
  capture?: boolean
  color?: Color
}
function candidate(b: Chess, r: Request): Answer {
  const terminal = closed(b)
  if (terminal) return terminal
  const us = b.turn(),
    who = side(us)
  if (r.color && r.color !== us)
    return message(who + ' to move', 'It is ' + who + '’s turn. The other side must wait.')
  const { to, piece, from } = r
  if (from && piece && b.get(from) && b.get(from)?.type !== piece)
    return message(
      'Check the starting square',
      pieceAt(b, from) + ' stands on ' + from + '. Choose the ' + names[piece] + ' you mean.',
      [from],
    )
  const legal = b.moves({ verbose: true })
  let choices = legal.filter(
    (m) =>
      m.to === to &&
      (!from || m.from === from) &&
      (!piece || m.piece === piece) &&
      (!r.promotion || r.promotion === m.promotion),
  )
  if (r.san) {
    const exact = choices.filter((m) => sameSan(m.san, r.san!))
    if (exact.length) choices = exact
    else if (choices.length && r.san.match(/^[rnbqk][a-h1-8]x?[a-h][1-8]/i))
      return message(
        'Check the starting square',
        'That spelling does not match a move here. Try the starting square and ending square together.',
      )
  }
  if (choices.length > 1) {
    if (choices.every((m) => m.promotion && m.from === choices[0].from))
      return message(
        'Choose a new piece',
        'Your pawn can become a queen, rook, bishop or knight. Which one do you want?',
        [choices[0].from, to],
      )
    return message(
      'Which piece?',
      'More than one piece can reach ' + to + '. Give the starting square as well.',
      [...choices.map((m) => m.from), to],
    )
  }
  if (!choices.length) {
    const passing = legal.filter((m) => m.isEnPassant() && passedPawn(m) === to && (!from || m.from === from))
    if (passing.length && (!piece || piece === 'p') && !r.san && !r.promotion) return passingCapture(passing)
    const origins = from ? [from] : piece ? b.findPiece({ type: piece, color: us }) : []
    if (origins.length === 1) return coachFact(b, 'illegal', origins[0] + to + (r.promotion || ''))
    const target = piece ? names[piece] : 'piece'
    return message(
      'That move is unavailable',
      !origins.length && piece
        ? who + ' has no ' + target + ' on this board.'
        : 'No ' +
            who.toLowerCase() +
            ' ' +
            target +
            ' can legally reach ' +
            to +
            ' that way. Give both squares to check why.',
      [to],
    )
  }
  const m = choices[0]
  if (r.capture && !m.captured)
    return message(
      'There is no capture',
      'The ' + names[m.piece] + ' could move to ' + to + ', but there is no piece to take there.',
      [m.from, m.to],
    )
  if (r.san?.endsWith('#') && !m.san.endsWith('#'))
    return message('That is not mate', 'The move is legal, but it does not end the game by checkmate.', [
      m.from,
      m.to,
    ])
  if (r.san?.endsWith('+') && !/[+#]$/.test(m.san))
    return message('That is not check', 'The move is legal, but it does not attack the opposing king.', [
      m.from,
      m.to,
    ])
  // Replay the history on a fresh board so repetition is preserved without touching the original.
  const past = b.history({ verbose: true })
  const trial = new Chess(past[0]?.before || b.fen())
  for (const old of past) trial.move(old.lan)
  const played = trial.move(m.lan)
  return {
    title: 'If you play ' + played.san,
    move: played.lan,
    ...previewMove(trial, played),
  }
}

const definitions: Array<[RegExp, string, string]> = [
  [
    /\ben ?passant\b/,
    'En passant',
    'If a pawn moves two squares and lands beside your pawn, you can take it as if it moved just one. Your pawn must be in position to capture that way, and you must do it immediately.',
  ],
  [
    /\bcastl(?:e|ing)\b|\bo-o\b/,
    'Castling',
    'The king moves two squares towards a rook and the rook crosses to its other side. Both pieces must be unmoved, the path clear and the king safe at the start, crossing and finish.',
  ],
  [
    /\b(?:absolute |relative )?pin(?:s|ned|ning)?\b/,
    'A pin',
    'A piece is in front of something valuable. Moving it would uncover an attack. If it shields your king, any move that exposes your king is illegal.',
  ],
  [
    /\b(?:fork|forks|double attack)\b/,
    'A fork',
    'One piece attacks two targets at once. After the opponent saves one, see if the other is still available to take.',
  ],
  [
    /\bskewer\b/,
    'A skewer',
    'An attack drives a valuable piece out of the way and exposes another piece behind it.',
  ],
  [
    /\b(?:checkmate|mate)\b/,
    'Checkmate',
    'The king is under attack and no legal move can save it. The attacking side wins.',
  ],
  [
    /\bstalemate\b/,
    'Stalemate',
    'The player to move has no legal move, but the king is safe. The game ends in a draw.',
  ],
  [
    /\bcheck\b/,
    'Check',
    'A king is under attack. The player must make it safe on this turn. Try moving the king, taking the attacker or blocking the attack if possible.',
  ],
  [
    /\b(?:promotion|promote|underpromotion)\b/,
    'Promotion',
    'A pawn reaching the last row must become a queen, rook, bishop or knight of its colour. Choosing anything except a queen is called underpromotion.',
  ],
  [
    /\b(?:repetition|threefold|fivefold)\b/,
    'Repeated positions',
    'The same position needs the same side to move and the same legal options. Three occurrences allow a draw claim. Five make the draw automatic.',
  ],
  [
    /\b(?:50|75|fifty|seventy five)[ -]move/,
    'Counting moves',
    'After 50 moves by each side without a pawn move or capture, a player can claim a draw. At 75 it is automatic unless the last move gave mate.',
  ],
  [
    /\bdraw\b/,
    'A draw',
    'A draw means neither side wins. For example, a king alone against another king can never lead to checkmate.',
  ],
  [
    /\bpgn\b/,
    'PGN',
    'PGN is a way to save a chess game as text. It can include the starting position, moves, notes and result.',
  ],
  [
    /\bfen\b/,
    'FEN',
    'FEN records one position, including the pieces and whose turn it is. It does not tell you the sequence of earlier moves.',
  ],
  [
    /\b(?:notation|san|algebraic)\b/,
    'Reading a move',
    'Chess players shorten moves. A capital letter names the piece and the square tells you where it lands. A pawn has no capital letter. An x means capture, + means check and # means mate.',
  ],
  [
    /\b(?:file|files)\b/,
    'A file is a column',
    'Follow one letter up and down the board. The eight columns are named a to h.',
  ],
  [
    /\b(?:rank|ranks)\b/,
    'A rank is a row',
    'Follow one number across the board. The eight rows are numbered 1 to 8.',
  ],
  [
    /\bdiagonal\b/,
    'Corner to corner',
    'A diagonal runs through matching corners of squares of one colour. The bishop and queen can travel that way.',
  ],
  [
    /\b(?:centre|center)\b/,
    'The centre',
    'The four central squares are d4, e4, d5 and e5. A piece there often has more directions to choose from.',
  ],
  [
    /\b(?:hanging|loose|undefended)\b/,
    'An unguarded piece',
    'A piece is unguarded when no friendly piece protects its square. If an enemy piece also attacks it, check whether it can be taken safely.',
  ],
  [
    /\b(?:take|capture|capturing)\b/,
    'Taking a piece',
    'To capture an enemy piece, you usually land on its square and remove it. Pawns can also make a special capture called en passant.',
  ],
  [
    /\bcct\b/,
    'Checks, captures and threats',
    'First look for moves that attack a king. Then look for pieces that can be taken. Finally ask what the next danger might be. Do this for both sides.',
  ],
]

export function askChess(b: Chess, question: string, attempt?: string): Answer {
  if (typeof question !== 'string' || question.length > 600 || /[<>]|https?:\/\//i.test(question))
    return unknown
  const original = question
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[→–—]/g, '-')
    .replace(/[“”"!?.,:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const q = original.toLowerCase()
  if (
    !q ||
    /\b(?:email|download|password|install|script|computer|website|king charles|queen elizabeth|weather)\b/.test(
      q,
    )
  )
    return unknown
  const who = addressed(q),
    player = who || b.turn(),
    piece = shape(q)
  const coordinates = (q.match(/\b[a-h][1-8]\b/g) || []) as Square[]
  const single = coordinates.length === 1 ? coordinates[0] : undefined
  const definition =
    /\b(?:what(?:'s| is| does)|meaning|mean|means|define|explain|read|stand for|how do i read)\b/.test(q)
  const hypothetical =
    /\b(?:what if|what happens if|suppose|imagine|if i|if white|if black|try|can i play|could i play)\b/.test(
      q,
    )
  const why =
    /\b(?:why|can'?t|cannot|illegal|invalid|unavailable|not allowed|won't|wrong|failed|doesn't work)\b/.test(
      q,
    )
  const testedMove = q.match(/\b([a-h][1-8])\s*(?:to|takes|x|-|\s)?\s*([a-h][1-8])(?:\s*=?([qrbn])\b)?\b/)
  // Match the whole pawn move, including any promotion suffix, before
  // considering the identical-looking start of a bishop capture.
  const matched = q.match(
    /\b(?:(?:[a-h]x)?[a-h][1-8](?:=[qrnb])?|[kqrbn](?:[a-h][1-8]|[a-h1-8])?x?[a-h][1-8])(?:[+#])?(?![a-z0-9=])/,
  )
  const spec = matched?.[0]
  const san = spec && !/^[a-h][1-8]$/.test(spec) ? spec : undefined
  const spelling = matched ? original.slice(matched.index!, matched.index! + matched[0].length) : ''
  const inquiry =
    /\b(?:move|play|go|goes|to|step|reach|take|takes|capture|captures|put|advance|push|jump|slide|walk|land)\b/.test(
      q,
    )
  const last = b.history({ verbose: true }).at(-1)
  if (
    /\b(?:what do i do|what now|what next|hint|clue|no spoilers?|without (?:giving|telling|showing)|don't tell me)\b/.test(
      q,
    )
  )
    return coachFact(b, 'hint')
  if (
    /\b(?:best (?:move|play|line|reply|response|continuation)|strongest (?:reply|move|response)|evaluate|evaluation|engine|stockfish|analyse this|analyze this|who(?:'s| is) (?:winning|better|ahead)|what (?:move )?should i (?:play|do|move)|suggest a move|recommend a move)\b/.test(
      q,
    )
  ) {
    return (
      closed(b) || {
        action: 'engine',
        title: 'Check with Stockfish',
        text: 'A local search can compare the moves in this position.',
      }
    )
  }
  if (/\b(?:practice|practise|challenge|quiz|test me|give me an exercise|train me|another example)\b/.test(q))
    return { title: 'Try it yourself', text: 'Let’s practise one idea on the board.', action: 'challenge' }
  if (
    /\b(?:explore|free play|play it out|try my own|try it on the board|open the board|play from here)\b/.test(
      q,
    ) &&
    !testedMove &&
    !spec
  )
    return {
      title: 'Explore this position',
      text: 'Try a move and see how the board changes.',
      action: 'explore',
    }
  if (
    /\b(?:whose turn|who's turn|what side am i|who(?:'s| is) (?:next|to move|playing)|who (?:moves|plays)(?: next| now| first)?|what (?:color|colour|side) (?:plays|moves|to move)|my turn|turn is it|to move now)\b/.test(
      q,
    )
  )
    return (
      closed(b) ||
      message(
        side(b.turn()) + ' to move',
        side(b.turn()) + ' plays next. After one move, the other player has a turn.',
        [king(b, b.turn())],
      )
    )
  if (
    /\b(?:game over|game ended|have a move|have any moves|any legal moves|is .+ over|who won|did .+ win|is (?:it|this) (?:checkmate|mate|a draw|stalemate)|is there a draw|claim a draw|can i claim|game result)\b/.test(
      q,
    )
  ) {
    const ending = closed(b)
    if (ending) return ending
    if (b.isThreefoldRepetition() || b.isDrawByFiftyMoves())
      return message(
        'A draw can be claimed',
        b.isThreefoldRepetition()
          ? 'This position has occurred at least three times with the same choices.'
          : 'Both sides have played 50 moves without a pawn move or capture.',
      )
    return message(
      'Play can continue',
      side(b.turn()) + ' has a legal move.' + (b.isCheck() ? ' The king is in check.' : ''),
    )
  }
  if (
    /\b(?:changed|last move|previous move|just happened|did i just do|did i do|just played|why did (?:my|the|white|black)|what happened)\b/.test(
      q,
    ) &&
    !hypothetical &&
    !why
  )
    return coachFact(b, 'changed')
  if (
    /\b(?:simpler|simple|simply|more slowly|don'?t understand|confused|explain again|explain that line|explain this position|explain this board)\b/.test(
      q,
    ) &&
    !testedMove &&
    !san &&
    !single
  )
    return last?.lan === 'd4d7' && b.fen().startsWith('6k1/3R4/8/8/8/8/8/6K1 b ')
      ? message(
          'One row is blocked',
          'The white rook covers row 7. The black king is safe on g8, one row above it.',
          ['d7', 'g8'],
        )
      : coachFact(b, 'simple')

  if (testedMove && !/^B[1-8]x?[a-h][1-8]/.test(spelling)) {
    const [, from, to, choice] = testedMove
    if (
      last?.lan === from + to + (choice || '') &&
      !hypothetical &&
      /\b(?:why|did|explain|changed)\b/.test(q)
    )
      return coachFact(b, 'changed')
    return candidate(b, {
      from: from as Square,
      to: to as Square,
      piece,
      color: who,
      promotion: choice,
      capture: /\b(?:take|capture|takes|captures)\b/.test(q),
    })
  }
  // The owl's "What does … mean?" button uses SAN even for e4 and O-O.
  // "Where is e4?" and "What is e4?" still identify a square.
  const castle = q.match(/\b[o0]-[o0](?:-[o0])?(?=[+#\s]|$)/)?.[0]
  if (definition && !hypothetical && !why && !/\b(?:play|legal|possible|safe)\b/.test(q)) {
    if (castle) return notation(b, castle.replace(/0/g, 'o'), last)
    if (single && spec === single && /\b(?:mean|means|meaning|explain|read)\b/.test(q))
      return notation(b, single, last)
  }
  if (san) {
    if (
      (definition || why) &&
      !hypothetical &&
      last &&
      sameSan(last.san, san) &&
      !/\b(?:illegal|cannot|can'?t)\b/.test(q)
    )
      return why ? coachFact(b, 'changed') : notation(b, spelling, last)
    if (definition && !hypothetical && !why && !/\b(?:play|legal|possible|safe)\b/.test(q))
      return notation(b, spelling, last)
    // The black b-file and a bishop share a letter in lowercase input.
    // Prefer the user's actual spelling, then an unambiguous legal reading.
    const matching = b.moves({ verbose: true }).filter((m) => sameSan(m.san, san))
    const exact = matching.find((m) => m.san.replace(/[+#]$/, '') === spelling.replace(/[+#]$/, ''))
    const parsed = exact ?? (matching.length === 1 ? matching[0] : undefined)
    if (parsed)
      return candidate(b, {
        from: parsed.from,
        to: parsed.to,
        piece: parsed.piece,
        promotion: parsed.promotion,
        san,
        color: who,
      })
    if (matching.length > 1)
      return message(
        'Which piece?',
        'That spelling fits more than one move. Give the starting square and ending square.',
        matching.map((m) => m.from),
      )
    const dest = san.match(/[a-h][1-8]/g)?.at(-1) as Square
    const typ: PieceSymbol = /^Bx/.test(spelling)
      ? 'b'
      : /^[a-h]x/.test(san) || /^[a-h][1-8][=+#]/.test(san)
        ? 'p'
        : (san[0] as PieceSymbol)
    return candidate(b, {
      to: dest,
      san,
      piece: typ,
      promotion: san.match(/=([qrbn])/)?.[1],
      color: who,
      capture: san.includes('x'),
    })
  }
  // Treat “why d6?” as a question about the crossed square before the
  // generic square handler considers a king step. Keep named pieces, safety
  // questions and ordinary square lookups on their usual routes.
  if (
    (!piece || piece === 'p') &&
    !/\b(?:king|rook|knight|bishop|queen|safe|unsafe|attacked|protected|guarded|controls?)\b/.test(q) &&
    (why || /\b(?:take|capture|en ?passant|disappear\w*|gone|vanish\w*|removed)\b/.test(q))
  ) {
    if (
      last?.isEnPassant() &&
      /\b(?:disappear\w*|gone|vanish\w*|removed)\b/.test(q) &&
      coordinates.every((sq) => sq === last.to || sq === passedPawn(last))
    ) {
      return {
        title: 'En passant',
        text: `${side(last.color)}’s pawn landed on ${last.to}, the square the other pawn crossed. That removed the pawn from ${passedPawn(last)}.`,
        arrows: [last.lan],
        highlights: [last.to, passedPawn(last)],
      }
    }
    const passing = b.moves({ verbose: true }).filter((m) => m.isEnPassant())
    if (passing.length) {
      const move = passing[0]
      const victim = passedPawn(move)
      const takePawn = q.match(/\b(?:take|capture) (?:the )?(?:(white|black) )?pawn\b/)
      const aboutPawn = coordinates.length
        ? coordinates.every((sq) => sq === move.to || sq === victim)
        : /\ben ?passant\b/.test(q) ||
          (takePawn && b.findPiece({ type: 'p', color: other(move.color) }).length === 1)
      if (aboutPawn && (!who || (takePawn?.[1] ? who !== move.color : who === move.color)))
        return closed(b) || passingCapture(passing)
      if (!coordinates.length && why && attempt && !who) {
        const attempted = passing.find((m) => attempt === m.from + victim)
        if (attempted) return closed(b) || passingCapture([attempted])
      }
    }
  }
  if (single) {
    if (
      /\b(?:safe|unsafe|danger|dangerous|attacked|attacks?|controls?|guarded|covered|protected)\b/.test(q) &&
      (!piece || piece === 'k')
    ) {
      return safety(b, single, player, piece === 'k' && inquiry)
    }
    if (piece === 'k' && (inquiry || why || hypothetical)) return safety(b, single, player, true)
    if (piece && (inquiry || hypothetical || why || q === names[piece] + ' ' + single))
      return candidate(b, { to: single, piece, color: who, capture: /\b(?:capture|take)\b/.test(q) })
    if (!piece && (hypothetical || q === single || /\b(?:play|push|try)\b/.test(q)))
      return candidate(b, { to: single, piece: 'p', color: who })
    if (why && attempt?.slice(2, 4) === single) return coachFact(b, 'illegal', attempt)
    if (why) return safety(b, single, player, true)
    return location(b, single)
  }

  if (
    /\b(?:can i castle|can (?:white|black) castle|can i do castling|castle now|can'?t (?:i |we )?castle)\b/.test(
      q,
    ) ||
    (castle && !definition)
  ) {
    if (who && who !== b.turn())
      return message(side(b.turn()) + ' to move', 'Only the player whose turn it is can castle.')
    const color = b.turn(),
      from = king(b, color)
    const legal = b.moves({ verbose: true }).filter((m) => m.isKingsideCastle() || m.isQueensideCastle())
    if (castle || /queen.?side|king.?side/.test(q))
      return candidate(b, {
        from,
        to: ((castle?.length === 5 || /queen.?side/.test(q) ? 'c' : 'g') + from[1]) as Square,
        piece: 'k',
      })
    if (legal.length === 1) return candidate(b, { from, to: legal[0].to, piece: 'k' })
    if (legal.length === 2)
      return message(
        'Both sides are possible',
        'You can castle on either side. Choose kingside or queenside.',
        [from],
      )
    if (!b.getCastlingRights(color).k && !b.getCastlingRights(color).q)
      return message(
        'No castling rights',
        'The position gives ' +
          side(color) +
          ' no right to castle. Moving the king permanently removes that right.',
      )
    return coachFact(b, 'illegal', from + (b.getCastlingRights(color).k ? 'g' : 'c') + from[1])
  }
  if (
    /\b(?:taking|take|capture|capturing|kill)\s+(?:(?:the|a|black|white|opposing|opponent's)\s+)*king\b/.test(
      q,
    )
  )
    return message(
      'The king stays on the board',
      'You win by checkmate. The king is attacked and has no way to escape. The game ends before anyone takes the king.',
    )
  if (/\bking\b/.test(q) && /\b(?:take|capture)\b/.test(q)) {
    const target =
      letter[
        q.match(
          /\b(?:take|capture)\s+(?:(?:the|a|white|black|opposing|opponent's)\s+)*(rook|horse|knight|bishop|pawn|queen)\b/,
        )?.[1] || ''
      ]
    if (target) {
      const squares = b.findPiece({ type: target, color: other(player) })
      if (squares.length === 1) return safety(b, squares[0], player, true)
    }
  }
  if (
    /\b(?:illegal|invalid|rejected|reject|failed|why is my move wrong|why didn'?t|why can'?t|why couldn'?t|why not|what went wrong|why is (?:that|it|this) (?:wrong|unsafe)|not allowed|why was that|that legal|this legal|my move legal|why won'?t)\b/.test(
      q,
    )
  )
    return coachFact(b, 'illegal', attempt)
  if (
    /\b(?:in check|am i checked|is (?:it|this) check|did i give check|is .+ king safe|is my king attacked)\b/.test(
      q,
    )
  ) {
    const k = king(b, player)
    if (b.isAttacked(k, other(player))) return coachFact(b, 'threat')
    return message(
      'The king is safe',
      side(player) + '’s king on ' + k + ' is not in check. No opposing piece attacks its square.',
      [k],
    )
  }
  if (/\b(?:what changed|what did|explain the move|what was played|what happened|why did)\b/.test(q))
    return coachFact(b, 'changed')
  if (
    (!definition &&
      /\b(?:hanging|loose|not guarded|unguarded|undefended|unprotected|free piece)\b/.test(q)) ||
    /\b(?:what(?:'s| is)|which piece) (?:hanging|loose|unguarded|undefended|unprotected)\b/.test(q)
  )
    return coachFact(b, 'loose')
  if (
    /\b(?:threat|threats|threatening|in danger|watch out|what can .+ attack|what is attacked|attacking|what should i look for)\b/.test(
      q,
    )
  )
    return coachFact(b, 'threat')

  const code = q.match(
    /\b(?:what does|what is|what's|explain|meaning of)\s+(?:the (?:letter |symbol )?)?([rbknqp+x#])(?: mean| stand for)?$/,
  )?.[1]
  if (code) {
    if (code === '+' || code === '#' || code === 'x')
      return message(
        'Reading ' + code,
        code === '+'
          ? 'A plus sign means check. The opposing king is attacked.'
          : code === '#'
            ? 'The # sign means checkmate. The king is attacked and cannot escape.'
            : 'The x means capture. A piece takes an opponent’s piece.',
      )
    const subject = code as PieceSymbol
    if (symbols.includes(subject))
      return message(
        names[subject],
        (code === 'p'
          ? 'A pawn normally has no capital letter in a written move. '
          : code.toUpperCase() + ' means ' + names[subject] + '. ') + movement[subject],
      )
  }
  if (!piece && /\b(?:name|what are|which are|show|list|identify)\b/.test(q) && /\bpieces\b/.test(q)) {
    const count = (c: Color) =>
      symbols
        .filter((p) => b.findPiece({ type: p, color: c }).length)
        .map((p) => {
          const n = b.findPiece({ type: p, color: c }).length
          return n + ' ' + names[p] + (n === 1 ? '' : 's')
        })
        .join(', ')
    return message('Pieces on the board', 'White has ' + count('w') + '. Black has ' + count('b') + '.')
  }
  if (
    (piece || /castle (?:piece|tower)/.test(q)) &&
    (/\b(?:how|what|where|which|can|does|identify|explain|find|show|move|moves|look)\b/.test(q) ||
      q === names[piece] ||
      q === 'horse') &&
    !/\b(?:castle|castling|checkmate|promotion|promote|en passant|pin|pinned)\b/.test(
      q.replace('castle piece', ''),
    )
  ) {
    const chosen = piece || 'r'
    const preferred = who || (/\bmy\b/.test(q) ? b.turn() : undefined)
    const matching = b
      .board()
      .flat()
      .flatMap((pc) =>
        pc && pc.type === chosen && (!preferred || pc.color === preferred) ? [pc.square] : [],
      )
    const name = names[chosen]
    const title = 'The ' + name
    const where = matching.length ? 'Look at ' + matching.join(', ') + '. ' : ''
    return message(title, where + movement[chosen], matching)
  }
  for (const [pattern, title, description] of definitions)
    if (pattern.test(q)) return message(title, description)
  if (q === 'why' && attempt) return coachFact(b, 'illegal', attempt)
  return unknown
}
