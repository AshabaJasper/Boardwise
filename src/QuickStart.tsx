import { useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronRight,
  Crown,
  Crosshair,
  Flag,
  Layers,
  Map,
  MessagesSquare,
  Play,
  Puzzle,
  Settings,
  Star,
  X,
  Zap,
  Trophy,
} from 'lucide-react'
import { lessons, chapters, pieceNames } from './academy'
import { useDesk } from './desk'
import { Burst, Owl, useDigits, TutorAudio } from './Feedback'
import { cue } from './sound'
import { recommendation, startPatch, goalFor, warmups } from './journey'
import { Woodland } from './Woodland'

export const roomHelp: Record<string, string> = {
  today: 'Plan a short practice session.',
  learn: 'Follow the lessons at your own pace.',
  puzzles: 'Pick a skill or mix positions from real games.',
  lab: 'Plan your move, their reply and your next move.',
  play: 'Choose a computer level or face a friend.',
  review: 'Replay a game and try other moves.',
  progress: 'See your badges and what to revisit.',
  study: 'Explore a king’s escape and three endings.',
  coach: 'Try out an idea on a copy of your board.',
  arena: 'Survive traps and practise a rematch.',
  settings: 'Change the board, sounds and lesson pace.',
}
const rooms = [
  ['today', 'Today', CalendarDays],
  ['arena', 'Challenge room', Trophy],
  ['play', 'Play', Play],
  ['puzzles', 'Puzzles', Puzzle],
  ['learn', 'Learn', BookOpen],
  ['lab', 'Think Ahead', Crosshair],
  ['review', 'Review', Layers],
  ['progress', 'Progress', ChartNoAxesColumnIncreasing],
  ['study', 'King’s escape', Crown],
  ['coach', 'Coach', MessagesSquare],
  ['settings', 'Settings', Settings],
] as const
const cells = Array.from('4321', (r) => Array.from('abcd', (f) => f + r)).flat()
const at = (s: string) => ({ x: cells.indexOf(s) % 4, y: Math.floor(cells.indexOf(s) / 4) })

function Warmup({ begin }: { begin: () => void }) {
  const { p } = useDesk()
  const [i, change] = useState(0)
  const [guess, pick] = useState('')
  const [pulse, reset] = useState(0)
  const q = warmups[i],
    round = i % 3
  const hit = guess === q.answer
  const end = hit && round === 2
  const piece = pieceNames[q.piece]
  function choose(n: number) {
    if (hit || !q.targets[n]) return
    const right = q.targets[n] === q.answer
    pick(q.targets[n])
    reset((k) => k + 1)
    cue(right ? (round === 2 ? 'complete' : 'success') : 'retry', p.prefs)
  }
  useDigits(hit ? 0 : 3, choose)
  function next() {
    pick('')
    change((i + 1) % warmups.length)
    cue('step', p.prefs)
  }
  const origin = at(q.from),
    dest = at(q.answer)
  return (
    <article className="mini-round" aria-label="Board warm-up">
      <div className="qs-title">
        <h2>
          <Zap />
          Quick warm-up
        </h2>
        <div className="qs-stars" aria-label={round + Number(hit) + ' of 3 stars'}>
          {[0, 1, 2].map((n) => (
            <Star key={n} className={n < round + Number(hit) ? 'won' : ''} />
          ))}
        </div>
        <TutorAudio compact />
      </div>
      <div className="round-core">
        <div key={i} className="pocket-board" role="group" aria-label="Part of a chessboard, from a1 to d4">
          {cells.map((s) => {
            const n = q.targets.indexOf(s),
              on = s === guess
            const tile = (
              <span
                aria-hidden="true"
                className={'mini-tile' + (n >= 0 ? ' target' : '') + (on ? (hit ? ' good' : ' bad') : '')}
              >
                {n >= 0 && <span className="mini-number">{on ? hit ? <Check /> : <X /> : n + 1}</span>}
              </span>
            )
            return n >= 0 ? (
              <button
                type="button"
                key={s}
                aria-label={'Square ' + (n + 1) + ', ' + s}
                className="mini-cell"
                disabled={hit}
                onClick={() => choose(n)}
              >
                {tile}
              </button>
            ) : (
              <div key={s} className="mini-cell">
                {tile}
              </div>
            )
          })}
          {hit && (
            <svg className="mini-line" viewBox="0 0 4 4" aria-hidden="true">
              <path
                d={
                  'M' +
                  (origin.x + 0.5) +
                  ' ' +
                  (origin.y + 0.5) +
                  (q.piece === 'n' ? 'V' + (dest.y + 0.5) : '') +
                  'L' +
                  (dest.x + 0.5) +
                  ' ' +
                  (dest.y + 0.5)
                }
                pathLength="1"
              />
            </svg>
          )}
          <img
            draggable="false"
            className={'mini-piece' + (hit ? ' moved' : '')}
            src={'./w' + q.piece + '.svg'}
            alt={'White ' + piece}
            style={
              {
                '--x': origin.x,
                '--y': origin.y,
                '--dx': dest.x - origin.x,
                '--dy': dest.y - origin.y,
              } as CSSProperties
            }
          />
        </div>
        <div className="round-text">
          <small>{end ? 'Three stars earned' : 'Question ' + (round + 1) + ' of 3'}</small>
          <div aria-live="polite" key={pulse}>
            <h3>{hit ? (end ? 'Round complete!' : 'That’s it!') : 'Where can the ' + piece + ' go?'}</h3>
            <p className={guess ? (hit ? 'right' : 'again') : ''}>
              {hit ? q.why : guess ? q.misses[guess] : q.rule}
            </p>
          </div>
          {!hit ? (
            <div className="mini-keys">
              Tap a number or press{' '}
              <span className="key-trio">
                <kbd>1</kbd>
                <kbd>2</kbd>
                <kbd>3</kbd>
              </span>
            </div>
          ) : (
            <div className="round-actions">
              {end && (
                <button className="primary" onClick={begin}>
                  Go to lesson <ArrowRight />
                </button>
              )}
              <button className={end ? 'link' : 'primary'} onClick={next}>
                {end ? 'Another round' : 'Next piece'}
                {!end && <ArrowRight />}
              </button>
              {end && <Burst />}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
export function QuickStart() {
  const { p, go, ask } = useDesk()
  const { lesson, chapter, count, resuming, allDone } = recommendation(p)
  const [more, expand] = useState(false)
  const first = lesson === lessons[0] && !Object.keys(p.done).length
  const start = () => {
    cue('step', p.prefs)
    go('learn', startPatch(p, lesson))
  }
  const name = resuming
    ? 'Resume lesson'
    : allDone
      ? 'Practise again'
      : lesson.test
        ? 'Start challenge'
        : 'Start lesson'
  const path = () => go('learn', { pathOpen: true, pathSuggested: true })
  const remaining = chapter.lessons.length - count
  function visit(id: string) {
    if (id === 'arena') return go('puzzles', { arenaOpen: true })
    if (id === 'learn') return path()
    if (id === 'coach') {
      const l = lessons.find((l) => l.id === p.train.learn?.id) || lessons[0]
      return ask({ fen: l.fen, moves: p.train.learn?.moves || [], title: l.title })
    }
    go(id)
  }
  return (
    <div className="quick-start" aria-label="Quick start">
      <div className="qs-wrap">
        <section className="qs-banner">
          <div className="qs-scene">
            <Woodland />
          </div>
          <div className="qs-info">
            <div className="qs-kicker">
              <Flag size={17} /> Chapter {chapters.indexOf(chapter) + 1} <span>·</span> {chapter.name}
            </div>
            <h1>{lesson.title}</h1>
            <p>{goalFor(lesson)}</p>
            <div className="qs-track" aria-label="Chapter progress">
              <div className="qs-pips" aria-hidden="true">
                {chapter.lessons.map((l) => (
                  <i key={l.id} className={p.done[l.id] ? 'done' : l === lesson ? 'next' : ''} />
                ))}
              </div>
              <span>
                {first
                  ? 'Lesson 1 of ' + chapter.lessons.length
                  : count + ' of ' + chapter.lessons.length + ' complete'}
              </span>
            </div>
            <div className="qs-actions">
              <button type="button" className="start-now" onClick={start}>
                {lesson.test ? <Trophy /> : null}
                {name} <ArrowRight />
              </button>
              <button className="map-open" onClick={path}>
                <Map /> All lessons
              </button>
            </div>
          </div>
          <div className="qs-float" aria-hidden="true">
            <Owl mood={count > 0 ? 'right' : 'ready'} />
          </div>
          <span className="qs-label">
            {resuming
              ? 'Pick up where you left off'
              : remaining === 1
                ? 'One lesson to go!'
                : allDone
                  ? 'Every chapter complete'
                  : first
                    ? 'Start here'
                    : 'Up next'}
          </span>
        </section>
        <div className="qs-lower">
          <Warmup begin={start} />
          <article className="tool-list">
            <div className="qs-title">
              <h2>Find your way</h2>
              <button className="link" aria-expanded={more} onClick={() => expand(!more)}>
                {more ? 'Show less' : 'All tools'} <ChevronRight />
              </button>
            </div>
            <div className={'room-options' + (more ? ' expanded' : '')}>
              {rooms.slice(0, more ? rooms.length : 3).map(([id, label, Icon]) => (
                <button key={id} aria-label={'Open ' + label} onClick={() => visit(id)}>
                  <span className={'room-icon ' + id}>
                    <Icon />
                  </span>
                  <span>
                    <b>{label}</b>
                    <small>{roomHelp[id]}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </article>
        </div>
      </div>
    </div>
  )
}
