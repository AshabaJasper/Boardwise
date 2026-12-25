import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'journey_' + Date.now()
const out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
const app = await electron.launch({
  executablePath,
  args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
})
const page = await app.firstWindow()
page.setDefaultTimeout(6500)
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
        'main,.quick-start,.qs-wrap,.qs-banner,.mini-round,.tool-list,.lesson-path,.settings-grid,.settings-column,.pane,.workspace,.steps-row',
      ),
    ]
      .filter((e) => e.scrollWidth > e.clientWidth + 2)
      .map((e) => e.className),
  )
  assert.deepEqual(overflow, [], name)
}
try {
  await click('Skip intro')
  await page.locator('.quick-start').waitFor()
  assert.equal(path.basename((await page.evaluate(() => window.bw.info())).data), id)
  await size(1440, 853)
  await shot('welcome')
  await click('Square 1, a3')
  await see('Try going straight')
  await shot('mini-miss')
  await page.keyboard.press('2')
  await see('That’s it!')
  await click('Next piece')
  await page.keyboard.press('3')
  await click('Next piece')
  await page.keyboard.press('1')
  await see('Round complete!')
  await shot('mini-win')
  await click('Another round')
  await click('All tools')
  assert.equal(await page.locator('.room-options button').count(), 11)
  await click('Show less')
  await click('All lessons')
  await page.locator('.lp-route').waitFor()
  await click('Back')
  await page.locator('.quick-start').waitFor()
  await click('All lessons')
  await page.locator('.lp-route').waitFor()
  await shot('path')
  await click('Next chapter')
  await see('Walk out of check')
  await page.getByLabel('Find a lesson').fill('Italian Game')
  await click('Build the Italian Game')
  await page.locator('.owl-lesson').waitFor()
  await click('All lessons')
  await click('Start from zero')
  await at('d4').waitFor()
  await click('Guided')
  await see('Click the white rook.')
  assert.equal((await saved()).prefs.moveFirst, true)
  await shot('first-move-mode')
  await click('Settings')
  await page.locator('#move-first').waitFor()
  assert(await page.locator('#move-first').isChecked())
  await shot('settings-intro')
  await click('Move rook')
  await page.locator('.settings-strip img.moved').waitFor()
  await page.locator('#move-first').uncheck()
  await page.locator('#appearance').selectOption('dark')
  await click('Quick start')
  await size(810, 503)
  await shot('welcome-small')
  await page.locator('.mini-round').scrollIntoViewIfNeeded()
  await shot('small-practice')
  await size(1440, 853)
  await click('Start lesson')
  await at('d5').click()
  await see('You found it!')
  await click('Boardwise home')
  await click('Resume lesson')
  await see('You found it!')
  await click('All lessons')
  await click('Jump with the knight')
  await see('Jump with the knight')
  await click('All lessons')
  await click('Meet the rook')
  await see('You found it!')
  const after = await saved()
  assert.equal(after.train.learn.spot, 'd5')
  assert(!after.attempts.length && !Object.keys(after.done).length)
  await page.reload()
  await see('You found it!')
  // Reconstruct a previous version at the chapter boundary using only disposable fixtures.
  const course = JSON.parse(fs.readFileSync('content/lessons.json', 'utf8'))[0].lessons
  const old = {
    ...after,
    page: 'today',
    prefs: { ...after.prefs, narrate: true },
    train: { learn: { id: course[7].id, moves: [course[7].steps[0].move], cursor: 1 } },
    done: Object.fromEntries(course.map((l) => [l.id, { at: Date.now(), independent: true }])),
  }
  delete old.guideSeen
  delete old.guideOpen
  delete old.prefs.moveFirst
  await page.evaluate((p) => window.bw.save(p), old)
  await page.reload()
  await see('8 of 9 complete')
  await shot('chapter-start')
  await click('All lessons')
  await page.locator('.lp-route').waitFor()
  await shot('path-dark')
  const trophy = page.locator('.lp-current.lp-test .lp-trophy')
  assert.equal(await trophy.evaluate((el) => getComputedStyle(el).color), 'rgb(113, 61, 8)')
  await btn('Start challenge').waitFor()
  await click('Challenge · Clear a path')
  await see('Your challenge')
  await shot('checkpoint')
  await at('c2').click()
  await at('f2').click()
  await see('First steps complete')
  await shot('chapter-badge')
  await page.getByText('It was in a different row and column.', { exact: false }).click()
  await see('That’s right!')
  await shot('chapter-solved')
  assert.equal(Object.keys((await saved()).done).length, 9)
  await click('Progress')
  await page.locator('.badge-shelf span').waitFor()
  await click('Boardwise home')
  await see('Walk out of check')
  await shot('new-chapter')
  await click('Start lesson')
  await see('Walk out of check')
  assert.equal(await page.locator('.answer-pin').count(), 3)
  assert.deepEqual(errors, [])
  console.log(
    'PASS First launch, quiz feedback and keyboard, path search, Move first, Settings preview, dark, guide resume, eight-lesson upgrade, badge, next chapter, no off-device requests.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-960))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
