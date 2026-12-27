import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  Puzzle,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
} from 'lucide-react'
import { useDesk } from './desk'
import { Owl } from './Feedback'
import { startPatch } from './journey'
import { patterns, type PatternKey } from './patternFacts'
import { focusList, focusLesson, focusPuzzle, recordRetry, type Retry } from './personalPlan'
import { useGameMemory } from './useGameMemory'
import { PatternRetry } from './PatternRetry'
import './daily-focus.css'

export function useDailyFocus() {
  const { p, go, set, info } = useDesk()
  const [active, open] = useState<Retry>()
  const [explaining, explain] = useState<PatternKey>()
  const [selected, choose] = useState<PatternKey>()
  const scan = useGameMemory(!active)
  const list = useMemo(() => focusList(p), [p.owlMemory, p.owlCache, p.attempts, p.games])
  const focus = list.find((x) => x.topic === (active?.topic || selected)) || list[0]
  const topic = focus?.topic
  const puzzle = useMemo(() => topic && focusPuzzle(topic, p.attempts), [topic, p.attempts])
  const lesson = topic && focusLesson(topic, p.done)
  const startLesson = () => lesson && go('learn', startPatch(p, lesson))
  const fresh = () => {
    if (!puzzle) return
    const theme = patterns[topic].themes.find((t) => puzzle.themes.includes(t))
    go('puzzles', { arenaOpen: false, train: { ...p.train, puzzles: { id: puzzle.id, filter: { theme } } } })
  }
  const status = scan.pending ? (
    <span className="focus-checking" role="status">
      <LoaderCircle /> Checking your games · {scan.total - scan.pending - scan.failed}/{scan.total}
    </span>
  ) : scan.failed ? (
    <button className="link" onClick={scan.retry}>
      Retry game check
    </button>
  ) : null
  if (!focus || !lesson) {
    const empty = !info.tour && (
      <section className="focus-waiting">
        <Owl />
        {status || (
          <div>
            <strong>
              {scan.total || p.owlMemory?.games?.length ? 'No clear pattern yet' : 'Learn from your games'}
            </strong>
            <small>Finish a game to get a personal puzzle here.</small>
          </div>
        )}
        <button onClick={() => go('play')}>
          <Swords /> {p.game && !p.game.result ? 'Resume game' : 'Play a game'} <ArrowRight />
        </button>
      </section>
    )
    return { empty }
  }
  const { title, tip } = patterns[topic]
  const expanded = explaining === topic
  const practise = (turn: Retry) => {
    choose(topic)
    open(turn)
  }
  const retry = focus.retries[0]
  const index = list.indexOf(focus)
  const drill = active && (
    <PatternRetry
      key={active.game.id + active.finding.i}
      game={active.game}
      finding={active.finding}
      title={title}
      onExit={() => open(undefined)}
      onLesson={startLesson}
      onNext={puzzle ? fresh : undefined}
      onSolved={(solo) => set((prev: any) => recordRetry(prev, active, solo))}
    />
  )
  const card = (
    <section
      className="owl-focus"
      data-topic={topic}
      data-hits={focus.hits}
      aria-label="Your personal practice"
    >
      <div className="focus-head">
        <div className="focus-title">
          <Sparkles /> {focus.solo === 2 ? 'Focus complete' : focus.settled ? 'Keep it fresh' : 'Your focus'}
        </div>
        {status}
        <button
          className="focus-why"
          aria-expanded={expanded}
          onClick={() => explain(expanded ? undefined : topic)}
        >
          Why this? <ChevronDown />
        </button>
        {list.length > 1 && (
          <button
            className="focus-next"
            aria-label="Next focus"
            onClick={() => choose(list[(index + 1) % list.length].topic)}
          >
            {index + 1} / {list.length} <ChevronRight />
          </button>
        )}
      </div>
      <div className="focus-intro" key={topic}>
        <div className="focus-portrait">
          <Owl mood={focus.solo === 2 ? 'right' : 'ready'} />
        </div>
        <div>
          <h2>{title}</h2>
          <p>{tip}</p>
          <div className="focus-counts">
            <span className="focus-evidence" title="Gold shows games where the owl spotted this pattern">
              <span aria-hidden="true">
                {focus.recent.map((g) => (
                  <i key={g.id} className={focus.ids.has(g.id) ? 'hit' : ''} />
                ))}
              </span>
              {focus.recent.length === 1
                ? 'From your game'
                : focus.hits + ' of ' + focus.recent.length + ' games'}
            </span>
            <span title="Solve two different exercises without hints">
              <Target />
              {focus.solo}/2 solo {focus.solo === 2 && <Check />}
            </span>
          </div>
        </div>
      </div>
      <div className="focus-options">
        {retry && (
          <button className="primary" aria-label="Retry my move" onClick={() => practise(retry)}>
            <RotateCcw />
            <span>
              Retry my move
              <small>
                {retry.game.side === 'w' ? 'White' : 'Black'} · Move {parseInt(retry.finding.num)}
              </small>
            </span>
            <ChevronRight />
          </button>
        )}
        {puzzle && (
          <button className={retry ? 'focus-puzzle' : 'primary'} aria-label="Fresh puzzle" onClick={fresh}>
            <Puzzle />
            <span>
              Fresh puzzle<small>{puzzle.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move</small>
            </span>
            <ChevronRight />
          </button>
        )}
        <button className="focus-learn" aria-label="Start lesson" onClick={startLesson}>
          <BookOpen />
          <span>
            Start lesson<small>{lesson.title}</small>
          </span>
          <ChevronRight />
        </button>
      </div>
      {expanded && (
        <div className="focus-details">
          <p>
            Each gold mark is one game where I spotted this. Solve two different exercises without hints to
            complete it.
          </p>
          {!retry && <p>Your exact move is on the device where you played. Try a fresh puzzle here.</p>}
          {focus.retries.length > 1 && (
            <div className="row">
              {focus.retries.map((r) => (
                <button key={r.game.id} onClick={() => practise(r)}>
                  <RotateCcw />
                  {new Date(r.game.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  {' · '}
                  {r.finding.move!.slice(0, 2)} → {r.finding.move!.slice(2, 4)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
  return { card, drill }
}
