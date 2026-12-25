import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'visual_' + Date.now()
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
  await click('Skip intro')
  await ready('.quick-start')
  assert.equal((await saved()).prefs.palette, 'moss')
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--darkSq').trim()),
    '#54916d',
  )
  await click('Settings')
  await page.locator('#appearance').selectOption('dark')
  await click('Quick start')
  await click('All lessons')
  await ready('.lp-rail')
  await page.getByLabel('Choose chapter').selectOption('2')
  await shot('curriculum')
  const passing = 'Catch a passing pawn'
  await page.getByLabel('Find a lesson').fill('passing pawn')
  await click(passing)
  await ready('.passing-preview')
  await at('d5').locator('img[src$="bp.svg"]').waitFor()
  await ready('[data-move="d7d5"]')
  await ready('.lesson-check')
  await see('Which empty square')
  assert.equal(await at('d6').locator('.answer-pin').innerText(), '2')
  await shot('en-passant')
  await click('Replay Black’s move')
  await at('d5').locator('img[src$="bp.svg"]').waitFor()
  await page.waitForTimeout(850)
  await shot('black-push')
  await click('Your turn')
  await at('f6').click()
  await see('Your pawn attacks f6 too')
  await shot('diagonal')
  await key(2)
  await ready('.quick-play')
  await at('e6').click()
  await see('Going straight')
  await shot('miss')
  await at('d6').click()
  await ready('.lesson-quiz')
  await at('d6').locator('img[src$="wp.svg"]').waitFor()
  assert.equal(await at('d5').locator('img').count(), 0)
  const checkpoint = await saved()
  assert.equal(checkpoint.train.learn.id, 'c03-l03')
  assert.deepEqual(checkpoint.train.learn.moves, ['e5d6'])
  await shot('lesson-result')
  await click('Show me why')
  await click('Pause')
  await click('Slow replay')
  await click('Watch it move')
  await ready('.route[data-move="e5d6"]')
  await page.waitForTimeout(900)
  await shot('move-breakdown')
  await click('What changed?')
  await see('The pawn on d5 is gone')
  await click('Replay move')
  await at('e5').locator('img').waitFor()
  await at('d6').locator('img').waitFor({ timeout: 12000 })
  await click('Back to lesson')
  await click('Practise this position')
  await ready('.practice-room')
  await at('d5').locator('img').waitFor()
  await play('e5f6')
  await see('Try the other diagonal')
  await click('Show arrow')
  await ready('.route[data-move="e5d6"]')
  await page.waitForTimeout(850)
  await shot('practice-board')
  await click('Flip board')
  await play('e5d6')
  await see('Practice complete')
  await click('Undo')
  await click('Watch the move')
  await click('Watch it move')
  await click('What changed?')
  await click('Back to practice')
  await play('e5d6')
  await see('Practice complete')
  await click('Free play')
  await play('h8g7')
  await ready('.studio-last')
  await shot('free-board')
  await click('Undo')
  await at('h8').locator('img').waitFor()
  await click('Rehearse')
  await see('Practice complete')
  await size(810, 503)
  await shot('practice-small')
  await key('Escape')
  await ready('.lesson-quiz')
  const after = await saved()
  for (const prop of ['train', 'done', 'attempts']) assert.deepEqual(after[prop], checkpoint[prop])
  await shot('result-small')
  const visible = await page.locator('.studio-next').evaluate((el) => {
    const b = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(b.x + b.width / 2, b.bottom - 6))
  })
  assert(visible, 'Next should be visible on small screens')
  await at('d6').focus()
  await key(2)
  await see('That’s right!')
  await key('Enter')
  await ready('.lesson-check')
  assert.equal((await saved()).train.learn.id, 'c03-l04')
  const initial = await saved()
  await click('Practise this position')
  await play('c7c8')
  await ready('.veil')
  await page.locator('.veil button:has(img[src$="wq.svg"])').first().click()
  await see('Practice complete')
  await click('Return to lesson')
  await ready('.lesson-check')
  assert.deepEqual((await saved()).attempts, initial.attempts, 'Unaided practice is not a hint')
  await click('Practise this position')
  await click('Show arrow')
  await click('Watch the move')
  await click('Back to practice')
  await click('Back to lesson')
  assert.equal((await saved()).attempts.length, initial.attempts.length + 1)
  assert.equal((await saved()).attempts.at(-1).outcome, 'hinted')
  await click('Settings')
  await page.locator('#motion').check()
  await click('Learn')
  await click('All lessons')
  await page.getByLabel('Find a lesson').fill('passing pawn')
  await click(passing)
  await ready('.lesson-check')
  assert.equal(await page.locator('.passing-preview').count(), 0)
  await click('Replay Black’s move')
  await click('Show move')
  await click('Your turn')
  await click('Practise this position')
  await click('Watch the move')
  await btn('Play').waitFor()
  await click('Back to practice')
  await click('Back to lesson')
  await ready('.lesson-check')
  assert.deepEqual(errors, [])
  console.log(
    'PASS En passant, green board, guided feedback, animations and reduced motion, rehearsal, undo, free play, progress preservation and next lesson.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-920))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
