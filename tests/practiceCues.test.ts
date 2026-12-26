import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Move, type Square } from 'chess.js'
import { puzzles, importedIds, pieceNames } from '../src/academy'
import { hintCue, positionCue, retryCue, type PracticeCue } from '../src/practiceCues'
import { lessonFilm } from '../src/lessonFilm'
import { traceLine } from '../src/trails'
import { alternateMates } from './alternateMates'

function verifyWords(tag: string, text: string, marks: string[]) {
  for (const s of text.match(/[a-h][1-8]\b/g) || [])
    assert(marks.includes(s), tag + ' unmarked ' + s + ' in ' + text)
}
function verify(tag: string, b: Chess, d: PracticeCue, m?: Move) {
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const travel = m ? [m.from + m.to] : []
  if (m?.isKingsideCastle()) travel.push('h' + m.to[1] + 'f' + m.to[1])
  if (m?.isQueensideCastle()) travel.push('a' + m.to[1] + 'd' + m.to[1])
  for (const u of travel) assert(d.arrows.includes(u), tag + ' missing ' + u)
  const checks = b.attackers(king, b.turn() === 'w' ? 'b' : 'w')
  for (const checker of checks)
    assert(d.arrows.includes(checker + king), tag + ' missing attack by ' + checker)
  if (m?.isEnPassant()) assert(d.highlights.includes(m.to[0] + m.from[1]), tag + ' missing removed pawn')
  if (m?.promotion) assert(d.text.includes(pieceNames[m.promotion]), tag + ' wrong promotion ' + d.text)
  for (const u of d.arrows.filter((u) => !travel.includes(u))) {
    const from = u.slice(0, 2) as Square
    const to = u.slice(2) as Square
    const attacker = b.get(from)!
    assert(attacker && b.attackers(to, attacker.color).includes(from), tag + ' false attack ' + u)
  }
  const path = [...new Set(d.arrows.flatMap(traceLine))]
  assert.deepEqual(d.trail?.squares || [], path, tag)
  verifyWords(tag, d.text, [...path, ...d.highlights])
}

test('Every puzzle and Calculation decision, reply, hint and effect follows the visible position', () => {
  let count = 0,
    decisions = 0,
    hints = 0
  for (const x of puzzles) {
    if (importedIds.has(x.id)) continue
    const b = new Chess(x.fen)
    verify(x.id, b, positionCue(b))
    for (const [i, u] of x.moves.entries()) {
      const tag = x.id + ' ' + i + ' ' + u
      if (i % 2 === 0) {
        decisions++
        for (const level of [1, 2, 3, 4]) {
          const h = hintCue(b, u, level)
          verifyWords(tag, h.text, h.highlights.concat(h.trail?.squares || []))
          assert.equal(h.lessonMove, level >= 3 ? u : undefined, tag)
          if (level === 1) verify(tag, b, h)
          if (level === 2) assert.deepEqual(h.highlights, [u.slice(0, 2)], tag)
          if (level >= 2) assert.deepEqual(h.arrows, level === 2 ? [] : [u.slice(0, 4)], tag)
          if (level >= 3) assert.deepEqual(h.highlights, [u.slice(0, 2), u.slice(2, 4)], tag)
          hints++
        }
      }
      const m = b.move(u)
      verify(tag, b, positionCue(b), m)
      if (i === x.moves.length - 1) {
        verify(tag, b, positionCue(b, true), m)
        const effect = lessonFilm(m, b)[2]
        verifyWords(tag, effect.text, effect.focus.concat(effect.path))
      }
      count++
    }
  }
  assert.deepEqual({ count, decisions, hints }, { count: 25186, decisions: 15593, hints: 62372 })
})

test('All alternate mates describe the piece that actually moved, including promotions', () => {
  const byId = new Map(puzzles.map((p) => [p.id, p]))
  for (const { id, moves } of alternateMates()) {
    const b = new Chess(byId.get(id)!.fen)
    for (const u of moves) b.move(u)
    const m = b.history({ verbose: true }).at(-1)!
    const d = positionCue(b, true)
    assert(b.isCheckmate())
    assert.match(d.text, /Checkmate/)
    verify(id, b, d, m)
  }
})

test('A rejected attempt never draws an illegal route or a hypothetical reply', () => {
  const b = new Chess()
  const d = retryCue(b, 'f1b5', 'The pawn on e2 blocks your bishop.')
  assert.equal(d.retrySquare, 'b5')
  assert.deepEqual(d.highlights, ['f1', 'e2'])
  assert.deepEqual(d.arrows, [])
  assert.equal(d.trail, undefined)
})
