import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, SQUARES } from 'chess.js'
import { validate, combine } from '../tools/content.mjs'
import {
  replay,
  accepted,
  obstacle,
  record,
  aid,
  independentCount,
  puzzles,
  lessons,
  chapters,
  candidates,
  dueNow,
  canEarn,
  type Attempt,
} from '../src/academy'
import { explain, scan, illegal } from '../tutor.js'
import study from '../content/kh7.json'
import { recall } from '../src/recall'
import extra from '../content/extension.json'
import base from '../content/lessons.json'

const core = { version: 1, chapters: [], puzzles: [] }
const get = (id: string) => lessons.find((l) => l.id === id)!
test('All learner decisions, replies, promotions and alternate moves are legal, with chapter challenges and exact mate counts', () => {
  const counts = validate(core)
  assert.deepEqual(counts, {
    chapters: 12,
    lessons: 103,
    decisions: 260,
    automatic: 160,
    alternatives: 5,
    mates: 26,
    puzzles: 6000,
    plies: 25186,
    puzzleMates: 1537,
    ten: 27,
  })
  for (const chapter of chapters.slice(0, 12)) assert(chapter.lessons.some((l) => l.test))
  for (const p of puzzles) {
    const t = p.themes.find((x) => x.startsWith('mateIn'))
    if (t) assert.equal(+t.slice(6), (p.moves.length + 1) / 2)
  }
  const expected = [
    'c02-l04',
    'c02-l06',
    'c05-l02',
    'c05-l04',
    'c05-l06',
    'c07-l01',
    'c07-l02',
    'c07-l03',
    'c07-l04',
    'c07-l05',
    'c09-l04',
    'c10-l04',
    'c11-l01',
    'c11-l02',
    'c11-l03',
    'c11-l04',
    'bw-fool-white',
    'bw-scholar-black',
    'bw-legal-black',
    'bw-magnet',
    'bw-mate-test',
    'bw-queen-box',
    'bw-opera',
    'bw-calc-test',
    'bw-rally',
    'bw-club-test',
  ]
  for (const l of [...base, ...extra].flatMap((c) => c.lessons)) {
    assert.equal((get(l.id).quiz || recall[l.id])?.length, 3, l.title + ' recall')
    const b = replay(
      l.fen,
      l.steps.map((s) => s.move),
    )
    assert.equal(b.isCheckmate(), expected.includes(l.id), l.title)
  }
})
test('JSON content import validates before installation and rejects malformed or repeated exercises', () => {
  const sample = {
    id: 'test-staircase',
    fen: '7k/8/5KQ1/8/8/8/8/R7 w - - 0 1',
    themes: ['mate', 'mateIn1'],
    rating: 900,
    moves: ['g6g7'],
  }
  const pack = combine(core, { version: 1, chapters: [], puzzles: [sample] })
  assert.equal(validate(pack).puzzles, 6001)
  assert.throws(() => validate({ ...pack, puzzles: [{ ...sample, moves: ['g6a2'] }] }))
  assert.throws(
    () =>
      validate({ ...pack, chapters: [{ name: 'Repeated', lessons: [{ ...get('c01-l01'), id: 'clone' }] }] }),
    /Duplicate position/,
  )
  assert.throws(
    () =>
      validate({
        ...pack,
        chapters: [
          {
            name: 'Bad',
            lessons: [
              {
                ...get('c01-l01'),
                id: 'broken',
                steps: [{ ...get('c01-l01').steps[0], move: 'd4d6', any: ['d4e5'] }],
              },
            ],
          },
        ],
      }),
    /Invalid move/,
  )
  assert.throws(() => combine(core, { version: 1 }))
})
test('First rook, diagonal feedback, hint ladder, fresh transfer and final promotion choices', () => {
  const first = get('c01-l01')
  const start = first.fen
  assert.equal(replay(start, ['d4d7']).history()[0], 'Rd7')
  assert.match(illegal(start, 'd4', 'e5'), /straight/)
  assert.match(explain(start, 'd4d7'), /rook/i)
  assert.equal(scan(start).length, 3)
  assert.deepEqual(aid(start, 'd4d7', 1, 'file').highlights, [])
  assert.deepEqual(aid(start, 'd4d7', 2, 'file').highlights, ['d4'])
  assert.deepEqual(aid(start, 'd4d7', 3, 'file').arrows, ['d4d7'])
  assert.match(aid(start, 'd4d7', 4, 'file').words, /Rd7/)
  assert.notEqual(first.fen, get('c01-l02').fen)
  assert.equal(replay(get('c01-l02').fen, ['b3f3']).history()[0], 'Rxf3')
  const l = get('bw-promote-test')
  for (const piece of 'qrbn') assert(accepted(l.fen, 'b7b8' + piece, l.steps[0].move, l.steps[0].any))
  assert(accepted('7k/8/5KQ1/8/8/8/8/R7 w - - 0 1', 'a1a8', 'g6g7'))
  assert.deepEqual(obstacle('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2d2'), ['e8e1'])
})
test('A reveal or error survives reopening and cannot earn a new independent result before recall', () => {
  const attempts: Attempt[] = []
  const initial = new Date(2026, 0, 3, 11, 0).getTime()
  const mark = (outcome: Attempt['outcome'], at: number) => {
    const a = record(attempts, 'lesson', 'c01-l01', ['First steps'], outcome, at)
    attempts.push(a)
    return a
  }
  let result = mark('revealed', initial)
  assert.equal(result.due - initial, 20 * 60 * 1000)
  assert(!canEarn(JSON.parse(JSON.stringify(attempts)), result.id, initial + 1000))
  assert(canEarn(attempts, 'c01-l02', initial))
  assert.deepEqual(dueNow(attempts, initial), [])
  for (const days of [1, 3, 7, 14, 30, 30]) {
    assert(canEarn(attempts, result.id, result.due))
    assert.equal(dueNow(attempts, result.due).length, 1)
    result = mark('independent', result.due)
    assert(result.review)
    const expected = new Date(result.at)
    expected.setDate(expected.getDate() + days)
    assert.equal(result.due, expected.getTime())
  }
  result = mark('incorrect', result.due)
  assert.equal(result.level, 0)
  assert(!canEarn(attempts, result.id, result.at + 60000))
})
test('Mixed filters, underpromotion, mistake recall and repeat exclusion', () => {
  const options = candidates({ theme: 'underPromotion', side: 'b', min: 954, max: 954 }, [], [])
  assert.equal(options.length, 1)
  assert.equal(options[0].moves[0], 'g2g1n')
  const x = options[0],
    a = record([], 'puzzle', x.id, x.themes, 'incorrect')
  assert.equal(candidates({ queue: 'My mistakes' }, [a], [])[0].id, x.id)
  assert.equal(candidates({ queue: 'My mistakes' }, [a], [], x.id).length, 0)
  assert(!candidates({}, [a], [], x.id).some((p) => p.id === x.id))
  const solved = record([a], 'puzzle', x.id, x.themes, 'independent', a.due)
  assert.equal(candidates({ queue: 'My mistakes' }, [a, solved], []).length, 0)
})
test('All 27 ten-decision lines, undo, first divergent half-move and assisted streak limits', () => {
  const deep = puzzles.filter((x) => x.moves.length === 19)
  assert.equal(deep.length, 27)
  for (const x of deep) {
    const unchanged = new Chess(x.fen).fen()
    const prediction: string[] = []
    const alternative = new Chess(x.fen).moves({ verbose: true }).find((m) => m.lan !== x.moves[0])!.lan
    prediction.push(alternative)
    assert.deepEqual(independentCount(x.moves, prediction), { correct: 0, first: 0 })
    prediction.pop()
    for (const m of x.moves) prediction.push(m)
    assert.notEqual(replay(x.fen, prediction).fen(), unchanged)
    assert.deepEqual(independentCount(x.moves, prediction), { correct: 10, first: -1 })
    assert.equal(independentCount(x.moves, prediction, 3).correct, 3)
    assert.equal(independentCount(x.moves, [x.moves[0], 'a1a1']).correct, 1)
  }
})
test('King’s escape after Qe8+, unique block and countercheck, legal mate lengths, no king exits', () => {
  assert.deepEqual(new Chess(study.fen).moves(), ['Rd8'])
  for (const [j, x] of study.branches.entries()) {
    assert.equal(Math.ceil(x.moves.length / 2), [8, 7, 3][j])
    const b = replay(study.fen, x.moves)
    assert.deepEqual(b.history(), x.san)
    assert(b.isCheckmate())
    const king = b.findPiece({ type: 'k', color: 'w' })[0]
    for (const s of SQUARES) {
      if (s === king || Math.abs(s.charCodeAt(0) - king.charCodeAt(0)) > 1 || Math.abs(+s[1] - +king[1]) > 1)
        continue
      const clone = new Chess(b.fen())
      if (clone.get(s)?.color === 'w') continue
      clone.remove(king)
      clone.remove(s)
      assert(clone.attackers(s, 'b').length, x.label + ' ' + s)
    }
  }
  const counter = replay(study.fen, study.branches[2].moves.slice(0, 3))
  assert.deepEqual(counter.moves(), ['Qh4'])
  assert.deepEqual(counter.attackers('h8', 'b'), ['h1'])
  assert.throws(() => counter.move('Qxb8'))
})
test('Further examples distinguish a blocked castle, expired capture and tactical punishment', () => {
  const transit = get('bw-transit')
  assert.throws(() => new Chess(transit.fen).move('O-O'))
  assert.doesNotThrow(() => new Chess(transit.fen).move('O-O-O'))
  const ep = get('bw-window')
  assert.doesNotThrow(() => new Chess(ep.fen).move('d5c6'))
  assert.throws(() => replay(ep.fen, ['f2f3', 'h8h7', 'd5c6']))
  assert(replay(get('bw-plan-test').fen, ['a3a7', 'e8e1']).isCheckmate())
  assert(replay(get('bw-overload-test').fen, ['d1d7', 'd8d7', 'a1a8', 'd7e8', 'a8e8']).isCheckmate())
})
