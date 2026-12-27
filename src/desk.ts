import { createContext, useContext } from 'react'
export type SearchResult = { best: string; pv: string[]; depth: number; cp?: number; mate?: number }
export type Position = { fen: string; moves: string[]; attempt?: string; title?: string }
export type Snapshot = {
  schemaVersion: 1
  snapshotId: string
  createdAt: string
  fen: string
  startingFen: string
  moves: string[]
  question: string
  context: {
    oneHint: boolean
    previousMove?: string
    attemptedMove?: string
    progress?: string
    engine?: SearchResult
    study?: string
  }
}
export type Reply = {
  schemaVersion: 1
  snapshotId: string
  fen: string
  explanation: string
  exercise: string
  variations: { label: string; moves: string[] }[]
}
export type Info = {
  tour?: boolean
  hasSyncKey?: boolean
  data: string
  coach: string
  battery: boolean
  recovered?: string
}
interface Bridge {
  ownerKey?(): Promise<string>
  load(): Promise<any>
  save(p: object): Promise<void>
  reset(p: object): Promise<void>
  backup(p: object): Promise<boolean>
  restore(): Promise<any>
  copy(t: string): Promise<void>
  exportText(kind: 'pgn' | 'fen', text: string): Promise<boolean>
  importText(kind: 'pgn' | 'fen'): Promise<string | null>
  search(opts: {
    id: string
    fen: string
    moves: string[]
    depth: number
    ms: number
    skill: number
    searchmoves?: string
  }): Promise<SearchResult>
  cancel(id: string): Promise<void>
  info(): Promise<Info>
  saveSnapshot(data: Snapshot): Promise<void>
  latest(): Promise<Snapshot | null>
  openCoach(): Promise<void>
  deleteSnapshot(): Promise<void>
  chooseCoach(): Promise<string | null>
  reply(text?: string): Promise<Reply>
}
declare global {
  interface Window {
    bw: Bridge
  }
}
export const Desk = createContext<{
  p: any
  set: (obj: any) => void
  go: (page: string, patch?: any) => void
  play: (fen: string) => void
  review: (fen: string, moves?: string[], cursor?: number) => void
  ask: (pos: Position, stay?: boolean) => void
  current: React.MutableRefObject<Position>
  notify: (msg: string) => void
  replace: (p: any, reset?: boolean) => void
  info: Info
}>(null!)
export const useDesk = () => useContext(Desk)
export function locked(p: any) {
  return !!(p.game && !p.game.result && p.game.mode !== 'friendly')
}
export async function search(
  fen: string,
  moves: string[] = [],
  depth = 12,
  ms = 800,
  skill = 20,
  signal?: AbortSignal,
  searchmoves?: string,
) {
  const id = crypto.randomUUID()
  const cancel = () => {
    void window.bw.cancel(id)
  }
  signal?.throwIfAborted()
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const result = await window.bw.search({ id, fen, moves, depth, ms, skill, searchmoves })
    signal?.throwIfAborted()
    return result
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}
export const initial = () => ({
  version: 1,
  page: 'learn',
  train: {},
  done: {},
  attempts: [],
  lab: [],
  games: [],
  game: null,
  retries: [],
  review: null,
  prefs: {
    dark: false,
    palette: 'moss',
    motion: true,
    volume: 30,
    sound: false,
    lessonSound: true,
    moveFirst: false,
    size: 100,
  },
  routine: 25,
  gameDay: new Date(Date.now() + 6 * 86400000).getDay(),
  time: {},
  started: Date.now(),
})
export function hydrate(data: any) {
  const base = initial()
  if (!data) return base
  if (
    data.version !== 1 ||
    !data.train ||
    !data.done ||
    !['attempts', 'lab', 'games', 'retries'].every((k) => Array.isArray(data[k]))
  )
    throw Error('This profile is incompatible. Your existing data was preserved.')
  return {
    ...base,
    ...data,
    timer: data.timer ? { ...data.timer, running: false } : null,
    prefs: { ...base.prefs, ...data.prefs },
    page: locked(data) ? 'play' : data.page,
  }
}
