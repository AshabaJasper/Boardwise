'use strict'
// Validate data in the trusted Boardwise project. Never execute text from a snapshot or reply.
const path = require('node:path')
const fs = require('node:fs')
const { Coach } = require('../desktop/coach.cjs')
const { atomicWrite } = require('../desktop/storage.cjs')
const { replay } = require('../desktop/position.cjs')

function run() {
  const [file, mode] = process.argv.slice(2)
  if (!file || path.basename(file) !== 'latest.json' || ![undefined, '--write', '--check'].includes(mode))
    throw Error('Expected a path to latest.json and optionally --write or --check.')
  const coach = new Coach(path.dirname(path.resolve(file)))
  const snapshot = coach.latest()
  if (!snapshot) throw Error('No saved position. Use Save for local Codex in Boardwise.')
  const game = replay(snapshot.startingFen, snapshot.moves)
  const result = { snapshot, side: game.turn(), history: game.history(), legal: game.moves({ verbose: true }).map(m => [m.lan, m.san]) }
  if (mode) {
    let raw
    if (mode === '--write') {
      const data = Buffer.alloc(65537)
      let n = 0
      while (n < data.length) {
        const count = fs.readSync(0, data, n, data.length - n)
        if (!count) break
        n += count
      }
      if (n === data.length) throw Error('Reply exceeds 64 KiB.')
      raw = new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, n))
    }
    const answer = coach.reply(raw)
    if (answer.snapshotId !== snapshot.snapshotId) throw Error('Snapshot changed. Try again.')
    result.lines = answer.variations.map(v => replay(snapshot.fen, v.moves).history())
    if (mode === '--write') atomicWrite(coach.answer, JSON.stringify(answer))
    result.verified = true
  }
  console.log(JSON.stringify(result, null, 2))
}
try { run() } catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
