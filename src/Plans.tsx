import { useRef, useState, useEffect } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { useDesk, search, type SearchResult } from './desk'
import { replay } from './academy'
import { Stage } from './Stage'
import { PracticeGuide } from './PracticeGuide'
import { CalculationSteps } from './CalculationGuide'
import { positionCue, retryCue, type PracticeCue } from './practiceCues'
import { references } from './lessonCues'
import { cue } from './sound'
const plans = [
  ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4 Bc5', 'Castle or build a pawn centre? Watch e4.'],
  ['Queen’s Gambit', 'd4 d5 c4 e6 Nc3 Nf6', 'Pin the knight or bring out your own?'],
  ['Caro-Kann', 'e4 c6 d4 d5 e5 Bf5 Nf3', 'Play Black. Attack d4 or support your bishop?'],
]
type Pick = { move: string; reply: string; idea: string; check?: SearchResult }
function engineLine(pick: Pick) {
  const check = pick.check!
  return [pick.move, ...(check.pv[0] === check.best ? check.pv.slice(0, 3) : [check.best])]
}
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
  const update = (patch: any) => {
    warn(undefined)
    set({ plans: { ...t, ...patch } })
  }
  const [busy, mark] = useState(false),
    [warning, warn] = useState<PracticeCue>()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const change = (u: string) => {
    if (!line.length && choices.some((c) => u === c.move)) {
      cue('retry', p.prefs)
      warn(retryCue(shown, u, 'Try a second move with a different idea.'))
      return
    }
    update({ line: [...line, u], cursor: line.length + 1 })
  }
  async function compare() {
    mark(true)
    warn(undefined)
    const c = new AbortController()
    controller.current = c
    try {
      const checked: Pick[] = []
      for (const pick of choices) {
        const check = await search(DEFAULT_POSITION, [...start, pick.move], 13, 1000, 20, c.signal)
        checked.push({ ...pick, check })
      }
      if (c.signal.aborted) return
      cue('complete', p.prefs)
      const choice = checked[t.pref === 'B' ? 1 : 0]
      update({ choices: checked, line: engineLine(choice), cursor: 2 })
    } catch (e) {
      if (!c.signal.aborted)
        warn(retryCue(shown, undefined, 'Could not finish this search. You can try again.'))
    } finally {
      mark(false)
    }
  }
  const shown = replay(fen, line.slice(0, cursor))
  const selected = choices.findIndex((v) => v.move === line[0])
  const label = selected < 0 ? '' : selected === 0 ? 'A' : 'B'
  const tested = !!choices[0]?.check
  const lookingBack = cursor !== line.length
  const heading = warning
    ? 'Look again'
    : busy
      ? 'Checking both plans'
      : tested
        ? !label
          ? 'Compare the plans'
          : label === t.pref
            ? 'You chose ' + t.pref
            : 'Plan ' + label
        : choices.length === 2
          ? label
            ? 'Plan ' + label
            : 'Which plan would you choose?'
          : lookingBack
            ? 'Look back'
            : selected >= 0
              ? 'Your first idea'
              : line.length === 2
                ? 'Note one benefit and one risk'
                : line.length === 1
                  ? 'Play their reply'
                  : 'Play candidate ' + (choices.length ? 'B' : 'A') + '.'
  const task = busy
    ? 'Stockfish is looking for a reply to each of your moves.'
    : tested
      ? 'Choose a prediction or a Stockfish line to replay.'
      : choices.length === 2
        ? 'Which position would you rather play after the reply? Choose A or B.'
        : lookingBack
          ? 'Select Latest to return to the end of your prediction.'
          : selected >= 0
            ? 'You’ve saved this line. Choose Try again to test a different first move.'
            : line.length
              ? ''
              : choices.length
                ? 'Try a different idea from the same position.'
                : goal
  const diagram =
    warning ||
    (cursor
      ? positionCue(shown)
      : {
          ...positionCue(shown, false, task),
          highlights: references(task),
        })
  const prompt = warning || !cursor || tested || !task ? diagram.text : diagram.text + ' ' + task
  return (
    <Stage
      title="Compare two plans"
      subtitle={name + ' · Quiet calculation'}
      fen={fen}
      moves={line}
      cursor={cursor}
      isLesson
      panelView={[num, line.join(' '), cursor, warning?.text].join('-')}
      onCursor={busy ? undefined : (j) => update({ cursor: j })}
      onMove={change}
      onIllegal={(u, reason) => {
        cue('retry', p.prefs)
        warn(retryCue(shown, u, reason))
      }}
      onSelection={(s) => {
        if (s) warn(undefined)
      }}
      trail={diagram.trail}
      highlights={diagram.highlights}
      arrows={diagram.arrows}
      retrySquare={diagram.retrySquare}
      locked={busy || cursor !== line.length || choices.length === 2 || line.length === 2}
      flip={a.turn() === 'b'}
      actions={<button onClick={exit}>Return to drills</button>}
    >
      <div className="stack calc-panel" data-turn={cursor === 1 ? 'reply' : 'you'}>
        {choices.length < 2 && (
          <CalculationSteps
            first={a.turn()}
            length={2}
            played={cursor}
            moves={shown.history({ verbose: true })}
          />
        )}
        <PracticeGuide title={heading} text={prompt} mood={warning ? 'again' : tested ? 'right' : 'ready'} />
        {choices.length < 2 ? (
          <>
            {line.length === 2 && !lookingBack && (
              <>
                <textarea
                  aria-label="Plan"
                  placeholder="I gain… The risk is…"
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
                  update({ line: [], cursor: 0, idea: '' })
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
                <button
                  key={v}
                  disabled={busy}
                  aria-pressed={t.pref === v}
                  onClick={() => {
                    const choice = choices[v === 'B' ? 1 : 0]
                    update({ pref: v, line: [choice.move, choice.reply], cursor: 2 })
                  }}
                >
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
            tested = v.check ? engineLine(v) : []
          return (
            <div className="stack note" key={v.move}>
              <b>
                {i ? 'B' : 'A'} · {v.idea}
              </b>
              <button
                disabled={busy}
                aria-pressed={m.join(' ') === line.join(' ')}
                onClick={() => update({ line: m, cursor: 2 })}
              >
                My prediction · {replay(fen, m).history().join(' ')}
              </button>
              {v.check && (
                <>
                  <button
                    aria-pressed={tested.join(' ') === line.join(' ')}
                    onClick={() => update({ line: tested, cursor: 2 })}
                  >
                    Stockfish · {replay(fen, tested).history().join(' ')}
                  </button>
                  <small>
                    {v.reply === v.check.best ? 'Your reply matched this search.' : 'A reply to compare.'}{' '}
                    Depth {v.check.depth}
                  </small>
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
              warn(undefined)
              set({ plans: { num } })
            }}
          >
            New comparison
          </button>
        )}
        <div className="calc-settings">
          <label>
            Starting position
            <select
              disabled={busy}
              value={num}
              onChange={(e) => {
                warn(undefined)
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
        </div>
      </div>
    </Stage>
  )
}
