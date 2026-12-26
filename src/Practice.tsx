import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { ArrowRight, Filter as FilterIcon, RotateCcw, Shuffle, Flag } from 'lucide-react'
import { illegal } from '../tutor.js'
import { checkMove, type Solution } from './solutions'
import { positionCue, hintCue, retryCue } from './practiceCues'
import { lessonFilm } from './lessonFilm'
import { useDesk } from './desk'
import { Stage } from './Stage'
import { PracticeGuide, delayedReply } from './PracticeGuide'
import { cue } from './sound'
import { Hints } from './Training'
import { PuzzleMeter, PuzzleShelf } from './PuzzleShelf'
import { pickPuzzle, puzzleSets, rememberPuzzles, signature } from './puzzleMix'
import {
  puzzles,
  puzzleById,
  importedIds,
  record,
  canEarn,
  candidates,
  matchingPuzzles,
  replay,
  readable,
  sideName,
  type Puzzle,
  type Filter,
  type Attempt,
} from './academy'
export { default as Lab } from './Lab'
export { default as Study } from './Study'

const noMoves: string[] = []
function PuzzleFilters({
  filter,
  apply,
  close,
  count,
}: {
  filter: Filter
  apply: (f: Filter) => void
  close: () => void
  count: number
}) {
  const [f, update] = useState<Filter>(filter)
  const { p } = useDesk()
  const themes = useMemo(() => [...new Set(puzzles.flatMap((x) => x.themes))].sort(), [])
  const matches = matchingPuzzles(f, p.attempts, p.retries).length
  const Field = ({ name, title, list }: { name: keyof Filter; title: string; list: string[][] }) => (
    <label>
      {title}
      <select value={f[name] || ''} onChange={(e) => update({ ...f, [name]: e.target.value })}>
        {list.map(([value, text]) => (
          <option key={value} value={value}>
            {text || value}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <div className="stack puzzle-filters">
      <div className="row">
        <h2>Choose practice</h2>
        <button className="link" onClick={() => update({})}>
          Reset filters
        </button>
        <button onClick={close}>Back</button>
      </div>
      {f.pack && f.pack !== 'mixed' && (
        <button onClick={() => update({ ...f, pack: undefined })}>
          Clear set · {puzzleSets[f.pack].name}
        </button>
      )}
      <Field
        name="queue"
        title="Selection"
        list={[
          ['', 'Adaptive'],
          ['Random'],
          ['My mistakes'],
          ['Due now'],
          ['Personal', 'From Review · ' + count],
        ]}
      />
      <Field
        name="theme"
        title="Theme"
        list={[['', 'Mixed · hidden'], ...themes.map((t) => [t, readable(t)])]}
      />
      <Field
        name="size"
        title="Goal"
        list={[
          ['', 'All lengths'],
          ['mateIn1', 'Mate in one'],
          ['mateIn2', 'Mate in two'],
          ['mateIn3', 'Mate in three'],
          ['mateIn4', 'Mate in four'],
          ['mateIn5', 'Mate in five'],
          ['mateIn6', 'Mate in six'],
          ['long', '4+ decisions'],
        ]}
      />
      <Field
        name="side"
        title="Play as"
        list={[
          ['', 'Either side'],
          ['w', 'White'],
          ['b', 'Black'],
        ]}
      />
      <div className="bw-2">
        <label>
          Min difficulty
          <input
            type="number"
            min="0"
            max="4000"
            value={f.min ?? 0}
            onChange={(e) => update({ ...f, min: +e.target.value })}
          />
        </label>
        <label>
          Max difficulty
          <input
            type="number"
            min="1"
            max="4000"
            value={f.max ?? 4000}
            onChange={(e) => update({ ...f, max: +e.target.value })}
          />
        </label>
      </div>
      <small role="status">
        {matches === 0
          ? 'No matches. Widen your filters or choose another set.'
          : matches.toLocaleString('en-US') + (matches === 1 ? ' matching position' : ' matching positions')}
      </small>
      <button className="primary" disabled={!matches} onClick={() => apply(f)}>
        Start practice
      </button>
      <details>
        <summary>How puzzle selection works</summary>
        <small>
          Adaptive mixes colours, skills and difficulty as you play. Ratings measure puzzle difficulty. Mixed
          hides the theme until you finish. Misses return in 20 minutes, new solves in 90. Independent recalls
          extend the gap to 1, 3, 7, 14 and 30 days.
        </small>
      </details>
    </div>
  )
}

export function Puzzles() {
  const { p, set, play, review, go } = useDesk()
  const [filters, show] = useState(false)
  const t = p.train.puzzles || {}
  const f: Filter = { theme: t.theme, ...t.filter }
  const item = useMemo(
    () => (t.id ? puzzleById(t.id, p.retries) : candidates(f, p.attempts, p.retries)[0]),
    [t.filter, t.theme, p.attempts, p.retries, t.id],
  )
  const x = item || puzzles[0],
    tags = x.themes || ['personal']
  const moves: string[] = item ? t.moves || noMoves : noMoves,
    i = moves.length,
    cursor = item ? (t.cursor ?? i) : 0
  const target: string[] = t.line || x.moves
  const current = useMemo(() => replay(x.fen, moves), [x.fen, moves])
  const pos = current.fen()
  const complete = i >= target.length || current.isGameOver()
  const auto = !!(i % 2) && !complete
  const alternative = moves.some((u, j) => u !== x.moves[j])
  const [inspecting, inspect] = useState(false)
  const [effect, showEffect] = useState(false)
  const [requesting, wait] = useState<{ source: unknown; u: string }>()
  const pending = requesting && requesting.source === p.train.puzzles && !filters ? requesting.u : ''
  const check = useRef<AbortController | null>(null)
  // A result for one board must never be applied over a newer sync, filter or retry.
  useLayoutEffect(() => {
    wait(undefined)
    showEffect(false)
    return () => {
      check.current?.abort()
      check.current = null
    }
  }, [x.id, p.train.puzzles, filters])
  const save = (v: any, extra: any = {}) =>
    set({ train: { ...p.train, puzzles: { ...t, id: x.id, ...v } }, ...extra })
  const log = (outcome: Attempt['outcome']) => [
    ...p.attempts,
    record(p.attempts, 'puzzle', x.id, tags, outcome),
  ]
  const skip = (): any =>
    !item || complete || t.missed || t.helped
      ? {}
      : { attempts: log(t.revealed ? 'revealed' : t.helped ? 'hinted' : 'skipped') }
  function fresh(filter: Filter = f, action: 'next' | 'random' | 'choose' = 'next') {
    const history = rememberPuzzles(p.train.puzzleHistory, item?.id)
    const shuffle =
      action === 'random' ||
      filter.queue === 'Random' ||
      filter.queue === 'Personal' ||
      filter.queue === 'My mistakes'
    const scope = action === 'random' && !filter.queue ? { ...filter, queue: 'Random' } : filter
    const all = candidates(scope, p.attempts, p.retries, item?.id, history)
    const next = pickPuzzle(all, shuffle, history)
    if (!next && action !== 'choose' && item) {
      save({ empty: true })
      show(true)
      return
    }
    // A single match may be the visible puzzle. Reapplying the same filter
    // should keep that exact position and its hint status.
    if (!next && item && matchingPuzzles(scope, p.attempts, p.retries).some((q) => q.id === item.id)) {
      save({ filter, theme: undefined, empty: false })
      show(false)
      return
    }
    if (!next) {
      show(true)
      return
    }
    set({
      train: {
        ...p.train,
        puzzles: { id: next.id, filter },
        puzzleHistory: rememberPuzzles(history, next.id),
      },
      ...(action === 'choose' && !i ? {} : skip()),
    })
    show(false)
  }
  function miss(u: string, feedback: string, unknown = false) {
    if (!unknown) cue('retry', p.prefs)
    save(
      { missed: !!t.missed || !unknown, feedback, attempt: u, unverified: unknown, lines: [] },
      unknown || t.missed || t.helped ? {} : { attempts: log('incorrect') },
    )
  }
  function commit(u: string, result: Solution) {
    if (result.kind === 'unverified')
      return miss(u, 'I couldn’t verify that move. Explore it in Review or try another move.', true)
    if (result.kind === 'different') return miss(u, 'Legal, outside this line. What else can you try?')
    const end = i + 1 === result.line.length
    if (!auto) cue(end ? 'complete' : 'success', p.prefs)
    const outcome: Attempt['outcome'] = t.revealed
      ? 'revealed'
      : t.helped
        ? 'hinted'
        : t.missed || t.practice || !canEarn(p.attempts, x.id)
          ? 'incorrect'
          : 'independent'
    const extra = end && outcome === 'independent' ? { attempts: log(outcome) } : {}
    const changed = alternative || u !== x.moves[i]
    save(
      {
        moves: [...moves, u],
        line: changed ? result.line : undefined,
        alternative: changed,
        cursor: i + 1,
        paused: false,
        hint: 0,
        feedback: '',
        attempt: '',
        unverified: false,
        lines: [],
        outcome,
        why: undefined,
        earlier: undefined,
      },
      extra,
    )
  }
  function advance(u: string) {
    if (complete || cursor !== i || check.current) return
    const request = new AbortController()
    const result = checkMove(x.fen, target, moves, u, request.signal)
    if (!(result instanceof Promise)) return commit(u, result)
    check.current = request
    wait({ source: p.train.puzzles, u })
    const finish = (verdict: Solution) => {
      if (request.signal.aborted) return
      check.current = null
      wait(undefined)
      commit(u, verdict)
    }
    void result.then(finish, () => finish({ kind: 'unverified', line: target }))
  }
  useEffect(() => {
    if (!item || !auto || filters || cursor !== i || t.paused || inspecting || pending) return
    return delayedReply(() => advance(target[i]), 1950)
  }, [item?.id, auto, filters, cursor, i, t, inspecting, pending])
  const skill = signature(x)
  const theme = skill === 'mixed' || alternative ? undefined : skill
  const pack = f.pack && puzzleSets[f.pack]
  const shelf = <PuzzleShelf filter={f} choose={(pack) => fresh({ pack }, 'choose')} />
  const visible = useMemo(
    () => (cursor === i ? current : replay(x.fen, moves.slice(0, cursor))),
    [cursor, current],
  )
  const view = useMemo(() => {
    if (pending || filters || !item) return undefined
    if (cursor !== i) return positionCue(visible)
    if (complete || auto) return positionCue(visible, complete)
    if (t.attempt && t.feedback) {
      const u = t.attempt
      const reason = t.unverified
        ? 'I couldn’t verify this move locally. You can explore it or try another move.'
        : legal(pos, u)
          ? 'Legal, outside this line. What else can you try?'
          : illegal(pos, u.slice(0, 2), u.slice(2, 4))
      return retryCue(current, u, reason)
    }
    if (t.hint) return hintCue(current, target[i], t.hint)
    return positionCue(current, false, pack?.prompt || puzzleSets.mixed.prompt)
  }, [
    visible,
    pending,
    filters,
    item,
    cursor,
    i,
    complete,
    auto,
    t.attempt,
    t.feedback,
    t.hint,
    t.unverified,
    pack,
    target,
  ])
  const scene = useMemo(() => {
    const last = complete && effect && cursor === i && !filters && current.history({ verbose: true }).at(-1)
    return last ? lessonFilm(last, current)[2] : undefined
  }, [complete, effect, current, cursor, i, filters])
  function hint(hint: number) {
    cue('hint', p.prefs)
    save(
      {
        hint,
        helped: true,
        unverified: false,
        revealed: t.revealed || hint === 4,
        feedback: '',
        lines: [],
        attempt: '',
      },
      hint === 4 && !t.revealed
        ? { attempts: log('revealed') }
        : !t.helped
          ? { attempts: log('hinted') }
          : {},
    )
  }
  return (
    <Stage
      key={x.id}
      isLesson
      onInspect={inspect}
      inlineAsk={filters || !item || !!pending}
      title="Puzzles"
      subtitle={
        (f.queue || 'Adaptive') + ' · ' + (f.theme ? readable(f.theme) : pack?.name || 'Mixed practice')
      }
      panelView={[filters, t.hint, t.attempt, effect, pending].join('|')}
      actions={
        <>
          <button className="primary" onClick={() => go('puzzles', { arenaOpen: true })}>
            Challenge room
          </button>
          <button onClick={() => show(!filters)}>
            <FilterIcon size={15} />
            Filters
          </button>
        </>
      }
      fen={x.fen}
      moves={moves}
      cursor={cursor}
      onCursor={filters || !item || pending ? undefined : (j) => save({ cursor: j })}
      onMove={advance}
      onSelection={(square) => {
        if (square && t.feedback) save({ feedback: '', attempt: '', unverified: false })
      }}
      onIllegal={(u, r) => miss(u, r)}
      locked={!item || filters || auto || complete || !!pending || i !== cursor}
      flip={x.fen.split(' ')[1] === 'b'}
      arrows={scene?.arrows || view?.arrows}
      highlights={scene?.focus || view?.highlights}
      trail={scene ? { squares: scene.path, mood: 'right', id: scene.title } : view?.trail}
      lessonMove={view?.lessonMove}
      retrySquare={t.unverified ? undefined : view?.retrySquare}
    >
      <div className="stack bw-practice puzzle-session">
        {t.empty && filters && (
          <p role="status">No other matches right now. Widen the filters or go back for a retry.</p>
        )}
        {filters ? (
          <PuzzleFilters
            filter={f}
            count={p.retries.length}
            apply={(filter) => fresh(filter, 'choose')}
            close={() => show(false)}
          />
        ) : !item ? (
          <>
            <h2>No matching puzzles</h2>
            <p>Try a wider range or add a retry in Review. A sample board is shown until you choose a set.</p>
            <button className="primary" onClick={() => show(true)}>
              Change filters
            </button>
            <button onClick={() => fresh({}, 'choose')}>Mixed practice</button>
            {shelf}
          </>
        ) : i !== cursor ? (
          <>
            <PracticeGuide title={cursor ? 'Move ' + cursor : 'Starting position'} text={view!.text} />
            <button onClick={() => save({ cursor: i })}>Return to puzzle</button>
          </>
        ) : (
          <>
            <PuzzleMeter
              count={complete ? i : target.length}
              moves={i}
              side={sideName(x.fen)}
              rating={x.rating}
              done={complete}
            />
            {pending ? (
              <PracticeGuide
                title="Checking your move"
                text="Stockfish is comparing your idea with the puzzle on this device."
              />
            ) : complete ? (
              <>
                {current.isCheckmate() ? (
                  <h2>{alternative ? 'Another mate!' : 'Checkmate'}</h2>
                ) : alternative ? (
                  <h2>Another solution</h2>
                ) : null}
                <PracticeGuide
                  mood="right"
                  title={
                    scene?.title || (t.outcome === 'independent' ? 'Independent solve' : 'Practice recorded')
                  }
                  text={scene?.text || view!.text}
                />
                <button className="primary" onClick={() => fresh()}>
                  Next puzzle <ArrowRight size={15} />
                </button>
                <button className="link" aria-pressed={effect} onClick={() => showEffect(!effect)}>
                  {effect ? 'Show my move' : 'Why this move worked'}
                </button>
                {!alternative && <small>{tags.map(readable).join(' · ')}</small>}
                {theme &&
                  x.rating &&
                  f.theme !== theme &&
                  puzzles.some((p) => p.id !== x.id && p.themes.includes(theme)) && (
                    <button className="puzzle-repeat" onClick={() => fresh({ theme }, 'choose')}>
                      Practise this skill · {readable(theme)}
                    </button>
                  )}
                <div className="row">
                  <button onClick={() => play(current.isGameOver() ? x.fen : pos)}>
                    Play it out{current.isGameOver() ? ' from start' : ''}
                  </button>
                  <button onClick={() => review(x.fen, moves)}>Review line</button>
                </div>
              </>
            ) : auto ? (
              <>
                <PracticeGuide title="Predict the reply" mood="right" text={view!.text} />
                {t.paused && (
                  <button className="primary" onClick={() => advance(target[i])}>
                    Show reply
                  </button>
                )}
              </>
            ) : (
              <>
                {t.feedback ? (
                  <PracticeGuide
                    mood={t.unverified ? 'ready' : 'again'}
                    title={t.unverified ? 'Move not verified' : 'Look again'}
                    text={view!.text}
                  />
                ) : (
                  <PracticeGuide
                    title={
                      t.hint
                        ? t.hint === 4
                          ? 'Try the revealed move'
                          : 'A hint'
                        : i
                          ? 'Continue your idea'
                          : 'Find a strong move'
                    }
                    text={view!.text}
                  />
                )}
                {t.attempt && !t.lines?.length && legal(pos, t.attempt) && (
                  <button onClick={() => review(x.fen, [...moves, t.attempt])}>Explore my alternative</button>
                )}
                {t.feedback && t.hint >= 3 && (
                  <button onClick={() => save({ feedback: '', attempt: '', unverified: false })}>
                    Show hint again
                  </button>
                )}
                <Hints level={t.hint || 0} hint={hint} />
                <div className="row">
                  <button onClick={() => fresh()}>
                    <Flag size={14} /> Skip
                  </button>
                  <button onClick={() => fresh(f, 'random')}>
                    <Shuffle size={14} /> Random position
                  </button>
                </div>
              </>
            )}
            {(t.missed || complete || t.revealed) && (
              <>
                <button
                  onClick={() =>
                    set({
                      train: {
                        ...p.train,
                        puzzles: { id: x.id, filter: f, practice: true, revealed: t.revealed },
                      },
                      ...skip(),
                    })
                  }
                >
                  <RotateCcw size={14} /> Retry as practice
                </button>
                <small>
                  {x.rating
                    ? importedIds.has(x.id)
                      ? 'Imported set · ' + x.id
                      : 'Lichess · ' + x.id + ' · CC0'
                    : 'Your game · suggested training line'}
                </small>
              </>
            )}
            {!auto && shelf}
            {t.empty && (
              <p role="status">You’ve reached the only match. Change the filters or choose Retry.</p>
            )}
          </>
        )}
      </div>
    </Stage>
  )
}

function legal(fen: string, u: string) {
  try {
    replay(fen, [u])
    return true
  } catch {
    return false
  }
}
