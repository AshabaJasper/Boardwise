import { Chess } from 'chess.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'

const dir = fileURLToPath(new URL('../content/', import.meta.url))
const here = (name) => path.join(dir, name + '.json')
const data = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))
const check = (ok, message) => {
  if (!ok) throw Error(message)
}
const text = (s, limit = 1800) =>
  typeof s === 'string' && s.trim().length > 0 && s.length <= limit && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)
const validId = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/
const knownLong = new Set(['0KlmR', '0Ngid', '0K4vt'])

function legalStart(fen) {
  check(text(fen, 128) && fen.trim().split(/\s+/).length === 6, 'Expected a full six-field FEN')
  const b = new Chess(fen),
    opponent = b.turn() === 'b' ? 'w' : 'b'
  const king = b.findPiece({ color: opponent, type: 'k' })[0]
  check(!b.isAttacked(king, b.turn()), 'The non-moving side cannot begin in check')
  for (const color of ['w', 'b']) {
    const n = (type) => b.findPiece({ color, type }).length
    check(
      n('p') <= 8 &&
        n('p') + Math.max(0, n('q') - 1) + ['n', 'b', 'r'].reduce((s, t) => s + Math.max(0, n(t) - 2), 0) <=
          8,
      'Too many pieces for a legal position',
    )
  }
  return b
}
function play(b, m) {
  check(typeof m === 'string' && uci.test(m), 'Invalid UCI ' + String(m).slice(0, 16))
  check(!b.isGameOver(), 'Line continues after terminal or claimable position')
  const played = b.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  check(played.lan === m, 'Move mismatch ' + m)
}
export function validate(pack = data(here('custom'))) {
  check(
    pack && pack.version === 1 && Array.isArray(pack.chapters) && Array.isArray(pack.puzzles),
    'Supply version 1 with chapters and puzzles arrays',
  )
  const ids = new Set(),
    objectives = new Set(),
    positions = new Set()
  const chapters = [...data(here('lessons')), ...data(here('extension')), ...pack.chapters]
  const puzzles = [...data(here('puzzles')), ...data(here('variety')), ...pack.puzzles]
  let lessons = 0,
    decisions = 0,
    automatic = 0,
    alternatives = 0,
    mates = 0,
    ten = 0,
    plies = 0,
    puzzleMates = 0
  const add = (x, line, isPuzzle = false) => {
    check(text(x.id, 80) && validId.test(x.id) && !ids.has(x.id), 'Invalid or duplicate id')
    ids.add(x.id)
    const key = legalStart(x.fen).fen().split(' ').slice(0, 4).join(' ')
    if (isPuzzle) {
      check(!positions.has(key), 'Duplicate puzzle position')
      positions.add(key)
    }
    const objective = key + ' ' + line.join(' ')
    check(!objectives.has(objective), 'Duplicate position and objective')
    objectives.add(objective)
  }
  for (const c of chapters) {
    check(
      text(c.name, 100) && Array.isArray(c.lessons) && c.lessons.length,
      'Each chapter needs a name and lessons',
    )
    for (const l of c.lessons)
      try {
        check(text(l.title, 160) && text(l.intro) && text(l.takeaway), 'Missing title, intro or takeaway')
        check(
          l.quiz === undefined ||
            (Array.isArray(l.quiz) && l.quiz.length === 3 && l.quiz.every((q) => text(q))),
          'Quiz requires a question and two answers',
        )
        check(
          Array.isArray(l.steps) &&
            l.steps.length &&
            l.steps.length <= 250 &&
            l.steps.some((s) => s.auto === false),
          'Missing learner decision or too many steps',
        )
        add(
          l,
          l.steps.map((s) => s.move),
        )
        const b = legalStart(l.fen)
        for (const [i, s] of l.steps.entries()) {
          check(
            typeof s.auto === 'boolean' && text(s.why) && (s.auto || (text(s.prompt) && text(s.hint))),
            'Step ' + (i + 1) + ' needs an explanation, prompt or hint',
          )
          if (s.any !== undefined) {
            check(
              i === l.steps.length - 1 &&
                Array.isArray(s.any) &&
                new Set([s.move, ...s.any]).size === s.any.length + 1,
              'Alternatives must be distinct and final',
            )
            for (const alt of s.any) {
              play(new Chess(b.fen()), alt)
              alternatives++
            }
          }
          play(b, s.move)
          if (s.auto) automatic++
          else decisions++
        }
        if (l.mateIn !== undefined)
          check(b.isCheckmate() && Math.ceil(l.steps.length / 2) === l.mateIn, 'Mate claim is inconsistent')
        if (b.isCheckmate()) mates++
        lessons++
      } catch (e) {
        throw Error('Lesson ' + l?.id + ' · ' + e.message)
      }
  }
  for (const p of puzzles)
    try {
      check(
        Array.isArray(p.moves) && p.moves.length % 2 === 1 && p.moves.length < 160,
        'Expected an odd positive number of half-moves',
      )
      check(Number.isInteger(p.rating) && p.rating > 0 && p.rating <= 5000, 'Invalid difficulty')
      check(
        Array.isArray(p.themes) && p.themes.length && p.themes.every((t) => text(t, 60) && validId.test(t)),
        'Invalid themes',
      )
      add(p, p.moves, true)
      const b = legalStart(p.fen)
      for (const m of p.moves) {
        play(b, m)
        plies++
      }
      if (p.themes.includes('mate')) check(b.isCheckmate(), 'Line does not finish in mate')
      for (const t of p.themes.filter((t) => /^mateIn/.test(t))) {
        const length = knownLong.has(p.id) && t === 'mateIn5' ? 6 : Number(t.slice(6))
        check(b.isCheckmate() && length === (p.moves.length + 1) / 2, 'Mate length mismatch')
      }
      if (b.isCheckmate()) puzzleMates++
      if (p.moves.length === 19) ten++
    } catch (e) {
      throw Error('Puzzle ' + p?.id + ' · ' + e.message)
    }
  return {
    chapters: new Set(chapters.map((c) => c.name)).size,
    lessons,
    decisions,
    automatic,
    alternatives,
    mates,
    puzzles: puzzles.length,
    plies,
    puzzleMates,
    ten,
  }
}

export function combine(before, more) {
  check(
    more.version === 1 && Array.isArray(more.chapters) && Array.isArray(more.puzzles),
    'Invalid pack format',
  )
  return {
    version: 1,
    chapters: [...before.chapters, ...more.chapters],
    puzzles: [...before.puzzles, ...more.puzzles],
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , action, file] = process.argv
  const destination = here('custom')
  const before = data(destination)
  check(
    !action || ['--check', '--import'].includes(action),
    'Usage: node tools/content.mjs [--check|--import path.json]',
  )
  if (action === '--import') check(file, 'Specify a JSON pack')
  if (file) check(fs.statSync(file).size <= 4 * 1024 * 1024, 'Please import files under 4 MiB each')
  const result = file ? combine(before, data(file)) : before
  console.log(validate(result))
  if (action === '--import') {
    const tmp = destination + '.' + randomUUID() + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', flush: true })
    fs.renameSync(tmp, destination)
    console.log('Saved custom content. Rebuild the app to use it.')
  }
}
