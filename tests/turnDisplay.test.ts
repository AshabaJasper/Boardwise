import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { describeTurn, type MatchDisplay } from '../src/turnDisplay'

test('the position determines the turn, including a Black start and each Watch frame', () => {
  const board = new Chess('8/4k3/8/8/8/8/3R4/6K1 b - - 0 20')
  const move = board.move('Kf7')
  const before = describeTurn(new Chess(move.before), { replay: 'before' })
  assert.deepEqual(before, { state: 'turn', side: 'b', label: 'Black to move', detail: 'Before' })
  const after = describeTurn(board, { replay: 'moving' })
  assert.deepEqual(after, { state: 'turn', side: 'w', label: 'White to move', detail: 'After' })
  assert.equal(describeTurn(board, { drawing: true }).detail, 'Drag an arrow')
})

test('live, paused and replayed matches distinguish whose move it is from whose clock is running', () => {
  const board = new Chess()
  const match: MatchDisplay = { game: { side: 'w', mode: 'friendly' }, running: true }
  assert.equal(describeTurn(board, { match }).detail, 'You')
  board.move('e4')
  assert.equal(describeTurn(board, { match }).detail, 'Computer')
  match.game.mode = 'cousin'
  assert.equal(describeTurn(board, { match }).detail, 'Cousin')
  match.running = false
  assert.equal(describeTurn(board, { match }).detail, 'Paused')
  match.game.result = '1-0'
  assert.deepEqual(describeTurn(board, { match }), { state: 'finished', label: 'White wins' })
  assert.deepEqual(describeTurn(new Chess(), { match, earlier: true }), {
    state: 'turn',
    side: 'w',
    label: 'White to move',
    detail: 'Replay',
  })
  assert.equal(describeTurn(new Chess(), { match, replay: 'before' }).detail, 'Before')
  match.game.result = '1/2-1/2'
  assert.deepEqual(describeTurn(board, { match }), { state: 'finished', label: 'Draw' })
})

test('check names the side in danger, mate and stalemate never request another move', () => {
  const board = new Chess()
  for (const move of ['e4', 'd5', 'Bb5+']) board.move(move)
  assert.deepEqual(describeTurn(board), {
    state: 'check',
    side: 'b',
    label: 'Black to move',
    detail: 'In check',
  })
  board.reset()
  for (const move of ['f3', 'e5', 'g4', 'Qh4#']) board.move(move)
  assert.deepEqual(describeTurn(board), { state: 'finished', label: 'Checkmate' })
  const stalemate = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
  assert.deepEqual(describeTurn(stalemate), { state: 'finished', label: 'Stalemate' })
})

test('frozen predictions and setup do not leak the actual side, check or outcome', () => {
  const board = new Chess()
  for (const move of ['f3', 'e5', 'g4', 'Qh4#']) board.move(move)
  assert.deepEqual(describeTurn(board, { frozen: true }), { state: 'frozen', label: 'Frozen board' })
  assert.deepEqual(describeTurn(board, { setup: true }), { state: 'setup', label: 'Set up' })
})
