'use strict'
const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
const { requireThat, apply, replay } = require('./position.cjs')

const bounded = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
function request(input, onBattery) {
  const { id, fen, moves = [], depth, skill, ms, searchmoves } = input
  requireThat(
    typeof id === 'string' &&
      id.length > 0 &&
      id.length <= 128 &&
      bounded(depth, 1, 99) &&
      bounded(ms, 1, 30000) &&
      bounded(skill, 0, 20),
    'Invalid engine limits.',
  )
  const game = replay(fen, moves)
  requireThat(game.moves().length, 'This position has no legal moves.')
  const root = game.fen()
  if (searchmoves !== undefined) replay(root, [searchmoves])
  const budget = onBattery ? Math.min(1200, ms) : ms
  return {
    id,
    skill,
    root,
    searchmoves,
    budget,
    sign: game.turn() === 'w' ? 1 : -1,
    position: 'position fen ' + fen + (moves.length ? ' moves ' + moves.join(' ') : ''),
    go: 'go depth ' + depth + ' movetime ' + budget + (searchmoves ? ' searchmoves ' + searchmoves : ''),
  }
}

// One CPU search at a time. Keep the worker warm between completed calls.
// Cancellation retires its entire pipe so even a late bestmove cannot be reused.
class Engine {
  constructor(script) {
    this.script = script
    this.active = this.child = null
  }
  search(input, onBattery = false) {
    return new Promise((resolve, reject) => {
      const next = request(input, onBattery)
      this.cancel(this.active?.id)
      this.active = { ...next, resolve, reject, retries: 0 }
      this.start()
    })
  }
  start() {
    const job = this.active
    job.timer = setTimeout(() => this.failed(), job.budget + 9000)
    job.result = null
    if (this.child) return this.prepare()
    this.options = new Set()
    job.phase = 'boot'
    let child
    try {
      child = this.child = spawn(process.execPath, [this.script], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
        shell: false,
      })
    } catch {
      this.failed()
      return
    }
    const failed = () => {
      if (child === this.child) this.failed()
    }
    child.once('exit', failed)
    child.on('error', failed)
    child.stdin.on('error', failed)
    child.stdout.on('error', failed)
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
    lines.on('error', failed)
    lines.on('line', (line) => {
      if (child !== this.child || !this.active) return
      try {
        this.line(line.trim())
      } catch {
        failed()
      }
    })
    this.send('uci')
  }
  send(command) {
    this.child.stdin.write(command + '\n')
  }
  prepare() {
    this.active.phase = 'ready'
    for (const [option, value] of [
      ['Threads', 1],
      ['Hash', 16],
      ['Skill Level', this.active.skill],
    ]) {
      if (this.options.has(option)) this.send('setoption name ' + option + ' value ' + value)
    }
    // Clean the transposition table for comparable, independent report searches.
    this.send('ucinewgame')
    this.send('isready')
  }
  line(line) {
    const job = this.active
    if (job.phase === 'boot') {
      const option = line.match(/^option name (.+?) type /)
      if (option) this.options.add(option[1])
      if (line === 'uciok') this.prepare()
      return
    }
    if (job.phase === 'ready') {
      if (line === 'readyok') {
        job.phase = 'running'
        this.send(job.position)
        this.send(job.go)
      }
      return
    }
    const info = line.match(/^info depth (\d+) .*?score (cp|mate) (-?\d+) .*? pv (.+)$/)
    if (info && !/bound|multipv (?!1 )/.test(line)) {
      job.result = { depth: Number(info[1]), [info[2]]: job.sign * Number(info[3]), pv: info[4].split(/ +/) }
    }
    if (!line.startsWith('bestmove ')) return
    const best = line.split(' ')[1]
    requireThat(!job.searchmoves || job.searchmoves === best, 'Wrong search move.')
    const game = replay(job.root, [best])
    const result = { best, pv: [best], depth: job.result?.depth ?? 0 }
    // Skill handicap can pick a different move from the top line. Do not
    // attach that top line's score or replies to a different choice.
    if (job.result?.pv[0] === best) {
      for (const move of job.result.pv.slice(1)) apply(game, move)
      Object.assign(result, job.result)
    }
    this.active = null
    clearTimeout(job.timer)
    job.resolve(result)
  }
  retire() {
    const child = this.child
    this.child = null
    if (child && !child.killed) child.kill()
  }
  failed() {
    this.retire()
    const job = this.active
    if (!job) return
    clearTimeout(job.timer)
    if (!job.retries++) return this.start()
    this.active = null
    job.reject(new Error('Stockfish did not respond with a legal line. Try again.'))
  }
  cancel(id) {
    if (!this.active || this.active.id !== id) return
    clearTimeout(this.active.timer)
    this.active.reject(new Error('Search cancelled.'))
    this.active = null
    this.retire()
  }
  close() {
    this.cancel(this.active?.id)
    this.retire()
  }
}
module.exports = { Engine }
