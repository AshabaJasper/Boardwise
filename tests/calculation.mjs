import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'calculation_' + Date.now()
const out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
const app = await electron.launch({
  executablePath,
  args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
})
const page = await app.firstWindow()
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (!/^(file:|data:|blob:)/.test(r.url())) errors.push(r.url())
})
const btn = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => btn(name).click()
const at = (s) => page.locator('[data-square="' + s + '"]')
const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
const saved = () => page.evaluate(() => window.bw.load())
const session = await page.context().newCDPSession(page)
async function size(width, height) {
  await session.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    mobile: false,
    deviceScaleFactor: 1,
  })
  await page.waitForTimeout(160)
}
async function shot(name) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(120)
  await page.screenshot({ path: path.join(out, name + '.png'), scale: 'css', animations: 'disabled' })
  const overflow = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '.calc-tour,.calc-choice,.calc-line,main,.intro-shell,.intro-card,.intro-play,.arena-lobby,.ar-packs,.today,.quick-start,.qs-wrap,.qs-banner,.mini-round,.tool-list,.lesson-path,.settings-grid,.settings-column,.pane,.workspace,.steps-row',
      ),
    ]
      .filter((e) => e.scrollWidth > e.clientWidth + 2)
      .map((e) => e.className),
  )
  assert.deepEqual(overflow, [], name)
}

const play = async (u) => {
  await at(u.slice(0, 2)).click()
  await at(u.slice(2, 4)).click()
}
const key = (n) => page.keyboard.press(String(n))
const ready = async (selector) => page.locator(selector).first().waitFor()
try {
  await ready('.intro-shell')
  const folder = (await page.evaluate(() => window.bw.info())).data
  assert.equal(path.basename(folder), id)
  await size(1440, 853)
  await click('Skip intro')
  await ready('.quick-start')

  await click('Calculation')
  await see('What is calculation?')
  await shot('calculation-intro')
  await key('1')
  await see('The queen on d8 is too far away')
  await at('f7').click()
  await see('This is called a fork')
  await ready('[data-move="f7d8"]')
  await page.waitForTimeout(650)
  await shot('calculation-reply')
  await size(810, 503)
  await shot('calculation-small')
  await key('2')
  await see('Black’s own pawn')
  await click('Option 1, g8')
  await key('2')
  await see('You looked two moves ahead!')
  assert.equal(await page.locator('.calc-line .filled').count(), 3)
  await at('d8').locator('img[src$="wn.svg"]').waitFor()
  await click('Replay')
  await see('What is calculation?')
  for (const square of ['f7', 'g8', 'd8']) await at(square).click()
  await click('Another example')
  for (const square of ['b8', 'e8', 'e8']) await at(square).click()
  await see('Checkmate! The pawns')
  await click('Another example')
  for (const square of ['c2', 'h7', 'c1']) await at(square).click()
  await see('You promoted first')
  await at('c1').locator('img[src$="bq.svg"]').waitFor()
  await size(1440, 853)
  assert.equal((await saved()).lab.length, 0)
  await click('Start a drill')
  await see('How to calculate')
  assert.equal(await page.getByLabel('My decisions').inputValue(), '2')
  await shot('calculation-drill')
  await click('Hint')
  const state = (await saved()).train.lab
  const puzzles = ['puzzles', 'variety'].flatMap((name) =>
    JSON.parse(fs.readFileSync(new URL('../content/' + name + '.json', import.meta.url))),
  )
  const line = puzzles.find((x) => x.id === state.id).moves
  await play(line[0])
  if (line[0].length === 5)
    await page
      .locator('.veil button:has(img[src$="' + line[0][4] + '.svg"])')
      .first()
      .click()
  await see('Predict the reply')
  await page.waitForTimeout(1700)
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 1))
  await click('How to calculate')
  await key('2')
  await click('Back to my drill')
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 1))
  await click('Show reply')
  await see('What changed?')
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 2))
  await click('Learn')
  await click('Calculation')
  await see('What changed?')
  await click('New drill')
  assert.notEqual((await saved()).train.lab.id, state.id)
  assert.deepEqual(errors, [])
  console.log(
    'PASS Three illustrated Calculation examples, repeat, flipped board, manual guided reveal, preservation, fresh drill and small windows.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-920))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
