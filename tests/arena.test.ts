import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess, SQUARES, type Square } from 'chess.js'
import { replay } from '../src/academy'
import {
  arenaCue,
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
function checkSolved(c: Card, moves: string[], note?: string) {
  const b = location(c, moves)
  const view = arenaCue(c, { ...fresh(c), moves, done: true, note }, false, '', b)
  const actual = moves.at(-1)!.slice(0, 4)
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const checker = b.attackers(king, b.turn() === 'w' ? 'b' : 'w')
  const arrows = [actual]
  const last = b.history({ verbose: true }).at(-1)!
  const row = last.to[1]
  if (last.isKingsideCastle()) arrows.push('h' + row + 'f' + row)
  if (last.isQueensideCastle()) arrows.push('a' + row + 'd' + row)
  assert.deepEqual(view.arrows, [...arrows, ...checker.map((s) => s + king)], c.id)
  for (const path of view.arrows) {
    assert.ok(view.highlights.includes(path.slice(0, 2)), c.id)
    assert.ok(view.highlights.includes(path.slice(2)), c.id)
  }
  for (const square of view.text.match(/\b[a-h][1-8]\b/g) || [])
    assert.ok(view.highlights.includes(square), view.text)
  if (b.isCheckmate()) assert.match(view.text, /Checkmate/)
  return b
}
function checkHint(c: Card, moves: string[] = [], picked?: Square) {
  const answer = solution(c, moves)
  const view = arenaCue(c, { ...fresh(c), moves, picked, hint: 2 })
  assert.equal(view.lessonMove, answer, c.id)
  assert.deepEqual(view.arrows, [answer.slice(0, 4)], c.id)
  assert.ok(
    view.highlights.includes(answer.slice(0, 2)) && view.highlights.includes(answer.slice(2, 4)),
    c.id,
  )
  assert.ok(view.text.includes(answer.slice(0, 2)) && view.text.includes(answer.slice(2, 4)), view.text)
}
function checklist(c: Card, moves: string[] = []) {
  const q = question(c, moves)!
  assert.ok(q, c.id)
  assert.equal(q.options.length, 3)
  assert.equal(new Set(q.options).size, 3)
  assert.ok(q.options.includes(q.answer))
  assert.ok(q.options.every((o) => SQUARES.includes(o)))
  assert.ok(q.notes.length === 3 && q.notes.every((n) => n.length > 8))
  const b = location(c, moves)
  const run = { ...fresh(c), moves }
  const scan = arenaCue(c, run, false, '', b, q)
  assert.deepEqual(scan.arrows, [], c.id)
  assert.equal(scan.text, q.question, c.id)
  assert.ok(
    q.focus.every((s) => scan.highlights.includes(s)),
    c.id,
  )
  const reveal = arenaCue(c, { ...run, hint: 2 }, false, '', b, q)
  assert.ok(reveal.highlights.includes(q.answer), c.id)
  assert.deepEqual(reveal.arrows, q.arrows, c.id)
  if (q.reply) {
    assert.equal(q.reply.slice(2, 4), q.answer)
    assert.deepEqual(q.arrows, [q.reply.slice(0, 4)])
    assert.deepEqual(q.focus, [q.reply.slice(0, 2)])
  } else {
    const picked = arenaCue(
      c,
      { ...run, picked: q.answer, note: q.notes[q.options.indexOf(q.answer)] },
      false,
      '',
      b,
      q,
    )
    assert.deepEqual(picked.arrows, q.arrows, c.id)
    for (const arrow of picked.arrows) {
      const from = arrow.slice(0, 2) as Square
      const to = arrow.slice(2) as Square
      assert.ok(b.attackers(to, b.get(from)!.color).includes(from), c.id + ' ' + arrow)
      assert.ok(picked.highlights.includes(from) && picked.highlights.includes(to), c.id)
    }
    checkHint(c, moves, q.answer)
  }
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
    checkSolved(c, [solution(c, [])], authored.note)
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
      checkSolved(c, [chosen], assess(c, [], chosen).note)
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
      else checkSolved(c, [m.lan], result.note)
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
      if (result.right) checkSolved(c, [m.lan], result.note)
      if (result.counter) assert.ok(replies.some((r) => r.lan === result.counter))
    }
  }
})
test('Inspect every adjacent square after 480 one-move nets and every branch of 403 forced mate-in-two lines', () => {
  let count = 0
  for (const c of packs.net) {
    const win = solution(c, [])
    assert.ok(assess(c, [], win).right)
    checkHint(c)
    for (const m of location(c)
      .moves({ verbose: true })
      .filter((r) => r.san.endsWith('#'))) {
      assert.ok(assess(c, [], m.lan).right)
      verifyMate(checkSolved(c, [m.lan]))
    }
  }
  for (const c of packs.combo) {
    checkHint(c)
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
      checkHint(c, follow)
      for (const m of location(c, follow)
        .moves({ verbose: true })
        .filter((r) => r.san.endsWith('#'))) {
        assert.ok(assess(c, follow, m.lan).right)
        verifyMate(checkSolved(c, [...follow, m.lan]))
      }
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

test('An attempt, reply and retry each show only the visible move and live threats', () => {
  const c = packs.trap[0]
  const wrong = 'g8f6'
  const { counter, note } = assess(c, [], wrong)
  const run = { ...fresh(c), picked: 'f7', wrong, counter, note }
  const feedback = arenaCue(c, run)
  assert.deepEqual(feedback.arrows, [])
  assert.equal(feedback.retrySquare, 'f6')
  assert.deepEqual(arenaCue(c, { ...run, show: true }, true).arrows, [wrong])
  const reply = arenaCue(c, { ...run, show: true })
  assert.deepEqual(reply.arrows, ['h5f7', 'f7e8', 'c4f7'])
  assert.match(reply.text, /bishop on c4 guards it/)
  assert.deepEqual(arenaCue(c, { ...fresh(c), picked: 'f7' }).arrows, [])
  assert.deepEqual(arenaCue(c, run, false, 'g7').arrows, [])
})

test('Double check names both live attackers. Neither can be a distractor', () => {
  const c: Card = { ...packs.trap[10], kind: 'forced', scene: undefined }
  const q = checklist(c)
  assert.deepEqual(q.arrows.sort(), ['b7g2', 'f4g2'])
  assert.deepEqual(
    q.options.filter((s) => ['b7', 'f4'].includes(s)),
    [q.answer],
  )
  const text = q.notes[q.options.indexOf(q.answer)]
  assert.match(text, /bishop on b7/)
  assert.match(text, /knight on f4/)
})

test('An alternate attack changes the prediction, reply and final mating diagram', () => {
  const c: Card = {
    kind: 'combo',
    id: 'alternate',
    fen: '7k/8/5KQ1/8/8/8/8/R7 w - - 0 1',
    line: ['g6h6', 'h8g8', 'h6g7'],
    setup: [],
  }
  const move = 'g6e8'
  assert.ok(assess(c, [], move).right)
  const q = checklist(c, [move])
  assert.equal(q.reply, 'h8h7')
  const follow = [move, q.reply!]
  const view = arenaCue(c, { ...fresh(c), moves: follow })
  assert.deepEqual(view.arrows, ['h8h7'])
  assert.ok(view.text.includes('h7'))
  assert.equal(solution(c, follow), 'a1h1')
  checkHint(c, follow)
  const moves = [...follow, 'a1h1']
  const b = checkSolved(c, moves)
  for (const d of exits(b)) {
    const selected = arenaCue(c, { ...fresh(c), moves, done: true, inspect: d.square })
    assert.deepEqual(selected.arrows, d.arrow ? [d.arrow] : [])
    assert.ok(selected.highlights.includes(d.square))
    if (d.square === 'h8') assert.match(selected.text, /queen on e8 guards h8/)
  }
})

test('A line through the mated king opens only after the king leaves its square', () => {
  const c: Card = {
    kind: 'net',
    id: 'xray',
    fen: '8/5K1k/8/8/8/8/8/6R1 w - - 0 1',
    line: ['g1h1'],
    setup: [],
  }
  const board = checkSolved(c, c.line)
  assert.ok(board.isCheckmate())
  const selected = arenaCue(c, { ...fresh(c), moves: c.line, done: true, inspect: 'h8' })
  assert.match(selected.text, /As the king leaves h7/)
  assert.deepEqual(selected.arrows, ['h1h8'])
  assert.ok(['h1', 'h7', 'h8'].every((s) => selected.highlights.includes(s)))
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
