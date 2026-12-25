import { Crosshair, MoveHorizontal, MoveVertical } from 'lucide-react'

// An example on an empty board gives beginners a movement pattern without
// pointing to the correct square in the exercise. Offsets are from its centre.
const patterns: Record<string, [string, string, (x: number, y: number) => boolean]> = {
  'c01-l01': ['wr', 'Rooks slide straight.', (x, y) => !x || !y],
  'c01-l03': ['wb', 'Bishops slide diagonally.', (x, y) => Math.abs(x) === Math.abs(y)],
  'c01-l04': [
    'wq',
    'Queens slide straight or diagonally.',
    (x, y) => !x || !y || Math.abs(x) === Math.abs(y),
  ],
  'c01-l05': ['wn', 'Knights jump in an L.', (x, y) => Math.abs(x * y) === 2],
  'c01-l06': ['wp', 'A pawn can start with one or two steps.', (x, y) => !x && y < 0],
  'c01-l07': ['wp', 'Pawns capture diagonally ahead.', (x, y) => Math.abs(x) === 1 && y === -1],
  'c01-l08': ['bk', 'Kings step to a safe neighbour.', (x, y) => Math.max(Math.abs(x), Math.abs(y)) === 1],
}
patterns['c01-l02'] = patterns['c01-l01']

export function PiecePattern({ id }: { id: string }) {
  if (!Object.hasOwn(patterns, id)) return null
  const [piece, description, reaches] = patterns[id]
  return (
    <span className="piece-pattern" role="img" aria-label={description} title={description}>
      {Array.from({ length: 25 }, (_, i) => (
        <span key={i}>
          {i === 12 ? (
            <img src={'./' + piece + '.svg'} alt="" />
          ) : (
            reaches((i % 5) - 2, Math.floor(i / 5) - 2) && <i />
          )}
        </span>
      ))}
    </span>
  )
}

const keys = [
  ['R', 'Rook', 'Capital R means rook. Look for the castle-shaped piece.'],
  ['d', 'Column', 'Letters name columns. Follow d up and down.'],
  ['7', 'Row', 'Numbers name rows. Follow 7 across the board.'],
] as const

export type Part = '' | 'R' | 'd' | '7' | 'd7'
export function RookGuide({ part, setPart }: { part: Part; setPart: (t: Part) => void }) {
  const key = keys.find((k) => k[0] === part)
  return (
    <section className="decode-only" aria-label="How to read Rd7">
      <div className="decode">
        <h3>
          <b>Rd7</b> means rook to d7
        </h3>
        <div className="tokens">
          {keys.map(([char, label]) => (
            <button
              key={char}
              data-part={char}
              aria-pressed={part === char}
              onClick={() => setPart(part === char ? '' : char)}
            >
              <b>{char}</b>
              <span>
                {char === 'R' ? (
                  <img src="./wr.svg" alt="" />
                ) : char === 'd' ? (
                  <MoveVertical />
                ) : (
                  <MoveHorizontal />
                )}
                {label}
              </span>
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {key ? key[2] : part === 'd7' ? 'Column d meets row 7 on the gold square.' : null}
        </p>
        <button
          className="locate"
          aria-pressed={part === 'd7'}
          onClick={() => setPart(part === 'd7' ? '' : 'd7')}
        >
          <Crosshair size={16} />
          {part === 'd7' ? 'Hide the guides' : 'Show me d7'}
        </button>
      </div>
    </section>
  )
}
