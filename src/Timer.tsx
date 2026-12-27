import { useGuideOpen } from './guide/Help'
import { useEffect } from 'react'
import { Pause, Play } from 'lucide-react'
import { useDesk, locked } from './desk'
export function phase(p: any) {
  const { min, sec } = p.timer || { min: p.routine, sec: 0 }
  const [a, b] = min === 10 ? [2, 6] : min === 45 ? [10, 25] : [5, 15]
  const name =
    sec < a * 60 ? 'Recall' : sec < b * 60 ? 'Instruction' : sec < min * 60 ? 'Tactics' : 'Finished'
  const left = min * 60 - sec
  return { name, left, min, sec, text: Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') }
}
export function Timer({ mini = false }: { mini?: boolean }) {
  const { p, set } = useDesk()
  const { name, text, min, sec, left } = phase(p)
  const guideOpen = useGuideOpen()
  const running = p.timer?.running && !locked(p) && !guideOpen
  useEffect(() => {
    if (!mini || !running) return
    let last = performance.now()
    const task = setInterval(() => {
      const passed = Math.floor((performance.now() - last) / 1000)
      if (!passed) return
      last += passed * 1000
      set((prev: any) => {
        const t = prev.timer
        if (!t?.running || locked(prev)) return {}
        const n = Math.min(t.sec + passed, t.min * 60)
        return { timer: { ...t, sec: n, running: n < t.min * 60 } }
      })
    }, 250)
    return () => clearInterval(task)
  }, [mini, running, set, min])
  const toggle = () => set({ timer: { min, sec: left ? sec : 0, running: !running } })
  if (mini) {
    if (!p.timer || locked(p) || p.page === 'today' || !left) return null
    return (
      <button
        className="timernav"
        title={name + ' · ' + text}
        aria-label={running ? 'Pause routine' : 'Resume routine'}
        onClick={toggle}
      >
        {running ? <Pause /> : <Play />}
        <span>
          {name} · {text}
        </span>
      </button>
    )
  }
  return (
    <div className="row timer">
      <button onClick={toggle}>
        {running ? <Pause /> : <Play />}
        {running ? 'Pause routine' : !left ? 'Repeat routine' : sec ? 'Resume routine' : 'Start routine'}
      </button>
      <b>
        {name} · {text}
      </b>
      {p.timer && <button onClick={() => set({ timer: null })}>Clear timer</button>}
    </div>
  )
}
