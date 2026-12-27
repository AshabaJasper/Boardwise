import {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useCallback,
  type ComponentType,
  type ReactNode,
} from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Search,
  Sparkle,
  X,
} from 'lucide-react'
import { useDesk, locked } from '../desk'
import { cue } from '../sound'
import { Owl } from '../Feedback'
import { VisualHelp } from './Help'
import { chapters, findTopics, locate, topics, type Topic } from './topics'
import { Diagram } from './Diagram'
import './guide.css'
import { LiveTour } from '../tours/LiveTour'

type Options = {
  workspace: ComponentType<{ p: any }>
  current: Topic
  phone: boolean
  visit: (id: Topic) => void
  intro: boolean
}

export function GuideHost({ children, ...options }: Options & { children: ReactNode }) {
  const [live, start] = useState<Topic | null>(null)
  const [open, display] = useState(false)
  const show = useCallback(() => display(true), [])
  useEffect(() => {
    function help(e: KeyboardEvent) {
      if (
        e.key !== '?' ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.defaultPrevented ||
        (e.target as Element)?.closest?.('input,textarea,select,[contenteditable],dialog') ||
        document.querySelector('dialog[open],[role=dialog]')
      )
        return
      e.preventDefault()
      show()
    }
    window.addEventListener('keydown', help)
    return () => window.removeEventListener('keydown', help)
  }, [show])
  return (
    <VisualHelp.Provider value={{ open, show }}>
      {children}
      {open && <Guide {...options} start={start} close={() => display(false)} />}
      {live && (
        <VisualHelp.Provider value={{ open: false, show: () => {} }}>
          <LiveTour
            topic={live}
            workspace={options.workspace}
            exit={(finish) => {
              start(null)
              if (finish) display(false)
            }}
          />
        </VisualHelp.Provider>
      )}
    </VisualHelp.Provider>
  )
}

function Guide({
  current,
  phone,
  visit,
  intro,
  close,
  start,
}: Options & { start: (t: Topic) => void; close: () => void }) {
  const { p } = useDesk()
  const [topic, choose] = useState<Topic>(current)
  const [index, select] = useState(0)
  const [query, search] = useState('')
  const [menu, list] = useState(false)
  const [zoom, big] = useState(false)
  const box = useRef<HTMLDialogElement>(null)
  const reader = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const expand = useRef<HTMLButtonElement>(null)
  const steps = chapters[topic],
    step = steps[index]
  const last = index === steps.length - 1
  const { name, why, icon: Icon } = topics[topic]
  const results = findTopics(query)
  const link = topic === 'board' ? 'review' : topic
  const wouldUseHint = link === 'coach' && ['home', 'learn', 'lab', 'puzzles', 'arena'].includes(current)
  const canVisit = !intro && !locked(p) && link !== current && !wouldUseHint
  const target = topics[link].name
  const path = locate(topic, phone)
  const canSearch = !!query.trim()
  useLayoutEffect(() => {
    const element = box.current!
    const trigger = document.activeElement
    element.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => {
      element.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    if (menu) {
      box.current?.querySelector<HTMLButtonElement>('[aria-current=page]')?.focus({ preventScroll: true })
    }
    if (!canSearch)
      box.current?.querySelector('.vg-list [aria-current=page]')?.scrollIntoView({ block: 'nearest' })
  }, [menu, topic, canSearch])
  useLayoutEffect(() => {
    if (reader.current) reader.current.scrollTop = 0
  }, [step, menu, zoom])
  function chooseStep(at: number) {
    if (at < 0 || at >= steps.length) return
    select(at)
    cue(at === steps.length - 1 ? 'success' : 'step', p.prefs)
  }
  function jump(id: Topic, at = 0) {
    choose(id)
    select(at)
    search('')
    list(false)
    big(false)
    cue('step', p.prefs)
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
  }
  function next() {
    if (last) {
      close()
      return
    }
    chooseStep(index + 1)
  }
  function toggleZoom() {
    big(!zoom)
    expand.current?.focus({ preventScroll: true })
  }
  function cancel() {
    if (zoom) toggleZoom()
    else if (menu || query) {
      list(false)
      search('')
      requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
    } else close()
  }
  const preview = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = preview.current
    const active = row?.querySelector<HTMLElement>('[aria-current=step]')
    if (row && active)
      row.scrollLeft = active.offsetLeft - row.offsetLeft + active.offsetWidth / 2 - row.clientWidth / 2
  }, [step, menu, zoom])
  const dismiss = (
    <button className="vg-icon vg-dismiss" aria-label="Close guide" onClick={close}>
      <X />
    </button>
  )
  return (
    <dialog
      ref={box}
      aria-label="Boardwise visual guide"
      className={'vg' + (menu ? ' vg-menu' : '') + (zoom ? ' vg-zoom' : '')}
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target === input.current || menu || zoom)
          return
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          chooseStep(index + (e.key === 'ArrowRight' ? 1 : -1))
        }
      }}
    >
      <div className="vg-shell">
        <aside className="vg-topics" aria-label="Guide topics">
          <div className="vg-brand">
            <img src="./logo.svg" width="36" alt="" />
            <div>
              <small>Boardwise</small>
              <strong>Visual guide</strong>
            </div>
            {dismiss}
          </div>
          <div className="vg-search">
            <Search aria-hidden="true" />
            <input
              ref={input}
              placeholder="Search the guide"
              type="search"
              aria-label="Search the guide"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length) {
                  e.preventDefault()
                  jump(results[0].id, results[0].index)
                }
                if (e.key === 'Escape' && query) {
                  e.preventDefault()
                  search('')
                }
              }}
            />
            {query && (
              <button
                aria-label="Clear guide search"
                onClick={() => {
                  search('')
                  input.current?.focus()
                }}
              >
                <X />
              </button>
            )}
          </div>
          <div className="vg-list">
            {results.map(({ id, index: at, hit }) => {
              const { name, icon: Item } = topics[id]
              return (
                <button
                  key={id}
                  onClick={() => jump(id, at)}
                  aria-current={id === topic ? 'page' : undefined}
                >
                  <Item aria-hidden="true" />
                  <span>
                    {name}
                    {hit && <small>{chapters[id][at].title}</small>}
                  </span>
                  {id === topic && <ChevronRight aria-hidden="true" />}
                </button>
              )
            })}
            {!results.length && <p role="status">No match. Try “arrow”, “clock” or “sound”.</p>}
          </div>
        </aside>
        <section className="vg-main" aria-label="Walkthrough">
          <div className="vg-top">
            <button className="vg-all" onClick={() => list(true)}>
              <List /> All topics
            </button>
            {!locked(p) && (
              <button
                className="vg-live"
                onClick={() => start(topic)}
                aria-label="Live tour"
                title="Practise with the owl. Your scores won’t change."
              >
                <MousePointerClick aria-hidden="true" />
                Live tour
              </button>
            )}
            {canVisit && (
              <button
                className="vg-visit"
                aria-label={'Open ' + target}
                title={path}
                onClick={() => {
                  close()
                  visit(link)
                }}
              >
                <span>Open</span>
                <ArrowUpRight />
              </button>
            )}
            {dismiss}
          </div>
          <div className="vg-content" ref={reader}>
            <div className="vg-title">
              <h2 tabIndex={-1} ref={heading}>
                <Icon aria-hidden="true" />
                {name}
              </h2>
              <p>{why}</p>
              {(path !== name || wouldUseHint) && (
                <span className="vg-path">
                  {wouldUseHint
                    ? 'Opening Coach in a drill counts as help.'
                    : path === 'Boardwise logo'
                      ? 'Tap the Boardwise logo to return here.'
                      : path === 'Review'
                        ? 'Try these controls in Review.'
                        : 'Open ' + path}
                </span>
              )}
            </div>
            <div
              className={
                'vg-media' + (step.rect[0] + step.rect[2] > 80 && step.rect[1] < 25 ? ' vg-left' : '')
              }
            >
              <Diagram
                key={step.image}
                slide={step}
                zoom={zoom}
                onToggle={toggleZoom}
                onNext={next}
                label={last ? 'Finish walkthrough' : 'Next step · ' + steps[index + 1].title}
              />
              <button
                className="vg-enlarge"
                ref={expand}
                aria-label={zoom ? 'Exit full picture' : 'Enlarge picture'}
                aria-pressed={zoom}
                onClick={toggleZoom}
              >
                {zoom ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
            <div className="vg-caption" aria-live="polite" aria-atomic="true">
              <div key={step.image} className={'vg-mascot' + (last ? ' vg-yes' : '')} aria-hidden="true">
                <Owl mood={last ? 'right' : index % 3 === 1 ? 'again' : 'ready'} />
                <Sparkle />
                <Sparkle />
              </div>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </div>
            <div className="vg-strip" ref={preview} aria-label="Step previews">
              {steps.map(({ image, title }, i) => (
                <button
                  key={image}
                  onClick={() => chooseStep(i)}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={'Preview ' + (i + 1) + ' · ' + title}
                >
                  <img alt="" loading="lazy" src={'./guide/' + image + '.webp'} />
                  <b>{i + 1}</b>
                </button>
              ))}
            </div>
          </div>
          <div className="vg-footer">
            <button
              aria-label="Previous step"
              className="vg-prev"
              disabled={!index}
              onClick={() => chooseStep(index - 1)}
            >
              <ChevronLeft />
              <span>Back</span>
            </button>
            <div className="vg-progress">
              <span>
                Step {index + 1} of {steps.length}
              </span>
              <div>
                {steps.map(({ image, title }, i) => (
                  <button
                    key={image}
                    className={i < index ? 'passed' : ''}
                    title={title}
                    aria-label={'Step ' + (i + 1) + ' · ' + title}
                    aria-current={i === index ? 'step' : undefined}
                    onClick={() => chooseStep(i)}
                  >
                    <i />
                  </button>
                ))}
              </div>
            </div>
            <button className="primary vg-next" onClick={next}>
              {last ? (
                <>
                  Done
                  <Check />
                </>
              ) : (
                <>
                  Next
                  <ArrowRight />
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </dialog>
  )
}
