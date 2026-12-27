// Real desktop flows with isolated game data and file fixtures. No developer server.
import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { Chess, DEFAULT_POSITION, SQUARES } from 'chess.js'

const executable = process.argv.slice(2).find((arg) => !arg.startsWith('--'))
const executablePath = executable ? path.resolve(executable) : undefined
const run = 'flows_' + Date.now()
const out = path.resolve(import.meta.dirname, '../test-results', run)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', run))
const failures = []
let app, page, data
const control = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => control(name).first().click()
const square = (name) => page.locator('[data-square="' + name + '"]')
const select = (name, value) => page.getByRole('combobox', { name, exact: true }).selectOption(value)
const see = (text, timeout = 7000) => page.getByText(text, { exact: false }).first().waitFor({ timeout })
const saved = () => page.evaluate(() => window.bw.load())
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(out, name + '.png'), scale: 'css', animations: 'disabled' })
}
async function waitFor(check, message, timeout = 10000) {
  const until = Date.now() + timeout
  do {
    if (await check()) return
    await page.waitForTimeout(100)
  } while (Date.now() < until)
  throw Error(message)
}
async function start(suffix) {
  const id = run + '_' + suffix
  app = await electron.launch({
    executablePath,
    args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
    timeout: 24000,
  })
  app.on('window', (w) => {
    if (page && page !== w && !page.isClosed()) failures.push('Unexpected window')
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('request', (r) => {
    if (!/^(file|data):/.test(r.url())) failures.push(r.url())
  })
  page.on('dialog', async (dialog) => {
    failures.push('Unexpected dialog')
    await dialog.dismiss()
  })
  await page.locator('.intro-shell,.quick-start,[data-square]').first().waitFor()
  if (await page.locator('.intro-shell').count()) await click('Skip intro')
  await page.locator('.quick-start,[data-square]').first().waitFor()
  if (await page.locator('.quick-start').count()) await click('Start lesson')
  await square('h8').waitFor()
  data = (await page.evaluate(() => window.bw.info())).data
  assert.equal(data, path.join(os.tmpdir(), 'Boardwise Test ñ', id))
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
  assert.equal(await page.evaluate(() => typeof window.process), 'undefined')
  assert.equal(await page.title(), 'Boardwise')
}
async function stop() {
  if (app) await app.close()
  app = null
}
async function move(uci) {
  await square(uci.slice(0, 2)).click()
  await square(uci.slice(2, 4)).click()
  if (uci.length === 5) {
    const picker = page.getByRole('dialog', { name: 'Promotion' })
    await picker.waitFor()
    assert.equal(await picker.locator('button img').count(), 4)
    await picker
      .getByRole('button', { name: { n: 'knight', q: 'queen', r: 'rook', b: 'bishop' }[uci[4]] })
      .click()
  }
}
async function drag(uci, button = 'left') {
  const box = async (at) => {
    const { x, y, width, height } = await square(at).boundingBox()
    return [x + width / 2, y + height / 2]
  }
  const [x, y] = await box(uci.slice(0, 2)),
    [tx, ty] = await box(uci.slice(2, 4))
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  await page.mouse.move(tx, ty, { steps: 8 })
  await page.mouse.up({ button })
}
function replay(fen, moves) {
  const b = new Chess(fen)
  for (const uci of moves) assert.equal(b.move(uci).lan, uci)
  return b
}
async function boardMatches(game) {
  const cells = await page
    .locator('[data-square]')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((n) => [
          n.dataset.square,
          n.querySelector('img')?.getAttribute('src')?.split('/').at(-1) ?? null,
        ]),
      ),
    )
  for (const s of SQUARES) {
    const piece = game.get(s)
    assert.equal(cells[s], piece ? piece.color + piece.type + '.svg' : null, s + ' differs from replay')
  }
}
async function firstSquare(s) {
  assert.equal(await page.locator('[data-square]').first().getAttribute('data-square'), s)
}
async function locks() {
  for (const label of ['Review', 'Learn', 'Coach', 'Think Ahead', 'Puzzles', 'Progress', 'Settings'])
    assert.equal(await control(label).isDisabled(), true, label + ' should be locked')
  for (const label of [
    'Take back',
    'Restart on Easy',
    'Rematch on Easy',
    'Ask about this position',
    'Show opponent attacks',
    'Check threats',
    'Export PGN',
    'Review game',
    'Show on board',
    'Try that turn',
    'Play challenges',
  ])
    assert.equal(await control(label).count(), 0, label + ' should be hidden')
  assert.equal(
    await page
      .locator('.game-reaction,.rematch-lesson,.rematch-drill,.cousin-record,.play-challenges')
      .count(),
    0,
  )
  assert.equal(
    await page.locator('.moveline button,.sq.target,.sq.capture,.ask,.review-variation').count(),
    0,
  )
}
async function resign() {
  await click('Resign')
  await click('Confirm resignation')
  await control('Review game').waitFor()
}
async function play() {
  await start('play')
  await click('Play')
  assert.equal(await page.locator('.opponent-grid button').count(), 6)
  await click('Grandmaster')
  await see('Stockfish 19 at maximum skill')
  await shot('computer-opponents')
  await click('Easy')
  await click('Start game')
  const centre = page.locator('.board .sq.hint')
  await centre.first().waitFor()
  assert.deepEqual(await centre.evaluateAll((squares) => squares.map((s) => s.dataset.square).sort()), [
    'd4',
    'd5',
    'e4',
    'e5',
  ])
  await drag('e2e4')
  await waitFor(async () => (await saved()).game.moves.length === 2, 'Novice reply missing')
  let g = (await saved()).game
  assert.equal(g.moves[0], 'e2e4')
  await boardMatches(replay(g.fen, g.moves))
  await control('Why?').waitFor()
  const notes = page.locator('.game-reaction .reaction-line')
  assert.equal(await notes.count(), 2)
  assert.equal(await notes.first().getAttribute('data-kind'), 'centre')
  assert.match(await notes.first().innerText(), /e4/)
  assert.match(await notes.last().innerText(), /Opponent/)
  const explanation = page.locator('.game-reaction .reaction-explanation')
  assert.equal(await explanation.count(), 0)
  assert.equal(await notes.locator('.move-diagram img').count(), 2)
  assert.equal(
    await notes
      .locator('.move-diagram b')
      .allTextContents()
      .then((squares) => squares.join('')),
    g.moves.join(''),
  )
  await click('Why?')
  assert.equal(await explanation.locator('p').count(), 2)
  assert.match(await explanation.innerText(), /e4/)
  await click('Why?')
  assert.equal(await explanation.count(), 0)
  await click('Show on board')
  await page.locator('svg.arrows g').first().waitFor()
  assert.deepEqual((await saved()).game.moves, g.moves)
  await shot('owl-friendly')
  await click('Hide arrows')
  assert.equal(await page.locator('svg.arrows g').count(), 0)
  await click('Check threats')
  await page.locator('.match-panel .practice-guide .guide-message strong').waitFor()
  assert.equal(await control('Hide hint').getAttribute('aria-pressed'), 'true')
  await see('Hide hint')
  await click('Take back')
  await centre.first().waitFor()
  assert.deepEqual((await saved()).game.moves, [])
  await boardMatches(new Chess())
  await click('Type a move')
  await page.getByLabel('Notation').fill('d4')
  await click('Play move')
  await waitFor(async () => (await saved()).game.moves.length === 2, 'Beginner reply after SAN missing')
  await click('Pause')
  g = (await saved()).game
  await stop()
  await start('play')
  await see('Game paused')
  assert.deepEqual((await saved()).game, g)
  await boardMatches(replay(g.fen, g.moves))
  await click('Resume game')
  await resign()
  assert.equal((await saved()).games.length, 1)
  await click('New game')
  await select('Your colour', 'b')
  await click('Expert')
  await select('Game type', 'quiet')
  await select('Clock', '15+10')
  await click('Start game')
  await firstSquare('h1')
  await locks()
  await waitFor(async () => (await saved()).game.moves.length === 1, 'No strong engine opening', 15000)
  g = (await saved()).game
  assert.equal(g.inc, 10000)
  assert.equal(g.base, 900000)
  const board = replay(g.fen, g.moves)
  await boardMatches(board)
  await move(board.moves({ verbose: true }).find((m) => m.lan === 'e7e5').lan)
  await waitFor(async () => (await saved()).game.moves.length === 3, 'No strong reply', 15000)
  g = (await saved()).game
  await boardMatches(replay(g.fen, g.moves))
  await locks()
  await shot('strong-black')
  await resign()
  assert.equal((await saved()).game.result, '1-0')
  const competition = (await saved()).games
  await click('Rematch on Easy')
  await waitFor(async () => (await saved()).game.moves.length === 1, 'No Easy rematch opening')
  const rematch = (await saved()).game
  assert.notEqual(rematch.id, g.id)
  assert.equal(rematch.level, 'Easy')
  for (const key of ['mode', 'fen', 'side', 'inc', 'base']) assert.equal(rematch[key], g[key])
  assert.deepEqual((await saved()).games, competition)
  await locks()
  await resign()
  await click('New game')
  await click('Casual')
  await click('Start game')
  await move('d2d4')
  await waitFor(async () => (await saved()).game.moves.length === 2, 'No Stockfish reply as Black')
  g = (await saved()).game
  await boardMatches(replay(g.fen, g.moves))
  await click('Export PGN')
  await see('PGN saved')
  const pgn = new Chess()
  pgn.loadPgn(fs.readFileSync(path.join(data, 'boardwise.pgn'), 'utf8'))
  assert.equal(pgn.fen(), replay(g.fen, g.moves).fen())
  await resign()
  await click('New game')
  await click('Grandmaster')
  await click('Shuffle start')
  const first = await page.getByLabel('Starting position').inputValue()
  assert.notEqual(first, 'standard')
  await click('Shuffle start')
  assert.notEqual(await page.getByLabel('Starting position').inputValue(), first)
  await select('Starting position', 'italian')
  await select('Your colour', 'b')
  const preview = new Chess()
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) preview.move(san)
  await boardMatches(preview)
  await shot('opening-start')
  await click('Start game')
  await waitFor(async () => (await saved()).game.moves.length === 1, 'No Grandmaster opening', 16000)
  g = (await saved()).game
  assert.equal(g.fen, preview.fen())
  assert.equal(g.level, 'Grandmaster')
  await boardMatches(replay(g.fen, g.moves))
  await resign()
  await click('New game')
  await click('Grandmaster')
  await see('Your Grandmaster record')
  await click('Hard')
  await select('Starting position', 'pawn-race')
  await click('Start game')
  await move('a4a5')
  await waitFor(async () => (await saved()).game.moves.length === 2, 'No Hard reply', 15000)
  g = (await saved()).game
  assert.equal(g.level, 'Hard')
  await boardMatches(replay(g.fen, g.moves))
  const record = (await saved()).games
  await click('Restart on Easy')
  await page.getByRole('dialog', { name: 'Restart on Easy?' }).waitFor()
  await page.keyboard.press('Escape')
  await control('Pause').waitFor()
  assert.equal((await saved()).game.id, g.id)
  await click('Pause')
  await click('Restart on Easy')
  await click('Keep game')
  await control('Resume game').waitFor()
  assert.deepEqual((await saved()).game.moves, g.moves)
  await click('Restart on Easy')
  await click('Start on Easy')
  await waitFor(async () => (await saved()).game.id !== g.id, 'Still in original game')
  const restarted = await saved()
  assert.equal(restarted.game.level, 'Easy')
  assert.equal(restarted.game.fen, g.fen)
  assert.deepEqual(restarted.game.moves, [])
  assert.deepEqual(restarted.games, record)
  assert.deepEqual(restarted.reviews[0].lines, [g.moves])
  assert.equal(restarted.reviews[0].fen, g.fen)
  await click('Review')
  await click('Files')
  await select('Other studies', restarted.reviews[0].id)
  await boardMatches(replay(g.fen, g.moves))
  console.log(
    'PASS Play · drag, friendly reactions and arrows, SAN, Easy, undo, resume, Stockfish White/Black, Hard, Expert, Grandmaster, shuffle, openings, endgames, 15+10, competitive lock, PGN',
  )
  await stop()
}
async function cousin() {
  await start('cousin')
  await click('Play')
  await click('Play my cousin')
  await select('Clock', '10+5')
  await click('Start game')
  await firstSquare('a8')
  await square('f2').click()
  await locks()
  assert.equal(await page.locator('.board .sq.hint').count(), 0)
  await square('f3').click()
  await firstSquare('h1')
  const g = (await saved()).game
  assert.equal(g.mode, 'cousin')
  assert.equal(g.inc, 5000)
  assert.equal(g.base, 600000)
  const expected = Math.ceil((g.base + g.inc - g.times[0]) / 1000)
  const whiteClock = Math.floor(expected / 60) + ':' + String(expected % 60).padStart(2, '0')
  assert.equal(await page.locator('.match-clocks strong').first().innerText(), whiteClock)
  await click('Pause')
  await see('Game paused')
  const paused = await page.locator('.match-clocks').innerText()
  await page.waitForTimeout(1200)
  assert.equal(await page.locator('.match-clocks').innerText(), paused)
  const before = (await saved()).game
  await stop()
  await start('cousin')
  await see('Game paused')
  assert.deepEqual((await saved()).game, before)
  assert.equal(await page.locator('.match-clocks').innerText(), paused)
  await locks()
  await click('Resume game')
  await move('e7e5')
  await firstSquare('a8')
  await move('g2g4')
  await firstSquare('h1')
  await locks()
  assert.equal(await page.locator('.match-latest .move-diagram').count(), 2)
  assert.equal(await control('Why?').count(), 0)
  await shot('cousin-competition')
  await move('d8h4')
  await see('Black wins')
  const record = (await saved()).games
  assert.equal(record.length, 1)
  assert.equal(record[0].result, '0-1')
  assert.equal(record[0].reason, 'Checkmate')
  assert(replay(record[0].fen, record[0].moves).isCheckmate())
  await see('0 won · 1 lost')
  assert.equal(await control('Review').isDisabled(), false)
  await shot('cousin-result')
  assert.equal(await control('Rematch on Easy').count(), 0)
  await page.locator('.rematch-reason summary').click()
  await page.locator('.rematch-lesson').getByText(/h4/).waitFor()
  await click('Try that turn')
  await page.locator('.rematch-drill[data-result=ready]').waitFor()
  assert.equal((await saved()).review.cursor, 2)
  await boardMatches(replay(DEFAULT_POSITION, ['f2f3', 'e7e5']))
  await move('g2g4')
  await page.locator('.rematch-drill[data-result=again]').waitFor()
  await click('Try again')
  await move('g2g3')
  await page.locator('.rematch-drill[data-result=right]').waitFor()
  await shot('cousin-retry')
  await click('Play their reply')
  await page.locator('.game-reaction').waitFor()
  await boardMatches(replay(DEFAULT_POSITION, ['f2f3', 'e7e5', 'g2g3', 'd8h4']))
  const studied = await saved()
  assert.deepEqual(studied.review.lines[0], record[0].moves)
  assert.deepEqual(studied.games, record)
  await click('Show on board')
  await page.locator('svg.arrows g').first().waitFor()
  assert.deepEqual((await saved()).review.arrows, {})
  await click('Play')
  await click('Play challenges')
  await waitFor(async () => {
    const p = await saved()
    return p.page === 'puzzles' && p.arenaOpen
  }, 'Challenge link did not open the arena')
  await click('Play')
  await click('Rematch')
  await control('Offer draw').waitFor()
  assert.equal((await saved()).game.moves.length, 0)
  assert.equal((await saved()).game.result, undefined)
  await click('Offer draw')
  await click('Accept draw')
  await see('1 drawn')
  await click('Swap colours')
  await control('Offer draw').waitFor()
  assert.equal((await saved()).game.side, 'b')
  await resign()
  await see('1 won · 1 lost · 1 drawn')
  await click('New game')
  await click('Play my cousin')
  await select('Clock', 'custom')
  await page.getByLabel('Minutes').fill('0.1')
  await page.getByLabel('Seconds added').fill('0')
  await click('Start game')
  await see('ran out of time', 10500)
  assert.equal((await saved()).games.length, 4)
  assert.equal((await saved()).game.result, '0-1')
  await click('New game')
  await click('Play my cousin')
  await select('Your colour', 'random')
  await click('Start game')
  const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  for (const u of cycle) await move(u)
  assert.equal(await control('Claim draw').count(), 0)
  await click('Pause')
  await stop()
  await start('cousin')
  await click('Resume game')
  for (const u of cycle) await move(u)
  await click('Claim draw')
  await see('Threefold repetition claimed')
  assert.equal((await saved()).games.length, 5)
  assert.equal((await saved()).game.result, '1/2-1/2')
  await click('Review game')
  await click('Back to moves')
  await control('Latest').waitFor()
  await click('Latest')
  assert.deepEqual((await saved()).review.lines[0], [...cycle, ...cycle])
  await page.locator('.practice-guide').getByText('What changed?').waitFor()
  await shot('owl-review')
  console.log(
    'PASS Cousin · auto-flip, competition locks, 10+5 increment, pause/relaunch, mate, rematch drill, variation, challenge link, rematch, swap, score, 6-second timeout, repetition claim after restart, post-game review',
  )
  await stop()
}

async function review() {
  await start('review')
  const folder = (name) => path.join(data, 'boardwise.' + name)
  const paste = async (kind, text) => {
    await page.getByLabel('Paste game or position').fill(text)
    await click('Load pasted ' + kind)
  }
  await click('Review')
  await click('Files')
  await paste('PGN', '1. e4 e5 2. Qh9 ??')
  await page.getByRole('alert').waitFor()
  assert.equal((await saved()).review, null)
  await click('FEN · position')
  await paste('FEN', '8/8/8/8/8/8/8/8 w - - 0 1')
  await page.getByRole('alert').waitFor()
  assert.equal((await saved()).review, null)
  const fen = '7k/P7/8/8/8/8/6p1/2K5 w - - 0 23'
  await paste('FEN', fen)
  await see('Imported position')
  await boardMatches(new Chess(fen))
  await square('a7').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  const promotion = page.getByRole('dialog', { name: 'Promotion' })
  await promotion.waitFor()
  await page.keyboard.press('Escape')
  await promotion.waitFor({ state: 'hidden' })
  await boardMatches(new Chess(fen))
  await move('a7a8n')
  await boardMatches(replay(fen, ['a7a8n']))
  await click('Notes')
  const note = 'One knight survives. <img src=x onerror=alert(1)>'
  await page.getByLabel('Comment at this position').fill(note)
  await drag('a8b6', 'right')
  await page.locator('svg.arrows g').waitFor()
  await click('Moves')
  await see(note)
  assert.equal(await page.locator('.review-note img').count(), 0)
  await move('g2g1r')
  const main = ['a7a8n', 'g2g1r']
  await boardMatches(replay(fen, main))
  await click('Start')
  await move('a7a8q')
  assert.deepEqual((await saved()).review.lines, [main, ['a7a8q']])
  await select('Line', '0')
  await click('Latest')
  await page.locator('.moveline button').first().click()
  const current = replay(fen, ['a7a8n'])
  await boardMatches(current)
  assert.equal((await saved()).review.cursor, 1)
  await shot('promotion-branch')
  await click('Files')
  await click('Export PGN')
  await see('Saved PGN')
  const pgn = fs.readFileSync(folder('pgn'), 'utf8')
  for (const marker of [fen, 'a8=N', 'g1=R', 'a8=Q', '[%cal Ga8b6]', note]) assert(pgn.includes(marker), pgn)
  await click('FEN · position')
  await click('Export FEN')
  await see('Saved FEN')
  assert.equal(fs.readFileSync(folder('fen'), 'utf8'), current.fen())
  await click('Copy FEN')
  await see('FEN copied')
  assert.equal(fs.readFileSync(path.join(data, 'clipboard.txt'), 'utf8'), current.fen())
  await click('Import FEN')
  await control('Open game or position').waitFor()
  await boardMatches(current)
  assert.equal((await saved()).review.fen, current.fen())
  await click('Files')
  await click('Import PGN')
  await control('Latest').waitFor()
  const restored = (await saved()).review
  assert.equal(restored.fen, fen)
  assert.deepEqual(restored.lines, [main, ['a7a8q']])
  assert.equal(restored.notes.a7a8n, note)
  assert.deepEqual(restored.arrows.a7a8n, ['a8b6'])
  await click('Latest')
  await boardMatches(replay(fen, main))
  await stop()
  await start('review')
  await boardMatches(replay(fen, main))
  assert.equal((await saved()).review.cursor, 2)
  await click('Set up')
  await click('Clear board')
  for (const [name, at] of [
    ['White king', 'g1'],
    ['Black king', 'g8'],
    ['White rook', 'd4'],
  ]) {
    await click(name)
    await square(at).click()
  }
  await shot('editor')
  await click('Use position')
  await see('Set-up position')
  const setup = '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1'
  assert.equal((await saved()).review.fen, setup)
  await boardMatches(new Chess(setup))
  console.log(
    'PASS Review · malformed PGN/FEN, true promotion picker, knight and rook promotions, notes/arrows, branch, cursor FEN, PGN round trip, editor, restart',
  )
  await click('Files')
  const hostile = '<svg onload=alert(1)>'
  await paste('PGN', '[Event "' + hostile + '"]\n\n1. f3 e5 2. g4 Qh4# 0-1')
  await see(hostile)
  assert.equal(await page.locator('svg[onload]').count(), 0)
  await click('Analysis')
  await click('Analyse full line')
  await see('Write your idea first')
  await page.getByPlaceholder('I thought I could take the pawn because…').fill('I missed the diagonal to e1.')
  await select('Search', 'deep')
  await click('Analyse full line')
  await see('of 4 checked')
  await click('Cancel analysis')
  await control('Analyse full line').waitFor()
  assert.equal((await saved()).review.report, undefined)
  await select('Search', 'quick')
  await click('Analyse full line')
  await see('Tomorrow', 30000)
  await select('Inspect a move', '2')
  await see('Played move and possible reply')
  await see('Stockfish suggests')
  const t = (await saved()).review
  assert.equal(t.cursor, 2)
  const actual = t.report.findings.find((f) => f.i === 2)
  assert.equal(actual.actual.best, 'g2g4')
  assert.equal(actual.actual.pv[1], 'd8h4')
  assert.equal(actual.actual.mate, -1)
  assert.equal(actual.actual.depth, actual.candidate.depth)
  assert.notEqual(actual.candidate.best, 'g2g4')
  const position = replay(DEFAULT_POSITION, ['f2f3', 'e7e5'])
  assert.equal(actual.fen, position.fen())
  await boardMatches(position)
  await control('Save and retry mistake').scrollIntoViewIfNeeded()
  await shot('report')
  await click('Save and retry mistake')
  await see('Personal retry')
  const retry = (await saved()).retries.at(-1)
  assert.equal(retry.fen, position.fen())
  await boardMatches(position)
  for (let i = 0; i < retry.moves.length; i += 2) {
    await waitFor(
      async () => ((await saved()).train.puzzles.moves || []).length === i,
      'Personal puzzle reply failed.',
    )
    await move(retry.moves[i])
  }
  await see('Practice recorded')
  assert.equal(
    (await saved()).attempts.some((a) => a.id === retry.id && a.outcome === 'independent'),
    false,
  )
  assert.equal((await saved()).attempts.find((a) => a.id === retry.id)?.outcome, 'revealed')
  await boardMatches(replay(retry.fen, retry.moves))
  await shot('retry')
  await click('Review')
  await click('Analysis')
  await page.locator('.review-variation').last().getByRole('button').first().click()
  const variant = (await saved()).review
  assert.deepEqual(variant.lines[0], ['f2f3', 'e7e5', 'g2g4', 'd8h4'])
  assert.equal(variant.lines[1][2], retry.moves[0])
  await click('Play from here')
  await see('From your position')
  const newStart = replay(DEFAULT_POSITION, ['f2f3', 'e7e5', retry.moves[0]]).fen()
  assert.equal((await saved()).playStart, newStart)
  await select('Your colour', 'b')
  await click('Start game')
  assert.equal((await saved()).game.fen, newStart)
  console.log(
    'PASS Analysis · inert hostile PGN, explanation first, cancel and retry, equal-depth comparison, mate sign, real mistake trained, branch and Play from here',
  )
  await stop()
}

try {
  if (!process.argv.includes('--review-only')) {
    await play()
    await cousin()
  }
  if (!process.argv.includes('--play-only')) await review()
  assert.deepEqual(failures, [])
} catch (error) {
  if (page && !page.isClosed()) {
    console.error((await page.locator('body').innerText()).slice(0, 3000), failures)
    await shot('failure')
  }
  throw error
} finally {
  await stop()
}
