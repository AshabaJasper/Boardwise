import { useMemo } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Target,
  Crown,
  CircleAlert,
  Star,
  MoveUpRight,
} from 'lucide-react'
import type { Color } from 'chess.js'
import { cue } from './sound'
import { names, winner, type Game } from './match'
import { Owl, TutorAudio } from './Feedback'
import { checkDrill, rematchDrill, type Reaction, type Drill } from './gameReactions'
import { useDesk } from './desk'
import './game-reaction.css'

const icons = {
  mate: Trophy,
  check: Crown,
  draw: Shield,
  exposed: CircleAlert,
  danger: CircleAlert,
  promotion: Star,
  castle: Shield,
  capture: Swords,
  attack: Target,
  fork: Swords,
  defence: Shield,
  centre: Target,
  develop: MoveUpRight,
  move: ArrowUpRight,
}

export function GameReaction({
  notes,
  side,
  visible,
  toggle,
}: {
  notes: Reaction[]
  side?: Color
  visible: boolean
  toggle: () => void
}) {
  const { p } = useDesk()
  const last = notes.at(-1)
  if (!last) return null
  const perspective = (fact: Reaction) =>
    !side || fact.side === names[side] ? fact.mood : fact.kind === 'mate' ? 'again' : 'ready'
  return (
    <section className="practice-guide game-reaction" data-kind={last.kind} aria-label="Move feedback">
      <div className="reaction-heading">
        <Owl mood={perspective(notes[0])} />
        <strong>What changed?</strong>
        <button
          className="reaction-show"
          aria-pressed={visible}
          onClick={() => {
            toggle()
            cue('step', p.prefs)
          }}
        >
          {visible ? <EyeOff /> : <Eye />}
          {visible ? 'Hide arrows' : 'Show on board'}
        </button>
      </div>
      <div aria-live="polite" className="reaction-list">
        {notes.map((fact, i) => {
          const Icon = icons[fact.kind]
          const earlier = i < notes.length - 1
          const actor = side ? (fact.side === names[side] ? 'You' : 'Opponent') : fact.side
          return (
            <div
              key={fact.side + fact.san}
              className={'reaction-line ' + perspective(fact)}
              data-kind={fact.kind}
            >
              <div className="reaction-label">
                <span>
                  <Icon />
                  {fact.label}
                </span>
                <b>
                  {actor} · {fact.san}
                </b>
              </div>
              <p>
                {earlier
                  ? fact.text
                      .replaceAll(' can ', ' could ')
                      .replaceAll(' cannot ', ' could not ')
                      .replaceAll(' now ', ' then ')
                      .replaceAll(' gets to respond.', ' had the next turn.')
                  : fact.text}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function PlayChallenges() {
  const { go } = useDesk()
  return (
    <button className="play-challenges" onClick={() => go('puzzles', { arenaOpen: true })}>
      <Target />
      Play challenges
      <ArrowRight />
    </button>
  )
}

export function RematchLesson({ game }: { game: Game }) {
  const { go } = useDesk()
  const drill = useMemo(() => rematchDrill(game), [game.id, game.result, game.moves])
  if (!game.result) return null
  const won = game.result === winner(game.side)
  const time = game.reason?.includes('out of time') || game.reason?.includes('Time expired')
  const text = time
    ? 'Try 10 + 5. Each move adds five seconds. Use them to look for checks before moving.'
    : 'Before you move, name one check or capture your opponent could play next.'
  return (
    <section className="rematch-lesson">
      <div className="reaction-heading">
        <Owl mood={won ? 'right' : 'ready'} />
        <div>
          <small>{game.mode === 'cousin' ? 'Against your cousin' : 'Next game'}</small>
          <h3>
            {drill
              ? drill.kind === 'mate'
                ? 'Find the finish'
                : drill.kind === 'stop'
                  ? 'Spot the mate'
                  : 'Protect your piece'
              : time
                ? 'Keep time to think'
                : 'One habit to try'}
          </h3>
        </div>
      </div>
      <p>{drill?.lesson || text}</p>
      <div className="row">
        {drill && (
          <button
            className="primary"
            onClick={() =>
              go('review', {
                reviewStart: {
                  fen: game.fen,
                  moves: game.moves,
                  cursor: drill.index,
                  gameId: game.id,
                  rematch: true,
                },
              })
            }
          >
            Try that turn <ArrowRight />
          </button>
        )}
        <PlayChallenges />
      </div>
    </section>
  )
}

export function RematchDrill({
  drill,
  attempt,
  reset,
  follow,
}: {
  drill: Drill
  attempt?: string
  reset: () => void
  follow: (u: string) => void
}) {
  const result = attempt ? checkDrill(drill, attempt) : undefined
  return (
    <section className="rematch-drill" data-result={result ? (result.right ? 'right' : 'again') : 'ready'}>
      <div className="reaction-heading">
        <Owl mood={result ? (result.right ? 'right' : 'again') : 'ready'} />
        <strong>{result ? (result.right ? 'You found it!' : 'Look again') : 'Your rematch drill'}</strong>
        <TutorAudio compact />
      </div>
      <p role="status">{result?.text || drill.goal}</p>
      {result ? (
        <div className="row">
          <button onClick={reset}>
            <RotateCcw />
            Try again
          </button>
          {result.reply && (
            <button onClick={() => follow(result.reply!)}>
              Play their reply <ArrowRight />
            </button>
          )}
        </div>
      ) : (
        <small>Make a move for {names[drill.move.color]}. Your original game stays saved.</small>
      )}
    </section>
  )
}
