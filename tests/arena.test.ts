import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess, SQUARES, type Square } from 'chess.js'
import { replay } from '../src/academy'
import {
  assess,
  deck,
  escapeMoves,
  exits,
  exitDiagram,
  free,
  fresh,
  kinds,
  location,
  nextCard,
  mixedCard,
  question,
  solution,
  task,
  type Card,
} from '../src/arenaBank'

test('Exit diagrams mirror the board for Black and clip at each edge', () => {
  for (const king of SQUARES) {
    const file = king.charCodeAt(0)
    const rank = Number(king[1])
    const region = SQUARES.filter(
      (square) => Math.abs(square.charCodeAt(0) - file) <= 1 && Math.abs(Number(square[1]) - rank) <= 1,
    )
    const columns = king[0] === 'a' || king[0] === 'h' ? 2 : 3
    assert.deepEqual(exitDiagram(king, false), { squares: region, columns })
    assert.deepEqual(exitDiagram(king, true), { squares: [...region].reverse(), columns })
  }
})

const packs = deck()
const all = kinds.flatMap((k) => packs[k])
function checklist(c: Card, moves: string[] = []) {
  const q = question(c, moves)!
  assert.ok(q, c.id)
  assert.equal(q.options.length, 3)
  assert.equal(new Set(q.options).size, 3)
  assert.ok(q.options.includes(q.answer))
  assert.ok(q.options.every((o) => SQUARES.includes(o)))
  assert.ok(q.notes.length === 3 && q.notes.every((n) => n.length > 8))
  return q
}
function verifyMate(b: Chess) {
  assert.ok(b.isCheckmate(), b.fen())
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const doors = exits(b)
  assert.ok(doors.length >= 3 && doors.length <= 8)
  for (const d of doors) {
    assert.ok(d.blocked || d.guards.length, d.reason)
    assert.equal(d.blocked, b.get(d.square)?.color === b.turn())
    if (!d.blocked) {
      const copy = new Chess(b.fen())
      copy.remove(king)
      assert.deepEqual(d.guards, copy.attackers(d.square, b.turn() === 'w' ? 'b' : 'w'))
      assert.equal(d.arrow, d.guards[0] + d.square)
    }
  }
}
test('Arena has 2000 distinct playable starting tasks with legal setups, moves and follow-through', () => {
  assert.deepEqual(
    kinds.map((k) => packs[k].length),
    [16, 341, 213, 547, 480, 403, 0],
  )
  assert.equal(new Set(all.map((c) => c.id)).size, 2000)
  const unique = new Set<string>()
  for (const c of all) {
    const b = new Chess(c.fen)
    assert.ok(!b.isGameOver(), c.id)
    const opposite = b.turn() === 'w' ? 'b' : 'w'
    assert.ok(!b.isAttacked(b.findPiece({ type: 'k', color: opposite })[0], b.turn()), c.id)
    for (const u of c.setup) assert.equal(b.move(u).lan, u)
    assert.ok(!b.isGameOver(), c.id)
    const key = b.fen().split(' ').slice(0, 4).join(' ')
    assert.ok(!unique.has(key), c.id)
    unique.add(key)
    assert.ok(task(c, []).hint && task(c, []).goal)
    for (const u of c.line) assert.equal(b.move(u).lan, u)
  }
})
test('All 16 trap questions match the board and the quiet defence stops the four-move mate', () => {
  const distinct = (b: Chess, tests: ((sq: Square) => boolean)[], c: Card) => {
    const q = checklist(c)
    const filter = (sq: Square) => tests.every((test) => test(sq))
    assert.deepEqual(q.options.filter(filter), [q.answer], c.id)
    assert.equal(b.turn(), c.fen.split(' ')[1] === 'b' ? 'w' : 'b')
  }
  for (const [i, c] of packs.trap.entries()) {
    const b = location(c)
    const r = b.history({ verbose: true })[0]
    const reached = b.moves({ verbose: true })
    const attacks = (from: Square) => (s: Square) => b.attackers(s, r.color).includes(from)
    const takes = (s: Square) => reached.some((m) => m.from === s && m.to === r.to && m.captured)
    const destination = (s: Square) => s === r.to
    const rules: ((s: Square) => boolean)[][] = [
      [attacks('h5'), attacks('c4')],
      [attacks('e2'), (s) => b.get(s)?.type !== 'k'],
      [attacks('b4'), (s) => !reached.some((m) => m.from === s)],
      [(s) => s[1] === '1', attacks('d8')],
      [(s) => b.attackers('e8', 'w').includes(s)],
      [destination, (s) => r.isBigPawn()],
      [attacks('d4'), (s) => s[1] === r.to[1]],
      [takes],
      [destination, () => r.captured === 'q'],
      [attacks('e5')],
      [(s) => s !== r.to && b.attackers('g2', 'b').includes(s)],
      [destination, () => r.promotion === 'q'],
      [attacks('f6')],
      [destination, () => r.isCapture()],
      [destination, (s) => b.get(s)?.type === 'b'],
      [(s) => s[1] === '8' && s[0] === r.to[0]],
    ]
    distinct(b, rules[i], c)
    const authored = assess(c, [], solution(c, []))
    assert.ok(authored.right, c.id + ' ' + authored.note)
    for (const m of reached) {
      const result = assess(c, [], m.lan)
      if (result.counter) assert.doesNotThrow(() => replay(m.after, [result.counter!]))
    }
  }
  const first = packs.trap[0]
  assert.equal(checklist(first).answer, 'f7')
  const trap = assess(first, [], 'g8f6')
  assert.equal(trap.right, false)
  assert.equal(trap.counter, 'h5f7')
  verifyMate(location(first, ['g8f6', trap.counter!]))
  assert.equal(
    location(first, ['g7g6'])
      .moves()
      .some((m) => m.endsWith('#')),
    false,
  )
})
test('Defence challenges identify the single checking piece, accept every safe reply and prove each losing line', () => {
  for (const c of [...packs.forced, ...packs.survive]) {
    const b = location(c)
    const q = checklist(c)
    const king = b.findPiece({ type: 'k', color: b.turn() })[0]
    assert.deepEqual(b.attackers(king, b.turn() === 'b' ? 'w' : 'b'), [q.answer])
    const legal = b.moves({ verbose: true })
    const chosen = solution(c, [])
    assert.ok(assess(c, [], chosen).right)
    if (c.kind === 'forced') {
      assert.equal(legal.length, 1)
      continue
    }
    const safe = escapeMoves(b)
    assert.ok(safe.length > 0 && safe.length < legal.length)
    for (const m of legal) {
      const result = assess(c, [], m.lan)
      const after = new Chess(m.after)
      assert.equal(result.right, !after.moves().some((s) => s.endsWith('#')), c.id)
      if (!result.right) verifyMate(location(c, [m.lan, result.counter!]))
    }
  }
})
test('Every free capture question offers one correct target. Other safe captures also count', () => {
  for (const c of packs.capture) {
    const q = checklist(c)
    const b = location(c)
    const choices = b.moves({ verbose: true }).filter((m) => !!m.captured && !m.isEnPassant())
    assert.deepEqual(
      q.options.filter((s) => choices.some((m) => m.to === s && free(m))),
      [q.answer],
      c.id,
    )
    assert.ok(assess(c, [], solution(c, [])).right)
    for (const m of choices) {
      const result = assess(c, [], m.lan)
      const replies = new Chess(m.after).moves({ verbose: true })
      assert.equal(result.right, !replies.some((r) => r.to === m.to || r.san.endsWith('#')), c.id)
      if (result.counter) assert.ok(replies.some((r) => r.lan === result.counter))
    }
  }
})
test('Inspect every adjacent square after 480 one-move nets and every branch of 403 forced mate-in-two lines', () => {
  let count = 0
  for (const c of packs.net) {
    const win = solution(c, [])
    assert.ok(assess(c, [], win).right)
    verifyMate(location(c, [win]))
  }
  for (const c of packs.combo) {
    const start = solution(c, [])
    const q = checklist(c, [start])
    assert.equal(q.reply, c.line[1])
    assert.ok(assess(c, [], start).right)
    const replies = location(c, [start]).moves({ verbose: true })
    assert.deepEqual(
      q.options.filter((s) => replies.some((r) => r.from === q.reply!.slice(0, 2) && r.to === s)),
      [q.answer],
    )
    for (const r of replies) {
      count++
      const follow = [start, r.lan]
      const answer = solution(c, follow)
      assert.ok(assess(c, follow, answer).right)
      verifyMate(location(c, [...follow, answer]))
    }
  }
  assert.equal(count, 528)
})
test('Saved game rematches are independent of the puzzle queue and skip invalid lines. Misses return after fresh cards', () => {
  const [c] = packs.combo
  const retries = [
    { fen: c.fen, moves: c.line, id: 'mine', themes: ['personal'] },
    { fen: c.fen, moves: ['a1a8'], id: 'broken', themes: [] },
  ]
  const d = deck(retries)
  assert.equal(d.personal.length, 1)
  const [x] = d.personal
  assert.equal(x.id, 'personal-mine')
  assert.ok(assess(x, [], x.line[0]).right)
  assert.equal(checklist(x, [x.line[0]]).reply, x.line[1])
  assert.ok(assess(x, x.line.slice(0, 2), x.line[2]).right)
  assert.equal(fresh(x, true).helped, true)
  const rows = packs.trap.slice(0, 3)
  const [a, b, due] = rows
  assert.equal(nextCard(rows, { [b.id]: 'tried' }, a.id), due)
  assert.equal(nextCard(rows, { [a.id]: 'clean', [b.id]: 'tried' }, due.id), b)
  assert.equal(nextCard([x], {}, x.id), x)
})

test('Shuffle changes skills and protects the saved turn in each skill', () => {
  const run = fresh(packs.net[0])
  const saved = { trap: fresh(packs.trap[0]) }
  const marks = { [packs.trap[1].id]: 'clean' as const }
  const choices = Array.from({ length: 50 }, (_, i) => mixedCard(packs, { run, saved, marks }, () => i / 50))
  assert.equal(new Set(choices.map((c) => c.kind)).size, 5)
  assert.equal(choices[0].id, packs.trap[2].id)
  assert(!choices.some((c) => c.kind === 'net' || c.kind === 'personal' || c.id === saved.trap.id))
})
