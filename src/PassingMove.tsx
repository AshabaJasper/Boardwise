import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, PlayCircle, RotateCcw } from 'lucide-react'
import { type Lesson } from './academy'
import { useDesk } from './desk'
import { Owl, TutorAudio } from './Feedback'
import { passingPush } from './passingPush'
import { Stage } from './Stage'

type Push = NonNullable<ReturnType<typeof passingPush>>

function Preview({
  title,
  push,
  manual,
  animate,
  close,
}: {
  title: string
  push: Push
  manual: boolean
  animate: boolean
  close: () => void
}) {
  const { move, crossed } = push
  const [moved, setMoved] = useState(false)
  useEffect(() => {
    if (!animate || (moved && manual)) return
    const timer = window.setTimeout(() => (moved ? close() : setMoved(true)), moved ? 1500 : 650)
    return () => window.clearTimeout(timer)
  }, [animate, moved, manual, close])

  return (
    <Stage
      title={title}
      subtitle="En passant · Black’s last move"
      fen={move.before}
      moves={[move.lan]}
      cursor={Number(moved)}
      filmStep={Number(moved)}
      locked
      hideMoves
      inlineAsk
      isLesson
      highlights={[moved ? crossed : move.from]}
      arrows={moved ? [move.lan] : []}
      trail={{ squares: moved ? [move.from, crossed, move.to] : [move.from], id: Number(moved) }}
    >
      <div className="stack bw-lesson owl-lesson passing-preview">
        <div className="owl-heading">
          <Owl />
          <h2>Watch the black pawn</h2>
          <TutorAudio />
        </div>
        <section className="lesson-film" aria-live="polite">
          <div className="pawn-push" aria-hidden="true">
            <div>
              <span>{!moved && <img src="./bp.svg" alt="" />}</span>
              {move.from}
            </div>
            <ArrowRight />
            <div className={moved ? 'crossed' : ''}>
              <span>{moved && <i />}</span>
              {moved ? crossed : '…'}
            </div>
            <ArrowRight />
            <div>
              <span>{moved && <img src="./bp.svg" alt="" />}</span>
              {move.to}
            </div>
          </div>
          <p>
            {moved
              ? 'It passed through ' + crossed + ' to reach ' + move.to + '.'
              : 'It can move two squares from ' + move.from + '.'}
          </p>
          {manual && (
            <button onClick={() => setMoved(!moved)}>
              {moved ? <RotateCcw /> : <PlayCircle />}
              {moved ? 'Watch again' : 'Show move'}
            </button>
          )}
          <button className="primary" onClick={close}>
            {moved ? 'Your turn' : 'Skip to your turn'} <ArrowRight />
          </button>
        </section>
      </div>
    </Stage>
  )
}

export function usePassingMove(lesson: Lesson, enabled: boolean, autoplay: boolean) {
  const { p } = useDesk()
  const push = useMemo(() => (enabled ? passingPush(lesson) : undefined), [enabled, lesson])
  const [session, setSession] = useState<{ id: string; manual: boolean }>()
  const close = useCallback(() => setSession({ id: lesson.id, manual: false }), [lesson.id])
  useEffect(() => {
    if (!push) setSession(undefined)
  }, [push])
  const animate = !!push && !!p.prefs.motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const manual = session?.id === lesson.id && session.manual
  const active = !!push && (manual || (autoplay && animate && session?.id !== lesson.id))
  const preview = active && push && (
    <Preview
      key={lesson.id}
      title={lesson.title}
      push={push}
      manual={manual}
      animate={animate}
      close={close}
    />
  )
  const replay = push && (
    <button className="film-link" onClick={() => setSession({ id: lesson.id, manual: true })}>
      <PlayCircle />
      Replay Black’s move
    </button>
  )
  return { active, preview, replay }
}
