import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { levels, budgets, advance, defaults, startGame, gamePgn, finish, replay, undo } from '../src/match'
import { matchStarts, opponentRecord, rivals, shuffleStart, startAt } from '../src/opponents'

test('Each computer offers distinct training and Stockfish limits rise to full skill', () => {
  assert.deepEqual(Object.keys(rivals), levels)
  assert.deepEqual(levels, ['Easy', 'Casual', 'Club', 'Hard', 'Expert', 'Grandmaster'])
  assert.equal(defaults.level, 'Easy')
  let last: readonly number[] = [0, 0, 0]
  for (const l of levels) {
    if (l === 'Easy') continue
    for (const [i, value] of budgets[l].entries()) assert(value > last[i])
    last = budgets[l]
  }
  assert.equal(budgets.Grandmaster[2], 20)
  assert.deepEqual(budgets.Strong, [19, 2200, 20])
  const previous = advance(startGame(DEFAULT_POSITION, { ...defaults, level: 'Strong' }), 'e2e4', 123)
  assert.equal(previous.level, 'Strong')
  assert.match(gamePgn(previous), /Computer \(Strong\)/)
})

test('Eighteen playable starts preserve the preview, side, PGN and undo boundary', () => {
  assert.equal(matchStarts.length, 18)
  for (const k of ['id', 'name', 'fen'] as const)
    assert.equal(new Set(matchStarts.map((s) => s[k])).size, matchStarts.length)
  for (const start of matchStarts) {
    const b = new Chess(start.fen)
    assert.equal(b.isGameOver(), false, start.name)
    assert.equal(startAt(start.id), start.fen)
    assert.equal(startAt('custom', start.fen), start.fen)
    if (start.line) {
      const replayed = new Chess()
      for (const m of start.line.split(' ')) replayed.move(m, { strict: true })
      assert.equal(replayed.fen(), b.fen())
    }
    for (const side of ['w', 'b'] as const) {
      const game = startGame(start.fen, { ...defaults, level: 'Hard', side })
      const first = b.moves({ verbose: true })[0].lan
      let played = advance(game, first, 445)
      if (b.turn() === side) {
        const second = replay(played.fen, played.moves).board.moves({ verbose: true })[0].lan
        played = advance(played, second, 335)
        assert.deepEqual(undo(played), game)
      }
      const decoded = new Chess()
      decoded.loadPgn(gamePgn(played))
      assert.equal(decoded.fen(), replay(start.fen, played.moves).board.fen())
    }
  }
  assert.equal(startAt('standard'), DEFAULT_POSITION)
})

test('A shuffled practice start avoids the preview and recent games', () => {
  const recent = matchStarts.slice(0, 10).map((s) => startGame(s.fen))
  const current = matchStarts[10]
  const choices = new Set<string>()
  for (let i = 0; i < 100; i++) {
    const next = shuffleStart(current.fen, recent, () => i / 100)
    assert.notEqual(next.fen, current.fen)
    assert(!recent.some((game) => game.fen === next.fen))
    choices.add(next.id)
  }
  assert.equal(choices.size, 7)
})

test('Computer results stay separate by difficulty, player colour and cousin games', () => {
  const white = startGame(DEFAULT_POSITION, { ...defaults, level: 'Grandmaster' })
  const win = finish(white, { result: '1-0', reason: 'Checkmate' })
  const draw = finish(white, { result: '1/2-1/2', reason: 'Stalemate' })
  const games = [
    white,
    win,
    draw,
    { ...win, side: 'b' as const },
    { ...win, mode: 'cousin' as const },
    { ...win, level: 'Hard' as const },
  ]
  assert.deepEqual(opponentRecord(games, 'Grandmaster'), { wins: 1, draws: 1, losses: 1 })
  assert.deepEqual(opponentRecord(games, 'Hard'), { wins: 1, draws: 0, losses: 0 })
  assert.deepEqual(opponentRecord(games, 'Easy'), { wins: 0, draws: 0, losses: 0 })
})
