import { useCallback, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { Check, Crosshair, RotateCcw, X } from 'lucide-react'
import { Desk, initial, useDesk, type Position } from '../desk'
import { lessons } from '../academy'
import { topics, type Topic } from '../guide/topics'
import { Burst, Owl } from '../Feedback'
import { cue } from '../sound'
import { training } from './training'
import { games } from './games'
import { dashboard } from './dashboard'
import type { Tour } from './model'
import { useSpotlight } from './useSpotlight'
import './tour.css'

const tours: Record<Topic, Tour> = { ...training, ...games, ...dashboard }
type Props = { topic: Topic; workspace: ComponentType<{ p: any }>; exit: (finish?: boolean) => void }

export function LiveTour(props: Props) {
  const [round, repeat] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="live-tour"
      aria-label={topics[props.topic].name + ' live tour'}
      ref={modal}
      onCancel={(e) => {
        e.preventDefault()
        props.exit()
      }}
    >
      <Practice key={round} {...props} restart={() => repeat(round + 1)} />
    </dialog>
  )
}

const noop = () => {}
function Practice({ topic, workspace: Workspace, exit, restart }: Props & { restart: () => void }) {
  const tour = tours[topic]
  const { p: real } = useDesk()
  // A throwaway Desk, with no profile writer, sync connection or real game.
  const [p, change] = useState<any>(() => {
    const seed = tour.seed()
    return {
      ...initial(),
      introSeen: true,
      guideSeen: true,
      guideOpen: false,
      ...seed,
      prefs: { ...real.prefs, moveFirst: false, ...seed.prefs },
    }
  })
  const current = useRef<Position>({ fen: lessons[0].fen, moves: [], title: lessons[0].title })
  const set = useCallback(
    (patch: any) =>
      change((prev: any) => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) })),
    [],
  )
  const go = useCallback(
    (page: string, patch: any = {}) =>
      set({
        arenaOpen: false,
        returnArena: false,
        guideOpen: false,
        pathOpen: false,
        pathSuggested: false,
        ...patch,
        page,
      }),
    [set],
  )
  const review = (fen: string, moves: string[] = [], cursor = moves.length) =>
    go('review', { reviewStart: { fen, moves, cursor } })
  const [index, advance] = useState(0)
  const step = tour.steps[index]
  const length = tour.steps.length
  const { name } = topics[topic]
  const root = useRef<HTMLElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const find = useRef<HTMLButtonElement>(null)
  const again = useRef<HTMLButtonElement>(null)
  const finish = useRef<HTMLButtonElement>(null)
  const { aim, activate, allow, feedback } = useSpotlight(step, root, ring, p, () => {
    cue(index + 1 === length ? 'success' : 'step', p.prefs)
    advance(index + 1)
  })
  useLayoutEffect(() => {
    if (!step) finish.current?.focus()
  }, [step])
  return (
    <div
      className="tour-shell"
      data-step={step ? index + 1 : 'complete'}
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape') return
        const target = root.current?.querySelector<HTMLElement>('[data-tour-target]')
        if (e.key === 'Tab') {
          e.preventDefault()
          const list = [target, find.current, finish.current, again.current, close.current].filter(Boolean)
          const from = list.indexOf(document.activeElement as HTMLElement)
          list[(from + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus({ preventScroll: true })
          if (document.activeElement === target) aim()
        }
        if (
          root.current?.contains(e.target as Node) &&
          (e.target !== target || !['Enter', ' '].includes(e.key) || e.repeat)
        ) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="tour-rail">
        <div className="tour-status">
          <strong>{name}</strong>
          <span>Live tour · Practice only</span>
          <div className="tour-track" aria-label={'Step ' + Math.min(index + 1, length) + ' of ' + length}>
            {tour.steps.map((_, i) => (
              <i key={i} className={i < index ? 'past' : i === index ? 'here' : ''} />
            ))}
          </div>
        </div>
        <div className="tour-speech">
          <span key={index} className="tour-buddy">
            {!step && <Burst />}
            <Owl mood={!step ? 'right' : feedback === 'miss' ? 'again' : index ? 'right' : 'ready'} />
          </span>
          <div role="status" aria-atomic="true">
            <small>
              {Math.min(index + 1, length)} / {length} ·{' '}
              {!step
                ? 'Tour complete'
                : feedback === 'miss'
                  ? 'Tap the gold outline'
                  : feedback === 'pending'
                    ? 'One moment…'
                    : feedback === 'lost'
                      ? 'Step unavailable · Start over'
                      : index
                        ? 'Nice work!'
                        : 'Follow the arrow'}
            </small>
            <strong id="tour-prompt">{step?.say ?? tour.win}</strong>
          </div>
        </div>
        <div className="tour-tools">
          {step ? (
            <button ref={find} aria-label="Find the target" title="Find the target" onClick={aim}>
              <Crosshair />
            </button>
          ) : (
            <button ref={finish} className="primary" title="Back to the app" onClick={() => exit(true)}>
              <Check /> Done
            </button>
          )}
          <button ref={again} aria-label="Restart tour" title="Restart tour" onClick={restart}>
            <RotateCcw />
          </button>
          <button ref={close} aria-label="Exit tour" title="Back to the guide" onClick={() => exit()}>
            <X />
          </button>
        </div>
      </div>
      <div className="tour-scene">
        <Desk.Provider
          value={{
            p,
            set,
            go,
            review,
            current,
            play: (fen) => go('play', { playStart: fen }),
            ask: noop,
            notify: noop,
            replace: noop,
            info: { data: 'Practice', coach: '', battery: true, tour: true },
          }}
        >
          <main
            ref={root}
            onClickCapture={activate}
            onPointerDownCapture={(e) => {
              if (!allow(e.target)) {
                e.stopPropagation()
                e.preventDefault()
              }
            }}
            onContextMenuCapture={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <Workspace p={p} />
          </main>
        </Desk.Provider>
        <div className="tour-ring" aria-hidden="true" ref={ring} hidden>
          <svg viewBox="0 0 90 64" key={index}>
            {['edge', 'fill'].map((k) => (
              <path key={k} className={k} pathLength="1" d="M82 8 Q79 52 10 44 M28 22 L9 44 L31 57" />
            ))}
          </svg>
        </div>
      </div>
    </div>
  )
}
