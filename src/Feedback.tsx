import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { Check, Lightbulb, Volume2, VolumeX } from 'lucide-react'
import { useDesk } from './desk'
import { cue, loudness } from './sound'

export type Mood = 'ready' | 'right' | 'again'
export function Owl({ mood = 'ready' }: { mood?: Mood }) {
  return <span className={'owl ' + mood} aria-hidden="true" key={mood} />
}

export function Burst() {
  return (
    <span aria-hidden="true" className="burst">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--direction': (i * 360) / 14 + 'deg',
              '--distance': (i % 2 ? 38 : 49) + 'px',
              '--tint': ['#f4b332', '#23c797', '#1d9275', '#82beee'][i % 4],
            } as CSSProperties
          }
        />
      ))}
    </span>
  )
}

export function TutorAudio({ compact = false }: { compact?: boolean }) {
  const { p, set, notify } = useDesk()
  const enabled = p.prefs.lessonSound !== false
  function toggle() {
    set((previous: any) => ({ prefs: { ...previous.prefs, lessonSound: !enabled } }))
    if (enabled) return
    if (!loudness(p.prefs.volume)) notify('Raise the volume in Settings to hear lesson sounds.')
    else cue('step', { ...p.prefs, lessonSound: true })
  }
  return (
    <button
      type="button"
      className={'tutor-audio' + (compact ? ' compact' : '')}
      aria-label={enabled ? 'Lesson sounds on' : 'Lesson sounds off'}
      aria-pressed={enabled}
      title={enabled ? 'Mute lesson sounds' : 'Turn on lesson sounds'}
      onClick={toggle}
    >
      {enabled ? <Volume2 /> : <VolumeX />}
    </button>
  )
}

export function Verdict({
  right,
  title,
  children,
  withOwl = false,
}: {
  right: boolean
  title: string
  children: ReactNode
  withOwl?: boolean
}) {
  return (
    <div className={'verdict ' + (right ? 'right' : 'again')} role="status">
      {withOwl ? (
        <Owl mood={right ? 'right' : 'again'} />
      ) : (
        <span className="verdict-icon">
          {right ? (
            <>
              <Burst />
              <Check strokeWidth={3} />
            </>
          ) : (
            <Lightbulb />
          )}
        </span>
      )}
      <div>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </div>
  )
}

export function useDigits(count: number, onKey: (i: number) => void, insideAnswer = false) {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        !count ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        (e.target as Element)?.closest('input,textarea,select,[contenteditable],dialog') ||
        document.querySelector('[role="dialog"],.board.watching') ||
        (!insideAnswer && document.querySelector('.owl-response'))
      )
        return
      const idx = Number(e.key) - 1
      if (idx >= 0 && idx < count) {
        e.preventDefault()
        onKey(idx)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [count, onKey, insideAnswer])
}
