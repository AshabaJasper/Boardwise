import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { decodeMove } from '../src/Language'
import { lessons } from '../src/academy'

test('The plain-English move decoder reconstructs every lesson symbol from the position before the move', () => {
  for (const lesson of lessons) {
    const b = new Chess(lesson.fen)
    for (const step of lesson.steps) {
      const options = new Set([step.move, ...(step.any || [])])
      if (new Chess(b.fen()).move(step.move).san.endsWith('#'))
        for (const m of b.moves({ verbose: true })) if (m.san.endsWith('#')) options.add(m.lan)
      for (const uci of options) {
        const after = new Chess(b.fen())
        const m = after.move(uci)
        const result = decodeMove(b.fen(), uci)
        assert.equal(result.parts.map((t) => t.text).join(''), result.san, lesson.title + ' ' + uci)
        assert(result.parts.every((t) => t.meaning.length > 10))
        assert(result.sentence.includes(uci.slice(0, 2)) && result.sentence.includes(uci.slice(2, 4)))
        for (const part of result.parts) {
          for (const square of part.meaning.match(/\b[a-h][1-8]\b/g) || [])
            assert([...part.focus, ...part.path].includes(square), m.san + ' ' + part.meaning)
          if (part.text === '#' || part.text === '+') {
            const king = after.findPiece({ type: 'k', color: after.turn() })[0]
            assert.deepEqual(part.focus, [king])
            assert.deepEqual(
              part.arrows,
              after.attackers(king, m.color).map((s) => s + king),
            )
          }
          if (part.text === 'x') {
            assert.deepEqual(part.arrows, [m.from + m.to])
            assert(part.focus.includes(m.isEnPassant() ? m.to[0] + m.from[1] : m.to))
          }
          if (part.text.startsWith('O-O')) {
            const rank = m.from[1]
            const rook = m.isKingsideCastle() ? 'h' + rank + 'f' + rank : 'a' + rank + 'd' + rank
            assert.deepEqual(part.arrows, [m.lan, rook])
            assert.deepEqual(part.focus, [m.to, rook.slice(2)])
          } else if (part.text === m.to[0] || part.text === m.to[1]) {
            assert.deepEqual(part.focus, [m.to])
            assert.equal(part.path.length, 8)
            assert(part.path.every((s) => s.includes(part.text)))
          }
        }
      }
      b.move(step.move)
    }
  }
})

test('A quiet pawn, two same-type pieces, a capture and a double check use different geometry', () => {
  const pawn = decodeMove(new Chess().fen(), 'e4')
  assert.deepEqual(pawn.parts[0].focus, ['e4'])
  const rook = decodeMove('7k/8/8/8/8/R7/8/R5K1 w - - 0 1', 'a1a2')
  assert.equal(rook.san, 'R1a2')
  assert.deepEqual(rook.parts[1].arrows, ['a1a2'])
  assert.deepEqual(rook.parts[1].path, ['a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1', 'h1'])
  const ep = decodeMove('7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2', 'e5d6')
  assert.deepEqual(ep.parts[0].focus, ['e5'])
  assert.deepEqual(ep.parts[1].focus, ['d6', 'd5'])
  assert.deepEqual(ep.parts[2].focus, ['d6'])
  const double = decodeMove('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1', 'e2b5')
  assert.deepEqual(double.parts.at(-1)!.arrows.sort(), ['b5e8', 'e1e8'])
})

test('Move language names rook, destination, knight disambiguation, promotion, castle, check and mate', () => {
  const first = (id: string) => {
    const l = lessons.find((l) => l.id === id)!
    return decodeMove(l.fen, l.steps[0].move)
  }
  const rook = first('c01-l01')
  assert.deepEqual(
    rook.parts.map((t) => t.text),
    ['R', 'd', '7'],
  )
  assert.equal(rook.sentence, 'White moved the rook from d4 to d7.')
  assert.equal(rook.turn, 'Black moves next.')
  assert.match(rook.parts[1].meaning, /column/)
  assert.match(rook.parts[2].meaning, /row/)
  assert.match(first('bw-disambiguation').parts[1].meaning, /column b/)
  assert.match(first('c03-l03').sentence, /pawn on d5/)
  assert.match(first('c03-l01').sentence, /h1 to f1/)
  assert.match(first('c03-l05').sentence, /became a knight/)
  assert.match(first('c03-l05').turn, /in check/)
  assert.match(first('c02-l04').turn, /Checkmate/)
  assert.match(first('c02-l05').turn, /Stalemate/)
})
