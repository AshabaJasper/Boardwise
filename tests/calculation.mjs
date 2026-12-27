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
const arrows = async (...expected) =>
  assert.deepEqual(
    await page.locator('.board .route').evaluateAll((nodes) => nodes.map((n) => n.dataset.move).sort()),
    expected.sort(),
  )
const marks = async () =>
  page.locator('.board .sq.hint').evaluateAll((nodes) => nodes.map((n) => n.dataset.square).sort())
const key = (n) => page.keyboard.press(String(n))
const ready = async (selector) => page.locator(selector).first().waitFor()
try {
  await ready('.intro-shell')
  const folder = (await page.evaluate(() => window.bw.info())).data
  assert.equal(path.basename(folder), id)
  await size(1440, 853)
  await click('Skip intro')
  await ready('.quick-start')

  await click('Think Ahead')
  await see('What will they play next?')
  const currentTurn = () => page.locator('.calc-line [aria-current="step"]').getAttribute('data-turn')
  assert.equal(await currentTurn(), 'you')
  assert.equal(await page.locator('.calc-line img').count(), 0)
  await shot('calculation-intro')
  await key('1')
  await see('The queen on d8 is too far away')
  await arrows()
  assert.deepEqual(await marks(), ['d8', 'e5', 'h8'])
  await at('f7').click()
  await see('This is called a fork')
  assert.equal(await currentTurn(), 'reply')
  assert.equal(await page.locator('.calc-line img').getAttribute('alt'), 'White knight')
  assert.match(await page.locator('.calc-line .filled').textContent(), /e5.*f7/)
  await ready('[data-move="f7d8"]')
  await arrows('f7h8', 'f7d8')
  assert.equal(await page.locator('.board .square-trace').count(), 3)
  await page.waitForTimeout(650)
  await shot('calculation-reply')
  await size(810, 503)
  await shot('calculation-small')
  await key('2')
  await see('Black’s own pawn')
  await arrows()
  await click('Option 1, g8')
  await arrows('f6g7')
  assert((await marks()).includes('h7'))
  await key('2')
  await see('You looked two moves ahead!')
  assert.equal(await page.locator('.calc-line .filled').count(), 3)
  await at('d8').locator('img[src$="wn.svg"]').waitFor()
  await click('Replay')
  await see('What will they play next?')
  for (const square of ['f7', 'g8', 'd8']) await at(square).click()
  await click('Another example')
  for (const square of ['b8', 'e8', 'e8']) await at(square).click()
  await see('Checkmate! The pawns')
  await arrows('e8g8')
  await click('Another example')
  for (const square of ['c2', 'h7', 'c1']) await at(square).click()
  await see('You promoted first')
  await arrows('c1a1')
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
  await click('Which piece?')
  assert.deepEqual(await marks(), [line[0].slice(0, 2)])
  await click('Show arrow')
  await arrows(line[0].slice(0, 4))
  assert.equal(await page.locator('.sq.goal').getAttribute('data-square'), line[0].slice(2, 4))
  await play(line[0])
  if (line[0].length === 5)
    await page
      .locator('.veil button:has(img[src$="' + line[0][4] + '.svg"])')
      .first()
      .click()
  await see('Predict the reply')
  assert.equal(await currentTurn(), 'reply')
  const details = page.locator('.calc-detail')
  assert.equal(await details.evaluate((el) => el.open), false)
  await details.locator('summary').click()
  await details.locator('p').waitFor()
  await ready('[data-move="' + line[0].slice(0, 4) + '"]')
  await page.waitForTimeout(1700)
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 1))
  await click('How to calculate')
  await key('2')
  await click('Back to my drill')
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 1))
  await click('Show reply')
  await see('What changed?')
  assert.equal(await currentTurn(), 'you')
  assert.equal(await details.evaluate((el) => el.open), false)
  assert.deepEqual((await saved()).train.lab.moves, line.slice(0, 2))
  await click('Learn')
  await click('Think Ahead')
  await see('What changed?')
  await click('New drill')
  assert.notEqual((await saved()).train.lab.id, state.id)

  // Same landing square, three mates. Only the promotion opens the d-file.
  // A training answer may never replace the learner's recorded attack.
  for (const mode of ['guided', 'fading', 'frozen']) {
    const data = await saved()
    const lab = { id: '02NvQ', mode, length: 1 }
    await page.evaluate(({ data, lab }) => window.bw.save({ ...data, train: { ...data.train, lab } }), {
      data,
      lab,
    })
    await page.reload()
    await see('How to calculate')
    const promote = mode === 'fading'
    const choice = promote ? 'd2e1r' : 'e8e1'
    await play(choice)
    if (promote) await page.getByRole('dialog').getByRole('button', { name: 'rook', exact: true }).click()
    await see('Evaluate the result')
    if (mode === 'frozen') {
      await arrows()
      assert.deepEqual(await marks(), [])
      assert.equal(await page.locator('.calc-line img,.calc-detail').count(), 0)
      assert.doesNotMatch(await page.locator('.calc-line').textContent(), /[a-h][1-8]/)
      await at('e8').locator('img[src$="br.svg"]').waitFor()
      await at('e1').locator('img[src$="wb.svg"]').waitFor()
      assert.equal(await page.locator('.board .checked,.board .square-trace,.board .last').count(), 0)
    } else {
      await arrows(...(promote ? ['d2e1', 'e1d1', 'd8d1'] : ['e8e1', 'e1d1']))
    }
    await click('Black')
    assert.equal(await btn('Black').getAttribute('aria-pressed'), 'true')
    await click('Submit prediction')
    await see('1 of 1 unaided')
    await see('Another mate!')
    assert.equal((await saved()).lab.at(-1).correct, 1)
    assert.equal(await page.locator('.bw-line.diff').count(), 0)
    assert.deepEqual((await saved()).train.lab.moves, [choice])
    await at('e1').locator('img[src$="br.svg"]').waitFor()
    await arrows(...(promote ? ['d2e1', 'e1d1', 'd8d1'] : ['e8e1', 'e1d1']))
    await page.locator('.bw-line button').nth(1).click()
    await page.locator('.bw-line button[aria-pressed=true] img[src$="bp.svg"]').waitFor()
    await at('e1').locator('img[src$="bq.svg"]').waitFor()
    await arrows('d2e1', 'e1d1', 'd8d1')
    await see('double check')
    await click('Start')
    await arrows()
    await see('Starting position. Pick a move to replay it.')
    await page.locator('.bw-line button').first().click()
    assert.equal(
      await page.locator('.bw-line button[aria-pressed=true] img').getAttribute('src'),
      promote ? './bp.svg' : './br.svg',
    )
    await see('Another mate!')
    await at('e1').locator('img[src$="br.svg"]').waitFor()
    await arrows(...(promote ? ['d2e1', 'e1d1', 'd8d1'] : ['e8e1', 'e1d1']))
    if (!promote)
      assert.doesNotMatch(await page.locator('.practice-guide').innerText(), /double check|became a queen/)
  }
  // Frozen predictions can also diverge on a sound defence. Only the
  // selected column and cursor may supply arrows or engine suggestions.
  const data = await saved()
  const lab = { id: '0Evtx', mode: 'frozen', length: 2 }
  await page.evaluate(({ data, lab }) => window.bw.save({ ...data, train: { ...data.train, lab } }), {
    data,
    lab,
  })
  await page.reload()
  await see('How to calculate')
  for (const u of ['g7g2', 'g1h1', 'g2h2']) {
    await play(u)
    await arrows()
    assert.deepEqual(await marks(), [])
  }
  await click('Black')
  await click('Submit prediction')
  await see('2 of 2 unaided')
  await see('Another mate!')
  await arrows('g2h2', 'h2h1')
  await page.locator('.bw-line').nth(1).locator('button').first().click()
  await arrows('g1h1')
  await see('king moved from g1 to h1')
  await click('Show reply arrow')
  await arrows('g2h2')
  await see('rook would move from g2 to h2')
  await page.locator('.bw-line').nth(1).locator('button').last().click()
  await arrows('g1f1')
  await see('king moved from g1 to f1')
  await click('Show reply arrow')
  await arrows('g2g1')
  await see('rook would move from g2 to g1')
  await click('Hide reply arrow')
  await arrows('g1f1')
  await click('Quiet plans')
  await see('Play candidate A')
  assert.deepEqual(await marks(), ['e4'])
  await play('e1g1')
  await arrows('e1g1', 'h1f1')
  await see('White castled')
  await play('g8f6')
  await arrows('g8f6')
  await see('knight moved from g8 to f6')
  await click('Previous move')
  await arrows('e1g1', 'h1f1')
  await see('White castled')
  assert.equal(await btn('Save candidate').count(), 0)
  await click('Latest')
  await arrows('g8f6')
  await click('Try again')
  await page.locator('.pane select').first().selectOption('2')
  await see('Play Black')
  assert.deepEqual(await marks(), ['d4'])
  await arrows()
  assert.deepEqual(errors, [])
  console.log(
    'PASS Three illustrated Think Ahead examples, alternate mates in all three modes, comparison columns, frozen cues, repeat, flipped board, manual guided reveal, preservation, fresh drill and small windows.',
  )
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-920))
  await page.screenshot({ path: path.join(out, 'failure.png'), scale: 'css' })
  throw e
} finally {
  await app.close()
}
