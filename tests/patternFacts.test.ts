import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { lessons, puzzles, type Puzzle } from '../src/academy'
import { compare, type Finding } from '../src/analysis'
import { replay } from '../src/match'
import { fitsPattern, patternFor, patterns, type PatternKey } from '../src/patternFacts'

const after = (...moves: string[]) => replay(DEFAULT_POSITION, moves).board.fen()
function turn(fen: string, move: string, best: string, reply?: string): Finding {
  const board = new Chess(fen)
  const side = board.turn()
  const sign = side === 'w' ? 1 : -1
  const pv = reply ? [move, reply] : [move]
  const mates = (moves: string[]) => replay(fen, moves).board.isCheckmate()
  return compare({
    i: 0,
    fen,
    move,
    side,
    num: String(board.moveNumber()),
    label: '',
    significance: 0,
    actual: { best: move, pv, depth: 9, ...(mates(pv) ? { mate: -sign } : { cp: -200 * sign }) },
    candidate: { best, pv: [best], depth: 9, ...(mates([best]) ? { mate: sign } : { cp: 0 }) },
  })
}

test('The same trap teaches defence to the victim and checkmate to the attacker, with either colour', () => {
  const white = after('f2f3', 'e7e5')
  const black = after('e2e4', 'f7f6', 'd2d4')
  assert.equal(patternFor(turn(white, 'g2g4', 'g2g3', 'd8h4')), 'kingSafety')
  assert.equal(patternFor(turn(black, 'g7g5', 'g7g6', 'd1h5')), 'kingSafety')
  assert.equal(patternFor(turn(after('f2f3', 'e7e5', 'g2g4'), 'b8c6', 'd8h4')), 'missedMate')
  assert.equal(patternFor(turn(after('e2e4', 'f7f6', 'd2d4', 'g7g5'), 'b1c3', 'd1h5')), 'missedMate')
})

test('Only legal defenders count, including pinned pawns and the actual landing square after en passant', () => {
  const pin = 'k3r3/8/8/2p5/8/2B1P3/8/4K3 w - - 0 1'
  const free = pin.replace('k3r3', 'k4r2')
  assert.equal(patternFor(turn(pin, 'c3d4', 'c3g7', 'c5d4')), 'loosePieces')
  assert.equal(patternFor(turn(free, 'c3d4', 'c3g7', 'c5d4')), 'trades')
  const ep = '7k/8/8/8/3p4/8/4P3/6K1 w - - 0 1'
  assert.equal(patternFor(turn(ep, 'e2e4', 'g1f2', 'd4e3')), 'loosePieces')
  assert.equal(patternFor(turn(ep.replace('4P3', '4PP2'), 'e2e4', 'g1h1', 'd4e3')), 'trades')
})

test('Separate trade, missed capture, promotion, check and quiet move from the actual variations', () => {
  const italian = after('e2e4', 'e7e5', 'g1f3', 'b8c6')
  assert.equal(patternFor(turn(italian, 'f3e5', 'f1c4', 'c6e5')), 'trades')
  const ep = after('e2e4', 'h7h6', 'e4e5', 'd7d5')
  assert.equal(patternFor(turn(ep, 'e5e6', 'e5d6', 'g8f6')), 'missedCapture')
  assert.equal(patternFor(turn('7k/P7/8/8/8/8/8/6K1 w - - 0 1', 'a7a8b', 'a7a8q')), 'promotion')
  assert.equal(patternFor(turn(after('e2e4', 'f7f6'), 'b1c3', 'd1h5', 'b8c6')), 'checks')
  assert.equal(patternFor(turn(DEFAULT_POSITION, 'a2a3', 'd2d4', 'e7e5')), 'quietMoves')
})

test('Wrong turn, unverified scores, illegal lines and matching moves never create personal material', () => {
  const f = turn(after('f2f3', 'e7e5'), 'g2g4', 'g2g3', 'd8h4')
  assert.equal(patternFor({ ...f, side: 'b' }), undefined)
  assert.equal(patternFor({ ...f, significance: 0 }), undefined)
  assert.equal(patternFor({ ...f, candidate: undefined }), undefined)
  assert.equal(patternFor({ ...f, actual: { ...f.actual!, depth: 1 } }), undefined)
  assert.equal(patternFor({ ...f, actual: { ...f.actual!, mate: undefined } }), undefined)
  assert.equal(patternFor({ ...f, actual: { ...f.actual!, pv: ['g2g4', 'd8d4'] } }), undefined)
  assert.equal(patternFor({ ...f, candidate: f.actual }), undefined)
})

test('All teaching patterns have real lessons, real tags and matching puzzles for both sides', () => {
  const assigned = new Set<string>()
  for (const key of Object.keys(patterns) as PatternKey[]) {
    const group = patterns[key]
    assert(group.lessonIds.length >= 2, key)
    for (const id of group.lessonIds)
      assert(
        lessons.some((lesson) => lesson.id === id),
        id,
      )
    for (const tag of group.themes)
      assert(
        puzzles.some((puzzle) => puzzle.themes.includes(tag)),
        tag,
      )
    const matches = puzzles.filter((puzzle) => fitsPattern(key, puzzle))
    assert(matches.length >= 10, key)
    for (const puzzle of matches) {
      assert(!assigned.has(puzzle.id), puzzle.id + ' would count towards two skills')
      assigned.add(puzzle.id)
    }
    assert.equal(new Set(matches.map((puzzle) => puzzle.fen.split(' ')[1])).size, 2, key)
  }
})

test('Look past broad tags and check which side actually makes the move', () => {
  const puzzle: Puzzle = {
    id: 'fixture',
    fen: DEFAULT_POSITION,
    moves: ['e2e4', 'e7e5'],
    themes: ['defensiveMove', 'discoveredCheck', 'capturingDefender', 'hangingPiece', 'quietMove'],
  }
  assert(!fitsPattern('kingSafety', puzzle))
  assert(!fitsPattern('checks', puzzle))
  assert(!fitsPattern('missedCapture', puzzle))
  assert(!fitsPattern('loosePieces', puzzle))
  assert(fitsPattern('quietMoves', puzzle))
  const race = { id: 'pawn', fen: '7k/P7/8/8/8/8/7p/K7 w - - 0 1', themes: ['promotion'] }
  assert(!fitsPattern('promotion', { ...race, moves: ['a1b1', 'h2h1q', 'b1a2'] }))
  assert(fitsPattern('promotion', { ...race, moves: ['a7a8q'] }))
})
