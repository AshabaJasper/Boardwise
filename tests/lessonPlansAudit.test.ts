import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Move, type Square } from 'chess.js'
import { lessons, pieceNames } from '../src/academy'
import { teachPlan, type TeachPlan } from '../src/teachPlan'
import { lessonFeedback } from '../src/lessonFeedback'
import { recall } from '../src/recall'
import base from '../content/lessons.json'
import extra from '../content/extension.json'

const builtIn = new Set([...base, ...extra].flatMap((c) => c.lessons.map((l) => l.id)))
const course = lessons.filter((l) => builtIn.has(l.id))
const get = (id: string) => course.find((l) => l.id === id)!
const addresses = (text: string) => text.match(/[a-h][1-8]\b/g) || []
const king = (b: Chess) => b.findPiece({ type: 'k', color: b.turn() })[0]

// A correct answer can be a piece, a blocker or a square left behind.
// Record the intended geometry of the authored questions independently of
// the upcoming move. No arrow is appropriate for identification alone.
const authored: Record<string, [answer: string, focus?: string, arrow?: string]> = {
  'c01-l01/0': ['d5', 'd4', 'd4d5'],
  'c01-l02/0': ['c3', 'b3', 'b3c3'],
  'c01-l03/0': ['d2', 'c1', 'c1d2'],
  'c01-l04/0': ['c2', 'd1', 'd1c2'],
  'c01-l04/2': ['c6', 'a4', 'a4c6'],
  'c01-l05/0': ['h3', 'g1', 'g1h3'],
  'c01-l06/0': ['e3', 'e2', 'e2e3'],
  'c01-l06/2': ['e6', 'e4'],
  'c01-l07/0': ['d5', 'd4'],
  'c01-l08/0': ['d3', 'c4', 'c4d3'],
  'bw-board-test/0': ['f6', 'f7'],
  'c03-l01/0': ['f1', 'e1', 'e1f1'],
  'c03-l02/0': ['b1', 'b8', 'b8b1'],
  'bw-transit/0': ['f1', 'f8', 'f8f1'],
  'c03-l03/0': ['d6', 'e5', 'e5d6'],
  'bw-window/0': ['c6', 'd5', 'd5c6'],
  'bw-window/2': ['c6', 'c5'],
  'c03-l04/0': ['c7'],
  'c03-l05/0': ['d7', 'f7'],
  'c03-l05/2': ['h7'],
}

function checkQuestion(b: Chess, q: NonNullable<TeachPlan['choices']>, m: Move, auto: boolean, tag: string) {
  const answer = q.options.find((o) => o.correct)!.square
  for (const square of q.focus) {
    assert(b.get(square), tag)
    assert(!q.options.some((o) => o.square === square), tag + ' highlights a numbered answer')
  }
  if (q.arrow) {
    const from = q.arrow.slice(0, 2) as Square,
      to = q.arrow.slice(2) as Square
    const p = b.get(from)!
    assert(p, tag)
    const legal = b.moves({ square: from, verbose: true }).some((x) => x.to === to)
    const attack = b.attackers(to, p.color).includes(from)
    assert(attack || legal, tag + ' shows a fictitious line ' + q.arrow)
    if (p.color === b.turn() && p.type !== 'p') assert(legal, tag + ' points into check')
  }
  if (auto) {
    assert.deepEqual(q.focus, [m.from], tag)
    assert.equal(q.arrow, m.from + m.to, tag)
    assert.equal(answer, m.to, tag)
    assert(q.prompt.includes(pieceNames[m.piece] + ' on ' + m.from), tag)
    if (m.piece === 'p' && !m.captured && !b.isCheck()) {
      assert.match(q.hint, /straight ahead/, tag)
      assert.equal(q.hint.includes('two squares'), m.isBigPawn(), tag)
    }
    return
  }
  if (authored[tag]) {
    const [correct, subject, arrow] = authored[tag]
    assert.equal(answer, correct, tag)
    assert.deepEqual(q.focus, subject ? [subject] : [], tag)
    assert.equal(q.arrow, arrow, tag)
    return
  }
  const reach = q.prompt.match(/does the (\w+) on ([a-h][1-8]) attack/)
  if (reach) {
    const from = reach[2] as Square
    const p = b.get(from)!
    assert.equal(pieceNames[p.type], reach[1], tag)
    assert.deepEqual(q.focus, [from], tag)
    assert.equal(q.arrow, from + answer, tag)
    for (const o of q.options)
      assert.equal(b.attackers(o.square as Square, p.color).includes(from), o.correct, tag)
    return
  }
  const subject = q.prompt.match(/holds (White|Black)’s (\w+)( that gives check)?/)
  assert(subject, tag + ' needs a question audit')
  const color = subject[1] === 'White' ? 'w' : 'b'
  for (const o of q.options) {
    const square = o.square as Square,
      p = b.get(square)
    const match = p?.color === color && pieceNames[p.type] === subject[2]
    assert.equal(match && (!subject[3] || b.attackers(king(b), color).includes(square)), o.correct, tag)
  }
  if (q.arrow) {
    assert(subject[3], tag)
    assert.deepEqual(q.focus, [king(b)], tag)
    assert.equal(q.arrow, answer + king(b), tag)
  }
}

// A different mate also counts, even if the author did not list it in any.
function alternativesFor(b: Chess, step: { move: string; any?: string[] }) {
  const moves = b.moves({ verbose: true })
  const mates = moves.filter((m) => m.san.endsWith('#')).map((m) => m.lan)
  return new Set([
    ...(step.any ?? []),
    ...(mates.includes(step.move) ? mates.filter((u) => u !== step.move) : []),
  ])
}

function checkResult(b: Chess, p: TeachPlan, m: Move, tag: string) {
  const k = king(b)
  const arrows = [m.from + m.to, ...b.attackers(k, m.color).map((s) => s + k)]
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const row = m.from[1]
    arrows.push(m.isKingsideCastle() ? 'h' + row + 'f' + row : 'a' + row + 'd' + row)
  }
  assert.deepEqual(p.afterArrows, arrows, tag)
  const marked = new Set([...arrows.flatMap((a) => [a.slice(0, 2), a.slice(2)]), ...addresses(p.after)])
  assert.deepEqual(new Set(p.afterFocus), marked, tag)
  if (m.isEnPassant()) assert(p.afterFocus.includes(m.to[0] + m.from[1]), tag)
  const explained = p.after.match(/now (?:guards|attacks) the (\w+) on ([a-h][1-8])/)
  if (explained) {
    const square = explained[2] as Square,
      target = b.get(square)!
    assert.equal(pieceNames[target.type], explained[1], tag)
    assert.equal(target.color === m.color, p.after.includes('now guards'), tag)
    assert(b.attackers(square, m.color).includes(m.to), tag)
  }
  const covers = p.after.match(/now (?:covers|watches) (.+)/)
  if (covers)
    for (const square of addresses(covers[1]))
      assert(b.attackers(square as Square, m.color).includes(m.to), tag)
}

test('Every lesson question, move prompt and previous-move diagram uses its own legal position', () => {
  let plies = 0,
    alternatives = 0
  for (const l of course) {
    const b = new Chess(l.fen),
      history: string[] = []
    let p = teachPlan(l, history)
    for (const [i, s] of l.steps.entries()) {
      const tag = l.id + '/' + i,
        m = new Chess(b.fen()).move(s.move)
      checkQuestion(b, p.choices!, m, s.auto, tag)
      for (const sq of addresses(p.idea)) assert(p.focus.includes(sq), tag + ' misses ' + sq)
      for (const sq of addresses(p.task)) {
        if (m.isEnPassant() && sq === m.to[0] + m.from[1]) assert(!p.taskFocus.includes(sq), tag)
        else assert(p.taskFocus.includes(sq), tag + ' misses ' + sq)
      }
      if (!l.test) assert(p.taskFocus.includes(m.from), tag)
      for (const arrow of p.arrows) {
        const enemy = b.turn() === 'w' ? 'b' : 'w'
        assert.equal(arrow.slice(2), king(b), tag)
        assert(b.attackers(king(b), enemy).includes(arrow.slice(0, 2) as Square), tag)
      }
      for (const u of alternativesFor(b, s)) {
        const alt = new Chess(b.fen()),
          move = alt.move(u)
        checkResult(alt, teachPlan(l, [...history, u]), move, tag + ' ' + u)
        alternatives++
      }
      b.move(s.move)
      history.push(s.move)
      p = teachPlan(l, history)
      checkResult(b, p, m, tag)
      plies++
    }
  }
  assert.deepEqual([course.length, plies, alternatives], [103, 420, 6])
})

test('The Opera Game queen supports the bishop on c4, which is the piece attacking f7', () => {
  const l = get('bw-opera'),
    history = l.steps.slice(0, 12).map((s) => s.move)
  const p = teachPlan(l, history)
  const b = new Chess(l.fen)
  for (const move of [...history, l.steps[12].move]) b.move(move)
  assert(b.attackers('b7', 'w').includes('b3'))
  assert(b.attackers('c4', 'w').includes('b3'))
  assert.deepEqual(b.attackers('f7', 'w'), ['c4'])
  assert.match(p.task, /b7.*c4/)
  assert.doesNotMatch(l.steps[12].prompt, /f7/)
})

test('Recall questions and clues describe pieces still present on every accepted final board', () => {
  let boards = 0
  for (const l of course) {
    const last = l.steps.at(-1)!
    const quiz = l.quiz || recall[l.id]
    const copy = [quiz[0], quiz[1], lessonFeedback(l, false), lessonFeedback(l, true)]
    const before = new Chess(l.fen)
    for (const s of l.steps.slice(0, -1)) before.move(s.move)
    for (const u of [last.move, ...alternativesFor(before, last)]) {
      const b = new Chess(before.fen())
      b.move(u)
      // "The knight on f3" asks the learner to look for a knight there.
      // Captures and earlier positions need explicit historical wording.
      for (const sentence of copy)
        for (const [, name, square] of sentence.matchAll(
          /\b(pawn|rook|king|bishop|knight|queen) on ([a-h][1-8])\b/gi,
        )) {
          const piece = b.get(square as Square)
          assert.equal(piece && pieceNames[piece.type], name.toLowerCase(), l.id + ' ' + u + ' ' + sentence)
        }
      if (l.id === 'bw-two-checks') assert(!lessonFeedback(l, true).includes('f1'))
      boards++
    }
  }
  assert.equal(boards, 109)
})

test('In the pawn defence White can push to e7, but the pawn needs its king’s support', () => {
  const l = get('c10-l03'),
    b = new Chess(l.fen)
  for (const s of l.steps.slice(0, 7)) b.move(s.move)
  assert.match(l.steps[6].why, /take the pawn/)
  b.move('e7')
  assert(b.moves().includes('Kxe7'))
  b.undo()
  b.move(l.steps[7].move)
  assert.match(l.steps[8].hint, /row 8/)
  assert.equal(b.move(l.steps[8].move).to, 'd8')
})
