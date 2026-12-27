import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'teaching_' + Date.now(),
  out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
const errors = []
let app, page
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const square = (s) => page.locator('[data-square="' + s + '"]')
const play = async (u) => {
  await square(u.slice(0, 2)).click()
  await square(u.slice(2, 4)).click()
}
const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
const saved = () => page.evaluate(() => window.bw.load())
const ask = async (q) => {
  const box = page.getByLabel('Ask the owl', { exact: true })
  await box.fill(q)
  await box.press('Enter')
  await page.locator('.owl-response').waitFor()
  assert.equal((await saved()).page, 'learn')
}
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(out, name + '.png'), scale: 'css', animations: 'disabled' })
  assert.deepEqual(
    await page.evaluate(() =>
      [...document.querySelectorAll('.pane,.workspace,.tools,.left,main')]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((e) => e.className),
    ),
    [],
  )
}
async function start() {
  app = await electron.launch({
    executablePath,
    args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(8500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (!/^(file:|data:|blob:)/.test(r.url())) errors.push(r.url())
  })
  await page.locator('.intro-shell,.quick-start,.owl-lesson').first().waitFor()
  if (await page.locator('.intro-shell').count()) await click('Skip intro')
  await page.locator('.quick-start,.owl-lesson').first().waitFor()
  if (await page.locator('.quick-start').count()) await click('Start lesson')
  await page.locator('.owl-lesson').waitFor()
  assert.equal(path.basename((await page.evaluate(() => window.bw.info())).data), id)
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 853,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.fx = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      const data = this.buffer.getChannelData(0)
      window.fx.push({
        rate: this.buffer.sampleRate,
        n: data.length,
        active: data.some((x) => Math.abs(x) > 0.0002),
        finite: data.every(Number.isFinite),
      })
      return start.apply(this, args)
    }
    const original = HTMLMediaElement.prototype.play
    window.clips = []
    HTMLMediaElement.prototype.play = function () {
      this.muted = true
      window.clips.push(this)
      return original.call(this)
    }
  })
}
const clips = () => page.evaluate(() => window.clips.length)
const sound = () => page.evaluate(() => window.fx)
try {
  await start()
  await see('Which square is one step')
  assert.equal(await page.locator('.answer-pin').count(), 3)
  assert.equal(await clips(), 0)
  assert.equal((await sound()).length, 0)
  await square('h3').click()
  await see('Choose a numbered square')
  assert.equal(await page.locator('.answer-pin').count(), 3)
  assert.equal(await page.locator('.floatError').count(), 0)
  assert.equal(await page.locator('.sq.selected').count(), 0)
  await click('Lesson sounds on')
  await square('e5').click()
  await see('Try again')
  assert.equal((await sound()).length, 0)
  await shot('lesson-miss')
  await click('Lesson sounds off')
  assert.equal(await page.getByRole('button', { name: /^(Voice on|Voice off|Listen)$/ }).count(), 0)
  await page.keyboard.press('1')
  await see('You found it!')
  assert.equal(await clips(), 0)
  assert((await sound()).length >= 2)
  await shot('lesson-one')
  await app.close()
  await start()
  assert.equal((await saved()).train.learn.spot, 'd5')
  await see('You found it!')
  await play('d4d7')
  await see('You played Rd7')
  const record = await saved()
  await click('Show me why')
  await square('d4').locator('img').waitFor()
  await shot('film-before')
  await click('Watch it move')
  await square('d7').locator('img').waitFor()
  assert.equal(await page.locator('.board.film-move .arrive').count(), 1)
  await shot('film-slide')
  await click('What changed?')
  await see('Black’s king can stay')
  assert.equal(await page.locator('.square-trace').count(), 8)
  await shot('film-effect')
  await click('Back to lesson')
  assert.deepEqual((await saved()).train.learn, record.train.learn)
  await ask('What does Rd7 mean?')
  await see('R means rook')
  await click('d')
  assert.equal(await page.locator('.square-trace').count(), 8)
  await shot('in-lesson-reading')
  await ask('Why can’t the king move to g7?')
  await see('g7 is attacked')
  await shot('in-lesson-answer')
  await ask('Test me')
  await page.locator('.owl-response .challenge').waitFor()
  await square('g7').click()
  await see('Try again')
  await page.keyboard.press('3')
  await see('You found it!')
  await shot('in-lesson-extra')
  await click('Back to lesson')
  assert.deepEqual((await saved()).attempts, record.attempts)
  await page.keyboard.press('2')
  await see('That’s right!')
  await click('Try another rook')
  await see('Which square is beside')
  await square('c3').click()
  await see('Which black piece can your rook take?')
  await play('b3f3')
  await see('Well played')
  await click('Show me why')
  await square('f3').locator('img[src$="bn.svg"]').waitFor()
  await click('Watch it move')
  await square('f3').locator('img[src$="wr.svg"]').waitFor()
  await click('What changed?')
  await see('attacks the black pawn on f7')
  await shot('film-capture')
  await click('Back to lesson')
  await click('Next · Follow a diagonal')
  await see('Which square touches c1')
  await shot('bishop-warmup')
  await ask('What is a bishop?')
  await see('The bishop')
  assert.equal((await saved()).train.learn.helped, true)
  assert.equal((await saved()).attempts.at(-1).outcome, 'hinted')
  await click('Back to lesson')
  await square('d2').click()
  await see('Take the black pawn')
  await play('c1h6')
  await see('Well played')
  assert.equal((await saved()).done['c01-l03'].independent, false)
  await click('Next · Combine two powers')
  await play('d1a4')
  await see('Predict the reply')
  await shot('predict-pawn')
  await page.waitForTimeout(8200)
  assert.deepEqual((await saved()).train.learn.moves, ['d1a4'])
  await square('c6').click()
  await see('You found it!')
  await click('Show reply')
  await square('c6').locator('img').waitFor()
  assert.deepEqual((await saved()).train.learn.moves, ['d1a4', 'c7c6'])
  await see('Which square now blocks')
  await shot('reply-step')
  await square('c6').click()
  await see('Take the black knight')
  await play('a4a6')
  await see('Well played')
  const fx = await sound()
  assert(fx.length > 6 && fx.every((x) => x.active && x.finite))
  assert(fx.some((x) => x.n === 10800))
  assert(
    fx.some((x) => x.rate === 44100),
    'bundled effects decoded',
  )
  await click('Puzzles')
  await page.locator('.practice-guide').waitFor()
  await shot('owl-puzzles')
  await click('Think Ahead')
  await page.locator('.practice-guide').waitFor()
  await shot('owl-lab')
  await click('King’s escape')
  await page.locator('.practice-guide').waitFor()
  await shot('owl-escape')
  assert.equal(await clips(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Passed. Warm-up choices, digits, persistence, rook and bishop tasks, capture, 3 replay frames, in-place Q&A, assist accounting, no voice playback, sound effects and mute, queen prediction waited, and the three practice rooms. No app network requests.',
  )
} catch (e) {
  if (page && !page.isClosed()) {
    console.log(errors, (await page.locator('body').innerText()).slice(-1200))
    await shot('failure')
  }
  throw e
} finally {
  await app?.close()
}
