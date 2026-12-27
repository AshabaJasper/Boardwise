import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Eye, Lightbulb, RotateCcw } from 'lucide-react'
import type { Finding } from './analysis'
import type { Game } from './match'
import { search, useDesk } from './desk'
import { Burst, Owl, TutorAudio } from './Feedback'
import { checkRetry } from './reviewCoach'
import { reviewFrame, type Trial } from './reviewFrame'
import { moveLabel } from './reviewStory'
import { cue } from './sound'
import { Stage } from './Stage'
import { traceLine } from './trails'
import './owl-review.css'
import './pattern-retry.css'

type Props = {
  game: Game
  finding: Finding
  title: string
  onExit: () => void
  onSolved: (solo: boolean) => void
  onLesson: () => void
  onNext?: () => void
}

type Phase = 'retry' | 'checking' | 'again' | 'uncertain' | 'solved'

// Each puzzle gets a fresh component. Only the outcome goes back to Today.
export function PatternRetry({ game, finding, title, onExit, onSolved, onLesson, onNext }: Props) {
  const { p } = useDesk()
  const [phase, show] = useState<Phase>('retry')
  const [trial, attempt] = useState<Trial>()
  const [original, compare] = useState(false)
  const [hint, help] = useState(0)
  const [illegal, warn] = useState('')
  const [solo, unaided] = useState(true)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function reset() {
    request.current?.abort()
    request.current = null
    attempt(undefined)
    show('retry')
  }

  async function play(uci: string) {
    if (phase !== 'retry' || request.current) return
    const task = new AbortController()
    request.current = task
    warn('')
    attempt({ uci })
    show('checking')
    let result: Awaited<ReturnType<typeof checkRetry>>
    try {
      // Pass the original history, including repetition rights, to the same
      // comparison as Review. A safe alternative can have a different reply.
      result = await checkRetry(search, game.fen, game.moves, finding, uci, task.signal)
    } catch {
      result = { kind: 'uncertain' }
    }
    if (task.signal.aborted) return
    request.current = null
    attempt({ uci, reply: result.reply })
    show(result.kind)
    if (result.kind === 'again') {
      unaided(false)
      cue('retry', p.prefs)
    } else if (result.kind === 'solved') {
      cue('success', p.prefs)
      onSolved(solo)
    }
  }

  function giveHint() {
    unaided(false)
    warn('')
    help(hint + 1)
    cue('hint', p.prefs)
  }

  const retry = phase === 'retry'
  const solved = phase === 'solved'
  const step = original ? 'played' : phase
  const frame = useMemo(
    () => reviewFrame(finding, game.moves, step, hint, trial),
    [finding, game.moves, step, hint, trial],
  )
  const candidate = finding.candidate!.best
  const mood = step === 'solved' ? 'right' : step === 'again' || original || illegal ? 'again' : 'ready'
  const highlights =
    retry && hint === 1
      ? [candidate.slice(0, 2)]
      : frame.arrows.flatMap((u) => [u.slice(0, 2), u.slice(2, 4)])
  const tile =
    retry && !hint ? { fen: finding.fen, label: 'You played', kind: 'past', uci: finding.move! } : frame.tile

  return (
    <Stage
      title="Your puzzle"
      subtitle={title}
      actions={
        <button onClick={onExit}>
          <ArrowLeft />
          Back to Today
        </button>
      }
      fen={finding.fen}
      moves={frame.moves}
      flip={finding.side === 'b'}
      locked={!retry}
      isLesson
      inlineAsk
      hideMoves
      panelView={step + '-' + hint}
      onMove={play}
      onIllegal={(_, reason) => {
        unaided(false)
        warn(reason)
        cue('retry', p.prefs)
      }}
      onSelection={(from) => {
        if (from && illegal) warn('')
      }}
      highlights={highlights}
      arrows={frame.arrows}
      lessonMove={retry && hint === 2 ? candidate : undefined}
      trail={frame.arrows.length ? { squares: frame.arrows.flatMap(traceLine), mood, id: step } : undefined}
    >
      <div className="pattern-retry owl-review" data-phase={phase}>
        <div className="or-coach" key={step}>
          <span className="or-celebrate">
            <Owl mood={mood} />
            {step === 'solved' && <Burst />}
          </span>
          <div>
            <small>
              {step === 'solved' ? (
                <>
                  <Check /> {solo ? 'Solved solo' : 'Solved with practice'}
                </>
              ) : (
                <>Your game · Move {parseInt(finding.num)}</>
              )}
            </small>
            <h2>{illegal ? 'Try another square' : frame.heading}</h2>
          </div>
          <TutorAudio compact />
        </div>
        <div className="pr-explanation" role="status" aria-live="polite" aria-atomic="true">
          {tile && !illegal && (
            <div className={'or-move ' + tile.kind}>
              <small>{tile.label}</small>
              <strong>{moveLabel(tile.fen, tile.uci)}</strong>
            </div>
          )}
          {(!retry || hint > 0 || illegal) && <p className="or-message">{illegal || frame.message}</p>}
        </div>
        {solved && (
          <div className="or-compare" role="group" aria-label="Compare moves">
            <button aria-pressed={original} onClick={() => compare(true)}>
              Original
            </button>
            <button aria-pressed={!original} onClick={() => compare(false)}>
              Your retry
            </button>
          </div>
        )}
        <div className="or-actions">
          {retry ? (
            hint < 2 && (
              <button onClick={giveHint}>
                {hint ? <Eye /> : <Lightbulb />}
                {hint ? 'Show move' : 'Hint'}
              </button>
            )
          ) : solved ? (
            <>
              {onNext && (
                <button className="primary" onClick={onNext}>
                  Next puzzle <ArrowRight />
                </button>
              )}
              <button className={onNext ? '' : 'primary'} onClick={onLesson}>
                <BookOpen /> Start lesson
              </button>
            </>
          ) : phase === 'checking' ? (
            <button onClick={reset}>Cancel</button>
          ) : (
            <button className="primary" onClick={reset}>
              <RotateCcw /> Try again
            </button>
          )}
        </div>
      </div>
    </Stage>
  )
}
