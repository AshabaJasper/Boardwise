import { Check, Star, Trophy, Zap, Flag, Map, ArrowRight } from 'lucide-react'
import { type Chapter, type Lesson } from './academy'
import { useDesk } from './desk'
import { Burst } from './Feedback'
import { cue } from './sound'
import { recommendation, startPatch } from './journey'
import './course-guide.css'

export function PaceButton() {
  const { p, set } = useDesk()
  const fast = p.prefs.moveFirst
  return (
    <button
      type="button"
      className="pace-button"
      aria-pressed={fast}
      title={fast ? 'Show questions before each move' : 'Skip opening questions and go straight to the board'}
      onClick={() => {
        cue('step', p.prefs)
        set({ prefs: { ...p.prefs, moveFirst: !fast } })
      }}
    >
      <Zap />
      {fast ? 'Move first' : 'Guided'}
    </button>
  )
}

export function LessonTrack({
  lesson,
  spotted,
  index,
  spotting,
  complete,
  solved,
}: {
  lesson: Lesson
  spotted: boolean
  index: number
  spotting: boolean
  complete: boolean
  solved: boolean
}) {
  const { p } = useDesk()
  const short = p.prefs.moveFirst || lesson.test
  const total = lesson.steps.length
  const line = lesson.steps.map((step, i) => ({
    label: step.auto ? 'Predict' : i === index && spotting ? 'Spot it' : 'Play',
    done: i < index,
    key: i,
  }))
  const parts =
    total === 1
      ? [
          ...(!short ? [{ label: 'Spot it', done: !spotting, key: -1 }] : []),
          { label: 'Play it', done: complete, key: 0 },
          { label: 'Quick check', done: solved, key: 1 },
        ]
      : [...line, { label: 'Check', done: solved, key: total }]
  const current = parts.findIndex((step) => !step.done)
  const long = parts.length > 4
  const caption = complete
    ? solved
      ? 'Lesson complete'
      : 'Quick check'
    : lesson.steps[index]?.auto
      ? 'Predict the reply'
      : spotting
        ? 'Spot it'
        : 'Play your move'
  return (
    <div className={'lesson-steps' + (long ? ' long' : '')} role="group" aria-label="Lesson progress">
      {long && (
        <div className="step-caption">
          <span>{caption}</span>
          <span>
            {index} of {total} moves
          </span>
        </div>
      )}
      <div className="steps-row">
        {parts.map((step, i) => (
          <div
            className={'step-slot' + (step.done ? ' passed' : i === current ? ' current' : '')}
            key={step.key}
            role="group"
            aria-current={current === i ? 'step' : undefined}
            aria-label={
              'Step ' + (i + 1) + ' of ' + parts.length + ', ' + step.label + (step.done ? ', done' : '')
            }
          >
            <span className="step-fill" />
            {!long && (
              <span className="step-name">
                {step.done ? (
                  step.key === -1 && !spotted ? (
                    <Check />
                  ) : (
                    <Star className="round-star" fill="currentColor" />
                  )
                ) : null}
                {step.label}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export function Achievement({ chapter }: { chapter: Chapter }) {
  const { p } = useDesk()
  const n = chapter.lessons.filter((l) => p.done[l.id]).length
  const earned = n === chapter.lessons.length
  if (!earned) return null
  return (
    <div className="earned-strip medal" role="status">
      <span className="reward-icon">
        <Trophy />
        <Burst />
      </span>
      <div>
        <strong>{chapter.name} complete</strong>
        <div>
          {n} of {chapter.lessons.length} lessons finished
        </div>
      </div>
    </div>
  )
}

export function BadgeShelf({ chapters }: { chapters: Chapter[] }) {
  const { p, go } = useDesk()
  const earned = chapters.filter((c) => c.lessons.every((l) => p.done[l.id]))
  const { lesson, chapter, count, resuming, allDone } = recommendation(p)
  return (
    <section className="badge-shelf">
      <h3>
        <Trophy size={18} /> Chapter badges
        <small>
          {earned.length} of {chapters.length}
        </small>
      </h3>
      <div>
        {earned.map((c) => (
          <span key={c.name}>
            <Flag size={15} />
            {c.name}
          </span>
        ))}
      </div>
      {allDone && <p>You’ve finished every chapter.</p>}
      <div className="chapter-actions">
        <button className="chapter-resume" onClick={() => go('learn', startPatch(p, lesson))}>
          <b>
            <small>
              {resuming ? 'Resume' : allDone ? 'Practise' : 'Up next'} · {chapter.name} · {count}/
              {chapter.lessons.length}
            </small>
            {lesson.title}
          </b>
          <ArrowRight aria-hidden="true" />
        </button>
        <button
          aria-label="All lessons"
          title="All lessons"
          onClick={() => go('learn', { pathOpen: true, pathSuggested: true })}
        >
          <Map aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
