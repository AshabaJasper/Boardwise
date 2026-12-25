import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  LocateFixed,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Crown,
  Flag,
  Puzzle,
  Repeat2,
  RotateCcw,
  ScanEye,
  Search,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react'
import { chapters, lessons, replay, type Lesson } from './academy'
import { useDesk } from './desk'
import { Owl } from './Feedback'
import { goals } from './lessonGoals'
import { goalFor, recommendation, savedLesson } from './journey'
import './lesson-path.css'
import './course-guide.css'

function searchKey(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').trim()
}

const directory = chapters.flatMap((chapter, index) =>
  chapter.lessons.map((lesson, number) => ({
    lesson,
    index,
    number,
    key: searchKey(
      [
        chapter.name,
        lesson.title,
        goals[lesson.id],
        lesson.intro,
        lesson.takeaway,
        lesson.test ? 'chapter test challenge' : '',
      ].join(' '),
    ),
  })),
)

// Use the topic of the lesson. Deriving the icon from the first move would give away some answers.
const chapterIcons = [
  BookOpen,
  Shield,
  Sparkles,
  ScanEye,
  BookOpen,
  Swords,
  Crown,
  Compass,
  Target,
  Flag,
  Puzzle,
  Clock3,
]
const topics: Record<string, 'r' | 'b' | 'q' | 'n' | 'p' | 'k' | LucideIcon> = {
  'c01-l01': 'r',
  'c01-l02': 'r',
  'c01-l03': 'b',
  'c01-l04': 'q',
  'c01-l05': 'n',
  'c01-l06': 'p',
  'c01-l07': 'p',
  'c01-l08': 'k',
  'c02-l01': 'k',
  'c02-l03': Swords,
  'c02-l04': Crown,
  'c02-l05': 'k',
  'c02-l06': Flag,
  'c03-l01': 'k',
  'c03-l02': 'r',
  'c03-l03': 'p',
  'c03-l04': 'q',
  'c03-l05': 'n',
  'bw-transit': Shield,
  'bw-window': Clock3,
  'c04-l01': BookOpen,
  'c04-l03': Shield,
  'c04-l04': Shield,
  'c04-l05': Repeat2,
  'bw-disambiguation': 'n',
  'bw-draw-clock': Clock3,
  'c05-l02': Swords,
  'c05-l03': Shield,
  'c05-l04': Swords,
  'c05-l05': Shield,
  'c05-l06': Target,
  'bw-decline-legal': Shield,
  'c06-l02': 'p',
  'c06-l03': Shield,
  'c06-l04': 'k',
  'c06-l05': ScanEye,
  'bw-deflect': 'k',
  'bw-magnet': Target,
  'bw-clear': Compass,
  'c07-l02': 'r',
  'c07-l03': 'n',
  'c07-l04': 'k',
  'c07-l05': 'r',
  'c08-l03': Shield,
  'c08-l04': Shield,
  'c08-l05': Shield,
  'bw-qg': Swords,
  'c09-l01': 'n',
  'c09-l02': 'r',
  'c09-l03': 'k',
  'c09-l04': 'p',
  'c09-l05': Repeat2,
  'bw-bishop-pair': 'b',
  'c10-l01': 'p',
  'c10-l02': 'k',
  'c10-l03': Shield,
  'c10-l04': 'k',
  'c10-l05': 'r',
  'c10-l06': 'n',
  'bw-queen-box': 'q',
  'bw-keys': Target,
  'bw-distant': 'p',
  'bw-lucena': 'r',
  'bw-philidor': Shield,
  'c11-l01': 'k',
  'c11-l02': Target,
  'c11-l03': BookOpen,
  'c11-l04': 'k',
  'bw-opera': BookOpen,
  'bw-rally': Swords,
  'bw-loss': ScanEye,
  'bw-repertoire': BookOpen,
}
function Badge({ lesson, chapter }: { lesson: Lesson; chapter: number }) {
  if (lesson.test) return <Trophy className="lp-trophy" aria-hidden="true" />
  const Topic = topics[lesson.id] || chapterIcons[chapter] || BookOpen
  return typeof Topic === 'string' ? (
    <img src={'./w' + Topic + '.svg'} alt="" draggable={false} />
  ) : (
    <Topic aria-hidden="true" />
  )
}

function Position({ lesson, line }: { lesson: Lesson; line: string[] }) {
  const board = replay(lesson.fen, line)
  const cells = board.board().flat()
  if (lesson.fen.split(' ')[1] === 'b') cells.reverse()
  const last = line.at(-1)
  return (
    <span className="lp-position" aria-hidden="true">
      {cells.map((piece, index) => {
        const i = lesson.fen.split(' ')[1] === 'b' ? 63 - index : index
        const sq = 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8))
        const moved = last?.slice(0, 2) === sq || last?.slice(2, 4) === sq
        return (
          <span
            key={sq}
            className={moved ? 'lp-moved' : ((index % 8) + Math.floor(index / 8)) % 2 ? 'lp-dark' : ''}
          >
            {piece && <img src={'./' + piece.color + piece.type + '.svg'} alt="" draggable={false} />}
          </span>
        )
      })}
    </span>
  )
}

function ChapterRail({
  selected,
  suggested,
  change,
}: {
  selected: number
  suggested: number
  change: (index: number) => void
}) {
  const { p } = useDesk()
  return (
    <div role="navigation" aria-label="Jump to chapter" className="lp-rail">
      {chapters.map((chapter, n) => {
        const progress = chapter.lessons.filter((l) => p.done[l.id]).length
        const complete = progress === chapter.lessons.length
        const Icon = complete ? Check : chapterIcons[n] || BookOpen
        const title =
          n + 1 + '. ' + chapter.name + ' · ' + progress + ' of ' + chapter.lessons.length + ' done'
        return (
          <button
            key={chapter.name}
            onClick={() => change(n)}
            aria-label={'Chapter ' + title}
            title={title}
            aria-current={selected === n ? 'step' : undefined}
            className={
              complete ? 'lp-passed' : suggested === n ? 'lp-suggested' : progress ? 'lp-started' : ''
            }
          >
            <Icon aria-hidden="true" />
            {n + 1}
          </button>
        )
      })}
    </div>
  )
}

type Props = {
  active: string
  open: (id: string, restart?: boolean) => void
  close: () => void
  back: () => void
}
export function LessonPath({ active, open, close, back }: Props) {
  const { p, go } = useDesk()
  const recommended = recommendation(p)
  const home = chapters.indexOf(recommended.chapter)
  const [index, change] = useState(home)
  const [query, write] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const route = useRef<HTMLDivElement>(null)
  const activeNode = useRef<HTMLButtonElement>(null)
  const chapter = chapters[index]
  const key = searchKey(query)
  const matches = key
    ? directory.filter((item) => key.split(/\s+/).every((word) => item.key.includes(word)))
    : []
  const total = chapter.lessons.length
  const count = chapter.lessons.filter((l) => p.done[l.id]).length
  const done = lessons.filter((l) => p.done[l.id]).length
  const browsing = index !== home && !key
  const focus = browsing
    ? chapter.lessons.find((l) => !p.done[l.id]) || chapter.lessons[0]
    : recommended.lesson
  const saved = savedLesson(p, focus)
  const line: string[] = saved?.moves || []
  const revisit = !!p.done[focus.id] && !saved
  const chapterOfFocus = browsing ? index : home
  const spotlight = chapters[chapterOfFocus].lessons.indexOf(focus)
  const nextChapter = chapters[index + 1]
  function take(lesson: Lesson) {
    const id = lesson.id
    if (p.done[id] && !savedLesson(p, lesson)) open(id, true)
    else if (id === active) close()
    else open(id)
  }
  function clear() {
    write('')
    search.current?.focus()
  }
  useLayoutEffect(() => {
    if (!route.current) return
    route.current.scrollTop = 0
    activeNode.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index, key])
  return (
    <section
      className="lesson-path"
      aria-labelledby="lp-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          if (query) clear()
          else back()
        }
      }}
    >
      <div className="lp-toolbar">
        <button onClick={back} autoFocus aria-label="Back" title="Go back">
          <ArrowLeft />
          <span>Back</span>
        </button>
        <h1 id="lp-title">Lesson path</h1>
        <span className="lp-total">
          {done} of {lessons.length} done
        </span>
        <div className="lp-find">
          <Search aria-hidden="true" />
          <input
            ref={search}
            aria-label="Find a lesson"
            value={query}
            onChange={(e) => write(e.target.value)}
            placeholder="Find a lesson"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length === 1) take(matches[0].lesson)
            }}
          />
          {query && (
            <button aria-label="Clear search" onClick={clear}>
              <X />
            </button>
          )}
        </div>
        <button
          onClick={() => go('learn', { guideOpen: true })}
          aria-label="Guide"
          title="Quick start · How Boardwise works"
        >
          <CircleHelp />
          <span>Guide</span>
        </button>
      </div>
      <div className="lp-body">
        <div className="lp-chart">
          <div className="lp-overview">
            {key ? (
              <div className="lp-chapter">
                <h2 role="status">{matches.length === 1 ? '1 lesson' : matches.length + ' lessons'}</h2>
                <button className="link" onClick={clear}>
                  Show path
                </button>
              </div>
            ) : (
              <div className="lp-chapter">
                <div className="lp-switch">
                  <small>
                    Chapter {index + 1} of {chapters.length}
                  </small>
                  <h2>
                    {chapter.name}
                    <ChevronDown />
                  </h2>
                  <select
                    value={index}
                    aria-label="Choose chapter"
                    onChange={(e) => change(Number(e.target.value))}
                  >
                    {chapters.map((c, n) => (
                      <option value={n} key={c.name}>
                        {n + 1}. {c.name} · {c.lessons.filter((l) => p.done[l.id]).length}/{c.lessons.length}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lp-progress" role="status">
                  <small>
                    {count} of {total} done
                  </small>
                  <progress max={total} value={count} aria-label={chapter.name + ' progress'} />
                </div>
                <div className="lp-prevnext">
                  <button
                    aria-label="Previous chapter"
                    title={chapters[index - 1]?.name || 'Previous chapter'}
                    onClick={() => change(index - 1)}
                    disabled={index === 0}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next chapter"
                    title={nextChapter?.name || 'Next chapter'}
                    onClick={() => change(index + 1)}
                    disabled={index === chapters.length - 1}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
            {!key && <ChapterRail selected={index} suggested={home} change={change} />}
          </div>
          <div className="lp-scroll" ref={route}>
            {key ? (
              <div className="lp-matches">
                {matches.map((item) => {
                  const l = item.lesson
                  return (
                    <button
                      key={l.id}
                      onClick={() => take(l)}
                      aria-label={(l.test ? 'Challenge · ' : '') + l.title}
                      aria-current={focus === l ? 'step' : undefined}
                    >
                      <span className="lp-thumb">
                        <Badge lesson={l} chapter={item.index} />
                      </span>
                      <span>
                        <small>
                          {chapters[item.index].name} · {l.test ? 'Challenge' : 'Lesson ' + (item.number + 1)}
                        </small>
                        <strong>{l.title}</strong>
                      </span>
                      {p.done[l.id] && <Check />}
                      <ArrowRight />
                    </button>
                  )
                })}
                {!matches.length && (
                  <div className="lp-empty">
                    <Owl mood="again" />
                    <h3>Try a piece or an opening</h3>
                    <button onClick={() => write('rook')}>Rook</button>
                    <button onClick={() => write('Italian Game')}>Italian Game</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="lp-map">
                <ol className="lp-route" key={index} aria-label={chapter.name + ' lessons'}>
                  {chapter.lessons.map((l, n) => {
                    const finished = p.done[l.id]
                    const here = focus === l
                    const paused = !!savedLesson(p, l)
                    const cue = paused
                      ? 'Resume'
                      : here
                        ? revisit
                          ? 'Practise again'
                          : browsing
                            ? 'Start here'
                            : 'Up next'
                        : ''
                    const odd = Math.floor(n / 3) % 2 === 1
                    const side = odd ? 3 - (n % 3) : (n % 3) + 1
                    const bend = n % 3 === 2
                    const bridge = n + 1 < total
                    const next = bridge ? chapter.lessons[n + 1] : undefined
                    const linked = finished && next && (p.done[next.id] || next === focus)
                    const status = finished?.independent ? 'Solved on your own' : finished ? 'Practised' : ''
                    const label = (l.test ? 'Challenge · ' : '') + l.title
                    return (
                      <li
                        key={l.id}
                        style={{ gridRow: Math.floor(n / 3) + 1, gridColumn: side }}
                        className={
                          (finished ? 'lp-done ' : '') +
                          (l.test ? 'lp-test ' : '') +
                          (here ? 'lp-current' : '')
                        }
                      >
                        {bridge && (
                          <svg
                            className={
                              'lp-track ' +
                              (odd ? 'lp-backward ' : '') +
                              (linked ? 'lp-linked ' : '') +
                              (bend ? 'lp-turn' : '')
                            }
                            aria-hidden="true"
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                          >
                            <path
                              d={bend ? 'M 0 0 C 53 0 53 100 0 100' : 'M 0 0 H 100'}
                              vectorEffect="non-scaling-stroke"
                            />
                          </svg>
                        )}
                        <button
                          onClick={() => take(l)}
                          ref={l === focus ? activeNode : undefined}
                          aria-label={label}
                          aria-describedby={'lp-goal-' + n}
                          title={[goals[l.id], status].filter(Boolean).join(' · ') || label}
                          aria-current={here ? 'step' : undefined}
                        >
                          <span className="lp-medal" aria-hidden="true">
                            <Badge lesson={l} chapter={index} />
                            <span className="lp-index">{n + 1}</span>
                            {finished && (
                              <span className="lp-earned">
                                {finished.independent ? <Star fill="currentColor" /> : <Check />}
                              </span>
                            )}
                          </span>
                          <span className="lp-name">
                            {l.test ? 'Challenge · ' : ''}
                            {l.title}
                          </span>
                          {cue && (
                            <span className="lp-here">
                              {paused && <Bookmark size={13} fill="currentColor" aria-hidden="true" />}
                              {cue}
                            </span>
                          )}
                          <span hidden id={'lp-goal-' + n}>
                            {[cue, status, goals[l.id]].filter(Boolean).join('. ')}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {nextChapter && (
                  <button
                    className="lp-chapter-link"
                    onClick={() => change(index + 1)}
                    aria-label={'Explore chapter ' + (index + 2) + ' · ' + nextChapter.name}
                  >
                    <Flag aria-hidden="true" />
                    <small>Chapter {index + 2}</small>
                    <strong>{nextChapter.name}</strong>
                    <ArrowRight aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <aside className="lp-next" aria-label="Continue learning">
          {browsing && (
            <button className="lp-locate" onClick={() => change(home)}>
              <LocateFixed aria-hidden="true" />
              <span>
                <small>{recommended.allDone ? 'Course start' : 'Back to my lesson'}</small>
                <strong>{recommended.lesson.title}</strong>
              </span>
            </button>
          )}
          <div className="lp-prompt" key={focus.id}>
            <div className="lp-kicker">
              <Owl mood={revisit ? 'right' : 'ready'} />
              <span>
                {saved ? 'Pick up here' : revisit ? 'Practise again' : browsing ? 'Start here' : 'Up next'}
                <small>
                  Chapter {chapterOfFocus + 1} ·{' '}
                  {focus.test
                    ? 'Challenge'
                    : 'Lesson ' + (spotlight + 1) + ' of ' + chapters[chapterOfFocus].lessons.length}
                </small>
              </span>
            </div>
            <h2>{focus.title}</h2>
            <p>{goals[focus.id] || goalFor(focus)}</p>
            <button className="lp-preview" onClick={() => take(focus)} aria-label="Open this position">
              <Position lesson={focus} line={line.slice(0, saved?.cursor ?? line.length)} />
            </button>
            <div className="lp-action">
              <button className="primary" onClick={() => take(focus)}>
                {revisit
                  ? 'Practise again'
                  : saved
                    ? 'Resume lesson'
                    : focus.test
                      ? 'Start challenge'
                      : 'Start lesson'}{' '}
                <ArrowRight />
              </button>
              {saved && (
                <button
                  aria-label="Restart lesson"
                  title="Restart lesson"
                  onClick={() => open(focus.id, true)}
                >
                  <RotateCcw />
                </button>
              )}
            </div>
          </div>
          <div className="lp-shortcuts">
            <button onClick={() => open(lessons[0].id, true)}>
              <RotateCcw />
              Start from zero
            </button>
            <button onClick={() => go('study')}>
              <Crown />
              The king’s escape to h7
            </button>
          </div>
        </aside>
      </div>
    </section>
  )
}
