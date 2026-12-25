import { useSyncExternalStore } from 'react'
import { CheckCircle2, Download, Share, WifiOff, LoaderCircle } from 'lucide-react'

export const phone = document.documentElement.hasAttribute('data-mobile')

type Prompt = Event & { prompt: () => Promise<unknown> }
let promptInstall: Prompt | null = null
const display = phone && window.matchMedia('(display-mode: standalone)')
const listeners = new Set<() => void>()
let state = {
  installed:
    !!display && (display.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone),
  installable: false,
  percent: 0,
  phase: 'saving' as 'saving' | 'ready' | 'unavailable' | 'retry' | 'preview',
}
function change(patch: Partial<typeof state>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

async function prepare() {
  if (!('serviceWorker' in navigator)) return change({ phase: 'unavailable' })
  if (
    ['127.0.0.1', 'localhost'].includes(location.hostname) &&
    !new URLSearchParams(location.search).has('offline')
  )
    return change({ phase: 'preview' })
  change({ phase: 'saving' })
  try {
    const sw = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    const pending = sw.installing
    if (!sw.active && pending)
      pending.addEventListener('statechange', () => {
        if (pending.state === 'redundant' && !sw.active) change({ phase: 'retry' })
      })
    await navigator.serviceWorker.ready
    change({ phase: 'ready' })
  } catch {
    change({ phase: 'retry' })
  }
}

if (phone) {
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type === 'boardwise-progress' && state.phase === 'saving')
      change({ percent: event.data.percent })
  })
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptInstall = e as Prompt
    change({ installable: true })
  })
  addEventListener('appinstalled', () => {
    promptInstall = null
    change({ installed: true, installable: false })
  })
  addEventListener('online', () => {
    if (state.phase === 'retry') void prepare()
  })
  if (display) display.addEventListener('change', () => change({ installed: display.matches }))
  void prepare()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function PhoneInstall({ compact = false }: { compact?: boolean }) {
  const { phase, installed, installable } = useSyncExternalStore(subscribe, () => state)
  const ios =
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const offline = phase === 'ready'
  return (
    <div className={'phone-install' + (compact ? ' small' : '')}>
      <div className="row">
        <span role="status">
          {offline ? <CheckCircle2 /> : phase === 'saving' ? <LoaderCircle /> : <WifiOff />}
          {offline
            ? 'Ready offline'
            : phase === 'saving'
              ? state.percent
                ? 'Saving offline · ' + state.percent + '%'
                : 'Saving for offline play…'
              : phase === 'unavailable'
                ? 'Offline storage unavailable'
                : phase === 'preview'
                  ? 'Local preview'
                  : 'Offline download paused'}
        </span>
        {phase === 'retry' && <button onClick={() => void prepare()}>Retry</button>}
        {!installed && installable && (
          <button
            onClick={() => {
              const offer = promptInstall
              promptInstall = null
              change({ installable: false })
              void offer?.prompt().catch(() => {})
            }}
          >
            <Download /> Install Boardwise
          </button>
        )}
      </div>
      {!installed && !installable && (
        <details>
          <summary>Add to Home Screen</summary>
          <p>
            {ios ? (
              <>
                In Safari, tap <Share /> <b>Share</b>, then <b>Add to Home Screen</b>. Enable{' '}
                <b>Open as Web App</b> if offered and tap <b>Add</b>.
              </>
            ) : (
              <>
                In Chrome, open the menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On
                iPhone, use Safari’s Share menu.
              </>
            )}
          </p>
          <p>
            Open the new icon while online and wait for “Ready offline”. Use the icon each time to keep your
            progress in one place.
          </p>
        </details>
      )}
    </div>
  )
}
