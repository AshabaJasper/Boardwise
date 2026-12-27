import { useLayoutEffect, useRef, useState, type RefObject, type MouseEvent } from 'react'
import type { Step } from './model'

// In a scrolling pane, the target can move independently of the rest of the workspace.
function place(el: HTMLElement, ring: HTMLDivElement) {
  const box = el.getBoundingClientRect(),
    area = ring.parentElement!.getBoundingClientRect()
  const gap = 4
  const left = box.left - area.left,
    top = box.top - area.top
  const space = [area.width - left - box.width, left, area.height - top - box.height, top]
  const side = space[0] > 105 ? 'right' : space[1] > 105 ? 'left' : space[2] > space[3] ? 'down' : 'up'
  ring.dataset.side = side
  ring.style.left = left - gap + 'px'
  ring.style.top = top - gap + 'px'
  ring.style.width = box.width + gap * 2 + 'px'
  ring.style.height = box.height + gap * 2 + 'px'
  ring.hidden = false
}

export function useSpotlight(
  step: Step | undefined,
  root: RefObject<HTMLElement | null>,
  ring: RefObject<HTMLDivElement | null>,
  p: any,
  done: () => void,
) {
  const [feedback, show] = useState<'ready' | 'miss' | 'pending' | 'lost'>('ready')
  const active = useRef<HTMLElement | null>(null)
  const armed = useRef(false)
  const update = useRef(() => {})
  const latest = useRef({ p, done })
  useLayoutEffect(() => {
    latest.current = { p, done }
    update.current()
  })
  const aim = () => {
    const target = active.current
    if (target) {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      target.focus({ preventScroll: true })
    }
    update.current()
  }
  useLayoutEffect(() => {
    const scene = root.current,
      outline = ring.current
    if (!step || !scene || !outline) {
      show('ready')
      return
    }
    let frame = 0,
      settle = 0,
      timeout = 0,
      complete = false
    armed.current = false
    show('ready')
    const queue = () => {
      if (!frame && !complete) frame = requestAnimationFrame(check)
    }
    update.current = queue
    let description: string | null = null
    const resize = new ResizeObserver(queue)
    resize.observe(scene)
    function detach() {
      const old = active.current
      if (!old) return
      resize.unobserve(old)
      delete old.dataset.tourTarget
      if (description === null) old.removeAttribute('aria-describedby')
      else old.setAttribute('aria-describedby', description)
      active.current = null
    }
    function check() {
      frame = 0
      if (complete) return
      // Never count a visit, timeout or an unrelated tap as a successful action.
      if (armed.current && step!.done(scene!, latest.current.p)) {
        complete = true
        latest.current.done()
        return
      }
      // Wait until after React has dispatched onChange on controlled inputs.
      if (armed.current) show('pending')
      const target = step!.target(scene!)
      if (!target || target.matches(':disabled')) {
        outline!.hidden = true
        detach()
        return
      }
      if (active.current !== target) {
        detach()
        active.current = target
        target.dataset.tourTarget = ''
        description = target.getAttribute('aria-describedby')
        target.setAttribute('aria-describedby', [description, 'tour-prompt'].filter(Boolean).join(' '))
        if (!armed.current) show('ready')
        resize.observe(target)
        aim()
      }
      place(target, outline!)
    }
    const changes = new MutationObserver(queue)
    changes.observe(scene, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'aria-pressed', 'open', 'disabled', 'aria-expanded', 'aria-selected'],
    })
    const onResize = () => {
      queue()
      clearTimeout(settle)
      settle = window.setTimeout(aim, 150)
    }
    scene.addEventListener('scroll', queue, true)
    scene.addEventListener('animationend', queue, true)
    scene.addEventListener('transitionend', queue, true)
    window.addEventListener('resize', onResize)
    timeout = window.setTimeout(() => {
      if (!active.current && !armed.current) show('lost')
    }, 4500)
    queue()
    return () => {
      complete = true
      update.current = () => {}
      clearTimeout(settle)
      clearTimeout(timeout)
      cancelAnimationFrame(frame)
      detach()
      outline.hidden = true
      resize.disconnect()
      changes.disconnect()
      window.removeEventListener('resize', onResize)
      scene.removeEventListener('scroll', queue, true)
      scene.removeEventListener('animationend', queue, true)
      scene.removeEventListener('transitionend', queue, true)
    }
  }, [step])
  useLayoutEffect(() => {
    if (feedback !== 'pending') return
    const timer = setTimeout(() => {
      armed.current = false
      show('lost')
    }, 12000)
    return () => clearTimeout(timer)
  }, [feedback])
  const allow = (el: EventTarget) => !armed.current && !!active.current?.contains(el as Node)
  function activate(e: MouseEvent) {
    if (!allow(e.target)) {
      e.preventDefault()
      e.stopPropagation()
      if (!armed.current) {
        show('miss')
        aim()
      }
      return
    }
    armed.current = true

    update.current()
  }
  return { aim, allow, activate, feedback }
}
