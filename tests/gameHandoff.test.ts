import assert from 'node:assert/strict'
import test from 'node:test'
import { compare } from '../src/analysis'
import { initial } from '../src/desk'
import { advance, replay, startGame } from '../src/match'
import { focusList, recordRetry, rememberGame } from '../src/personalPlan'
import { applyProgress, captureProgress, mergeProgress, parseProgress } from '../src/syncProgress'

const wire = (p: unknown) => parseProgress(JSON.parse(JSON.stringify(p)))
const blank = () => ({ ...initial(), started: 1 })

function laptop() {
  const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
  const game = { ...moves.reduce((g, m) => advance(g, m, 100.125), startGame()), id: 'laptop', at: 100 }
  const f = compare({
    i: 2,
    fen: replay(game.fen, moves, 2).board.fen(),
    num: '2.',
    side: 'w',
    move: 'g2g4',
    label: '',
    significance: 0,
    candidate: { best: 'g2g3', depth: 9, pv: ['g2g3'], cp: 0 },
    actual: { best: 'g2g4', depth: 9, pv: ['g2g4', 'd8h4'], mate: -1 },
  })
  const p = { ...blank(), games: [game] }
  return { ...p, ...rememberGame(p, game, [{ ...f, label: 'private analysis' }]) }
}

test('Game, exact review moment and Today retry survive pairing without notes or private labels', () => {
  const source = laptop()
  const payload = wire(captureProgress({ ...source, review: { note: 'private note' } }))
  assert.doesNotMatch(JSON.stringify(payload), /private/)
  const phone = { ...blank(), game: startGame(), review: { note: 'phone study' } }
  const joined = mergeProgress(captureProgress(phone), payload)
  const copy = applyProgress(phone, joined)
  assert.equal(copy.game, phone.game)
  assert.equal(copy.review, phone.review)
  assert.deepEqual(copy.games, source.games)
  const retry = focusList(copy)[0].retries[0]
  assert.equal(retry.game.id, 'laptop')
  assert.equal(retry.finding.fen, source.owlCache![0].moments![0].fen)
  assert.equal(retry.finding.label, 'The reply sets up mate')
  assert.deepEqual(retry.finding.actual?.pv, ['g2g4', 'd8h4'])
  assert.equal(retry.finding.candidate?.best, 'g2g3')
  assert.equal(copy.owlCache[0].moments.length, 1)
  assert.deepEqual(captureProgress(copy, joined), joined)
  assert.equal(applyProgress(copy, wire(joined)), copy)
})

test('A guided solve on one device can be upgraded on the other without doubling credit', () => {
  const source = laptop()
  const guided = { ...source, ...recordRetry(source, focusList(source)[0].retries[0], false, 200) }
  const first = wire(captureProgress(guided))
  const phone = applyProgress(blank(), first)
  const solo = { ...phone, ...recordRetry(phone, focusList(phone)[0].retries[0], true, 300) }
  const next = wire(captureProgress(solo, first))
  const joined = mergeProgress(next, first)
  assert.deepEqual(joined, mergeProgress(first, next))
  const restored = applyProgress(guided, joined)
  assert.equal(focusList(restored)[0].solo, 1)
  assert.equal(restored.owlMemory.reps.length, 1)
  assert.deepEqual(recordRetry(restored, focusList(restored)[0].retries[0], true, 400), {})
  assert.deepEqual(captureProgress(restored, joined), joined)
})

test('Unusable or mismatched analysis falls back to a new scan, retaining a legal game', () => {
  const good = captureProgress(laptop())
  for (const change of [
    { i: 1 },
    { i: 99 },
    { actual: { depth: 9, pv: ['g2g3'], cp: -50 } },
    { candidate: { depth: 9, pv: ['g2g3', 'a1a8'], cp: 0 } },
    { candidate: { depth: 7, pv: ['g2g3'], cp: 0 } },
  ]) {
    const data = structuredClone(good)
    Object.assign(data.gameTurns![0].turns[0], change)
    const read = wire(data)
    assert.equal(read.gameTurns, undefined)
    assert.deepEqual(read.finishedGames, good.finishedGames)
    assert.equal(applyProgress(blank(), read).owlCache, undefined)
  }
})

test('Older progress saves merge without wiping games or replacing a live session with the same id', () => {
  const data = wire(captureProgress(laptop()))
  const old = wire(captureProgress(blank()))
  assert(!('finishedGames' in old))
  assert.deepEqual(mergeProgress(old, data), data)
  const game = { ...startGame(), id: 'laptop' }
  const kept = applyProgress({ ...blank(), game }, data)
  assert.equal(kept.game, game)
  assert.equal(kept.games.length, 0)
  assert.equal(kept.owlCache, undefined)
})
