import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Chess } from 'chess.js'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'ui_' + Date.now()
const out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
let app, page, folder
const failures = []
async function start() {
  app = await electron.launch({
    executablePath,
    args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
    timeout: 20000,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 250))
  })
  page.on('request', (r) => {
    if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) failures.push(r.url())
  })
  await page.locator('.intro-shell,.quick-start,[data-square]').first().waitFor()
  if (await page.locator('.intro-shell').count()) await click('Skip intro')
  await page.locator('.quick-start,[data-square]').first().waitFor()
  if (await page.locator('.quick-start').count())
    await page.getByRole('button', { name: 'Start lesson', exact: true }).click()
  await page.waitForSelector('[data-square]')
  assert.equal(await page.title(), 'Boardwise')
  assert(page.url().startsWith('file:'))
  folder = (await page.evaluate(() => window.bw.info())).data
  assert.equal(path.basename(folder), id)
}
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const square = (s) => page.locator('[data-square="' + s + '"]')
async function move(u) {
  await square(u.slice(0, 2)).click()
  await square(u.slice(2, 4)).click()
}
const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
const shot = async (n) => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(out, n + '.png'), scale: 'css', animations: 'disabled' })
}
const saved = () => page.evaluate(() => window.bw.load())
try {
  await start()
  await see('Meet the rook')
  await shot('first')
  await move('d4e5')
  await see('diagonal')
  await click('Hint')
  await see('Which piece?')
  await move('d4d7')
  await see('You played Rd7')
  assert.equal((await saved()).done['c01-l01'].independent, false)
  await shot('solved')
  await app.close()
  await start()
  await see('You played Rd7')
  const practised = (await saved()).done['c01-l01']
  await click('Replay')
  await see('Click the white rook.')
  assert.deepEqual((await saved()).done['c01-l01'], practised)
  await click('Flip board')
  await click('Show me d7')
  assert.equal(await page.locator('.sq.goal[data-square="d7"]').count(), 1)
  await move('d4d7')
  await see('You played Rd7')
  assert.equal((await saved()).done['c01-l01'].independent, false)
  await click('Try another rook')
  await see('Read the board')
  await click('Flip board')
  await move('b3f3')
  await see('Well played')
  await page.getByText('How to read Rxf3', { exact: true }).click()
  await click('x')
  await see('Read x as')
  await shot('rook-capture')
  await click('Ask about this position')
  await see('Your rook took the knight.')
  await click('What does Rxf3 mean?')
  await click('x')
  await see('Read x as')
  await shot('coach-capture')
  await click('Return to study')
  await click('Next · Follow a diagonal')
  await see('Which square touches c1 at a corner?')
  await square('d2').click()
  await see('You found it!')
  await see('Take the black pawn with your bishop.')
  await move('c1h6')
  await see('Well played')
  await see('How to read Bxh6')
  await click('Next · Combine two powers')
  await move('d1a4')
  await see('How to read Qa4+')
  await page.getByText('How to read Qa4+', { exact: true }).click()
  await see('Take your time.')
  await click('Show reply')
  await see('How to read')
  assert.equal((await saved()).train.learn.moves.length, 2)
  console.log('Rook, hint, restart, replay, transfer, capture, bishop and paused reply passed')
  await click('Play')
  await click('Casual')
  await click('Start game')
  await move('e2e4')
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await page.locator('.moveline button').nth(1).waitFor({ timeout: 15000 })
  assert.equal((await saved()).game.moves.length, 2)
  await click('Export PGN')
  await page.waitForTimeout(250)
  const game = new Chess()
  game.loadPgn(fs.readFileSync(path.join(folder, 'boardwise.pgn'), 'utf8'))
  assert.equal(game.history().length, 2)
  console.log('Stockfish and PGN passed', game.history())
  await shot('play')
  assert.deepEqual(failures, [])
} catch (e) {
  if (page && !page.isClosed()) {
    console.log((await page.locator('body').innerText()).slice(0, 1400), failures)
    await shot('failure')
  }
  throw e
} finally {
  if (app) await app.close()
}
