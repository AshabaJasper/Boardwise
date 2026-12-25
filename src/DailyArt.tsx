import { ArrowRight, Trophy } from 'lucide-react'
import { useDesk } from './desk'

export function DailyGoal({ count, goal }: { count: number; goal: number }) {
  const hit = count >= goal
  return (
    <div
      className={'today-goal' + (hit ? ' hit' : '')}
      title="Finish different lessons and challenges or solve puzzles on your own today"
    >
      <span className="today-medal" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" strokeWidth="4">
          <circle cx="24" cy="24" r="21" stroke="var(--line)" />
          <circle
            key={goal}
            className="goal-meter"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - Math.min(1, count / goal)}
            transform="rotate(-90 24 24)"
            cx="24"
            cy="24"
            r="21"
            strokeLinecap="round"
          />
        </svg>
        <Trophy />
      </span>
      <span>
        <small>{hit ? 'Goal reached' : 'Finished today'}</small>
        <b>
          {count} <span>/ {goal}</span>
        </b>
      </span>
    </div>
  )
}

export function RematchArt() {
  const { go } = useDesk()
  return (
    <button
      className="today-rematch"
      aria-label="Challenge room"
      aria-describedby="rematch-caption"
      onClick={() => go('puzzles', { arenaOpen: true })}
    >
      <img src="./duel.png" draggable={false} alt="" />
      <span className="duel-enter">
        <span>
          Challenge room<small id="rematch-caption">Train for a rematch</small>
        </span>{' '}
        <ArrowRight />
      </span>
    </button>
  )
}

export function Morning() {
  return <img className="morning-sky" src="./woodland.png" alt="" draggable={false} />
}
