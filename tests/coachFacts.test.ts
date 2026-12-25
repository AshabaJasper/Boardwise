import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { coachFact, coachTrace, type Tip } from '../src/coachFacts'
import { lessons, puzzles } from '../src/academy'

const rook = '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1'
const topics = ['changed', 'threat', 'loose', 'simple', 'hint', 'illegal'] as const

function sensible(t: Tip) {
  assert(t.title && t.text)
  assert.doesNotMatch(t.text, /stockfish|engine score|best move/i)
  for (const a of t.arrows ?? []) assert.match(a, /^[a-h][1-8][a-h][1-8]$/)
  for (const s of t.highlights ?? []) assert.match(s, /^[a-h][1-8]$/)
}

test('Beginner rook lesson describes the exact move and cut without giving away the king’s safe choices', () => {
  const b = new Chess(rook)
  const clue = coachFact(b, 'hint')
  assert.match(clue.text, /white.*castle.*d4.*rook/i)
  assert.match(clue.text, /straight/)
  assert(!JSON.stringify(clue).includes('d7'))
  assert.match(coachFact(b, 'illegal', 'd4e5').text, /different row and column/)
  assert.match(coachFact(b, 'illegal', 'd4b4').title, /legal/)
  b.move('Rd7')
  const changed = coachFact(b, 'changed')
  assert.match(changed.text, /three squares up from d4 to d7/)
  assert.match(changed.text, /king on g8 is not in check/)
  assert.match(changed.text, /cannot step onto row 7/)
  assert.deepEqual(changed.arrows, ['d7a7', 'd7h7'])
  assert.deepEqual(
    coachTrace(changed).sort(),
    Array.from('abcdefgh', (file) => file + '7'),
  )
  for (const q of topics) assert.doesNotMatch(JSON.stringify(coachFact(b, q)), /f8|h8/)
  assert.doesNotMatch(coachFact(new Chess(b.fen()), 'changed').text, /d4/)
  assert.match(coachFact(b, 'illegal', 'g8f7').text, /rook on d7/)
})

test('Explains actual pieces blocking a route, exposed king, en passant, promotion and attacked castle crossing', () => {
  const start = new Chess()
  assert.match(coachFact(start, 'illegal', 'a1a4').text, /pawn on a2/)
  assert.deepEqual(coachFact(start, 'illegal', 'a1a4').arrows, ['a1a2'])
  assert.match(coachFact(start, 'illegal', 'e4').title, /legal/i)
  assert(!coachFact(start, 'illegal', '<script>').text.includes('<'))
  const pin = new Chess('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1')
  const why = coachFact(pin, 'illegal', 'e2d2')
  assert.match(why.text, /exposes your king/)
  assert.deepEqual(why.arrows, ['e8e1'])
  const ep = new Chess('k7/8/8/4KPpr/8/8/8/8 w - g6 0 1')
  assert.deepEqual(coachFact(ep, 'illegal', 'f5g6').arrows, ['h5e5'])
  const castle = new Chess('1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1')
  assert.deepEqual(coachFact(castle, 'illegal', 'e1g1').arrows, ['f8f1'])
  assert.deepEqual(coachFact(castle, 'illegal', 'e1g1').highlights, ['e1', 'f1'])
  assert.deepEqual(coachFact(start, 'illegal', 'e1g1').highlights, ['e1', 'f1'])
  castle.move('O-O-O')
  assert.match(coachFact(castle, 'changed').text, /king went to c1.*rook went to d1/)
  assert.deepEqual(coachFact(castle, 'changed').arrows?.slice(0, 2), ['e1c1', 'a1d1'])
  const passing = new Chess('7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2')
  assert.deepEqual(coachFact(passing, 'illegal', 'e5d5').arrows, ['e5d6'])
  assert.deepEqual(coachFact(passing, 'illegal', 'e5d5').highlights, ['d6'])
  const promote = new Chess('8/1P5k/8/8/8/8/1K6/2r5 w - - 0 1')
  assert.match(coachFact(promote, 'illegal', 'b7b8').text, /queen, rook, bishop or knight/)
  assert.match(coachFact(promote, 'illegal', 'b7b8n').title, /legal/)
  promote.move('b7b8n')
  assert.match(coachFact(promote, 'changed').text, /became a knight/)
})

test('Opening, hanging piece, geometric defence, double check and forced endings are distinct', () => {
  const b = new Chess()
  b.move('e4')
  assert.match(coachFact(b, 'changed').text, /e2 to e4.*d5 and f5/)
  const loose = new Chess('6k1/8/4r3/8/4N3/8/8/6K1 w - - 0 1')
  assert.deepEqual(coachFact(loose, 'loose').arrows, ['e6e4'])
  const guarded = new Chess('6k1/8/4r3/8/4N3/3P4/8/6K1 w - - 0 1')
  assert.match(coachFact(guarded, 'threat').text, /pawn on d3 guards/)
  assert.match(coachFact(guarded, 'loose').title, /No exposed/)
  const double = new Chess('4r1k1/8/8/8/1b6/8/8/4K3 w - - 0 1')
  assert.equal(coachFact(double, 'threat').arrows?.length, 2)
  assert.match(coachFact(double, 'hint').text, /king move/)
  assert.match(coachFact(new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'), 'hint').title, /Checkmate/)
  assert.match(coachFact(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 'simple').title, /Stalemate/)
  assert.match(coachFact(new Chess('7k/8/6K1/8/8/8/8/8 b - - 0 1'), 'changed').title, /Draw/)
  const loop = new Chess()
  for (let round = 1; round <= 4; round++) {
    for (const u of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) loop.move(u)
    assert.equal(coachFact(loop, 'changed').title === 'Draw', round === 4)
  }
})

test('Coaching never changes the board or move history across the course and sample puzzle positions', () => {
  for (const l of lessons) {
    const b = new Chess(l.fen)
    for (const s of [undefined, ...l.steps]) {
      const move = s && b.move(s.move)
      const fen = b.fen(),
        history = b.history()
      for (const topic of topics) {
        const answer = coachFact(b, topic)
        sensible(answer)
        const trace = coachTrace(answer)
        const context = l.title + ' ' + (move?.san || 'start') + ' ' + topic
        for (const square of answer.text.match(/\b[a-h][1-8]\b/g) || []) {
          assert(trace.includes(square) || answer.highlights?.includes(square), context + ' ' + square)
        }
        for (const arrow of answer.arrows || []) {
          const from = arrow.slice(0, 2) as Square
          const to = arrow.slice(2) as Square
          assert(trace.includes(from) && trace.includes(to), context + ' ' + arrow)
          // Coach arrows describe a real move just played or an actual attack/guard.
          const rook = move?.isKingsideCastle() ? 'hf' : move?.isQueensideCastle() ? 'ad' : ''
          const castle = rook && move && arrow === rook[0] + move.from[1] + rook[1] + move.from[1]
          if (castle || (move && arrow === move.from + move.to)) continue
          const piece = b.get(from)
          assert(piece && b.attackers(to, piece.color).includes(from), context + ' ' + arrow)
        }
      }
      assert.equal(b.fen(), fen)
      assert.deepEqual(b.history(), history)
    }
  }
  for (const p of puzzles.filter((_, i) => i % 30 === 0)) {
    const b = new Chess(p.fen)
    for (const topic of topics) sensible(coachFact(b, topic))
    assert.deepEqual(b.history(), [])
  }
})
