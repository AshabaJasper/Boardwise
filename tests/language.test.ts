import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { decodeMove } from '../src/Language'
import { lessons } from '../src/academy'

test('The plain-English move decoder reconstructs every lesson symbol from the position before the move', () => {
  for (const lesson of lessons) {
    const b = new Chess(lesson.fen)
    for (const step of lesson.steps) {
      for (const uci of [step.move, ...(step.any || [])]) {
        const result = decodeMove(b.fen(), uci)
        assert.equal(result.parts.map((t) => t.text).join(''), result.san, lesson.title + ' ' + uci)
        assert(result.parts.every((t) => t.meaning.length > 10))
        assert(result.sentence.includes(uci.slice(0, 2)) && result.sentence.includes(uci.slice(2, 4)))
      }
      b.move(step.move)
    }
  }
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
