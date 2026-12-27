import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { locked } from './desk'
import { applyProgress, captureProgress, mergeProgress, parseProgress, type Progress } from './syncProgress'
import { Conflict, SyncError, pairingCode, keys, encrypt, decrypt, exchange } from './syncTransport'

type Status = 'off' | 'busy' | 'offline' | 'synced' | 'error'
type View = { status: Status; code: string; hasKey: boolean; error: string; last: number; incoming: string }
type Session = { owner: boolean; code?: string; last: number; previous: Progress }
type Auth = Awaited<ReturnType<typeof keys>>
const storageKey = 'boardwise.sync.v1'
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// A link is a credential. Remove it from the location before rendering anything
// and require a deliberate confirmation. The service worker never sees the fragment.
function readLink() {
  const fragment = location.hash
  if (!fragment.startsWith('#pair=')) return ''
  history.replaceState(null, '', location.pathname + location.search)
  return pairingCode(fragment.slice(6))
}

const firstLink = readLink()

class SyncController {
  private listeners = new Set<() => void>()
  private timer = 0
  private running?: AbortController
  private dirty = false
  private local?: Session
  private auth?: Auth
  private remote?: Progress
  private version = ''
  private failures = 0
  private lastActivity = Date.now()
  private initializing = false
  private revision = 0
  private pending?: Promise<void>
  private blocked = false
  private view: View
  constructor(
    private profile: any,
    private set: (patch: any) => void,
    hasKey: boolean,
  ) {
    this.view = { status: 'off', code: '', error: '', hasKey, last: 0, incoming: firstLink }
  }
  subscribe = (listen: () => void) => {
    this.listeners.add(listen)
    return () => {
      this.listeners.delete(listen)
    }
  }
  read = () => this.view
  private update(patch: Partial<View>) {
    this.view = { ...this.view, ...patch }
    for (const listen of this.listeners) listen()
  }
  start = () => {
    const resume = () => {
      this.lastActivity = Date.now()
      if (!document.hidden) this.schedule(0)
    }
    const visibility = () => {
      if (!document.hidden) resume()
      else if (this.dirty) void this.run(this.view.code)
    }
    const offline = () => {
      if (this.local) this.update({ status: 'offline' })
    }
    const storage = (event: StorageEvent) => {
      if ((event.key === storageKey || event.key === null) && !event.newValue) this.forget()
    }
    window.addEventListener('storage', storage)
    const incoming = () => this.update({ incoming: readLink() })
    window.addEventListener('hashchange', incoming)
    window.addEventListener('focus', resume)
    window.addEventListener('online', resume)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', visibility)
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const session: Session = JSON.parse(raw)
        session.previous = parseProgress(session.previous)
        void this.link(session.code || '', session.owner, session)
      }
    } catch {
      this.update({ status: 'error', error: 'Cannot reopen the sync link. Your progress is still here.' })
    }
    return () => {
      this.stop()
      window.removeEventListener('storage', storage)
      window.removeEventListener('hashchange', incoming)
      window.removeEventListener('focus', resume)
      window.removeEventListener('online', resume)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', visibility)
    }
  }
  private stop() {
    ++this.revision
    clearTimeout(this.timer)
    this.running?.abort()
    this.running = undefined
    this.auth = this.local = this.remote = undefined
    this.version = ''
    this.dirty = this.initializing = false
  }
  disconnect = () => {
    this.forget()
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* Storage disabled in this browser. */
    }
  }
  private forget() {
    this.stop()
    this.update({ status: 'off', code: '', last: 0, error: '', incoming: '' })
  }
  dismiss = () => {
    if (this.initializing) this.stop()
    this.update({ incoming: '', ...(!this.local && { status: 'off' as const, error: '' }) })
  }
  enable = () => {
    void this.link('', true)
  }
  connect = (value: string) => {
    void this.link(pairingCode(value), false)
  }
  retry = () => this.schedule(0)
  private async link(code: string, owner: boolean, saved?: Session) {
    if (this.auth || this.running || this.initializing) return
    const revision = ++this.revision
    this.initializing = !saved
    this.update({ status: 'busy', error: '', last: saved?.last || 0 })
    try {
      if (owner) code = (await window.bw.ownerKey?.()) || ''
      const auth = await keys(code)
      if (revision !== this.revision) return
      this.auth = auth
      this.local = saved || {
        owner,
        code: owner ? undefined : code,
        last: 0,
        previous: captureProgress(this.profile, undefined, owner ? Date.now() : 0),
      }
      if (saved) this.update({ code })
      this.dirty = true
      await this.run(code)
    } catch (error) {
      if (revision !== this.revision) return
      this.stop()
      this.update({
        status: 'error',
        error: error instanceof SyncError ? error.message : 'Couldn’t open the sync link.',
      })
    }
  }

  // Capture only after the local database acknowledges the exact profile.
  // This includes offline edits, so their timestamps survive a cold restart.
  save(profile: any) {
    const pending = window.bw
      .save(profile)
      .then(
        () => {
          this.blocked = false
          this.saved(profile)
        },
        (error) => {
          this.blocked = true
          if (this.local) this.update({ status: 'error', error: 'Sync paused until this device can save.' })
          throw error
        },
      )
      .finally(() => {
        if (pending === this.pending) this.pending = undefined
      })
    this.pending = pending
    return pending
  }
  private saved(profile: any) {
    const prev = this.profile
    this.profile = profile
    if (
      !this.local ||
      [
        'train',
        'done',
        'attempts',
        'retries',
        'arena',
        'lab',
        'started',
        'owlMemory',
        'games',
        'owlCache',
      ].every((k) => prev[k] === profile[k])
    )
      return
    try {
      const next = captureProgress(profile, this.local.previous)
      if (same(next, this.local.previous)) return
      this.local.previous = next
      this.dirty = true
      this.lastActivity = Date.now()
      if (!this.initializing) this.persist()
      if (this.view.status === 'synced') this.update({ status: 'busy' })
      this.schedule(300)
    } catch {
      this.update({
        status: 'error',
        error: 'Couldn’t sync this position. Progress is saved on this device.',
      })
    }
  }
  private persist() {
    localStorage.setItem(storageKey, JSON.stringify(this.local))
  }
  private schedule(ms: number) {
    if (!this.auth || this.running) return
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => {
      void this.run(this.view.code)
    }, ms)
  }
  private async settled() {
    while (this.pending) await this.pending
    if (this.blocked) throw new SyncError('Sync paused until this device can save.')
  }
  private async run(code: string) {
    if (!this.auth || !this.local || this.running) return
    const auth = this.auth,
      session = this.local
    const controller = new AbortController()
    const { signal } = controller
    this.running = controller
    const timeout = window.setTimeout(() => controller.abort(), 30000)
    const linking = this.initializing
    const active = () => this.running === controller
    if (this.dirty || this.view.status !== 'synced') this.update({ status: 'busy', error: '' })
    let delay = 0
    try {
      for (let i = 0; i < 4; i++) {
        // Use the last successful write's ETag directly for local edits. A
        // concurrent change returns 409 and forces a fresh read before retry.
        if (!this.dirty || !this.remote || i > 0) {
          const response = await exchange(auth.token, this.version, signal)
          const data = response.data ? parseProgress(await decrypt(auth.key, response.data)) : undefined
          if (!active()) return
          if (data || !response.version) this.remote = data
          this.version = response.version
        }
        await this.settled()
        if (!active()) return
        const profile = this.profile
        const local = captureProgress(profile, session.previous)
        const merged = this.remote ? mergeProgress(local, this.remote) : local
        if (!same(merged, this.remote)) {
          const ciphertext = await encrypt(auth.key, JSON.stringify(merged))
          if (!active()) return
          try {
            const result = await exchange(auth.token, this.version, signal, ciphertext)
            if (!active()) return
            this.version = result.version
            this.remote = merged
          } catch (error) {
            if (error instanceof Conflict && i < 3) continue
            throw error
          }
        }
        await this.settled()
        if (!active()) return
        if (profile !== this.profile && !same(local, session.previous)) continue
        const base = this.profile
        let next = same(local, merged) ? base : applyProgress(base, merged)
        if (
          linking &&
          !session.owner &&
          !locked(base) &&
          !base.timer?.running &&
          (!base.game || base.game.result)
        ) {
          next = {
            ...next,
            page: merged.active ? 'learn' : 'today',
            introSeen: true,
            introOpen: false,
            guideSeen: true,
            guideOpen: false,
            pathOpen: false,
            arenaOpen: false,
          }
        }
        session.previous = merged
        if (next !== base) {
          // Save the receiving board before marking it as the baseline. If the
          // player made another move during the request, keep that edit too.
          flushSync(() =>
            this.set((prev: any) =>
              prev === base ? next : applyProgress(prev, mergeProgress(captureProgress(prev, local), merged)),
            ),
          )
          await this.settled()
          if (!active()) return
          if (session.previous !== merged) continue
        }
        session.last = Date.now()
        this.persist()
        this.dirty = this.initializing = false
        this.failures = 0
        this.update({
          status: 'synced',
          error: '',
          last: session.last,
          code,
          ...(linking && { incoming: '' }),
        })
        delay = Date.now() - this.lastActivity < 180_000 ? 25_000 : 240_000
        return
      }
      throw new Conflict()
    } catch (error) {
      if (!active()) return
      const network =
        error instanceof TypeError || error instanceof Conflict || signal.aborted || !navigator.onLine
      if (linking) this.stop()
      const message =
        error instanceof SyncError
          ? error.message
          : network
            ? linking
              ? 'Connect to the internet and try again.'
              : ''
            : 'Couldn’t verify this save. Your local progress was kept.'
      this.update({ status: !linking && network ? 'offline' : 'error', error: message })
      if (network) delay = Math.min(180_000, 3000 * 2 ** Math.min(this.failures++, 6))
    } finally {
      clearTimeout(timeout)
      if (active()) {
        this.running = undefined
        if (delay && (!document.hidden || this.dirty)) this.schedule(delay)
      }
    }
  }
}

export const SyncContext = createContext<SyncController>(null!)
export function useSync() {
  const sync = useContext(SyncContext)
  const view = useSyncExternalStore(sync.subscribe, sync.read)
  return {
    ...view,
    enable: sync.enable,
    connect: sync.connect,
    disconnect: sync.disconnect,
    dismiss: sync.dismiss,
    retry: sync.retry,
  }
}

export function useSyncController(profile: any, set: (patch: any) => void, hasKey: boolean) {
  const [sync] = useState(() => new SyncController(profile, set, hasKey))
  useLayoutEffect(sync.start, [sync])
  return sync
}
