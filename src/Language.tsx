import React, { useState } from 'react'
import { Chess, type PieceSymbol } from 'chess.js'
import { traceLine } from './trails'

const names: Record<PieceSymbol, string> = {
  p: 'pawn',
  b: 'bishop',
  r: 'rook',
  n: 'knight',
  k: 'king',
  q: 'queen',
}
const identify: Record<PieceSymbol, string> = {
  p: 'Look for the small piece with a round head. A pawn walks straight ahead and takes diagonally. It never moves backwards.',
  n: 'The horse’s head marks a knight. It jumps two squares in one direction and one sideways. Only the landing square needs to be free of your own pieces.',
  b: 'The bishop has a tall hat with a slit. It slides from corner to corner of each square and stays on one colour.',
  r: 'The rook looks like a castle tower. It moves straight along a row or a column until something blocks its path.',
  q: 'Look for the pointed crown. A queen combines the straight paths of a rook and the diagonals of a bishop. It cannot turn a corner in one move.',
  k: 'The cross on top marks the king. It normally moves one square in any direction. It may never step onto a square the other side attacks.',
}

export interface Part {
  text: string
  meaning: string
  focus: string[]
  arrows: string[]
  path: string[]
}
const file = (square: string) => traceLine(square[0] + '1' + square[0] + '8')
const rank = (square: string) => traceLine('a' + square[1] + 'h' + square[1])

export function decodeMove(fen: string, move: string, repeated = false) {
  const board = new Chess(fen)
  const m = board.move(move)
  const who = m.color === 'w' ? 'White' : 'Black'
  const next = m.color === 'w' ? 'Black' : 'White'
  const piece = names[m.piece]
  const castle = m.isKingsideCastle() || m.isQueensideCastle()
  const castleSide = m.isKingsideCastle() ? 'king' : 'queen'
  const checkmate = board.isCheckmate()
  const check = board.inCheck()
  const promotion = m.promotion ? names[m.promotion] : undefined
  const capture = m.captured ? names[m.captured] : undefined
  const ep = m.isEnPassant()
  const capturedOn = ep ? m.to[0] + m.from[1] : m.to
  const parts: Part[] = []
  // The same letter can be a starting file or the destination file. Bind each
  // symbol to its own geometry while parsing, independent of the wording.
  const token = (
    text: string,
    meaning: string,
    focus: string[] = [m.to],
    arrows: string[] = [],
    path = arrows.flatMap(traceLine),
  ) => parts.push({ text, meaning, focus, arrows, path })
  const rookFrom = (m.isKingsideCastle() ? 'h' : 'a') + m.from[1]
  const rookTo = (m.isKingsideCastle() ? 'f' : 'd') + m.from[1]
  const sentence = castle
    ? who +
      ' castled. The king moved from ' +
      m.from +
      ' to ' +
      m.to +
      ' and the rook moved from ' +
      rookFrom +
      ' to ' +
      rookTo +
      '.'
    : who +
      ' moved the ' +
      piece +
      ' from ' +
      m.from +
      ' to ' +
      m.to +
      (capture ? ', taking the ' + capture + ' on ' + capturedOn : '') +
      '.' +
      (promotion ? ' The pawn became a ' + promotion + ' immediately.' : '')
  if (castle) {
    token(
      m.san.replace(/[+#]$/, ''),
      'This is ' +
        castleSide +
        'side castling. The king moves two squares towards its rook, and that rook lands beside it on the other side. Together they use one turn.',
      [m.to, rookTo],
      [m.from + m.to, rookFrom + rookTo],
    )
  } else {
    if (m.piece !== 'p') {
      token(
        m.san[0],
        m.san[0] +
          ' stands for ' +
          piece +
          '.' +
          (m.piece === 'n' ? ' K belongs to the king, so we use N for knight.' : ''),
      )
      const extra = m.san.slice(1).split(m.to)[0].replace(/x$/, '')
      if (extra) {
        const start =
          extra.length === 2 ? 'square ' + extra : /[1-8]/.test(extra) ? 'row ' + extra : 'column ' + extra
        token(
          extra,
          'More than one ' +
            piece +
            ' could reach ' +
            m.to +
            '. This selects the one that started on ' +
            start +
            '.',
          [m.from, m.to],
          [m.from + m.to],
          extra.length === 2 ? [m.from] : /[1-8]/.test(extra) ? rank(m.from) : file(m.from),
        )
      }
    } else if (capture) {
      token(
        m.from[0],
        'A pawn has no capital letter. For a capture, the lowercase letter tells you its starting column. This pawn came from ' +
          m.from +
          '.',
        [m.from],
        [],
        file(m.from),
      )
    }
    if (capture)
      token(
        'x',
        'Read x as “takes”. ' +
          (ep
            ? 'This is en passant, or “in passing”. Your pawn lands on ' +
              m.to +
              ' and removes the pawn beside it on ' +
              capturedOn +
              '.'
            : 'The ' + capture + ' on ' + m.to + ' leaves the board. The ' + piece + ' takes its place.'),
        ep ? [m.to, capturedOn] : [m.to],
        [m.from + m.to],
      )
    token(
      m.to[0],
      (m.piece === 'p' && !capture ? 'No capital letter at the start means a pawn moved. ' : '') +
        'The letter ' +
        m.to[0] +
        ' names the destination column, also called a file. Follow it up and down the board.',
      [m.to],
      [],
      file(m.to),
    )
    token(
      m.to[1],
      'The number ' +
        m.to[1] +
        ' names the destination row, or rank. Where it meets column ' +
        m.to[0] +
        ' is ' +
        m.to +
        '. The address stays the same if you flip the board.',
      [m.to],
      [],
      rank(m.to),
    )
    if (m.promotion)
      token(
        '=' + m.promotion.toUpperCase(),
        'The equals sign marks promotion. The pawn reached the last row and became a ' +
          promotion +
          '. You may choose a queen, rook, bishop or knight.',
      )
  }
  if (check) {
    const king = board.findPiece({ type: 'k', color: board.turn() })[0]
    token(
      checkmate ? '#' : '+',
      checkmate
        ? 'Read # as “checkmate”. The king is attacked. No legal move stops the attack, so the game ends here.'
        : 'Read + as “check”. One or more pieces attack the king.',
      [king],
      board.attackers(king, m.color).map((s) => s + king),
    )
  }
  const turn = checkmate
    ? 'Checkmate. ' + who + ' wins.'
    : board.isStalemate()
      ? 'Stalemate. No legal move remains, but the king is safe. The game is drawn.'
      : board.isInsufficientMaterial()
        ? 'Neither side has enough material to mate. The game is drawn.'
        : repeated
          ? 'This position has appeared three times. A draw can be claimed.'
          : board.isDrawByFiftyMoves()
            ? 'Fifty moves each without a capture or pawn move. A draw can be claimed.'
            : check
              ? next + ' is in check and must make the king safe.'
              : next + ' moves next.'
  return {
    parts,
    sentence,
    turn,
    san: m.san,
    identity: identify[m.piece],
    piece,
    asset: './' + m.color + m.piece + '.svg',
  }
}

type Decoded = ReturnType<typeof decodeMove>
type SelectPart = { onPart?: (part?: Part) => void }
function Explainer({ value, lessonId, onPart }: { value: Decoded; lessonId: string } & SelectPart) {
  const [part, choose] = useState(0)
  return (
    <details onToggle={(e) => onPart?.(e.currentTarget.open ? value.parts[part] : undefined)}>
      <summary>How to read {value.san}</summary>
      <div className="stack" style={{ paddingBlock: '0.4rem' }}>
        <p>
          {value.sentence} {value.turn}
        </p>
        <div>
          <small>
            {value.parts.length === 1
              ? 'The full move is one symbol.'
              : 'Choose a part of the move to see what it means.'}
          </small>
          <div
            className="row"
            role="group"
            aria-label={'Decode ' + value.san}
            style={{ marginTop: 6, gap: 5 }}
          >
            {value.parts.map(({ text }, index) => (
              <button
                type="button"
                key={index}
                aria-pressed={index === part}
                onClick={() => {
                  choose(index)
                  onPart?.(value.parts[index])
                }}
                style={{ minWidth: '2.3rem', fontSize: '1rem' }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="note">
          {value.parts[part].meaning}
        </p>
        <div style={{ display: 'flex', alignItems: 'start', gap: '0.7em' }}>
          <img
            width={38}
            height={38}
            alt={value.piece}
            src={value.asset}
            style={{ background: '#f4ecd8', borderRadius: 8 }}
          />
          <small>{value.identity}</small>
        </div>
        <details open={lessonId === 'c04-l01' || lessonId === 'bw-disambiguation'}>
          <summary>How chess players write moves</summary>
          <div className="stack">
            <small>
              The shorthand for one move is called standard algebraic notation, or SAN. Write the piece first,
              then where it lands. Leave out the starting square unless you need it to tell pieces apart.
            </small>
            <small>
              K = king · Q = queen · R = rook · B = bishop · N = knight. A pawn has no capital letter. For
              example, e4 means a pawn moved to e4.
            </small>
            <small>
              In a game record, 1. e4 e5 means White moves a pawn to e4 and Black replies with a pawn to e5.
              The next pair starts at 2. Three dots before a move mean it is Black’s turn.
            </small>
            {lessonId.startsWith('c04-') && (
              <small>
                A PGN stores a game and its moves. A FEN describes one position, including whose turn it is.
                You can paste either into Review.
              </small>
            )}
          </div>
        </details>
      </div>
    </details>
  )
}

export default function Language({
  lessonId,
  fen,
  move,
  onPart,
  repeated,
}: { lessonId: string; fen: string; move: string; repeated?: boolean } & SelectPart) {
  const value = React.useMemo(() => {
    if (!move) return null
    try {
      return decodeMove(fen, move, repeated)
    } catch {
      return null
    }
  }, [fen, move, repeated])
  return value ? <Explainer key={fen + move} value={value} lessonId={lessonId} onPart={onPart} /> : null
}
