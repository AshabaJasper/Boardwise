import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { apply, defaults, startGame, replay, advance, finish, type Game } from '../src/match'
import {
  reactToMove,
  friendlyNotes,
  checkDrill,
  rematchDrill,
  reactionTrail,
  cousinTally,
} from '../src/gameReactions'

const position = (fen: string, u: string) => reactToMove(apply(new Chess(fen), u))
const dropped = '6k1/r7/8/8/8/8/R7/2N3K1 w - - 0 1'
const short = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
function match(moves: string[], side: 'w' | 'b' = 'w', fen = DEFAULT_POSITION) {
  return moves.reduce<Game>(
    (g, u) => advance(g, u, 30),
    startGame(fen, { ...defaults, mode: 'cousin', side }),
  )
}

test('Friendly feedback keeps the learner move after the bot reply and never runs in competition', () => {
  const g = match(['e2e4', 'e7e5'])
  const history = replay(g.fen, g.moves).board.history({ verbose: true })
  assert.deepEqual(friendlyNotes(g, history), [])
  assert.deepEqual(friendlyNotes({ ...g, mode: 'quiet' }, history), [])
  assert.equal(rematchDrill(g), undefined)
  const notes = friendlyNotes({ ...g, mode: 'friendly' }, history)
  assert.deepEqual(
    notes.map((n) => n.san),
    ['e4', 'e5'],
  )
  assert.equal(notes[0].kind, 'centre')
  assert.deepEqual(notes[0].arrows, ['e4d5'])
  assert.deepEqual(
    friendlyNotes({ ...g, mode: 'friendly', side: 'b' }, history).map((n) => n.san),
    ['e5'],
  )
  assert.deepEqual(friendlyNotes({ ...g, mode: 'friendly', result: '0-1' }, history), [])
})

test('Moving a defender, a pinned capturer and a pinned defender use legal captures and recaptures', () => {
  const lost = position(dropped, 'c1e2')
  assert.equal(lost.label, 'Defender moved')
  assert.deepEqual(lost.arrows, ['a7a2'])
  assert.match(lost.text, /a2/)
  const safe = position('4k3/4n3/8/8/2Q5/8/8/4R1K1 w - - 0 1', 'c4d5')
  assert.notEqual(safe.kind, 'exposed')
  assert.notEqual(safe.kind, 'danger')
  const pinned = position('3rr1k1/8/8/8/Q7/8/4N3/4K3 w - - 0 1', 'a4d4')
  assert.equal(pinned.kind, 'exposed')
  assert.deepEqual(pinned.arrows, ['d8d4'])
  const guarded = position('3r2k1/8/8/8/R7/8/4N3/4K3 w - - 0 1', 'a4d4')
  assert.notEqual(guarded.kind, 'exposed')
  const trade = position('3r2k1/8/8/8/Q7/8/4N3/4K3 w - - 0 1', 'a4d4')
  assert.equal(trade.label, 'Count the trade')
  assert.equal(position(DEFAULT_POSITION, 'f2f3').label, 'Open diagonal')
})

test('Reactions show attacks from the actual pieces, forks, double checks and special moves', () => {
  const fork = position('6k1/8/2r1q3/8/8/8/2N5/6K1 w - - 0 1', 'c2d4')
  assert.equal(fork.kind, 'fork')
  assert.deepEqual(fork.arrows, ['d4e6', 'd4c6'])
  const check = position('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1', 'e2b5')
  assert.equal(check.label, 'Double check')
  assert.deepEqual(check.arrows.sort(), ['b5e8', 'e1e8'])
  assert(reactionTrail(check, 'a').squares.includes('e6'))
  const castle = position('k7/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1')
  assert.deepEqual(castle.arrows, ['e1g1', 'h1f1'])
  assert.match(position('k7/6P1/8/8/8/8/P7/6K1 w - - 0 1', 'g7g8n').text, /knight/)
  const take = position('6k1/8/8/5pP1/8/8/8/6K1 w - f6 0 1', 'g5f6')
  assert.equal(take.label, 'En passant')
  assert.match(take.text, /f6.*f5/)
  assert.deepEqual(position('6k1/8/8/8/3p4/8/4P3/6K1 w - - 0 1', 'e2e4').arrows, ['d4e3'])
})

test('Replay a real checkmate from both sides, with a verified saving move and unchanged game', () => {
  const g = match(short)
  const history = replay(g.fen, g.moves).board.history({ verbose: true })
  assert.equal(reactToMove(history[2]).kind, 'danger')
  assert.equal(reactToMove(history[3]).kind, 'mate')
  const defence = rematchDrill(g)!
  assert.equal(defence.index, 2)
  assert.equal(defence.kind, 'stop')
  assert.equal(checkDrill(defence, 'g2g4').right, false)
  const stopped = checkDrill(defence, 'g2g3')
  assert.equal(stopped.right, true)
  assert.equal(stopped.reply, 'd8h4')
  assert.match(stopped.text, /pawn on g3 blocks the path from h4 to your king on e1/)
  assert.equal(
    replay(DEFAULT_POSITION, [...short.slice(0, 2), 'g2g3', stopped.reply!]).board.isCheckmate(),
    false,
  )
  assert.throws(() => checkDrill(defence, 'f2f3'))
  const attack = rematchDrill(match(short, 'b'))!
  assert.equal(attack.kind, 'mate')
  assert.equal(checkDrill(attack, 'd8h4').right, true)
  assert.equal(checkDrill(attack, 'd8e7').right, false)
  assert.deepEqual(g.moves, short)
})

test('The rematch drill can save a captured rook and filters unfinished games out of the cousin score', () => {
  const ended = finish(match(['c1e2', 'a7a2'], 'w', dropped), { result: '0-1', reason: 'White resigned' })
  const save = rematchDrill(ended)!
  assert.equal(save.kind, 'save')
  assert.equal(save.index, 0)
  assert.equal(checkDrill(save, 'c1e2').right, false)
  assert.equal(checkDrill(save, 'a2b2').right, true)
  assert.equal(checkDrill(save, 'g1f1').right, true)
  const draw = finish(match([]), { result: '1/2-1/2', reason: 'Draw by agreement' })
  const score = cousinTally([ended, match(short, 'b'), draw, match(['d2d4']), { ...ended, mode: 'friendly' }])
  assert.deepEqual([score.wins, score.losses, score.draws, score.record.length], [1, 1, 1, 3])
  assert.equal(rematchDrill(draw), undefined)
})
