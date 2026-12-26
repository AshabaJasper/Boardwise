import { LineProgress } from './LineProgress'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Plans from './Plans'
import { ArrowRight, CircleHelp, Undo2 } from 'lucide-react'
import { CalculationGuide } from './CalculationGuide'
import { nextDrill } from './calculationExamples'
import { checkMove, checkPrediction, type Solution } from './solutions'
import {
  predictionGrade,
  undoPrediction,
  comparisonText,
  candidateCue,
  activeTarget,
} from './calculationLine'
import { hintCue, positionCue, retryCue } from './practiceCues'
import { useDesk, search, type SearchResult } from './desk'
import { Stage } from './Stage'
import { PracticeGuide, delayedReply } from './PracticeGuide'
import { cue } from './sound'
import { Hints } from './Training'
import { puzzles, puzzleById, importedIds, replay, sideName } from './academy'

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
  previewing,
  preview,
  onBranch,
}: {
  fen: string
  line: string[]
  previewing: boolean
  preview: (move?: string) => void
  onBranch: (l: string[]) => void
}) {
  const [result, show] = useState<SearchResult | null>(null)
  const [message, setMessage] = useState('Checking your continuation locally…')
  const current = replay(fen, line)
  const ended = current.isGameOver()
  useEffect(() => {
    if (ended) return
    const controller = new AbortController()
    search(fen, line, 14, 1200, 20, controller.signal)
      .then(show)
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage('Search unavailable. You can still explore this line in Review.')
      })
    return () => controller.abort()
  }, [fen, line.join(' '), ended])
  if (ended) return null
  if (!result) return <small role="status">{message}</small>
  const pv = result.pv[0] === result.best ? result.pv.slice(0, 5) : [result.best]
  return (
    <div className="stack note">
      <details>
        <summary>Engine details</summary>
        <small>Stockfish · {score(result)}</small>
      </details>
      <strong>Best reply found · {replay(current.fen(), pv).history().join(' ')}</strong>
      <button aria-pressed={previewing} onClick={() => preview(previewing ? undefined : result.best)}>
        {previewing ? 'Hide reply arrow' : 'Show reply arrow'}
      </button>
      <button onClick={() => onBranch([...line, ...pv])}>Play through the reply</button>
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
  const active = puzzleById(t.id)
  const length = t.length || Math.ceil((active?.moves.length || 3) / 2)
  const options = useMemo(
    () => puzzles.filter((x) => x.moves.length === 2 * length - 1),
    [length, puzzles.length],
  )
  const x = useMemo(
    () =>
      active?.moves.length === 2 * length - 1
        ? active
        : options.reduce((a, b) => ((a.rating ?? Infinity) <= (b.rating ?? Infinity) ? a : b)),
    [active, length, options],
  )
  const moves: string[] = t.moves || []
  const i = moves.length
  const current = useMemo(() => replay(x.fen, moves), [x, t.moves])
  const done = !!t.submitted
  const target = activeTarget(t.line || x.moves, moves, current)
  const end = i >= target.length || current.isGameOver()
  const grade = predictionGrade(x.moves, moves, target, t.stopAt)
  const boardLine = done && t.example ? x.moves : moves
  const cursor = done ? Math.min(t.cursor ?? boardLine.length, boardLine.length) : i
  const prefix = boardLine.slice(0, cursor)
  const key = x.id + '|' + prefix.join(' ')
  const shown = useMemo(
    () => (cursor === i && boardLine === moves ? current : replay(x.fen, prefix)),
    [key, current],
  )
  const [inspect, inspecting] = useState(false)
  const [preview, suggest] = useState<{ key: string; move: string }>()
  const [request, checking] = useState<{ source: unknown; move: string }>()
  // An in-flight comparison belongs to one exact saved prediction. A reset,
  // undo or sync must not draw its candidate over a different position.
  const pending = request && request.source === p.train.lab && !tour ? request.move : ''
  const controller = useRef<AbortController | null>(null)
  const auto = !frozen && !done && !end && grade.first < 0 && i % 2 === 1
  const save = (patch: any, extra: any = {}) =>
    set({ train: { ...p.train, lab: { ...t, id: x.id, length, mode, ...patch } }, ...extra })
  useLayoutEffect(() => {
    checking(undefined)
    return () => controller.current?.abort()
  }, [p.train.lab, tour])
  const seek = (cursor: number, example = t.example) => {
    suggest(undefined)
    save({ cursor, example })
  }
  function reset(n = length, m = mode, id?: string) {
    const pool = puzzles.filter((d) => d.moves.length === 2 * n - 1)
    const next = id || nextDrill(pool, x.id, [...p.lab, ...(t.recent || []).map((id: string) => ({ id }))]).id
    showExample(false)
    suggest(undefined)
    inspecting(false)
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
  function verify(
    candidate: string,
    run: (signal: AbortSignal) => Solution | Promise<Solution>,
    apply: (result: Solution) => void,
  ) {
    if (pending) return
    controller.current?.abort()
    const c = new AbortController()
    controller.current = c
    const result = run(c.signal)
    if (!(result instanceof Promise)) return apply(result)
    checking({ source: p.train.lab, move: candidate })
    const finish = (answer: Solution) => {
      if (c.signal.aborted) return
      checking(undefined)
      apply(answer)
    }
    result.then(finish, () => finish({ kind: 'unverified', line: target }))
  }
  function advance(u: string) {
    const patch = { moves: [...moves, u], hint: 0, error: '', attempt: '', cursor: undefined, paused: false }
    // Frozen play records both sides from memory. Do not grade or start
    // analysing a variation until the learner submits the whole prediction.
    if (frozen || u === target[i]) return save(patch)
    verify(
      u,
      (signal) => checkMove(x.fen, target, moves, u, signal),
      ({ kind, line }) => {
        save({ ...patch, line: line === x.moves ? undefined : line, verdict: kind })
      },
    )
  }
  function submit() {
    const record = ({ kind, line }: Solution) => {
      const result = predictionGrade(x.moves, moves, line, t.stopAt)
      cue(result.accepted ? 'complete' : 'step', p.prefs)
      const row = {
        id: x.id,
        at: Date.now(),
        length,
        ...(result.length !== length ? { actualLength: result.length } : {}),
        correct: result.correct,
        ...(kind === 'unverified' ? { unverified: true } : {}),
        mode,
        assisted: t.stopAt != null,
        evaluation: t.evaluation,
      }
      save(
        {
          submitted: true,
          cursor: result.cursor,
          example: false,
          verdict: kind,
          line: line.some((u, j) => u !== x.moves[j]) ? line : undefined,
        },
        { lab: [...p.lab, row] },
      )
    }
    if ((frozen || !t.verdict) && grade.first >= 0) {
      verify('prediction', (signal) => checkPrediction(x.fen, x.moves, moves, signal), record)
    } else
      record({
        kind: grade.alternative && current.isCheckmate() ? 'mate' : t.verdict || 'line',
        line: target,
      })
  }
  useEffect(() => {
    if (tour || inspect || !auto || t.paused || mode === 'guided') return
    return delayedReply(() => advance(target[i]), 1550)
  }, [tour, inspect, mode, auto, x.id, i, t])
  const compare = done || end || (!frozen && grade.first >= 0)
  const hints = !compare && !frozen && !auto && (mode === 'guided' || i === 0)
  const predict = useMemo(() => current.history(), [current])
  const lesson = useMemo(() => (done ? replay(x.fen, x.moves).history() : []), [x, done])
  const position = shown.fen()
  const suggestion = done && preview?.key === key ? preview.move : undefined
  const diagram = useMemo(() => {
    if (frozen && !done) return undefined
    if (suggestion) return candidateCue(shown, suggestion)
    if (pending && pending !== 'prediction') return candidateCue(shown, pending)
    if (!done && t.error) return retryCue(shown, t.attempt, t.error)
    if (hints && t.hint) return hintCue(shown, target[i], t.hint)
    return positionCue(shown)
  }, [frozen, done, suggestion, pending, shown, t.error, t.attempt, hints, t.hint, target[i]])
  function receiveError(u: string, reason: string) {
    cue('retry', p.prefs)
    save({
      attempt: frozen ? '' : u,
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
      subtitle="Think one reply ahead"
      fen={x.fen}
      key={x.id + mode}
      moves={boardLine}
      cursor={cursor}
      isLesson
      panelView={[key, t.hint, t.error, t.example, done, pending, suggestion].join('-')}
      onInspect={inspecting}
      frozen={frozen && !done}
      onMove={advance}
      flip={x.fen.split(' ')[1] === 'b'}
      locked={!!pending || done || auto || compare}
      onIllegal={receiveError}
      onSelection={(s) => {
        if (s && t.error) save({ error: '', attempt: '' })
      }}
      trail={diagram?.trail}
      arrows={diagram?.arrows}
      highlights={diagram?.highlights}
      lessonMove={diagram?.lessonMove}
      retrySquare={diagram?.retrySquare}
      hideMoves={!done}
      onCursor={done ? (j) => seek(j) : undefined}
      actions={
        <>
          <button onClick={() => set({ planning: true })}>Quiet plans</button>
          <button onClick={() => reset()}>New drill</button>
        </>
      }
    >
      <div className="stack bw-practice">
        {controls}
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
            <LineProgress value={i} length={target.length} label="Prediction progress" />
            {pending ? (
              <PracticeGuide
                title="Checking your line"
                text={frozen ? 'Comparing both sides of your prediction.' : diagram!.text}
              />
            ) : compare ? (
              <>
                <PracticeGuide
                  title={!frozen && grade.first >= 0 ? 'A different candidate' : 'Evaluate the result'}
                  text={(diagram ? diagram.text + ' ' : '') + 'Who stands better? Pick Level if it’s even.'}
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
                  text={diagram!.text + ' What would you play as ' + sideName(current.fen()) + '?'}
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
                ) : hints && t.hint ? (
                  <PracticeGuide
                    title={t.hint === 4 ? 'Try the revealed move' : 'A hint'}
                    text={diagram!.text}
                  />
                ) : frozen ? (
                  <PracticeGuide
                    title={'Imagine ' + sideName(current.fen()) + '’s move'}
                    text={
                      i
                        ? 'Picture the board before moving.'
                        : 'The board stays still. Enter both sides from memory.'
                    }
                  />
                ) : (
                  <PracticeGuide
                    title={i ? 'What changed?' : 'You play ' + sideName(current.fen())}
                    text={diagram!.text}
                  />
                )}
                {hints && (
                  <Hints
                    level={t.hint || 0}
                    hint={(n) => {
                      cue('hint', p.prefs)
                      save({ hint: n, error: '', attempt: '', stopAt: t.stopAt ?? Math.floor(i / 2) })
                    }}
                  />
                )}
              </>
            )}
            {i > 0 && (
              <>
                {frozen && (
                  <details>
                    <summary>My line</summary>
                    <ol className="prediction-line" aria-label="Recorded moves">
                      {moves.map((m, j) => (
                        <li key={j}>
                          {m.slice(0, 2)} <ArrowRight size={14} /> {m.slice(2, 4)}
                          {m[4] ? '=' + m[4].toUpperCase() : ''}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                <button
                  onClick={() =>
                    save({
                      ...undoPrediction(x.moves, moves, target, frozen),
                      attempt: '',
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
            <div className="drill-help">
              <button onClick={() => showExample(true)}>
                <CircleHelp size={16} /> How to calculate
              </button>
              <small>
                {mode === 'guided'
                  ? 'Reveal each reply'
                  : frozen
                    ? 'Both sides from memory'
                    : 'Automatic replies'}
              </small>
            </div>
          </>
        ) : (
          <>
            <button className="link" onClick={() => showExample(true)}>
              <CircleHelp size={16} /> How to calculate
            </button>
            <PracticeGuide
              title={
                suggestion
                  ? 'Stockfish reply'
                  : t.verdict === 'unverified'
                    ? 'Unverified · excluded from score'
                    : grade.correct + ' of ' + grade.length + ' unaided'
              }
              mood={!suggestion && grade.accepted ? 'right' : 'ready'}
              text={
                suggestion
                  ? diagram!.text
                  : comparisonText(grade, shown, !!t.example) +
                    ' · ' +
                    (cursor || shown.isCheck()
                      ? diagram!.text
                      : 'Starting position. Pick a move to replay it.')
              }
            />
            <small>Your assessment · {t.evaluation}</small>
            <div className="bw-compare">
              <strong>Yours</strong>
              <strong>Training</strong>
              {lesson.map((s, j) => (
                <div
                  className={'bw-line ' + (j === grade.first && t.verdict !== 'unverified' ? 'diff' : '')}
                  key={j}
                >
                  <button
                    className={!t.example && cursor === j + 1 ? 'primary' : ''}
                    disabled={!predict[j]}
                    onClick={() => seek(j + 1, false)}
                  >
                    {predict[j] || '—'}
                  </button>
                  <button
                    className={t.example && cursor === j + 1 ? 'primary' : ''}
                    onClick={() => seek(j + 1, true)}
                  >
                    {s}
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => review(x.fen, boardLine, cursor)}>
              {shown.isGameOver()
                ? 'Review this position'
                : 'Branch from here · ' + sideName(position) + ' to move'}
            </button>
            <Compare
              key={key}
              fen={x.fen}
              line={prefix}
              previewing={!!suggestion}
              preview={(move) => suggest(move ? { key, move } : undefined)}
              onBranch={(line) => review(x.fen, line, cursor)}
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
