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
  // Keep the same steps on screen when a numbered question turns into a
  // move. The bonus is optional, since the last move already saves the lesson.
  const parts = lesson.steps.flatMap((step, i) => {
    const done = complete || i < index
    const play = { label: step.auto ? 'Predict' : 'Play', done, key: 'move-' + i }
    if (short || step.auto) return [play]
    const spot = { label: 'Spot', done: done || (i === index && !spotting), key: 'spot-' + i }
    return [spot, play]
  })
  parts.push({ label: 'Bonus', done: solved, key: 'bonus' })
  const current = parts.findIndex((step) => !step.done)
  const long = parts.length > 4
  const slots = long ? parts.slice(0, -1) : parts
  return (
    <div className={'lesson-steps' + (long ? ' long' : '')} role="group" aria-label="Lesson progress">
      {long && (
        <div className="step-caption">
          <span>{parts[current]?.label ?? 'Complete'}</span>
          <span>
            {current < 0
              ? 'All steps done'
              : current === parts.length - 1
                ? 'Move saved'
                : 'Step ' + (current + 1) + ' of ' + (parts.length - 1)}
          </span>
        </div>
      )}
      <div className="steps-row">
        {slots.map((step, i) => (
          <div
            className={'step-slot' + (step.done ? ' passed' : i === current ? ' current' : '')}
            key={step.key}
            role="group"
            aria-current={current === i ? 'step' : undefined}
            aria-label={
              (step.key === 'bonus'
                ? 'Optional bonus'
                : 'Step ' + (i + 1) + ' of ' + (parts.length - 1) + ', ' + step.label) +
              (step.done ? ', done' : '')
            }
          >
            <span className="step-fill" />
            {!long && (
              <span className="step-name">
                {step.done ? (
                  step.label === 'Spot' && !spotted ? (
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
      <strong>{chapter.name} complete</strong>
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
