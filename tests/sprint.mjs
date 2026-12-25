import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'sprint_' + Date.now()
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
        'main,.intro-shell,.intro-card,.intro-play,.arena-lobby,.ar-packs,.today,.quick-start,.qs-wrap,.qs-banner,.mini-round,.tool-list,.lesson-path,.settings-grid,.settings-column,.pane,.workspace,.steps-row',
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
  await shot('find-rook')
  await key(1)
  await see('That’s a knight')
  await click('Option 2, White rook')
  await key(2)
  await see('The rook can’t turn')
  await size(810, 503)
  await shot('intro-small')
  await key(3)
  await see('You made a capture')
  await ready('.intro-routes')
  await size(1440, 853)
  await shot('intro-route')
  await page.locator('.intro-routes button').first().click()
  await ready('.lesson-check')
  await shot('spot')
  await key(1)
  await ready('.quick-play')
  await shot('tap')
  const index = async (square) => Number((await at(square).locator('.answer-pin').innerText()).trim())
  const right = await index('d7')
  await key(right === 1 ? 2 : 1)
  await ready('.quick-play .miss')
  await shot('miss')
  assert(!(await saved()).train.learn.moves?.length)
  await key(right)
  await see('You played Rd7')
  await shot('check')
  assert.equal((await saved()).done['c01-l01'].independent, false)
  await key(2)
  await see('That’s right!')
  assert.equal(await page.locator('.round-star').count(), 3)
  await shot('three')
  await key('Enter')
  await see('Read the board')
  await at('c3').click()
  await at('f3').click()
  await see('Well played')
  await shot('capture')
  const lesson = (await saved()).train.learn
  assert.deepEqual(lesson.moves, ['b3f3'])
  await click('Settings')
  await click('Replay introduction')
  await click('Back to settings')
  assert.deepEqual((await saved()).train.learn, lesson)
  await page.locator('#appearance').selectOption('dark')
  await click('Replay introduction')
  await shot('intro-dark')
  await key(2)
  await key(3)
  await page.locator('.intro-routes button').nth(1).click()
  await see('0 of 2000 solved')
  await shot('challenge-room')
  await size(810, 503)
  await shot('challenge-small')
  await size(1440, 853)
  await click('Beat the trap')
  await see('Spot the danger')
  await shot('trap')
  await at('h7').click()
  await see('Try again')
  await at('f7').click()
  await play('g8f6')
  await click('Show reply')
  await see('Their reply')
  await see('bishop on c4 guards it')
  await shot('punishment')
  await click('Try again')
  await play('g7g6')
  await ready('.ar-finish')
  await shot('defence')
  assert.equal((await saved()).arena.run.helped, true)
  await click('Next challenge')
  await click('All challenges')
  await see('1 of 2000 solved')
  for (const [name, square, u] of [
    ['Only one way out', 'b8', 'e6c8'],
    ['Dodge mate', 'f1', 'e7e1'],
    ['Free captures', 'g3', 'f3g3'],
    ['Close every exit', '', 'e3e8'],
    ['Two moves ahead', '', 'a8b8'],
  ]) {
    await click(name)
    await ready('.ar-round')
    if (square) await at(square).click()
    await play(u)
    if (name === 'Two moves ahead') {
      await ready('.ar-pick')
      await at('e8').click()
      await play('b8e8')
    }
    await ready('.ar-finish')
    if (!square) {
      await page.locator('.ar-exits button').first().click()
      await ready('.ar-exits [aria-pressed=true]')
      await shot('why-mate-' + u)
    }
    await click('All challenges')
  }
  await see('6 of 2000 solved')
  await see('5 without help')
  await click('Shuffle skills')
  await ready('.ar-round')
  const shuffled = (await saved()).arena.run
  assert(shuffled.mixed)
  await click('Skip')
  await ready('.ar-round')
  const nextMix = (await saved()).arena.run
  assert.notEqual(shuffled.kind, nextMix.kind)
  await click('All challenges')
  await click('Resume mix')
  await ready('.ar-round')
  assert.equal((await saved()).arena.run.id, nextMix.id)
  await click('All challenges')
  await click('King’s escape')
  await ready('.practice-guide')
  await click('Challenge room')
  await see('6 of 2000 solved')
  await click('Today')
  await see('Goal reached')
  assert.match(await page.locator('.today-goal b').innerText(), /8\s*\/\s*3/)
  await shot('today-dark')
  await click('Challenge room')
  await see('6 of 2000 solved')
  await page.reload()
  await see('6 of 2000 solved')
  await click('Puzzles')
  await ready('.practice-guide')
  await click('Challenge room')
  await see('6 of 2000 solved')
  await click('Settings')
  await click('Clear learning data')
  await click('Cancel')
  assert.equal(Object.keys((await saved()).done).length, 2)
  await click('Clear learning data')
  await click('Save a copy first')
  await see('Backup saved')
  await click('Clear data and restart')
  await ready('.intro-shell')
  await page.reload()
  await ready('.intro-shell')
  const empty = await saved()
  assert.deepEqual(empty.done, {})
  assert.deepEqual(empty.train, {})
  assert(!empty.arena)
  assert(!empty.introSeen)
  await click('Skip intro')
  await click('Settings')
  await click('Preview backup')
  await click('Confirm restore')
  await see('Restored your training')
  assert.equal(Object.keys((await saved()).done).length, 2)
  assert.deepEqual((await saved()).train.learn, lesson)
  await click('Today')
  await click('Challenge room')
  await see('6 of 2000 solved')
  await click('Learn')
  await click('All lessons')
  await click('Challenge · Clear a path')
  assert.equal(await page.locator('.answer-pin').count(), 0)
  await click('Practise with numbers')
  await ready('.quick-play')
  await at('f2').click()
  await ready('.lesson-quiz')
  assert.equal((await saved()).done['bw-board-test'].independent, false)
  assert.deepEqual(errors, [])
  console.log(
    'PASS Intro, tap and keyboard moves, retry and capture, Enter to advance, three stars, both themes, replay, all six challenge packs, mate explanation, progress, clear/cancel/relaunch/restore in disposable profile, no external requests.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-920))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
