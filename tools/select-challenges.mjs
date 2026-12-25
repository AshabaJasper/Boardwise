// Precompute challenge membership so the desktop never searches thousands of positions on startup.
import fs from 'node:fs'
import { Chess } from 'chess.js'
const rows = JSON.parse(fs.readFileSync('content/variety.json', 'utf8'))
const deck = { forced: [], survive: [], capture: [], net: [], combo: [] }
const limit = { forced: 220, survive: 140, capture: 420, net: 270, combo: 250 }
const used = new Set()
const mate = (b) => b.moves().some((m) => m.endsWith('#'))
function offer(kind, p, b) {
  const key = b.fen().split(' ').slice(0, 4).join(' ')
  if (used.has(key) || deck[kind].length === limit[kind]) return false
  used.add(key)
  deck[kind].push(p.id)
  return true
}
const sidePieces = (b) =>
  b
    .board()
    .flat()
    .filter((q) => q && q.color !== b.turn() && q.type !== 'k').length
const pool = rows.filter((p) => p.moves.length >= 3)
for (const p of pool) {
  const b = new Chess(p.fen)
  const m = b.move(p.moves[0])
  if (
    !b.isCheck() ||
    b.isCheckmate() ||
    sidePieces(b) < 3 ||
    b.attackers(b.findPiece({ type: 'k', color: b.turn() })[0], m.color).length !== 1
  )
    continue
  const replies = b.moves({ verbose: true })
  if (replies.length === 1) offer('forced', p, b)
  else if (deck.survive.length < limit.survive) {
    const options = replies.map((r) => mate(new Chess(r.after)))
    if (options.includes(true) && options.includes(false)) offer('survive', p, b)
  }
}
const assigned = new Set(Object.values(deck).flat())
for (const p of rows) {
  if (assigned.has(p.id)) continue
  const start = new Chess(p.fen)
  if (p.themes.includes('mateIn1')) {
    offer('net', p, start)
    continue
  }
  const b = new Chess(p.fen),
    m = b.move(p.moves[0])
  if (p.themes.includes('mateIn2') && deck.combo.length < limit.combo) {
    const replies = b.moves({ verbose: true })
    if (
      replies.length &&
      !mate(start) &&
      replies.every((r) => mate(new Chess(r.after))) &&
      offer('combo', p, start)
    )
      continue
  }
  if (
    deck.capture.length < limit.capture &&
    !p.themes.includes('mate') &&
    m.captured &&
    !m.isEnPassant() &&
    sidePieces(start) >= 3 &&
    !b.moves({ verbose: true }).some((r) => r.to === m.to || r.san.endsWith('#'))
  ) {
    const good = new Set(
      start
        .moves({ verbose: true })
        .filter(
          (r) =>
            r.captured &&
            !r.isEnPassant() &&
            !new Chess(r.after).moves({ verbose: true }).some((a) => a.to === r.to || a.san.endsWith('#')),
        )
        .map((r) => r.to),
    )
    if (sidePieces(start) - good.size >= 2) offer('capture', p, start)
  }
}
console.log(Object.fromEntries(Object.entries(deck).map(([k, v]) => [k, v.length])), used.size)
fs.writeFileSync('content/challenges.json', JSON.stringify(deck, null, 2) + '\n')
