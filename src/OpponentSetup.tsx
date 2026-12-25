import { Check, Trophy } from 'lucide-react'
import { type Game, type Opponent, levels } from './match'
import { matchStarts, opponentRecord, rivals } from './opponents'
import './opponents.css'

export function OpponentPicker({
  level,
  games,
  choose,
}: {
  level: Opponent
  games: Game[]
  choose: (level: Opponent) => void
}) {
  const record = opponentRecord(games, level)
  const position = levels.indexOf(level)
  return (
    <section className="opponent-picker" aria-label="Computer strength">
      <div className="opponent-heading">
        <strong>Difficulty</strong>
        <span>
          <i aria-hidden="true">
            {levels.map((l, j) => (
              <b key={l} className={j <= position ? 'filled' : ''} />
            ))}
          </i>
          {position + 1} of {levels.length}
        </span>
      </div>
      <div className="opponent-grid">
        {levels.map((l) => (
          <button
            type="button"
            key={l}
            aria-label={l}
            aria-pressed={level === l}
            title={rivals[l].advice}
            onClick={() => choose(l)}
          >
            <span>
              <img alt="" src={'./w' + rivals[l].piece + '.svg'} />
            </span>
            {l}
            {level === l && <Check aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="opponent-tip" role="status">
        <div key={level}>{rivals[level].advice}</div>
        {record.wins + record.draws + record.losses > 0 && (
          <small>
            <Trophy aria-hidden="true" /> Your {level} record · {record.wins} won · {record.draws} drawn ·{' '}
            {record.losses} lost
          </small>
        )}
      </div>
    </section>
  )
}

export function StartSelect({
  id,
  custom,
  choose,
}: {
  id: string
  custom: boolean
  choose: (id: string) => void
}) {
  return (
    <label>
      Starting position
      <select value={id} onChange={(e) => choose(e.target.value)}>
        {custom && <option value="custom">Your position</option>}
        <option value="standard">Full board</option>
        {(['Openings', 'Tactics', 'Endgames'] as const).map((group) => (
          <optgroup key={group} label={group}>
            {matchStarts
              .filter((s) => s.group === group)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
