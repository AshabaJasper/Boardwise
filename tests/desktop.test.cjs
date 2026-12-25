'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { spawnSync } = require('node:child_process')
const { DatabaseSync } = require('node:sqlite')
const { Chess, DEFAULT_POSITION } = require('chess.js')
const { Engine } = require('../desktop/engine.cjs')
const { Storage, readFile, atomicWrite, backup, restore } = require('../desktop/storage.cjs')
const { Coach, validateSnapshot, validateReply } = require('../desktop/coach.cjs')
const { position, replay } = require('../desktop/position.cjs')
const snapshot = require('../samples/latest.json')
const answer = require('../samples/reply.json')
const script = path.resolve(__dirname, '../engine/stockfish-19-lite-single.js')
const request = { id: 'first', fen: DEFAULT_POSITION, moves: [], depth: 8, ms: 700, skill: 20 }

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'Boardwise unit ñ-'))
  t.after(() => {
    if (path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith('Boardwise unit ñ-'))
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  return dir
}

test('SQLite restart, interrupted write, recovery slot, reset and upgrade guard', (t) => {
  const dir = scratch(t)
  const file = path.join(dir, 'boardwise.sqlite')
  let store = new Storage(dir)
  assert.equal(store.load(), null)
  const initial = { version: 1, attempts: [], games: [], notes: ['Légal'] }
  const finished = { ...initial, attempts: [{ id: 'rook' }] }
  store.save(initial)
  store.save(finished)
  store.setFolder(path.resolve(dir, 'Coach'))
  store.close()
  const interrupted = new DatabaseSync(file)
  interrupted.exec("BEGIN IMMEDIATE;UPDATE profiles SET content='oops'")
  interrupted.close()
  store = new Storage(dir)
  assert.equal(store.getFolder(), path.resolve(dir, 'Coach'))
  assert.deepEqual(store.load(), finished)
  store.db.exec("UPDATE profiles SET content='corrupt' WHERE slot=0")
  store.close()
  store = new Storage(dir)
  assert.ok(store.recovered)
  assert.deepEqual(store.load(), initial)
  store.save(finished)
  assert.deepEqual(store.load(), finished)
  store.save(initial, true)
  assert.equal(store.db.prepare('SELECT count(*) n FROM profiles').get().n, 1)
  store.db.exec('PRAGMA user_version=2')
  store.close()
  assert.throws(() => new Storage(dir), /newer/)
})
test('Atomic file replacement, portable backup, preview and malformed data rejection', (t) => {
  const dir = scratch(t)
  const file = path.join(dir, 'backup.json')
  const a = { version: 1, games: [], notes: ['<img src=x onerror=alert(1)>'] }
  backup(file, { version: 1 })
  backup(file, a)
  assert.deepEqual(restore(file), a)
  assert.deepEqual(fs.readdirSync(dir), ['backup.json'])
  const bytes = readFile(file, 2048)
  atomicWrite(file, bytes.replace('img', 'script'))
  assert.throws(() => restore(file), /Damaged/)
  assert.throws(() => readFile(file, 10))
  assert.throws(() => backup(file, JSON.parse('{"__proto__":{"x":true}}')))
  atomicWrite(file, '{')
  assert.throws(() => restore(file))
})
test('Coach example, file and paste round trips, priority of latest, deletion', (t) => {
  const dir = scratch(t)
  const coach = new Coach(path.join(dir, 'Coach'))
  assert.deepEqual(
    validateReply(JSON.stringify(answer), validateSnapshot(snapshot), Date.parse(snapshot.createdAt)),
    answer,
  )
  assert.equal(coach.latest(), null)
  const fresh = { ...snapshot, snapshotId: randomUUID(), createdAt: new Date().toISOString() }
  const result = { ...answer, snapshotId: fresh.snapshotId }
  coach.save(fresh)
  assert.deepEqual(coach.latest(), fresh)
  assert.throws(() => coach.reply(), /No reply/)
  fs.writeFileSync(coach.answer, JSON.stringify(result))
  assert.deepEqual(coach.reply(), result)
  assert.deepEqual(coach.reply(JSON.stringify(result)), result)
  assert.throws(() => validateReply(JSON.stringify(result), fresh, Date.now() + 8 * 86400000), /Stale/)
  coach.save({ ...fresh, snapshotId: randomUUID() })
  assert.throws(() => coach.reply(), /Stale/)
  coach.remove()
  assert.equal(coach.latest(), null)
  assert.ok(fs.existsSync(coach.answer))
  assert.throws(() => coach.reply(), /Save a position/)
})
test('Coach rejects illegal histories, engine lines, mismatches, oversized or active replies', (t) => {
  const coach = new Coach(scratch(t))
  const fresh = { ...snapshot, createdAt: new Date().toISOString() }
  coach.save(fresh)
  const base = new Chess(snapshot.fen)
  base.move('Rd7')
  const next = {
    ...fresh,
    moves: ['d4d7'],
    fen: base.fen(),
    context: {
      oneHint: false,
      previousMove: 'd4d7',
      engine: { best: 'g8f8', pv: ['g8f8'], depth: 1, cp: 100 },
    },
  }
  validateSnapshot(next)
  assert.throws(() => validateSnapshot({ ...next, fen: snapshot.fen }))
  assert.throws(() =>
    validateSnapshot({
      ...next,
      context: { ...next.context, engine: { best: 'g8g6', pv: ['g8g6'], depth: 1 } },
    }),
  )
  assert.throws(() => coach.save({ ...fresh, question: 'Read C:\\Users\\Name\\logs' }))
  assert.throws(() => coach.save({ ...fresh, context: { oneHint: true, white: 'Person' } }))
  assert.throws(() => coach.save({ ...fresh, moves: ['e2e4'] }))
  for (const patch of [
    { fen: next.fen },
    { snapshotId: randomUUID() },
    { schemaVersion: 2 },
    { variations: [] },
    { variations: [{ label: 'Rook', moves: ['d4d7', 'g8g5'] }] },
    { explanation: '<script>alert(1)</script>' },
    { exercise: 'javascript:location.reload()' },
    { explanation: 'eval("bad")' },
    { explanation: 'cmd.exe /c echo oops' },
    { command: 'open a URL' },
    { exercise: 'x'.repeat(70000) },
  ])
    assert.throws(() => coach.reply(JSON.stringify({ ...answer, ...patch })))
  assert.throws(() => coach.reply('not json'))
  assert.throws(() => coach.reply('{"__proto__":{}}'))
})
test('Local Codex verifier writes a legal reply only after matching the request', (t) => {
  const coach = new Coach(scratch(t))
  coach.save({ ...snapshot, createdAt: new Date().toISOString() })
  const tool = path.join(__dirname, '../tools/verify-coach.cjs')
  const run = (mode, data) =>
    spawnSync(process.execPath, [tool, coach.file, mode], {
      input: JSON.stringify(data),
      encoding: 'utf8',
      windowsHide: true,
    })
  assert.equal(run('--write', { ...answer, snapshotId: randomUUID() }).status, 1)
  assert.equal(fs.existsSync(coach.answer), false)
  const result = run('--write', answer)
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(coach.reply(), answer)
  assert.deepEqual(JSON.parse(run('--check').stdout).lines, [['Rd7'], ['Ra4']])
})
test('Reject invalid FEN, impossible castling or exposure and UCI command text', async () => {
  assert.throws(() => position('8/8/8/8/8/8/8/Kk6 w - - 0 1'))
  assert.throws(() => position('8/8/8/8/8/8/7k/K7 w K - 0 1'))
  assert.throws(() => position(DEFAULT_POSITION.replace(' - ', ' e6 ')))
  assert.throws(() => replay(DEFAULT_POSITION, ['e2e4q']))
  const engine = new Engine(script)
  await assert.rejects(engine.search({ ...request, fen: DEFAULT_POSITION + '\nquit' }))
  await assert.rejects(engine.search({ ...request, searchmoves: 'e2e4\nquit' }))
  await assert.rejects(engine.search({ ...request, depth: '10\nquit' }))
  await assert.rejects(engine.search({ ...request, moves: ['e2e5'] }))
  assert.equal(engine.child, null)
})
test('Stockfish in a Unicode path, cancel stale job, retry failed child, constrain root, sign mate both ways', async (t) => {
  const dir = scratch(t)
  const file = path.join(dir, path.basename(script))
  for (const name of [path.basename(script), path.basename(script, '.js') + '.wasm', 'package.json'])
    fs.copyFileSync(path.join(path.dirname(script), name), path.join(dir, name))
  const engine = new Engine(file)
  try {
    const cancelled = assert.rejects(engine.search({ ...request, depth: 40, ms: 12000 }), /cancelled/)
    engine.cancel('first')
    await cancelled
    const next = engine.search({ ...request, id: 'second', moves: ['e2e4'], searchmoves: 'c7c5' })
    engine.cancel('first')
    engine.child.kill()
    const line = await next
    assert.equal(line.best, 'c7c5')
    assert.equal(line.pv[0], line.best)
    assert.ok(Number.isInteger(line.cp))
    assert.ok(line.depth > 0)
    replay(DEFAULT_POSITION, ['e2e4', ...line.pv])
    const white = await engine.search({ ...request, id: 'white', fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1' })
    assert.equal(white.mate, 1)
    const black = await engine.search({ ...request, id: 'black', moves: ['f2f3', 'e7e5', 'g2g4'] })
    assert.equal(black.mate, -1)
    assert.equal(black.best, 'd8h4')
    const weak = await engine.search({ ...request, id: 'weak', skill: 1, depth: 6 })
    replay(DEFAULT_POSITION, [weak.best])
    const kh7 = await engine.search({ ...request, id: 'kh7', fen: require('../content/kh7.json').fen })
    assert.equal(kh7.best, 'd6d8')
  } finally {
    engine.close()
  }
  assert.equal(engine.child, null)
})
test('Stockfish unavailable reports a recoverable error', async (t) => {
  const engine = new Engine(path.join(scratch(t), 'missing.js'))
  await assert.rejects(engine.search(request), /Stockfish/)
  assert.equal(engine.child, null)
})
