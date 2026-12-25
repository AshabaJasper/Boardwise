import {
  Check,
  Shuffle,
  Zap,
  Crown,
  Split,
  Shield,
  Flag,
  BookOpen,
  Telescope,
  Milestone,
  type LucideIcon,
} from 'lucide-react'
import { puzzles, type Filter } from './academy'
import { puzzleSets, setNames, type PuzzleSet } from './puzzleMix'
import './puzzle-shelf.css'

const icons: Record<PuzzleSet, LucideIcon> = {
  mixed: Shuffle,
  quick: Zap,
  mate: Crown,
  tactics: Split,
  defence: Shield,
  pawns: Flag,
  opening: BookOpen,
  endgame: Milestone,
  deep: Telescope,
}
const number = new Intl.NumberFormat('en-US').format
let sizes: Record<string, number> | undefined
function totals() {
  return (sizes ??= Object.fromEntries(
    setNames.map((key) => [key, puzzles.filter(puzzleSets[key].matches).length]),
  ))
}
export function currentSet(f: Filter) {
  const selected =
    f.theme || f.side || f.size || f.min || (f.max && f.max < 4000) || (f.queue && f.queue !== 'Adaptive')
  return selected ? undefined : f.pack || 'mixed'
}
export function PuzzleShelf({ filter, choose }: { filter: Filter; choose: (pack: PuzzleSet) => void }) {
  const active = currentSet(filter)
  const counts = totals()
  return (
    <section className="puzzle-shelf" aria-label="Puzzle sets">
      <header>
        <h3>Pick a skill</h3>
        <span>{number(puzzles.length)} positions</span>
      </header>
      <div className="puzzle-sets">
        {setNames.map((key) => {
          const data = puzzleSets[key]
          const Icon = icons[key]
          return (
            <button
              key={key}
              className={'set-' + key}
              aria-label={data.name}
              aria-pressed={active === key}
              title={data.prompt + '  ·  ' + number(counts[key]) + ' positions'}
              disabled={!counts[key]}
              onClick={() => choose(key)}
            >
              <span className="puzzle-art">
                <Icon aria-hidden />
              </span>
              <span>{data.name}</span>
              {active === key && <Check className="puzzle-chosen" aria-hidden />}
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function PuzzleMeter({
  count,
  moves,
  done,
  side,
  rating,
}: {
  count: number
  moves: number
  done: boolean
  side: string
  rating?: number
}) {
  const total = Math.ceil(count / 2)
  const n = Math.ceil(moves / 2)
  return (
    <div className="puzzle-meter">
      <div>
        <strong>
          <i data-colour={side} />
          Play as {side}
        </strong>
        <small>{rating ? 'Difficulty ' + rating : 'Personal retry · local analysis'}</small>
      </div>
      {total > 1 && (
        <div
          className="puzzle-track"
          role="progressbar"
          aria-label="Puzzle progress"
          aria-valuenow={done ? total : n}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuetext={
            done ? 'Solved' : moves % 2 ? 'Their reply' : 'Your move ' + (n + 1) + ' of ' + total
          }
        >
          {Array.from({ length: total }, (_, j) => (
            <i key={j} className={j < n || done ? 'filled' : j === n && !done ? 'current' : ''} />
          ))}
        </div>
      )}
    </div>
  )
}
