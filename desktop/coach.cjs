'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { requireThat, replay, position, uci } = require('./position.cjs')
const { atomicWrite, readFile } = require('./storage.cjs')

const MAX_BYTES = 65536
const WEEK = 7 * 24 * 60 * 60 * 1000
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i

function shape(value, required, optional = []) {
  requireThat(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      required.every((k) => Object.hasOwn(value, k)) &&
      Object.keys(value).every((k) => required.includes(k) || optional.includes(k)),
    'Missing or unexpected JSON fields.',
  )
}

function plain(text, limit) {
  requireThat(
    typeof text === 'string' && text.trim().length && text.length <= limit,
    'Enter a shorter, non-empty text.',
  )
  // Replies are data only, never HTML, Markdown, action links, file names or commands.
  const active =
    /[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]|\x60\x60\x60|(?:javascript|vbscript|file|data):|\b(?:on\w+)\s*=|\b(?:eval|fetch|require|execute|alert|exec|import|prompt|function)\s*\(|\b(?:powershell|cmd|wscript|mshta|pwsh)(?:\.exe|\s+[-/])|=>|#!|https?:\/\//i
  const privateText =
    /(?:[a-z]:[\\/]|\\\\[\w.]|\/(?:Users|home|mnt|private|var|tmp)\/)|\b(?:sk-|ghp_|github_pat_|Bearer\s+|AKIA)[a-z0-9_-]{8,}|\S+@\S+\.\S+|\b(?:password|token|api.?key|secret)\s*[:=]|(?:[a-f0-9]{2}:){5}[a-f0-9]{2}|\b(?:DESKTOP|LAPTOP)-[A-Z0-9]{5,}/i
  requireThat(
    !active.test(text) && !privateText.test(text),
    'Remove private details, links, code or markup. Use plain chess text.',
  )
}
function size(raw) {
  requireThat(
    typeof raw === 'string' && raw.length <= MAX_BYTES && Buffer.byteLength(raw) <= MAX_BYTES,
    'Coach files must be JSON no larger than 64 KiB.',
  )
}
function validateSnapshot(s) {
  size(JSON.stringify(s))
  shape(s, ['schemaVersion', 'snapshotId', 'createdAt', 'fen', 'startingFen', 'moves', 'question', 'context'])
  requireThat(
    s.schemaVersion === 1 && typeof s.snapshotId === 'string' && uuidPattern.test(s.snapshotId),
    'Invalid snapshot ID or schema.',
  )
  requireThat(
    typeof s.createdAt === 'string' &&
      Number.isFinite(Date.parse(s.createdAt)) &&
      new Date(s.createdAt).toISOString() === s.createdAt,
    'Expected a UTC timestamp.',
  )
  plain(s.question, 1500)
  const board = replay(s.startingFen, s.moves)
  requireThat(board.fen() === position(s.fen).fen(), 'History does not reach this board.')
  const c = s.context
  shape(c, ['oneHint'], ['study', 'progress', 'previousMove', 'attemptedMove', 'engine'])
  requireThat(typeof c.oneHint === 'boolean', 'Invalid hint preference.')
  if (c.study !== undefined) plain(c.study, 180)
  if (c.progress !== undefined) plain(c.progress, 500)
  for (const move of [c.previousMove, c.attemptedMove]) {
    if (move !== undefined)
      requireThat(typeof move === 'string' && uci.test(move), 'Use UCI for the previous and attempted moves.')
  }
  if (c.previousMove && s.moves.length) {
    requireThat(s.moves.at(-1) === c.previousMove, 'Previous move does not match the history.')
  }
  // The attempted move may legitimately be illegal. Engine evidence must be legal.
  if (c.engine !== undefined) {
    const e = c.engine
    shape(e, ['best', 'pv', 'depth'], ['cp', 'mate'])
    requireThat(
      Number.isInteger(e.depth) &&
        e.depth >= 0 &&
        e.depth <= 255 &&
        Array.isArray(e.pv) &&
        e.pv.length &&
        e.pv[0] === e.best,
      'Invalid engine line.',
    )
    requireThat(
      !(e.cp !== undefined && e.mate !== undefined) &&
        [e.cp, e.mate].every((x) => x === undefined || (Number.isInteger(x) && Math.abs(x) <= 100000)),
      'Invalid score.',
    )
    replay(s.fen, e.pv, 64)
  }
  return s
}

function validateReply(raw, s, now = Date.now()) {
  requireThat(s, 'Save a position for Codex first.')
  size(raw)
  let answer
  try {
    answer = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    throw Error('Expected one JSON object. Remove surrounding text and code fences.')
  }
  shape(answer, ['schemaVersion', 'snapshotId', 'fen', 'explanation', 'exercise', 'variations'])
  const age = now - Date.parse(s.createdAt)
  requireThat(
    age >= -300000 &&
      age <= WEEK &&
      answer.schemaVersion === 1 &&
      answer.snapshotId === s.snapshotId &&
      answer.fen === s.fen,
    'Stale reply or different board. Use the latest snapshot.',
  )
  plain(answer.explanation, 5000)
  plain(answer.exercise, 1500)
  requireThat(
    Array.isArray(answer.variations) && answer.variations.length >= 1 && answer.variations.length <= 4,
    'Expected one to four variations.',
  )
  for (const v of answer.variations) {
    shape(v, ['label', 'moves'])
    plain(v.label, 140)
    requireThat(Array.isArray(v.moves) && v.moves.length, 'A variation cannot be empty.')
    replay(s.fen, v.moves, 32)
  }
  return answer
}

class Coach {
  constructor(folder) {
    requireThat(folder && path.isAbsolute(folder), 'Choose a Documents folder first.')
    this.folder = folder
    this.file = path.join(folder, 'latest.json')
    this.answer = path.join(folder, 'reply.json')
  }
  ensure() {
    fs.mkdirSync(this.folder, { recursive: true })
    requireThat(fs.lstatSync(this.folder).isDirectory(), 'Select an ordinary coach folder.')
  }
  latest() {
    if (!fs.existsSync(this.file)) return null
    requireThat(fs.lstatSync(this.file).isFile(), 'Use a regular JSON file.')
    return validateSnapshot(JSON.parse(readFile(this.file, MAX_BYTES)))
  }
  save(snapshot) {
    validateSnapshot(snapshot)
    requireThat(
      Math.abs(Date.now() - Date.parse(snapshot.createdAt)) <= 300000,
      'Refresh the preview before saving.',
    )
    this.ensure()
    atomicWrite(this.file, JSON.stringify(snapshot))
  }
  remove() {
    if (fs.existsSync(this.file)) fs.unlinkSync(this.file)
  }
  reply(raw) {
    const latest = this.latest()
    requireThat(latest, 'Save a position for Codex first.')
    if (raw === undefined) {
      requireThat(
        fs.existsSync(this.answer) && fs.lstatSync(this.answer).isFile(),
        'No reply.json yet. Save it beside latest.json or paste the JSON.',
      )
      raw = readFile(this.answer, MAX_BYTES)
    }
    return validateReply(raw, latest)
  }
}
module.exports = { Coach, validateSnapshot, validateReply }
