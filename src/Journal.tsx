import { useState, useEffect } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  Puzzle,
  Swords,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Crosshair,
  Download,
  FolderHeart,
  Grid2X2,
  History,
  Layers,
  MoveHorizontal,
  Play,
  RotateCcw,
  Upload,
  Volume2,
  Zap,
} from 'lucide-react'
import { useDesk, initial, hydrate } from './desk'
import { Diagram } from './Stage'
import { phone, PhoneInstall } from './PhoneInstall'
import { SyncCard } from './SyncCard'
import { BadgeShelf } from './LessonTrack'
import { goalFor, recommendation, startPatch } from './journey'
import { chapters, lessons, dueNow, readable, replay, type Attempt, puzzles } from './academy'
import { sideAt, names, winner, type Game } from './match'
import { useDailyFocus } from './DailyFocus'
import { Timer, phase } from './Timer'
import type { Square } from 'chess.js'
import { DailyGoal, Morning, RematchArt } from './DailyArt'
import { Owl } from './Feedback'
import { cue } from './sound'
import { decisionScores, trainingDays } from './progress'
import './journal.css'
import './progress.css'
import './daily.css'
import './settings.css'

export const dateKey = (ms = Date.now()) => new Date(ms).toLocaleDateString('sv-SE')
const date = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const week = [
  [
    'Find your way',
    'Name a square, move a rook, then trace a bishop’s diagonal.',
    'c01-l01',
    'c01-l02',
    'c01-l03',
  ],
  [
    'Which pieces can jump?',
    'Try a knight, a pawn capture and one careful king step.',
    'c01-l05',
    'c01-l07',
    'c01-l08',
  ],
  [
    'Answer a check',
    'Escape, block or take the checking piece. Find all three answers.',
    'c02-l01',
    'c02-l02',
    'c02-l03',
  ],
  [
    'Make room for your king',
    'Castle safely and spot two special pawn moves.',
    'c03-l01',
    'c03-l03',
    'c03-l04',
  ],
  [
    'Before you capture',
    'Count defenders and look for a fork. Solve a fresh tactic.',
    'c04-l03',
    'c06-l01',
    'c06-l02',
  ],
  [
    'Start with a plan',
    'Play for the centre. Rehearse a safe reply against a quick attack.',
    'c05-l01',
    'c05-l05',
    'c08-l01',
  ],
  [
    'Play and review',
    'Play 15 + 10 or untimed. Explain your first surprise, review it, then try a rematch. Aim to check for threats before your first ten moves.',
  ],
]
function summary(p: any) {
  const tries = p.attempts as Attempt[]
  const drill = tries.filter((a) => a.kind === 'puzzle'),
    reviews = tries.filter((a) => a.review)
  const stats = new Map<string, { n: number; hits: number }>()
  for (const a of drill)
    for (const tag of a.themes) {
      const v = stats.get(tag) || { n: 0, hits: 0 }
      v.n++
      v.hits += +(a.outcome === 'independent')
      stats.set(tag, v)
    }
  const table = [...stats].sort((a, b) => b[1].n - b[1].hits - (a[1].n - a[1].hits) || b[1].n - a[1].n)
  const weakness = table.find(
    ([k, s]) =>
      s.n > s.hits &&
      !/^(?:veryLong|long|short|oneMove|personal|crushing|advantage|equality|opening|middlegame|endgame)$/.test(
        k,
      ),
  )
  const errors = new Map<string, number>()
  for (const r of [p.review, ...(p.reviews || [])])
    for (const f of r?.report?.findings || [])
      if (f.significance && (!r.side || r.side === f.side))
        errors.set(f.label, 1 + (errors.get(f.label) || 0))
  const repeats = [...errors].filter(([k, n]) => n > 1)
  return { tries, reviews, drill, table, weakness, repeats }
}
function Daily() {
  const { p, set, go } = useDesk()
  const [now, time] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => time(Date.now()), 15000)
    return () => clearInterval(t)
  }, [])
  const focus = useDailyFocus()
  const { tries, weakness } = summary(p)
  const due = dueNow(tries, now)
  const today = tries.filter((a) => dateKey(a.at) === dateKey(now))
  const completed = new Set(today.filter((a) => a.outcome === 'independent').map((a) => a.id))
  for (const id of Object.keys(p.done))
    if (p.done[id]?.at && dateKey(p.done[id].at) === dateKey(now)) completed.add(id)
  for (const [id, at] of Object.entries<number>(p.arena?.solvedAt || {}))
    if (dateKey(at) === dateKey(now)) completed.add('arena:' + id)
  for (const rep of p.owlMemory?.reps ?? [])
    if (rep.solo && dateKey(rep.at) === dateKey(now)) completed.add('retry:' + rep.id)
  const count = completed.size
  const [recall, teach, practice] =
    p.routine === 10 ? [2, 4, 4] : p.routine === 45 ? [10, 15, 20] : [5, 10, 10]
  const learn = (id: string) => {
    const l = lessons.find((x) => x.id === id)
    if (l) go('learn', startPatch(p, l))
  }
  const puzzle = (data: any) => go('puzzles', { arenaOpen: false, train: { ...p.train, puzzles: data } })
  const { lesson, chapter, count: chapterCount } = recommendation(p)
  const starter = !p.done['c01-l03']
  const openLesson = () => go('learn', startPatch(p, lesson))
  const day = Math.max(0, Math.floor((Date.parse(dateKey(now)) - Date.parse(dateKey(p.started))) / 86400000))
  const [tab, change] = useState(Math.min(6, day))
  const [title, blurb, ...tasks] = week[tab]
  const goal = p.routine === 10 ? 1 : p.routine === 45 ? 5 : 3
  const startRecall = (a: Attempt) => (a.kind === 'lesson' ? learn(a.id) : puzzle({ id: a.id }))
  const game = p.games.at(-1)
  const gameDay = new Date(now).getDay() === p.gameDay || day === 6
  const target = weakness ? readable(weakness[0]) : 'Mixed tactics'
  const active = p.train.learn?.id === lesson.id ? p.train.learn : p.train.bookmarks?.[lesson.id]
  const moves = active?.moves || []
  const position =
    moves.length && moves.length < lesson.steps.length ? replay(lesson.fen, moves).fen() : lesson.fen
  const parts = [
    {
      title: 'Recall',
      time: recall,
      Icon: History,
      hint: due.length ? due.length + ' due' : starter ? 'Find the rook' : 'Spot a defender',
      open: () => (due[0] ? startRecall(due[0]) : learn(starter ? 'c01-l01' : 'c04-l03')),
    },
    { title: 'Learn', time: teach, Icon: BookOpen, hint: lesson.title, open: openLesson },
    {
      title: 'Tactics',
      time: practice,
      Icon: Crosshair,
      hint: target,
      open: () => (weakness ? puzzle({ theme: weakness[0] }) : go('puzzles', { arenaOpen: false })),
    },
  ]
  const current = phase(p).name
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const showGame = tab === 6
  const gameActions = (
    <div className="today-game">
      <label>
        Game day
        <select
          aria-label="Separate game and review"
          value={p.gameDay}
          onChange={(e) => set({ gameDay: +e.target.value })}
        >
          {weekdays.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <small>Play for 45–60 min. Revisit one surprise for 10 min.</small>
      <div className="row">
        <button className="primary" onClick={() => go('play')}>
          <Play />
          {p.game && !p.game.result ? 'Resume a game' : 'Play'}
        </button>
        <button
          onClick={() =>
            game
              ? go('review', {
                  reviewStart: { gameId: game.id, fen: game.fen, moves: game.moves, cursor: 0, guided: true },
                })
              : go('review')
          }
        >
          <History />
          {game ? 'Review last game' : 'Open Review'}
        </button>
      </div>
    </div>
  )
  if (focus.drill) return focus.drill
  return (
    <div className="room today">
      <header>
        <div className="today-date">
          <h1>Today</h1>
          <span>
            {new Date(now).toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
        <DailyGoal count={count} goal={goal} />
        <button className="today-quick" onClick={() => go('learn', { guideOpen: true })}>
          <Zap /> Quick start
        </button>
      </header>
      <div className="today-grid">
        {focus.card}
        <article className="today-lesson">
          <Morning />
          <div className="today-lesson-info">
            <div className="today-chapter">
              <span>{chapter.name}</span>
              <b>
                {chapterCount}/{chapter.lessons.length}
              </b>
            </div>
            <div
              className="today-milestones"
              aria-label={chapterCount + ' of ' + chapter.lessons.length + ' lessons complete'}
              role="img"
            >
              {chapter.lessons.map((l) => (
                <span key={l.id} className={p.done[l.id] ? 'passed' : l === lesson ? 'here' : ''} />
              ))}
            </div>
            <h2>{lesson.title}</h2>
            <p>{goalFor(lesson)}</p>
            <button className="primary" onClick={openLesson}>
              Continue learning <ArrowRight />
            </button>
          </div>
          <div className="today-board" aria-hidden="true">
            <Diagram fen={position} />
            <Owl mood={count >= goal ? 'right' : 'ready'} />
          </div>
        </article>
        <RematchArt />
        <section className="today-card today-plan">
          <div className="today-plan-title">
            <h2>
              <Clock />
              {p.routine}-minute plan
            </h2>
            <div className="today-lengths" role="group" aria-label="Routine length">
              {[10, 25, 45].map((t) => (
                <button
                  key={t}
                  aria-pressed={p.routine === t}
                  onClick={() => {
                    if (t !== p.routine) set({ routine: t, timer: null })
                  }}
                >
                  {t} min
                </button>
              ))}
            </div>
          </div>
          <div className="today-parts">
            {parts.map(({ title, time, Icon, hint, open }, i) => (
              <button
                key={title}
                onClick={open}
                title={hint}
                aria-current={p.timer && current === (i === 1 ? 'Instruction' : title) ? 'step' : undefined}
              >
                <span className="today-step-art">
                  <Icon />
                </span>
                <span className="today-step-label">{title}</span>
                <small>{time} min</small>
                {i === 0 && !!due.length && <span className="today-queue-count">{due.length} due</span>}
                <ChevronRight />
              </button>
            ))}
          </div>
          <Timer />
          <div className="today-reviews">
            {due.length > 0 && (
              <details>
                <summary>All {due.length} due reviews</summary>
                {due.map((a) => (
                  <button className="wide" key={a.id} onClick={() => startRecall(a)}>
                    {lessons.find((l) => l.id === a.id)?.title || 'Puzzle ' + a.id}{' '}
                    <small>{date(a.due)}</small>
                  </button>
                ))}
              </details>
            )}
            <details>
              <summary>When do I review a move?</summary>
              <p>
                Retry a miss after 20 minutes. Come back 90 minutes after a solo solve, then after 1, 3, 7, 14
                and 30 days as you improve.
              </p>
            </details>
          </div>
        </section>
        <section className="today-card today-week">
          <h2>
            <CalendarCheck />
            Your first week
          </h2>
          <div className="today-days" role="group" aria-label="Choose a day">
            {week.map(([name, , ...ids], i) => (
              <button
                key={name}
                aria-label={'Day ' + (i + 1)}
                aria-pressed={tab === i}
                title={name}
                onClick={() => change(i)}
              >
                {i + 1}
                {ids.length > 0 && ids.every((id) => p.done[id]) && <Check />}
              </button>
            ))}
          </div>
          <h3 title={blurb} key={tab}>
            {title}
          </h3>
          {showGame ? (
            <>
              <p>Before the rematch, find one threat you missed.</p>
              {gameActions}
            </>
          ) : (
            <>
              <div className="today-tasks" key={'tasks' + tab}>
                {tasks.map((id) => {
                  const task = lessons.find((l) => l.id === id)!
                  const token = replay(task.fen, []).get(task.steps[0].move.slice(0, 2) as Square)!
                  return (
                    <button key={id} onClick={() => learn(id)} title={goalFor(task)}>
                      <img alt="" src={'./' + token.color + token.type + '.svg'} />
                      {task.title}
                      {p.done[id] ? <Check className="today-check" /> : <ChevronRight />}
                    </button>
                  )
                })}
                {tab === 4 && (
                  <button onClick={() => puzzle({ theme: 'fork' })}>
                    <Crosshair />
                    Find a fork
                    <ChevronRight />
                  </button>
                )}
                {tab === 5 && (
                  <button onClick={() => go('lab')}>
                    <Layers />
                    Compare two candidates
                    <ChevronRight />
                  </button>
                )}
              </div>
              <details className="today-game-day">
                <summary>{gameDay ? 'Today is game day' : 'Game day · ' + weekdays[p.gameDay]}</summary>
                {gameActions}
              </details>
            </>
          )}
        </section>
        {focus.empty}
      </div>
    </div>
  )
}

const percent = (hits: number, total: number) => (total ? Math.round((100 * hits) / total) + '%' : '—')
const countOf = (n: number, unit: string) => n + ' ' + unit + (n === 1 ? '' : 's')
const solo = (tries: Attempt[]) => tries.filter((a) => a.outcome === 'independent').length

function Activity({ tries }: { tries: Attempt[] }) {
  const [period, choose] = useState<7 | 28>(7)
  const days = trainingDays(tries, period, new Date())
  const peak = Math.max(1, ...days.map((d) => d.total))
  const total = days.reduce((n, d) => n + d.total, 0)
  const active = days.filter((d) => d.total).length
  return (
    <section className="pr-card progress-activity" aria-label="Lesson and puzzle activity">
      <div className="pr-top">
        <h2>
          <ChartColumn /> Lessons &amp; puzzles
        </h2>
        <div className="pr-period" role="group" aria-label="Practice history">
          {([7, 28] as const).map((n) => (
            <button key={n} aria-pressed={period === n} onClick={() => choose(n)}>
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="pr-caption" aria-live="polite">
        <strong>{total}</strong> {total === 1 ? 'attempt' : 'attempts'} <span>·</span>{' '}
        {countOf(active, 'active day')}
      </div>
      <div className="pr-bars" data-period={period} key={period}>
        {days.map(({ date: d, total: n, solo: h }, i) => {
          const stamp = date(d.getTime())
          const label = stamp + ', ' + countOf(n, 'attempt') + ', ' + h + ' solo'
          return (
            <div className="pr-day" key={i} role="img" title={label} aria-label={label}>
              <div className="pr-height">
                <div style={{ height: (100 * n) / peak + '%' }} className="pr-bar">
                  <div style={{ height: n ? (100 * h) / n + '%' : '0%' }} />
                </div>
                {period === 7 && n > 0 && <b>{n}</b>}
              </div>
              <small>
                {period === 7 ? d.toLocaleDateString('en', { weekday: 'short' }) : i % 7 === 0 ? stamp : ''}
              </small>
            </div>
          )
        })}
        {!total && (
          <span className="pr-start">
            {tries.length ? 'No attempts in this period' : 'Your first lesson or puzzle starts this chart'}
          </span>
        )}
      </div>
      <div className="pr-key">
        <span>
          <i className="pr-mint" /> Solo solves
        </span>
        <span>
          <i className="pr-honey" /> Other tries
        </span>
      </div>
    </section>
  )
}

function Score({ hits, total, label }: { hits: number; total: number; label: string }) {
  return (
    <div className="pr-score">
      <span className="pr-ring">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="28" pathLength="100" />
          <circle
            cx="32"
            cy="32"
            r="28"
            pathLength="100"
            strokeDasharray={(total ? (100 * hits) / total : 0) + ' 100'}
          />
        </svg>
        <b>{percent(hits, total)}</b>
      </span>
      <div>
        <strong>
          {hits} <small>of {total}</small>
        </strong>
        <span>{label}</span>
      </div>
    </div>
  )
}

function ScoreBar({ label, hits, total }: { label: string; hits: number; total: number }) {
  return (
    <div className="pr-meter">
      <span>{label}</span>
      <div aria-hidden="true">
        <i style={{ width: percent(hits, total) }} />
      </div>
      <b>
        {hits}/{total}
      </b>
      <small>{percent(hits, total)}</small>
    </div>
  )
}

const outcomes = [
  ['independent', 'Solo', 'mint'],
  ['hinted', 'Hint', 'honey'],
  ['revealed', 'Reveal', 'violet'],
  ['incorrect', 'Miss', 'coral'],
  ['skipped', 'Skip', 'grey'],
] as const
function PuzzleReport({ drill, table }: { drill: Attempt[]; table: ReturnType<typeof summary>['table'] }) {
  const { go, p } = useDesk()
  const rows = table.map(([key, stat]) => (
    <ScoreBar key={key} label={readable(key)} hits={stat.hits} total={stat.n} />
  ))
  return (
    <section className="pr-card progress-tactics">
      <h2>
        <Puzzle /> Puzzles
      </h2>
      {drill.length ? (
        <>
          <Score hits={solo(drill)} total={drill.length} label="puzzles solved on your own" />
          <details className="progress-score">
            <summary>How your score adds up</summary>
            <div className="pr-counts">
              {outcomes.map(([outcome, label, tint]) => (
                <span key={outcome}>
                  <i className={'pr-' + tint} />
                  {label} <b>{drill.filter((t) => t.outcome === outcome).length}</b>
                </span>
              ))}
            </div>
            <small>Every try counts. Only solves without help count towards your solo score.</small>
          </details>
          <h3>Tactics by theme</h3>
          {rows.slice(0, 4)}
          {rows.length > 4 && (
            <details className="pr-more">
              <summary>
                {rows.length - 4} more {rows.length === 5 ? 'theme' : 'themes'}
              </summary>
              {rows.slice(4)}
            </details>
          )}
        </>
      ) : (
        <>
          <p>Solve a puzzle to see your solo score and which tactics need practice.</p>
          <button onClick={() => go('puzzles', { arenaOpen: false, train: { ...p.train, puzzles: {} } })}>
            Try a puzzle <ArrowRight />
          </button>
        </>
      )}
    </section>
  )
}

function GameRecord({ games, repeats }: { games: Game[]; repeats: ReturnType<typeof summary>['repeats'] }) {
  const { p, go } = useDesk()
  const times = games.flatMap((g) => g.times.filter((_, i) => sideAt(g, i) === g.side))
  const total = times.reduce((a, b) => a + b, 0)
  const wins = games.filter((g) => g.result === winner(g.side)).length
  const draws = games.filter((g) => g.result === '1/2-1/2').length
  const losses = games.length - wins - draws
  return (
    <section className="pr-card progress-games">
      <div className="pr-top">
        <h2>
          <Swords /> Game record
        </h2>
        <small>{countOf(games.length, 'game')}</small>
      </div>
      {games.length ? (
        <>
          <div className="pr-results" aria-hidden="true">
            <i className="pr-mint" style={{ flex: wins }} />
            <i className="pr-grey" style={{ flex: draws }} />
            <i className="pr-coral" style={{ flex: losses }} />
          </div>
          <div className="pr-key">
            <span>
              <i className="pr-mint" />
              {countOf(wins, 'win')}
            </span>
            <span>
              <i className="pr-grey" />
              {countOf(draws, 'draw')}
            </span>
            <span>
              <i className="pr-coral" />
              {losses} {losses === 1 ? 'loss' : 'losses'}
            </span>
          </div>
          {!!times.length && (
            <small className="pr-clock">
              <Clock size={16} />{' '}
              {total < 60000 ? (total / 1000).toFixed(1) + ' s' : Math.round(total / 60000) + ' min'} on your
              moves · {(total / 1000 / times.length).toFixed(1)} s average across{' '}
              {countOf(times.length, 'move')}
            </small>
          )}
          <h3>Replay a game</h3>
          <div className="pr-games">
            {games
              .slice(-10)
              .reverse()
              .map((g) => {
                const won = g.result === winner(g.side),
                  draw = g.result === '1/2-1/2'
                return (
                  <button
                    className="task"
                    key={g.id}
                    onClick={() =>
                      go('review', { reviewStart: { gameId: g.id, fen: g.fen, moves: g.moves, cursor: 0 } })
                    }
                  >
                    <img src={'./' + g.side + 'k.svg'} alt="" />
                    <span>
                      {g.mode === 'cousin' ? 'Cousin' : g.level}
                      <small>
                        {date(g.at)} · {names[g.side]}
                      </small>
                    </span>
                    <b className={won ? 'pr-won' : draw ? '' : 'pr-lost'}>
                      {won ? 'Win' : draw ? 'Draw' : 'Loss'}
                    </b>
                    <small>{g.result}</small>
                    <ChevronRight />
                  </button>
                )
              })}
          </div>
        </>
      ) : (
        <>
          <p>Finish a game to see results, time per move and a replay you can practise from.</p>
          <button onClick={() => go('play')}>
            Go to Play <ArrowRight />
          </button>
        </>
      )}
      <details className="pr-errors" open={!!repeats.length}>
        <summary>Recurring mistakes</summary>
        {repeats.length ? (
          repeats.map(([label, n]) => (
            <p key={label}>
              {label} · {n} positions
            </p>
          ))
        ) : (
          <p>Analyse your games in Review. A mistake appears here once it turns up twice.</p>
        )}
      </details>
      {!!p.retries.length && (
        <button
          onClick={() =>
            go('puzzles', {
              arenaOpen: false,
              train: { ...p.train, puzzles: { filter: { queue: 'Personal' } } },
            })
          }
        >
          Revisit {countOf(p.retries.length, 'saved position')} <ArrowRight />
        </button>
      )}
    </section>
  )
}

function Progress() {
  const { p, go } = useDesk()
  const { tries, drill, reviews, table, weakness, repeats } = summary(p)
  const completed = lessons.filter((l) => p.done[l.id])
  const target = weakness ? readable(weakness[0]) : 'mixed tactics'
  const exercise = () =>
    go('puzzles', {
      arenaOpen: false,
      train: { ...p.train, puzzles: weakness ? { theme: weakness[0] } : {} },
    })
  const scores = decisionScores(p.lab)
  const hits = scores.reduce((n, s) => n + s.hits, 0)
  const decisions = scores.reduce((n, s) => n + s.total, 0)
  return (
    <div className="room progress-room">
      <header>
        <div>
          <h1>Progress</h1>
          <div className="sub">
            {countOf(tries.length, 'attempt')} since <span>{date(p.started)}</span>
          </div>
        </div>
        <button onClick={() => go('settings')}>
          <FolderHeart /> Back up or restore
        </button>
      </header>
      <div className="progress-scroll">
        <div className="pr-row">
          <Activity tries={tries} />
          <section className="pr-card pr-focus">
            <div className="pr-top">
              <div>
                <div className="eyebrow">This week’s focus</div>
                <h2>{weakness ? target : 'Mixed tactics'}</h2>
              </div>
              <Owl mood="ready" />
            </div>
            <p>
              {weakness
                ? 'You solved ' + weakness[1].hits + ' of ' + weakness[1].n + ' on your own. Try three more.'
                : 'Try three puzzles to find a tactic worth revisiting.'}
            </p>
            <button className="primary" onClick={exercise}>
              <Crosshair /> Practise {target} <ArrowRight />
            </button>
            <details>
              <summary>Your seven-day plan</summary>
              <dl>
                {[
                  ['1 · 3 · 5', 'Try three puzzles on ' + target + '.'],
                  ['2 · 4', 'Compare two moves in Think Ahead.'],
                  ['6', 'Catch up on due reviews in Today.'],
                  ['7', 'Play a slow game and review one move.'],
                ].map(([days, action]) => (
                  <div key={days}>
                    <dt>{days}</dt>
                    <dd>{action}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </section>
        </div>
        <div className="pr-row">
          <div className="pr-column">
            <section className="pr-card progress-learning">
              <h2>
                <BookOpen /> Learning
              </h2>
              <Score hits={completed.length} total={lessons.length} label="lessons finished" />
              <div className="pr-solo">
                <div>
                  <b>{completed.filter((l) => p.done[l.id].independent).length}</b> <span>without help</span>
                </div>
                <div>
                  {reviews.length ? (
                    <>
                      <b>{percent(solo(reviews), reviews.length)}</b>{' '}
                      <span>
                        solo recall ({solo(reviews)}/{reviews.length})
                      </span>
                    </>
                  ) : (
                    <span>No reviews yet</span>
                  )}
                </div>
              </div>
              <BadgeShelf chapters={chapters} />
            </section>
            <section className="pr-card progress-calc">
              <h2>
                <Layers /> Think Ahead
              </h2>
              {scores.length ? (
                <>
                  <Score hits={hits} total={decisions} label="correct decisions" />
                  {scores.map((s) => (
                    <ScoreBar
                      key={s.length}
                      label={countOf(s.length, 'decision') + ' · ' + countOf(s.drills, 'drill')}
                      hits={s.hits}
                      total={s.total}
                    />
                  ))}
                  <details>
                    <summary>How decisions count</summary>
                    <p>
                      We count correct predictions up to your first miss or hint. Verified alternatives count,
                      including shorter mates. Unverified lines stay out.
                    </p>
                  </details>
                </>
              ) : (
                <p>Predict a sequence before moving. See how far you get without a hint.</p>
              )}
              <button onClick={() => go('lab')}>
                {scores.length ? 'Practise in Think Ahead' : 'Try your first prediction'} <ArrowRight />
              </button>
            </section>
          </div>
          <div className="pr-column">
            <PuzzleReport drill={drill} table={table} />
            <GameRecord games={p.games} repeats={repeats} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Preferences() {
  const { p, set, replace, notify, info, go } = useDesk()
  const [candidate, preview] = useState<any>(),
    [confirm, reset] = useState(false)
  const [moved, move] = useState(false)
  const prefs = p.prefs
  const change = (patch: object) => set((previous: any) => ({ prefs: { ...previous.prefs, ...patch } }))
  const audible = prefs.volume > 0 && (prefs.lessonSound || prefs.sound)
  async function restore() {
    try {
      const v = await window.bw.restore()
      if (v) {
        preview(hydrate(v))
        reset(false)
      }
    } catch (e) {
      notify('Could not read this backup. ' + String(e))
    }
  }
  async function saveBackup() {
    try {
      if (await window.bw.backup(p))
        notify(phone ? 'Backup download started. Keep it in Files or Downloads.' : 'Backup saved.')
    } catch (e) {
      notify('Could not save this backup. ' + String(e))
    }
  }
  return (
    <div className="room preferences">
      <header>
        <div>
          <h1>Settings</h1>
          <div className="sub">
            {info.tour ? 'Try these settings without saving.' : 'Changes save automatically on this device.'}
          </div>
        </div>
        <div className="row">
          <button onClick={() => go('settings', { introOpen: true })}>
            <RotateCcw /> Replay introduction
          </button>
          <button onClick={() => go('learn', { guideOpen: true })}>
            <Compass />
            Quick start
          </button>
          <button className="primary" onClick={() => go('learn')}>
            Back to lesson
            <ArrowRight />
          </button>
        </div>
      </header>
      <div className="settings-grid">
        <div className="settings-column">
          {!info.tour && <SyncCard />}
          {phone && (
            <section aria-label="Offline practice">
              <PhoneInstall />
            </section>
          )}
          <section aria-label="How you learn">
            <div className="pref-row pref-toggle pref-move-first">
              <div>
                <label htmlFor="move-first">
                  <Zap /> Move first
                </label>
                <small id="move-first-help">
                  Skip the opening question on your turns. You can still predict replies and check what you
                  learned.
                </small>
              </div>
              <input
                id="move-first"
                aria-describedby="move-first-help"
                type="checkbox"
                checked={!!prefs.moveFirst}
                onChange={(e) => change({ moveFirst: e.target.checked })}
              />
            </div>
          </section>
          <section aria-labelledby="view-heading">
            <h2 id="view-heading">
              <Grid2X2 /> Board &amp; display
            </h2>
            <div className="settings-demo">
              <div className="settings-strip" aria-hidden="true">
                {['a', 'b', 'c', 'd', 'e'].map((file, index) => (
                  <span key={file} className={index === (moved ? 0 : 4) ? 'target' : ''}>
                    {file}
                  </span>
                ))}
                <img className={moved ? 'moved' : ''} src="./wr.svg" alt="" draggable={false} />
              </div>
              <div>
                <strong>Board preview</strong>
                <button
                  onClick={() => {
                    move(!moved)
                    cue('move', { volume: prefs.volume, lessonSound: prefs.sound })
                  }}
                >
                  <MoveHorizontal /> Move rook
                </button>
                <span className="settings-sr" role="status">
                  {moved ? 'Rook on the right, in column e.' : 'Rook on the left, in column a.'}
                </span>
              </div>
            </div>
            <div className="pref-row">
              <div>
                <label htmlFor="appearance">Appearance</label>
                <small id="appearance-help">Switch between light and dark screens.</small>
              </div>
              <select
                id="appearance"
                aria-describedby="appearance-help"
                value={prefs.dark ? 'dark' : 'light'}
                onChange={(e) => change({ dark: e.target.value === 'dark' })}
              >
                <option value="light">Light</option>
                <option value="dark">Dark forest</option>
              </select>
            </div>
            <div className="pref-row">
              <div>
                <label htmlFor="palette">Board palette</label>
                <small id="palette-help">Change the colours of the squares.</small>
              </div>
              <select
                id="palette"
                aria-describedby="palette-help"
                value={prefs.palette}
                onChange={(e) => change({ palette: e.target.value })}
              >
                <option value="moss">Green (default)</option>
                <option value="walnut">Walnut</option>
                <option value="slate">Slate</option>
              </select>
            </div>
            <div className="pref-row pref-slider">
              <div>
                <label htmlFor="text-size">Text size</label>
                <small id="text-size-help">Resize lesson text, buttons and menus.</small>
              </div>
              <div className="pref-level">
                <input
                  id="text-size"
                  aria-describedby="text-size-help"
                  aria-valuetext={prefs.size + '%'}
                  type="range"
                  min={90}
                  max={130}
                  step={5}
                  value={prefs.size}
                  onChange={(e) => change({ size: +e.target.value })}
                />
                <output htmlFor="text-size">{prefs.size}%</output>
              </div>
            </div>
            <div className="pref-row pref-toggle">
              <div>
                <label htmlFor="motion">Reduce motion</label>
                <small id="motion-help">Skip animations and keep square highlights.</small>
              </div>
              <input
                id="motion"
                aria-describedby="motion-help"
                type="checkbox"
                checked={!prefs.motion}
                onChange={(e) => change({ motion: !e.target.checked })}
              />
            </div>
            <details>
              <summary>How to use the board</summary>
              <dl className="settings-tips">
                <dt>Answer</dt>
                <dd>
                  {phone
                    ? 'Tap a numbered square or the matching answer.'
                    : 'Click a numbered square or press its number.'}
                </dd>
                <dt>Move</dt>
                <dd>{phone ? 'Tap' : 'Click'} a piece, then its new square. You can also drag it.</dd>
                {!phone && (
                  <>
                    <dt>Keyboard</dt>
                    <dd>
                      Tab to the board, move with the arrow keys and press Enter to select. Escape cancels.
                    </dd>
                  </>
                )}
                <dt>Type a move</dt>
                <dd>Choose Keyboard and type the two squares, like d4d7.</dd>
                <dt>Draw</dt>
                <dd>
                  {phone
                    ? 'Tap Draw an arrow above the board and drag between two squares. Draw the same arrow again to erase it.'
                    : 'Drag with the right mouse button to draw an arrow. Repeat to erase it.'}
                </dd>
              </dl>
              <small>
                Competitive games hide hints until the game ends. In frozen exercises the pieces stay in
                place.
              </small>
            </details>
          </section>
        </div>
        <div className="settings-column">
          <section aria-labelledby="sound-heading">
            <div className="settings-line">
              <h2 id="sound-heading">
                <Volume2 /> Sound effects
              </h2>
              <button
                disabled={!audible}
                aria-describedby="volume-help"
                onClick={() => cue(prefs.lessonSound ? 'success' : 'move', { volume: prefs.volume })}
              >
                <Play /> Test sound
              </button>
            </div>
            <div className="pref-row pref-toggle">
              <div>
                <label htmlFor="lesson-sound">Lesson sounds</label>
                <small id="lesson-sound-help">Hear moves, hints and answers as you practise.</small>
              </div>
              <input
                id="lesson-sound"
                aria-describedby="lesson-sound-help"
                type="checkbox"
                checked={prefs.lessonSound}
                onChange={(e) => change({ lessonSound: e.target.checked })}
              />
            </div>
            <div className="pref-row pref-toggle">
              <div>
                <label htmlFor="game-sound">Move sounds</label>
                <small id="game-sound-help">Hear a tap each time a piece moves in a game.</small>
              </div>
              <input
                id="game-sound"
                aria-describedby="game-sound-help"
                type="checkbox"
                checked={prefs.sound}
                onChange={(e) => change({ sound: e.target.checked })}
              />
            </div>
            <div className="pref-row pref-slider">
              <div>
                <label htmlFor="volume">Volume</label>
                <small id="volume-help">
                  {!prefs.volume
                    ? 'Muted. Raise the volume to hear effects.'
                    : audible
                      ? 'Set the level for both kinds of sounds.'
                      : 'Turn on a sound above to try it.'}
                </small>
              </div>
              <div className="pref-level">
                <input
                  id="volume"
                  aria-describedby="volume-help"
                  aria-valuetext={prefs.volume + '%'}
                  type="range"
                  min={0}
                  max={100}
                  value={prefs.volume}
                  onChange={(e) => change({ volume: +e.target.value })}
                />
                <output htmlFor="volume">{prefs.volume}%</output>
              </div>
            </div>
          </section>
          <section aria-labelledby="backup-heading">
            <h2 id="backup-heading">
              <FolderHeart /> Backups &amp; data
            </h2>
            <p>Save a copy of your lessons, games, notes and settings.</p>
            <div className="row backup-actions">
              <button onClick={saveBackup}>
                <Download />
                Save backup
              </button>
              <button onClick={restore}>
                <Upload />
                Preview backup
              </button>
            </div>
            {candidate && (
              <div className="stack note" role="region" aria-labelledby="restore-heading">
                <h3 id="restore-heading">Replace your current record?</h3>
                <p>
                  Backup contains {candidate.games.length} games, {candidate.attempts.length} attempts and{' '}
                  {Object.keys(candidate.done).length} completed lessons.
                </p>
                <p>
                  You have {p.games.length} games, {p.attempts.length} attempts and{' '}
                  {Object.keys(p.done).length} completed lessons here. Save a copy first to keep them.
                </p>
                <p>Restoring turns off sync on this device. Other devices keep their progress.</p>
                <div className="row">
                  <button
                    onClick={() => {
                      replace(candidate)
                      preview(null)
                    }}
                  >
                    Confirm restore
                  </button>
                  <button autoFocus onClick={() => preview(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <details>
              <summary>Where are my games saved?</summary>
              <p>
                Recent finished games sync between paired devices. Live games stay here. Export a game from
                Review → Files.
              </p>
              {phone ? (
                <small>
                  Clearing site data can erase your local games and unlink this device. Save a backup first.
                </small>
              ) : (
                <small className="settings-path">
                  {info.data}
                  {info.data.startsWith('/') ? '/' : '\\'}boardwise.sqlite
                </small>
              )}
            </details>
            <details>
              <summary>Credits and limitations</summary>
              <p>
                {lessons.length} playable lessons · {puzzles.length} Lichess puzzles (CC0). Cburnett pieces
                via python-chess, CC BY-SA 3.0. Sound effects by Kenney (CC0). Local chess.js 1.4.0 and
                Stockfish.js 19 Lite, GPLv3.{' '}
                {phone ? (
                  <a
                    href="https://github.com/AshabaJasper/Boardwise/blob/main/SOURCES.md"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Licences and engine source
                  </a>
                ) : (
                  'See resources/docs/SOURCES.md for licences and matching source.'
                )}
              </p>
              <p>
                Some draws and time limits need a referee. The engine looks ahead for a limited time and can
                miss moves.
              </p>
            </details>
            {confirm ? (
              <div className="stack note" role="alert">
                <h3>Clear your Boardwise data?</h3>
                <p>
                  This removes {p.games.length} saved games, {Object.keys(p.done).length} completed lessons,
                  challenges, notes and settings from this profile. The introduction will restart.
                </p>
                <p>Sync turns off here. Other devices and backups keep their progress.</p>
                <div className="row">
                  <button onClick={saveBackup}>
                    <Download /> Save a copy first
                  </button>
                  <button className="danger" onClick={() => replace(initial(), true)}>
                    Clear data and restart
                  </button>
                  <button autoFocus onClick={() => reset(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="danger reset-settings"
                onClick={() => {
                  reset(true)
                  preview(null)
                }}
              >
                <RotateCcw />
                Clear learning data
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
export default function Journal() {
  const { p } = useDesk()
  return p.page === 'settings' ? <Preferences /> : p.page === 'progress' ? <Progress /> : <Daily />
}
