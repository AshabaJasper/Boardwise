import { apply, replay } from '../desktop/position.cjs'
import type { SearchResult } from './desk'

type Request = Parameters<Window['bw']['search']>[0]
type Line = Omit<SearchResult, 'best'>

// Use the same legality checks as the desktop bridge before sending UCI commands.
function prepare({ id, fen, moves = [], depth, skill, ms, searchmoves }: Request) {
  const integer = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi
  if (
    typeof id !== 'string' ||
    !id.length ||
    id.length > 128 ||
    !integer(depth, 1, 99) ||
    !integer(ms, 1, 30000) ||
    !integer(skill, 0, 20)
  )
    throw Error('Invalid engine limits.')
  const board = replay(fen, moves)
  if (!board.moves().length) throw Error('This position has no legal moves.')
  const root = board.fen()
  // Match the desktop search budget on battery, preserving shorter clock limits.
  const budget = Math.min(ms, 1200)
  if (searchmoves !== undefined) replay(root, [searchmoves])
  return {
    id,
    skill,
    ms: budget,
    root,
    searchmoves,
    sign: board.turn() === 'w' ? 1 : -1,
    position: 'position fen ' + fen + (moves.length ? ' moves ' + moves.join(' ') : ''),
    go: 'go depth ' + depth + ' movetime ' + budget + (searchmoves ? ' searchmoves ' + searchmoves : ''),
  }
}

type Job = ReturnType<typeof prepare> & {
  resolve: (value: SearchResult) => void
  reject: (error: Error) => void
  timer?: number
  retries: number
}

let active: Job | undefined
let worker: Worker | undefined
let idle: number | undefined

function retire() {
  window.clearTimeout(idle)
  worker?.terminate()
  worker = undefined
}

export async function cancel(id: string) {
  if (!active || active.id !== id) return
  window.clearTimeout(active.timer)
  active.reject(Error('Search cancelled.'))
  active = undefined
  // A queued bestmove from the cancelled worker must never reach a new game.
  retire()
}

export async function search(request: Request): Promise<SearchResult> {
  const input = prepare(request)
  if (active) void cancel(active.id)
  window.clearTimeout(idle)
  return new Promise((resolve, reject) => {
    const job: Job = { ...input, resolve, reject, retries: 0 }
    active = job
    // Let immediate aborts (such as leaving a drill) cancel before WebKit
    // starts fetching the worker and compiling its WASM.
    queueMicrotask(() => {
      if (active === job) start(job)
    })
  })
}

function start(job: Job) {
  function failed() {
    if (active !== job) return
    window.clearTimeout(job.timer)
    retire()
    if (!job.retries++) return start(job)
    active = undefined
    job.reject(
      Error('Stockfish could not start or finish its search. Check the offline download and try again.'),
    )
  }

  job.timer = window.setTimeout(failed, job.ms + 9000)
  try {
    const cold = !worker
    // This single-threaded build loads its adjacent .wasm file. Resolve both
    // under the installed app's subpath, including when running from cache.
    const url = new URL('engine/stockfish-19-lite-single.js', document.baseURI)
    const engine = (worker ??= new Worker(url))
    let line: Line | undefined
    function configure() {
      engine.postMessage('setoption name Skill Level value ' + job.skill)
      engine.postMessage('ucinewgame')
      engine.postMessage('isready')
    }
    engine.onerror = engine.onmessageerror = () => {
      if (worker === engine) failed()
    }
    engine.onmessage = ({ data }) => {
      if (worker !== engine || active !== job || typeof data !== 'string') return
      try {
        const text = data.trim()
        if (text === 'uciok') return configure()
        if (text === 'readyok') {
          engine.postMessage(job.position)
          engine.postMessage(job.go)
          return
        }
        const score = text.match(/^info depth (\d+) .*?score (cp|mate) (-?\d+) .*? pv (.+)$/)
        if (score && !/bound|multipv (?!1 )/.test(text)) {
          line = {
            depth: Number(score[1]),
            [score[2]]: job.sign * Number(score[3]),
            pv: score[4].split(/ +/),
          }
        }
        if (!text.startsWith('bestmove ')) return
        const best = text.split(' ')[1]
        if (job.searchmoves && best !== job.searchmoves) return failed()
        const board = replay(job.root, [best])
        // Lower skill levels may intentionally choose a different move. Attach
        // a score and continuation only when they belong to the chosen move.
        const result = { best, depth: line?.depth ?? 0, pv: [best] }
        if (line?.pv[0] === best) {
          for (const move of line.pv.slice(1)) apply(board, move)
          Object.assign(result, line)
        }
        window.clearTimeout(job.timer)
        active = undefined
        engine.onmessage = engine.onmessageerror = engine.onerror = null
        idle = window.setTimeout(retire, 30000)
        job.resolve(result)
      } catch {
        failed()
      }
    }
    if (cold) engine.postMessage('uci')
    else configure()
  } catch {
    failed()
  }
}
