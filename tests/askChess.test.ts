import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { lessons } from '../src/academy'
import { askChess } from '../src/askChess'

const rook = '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1'
function afterRook() {
  const b = new Chess(rook)
  b.move('Rd7')
  return b
}

test('Questions about the first board teach symbols, addresses and identity without moving', () => {
  const b = new Chess(rook)
  for (const q of ['what is rd7?', 'What does Rd7 mean?', 'Explain Rd7']) {
    const tip = askChess(b, q)
    assert.match(tip.text, /R means rook/)
    assert.match(tip.text, /column d, row 7/)
    assert.equal(tip.move, undefined)
  }
  assert.match(askChess(b, 'What is R?').text, /R means rook/)
  assert.match(askChess(b, 'Where is d4?').text, /White’s rook/)
  assert.match(askChess(b, 'What is d7?').text, /empty/)
  assert.match(askChess(b, 'How does my rook move?').text, /straight/)
  assert.deepEqual(askChess(b, 'Where is my rook?').highlights, ['d4'])
  assert.match(askChess(b, 'How does a knight move?').text, /jump/)
  assert(!JSON.stringify(askChess(b, 'Can I have a hint?')).includes('d7'))
  assert.match(askChess(b, 'Why is that illegal?', 'd4e5').text, /different row and column/)
  assert.match(askChess(b, 'Why not?', 'd4d6').title, /legal/i)
  assert.equal(b.fen(), rook)
  assert.deepEqual(b.history(), [])
})

test('After Rd7 answer changed, simpler, turn, check, pressure and king safety questions on the same board', () => {
  const b = afterRook(),
    before = b.fen()
  assert.match(askChess(b, 'What changed?').text, /three squares/)
  assert.match(askChess(b, 'Explain more simply').text, /row 7/)
  assert.match(askChess(b, 'What is rd7?').text, /d4 to d7/)
  assert.match(askChess(b, 'What is d7?').text, /White’s rook/)
  assert.match(askChess(b, 'Where is d4?').text, /empty/)
  assert.match(askChess(b, 'Am I in check?').text, /not in check/)
  for (const q of ['whose turn?', 'who’s turn?', 'Who moves next?'])
    assert.match(askChess(b, q).title, /Black/)
  for (const q of [
    'Why is g7 unsafe?',
    'Why can’t the black king go to g7?',
    'Can the king step on g7?',
    'Why is that unsafe?',
    'What if Kg7?',
  ]) {
    const a = askChess(b, q, 'g8g7')
    assert.match(a.text, /rook on d7/)
    assert(a.arrows?.includes('d7g7'))
    assert.equal(a.move, undefined)
  }
  assert.match(askChess(b, 'Why is d7 unsafe?').text, /too far/)
  assert.match(askChess(b, 'What is hanging?').text, /out of reach/)
  assert.match(askChess(b, 'What is my opponent threatening?').text, /row 7/)
  assert.doesNotMatch(JSON.stringify(askChess(b, 'One hint, no spoilers')), /f8|h8/)
  assert.deepEqual(b.history(), ['Rd7'])
  assert.equal(b.fen(), before)
})

test('Typed SAN, UCI, piece names and natural square pairs produce verified previews, leaving history intact', () => {
  const b = afterRook(),
    first = new Chess(rook)
  for (const q of [
    'What if Kf8?',
    'what if kf8',
    'g8f8',
    'g8 f8',
    'king g8 to f8',
    'What if the black king goes to f8?',
    'Can Black play g8-f8?',
  ]) {
    const a = askChess(b, q)
    assert.equal(a.move, 'g8f8', q)
    assert.equal(a.action, undefined)
  }
  for (const q of ['rd7', 'rook d4 to d7', 'what if rook d4 to d7', 'What if Rd7?', 'd4 → d7', 'rook to d7'])
    assert.equal(askChess(first, q).move, 'd4d7', q)
  assert.equal(askChess(b, 'white king g8 to f8').move, undefined)
  assert.equal(askChess(b, 'rook g8 to f8').move, undefined)
  assert.equal(askChess(first, 'what if d4e5').move, undefined)
  assert.equal(askChess(first, 'what if Rd7#').move, undefined)
  assert.deepEqual(b.history(), ['Rd7'])
  assert.deepEqual(first.history(), [])
})

test('Special moves, ambiguous notation, pin, attacked transit and discovered king attack stay legal', () => {
  const position = (id: string) => new Chess(lessons.find((l) => l.id === id)!.fen)
  const two = position('bw-disambiguation')
  assert.equal(askChess(two, 'What if Nd2?').move, undefined)
  assert.equal(askChess(two, 'What if Nbd2?').move, 'b1d2')
  assert.equal(askChess(position('c03-l01'), 'What if O-O?').move, 'e1g1')
  assert.equal(askChess(position('bw-transit'), 'O-O').move, undefined)
  assert.equal(askChess(position('bw-transit'), 'O-O-O').move, 'e1c1')
  assert.equal(askChess(position('c03-l03'), 'exd6').move, 'e5d6')
  assert.equal(askChess(position('bw-promote-test'), 'b7b8').move, undefined)
  assert.equal(askChess(position('bw-promote-test'), 'b7b8n').move, 'b7b8n')
  assert.equal(askChess(position('c01-l03'), 'Bxh6').move, 'c1h6')
  const pinned = new Chess('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1')
  assert.deepEqual(askChess(pinned, 'What if e2d2?').arrows, ['e8e1'])
  const king = new Chess('7k/8/8/8/8/8/8/r2K4 w - - 0 1')
  assert.deepEqual(askChess(king, 'Can the king go to e1?').arrows, ['a1e1'])
})
test('En passant questions distinguish the landing square from the pawn removed for both colours', () => {
  for (const [fen, from, to, victim, opponent] of [
    [lessons.find((l) => l.id === 'c03-l03')!.fen, 'e5', 'd6', 'd5', 'black'],
    [lessons.find((l) => l.id === 'bw-window')!.fen, 'd5', 'c6', 'c5', 'black'],
    ['7k/8/8/8/3pP3/8/8/6K1 b - e3 0 2', 'd4', 'e3', 'e4', 'white'],
  ]) {
    const board = new Chess(fen)
    for (const q of [
      'Why ' + to + '?',
      'Why is ' + to + ' empty?',
      'Why can’t I take ' + victim + '?',
      'Can I take the pawn on ' + victim + '?',
      'Can I take on ' + to + '?',
      'Can I take the ' + opponent + ' pawn?',
      'Why not ' + from + victim + '?',
    ]) {
      const answer = askChess(board, q)
      assert.equal(answer.title, 'En passant', q)
      assert(answer.text.includes('crossed ' + to + ' and stopped on ' + victim), q)
      assert(answer.text.includes('from ' + from + ' to the empty square ' + to), q)
      assert.deepEqual(answer.arrows, [from + to])
      assert.deepEqual(answer.highlights, [to])
      assert.equal(answer.move, undefined)
    }
    assert.deepEqual(askChess(board, 'Why is that illegal?', from + victim).arrows, [from + to])
    assert.equal(board.fen(), fen)
    assert.equal(askChess(board, from + to).move, from + to)
    assert.match(askChess(board, 'Why can’t my king move to ' + to + '?').text, /king/)
    assert.match(askChess(board, 'Where is ' + to + '?').text, /empty/)
    assert.notEqual(askChess(board, 'Why is ' + to + ' unsafe?').title, 'En passant')
    assert.notEqual(askChess(board, 'Can ' + opponent + ' capture on ' + to + '?').title, 'En passant')
    board.move(from + to)
    const answer = askChess(board, 'Why did the pawn on ' + victim + ' disappear?')
    assert.equal(answer.title, 'En passant')
    assert(answer.text.includes('landed on ' + to))
    assert(answer.text.includes('removed the pawn from ' + victim))
    assert.equal(board.history().length, 1)
  }
})

test('A second possible capturer, expired rights and a pinned pawn get only legal arrows', () => {
  const two = new Chess('7k/8/8/2PpP3/8/8/8/6K1 w - d6 0 2')
  assert.deepEqual(askChess(two, 'Why d6?').arrows?.sort(), ['c5d6', 'e5d6'])
  assert.deepEqual(askChess(two, 'Why not e5d5?').arrows, ['e5d6'])
  two.move('Kh1')
  two.move('Kh7')
  assert.notEqual(askChess(two, 'Can I take the pawn on d5?').title, 'En passant')
  const pinned = new Chess('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 2')
  assert.notEqual(askChess(pinned, 'Can I take the pawn on d5?').title, 'En passant')
})

test('Definitions, endings, help and honest unknown routing', () => {
  const b = new Chess()
  for (const [q, pattern] of [
    ['What is en passant?', /pawn/],
    ['Explain castling', /rook/],
    ['What is a pin?', /king/],
    ['What is checkmate?', /wins/],
    ['What is a file?', /column/],
    ['What does SAN mean?', /capital letter/],
    ['What is FEN?', /position/],
    ['what is stalemate?', /draw/],
  ] as const)
    assert.match(askChess(b, q).text, pattern, q)
  for (const [q, a] of [
    ['what is the best move?', 'engine'],
    ['Can we practice?', 'challenge'],
    ['Explore this position', 'explore'],
    ['Can you predict the lottery?', 'unknown'],
    ['<script>alert(1)</script>', 'unknown'],
    ['', 'unknown'],
  ])
    assert.equal(askChess(b, q).action, a, q)
  const mate = new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')
  assert.match(askChess(mate, 'Who won?').title, /White wins/)
  assert.equal(askChess(mate, 'Best move?').action, undefined)
  const draw = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
  assert.match(askChess(draw, 'Is this game over?').title, /Stalemate/)
})

test('Every course move matches its preview and the owl’s notation shortcut before and after play', () => {
  for (const l of lessons) {
    const b = new Chess(l.fen)
    for (const s of l.steps) {
      const before = b.fen()
      const move = b.moves({ verbose: true }).find((m) => m.lan === s.move)!
      const tip = askChess(b, 'What if ' + move.san + '?')
      const context = l.title + ' ' + move.san
      const arrows = [move.from + move.to]
      const rank = move.from[1]
      if (move.isKingsideCastle()) arrows.push('h' + rank + 'f' + rank)
      if (move.isQueensideCastle()) arrows.push('a' + rank + 'd' + rank)
      const destinations = arrows.map((a) => a.slice(2))
      assert.equal(tip.move, s.move, context)
      assert.deepEqual(tip.arrows, arrows, context)
      assert.deepEqual(tip.highlights, destinations, context)
      const read = (position: Chess) => {
        const answer = askChess(position, 'What does ' + move.san + ' mean?')
        assert.equal(answer.title, 'Reading ' + move.san, context)
        assert.deepEqual(answer.arrows, arrows, context)
        const marked =
          move.isEnPassant() && position.history().length
            ? [...destinations, move.to[0] + move.from[1]]
            : destinations
        assert.deepEqual(answer.highlights, marked, context)
        for (const sq of destinations) assert(answer.text.includes(sq), context + ' ' + sq)
      }
      // For back-to-back Rxd7 captures, “What does Rxd7 mean?” refers to the
      // last move. The "What if" check above always tests the next move.
      read(new Chess(before))
      assert.equal(b.fen(), before)
      b.move(s.move)
      read(b)
      assert.equal(b.fen(), move.after)
    }
  }
})
