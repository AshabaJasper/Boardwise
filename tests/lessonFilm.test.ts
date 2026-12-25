import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess, type Square } from 'chess.js'
import { lessons } from '../src/academy'
import { lessonFilm } from '../src/lessonFilm'
import study from '../content/kh7.json'

function play(b: Chess, move: string) {
  const m = b.move(move)
  const history = b.history()
  const snapshot = JSON.stringify(m)
  const frames = lessonFilm(m, b)
  assert.equal(JSON.stringify(m), snapshot)
  assert.deepEqual(b.history(), history)
  assert.equal(b.fen(), m.after)
  assert.equal(frames.length, 3)
  const [before, travel, after] = frames
  for (const frame of frames) {
    assert(frame.title.trim() && frame.text.trim(), m.lan)
    assert.doesNotMatch(frame.text, /undefined|null|NaN/)
    assert(frame.focus.length)
    for (const square of [...frame.focus, ...frame.path]) assert.match(square, /^[a-h][1-8]$/)
    for (const arrow of frame.arrows) assert.match(arrow, /^[a-h][1-8][a-h][1-8]$/)
    const shown = [...frame.focus, ...frame.path]
    for (const sq of frame.text.match(/\b[a-h][1-8]\b/g) || [])
      assert(shown.includes(sq), m.lan + ' missing ' + sq + ' in ' + frame.text)
  }
  assert.deepEqual(before.arrows, [])
  if (m.isEnPassant()) {
    const victim = m.to[0] + m.from[1]
    assert.deepEqual(before.focus, [m.from, victim])
    assert.deepEqual(before.path, [m.to[0] + (m.color === 'w' ? '7' : '2'), m.to, victim])
    assert.deepEqual(travel.focus, [m.to, victim])
  } else if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const row = m.from[1]
    const [rook, through] = m.isKingsideCastle() ? ['h' + row, 'f' + row] : ['a' + row, 'd' + row]
    assert.deepEqual(before.focus, [m.from, rook])
    assert.deepEqual(before.path, [m.from, through, m.to])
    assert.deepEqual(travel.focus, [m.to, through, rook])
    assert.deepEqual(travel.arrows, [m.lan, rook + through])
  } else {
    const ep =
      m.before.split(' ')[3] !== '-' &&
      new Chess(m.before).moves({ verbose: true }).find((x) => x.isEnPassant())
    assert.deepEqual(before.path, ep ? [ep.from, ep.to] : [m.from])
    assert.deepEqual(before.focus, ep ? [ep.from, ep.to] : [m.from, m.to])
  }
  assert.equal(travel.path[0], m.from)
  assert.equal(travel.path.at(-1), m.to)
  assert.equal(travel.arrows[0], m.from + m.to)
  assert(travel.focus.includes(m.to))
  for (const arrow of after.arrows) {
    const from = arrow.slice(0, 2) as Square,
      to = arrow.slice(2) as Square
    const enemyDanger = m.isQueensideCastle() && !b.isCheck()
    assert(
      b.attackers(to, enemyDanger ? b.turn() : m.color).includes(from),
      m.lan + ' does not support ' + arrow,
    )
    assert(after.focus.includes(to))
    assert(after.text.includes(to))
  }
  if (b.inCheck()) {
    const king = b.findPiece({ type: 'k', color: b.turn() })[0]
    assert.equal(after.focus[0], king)
    assert.deepEqual(
      after.arrows.filter((a) => a.endsWith(king)).sort(),
      b
        .attackers(king, m.color)
        .map((s) => s + king)
        .sort(),
    )
    for (const side of after.arrows.filter((a) => !a.endsWith(king))) {
      assert.equal(m.promotion, 'n')
      assert.equal(side.slice(0, 2), m.to)
      assert.equal(b.get(side.slice(2) as Square)?.type, 'q')
      assert.match(after.text, /queen/)
    }
  }
  if (b.isDraw()) assert.match(after.text, /draw/i)
  return frames
}

test('Every course move, accepted alternative and study branch has three position-accurate stages', () => {
  let count = 0
  for (const lesson of lessons) {
    const b = new Chess(lesson.fen)
    for (const step of lesson.steps) {
      const alternatives = new Set(step.any)
      if (new Chess(b.fen()).move(step.move).san.endsWith('#'))
        for (const m of b.moves({ verbose: true })) if (m.san.endsWith('#')) alternatives.add(m.lan)
      for (const alt of alternatives) if (alt !== step.move) play(new Chess(b.fen()), alt)
      play(b, step.move)
      count++
    }
  }
  assert(count >= 420)
  for (const branch of study.branches) {
    const b = new Chess(study.fen)
    branch.moves.forEach((move) => play(b, move))
    assert(b.isCheckmate())
  }
})

function example(id: string) {
  const lesson = lessons.find((x) => x.id === id)!
  const b = new Chess(lesson.fen)
  const step = lesson.steps[0]
  return { b, frames: play(b, step.move) }
}

test('Rd7 shows the rook, three steps up the file and control of the entire seventh row', () => {
  const {
    b,
    frames: [before, travel, after],
  } = example('c01-l01')
  assert.match(before.text, /rook.*d4/i)
  assert.deepEqual(before.focus, ['d4', 'd7'])
  assert.deepEqual(travel.path, ['d4', 'd5', 'd6', 'd7'])
  assert.deepEqual(travel.arrows, ['d4d7'])
  assert.match(travel.text, /d4.*d5.*d6.*d7/)
  assert.deepEqual(after.focus, ['g8', 'g7'])
  assert.deepEqual(after.arrows, ['d7g7'])
  assert.deepEqual(
    after.path.slice().sort(),
    'abcdefgh'.split('').map((c) => c + '7'),
  )
  assert(!b.inCheck())
  assert(b.moves({ verbose: true }).every((m) => m.to[1] !== '7'))
})

test('Rook capture removes the knight and points up the file to the next target', () => {
  const {
    frames: [before, travel, after],
  } = example('c01-l02')
  assert.match(before.text, /knight.*f3/i)
  assert.match(travel.title, /capture/i)
  assert.match(travel.text, /knight.*f3.*rook.*f3/i)
  assert.deepEqual(travel.path, ['b3', 'c3', 'd3', 'e3', 'f3'])
  assert.deepEqual(after.focus, ['f3', 'f7'])
  assert.deepEqual(after.path, ['f3', 'f4', 'f5', 'f6', 'f7'])
  assert.deepEqual(after.arrows, ['f3f7'])
  assert.match(after.text, /pawn.*f7/i)
})

test('The bishop capture shows one diagonal and stays on one colour', () => {
  const {
    b,
    frames: [, travel, after],
  } = example('c01-l03')
  assert.deepEqual(travel.path, ['c1', 'd2', 'e3', 'f4', 'g5', 'h6'])
  assert.match(after.text, /colou?r/i)
  assert.deepEqual(after.path, travel.path)
  for (const sq of [...travel.path, ...after.path])
    assert.equal(b.squareColor(sq as Square), b.squareColor('c1'))
})

test('Both sides of castling move both pieces, for White and Black', () => {
  for (const [color, rank] of [
    ['w', '1'],
    ['b', '8'],
  ]) {
    for (const [castle, king, rookFrom, rookTo] of [
      ['O-O', 'g', 'h', 'f'],
      ['O-O-O', 'c', 'a', 'd'],
    ]) {
      const b = new Chess('r3k2r/8/8/8/8/8/8/R3K2R ' + color + ' KQkq - 0 1')
      const [, travel] = play(b, castle)
      assert.deepEqual(travel.arrows, ['e' + rank + king + rank, rookFrom + rank + rookTo + rank])
      assert.match(travel.text, /king.*rook/i)
    }
  }
})

test('En passant marks the victim on d5 and the landing on d6', () => {
  const [before, travel] = play(new Chess('7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2'), 'e5d6')
  assert.deepEqual(before.focus, ['e5', 'd5'])
  assert.deepEqual(travel.focus, ['d6', 'd5'])
  assert.match(travel.text, /d5.*d6/)
})

test('Declining en passant starts with the capture option, then shows the move actually played', () => {
  const {
    frames: [before, travel, after],
  } = example('bw-window')
  assert.deepEqual(before.focus, ['d5', 'c6'])
  assert.deepEqual(travel.arrows, ['f2f3'])
  assert.deepEqual(after.focus, ['f3', 'c6'])
  assert.deepEqual(after.arrows, [])
})

test('The fork shows both targets and castling explains the attacked squares', () => {
  assert.deepEqual(example('c03-l05').frames[2].arrows, ['f8h7', 'f8d7'])
  assert.deepEqual(example('c03-l02').frames[2].arrows, ['b8b1'])
  assert.deepEqual(example('bw-transit').frames[2].arrows, ['f8f1'])
})

test('Only the final queen check enables the repetition claim', () => {
  const lesson = lessons.find((l) => l.id === 'c04-l05')!
  const board = new Chess(lesson.fen)
  const effects = lesson.steps.map((step) => play(board, step.move)[2])
  for (const effect of effects.slice(0, -1)) assert.doesNotMatch(effect.text, /draw/i)
  assert.match(effects.at(-1)!.text, /third.*draw/)
  assert.match(example('bw-draw-clock').frames[2].text, /Fifty.*draw/)
})

test('Promotion describes the chosen piece, including underpromotion', () => {
  for (const [code, name] of [
    ['q', 'queen'],
    ['r', 'rook'],
    ['b', 'bishop'],
    ['n', 'knight'],
  ]) {
    const [, travel] = play(new Chess('8/1P5k/8/8/8/8/1K6/8 w - - 0 1'), 'b7b8' + code)
    assert.match(travel.text, new RegExp('pawn.*' + name + '.*b8', 'i'))
    assert.deepEqual(travel.arrows, ['b7b8'])
  }
})

test('Discovered and double checks point from the actual attackers', () => {
  const fen = '4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1'
  const single = play(new Chess(fen), 'e2d3')[2]
  assert.equal(single.title, 'Check')
  assert.deepEqual(single.arrows, ['e1e8'])
  assert.deepEqual(single.path, ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'])
  const double = play(new Chess(fen), 'e2b5')[2]
  assert.match(double.title, /double check/i)
  assert.deepEqual(double.arrows.slice().sort(), ['b5e8', 'e1e8'])
})

test('Mate and stalemate have distinct explanations and highlights', () => {
  const b = new Chess()
  for (const move of ['f3', 'e5', 'g4']) b.move(move)
  const mate = play(b, 'Qh4#')[2]
  assert.equal(mate.title, 'Checkmate')
  assert.deepEqual(mate.arrows, ['h4e1'])
  const stale = example('c02-l05').frames[2]
  assert.equal(stale.title, 'Stalemate')
  assert.match(stale.text, /draw/i)
  assert.deepEqual(stale.focus, ['a8'])
  assert.deepEqual(stale.arrows, [])
})

test('Knight trails have no intermediate squares and viewing preserves repetition and undo', () => {
  const b = new Chess()
  const start = b.fen()
  const cycle = ['Nf3', 'Nf6', 'Ng1', 'Ng8']
  for (const move of [...cycle, ...cycle]) assert.equal(play(b, move)[1].path.length, 2)
  assert(b.isThreefoldRepetition())
  for (const san of [...cycle, ...cycle].reverse()) assert.equal(b.undo()?.san, san)
  assert.equal(b.fen(), start)
})
