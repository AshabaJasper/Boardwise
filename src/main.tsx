import { createRoot } from 'react-dom/client'
import { useState, useRef, useCallback, useEffect, useLayoutEffect, Component, type ReactNode } from 'react'
import {
  House,
  LayoutGrid,
  Trophy,
  X,
  CalendarDays,
  BookOpen,
  Puzzle,
  Crosshair,
  Play,
  Layers,
  ChartNoAxesColumnIncreasing,
  Crown,
  MessagesSquare,
  Settings,
} from 'lucide-react'
import { Desk, hydrate, locked, type Info, type Position } from './desk'
import { lessons, chapters, puzzleById, candidates, record } from './academy'
import Training from './Training'
import { demos } from './calculationExamples'
import { Onboarding } from './Onboarding'
import { QuickStart, roomHelp } from './QuickStart'
import { showWelcome, recommendation, startPatch } from './journey'
import Games from './Games'
import Journal from './Journal'
import { SyncContext, useSyncController, useSync } from './useSync'
import { SyncDialog } from './SyncCard'
import { Timer } from './Timer'
import Coach from './Coach'
import './style.css'
import './first-move.css'
import './feedback.css'
import './teaching.css'
import './journey.css'
import { GuideHost } from './guide/VisualGuide'
import { HelpButton } from './guide/Help'
const links = [
  ['today', 'Today', CalendarDays],
  ['learn', 'Learn', BookOpen],
  ['puzzles', 'Puzzles', Puzzle],
  ['lab', 'Think Ahead', Crosshair],
  ['play', 'Play', Play],
  ['review', 'Review', Layers],
  ['progress', 'Progress', ChartNoAxesColumnIncreasing],
  ['study', 'King’s escape', Crown],
  ['coach', 'Coach', MessagesSquare],
  ['settings', 'Settings', Settings],
] as const
const primaryTabs = new Set(['today', 'learn', 'puzzles', 'play'])
const compact = document.documentElement.hasAttribute('data-mobile')
  ? window.matchMedia('(max-width: 940px), (pointer: coarse)')
  : null

class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }
  render() {
    return this.state.error ? (
      <section className="stack">
        <h1>Couldn’t open this view</h1>
        <p>{this.state.error}</p>
        <p>Choose another workspace. Your saved data is still on this device.</p>
      </section>
    ) : (
      this.props.children
    )
  }
}
function PairingLink() {
  const sync = useSync()
  return sync.incoming ? <SyncDialog onClose={sync.dismiss} /> : null
}
function Workspace({ p, intro = false }: { p: any; intro?: boolean }) {
  const welcome = showWelcome(p)
  return (
    <Boundary key={intro ? 'intro' : welcome ? 'guide' : p.page}>
      {intro ? (
        <Onboarding />
      ) : welcome ? (
        <QuickStart />
      ) : ['play', 'review'].includes(p.page) ? (
        <Games />
      ) : p.page === 'coach' ? (
        <Coach />
      ) : ['today', 'progress', 'settings'].includes(p.page) ? (
        <Journal />
      ) : (
        <Training />
      )}
    </Boundary>
  )
}

function App({ data, info }: { data: any; info: Info }) {
  const menu = useRef<HTMLDialogElement>(null)
  const [phone, setPhone] = useState(!!compact?.matches)
  useEffect(() => {
    if (!compact) return
    const update = () => setPhone(compact.matches)
    compact.addEventListener('change', update)
    return () => compact.removeEventListener('change', update)
  }, [])
  const [p, change] = useState(() => hydrate(data)),
    [message, note] = useState(info.recovered || '')
  const [saveError, fail] = useState('')
  const timer = useRef(0)
  const notify = useCallback((m: string) => {
    note(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => note(''), 4200)
  }, [])
  const current = useRef<Position>({ fen: lessons[0].fen, moves: [], title: lessons[0].title })
  const set = useCallback(
    (patch: any) =>
      change((prev: any) => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) })),
    [],
  )
  const go = useCallback(
    (page: string, patch: any = {}) => {
      if (locked(p) && page !== 'play') {
        notify('Finish your competitive game before leaving Play.')
        return
      }
      set({
        introSeen: true,
        introOpen: false,
        arenaOpen: false,
        returnArena: false,
        guideSeen: true,
        guideOpen: false,
        pathOpen: false,
        pathSuggested: false,
        ...patch,
        page,
      })
    },
    [p.game, set],
  )
  const play = (fen: string) => go('play', { playStart: fen })
  const review = (fen: string, moves: string[] = [], cursor = moves.length) =>
    go('review', { reviewStart: { fen, moves, cursor } })
  const ask = (pos: Position, stay = false) => {
    if (p.page === 'coach' || locked(p)) return
    const key = showWelcome(p) ? 'learn' : p.page
    if (key === 'puzzles' && p.arenaOpen) {
      const arena =
        p.arena?.run && !p.arena.run.done && !p.arena.lobby
          ? { ...p.arena, run: { ...p.arena.run, helped: true } }
          : p.arena
      if (stay) set({ arena })
      else go('coach', { arena, position: pos, returnPage: key, returnArena: true })
      return
    }
    const t = p.train[key] || {}
    const lesson = lessons.find((l) => l.id === t.id) || lessons[0]
    const item =
      key === 'puzzles'
        ? t.id
          ? puzzleById(t.id, p.retries)
          : candidates({ theme: t.theme, ...t.filter }, p.attempts, p.retries)[0]
        : null
    const active =
      (key === 'learn' && (t.moves?.length || 0) < lesson.steps.length) ||
      (item && (t.moves?.length || 0) < (t.line || item.moves).length && !(t.alternative && !t.line))
    const log =
      active && !t.helped && !t.missed
        ? [
            ...p.attempts,
            record(
              p.attempts,
              item ? 'puzzle' : 'lesson',
              item?.id || lesson.id,
              item?.themes || [chapters.find((c) => c.lessons.includes(lesson))!.name],
              'hinted',
            ),
          ]
        : p.attempts
    const train =
      active || (key === 'lab' && !p.planning && !t.submitted && !demos.some((d) => d.fen === pos.fen))
        ? {
            ...p.train,
            [key]: {
              ...t,
              ...(item ? { id: item.id } : {}),
              helped: true,
              ...(key === 'lab' ? { stopAt: t.stopAt ?? Math.floor(pos.moves.length / 2) } : {}),
            },
          }
        : p.train
    if (stay) {
      const paused =
        key === 'study'
          ? { ...train, study: { ...t, paused: true, run: false } }
          : key === 'puzzles' && t.moves?.length % 2 === 1 && active
            ? { ...train, puzzles: { ...train.puzzles, paused: true } }
            : train
      if (paused !== p.train || log !== p.attempts) set({ train: paused, attempts: log })
      return
    }
    go('coach', { position: pos, train, attempts: log, returnPage: key })
  }
  const sync = useSyncController(p, set, !!info.hasSyncKey)
  const first = useRef(true)
  const replace = async (data: any, reset = false) => {
    try {
      const next = hydrate(data)
      sync.disconnect()
      if (reset) await window.bw.reset(next)
      else await window.bw.save(next)
      current.current = { fen: lessons[0].fen, moves: [], title: lessons[0].title }
      change(next)
      notify(reset ? 'Profile reset' : 'Restored your training record')
    } catch (e) {
      notify(String(e))
    }
  }
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    sync
      .save(p)
      .then(() => fail(''))
      .catch((e) => fail('Changes are not saved. ' + e.message))
  }, [p])
  useEffect(() => {
    if (locked(p) && p.timer?.running) set({ timer: { ...p.timer, running: false } })
  }, [p.game, p.timer, set])
  const intro =
    !locked(p) &&
    (p.introOpen ||
      (!p.introSeen &&
        ['today', 'learn'].includes(p.page) &&
        (!p.game || p.game.result) &&
        !p.timer?.running))
  const welcome = showWelcome(p)
  const a = p.prefs
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = a.dark ? 'night' : 'day'
    document.documentElement.dataset.palette = a.palette
    document.documentElement.dataset.motion = a.motion ? 'on' : 'off'
    document.documentElement.style.fontSize = Number(a.size) + '%'
  }, [a])
  useEffect(() => {
    const handle = (e: PromiseRejectionEvent) => notify(String(e.reason))
    window.addEventListener('unhandledrejection', handle)
    return () => window.removeEventListener('unhandledrejection', handle)
  }, [])
  function visit(id: string) {
    menu.current?.close()
    if (id === 'home') go('learn', { guideOpen: true })
    else if (id === 'arena') go('puzzles', { arenaOpen: true })
    else if (id === 'coach') {
      if (welcome) {
        const l = lessons.find((l) => l.id === p.train.learn?.id) || lessons[0]
        ask({ fen: l.fen, moves: p.train.learn?.moves || [], title: l.title })
      } else ask(current.current)
    } else if (id === 'learn' && welcome) go('learn', startPatch(p, recommendation(p).lesson))
    else go(id)
  }
  function tab([id, label, Icon]: (typeof links)[number]) {
    return (
      <button
        key={id}
        className={'nav-' + id}
        title={label + ' · ' + roomHelp[id]}
        aria-label={label}
        aria-current={
          !welcome && id === p.page && !(phone && p.arenaOpen && id === 'puzzles') ? 'page' : undefined
        }
        disabled={locked(p) && id !== 'play'}
        onClick={() => visit(id)}
      >
        <Icon />
        <span>{label}</span>
      </button>
    )
  }
  const home = (
    <button
      type="button"
      className="brand"
      aria-label="Boardwise home"
      aria-current={welcome ? 'page' : undefined}
      title="Quick start · Your next lesson and a warm-up"
      disabled={locked(p)}
      onClick={() => {
        menu.current?.close()
        go('learn', { guideOpen: true })
      }}
    >
      <img src="./logo.svg" alt="" />
      <span>Boardwise</span>
      <House className="home-mark" />
    </button>
  )
  return (
    <SyncContext.Provider value={sync}>
      <Desk.Provider value={{ p, set, go, play, review, current, ask, notify, replace, info }}>
        <GuideHost
          workspace={Workspace}
          phone={phone}
          visit={visit}
          intro={!!intro}
          current={intro || welcome ? 'home' : p.page === 'puzzles' && p.arenaOpen ? 'arena' : p.page}
        >
          <PairingLink />
          {!intro &&
            (phone ? (
              <>
                <nav aria-label="Workspaces" className="phone-tabs">
                  {links.filter(([id]) => primaryTabs.has(id)).map(tab)}
                  <HelpButton label />
                  <button
                    disabled={locked(p)}
                    aria-haspopup="dialog"
                    aria-controls="phone-menu"
                    aria-label="More"
                    aria-current={welcome || !primaryTabs.has(p.page) || p.arenaOpen ? 'page' : undefined}
                    onClick={() => menu.current?.showModal()}
                  >
                    <LayoutGrid />
                    <span>More</span>
                  </button>
                </nav>
                <dialog
                  ref={menu}
                  className="phone-sheet"
                  id="phone-menu"
                  aria-label="More workspaces"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) menu.current?.close()
                  }}
                >
                  <div>
                    <div className="phone-heading">
                      {home}
                      <button aria-label="Close menu" onClick={() => menu.current?.close()}>
                        <X />
                      </button>
                    </div>
                    <Timer mini />
                    <div className="phone-choices">
                      <button
                        className="nav-arena"
                        aria-current={p.arenaOpen ? 'page' : undefined}
                        onClick={() => {
                          menu.current?.close()
                          go('puzzles', { arenaOpen: true })
                        }}
                      >
                        <Trophy />
                        <span>Challenge room</span>
                      </button>
                      {links.filter(([id]) => !primaryTabs.has(id)).map(tab)}
                    </div>
                  </div>
                </dialog>
              </>
            ) : (
              <nav aria-label="Workspaces">
                {home}
                <Timer mini />
                {links.map(tab)}
                <HelpButton />
              </nav>
            ))}
          <main className={intro ? 'first-run' : undefined}>
            <Workspace p={p} intro={!!intro} />
          </main>
          {(saveError || message) && (
            <button role="status" onClick={() => note('')} className="toast">
              {saveError || message}
            </button>
          )}
        </GuideHost>
      </Desk.Provider>
    </SyncContext.Provider>
  )
}
const root = createRoot(document.getElementById('root')!)
Promise.all([window.bw.load(), window.bw.info()])
  .then(([data, info]) => {
    hydrate(data)
    root.render(<App data={data} info={info} />)
  })
  .catch((e) =>
    root.render(
      <main>
        <h1>Boardwise could not load your profile</h1>
        <p>{e.message}</p>
      </main>,
    ),
  )
