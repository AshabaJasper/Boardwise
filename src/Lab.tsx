import { useEffect, useState } from 'react'
import Plans from './Plans'
import { CircleHelp, Undo2 } from 'lucide-react'
import { CalculationGuide } from './CalculationGuide'
import { nextDrill } from './calculationExamples'
import { explain } from '../tutor.js'
import { useDesk, search, type SearchResult } from './desk'
import { Stage } from './Stage'
import { PracticeGuide, delayedReply, practiceTrail, lastFact } from './PracticeGuide'
import { cue } from './sound'
import { Hints } from './Training'
import { puzzles, importedIds, independentCount, replay, aid, sideName } from './academy'

const choices = [1, 2, 3, 5, 7, 10]
const kinds = { guided: 'Guided', fading: 'Fading hints', frozen: 'Frozen board' }
type Mode = keyof typeof kinds

function score(r: SearchResult) {
  return (
    (r.mate !== undefined ? 'Mate ' + r.mate : r.cp !== undefined ? (r.cp / 100).toFixed(1) : 'No score') +
    ' · White · depth ' +
    r.depth
  )
}

function Compare({
  fen,
  line,
  first,
  onBranch,
}: {
  fen: string
  line: string[]
  first: number
  onBranch: (l: string[]) => void
}) {
  const [result, show] = useState<SearchResult | null>(null)
  const [message, setMessage] = useState('Checking your continuation locally…')
  const prefix = line.slice(0, first < 0 ? line.length : first + 1)
  const current = replay(fen, prefix)
  const ended = current.isCheckmate() || current.isStalemate() || current.isInsufficientMaterial()
  useEffect(() => {
    if (ended) return
    const controller = new AbortController()
    search(fen, prefix, 14, 1200, 20, controller.signal)
      .then(show)
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage('Search unavailable. You can still explore this line in Review.')
      })
    return () => controller.abort()
  }, [fen, line, first])
  if (ended)
    return (
      <p className="success">
        {current.isCheckmate() ? 'Checkmate in your prediction.' : 'Your prediction reaches a draw.'}
      </p>
    )
  if (!result) return <small role="status">{message}</small>
  const pv = result.pv.slice(0, 5)
  return (
    <div className="stack note">
      <small>
        Stockfish after your {first < 0 ? 'line' : 'alternative'} · {score(result)}
      </small>
      <strong>Best reply found · {replay(current.fen(), pv).history().join(' ')}</strong>
      <span>{explain(current.fen(), result.best)}</span>
      <button onClick={() => onBranch([...prefix, ...pv])}>Play through the reply</button>
    </div>
  )
}

export default function Lab() {
  const { p, set } = useDesk()
  return p.planning ? <Plans exit={() => set({ planning: false })} /> : <Drills />
}
function Drills() {
  const { p, set, review } = useDesk()
  const t = p.train.lab || {}
  const [example, showExample] = useState(false)
  const tour = example || (!p.calcExplained && !t.moves?.length && !t.submitted)
  const closeExample = () => {
    showExample(false)
    set({ calcExplained: true })
  }
  const mode: Mode = t.mode || 'guided',
    frozen = mode === 'frozen'
  const length = t.length || Math.ceil((puzzles.find((d) => d.id === t.id)?.moves.length || 3) / 2)
  const options = puzzles.filter((x) => x.moves.length === 2 * length - 1)
  const x =
    options.find((x) => x.id === t.id) ||
    options.reduce((a, b) => ((a.rating ?? Infinity) <= (b.rating ?? Infinity) ? a : b))
  const moves: string[] = t.moves || [],
    i = moves.length,
    current = replay(x.fen, moves)
  const done = !!t.submitted,
    target = x.moves,
    end =
      i === target.length ||
      current.isCheckmate() ||
      current.isStalemate() ||
      current.isInsufficientMaterial()
  const { correct, first } = independentCount(target, moves, t.stopAt ?? Infinity)
  const boardLine = done && t.example ? target : moves
  const auto = !frozen && !done && !end && first < 0 && i % 2 === 1
  const save = (patch: any, extra: any = {}) =>
    set({ train: { ...p.train, lab: { ...t, id: x.id, length, mode, ...patch } }, ...extra })
  function reset(n = length, m = mode, id?: string) {
    const pool = puzzles.filter((d) => d.moves.length === 2 * n - 1)
    const next = id || nextDrill(pool, x.id, [...p.lab, ...(t.recent || []).map((id: string) => ({ id }))]).id
    showExample(false)
    set({
      calcExplained: true,
      train: {
        ...p.train,
        lab: {
          length: n,
          mode: m,
          id: next,
          recent: [...(t.recent || []), x.id].slice(-12),
          ...(next === x.id && (done || t.stopAt != null || t.error) ? { stopAt: 0 } : {}),
        },
      },
    })
  }
  function advance(u: string) {
    save({ moves: [...moves, u], hint: 0, error: '', cursor: undefined, paused: false })
  }
  function submit() {
    cue(first < 0 ? 'complete' : 'step', p.prefs)
    const row = {
      id: x.id,
      at: Date.now(),
      length,
      correct,
      mode,
      assisted: t.stopAt != null,
      evaluation: t.evaluation,
    }
    save({ submitted: true, cursor: first < 0 ? i : first, example: false }, { lab: [...p.lab, row] })
  }
  useEffect(() => {
    if (tour || !auto || t.paused || mode === 'guided') return
    return delayedReply(() => advance(target[i]), 1550)
  }, [tour, mode, auto, x.id, i, t])
  const compare = done || end || (!frozen && first >= 0)
  const hint =
    !compare && !frozen && !auto
      ? aid(
          current.fen(),
          target[i],
          t.hint || 0,
          'Imagine their best check. Which of your forcing moves limits their choices?',
        )
      : null
  const predict = replay(x.fen, moves).history(),
    lesson = replay(x.fen, target).history()
  const shown = done ? replay(x.fen, boardLine.slice(0, t.cursor)) : current
  const position = shown.fen()
  const trail = done
    ? practiceTrail(boardLine[t.cursor - 1], 'ready', t.cursor)
    : frozen || t.error
      ? undefined
      : t.hint
        ? practiceTrail(hint?.arrows[0], 'ready', t.hint)
        : practiceTrail(moves[i - 1], 'ready', i)
  function receiveError(reason: string) {
    cue('retry', p.prefs)
    save({
      error: frozen
        ? 'That move is illegal in the imagined position. Check the order, or undo your last move.'
        : reason,
    })
  }
  const controls = (
    <div className="bw-2">
      <label>
        My decisions
        <select aria-label="My decisions" value={length} onChange={(e) => reset(+e.target.value)}>
          {choices.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        Mode
        <select aria-label="Mode" value={mode} onChange={(e) => reset(length, e.target.value as Mode, x.id)}>
          {Object.entries(kinds).map(([v, label]) => (
            <option value={v} key={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
  if (tour)
    return (
      <CalculationGuide
        controls={controls}
        close={closeExample}
        resume={example || !!t.id}
        plans={() => set({ planning: true })}
      />
    )
  return (
    <Stage
      title="Calculation lab"
      subtitle={kinds[mode] + ' · ' + length + (length === 1 ? ' decision' : ' decisions')}
      fen={x.fen}
      key={x.id + mode}
      moves={boardLine}
      cursor={done ? t.cursor : undefined}
      frozen={frozen && !done}
      onMove={advance}
      flip={x.fen.split(' ')[1] === 'b'}
      locked={done || auto || compare}
      onIllegal={(_, reason) => receiveError(reason)}
      trail={trail}
      arrows={hint?.arrows}
      highlights={hint?.highlights}
      hideMoves={!done}
      onCursor={done ? (j) => save({ cursor: j }) : undefined}
      actions={
        <>
          <button onClick={() => set({ planning: true })}>Quiet plans</button>
          <button onClick={() => reset()}>New drill</button>
        </>
      }
    >
      <div className="stack bw-practice">
        <div className="calc-what">
          <strong>Think one reply ahead</strong>
          <button onClick={() => showExample(true)}>
            <CircleHelp size={16} />
            How to calculate
          </button>
        </div>
        {controls}
        {!done && (
          <small className="calc-mode">
            {frozen
              ? 'Enter both sides from memory. The board stays still until you submit.'
              : mode === 'fading'
                ? 'Hints for your first move only. Replies play automatically.'
                : length === 1
                  ? 'Play one move. Then decide who stands better.'
                  : 'Picture their reply before you reveal it. Then make your next move.'}
          </small>
        )}
        {length === 10 && (
          <label>
            Ten-decision drill
            <select value={x.id} onChange={(e) => reset(length, mode, e.target.value)}>
              {options.map((d, k) => (
                <option value={d.id} key={d.id}>
                  {k + 1} · {d.id}
                </option>
              ))}
            </select>
          </label>
        )}
        {!done ? (
          <>
            <div className="calc-progress">
              <strong>
                {compare
                  ? 'Assess the position'
                  : auto
                    ? 'Their reply'
                    : frozen && i % 2
                      ? 'Their reply'
                      : 'Your move'}
              </strong>
              <small>
                {Math.ceil(i / 2)} of {length} {length === 1 ? 'decision' : 'decisions'}
              </small>
              <div aria-hidden="true">
                {target.map((_, j) => (
                  <i key={j} className={j < i ? 'played' : j === i ? 'now' : ''} />
                ))}
              </div>
            </div>
            {compare ? (
              <>
                <PracticeGuide
                  title={!frozen && first >= 0 ? 'A different candidate' : 'Evaluate the result'}
                  text="Who has the advantage? Choose Level for an even position. Your guess won’t change your score."
                />
                <div className="row">
                  {['White', 'Level', 'Black', 'Unsure'].map((s) => (
                    <button
                      key={s}
                      className={t.evaluation === s ? 'primary' : ''}
                      onClick={() => save({ evaluation: s })}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <button className="primary" disabled={!t.evaluation} onClick={submit}>
                  Submit prediction
                </button>
              </>
            ) : auto ? (
              <>
                <PracticeGuide
                  title="Predict the reply"
                  text={lastFact(current) + ' What would you play as ' + sideName(current.fen()) + '?'}
                />
                {(t.paused || mode === 'guided') && (
                  <button className="primary" onClick={() => advance(target[i])}>
                    Show reply
                  </button>
                )}
              </>
            ) : (
              <>
                {t.error ? (
                  <PracticeGuide mood="again" title="Check the order" text={t.error} />
                ) : hint?.words ? (
                  <PracticeGuide
                    title={t.hint === 4 ? 'Try the revealed move' : 'A hint'}
                    text={hint.words}
                  />
                ) : frozen ? (
                  <PracticeGuide
                    title={'Imagine ' + sideName(current.fen()) + '’s move'}
                    text={
                      i
                        ? 'Keep the pieces in your head. Enter the next move for ' +
                          sideName(current.fen()) +
                          '.'
                        : 'The board stays still. Record both colours by selecting two squares or typing a move.'
                    }
                  />
                ) : (
                  <PracticeGuide
                    title={i ? 'What changed?' : 'You play ' + sideName(current.fen())}
                    text={
                      i
                        ? lastFact(current) + ' Which of your moves leaves fewer replies?'
                        : 'Look for a check, a capture or a threat. Try your idea on the board.'
                    }
                  />
                )}
                {hint && (mode === 'guided' || i === 0) && (
                  <Hints
                    level={t.hint || 0}
                    hint={(n) => {
                      cue('hint', p.prefs)
                      save({ hint: n, error: '', stopAt: t.stopAt ?? Math.floor(i / 2) })
                    }}
                  />
                )}
              </>
            )}
            {i > 0 && (
              <>
                <ol className="prediction-line" aria-label="Recorded half-moves">
                  {moves.map((m, j) => (
                    <li key={j}>{m}</li>
                  ))}
                </ol>
                <button
                  onClick={() =>
                    save({
                      moves: moves.slice(0, frozen || i % 2 ? -1 : -2),
                      hint: 0,
                      error: '',
                      evaluation: '',
                      stopAt: frozen ? t.stopAt : Math.min(t.stopAt ?? Infinity, Math.floor((i - 1) / 2)),
                    })
                  }
                >
                  <Undo2 size={14} /> Undo {frozen ? 'half-move' : 'decision'}
                </button>
              </>
            )}
            <details>
              <summary>How does this drill work?</summary>
              <small>
                Only your moves count. This drill has {length} of yours and {length - 1}{' '}
                {length === 2 ? 'reply' : 'replies'}. See how many of your moves match the example in a row
                without help. Other moves can work too. For a position with several good plans, try Quiet
                plans.
              </small>
            </details>
          </>
        ) : (
          <>
            <PracticeGuide
              title={correct + ' of ' + length + ' unaided'}
              mood={first < 0 ? 'right' : 'ready'}
              text={
                first < 0
                  ? 'You followed the training line. Select either column to replay each move.'
                  : 'First difference at half-move ' +
                    (first + 1) +
                    '. Compare your move with the example. Both may work.'
              }
            />
            <small>
              Consecutive decisions matching the line · Your assessment was {t.evaluation.toLowerCase()}.
            </small>
            {!!t.cursor && <small>{lastFact(shown)}</small>}
            <div className="bw-compare">
              <strong>Yours</strong>
              <strong>Training</strong>
              {lesson.map((s, j) => (
                <div className={'bw-line ' + (j === first ? 'diff' : '')} key={j}>
                  <button
                    className={!t.example && t.cursor === j + 1 ? 'primary' : ''}
                    disabled={!predict[j]}
                    onClick={() => save({ example: false, cursor: j + 1 })}
                  >
                    {predict[j] || '—'}
                  </button>
                  <button
                    className={t.example && t.cursor === j + 1 ? 'primary' : ''}
                    onClick={() => save({ example: true, cursor: j + 1 })}
                  >
                    {s}
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => review(x.fen, boardLine, t.cursor)}>
              Branch from here · {sideName(position)} to move
            </button>
            <Compare
              fen={x.fen}
              line={moves}
              first={first}
              onBranch={(line) => review(x.fen, line, first < 0 ? i : first + 1)}
            />
            <button onClick={() => reset(length, mode, x.id)}>Replay as practice</button>
            <small>
              {importedIds.has(x.id) ? 'Imported puzzle' : 'Based on Lichess puzzle'} {x.id}. This measures
              your prediction streak, separate from engine search depth.
            </small>
          </>
        )}
      </div>
    </Stage>
  )
}
