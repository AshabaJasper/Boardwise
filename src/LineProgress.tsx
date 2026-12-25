import './line-progress.css'

/** Long segments show our decisions, short ones show replies. */
export function LineProgress({ value, length, label }: { value: number; length: number; label: string }) {
  const progress = Math.min(length, Math.max(0, value))
  return (
    <div
      className="line-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={progress}
      aria-valuemax={length}
    >
      {Array.from({ length }, (_, i) => (
        <i key={i} className={i < progress ? 'is-done' : i === progress ? 'is-next' : ''} />
      ))}
    </div>
  )
}
