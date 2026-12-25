import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { boardLine } from '../src/boardLine'

test('seeking, taking back and branching reuse only the unchanged part of the board', () => {
  const original = boardLine(DEFAULT_POSITION, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])
  const back = boardLine(DEFAULT_POSITION, ['e2e4', 'e7e5'], original)
  const alternative = boardLine(DEFAULT_POSITION, ['e2e4', 'c7c5', 'g1f3'], original)
  assert.equal(back.history[1], original.history[1])
  assert.equal(alternative.history[0], original.history[0])
  assert.notEqual(alternative.history[2], original.history[2])
  assert.equal(original.history.length, 4)
  assert.equal(original.history[1].san, 'e5')
  assert.equal(boardLine(DEFAULT_POSITION, [], alternative).history.length, 0)
  assert.throws(() => boardLine(DEFAULT_POSITION, ['e2e4', 'e7e4'], original))
})

test('each incremental position matches a fresh replay across castling, en passant and promotion', () => {
  const examples: [string, string[]][] = [
    [
      DEFAULT_POSITION,
      ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6', 'e7d6', 'g1f3', 'g8f6', 'f1e2', 'b8c6', 'e1g1'],
    ],
    ['8/1P2k3/8/8/8/8/8/4K3 w - - 0 49', ['b7b8n', 'e7d6']],
    ['8/1P2k3/8/8/8/8/8/4K3 w - - 0 51', ['b7b8n']],
  ]
  let previous = boardLine(DEFAULT_POSITION, [])
  for (const [fen, line] of examples) {
    const actual = new Chess(fen)
    for (const [index, step] of line.entries()) {
      const expected = actual.move(step)
      previous = boardLine(fen, line.slice(0, index + 1), previous)
      const last = previous.history.at(-1)!
      assert.equal(last.san, expected.san)
      assert.equal(last.before, expected.before)
      assert.equal(last.after, expected.after)
    }
  }
})
