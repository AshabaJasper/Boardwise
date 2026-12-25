import { useState, useEffect, useMemo } from 'react'
import { ArrowRight, Filter as FilterIcon, RotateCcw, Shuffle, Flag } from 'lucide-react'
import { explain } from '../tutor.js'
import { useDesk } from './desk'
import { Stage } from './Stage'
import { PracticeGuide, delayedReply, practiceTrail, lastFact } from './PracticeGuide'
import { cue } from './sound'
import { Hints } from './Training'
import {
  puzzles,
  importedIds,
  record,
  canEarn,
  candidates,
  obstacle,
  replay,
  aid,
  readable,
  sideName,
  type Puzzle,
  type Filter,
  type Attempt,
} from './academy'
export { default as Lab } from './Lab'
export { default as Study } from './Study'

const themes = [...new Set(puzzles.flatMap((x) => x.themes))].sort()
const concepts: Record<string, string> = {
  backRankMate: 'The king is trapped behind its own pawns. Look for a heavy piece entering the last row.',
  fork: 'One piece creates two problems at once. Check whether both targets can be saved in one reply.',
  pin: 'A piece is tied to something more valuable behind it. Look down the entire line.',
  interference: 'A defender loses its line through a blocked square. Trace that line again after the move.',
  deflection: 'A defender was pulled away from a crucial job. Which square did it leave?',
  quietMove:
    'The important move works without a check or capture. Look at what the opponent can no longer do.',
  promotion:
    'A pawn on the last rank changes the balance immediately. Include the new piece in your calculation.',
  discoveredCheck: 'Moving one piece opens a check from another. Follow the line through the vacated square.',
  defensiveMove: 'First neutralise the danger. Compare the opponent’s checks before and after your move.',
  sacrifice: 'Temporarily giving up material buys time for a stronger threat.',
  attraction: 'A capture pulls a piece onto a vulnerable square.',
  skewer: 'The front target must move, leaving the next target on the same line exposed.',
  capturingDefender: 'Removing a guard changes which captures are safe.',
  clearance: 'The move vacates a square needed by a second piece.',
  intermezzo: 'A move with a stronger threat comes before the expected recapture.',
  hangingPiece: 'Check which attacked piece has too little protection.',
  advancedPawn: 'The threat of making a new piece can tie up an entire defence.',
  mate: 'The king is attacked and no move can stop it. Look at the squares around the king.',
}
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
    <div className="stack">
      <div className="row">
        <h2>Choose practice</h2>
        <button onClick={close}>Back</button>
      </div>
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
      <button className="primary" onClick={() => apply(f)}>
        Start practice
      </button>
      <small>
        Ratings measure puzzle difficulty. Mixed mode hides the theme until you finish. Misses return in 20
        minutes, new solves in 90. Independent recalls extend the gap to 1, 3, 7, 14 and 30 days.
      </small>
    </div>
  )
}

export function Puzzles() {
  const { p, set, play, review, go } = useDesk()
  const [filters, show] = useState(false)
  const t = p.train.puzzles || {}
  const f: Filter = { theme: t.theme, ...t.filter }
  const pool = useMemo(
    () => candidates(f, p.attempts, p.retries, t.id),
    [t.filter, t.theme, p.attempts, p.retries, t.id],
  )
  const item: Puzzle = t.id ? [...p.retries, ...puzzles].find((x) => x.id === t.id) : pool[0]
  const x = item || puzzles[0],
    tags = x.themes || ['personal']
  const moves: string[] = t.moves || [],
    i = moves.length,
    cursor = t.cursor ?? i
  const current = replay(x.fen, moves),
    pos = current.fen()
  const complete = i >= x.moves.length || current.isCheckmate(),
    auto = !!(i % 2) && !complete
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
  function fresh(filter: Filter = f, random = false) {
    const all = candidates(random ? { ...filter, queue: 'Random' } : filter, p.attempts, p.retries, item?.id)
    const id = all[Math.floor(Math.random() * all.length)]?.id
    if (!id && !filters && item) {
      save({ empty: true })
      show(true)
      return
    }
    const only = !id && item && candidates(filter, p.attempts, p.retries).some((q) => q.id === item.id)
    set({ train: { ...p.train, puzzles: { id, filter, practice: only } }, ...skip() })
    show(false)
  }
  function miss(u: string, feedback: string, illegal = false) {
    cue('retry', p.prefs)
    save(
      { missed: true, feedback, attempt: u, lines: illegal ? obstacle(pos, u) : [] },
      t.missed || t.helped ? {} : { attempts: log('incorrect') },
    )
  }
  function advance(u: string) {
    const b = replay(pos, [u]),
      mate = b.isCheckmate()
    if (u !== x.moves[i] && !mate) {
      miss(u, 'Legal, outside this line. ' + lastFact(b) + ' Compare another move.')
      return
    }
    const end = i + 1 === x.moves.length || mate
    if (!auto) cue(end ? 'complete' : 'success', p.prefs)
    const outcome: Attempt['outcome'] = t.revealed
      ? 'revealed'
      : t.helped
        ? 'hinted'
        : t.missed || t.practice || !canEarn(p.attempts, x.id)
          ? 'incorrect'
          : 'independent'
    const extra = end && outcome === 'independent' ? { attempts: log(outcome) } : {}
    save(
      {
        moves: [...moves, u],
        cursor: i + 1,
        paused: false,
        hint: 0,
        feedback: '',
        attempt: '',
        lines: [],
        outcome,
        alternative: u !== x.moves[i],
        why: end ? explain(pos, u) : lastFact(b),
        earlier: auto ? t.why : '',
      },
      extra,
    )
  }
  useEffect(() => {
    if (!item || !auto || filters || cursor !== i || t.paused) return
    return delayedReply(() => advance(x.moves[i]), 1950)
  }, [item?.id, auto, filters, cursor, i, t])
  const h = complete
    ? null
    : aid(
        pos,
        x.moves[i],
        t.hint || 0,
        'First check your king. Then list checks, captures and threats for both colours.',
      )
  const theme = Object.keys(concepts).find((k) => tags.includes(k))
  const trail =
    !item || filters
      ? undefined
      : cursor !== i
        ? practiceTrail(moves[cursor - 1], 'ready', cursor)
        : t.feedback
          ? practiceTrail(t.lines?.[0] || t.attempt, 'again')
          : t.hint
            ? practiceTrail(h?.arrows[0], 'ready', t.hint)
            : practiceTrail(moves[i - 1], complete || auto ? 'right' : 'ready', i)
  const highlights = t.feedback ? [] : h?.highlights
  function hint(hint: number) {
    cue('hint', p.prefs)
    save(
      { hint, helped: true, revealed: t.revealed || hint === 4, feedback: '', lines: [], attempt: '' },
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
      inlineAsk={filters || !item}
      title="Puzzles"
      subtitle={(f.queue || 'Adaptive') + ' · ' + (f.theme ? readable(f.theme) : 'Mixed practice')}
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
      onCursor={(j) => save({ cursor: j })}
      onMove={advance}
      onIllegal={(u, r) => miss(u, r, true)}
      locked={!item || filters || auto || complete || i !== cursor}
      flip={x.fen.split(' ')[1] === 'b'}
      arrows={i !== cursor ? [] : t.feedback ? t.lines || [] : h?.arrows || []}
      highlights={i === cursor ? highlights : []}
      trail={trail}
    >
      <div className="stack bw-practice">
        {t.empty && filters && (
          <p role="status">No other matches right now. Widen the filters or go back for a retry.</p>
        )}
        {filters ? (
          <PuzzleFilters filter={f} count={p.retries.length} apply={fresh} close={() => show(false)} />
        ) : !item ? (
          <>
            <h2>No matching puzzles</h2>
            <p>Try a wider range or add a retry in Review. A sample board is shown until you choose a set.</p>
            <button className="primary" onClick={() => show(true)}>
              Change filters
            </button>
            <button onClick={() => fresh({})}>Mixed practice</button>
          </>
        ) : i !== cursor ? (
          <>
            <PracticeGuide
              title={'Move ' + cursor}
              text={
                cursor
                  ? lastFact(replay(x.fen, moves.slice(0, cursor)))
                  : 'Look at both kings. Which pieces were under attack at the start?'
              }
            />
            <button onClick={() => save({ cursor: i })}>Return to puzzle</button>
          </>
        ) : (
          <>
            <small>
              {x.rating ? 'Difficulty ' + x.rating : 'Personal retry · local analysis'} · {sideName(x.fen)} to
              play
            </small>
            {complete ? (
              <>
                <h2>
                  {current.isCheckmate() ? (t.alternative ? 'Another mate!' : 'Checkmate') : 'Line complete'}
                </h2>

                <PracticeGuide
                  mood="right"
                  title={t.outcome === 'independent' ? 'Independent solve' : 'Practice recorded'}
                  text={
                    t.alternative
                      ? 'You found a different way to leave the king without an escape.'
                      : theme
                        ? concepts[theme]
                        : x.rating
                          ? 'Compare the pieces and king safety now with the starting position.'
                          : 'This is one line from your game. Other moves may work too.'
                  }
                />
                <small>{tags.map(readable).join(' · ')}</small>
                <details>
                  <summary>Why this move worked</summary>
                  <p>{t.why}</p>
                </details>
                <button className="primary" onClick={() => fresh()}>
                  Next puzzle <ArrowRight size={15} />
                </button>
                <div className="row">
                  <button onClick={() => play(current.isGameOver() ? x.fen : pos)}>
                    Play it out{current.isGameOver() ? ' from start' : ''}
                  </button>
                  <button onClick={() => review(x.fen, moves)}>Review line</button>
                </div>
              </>
            ) : auto ? (
              <>
                <PracticeGuide
                  title="Predict the reply"
                  mood="right"
                  text={lastFact(current) + ' How might your opponent respond?'}
                />
                {t.paused ? (
                  <button className="primary" onClick={() => advance(x.moves[i])}>
                    Show reply
                  </button>
                ) : (
                  <small>Your opponent will move automatically.</small>
                )}
              </>
            ) : (
              <>
                {t.feedback ? (
                  <PracticeGuide mood="again" title="Look again" text={t.feedback} />
                ) : h?.words ? (
                  <PracticeGuide title={t.hint === 4 ? 'Try the revealed move' : 'A hint'} text={h.words} />
                ) : (
                  <PracticeGuide
                    title={i ? 'Continue your idea' : 'Find a strong move'}
                    text={
                      i
                        ? lastFact(current) + ' What can you do now?'
                        : current.isCheck()
                          ? 'Your king is in check. Which replies would keep it safe?'
                          : 'What is under attack? Picture two moves and the strongest reply to each.'
                    }
                  />
                )}
                {t.attempt && !t.lines?.length && legal(pos, t.attempt) && (
                  <button onClick={() => review(x.fen, [...moves, t.attempt])}>Explore my alternative</button>
                )}
                <Hints level={t.hint || 0} hint={hint} />
                <div className="row">
                  <button onClick={() => fresh()}>
                    <Flag size={14} /> Skip
                  </button>
                  <button onClick={() => fresh(f, true)}>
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
