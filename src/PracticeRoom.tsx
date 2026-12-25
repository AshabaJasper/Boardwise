import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Dumbbell,
  Eye,
  GitBranch,
  Lightbulb,
  RotateCcw,
  Undo2,
  Swords,
  BookOpen,
} from 'lucide-react'
import { accepted, replay, sideName, type Lesson } from './academy'
import { useDesk } from './desk'
import { Stage } from './Stage'
import { Owl, TutorAudio, Verdict } from './Feedback'
import { lessonFilm } from './lessonFilm'
import { MoveTutorial } from './MoveTutorial'
import { specialCorrection, teachPlan } from './teachPlan'
import { freePlayCues, quickReason, rehearsalCues } from './round'
import { reactToMove } from './gameReactions'
import { cue } from './sound'

function legal(fen: string, move?: string) {
  if (!move) return false
  try {
    replay(fen, [move])
    return true
  } catch {
    return false
  }
}

export function PracticeRoom({
  lesson,
  moves,
  attempt,
  back,
  restart,
  helped,
}: {
  lesson: Lesson
  moves: string[]
  attempt?: string
  back: () => void
  restart: () => void
  helped: () => void
}) {
  const { p, play, review } = useDesk()
  const { fen, steps } = lesson
  // A completed exercise and a pending opponent reply both replay the last decision.
  let start = Math.min(moves.length, steps.length - 1)
  while (start > 0 && steps[start].auto) start--
  const opening = moves.slice(0, start)
  const live = replay(fen, moves)
  const freeStart = live.isGameOver() ? opening : moves
  const [drill, rehearse] = useState(opening)
  const [branch, explore] = useState(freeStart)
  const [free, switchMode] = useState(false)
  const [warning, warn] = useState<{ u: string; reason: string }>()
  const [tip, hint] = useState(false)
  const [frame, film] = useState(-1)
  const [run, bump] = useState(0)
  const line = free ? branch : drill
  const ply = line.length
  const board = useMemo(() => replay(fen, line), [fen, line])
  const pos = board.fen()
  const over = board.isGameOver()
  const prev = board.history({ verbose: true }).at(-1)
  const step = steps[drill.length]
  const plan = useMemo(() => teachPlan(lesson, drill), [lesson, drill])
  const demoBoard = useMemo(
    () => (free || !step ? board : replay(fen, [...drill, step.move])),
    [board, free, step, drill, fen],
  )
  const match = demoBoard !== board ? demoBoard.history({ verbose: true }).at(-1) : undefined
  const reaction = free && prev ? reactToMove(prev) : undefined
  const demo = match || prev
  const scene = demo && frame >= 0 ? lessonFilm(demo, demoBoard)[frame] : undefined
  const result = prev && (free ? board.isDraw() : !step) ? lessonFilm(prev, board)[2] : undefined
  const display = scene && match ? [...line, match.lan] : line
  const undoable = ply > (free ? freeStart.length : start)
  const reset = () => {
    hint(false)
    warn(undefined)
    film(-1)
    bump((n) => n + 1)
  }
  function tab(next: boolean) {
    if (free === next) return
    switchMode(next)
    reset()
  }
  function undo() {
    reset()
    if (free) explore(branch.slice(0, -1))
    else {
      let end = ply - 1
      while (end > start && steps[end].auto) end--
      rehearse(drill.slice(0, end))
    }
  }
  function miss(u: string, reason: string) {
    hint(false)
    warn({ u, reason: (!free && specialCorrection(lesson, ply, u)) || reason })
    cue('retry', p.prefs)
  }
  function move(u: string) {
    if (free) {
      warn(undefined)
      explore([...branch, u])
    } else if (step) {
      if (!accepted(pos, u, step.move, step.any)) return miss(u, quickReason(pos, u, step))
      hint(false)
      warn(undefined)
      rehearse([...drill, u])
      if (ply + 1 === steps.length) cue('success', p.prefs)
    }
  }
  useEffect(() => {
    function close(event: KeyboardEvent) {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        document.querySelector('dialog[open],[role="dialog"],.promotion,.san')
      )
        return
      if (frame >= 0) film(-1)
      else back()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [back, frame])
  const guidance = match && !step?.auto ? rehearsalCues(plan, match, tip, !!warning) : undefined
  const overlay =
    scene || result || guidance || (!warning && reaction && prev ? freePlayCues(prev, reaction) : undefined)
  const mood = scene
    ? 'ready'
    : warning
      ? 'again'
      : free
        ? reaction?.mood || 'ready'
        : !step
          ? 'right'
          : 'ready'
  const heading = scene
    ? scene.title
    : free
      ? over
        ? board.isCheckmate()
          ? 'Checkmate'
          : 'Draw'
        : 'Play both sides'
      : !step
        ? 'You’ve got it!'
        : step.auto
          ? 'See the reply'
          : 'Try the move'
  return (
    <Stage
      key={Number(free) + '-' + run}
      title={lesson.title}
      subtitle="Practice · Lesson paused"
      actions={
        <button onClick={back}>
          <ArrowLeft size={16} />
          Back to lesson
        </button>
      }
      fen={fen}
      moves={display}
      cursor={scene && !frame ? display.length - 1 : display.length}
      flip={fen.split(' ')[1] === 'b'}
      locked={!!scene || (free ? over : !step || step.auto)}
      filmStep={frame}
      isLesson
      hideMoves
      inlineAsk
      onMove={move}
      onIllegal={miss}
      onSelection={(from) => {
        if (from) warn(undefined)
      }}
      arrows={overlay?.arrows}
      lessonMove={scene ? undefined : guidance?.move}
      retrySquare={scene || warning?.u.slice(2, 4) === match?.to ? undefined : warning?.u.slice(2, 4)}
      highlights={overlay?.focus}
      trail={{
        squares: overlay?.path ?? [],
        mood: warning ? 'ready' : mood,
        id: [free, ply, frame, tip, warning?.u].join('-'),
      }}
      panelView={[free, frame, warning?.u].join('-')}
    >
      <div className="stack bw-lesson owl-lesson practice-room">
        <div className="owl-heading">
          <Owl mood={mood} />
          <div>
            <small>
              {scene
                ? 'Move breakdown'
                : !free && !step
                  ? 'Practice complete'
                  : over
                    ? 'Game over'
                    : sideName(pos) + ' to move'}
            </small>
            <h2>{heading}</h2>
          </div>
          <TutorAudio />
        </div>
        {scene ? (
          <MoveTutorial frame={frame} change={film} scene={scene} exit="Back to practice" />
        ) : (
          <>
            <div className="studio-modes" role="group" aria-label="Practice mode">
              <button aria-pressed={!free} onClick={() => tab(false)}>
                <Dumbbell />
                Rehearse
              </button>
              <button aria-pressed={free} onClick={() => tab(true)}>
                <GitBranch />
                Free play
              </button>
            </div>
            <section className="studio-task" aria-live="polite">
              {free ? (
                <>
                  {prev && (
                    <div className="studio-last">
                      <img alt="" src={'./' + prev.color + prev.piece + '.svg'} />
                      {prev.from}
                      <ArrowRight />
                      {prev.to}
                      <strong>{result ? 'Draw' : reaction?.label}</strong>
                    </div>
                  )}
                  {!warning && (
                    <p>
                      {result?.text ||
                        reaction?.text ||
                        'Make a move for either side in turn. Watch the board for new attacks.'}
                    </p>
                  )}
                </>
              ) : step ? (
                <>
                  <div
                    className="studio-trail"
                    hidden={steps.length - start < 2}
                    aria-label={'Move ' + (ply - start + 1) + ' of ' + (steps.length - start)}
                  >
                    {steps.slice(start).map((_, j) => (
                      <i
                        key={j}
                        data-done={j < ply - start}
                        aria-current={j === ply - start ? 'step' : undefined}
                      />
                    ))}
                  </div>
                  <h3>{step.auto ? sideName(pos) + ' plays next.' : plan.task}</h3>
                  {step.auto ? (
                    <button className="primary" onClick={() => move(step.move)}>
                      Show reply <ArrowRight />
                    </button>
                  ) : tip && match ? (
                    <div className="studio-last studio-route">
                      <img alt="" src={'./' + match.color + match.piece + '.svg'} />
                      {match.from}
                      <ArrowRight />
                      {match.to}
                      {match.isEnPassant() && (
                        <strong>The pawn on {match.to[0] + match.from[1]} disappears.</strong>
                      )}
                      {match.promotion && (
                        <img alt="Promote to" src={'./' + match.color + match.promotion + '.svg'} />
                      )}
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <h3>{result?.text}</h3>
                  <button className="primary wide" onClick={back}>
                    Return to lesson <ArrowRight />
                  </button>
                </>
              )}
              {warning && (
                <Verdict right={false} title="Try again">
                  {warning.reason}
                </Verdict>
              )}
            </section>
            <div className="studio-controls">
              {!free && step && !step.auto && (
                <button
                  aria-pressed={tip}
                  onClick={() => {
                    if (!tip) {
                      helped()
                      cue('hint', p.prefs)
                    }
                    warn(undefined)
                    hint(!tip)
                  }}
                >
                  <Lightbulb />
                  {tip ? 'Hide arrow' : 'Show arrow'}
                </button>
              )}
              {demo && (
                <button
                  onClick={() => {
                    if (!free && step && !step.auto) helped()
                    warn(undefined)
                    hint(false)
                    film(0)
                  }}
                >
                  <Eye />
                  {free || !step ? 'Watch again' : 'Watch the move'}
                </button>
              )}
              {undoable && (
                <button onClick={undo}>
                  <Undo2 />
                  Undo
                </button>
              )}
              <button
                onClick={() => {
                  reset()
                  if (free) explore(freeStart)
                  else rehearse(opening)
                }}
              >
                <RotateCcw />
                {free ? 'Reset board' : 'Start over'}
              </button>
            </div>
            {free && attempt && legal(live.fen(), attempt) && !live.isGameOver() && (
              <button
                onClick={() => {
                  reset()
                  explore([...moves, attempt])
                }}
              >
                Explore my alternative <ArrowRight />
              </button>
            )}
            <div className="studio-extra">
              {!over && (
                <button onClick={() => play(pos)}>
                  <Swords />
                  Play it out
                </button>
              )}
              <button onClick={() => review(fen, line)}>
                <BookOpen />
                Explore in Review
              </button>
              {ply > 0 && <button onClick={() => play(fen)}>Play either side from the start</button>}
              {!free && moves.length < steps.length && <button onClick={restart}>Restart lesson</button>}
            </div>
            <small className="studio-note">
              {moves.length < steps.length && !free
                ? 'You can retry freely. Asking for the arrow or demo counts as a hint.'
                : 'Your lesson is saved. These moves stay on the practice board.'}
            </small>
          </>
        )}
      </div>
    </Stage>
  )
}
