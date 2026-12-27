import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import type { Finding } from '../src/analysis'
import { reviewFrame } from '../src/reviewFrame'
import { describeMove, explainSolution, moveLabel, story } from '../src/reviewStory'
import { apply, replay } from '../src/match'

function finding(fen: string, move: string, best: string, reply?: string): Finding {
  const board = new Chess(fen)
  const side = board.turn()
  const num = board.moveNumber() + (side === 'w' ? '.' : '…')
  apply(new Chess(fen), best)
  apply(board, move)
  if (reply) apply(board, reply)
  return {
    i: 0,
    fen,
    move,
    side,
    num,
    label: '',
    significance: 1,
    actual: { best: move, pv: reply ? [move, reply] : [move], depth: 9 },
    candidate: { best, pv: [best], depth: 9 },
  }
}

const after = (...moves: string[]) => replay(DEFAULT_POSITION, moves).board.fen()
const white = after('f2f3', 'e7e5')
const black = after('e2e4', 'f7f6', 'd2d4')

test('Review identifies the actual checking line for either player without disclosing the retry', () => {
  for (const [fen, move, better, reply, king] of [
    [white, 'g2g4', 'g2g3', 'd8h4', 'e1'],
    [black, 'g7g5', 'g7g6', 'd1h5', 'e8'],
  ]) {
    const result = story(finding(fen, move, better, reply))
    const from = reply.slice(0, 2),
      to = reply.slice(2)
    assert.equal(result.title, 'A mating threat')
    assert.match(result.played, new RegExp(move.slice(2) + '.*' + to + '.*' + king))
    assert.match(result.reply, new RegExp('queen.*' + from + '.*' + to + '.*Checkmate'))
    assert.match(result.idea, new RegExp(better.slice(2) + '.*blocks.*' + to + '.*' + king))
    assert(![result.hint, result.played, result.takeaway].join(' ').includes(better.slice(2)))
    for (const sentence of Object.values(result)) assert(sentence.length <= 80, sentence)
  }
})

test('Review separates blocking a check, escaping later and missing mate in one', () => {
  const defence = story(finding(white, 'g2g4', 'd2d4', 'd8h4'))
  assert.match(defence.idea, /king.*e1 to d2/)
  assert.doesNotMatch(defence.idea, /blocks|no longer gives check/)
  const attack = story(finding(after('f2f3', 'e7e5', 'g2g4'), 'b8c6', 'd8h4', 'a2a3'))
  assert.equal(attack.title, 'Mate in one')
  assert.match(attack.idea, /queen.*d8.*h4.*Checkmate/)
  assert.doesNotMatch(attack.hint, /d8|h4/)
})

test('Review shows how the candidate creates the escape or protects a mating square', () => {
  const flight = story(finding(white, 'g2g4', 'e2e3', 'd8h4'))
  assert.match(flight.idea, /e3.*frees e2.*king.*e1 to e2/)
  const cover = story(finding(after('e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4'), 'g8f6', 'd8e7', 'h5f7'))
  assert.match(cover.idea, /e7.*queen.*take the queen on f7/)
  const opened = story(finding(after('e2e4'), 'f7f6', 'c7c5', 'd2d4'))
  assert.match(opened.played, /f7.*diagonal.*h5.*king on e8/)
})

test('A different solution explains its own defence against the original threat', () => {
  const review = finding(white, 'g2g4', 'e2e3', 'd8h4')
  assert.equal(explainSolution(review, 'e2e3'), story(review).idea)
  const block = explainSolution(review, 'g2g3')
  assert.match(block, /g3.*blocks the check.*h4.*e1/)
  assert.doesNotMatch(block, /e3|e2/)
  assert.match(explainSolution(review, 'd2d4'), /d4.*king.*e1 to d2/)
  assert.match(explainSolution(review, 'g1h3'), /h3.*knight.*block.*f2/)
  assert.match(explainSolution(finding(black, 'g7g5', 'e7e6', 'd1h5'), 'g7g6'), /g6.*blocks.*h5.*e8/)
  assert.equal(explainSolution(review, 'd8h4'), 'Move unavailable.')
})

test('Review checks recaptures on each position and accounts for discovered checks', () => {
  const save = story(finding('7k/6p1/5B2/8/8/8/5R2/7K w - - 0 1', 'f2g2', 'f2f3', 'g7f6'))
  assert.match(save.played, /bishop on f6.*can’t take back/)
  assert.match(save.idea, /rook on f3.*take back/)
  const discovery = story(finding('4r2k/4b3/8/8/8/8/7P/4K3 w - - 0 1', 'h2h3', 'e1f1', 'e7d6'))
  assert.match(discovery.reply, /bishop.*e7.*d6.*Check/)
  assert.doesNotMatch(discovery.played, /from d6/)
  assert.match(discovery.idea, /no longer gives check/)
})

test('Review uses the actual capture square, promotion piece and both castling routes', () => {
  const ep = story(finding('7k/8/8/8/3p4/8/4P3/7K w - - 0 1', 'e2e4', 'h1g1', 'd4e3'))
  assert.match(ep.reply, /d4.*e3.*pawn on e4 en passant/)
  assert.match(ep.idea, /no en passant capture on e3/)
  const promotion = '3r4/2P5/4k3/8/8/8/8/7K w - - 0 1'
  assert.match(describeMove(promotion, 'c7d8n'), /pawn.*c7.*rook on d8.*knight.*Check/)
  assert.equal(moveLabel(promotion, 'c7d8n'), 'Pawn c7 → d8 → knight')
  assert.equal(moveLabel(white, 'g2g4'), 'Pawn g2 → g4')
  const castles = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'
  assert.match(describeMove(castles, 'e8g8'), /king from e8 to g8.*rook from h8 to f8/)
  assert.match(describeMove(castles, 'e8c8'), /king from e8 to c8.*rook from a8 to d8/)
  assert.match(describeMove('7k/5Q2/5K2/8/8/8/8/8 w - - 0 1', 'f7g6'), /Stalemate/)
})

test('A missing, stale or illegal reply never narrates an unrelated move', () => {
  const original = finding(white, 'g2g4', 'g2g3')
  const noReply = story(original)
  assert.doesNotMatch(noReply.reply, /queen|h4|mate/)
  for (const pv of [
    ['g2g3', 'd8h4'],
    ['g2g4', 'h8a1'],
  ]) {
    assert.equal(story({ ...original, actual: { ...original.actual!, pv } }).reply, noReply.reply)
  }
  assert.equal(story({ ...original, actual: undefined, candidate: undefined }).title, 'Read the position')
  assert.equal(describeMove(DEFAULT_POSITION, 'd8h4'), 'Move unavailable.')
  assert.equal(moveLabel(DEFAULT_POSITION, 'e2e4q'), 'Move unavailable')
})

test('The review distinguishes a played reply from a threat and traces the checking piece', () => {
  const f = finding(white, 'g2g4', 'e2e3', 'd8h4')
  const line = ['g2g4', 'd8h4']
  assert.equal(reviewFrame(f, line, 'reply', 0).tile?.label, 'They played')
  const threat = reviewFrame(f, ['g2g4', 'd7d6'], 'reply', 0)
  assert.equal(threat.tile?.label, 'They could play')
  assert.deepEqual(threat.arrows, ['d8h4'])
  assert.deepEqual(threat.moves, ['g2g4'])
  const mate = reviewFrame(f, line, 'consequence', 0)
  assert.deepEqual(mate.arrows, ['h4e1'])
  assert.deepEqual(mate.moves, line)
  const discovery = finding('4r2k/4b3/8/8/8/8/7P/4K3 w - - 0 1', 'h2h3', 'e1f1', 'e7d6')
  const ray = reviewFrame(discovery, [], 'consequence', 0)
  assert.deepEqual(ray.arrows, ['e8e1'])
  assert.match(ray.message, /rook on e8/)
})

test('A replay never borrows a reply or an arrow from the suggested line', () => {
  const f = finding(white, 'g2g4', 'e2e3', 'd8h4')
  assert.deepEqual(reviewFrame(f, [], 'retry', 1).arrows, [])
  assert.deepEqual(reviewFrame(f, [], 'retry', 2).arrows, ['e2e3'])
  const attempt = reviewFrame(f, [], 'solved', 2, { uci: 'g2g3' })
  assert.deepEqual(attempt.arrows, ['g2g3'])
  assert.deepEqual(attempt.moves, ['g2g3'])
  assert.match(attempt.message, /g3.*h4/)
  const failed = reviewFrame(f, [], 'again', 0, { uci: 'g2g4', reply: 'd8h4' })
  assert.deepEqual(failed.arrows, ['d8h4'])
  assert.deepEqual(failed.moves, ['g2g4'])
  assert.equal(failed.tile?.fen, after('f2f3', 'e7e5', 'g2g4'))
  assert.deepEqual(reviewFrame(f, [], 'uncertain', 0, { uci: 'g2g3' }).arrows, [])
})
