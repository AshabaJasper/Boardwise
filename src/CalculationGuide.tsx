import type { Color, Move } from 'chess.js'
import { useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronRight, MoveRight, CornerDownLeft, RotateCcw, Shuffle } from 'lucide-react'
import { demos, exampleCue } from './calculationExamples'
import { Stage } from './Stage'
import { useDigits } from './Feedback'
import { PracticeGuide } from './PracticeGuide'
import { useDesk } from './desk'
import { cue } from './sound'
import { replay, pieceNames } from './academy'
import './calculation.css'

// The strip only receives moves already played. Frozen drills pass just
// their count, so the strip can’t expose a piece or a destination.
export function CalculationSteps({
  first,
  played,
  length,
  moves,
}: {
  first: Color
  played: number
  length: number
  moves?: Move[]
}) {
  // Show a rolling pair of decisions with the opponent’s reply between.
  const count = Math.min(3, length)
  const start = Math.min(length - count, Math.max(0, 2 * Math.floor((played - 1) / 2)))
  return (
    <ol className="calc-line" aria-label="Move order">
      {Array.from({ length: count }, (_, index) => {
        const j = start + index
        const reply = j % 2 === 1
        const white = (first === 'w') !== reply
        const color = white ? 'White' : 'Black'
        const m = moves?.[j]
        const label = reply
          ? 'Their reply'
          : length > 3
            ? 'You · ' + (1 + j / 2)
            : j
              ? 'Follow-up'
              : 'Your move'
        return (
          <li
            key={j}
            aria-current={j === played ? 'step' : undefined}
            className={j < played ? 'filled' : ''}
            data-turn={reply ? 'reply' : 'you'}
          >
            <strong>
              {j < played ? <Check /> : reply ? <CornerDownLeft /> : <MoveRight />}
              {label}
            </strong>
            <span>
              {m ? (
                <>
                  <img src={'./' + m.color + m.piece + '.svg'} alt={color + ' ' + pieceNames[m.piece]} />
                  {m.from}
                  <ArrowRight />
                  {m.to}
                  {m.promotion && '=' + m.promotion.toUpperCase()}
                </>
              ) : (
                <>
                  <i className={white ? 'white' : 'black'} />
                  {color}
                </>
              )}
            </span>
            {index < count - 1 && <ChevronRight className="calc-next" />}
          </li>
        )
      })}
    </ol>
  )
}

export function CalculationGuide({
  controls,
  close,
  resume,
  plans,
}: {
  controls: ReactNode
  close: () => void
  resume: boolean
  plans: () => void
}) {
  const { p } = useDesk()
  const [at, setAt] = useState(0)
  const [step, advance] = useState(0)
  const [wrong, miss] = useState('')
  const [hover, over] = useState('')
  const demo = demos[at]
  const moves = demo.steps.slice(0, step).map((q) => q.move)
  const q = demo.steps[step]
  const from = q?.move.slice(0, 2)
  const board = replay(demo.fen, moves)
  const pieces = board.history({ verbose: true })
  const active = q && board.get(from as import('chess.js').Square)
  function answer(square: string) {
    if (!q?.squares.includes(square)) return
    over('')
    if (square !== q.move.slice(2, 4)) {
      miss(square)
      cue('retry', p.prefs)
      return
    }
    miss('')
    cue(step === 2 ? 'complete' : 'success', p.prefs)
    advance(step + 1)
  }
  useDigits(q ? 2 : 0, (n) => answer(q.squares[n]))
  function open(n: number) {
    miss('')
    over('')
    advance(0)
    setAt(n)
    cue('step', p.prefs)
  }
  const illustration = exampleCue(demo, step, wrong)
  return (
    <Stage
      key={at}
      title="Think Ahead"
      subtitle={'Look ahead · ' + demo.title}
      actions={<button onClick={plans}>Quiet plans</button>}
      fen={demo.fen}
      moves={moves}
      locked
      inlineAsk
      isLesson
      choiceMode
      hideMoves
      flip={demo.fen.split(' ')[1] === 'b'}
      panelView={at + '-' + step + '-' + wrong}
      highlights={illustration.highlights}
      trail={illustration.trail}
      arrows={illustration.arrows}
      pins={q?.squares.map((square, i) => ({
        square,
        number: i + 1,
        state: square === wrong ? 'again' : undefined,
      }))}
      onHoverSquare={over}
      hoverSquare={hover}
      onSquare={(s) => {
        answer(s)
        return true
      }}
    >
      <div className="stack bw-practice calc-tour calc-panel" data-turn={step === 1 ? 'reply' : 'you'}>
        <PracticeGuide
          mood={wrong ? 'again' : step ? 'right' : 'ready'}
          title={
            wrong
              ? 'Look again'
              : !q
                ? 'You looked two moves ahead!'
                : step === 0
                  ? 'What will they play next?'
                  : step === 1
                    ? 'Think like your opponent'
                    : 'Your turn again'
          }
          text={illustration.text}
        />
        <CalculationSteps
          first={pieces[0]?.color ?? board.turn()}
          played={step}
          length={demo.steps.length}
          moves={pieces}
        />
        {q && active ? (
          <section key={step} className="calc-choice">
            <h2>
              <img alt={pieceNames[active.type]} src={'./' + active.color + active.type + '.svg'} />
              {q.ask}
            </h2>
            <div>
              {q.squares.map((square, i) => (
                <button
                  key={square}
                  className={wrong === square ? 'danger' : hover === square ? 'active' : ''}
                  aria-label={'Option ' + (i + 1) + ', ' + square}
                  onPointerEnter={() => over(square)}
                  onPointerLeave={() => over('')}
                  onFocus={() => over(square)}
                  onBlur={() => over('')}
                  onClick={() => answer(square)}
                >
                  <span>{i + 1}</span>
                  {square}
                </button>
              ))}
            </div>
            <small>Tap a square or press 1 or 2.</small>
          </section>
        ) : (
          <div className="calc-extra">
            <button onClick={() => open(at)}>
              <RotateCcw /> Replay
            </button>
            <button onClick={() => open((at + 1) % demos.length)}>
              <Shuffle /> Another example
            </button>
          </div>
        )}
        <button className={q ? 'link' : 'primary'} onClick={close}>
          {resume ? 'Back to my drill' : q ? 'Skip to drills' : 'Start a drill'} <ArrowRight size={17} />
        </button>
        {!resume && <div className="calc-settings">{controls}</div>}
      </div>
    </Stage>
  )
}
