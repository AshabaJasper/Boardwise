import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Footprints, Eye, ScanSearch, Pause, Play, RotateCcw } from 'lucide-react'
import { useDesk } from './desk'
import { type Frame } from './lessonFilm'

const stops = ['Before', 'Move', 'Effect']
const icons = [Eye, Footprints, ScanSearch]

export function MoveTutorial({
  scene,
  frame,
  change,
  exit = 'Back to lesson',
}: {
  scene: Frame
  frame: number
  change: (n: number) => void
  exit?: string
}) {
  const { p } = useDesk()
  const [playing, play] = useState(
    () => p.prefs.motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [slow, setSlow] = useState(false)
  const advance = useRef(change)
  advance.current = change
  const last = frame === stops.length - 1
  const duration = Math.max(2800, scene.text.split(/\s+/).length * 195) * (slow ? 1.8 : 1)
  useEffect(() => {
    if (!playing || last) return
    const id = setTimeout(() => advance.current(frame + 1), duration)
    return () => clearTimeout(id)
  }, [frame, playing, duration, last])
  const seek = (n: number) => {
    play(false)
    change(n)
  }
  return (
    <section className="lesson-film studio-film">
      <div className="film-stops" aria-label="Move breakdown">
        {stops.map((name, i) => {
          const Icon = icons[i]
          return (
            <button type="button" key={name} aria-pressed={i === frame} onClick={() => seek(i)}>
              <span>
                <Icon size={17} />
              </span>
              {name}
              {frame === i && playing && !last && (
                <i key={duration} style={{ '--duration': duration + 'ms' } as CSSProperties} />
              )}
            </button>
          )
        })}
      </div>
      <p key={frame} aria-live="polite">
        {scene.text.split(/(\b[a-h][1-8]\b)/g).map((s, i) => (i % 2 ? <b key={i}>{s}</b> : s))}
      </p>
      <div className="studio-controls">
        <button
          onClick={() => {
            if (last) {
              change(0)
              play(true)
            } else play(!playing)
          }}
        >
          {last ? <RotateCcw /> : playing ? <Pause /> : <Play />}
          {last ? 'Replay move' : playing ? 'Pause' : 'Play'}
        </button>
        <button aria-label="Slow replay" aria-pressed={slow} onClick={() => setSlow(!slow)}>
          Slow
        </button>
        <button className="primary" onClick={() => seek(last ? -1 : frame + 1)}>
          {last ? exit : frame ? 'What changed?' : 'Watch it move'} <ArrowRight />
        </button>
      </div>
      {!last && (
        <button className="film-close" onClick={() => seek(-1)}>
          {exit}
        </button>
      )}
    </section>
  )
}
