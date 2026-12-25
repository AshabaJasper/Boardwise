import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'sets_' + Date.now()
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
        'main,.pane,.workspace,.puzzle-sets,.puzzle-meter,.puzzle-shelf,.puzzle-session',
      ),
    ]
      .filter((e) => e.scrollWidth > e.clientWidth + 2)
      .map((e) => e.className),
  )
  assert.deepEqual(overflow, [], name)
}

const ready = async (selector) => page.locator(selector).first().waitFor()
try {
  await ready('.intro-shell')
  const folder = (await page.evaluate(() => window.bw.info())).data
  assert.equal(path.basename(folder), id)
  await size(1440, 853)
  await click('Skip intro')
  await ready('.quick-start')
  await click('Puzzles')
  await ready('.puzzle-sets')
  assert.equal(await page.locator('.puzzle-sets button').count(), 9)
  await shot('puzzle-sets')
  const initial = await saved()
  const ids = new Set()
  const switchSet = async (label, pack) => {
    await click(label)
    await page.waitForFunction(
      (pack) => window.bw.load().then((data) => data.train.puzzles?.filter?.pack === pack),
      pack,
    )
    const { puzzles, puzzleHistory } = (await saved()).train
    assert.equal(puzzles.filter.pack, pack)
    assert.equal(puzzleHistory.at(-1), puzzles.id)
    assert(!ids.has(puzzles.id))
    ids.add(puzzles.id)
    assert.equal(await btn(label).getAttribute('aria-pressed'), 'true')
  }
  await switchSet('Quick wins', 'quick')
  assert(Number((await page.locator('.puzzle-meter small').innerText()).split(' ').at(-1)) <= 950)
  await switchSet('Forks & pins', 'tactics')
  await switchSet('Defence', 'defence')
  await switchSet('Pawns', 'pawns')
  await switchSet('Endgames', 'endgame')
  await switchSet('Openings', 'opening')
  await switchSet('Checkmate', 'mate')
  await switchSet('Long lines', 'deep')
  await ready('.puzzle-track')
  assert((await page.locator('.puzzle-track i').count()) >= 4)
  assert.deepEqual((await saved()).attempts, initial.attempts)
  const beforeReload = (await saved()).train
  await page.reload()
  await ready('.puzzle-track')
  assert.deepEqual((await saved()).train, beforeReload)
  await click('Skip')
  assert.equal((await saved()).attempts.at(-1).outcome, 'skipped')
  assert.equal((await saved()).train.puzzles.filter.pack, 'deep')
  assert(!ids.has((await saved()).train.puzzles.id))
  await click('Filters')
  await click('Clear set · Long lines')
  await page.getByLabel('Min difficulty').fill('4000')
  await page.getByLabel('Max difficulty').fill('300')
  assert(await btn('Start practice').isDisabled())
  await click('Reset filters')
  assert(await btn('Start practice').isEnabled())
  await click('Start practice')
  await switchSet('Mixed', 'mixed')
  await click('Settings')
  await page.locator('#appearance').selectOption('dark')
  await click('Puzzles')
  await switchSet('Forks & pins', 'tactics')
  await shot('puzzle-sets-dark')
  await size(810, 503)
  await page.locator('.puzzle-sets').scrollIntoViewIfNeeded()
  await shot('puzzle-sets-small')
  await switchSet('Quick wins', 'quick')
  await click('Random position')
  assert.equal((await saved()).train.puzzles.filter.pack, 'quick')
  assert(!ids.has((await saved()).train.puzzles.id))
  assert.deepEqual(errors, [])
  console.log(
    'PASS All nine puzzle sets, progress, reload, no repeats, filters, both themes and compact layout.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-920))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
