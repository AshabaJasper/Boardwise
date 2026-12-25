import { useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronRight, RotateCcw, Shuffle } from 'lucide-react'
import { demos } from './calculationExamples'
import { Stage } from './Stage'
import { useDigits } from './Feedback'
import { PracticeGuide, practiceTrail } from './PracticeGuide'
import { useDesk } from './desk'
import { cue } from './sound'
import { replay, pieceNames } from './academy'
import './calculation.css'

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
  const arrows = wrong ? [] : q?.arrows || (!q ? demo.finish || [moves.at(-1)!] : [])
  return (
    <Stage
      key={at}
      title="Calculation lab"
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
      highlights={wrong ? [wrong] : q ? [from] : []}
      trail={wrong ? practiceTrail(from + wrong, 'again') : practiceTrail(moves.at(-1), 'right', step)}
      arrows={arrows}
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
      <div className="stack bw-practice calc-tour">
        <PracticeGuide
          mood={wrong ? 'again' : step ? 'right' : 'ready'}
          title={
            wrong
              ? 'Look again'
              : !q
                ? 'You looked two moves ahead!'
                : step === 0
                  ? 'What is calculation?'
                  : step === 1
                    ? 'You found it!'
                    : 'Right again!'
          }
          text={wrong ? q.retry : q?.feedback || demo.takeaway}
        />
        <ol className="calc-line" aria-label="Two decisions and a reply">
          {['You move', 'They reply', 'You follow up'].map((label, j) => {
            const m = pieces[j]
            return (
              <li key={label} aria-current={j === step ? 'step' : undefined} className={m ? 'filled' : ''}>
                <span>{m ? <Check size={15} /> : j + 1}</span>
                <strong>{label}</strong>
                {m && (
                  <small>
                    {m.from} <ArrowRight size={13} /> {m.to}
                  </small>
                )}
                {j < 2 && <ChevronRight className="calc-next" />}
              </li>
            )
          })}
        </ol>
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
            <small>Tap a numbered square or press 1 or 2.</small>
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
        {!resume && (
          <div className="calc-settings">
            <small>Or choose your drill</small>
            {controls}
          </div>
        )}
      </div>
    </Stage>
  )
}
