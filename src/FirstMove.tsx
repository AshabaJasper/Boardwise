import { phone } from './PhoneInstall'
import { Check } from 'lucide-react'

const keys = [
  ['R', 'Rook', 'Capital R means rook. It’s the castle-shaped piece.'],
  ['d', 'Column d', 'The letters a to h name columns. Follow d up and down.'],
  ['7', 'Row 7', 'The numbers 1 to 8 name rows. Follow 7 across the board.'],
] as const

export type Part = '' | 'R' | 'd' | '7' | 'd7'
export function RookGuide({
  selected,
  complete,
  part,
  setPart,
  minimal = false,
}: {
  selected: boolean
  complete: boolean
  part: Part
  minimal?: boolean
  setPart: (t: Part) => void
}) {
  const key = keys.find((k) => k[0] === part)
  return (
    <section className={minimal ? 'decode-only' : 'rook-guide'}>
      {!minimal && (
        <>
          <div className="guide-title">
            <h2>
              {complete ? (
                <>
                  <Check /> You played Rd7
                </>
              ) : (
                'Your first move'
              )}
            </h2>
          </div>
          <div className="instruction" aria-live="polite">
            <img alt="" width="48" height="48" src="./wr.svg" />
            <div>
              <h3>
                {complete
                  ? 'Three squares in one move.'
                  : selected
                    ? phone
                      ? 'Tap the gold square.'
                      : 'Click the gold square.'
                    : phone
                      ? 'Tap the white rook.'
                      : 'Click the white rook.'}
              </h3>
              <p>
                {complete
                  ? 'Your rook slid from d4 to d7. It can go this far because the path is straight and clear.'
                  : selected
                    ? 'Follow the arrow from d4 to d7. That’s three squares in a straight line.'
                    : 'It’s the piece that looks like a castle.'}
              </p>
            </div>
          </div>
        </>
      )}
      <div className="decode">
        <h3>How to read Rd7</h3>
        <div className="tokens">
          {keys.map(([char, label]) => (
            <button
              key={char}
              data-part={char}
              aria-pressed={part === char}
              onClick={() => setPart(part === char ? '' : char)}
            >
              <b>{char}</b>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {key ? (
            key[2]
          ) : part === 'd7' ? (
            <>
              Column <b>d</b> meets row <b>7</b> on the gold square. That’s <b>d7</b>.
            </>
          ) : (
            <>
              <b>Rd7</b> means “rook to d7.”
            </>
          )}
        </p>
        <button
          className="locate"
          aria-pressed={part === 'd7'}
          onClick={() => setPart(part === 'd7' ? '' : 'd7')}
        >
          {part === 'd7' ? 'Hide the guides' : 'Show me d7'}
        </button>
      </div>
    </section>
  )
}
