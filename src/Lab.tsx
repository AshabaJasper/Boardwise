import { useEffect, useState } from 'react'
import Plans from './Plans'
import { Undo2 } from 'lucide-react'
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
  const mode: Mode = t.mode || 'guided',
    frozen = mode === 'frozen'
  const length = t.length || Math.ceil((puzzles.find((d) => d.id === t.id)?.moves.length || 1) / 2)
  const options = puzzles.filter((x) => x.moves.length === 2 * length - 1)
  const x = options.find((x) => x.id === t.id) || options[0]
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
    const pool = puzzles.filter((d) => d.moves.length === 2 * n - 1 && d.id !== x.id)
    const next = id || pool[Math.floor(Math.random() * pool.length)].id
    set({
      train: {
        ...p.train,
        lab: {
          length: n,
          mode: m,
          id: next,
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
    if (!auto || t.paused) return
    return delayedReply(() => advance(target[i]), 1550)
  }, [auto, x.id, i, t])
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
            <select
              aria-label="Mode"
              value={mode}
              onChange={(e) => reset(length, e.target.value as Mode, x.id)}
            >
              {Object.entries(kinds).map(([v, label]) => (
                <option value={v} key={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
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
            <small>
              {sideName(x.fen)} starts · {Math.ceil(i / 2)} of {length} decisions · {i} of {target.length}{' '}
              half-moves
            </small>
            {compare ? (
              <>
                <PracticeGuide
                  title={!frozen && first >= 0 ? 'A different candidate' : 'Evaluate the result'}
                  text="Who stands better after your last move? Count the pieces, then compare the kings’ safety."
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
                  text={lastFact(current) + ' Imagine the reply before it appears.'}
                />
                {t.paused && (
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
                    title="Compare two candidates"
                    text={
                      i
                        ? lastFact(current) + ' Which of your moves leaves fewer replies?'
                        : 'Imagine two possible moves and a reply to each. Play the one you prefer.'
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
              <summary>How are decisions counted?</summary>
              <small>
                One half-move is one side’s turn. A pair is two turns. Here you make {length} decision
                {length === 1 ? '' : 's'} with {length - 1} replies in between. A quiet position may only need
                a short comparison.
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
