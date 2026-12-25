// Build the supplementary offline set from the official decompressed Lichess CSV.
// Input snapshot 2026-12-24. Newer database releases can produce different IDs.
import { Chess } from 'chess.js'
import fs from 'node:fs'
import readline from 'node:readline'
import assert from 'node:assert/strict'
const source = process.argv[2]
assert(source, 'Expected a local CSV path')
const core = JSON.parse(fs.readFileSync('content/puzzles.json'))
const key = (fen) => fen.split(' ').slice(0, 4).join(' ')
const seen = new Set(core.map((x) => key(x.fen)))
const used = new Set(core.map((x) => x.id))
// Retain the three unique single-rating drills used for the introductory filters.
const fixed = new Set(['480w', '488w', '954b'])
const queues = new Map()
function offer(label, side, s) {
  const id = label + side
  if (!queues.has(id)) queues.set(id, [])
  const list = queues.get(id)
  if (list.length < 900) list.push(s)
}
let count = 0
for await (const row of readline.createInterface({
  input: fs.createReadStream(source),
  crlfDelay: Infinity,
})) {
  if (count++ === 0) {
    assert(row.startsWith('PuzzleId,FEN,Moves,Rating,'))
    continue
  }
  if (count > 650001) break
  const [id, fen, moves, rating, , pop, n, tags] = row.split(',')
  if (used.has(id) || +pop < 65 || +rating < 350 || +rating > 3100) continue
  const side = fen.includes(' b ') ? 'w' : 'b'
  if (fixed.has(rating + side)) continue
  const decisions = moves.split(' ').length / 2
  if (!Number.isInteger(decisions) || decisions < 1 || decisions > 10) continue
  if (decisions >= 6) offer('length' + decisions, side, row)
  if (+n < 30) continue
  const themes = tags.split(' ')
  for (const t of themes) offer(t, side, row)
  if (!themes.includes('mate')) {
    if (+rating <= 950 && decisions <= 2) {
      offer('quick', side, row)
      for (const t of themes) offer('quick-' + t, side, row)
    }
    if (+rating < 1450) offer('medium', side, row)
    else if (+rating < 1950) offer('club', side, row)
    else offer('expert', side, row)
  }
}
const output = []
function take(side, label, total) {
  const queue = queues.get(label + side) || []
  let added = 0
  for (const row of queue) {
    if (added >= total) break
    const [id, fen, line, rating, , , , themes] = row.split(',')
    if (used.has(id)) continue
    const [setup, ...moves] = line.split(' ')
    const b = new Chess(fen)
    b.move(setup)
    const start = b.fen()
    if (seen.has(key(start)) || b.isGameOver()) continue
    if (moves.length === 19 && b.moves().length < 2) continue
    let valid = true
    for (const u of moves) {
      if (b.isGameOver()) {
        valid = false
        break
      }
      const m = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      assert.equal(m.lan, u)
    }
    if (!valid) continue
    const tags = themes.split(' ').map((t) => (t === 'mateIn5' ? 'mateIn' + (moves.length + 1) / 2 : t))
    if (tags.includes('mate') !== b.isCheckmate()) continue
    seen.add(key(start))
    used.add(id)
    output.push({ id, fen: start, moves, rating: +rating, themes: tags })
    added++
  }
  if (added < total) console.log('Limited supply', side, label, added)
}
for (const side of ['w', 'b']) {
  const initial = output.length
  for (const [label, n] of Object.entries({
    length10: 12,
    length9: 18,
    length8: 25,
    length7: 40,
    length6: 55,
    enPassant: 15,
    castling: 16,
    underPromotion: 24,
    smotheredMate: 10,
    mateIn1: 175,
    mateIn2: 190,
    mateIn3: 65,
    mateIn4: 28,
    'quick-hangingPiece': 64,
    'quick-pin': 73,
    'quick-defensiveMove': 85,
    'quick-promotion': 74,
    'quick-skewer': 72,
    'quick-discoveredAttack': 82,
    'quick-fork': 90,
    'quick-opening': 80,
    quick: 175,
    defensiveMove: 100,
    quietMove: 50,
    intermezzo: 45,
    deflection: 46,
    sacrifice: 56,
    trappedPiece: 45,
    discoveredCheck: 36,
    clearance: 35,
    attraction: 34,
    xRayAttack: 30,
    pawnEndgame: 40,
    rookEndgame: 35,
    opening: 90,
    medium: 110,
    expert: 105,
  }))
    take(side, label, n)
  take(side, 'club', 2400 - (output.length - initial))
  assert.equal(output.length - initial, 2400)
}
output.sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id, 'en'))
fs.writeFileSync(
  'content/variety.json',
  '[\n' + output.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n',
)
console.log(output.length, 'new puzzles from', count - 2, 'candidate rows')
