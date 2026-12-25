import { useRef, useState, useEffect } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { explain } from '../tutor.js'
import { useDesk, search, type SearchResult } from './desk'
import { replay } from './academy'
import { Stage } from './Stage'
import { PracticeGuide, practiceTrail, lastFact } from './PracticeGuide'
import { cue } from './sound'
const plans = [
  [
    'Italian Game',
    'e4 e5 Nf3 Nc6 Bc4 Bc5',
    'Compare getting your king safe with building a pawn centre. What if Black attacks e4?',
  ],
  [
    'Queen’s Gambit',
    'd4 d5 c4 e6 Nc3 Nf6',
    'Compare pinning the knight with developing your own. Which pieces still need a square?',
  ],
  [
    'Caro-Kann',
    'e4 c6 d4 d5 e5 Bf5 Nf3',
    'Play Black. Plan a pawn break against d4 or build a base for your bishop. What would White gain by pushing a pawn?',
  ],
]
type Pick = { move: string; reply: string; idea: string; check?: SearchResult }
export default function Plans({ exit }: { exit: () => void }) {
  const { p, set, review } = useDesk()
  const t = p.plans || {},
    num = t.num || 0,
    choices: Pick[] = t.choices || []
  const [name, opening, goal] = plans[num]
  const a = new Chess()
  const start = opening.split(' ').map((s) => a.move(s).lan)
  const fen = a.fen(),
    line: string[] = t.line || [],
    cursor = t.cursor ?? line.length
  const update = (patch: any) => set({ plans: { ...t, ...patch } })
  const [busy, mark] = useState(false),
    [error, warn] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const change = (u: string) => {
    if (!line.length && choices.some((c) => u === c.move)) {
      cue('retry', p.prefs)
      warn('Try a second move with a different idea.')
      return
    }
    warn('')
    update({ line: [...line, u], cursor: line.length + 1 })
  }
  async function compare() {
    mark(true)
    warn('')
    const c = new AbortController()
    controller.current = c
    try {
      const checked: Pick[] = []
      for (const pick of choices) {
        const check = await search(DEFAULT_POSITION, [...start, pick.move], 13, 1000, 20, c.signal)
        checked.push({ ...pick, check })
      }
      cue('complete', p.prefs)
      update({ choices: checked, line: [], cursor: 0 })
    } catch (e) {
      if (!c.signal.aborted) warn('Could not finish this search. You can try again.')
    } finally {
      mark(false)
    }
  }
  const shown = replay(fen, line.slice(0, cursor))
  const picked = choices.some((v) => v.move === line[0])
  const tested = !!choices[0]?.check
  const heading = error
    ? 'Look again'
    : busy
      ? 'Checking both plans'
      : tested
        ? 'You chose ' + t.pref
        : choices.length === 2
          ? 'Which plan would you choose?'
          : cursor !== line.length
            ? 'Look back'
            : picked
              ? 'Your first idea'
              : line.length === 2
                ? 'What changed?'
                : line.length === 1
                  ? 'Play the strongest reply you expect.'
                  : 'Play candidate ' + (choices.length ? 'B' : 'A') + '.'
  const prompt =
    error ||
    (busy
      ? 'Stockfish is looking for a reply to each of your moves.'
      : tested
        ? 'Compare your replies with the ones Stockfish found. Both plans may be playable.'
        : choices.length === 2
          ? 'Which position would you rather play after the reply? Choose A or B.'
          : cursor !== line.length
            ? 'Select Latest to return to the end of your prediction.'
            : picked
              ? 'You’ve saved this line. Choose Try again to test a different first move.'
              : line.length === 2
                ? lastFact(shown) + ' Write down one advantage and one risk.'
                : line.length === 1
                  ? lastFact(shown) + ' Now move for the other side.'
                  : choices.length
                    ? 'Return to the same position and try a different idea.'
                    : goal)
  return (
    <Stage
      title="Compare two plans"
      subtitle={name + ' · Quiet calculation'}
      fen={fen}
      moves={line}
      cursor={cursor}
      onCursor={(j) => update({ cursor: j })}
      onMove={change}
      onIllegal={(_, reason) => {
        cue('retry', p.prefs)
        warn(reason)
      }}
      trail={practiceTrail(line[cursor - 1], 'ready', cursor)}
      locked={busy || cursor !== line.length || choices.length === 2 || line.length === 2}
      flip={a.turn() === 'b'}
      actions={<button onClick={exit}>Return to drills</button>}
    >
      <div className="stack">
        <label>
          Starting position
          <select
            disabled={busy}
            value={num}
            onChange={(e) => {
              warn('')
              set({ plans: { num: +e.target.value } })
            }}
          >
            {plans.map(([title], i) => (
              <option key={i} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <PracticeGuide title={heading} text={prompt} mood={error ? 'again' : tested ? 'right' : 'ready'} />
        {choices.length < 2 ? (
          <>
            {line.length === 2 && (
              <>
                <textarea
                  aria-label="Plan"
                  placeholder="My least active piece is… The risk is…"
                  value={t.idea || ''}
                  onChange={(e) => update({ idea: e.target.value })}
                />
                <button
                  className="primary"
                  disabled={!t.idea?.trim() || choices.some((v) => v.move === line[0])}
                  onClick={() => {
                    cue('success', p.prefs)
                    update({
                      choices: [...choices, { move: line[0], reply: line[1], idea: t.idea }],
                      line: [],
                      cursor: 0,
                      idea: '',
                    })
                  }}
                >
                  Save candidate
                </button>
              </>
            )}
            {!!line.length && (
              <button
                onClick={() => {
                  warn('')
                  update({ line: [], cursor: 0 })
                }}
              >
                Try again
              </button>
            )}
          </>
        ) : !choices[0].check ? (
          <>
            <div className="row">
              {['A', 'B'].map((v) => (
                <button key={v} aria-pressed={t.pref === v} onClick={() => update({ pref: v })}>
                  {v}
                </button>
              ))}
            </div>
            {busy ? (
              <button onClick={() => controller.current?.abort()}>Cancel comparison</button>
            ) : (
              <button className="primary" disabled={!t.pref} onClick={compare}>
                Check both replies locally
              </button>
            )}
          </>
        ) : null}
        {choices.map((v, i) => {
          const m = [v.move, v.reply],
            tested = v.check ? [v.move, ...v.check.pv.slice(0, 3)] : []
          return (
            <div className="stack note" key={v.move}>
              <b>
                {i ? 'B' : 'A'} · {v.idea}
              </b>
              <button disabled={busy} onClick={() => update({ line: m, cursor: 2 })}>
                My prediction · {replay(fen, m).history().join(' ')}
              </button>
              {v.check && (
                <>
                  <button onClick={() => update({ line: tested, cursor: 2 })}>
                    Stockfish · {replay(fen, tested).history().join(' ')}
                  </button>
                  <small>
                    {v.reply === v.check.best ? 'Your reply matched this search.' : 'A reply to compare.'}{' '}
                    Depth {v.check.depth}
                  </small>
                  <p>{explain(replay(fen, [v.move]).fen(), v.check.best)}</p>
                  <button onClick={() => review(DEFAULT_POSITION, [...start, ...tested], start.length + 2)}>
                    Explore this branch
                  </button>
                </>
              )}
            </div>
          )
        })}
        {!!choices.length && !busy && (
          <button
            onClick={() => {
              warn('')
              set({ plans: { num } })
            }}
          >
            New comparison
          </button>
        )}
      </div>
    </Stage>
  )
}
