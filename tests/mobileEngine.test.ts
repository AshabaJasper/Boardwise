import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_POSITION } from 'chess.js'
import { search, cancel } from '../src/mobileEngine'

// Simulate only the worker transport and timers. tests/mobile-engine.mjs also
// exercises the real Stockfish WASM in Chromium and WebKit.
const workers: Transport[] = []
const timers = new Map<() => void, number>()
class Transport {
  sent: string[] = []
  stopped = false
  onmessage?: (event: { data: string }) => void
  onerror?: () => void
  constructor(readonly url: URL) {
    workers.push(this)
  }
  postMessage(command: string) {
    this.sent.push(command)
  }
  terminate() {
    this.stopped = true
  }
  emit(data: string) {
    this.onmessage?.({ data })
  }
}
Object.assign(globalThis, {
  Worker: Transport,
  document: { baseURI: 'https://example.test/Boardwise/' },
  window: {
    setTimeout(fn: () => void, ms: number) {
      timers.set(fn, ms)
      return fn
    },
    clearTimeout(id) {
      timers.delete(id)
    },
  },
})
const input = { id: 'game', fen: DEFAULT_POSITION, moves: [], ms: 4200, depth: 99, skill: 20 }
const newest = () => workers.at(-1)!

test('Mobile keeps limits, discards a mismatched score, and releases the idle worker', async () => {
  const full = search(input)
  await Promise.resolve()
  const first = newest()
  assert.equal(first.url.pathname, '/Boardwise/engine/stockfish-19-lite-single.js')
  first.emit('uciok')
  first.emit('readyok')
  assert(first.sent.includes('setoption name Skill Level value 20'))
  assert.equal(first.sent.at(-1), 'go depth 99 movetime 1200')
  first.emit('bestmove e2e4')
  assert.equal((await full).best, 'e2e4')
  const casual = search({ ...input, depth: 7, ms: 300, skill: 2 })
  await Promise.resolve()
  assert.equal(first, newest())
  first.emit('readyok')
  assert(first.sent.includes('setoption name Skill Level value 2'))
  assert.equal(first.sent.at(-1), 'go depth 7 movetime 300')
  first.emit('info depth 7 seldepth 8 multipv 1 score cp 68 nodes 1200 pv d2d4 d7d5')
  first.emit('bestmove e2e4')
  assert.deepEqual(await casual, { best: 'e2e4', depth: 7, pv: ['e2e4'] })
  assert.deepEqual([...timers.values()], [30000])
  for (const fn of timers.keys()) fn()
  assert(first.stopped)
})

test('New phone searches ignore late results, retry once on timeout and recover after failure', async () => {
  const previous = assert.rejects(search(input), /cancelled/)
  await Promise.resolve()
  const old = newest()
  const job = search({ ...input, id: 'review', moves: ['e2e4'], searchmoves: 'c7c5' })
  await previous
  await cancel('game')
  const blocked = newest()
  assert(old.stopped && !blocked.stopped)
  old.emit('bestmove e2e4')
  const [timeout] = timers.keys()
  timeout()
  const retry = newest()
  assert(blocked.stopped && retry !== blocked)
  blocked.emit('bestmove e7e5')
  retry.onerror!()
  await assert.rejects(job, /Stockfish/)
  assert(retry.stopped)
  assert.equal(timers.size, 0)
  const next = search(input)
  await Promise.resolve()
  newest().emit('bestmove g1f3')
  assert.equal((await next).best, 'g1f3')
  for (const fn of timers.keys()) fn()
})
