import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Chess } from 'chess.js'
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'journal_' + Date.now(),
  out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
const app = await electron.launch({
  executablePath,
  args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
})
const page = await app.firstWindow(),
  errors = []
page.setDefaultTimeout(5500)
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) errors.push(m.text().slice(0, 200))
})
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (!/^(file:|data:)/.test(r.url())) errors.push(r.url())
})
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
const shot = async (n) => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(out, n + '.png'), scale: 'css', animations: 'disabled' })
}
const saved = () => page.evaluate(() => window.bw.load())
const sq = (s) => page.locator('[data-square="' + s + '"]')
async function rookGuide() {
  await page.locator('.rook-guide').waitFor()
  const [today, learn, board] = await Promise.all([
    button('Today').boundingBox(),
    button('Learn').boundingBox(),
    page.locator('.board').boundingBox(),
  ])
  assert(today && learn && board)
  assert(today.x < learn.x && Math.abs(today.y - learn.y) < 5, 'Expected horizontal navigation')
  assert(learn.y + learn.height <= board.y, 'Navigation should be above the board')

  assert.equal(await page.getByRole('button', { name: /^(Listen|Voice on|Voice off)$/ }).count(), 0)
  assert(await page.evaluate(() => !('speech' in window.bw) && !('stopSpeech' in window.bw)))
  assert.equal(await page.locator('.toast').count(), 0)

  const part = (name) => page.locator('.decode button[data-part="' + name + '"]')
  const highlights = (kind) =>
    page.locator('.sq.' + kind).evaluateAll((nodes) => nodes.map((n) => n.dataset.square).sort())
  const axis = async (name, expected) => {
    await part(name).click()
    await page.locator('.sq.goal[data-square="d7"]').waitFor()
    assert.deepEqual(await highlights('goal'), ['d7'])
    // The intersection may be styled exclusively as the goal.
    const lit = [...new Set([...(await highlights('axis')), 'd7'])].sort()
    assert.deepEqual(lit, expected)
  }
  await part('R').click()
  await axis(
    'd',
    Array.from('12345678', (n) => 'd' + n),
  )
  assert.equal(await page.locator('.sq.selected').count(), 0)
  await shot('rook-column')
  await axis(
    '7',
    Array.from('abcdefgh', (c) => c + '7'),
  )
  await click('Show me d7')
  assert.equal((await highlights('axis')).length, 15)
  await shot('rook-address')
  await sq('d4').click()
  await see('Click the gold square.')
  assert.deepEqual(await highlights('selected'), ['d4'])
  assert.deepEqual(await highlights('goal'), ['d7'])
  await shot('rook-selected')
  await sq('d4').press('Escape')
  assert.equal(await page.locator('.sq.selected').count(), 0)
  console.log('Rook guide, top navigation, Rd7 highlights and removed speech controls passed')
}
try {
  await page.locator('.intro-shell,.quick-start,.owl-lesson').first().waitFor()
  if (await page.locator('.intro-shell').count()) await click('Skip intro')
  await page.locator('.quick-start,.owl-lesson').first().waitFor()
  if (await page.locator('.quick-start').count()) await click('Start lesson')
  await see('Meet the rook')
  const info = await page.evaluate(() => window.bw.info())
  assert.equal(path.basename(info.data), id)
  const session = await page.context().newCDPSession(page)
  const size = async (w, h, s = 1) => {
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: w,
      height: h,
      deviceScaleFactor: s,
      mobile: false,
    })
    await page.waitForTimeout(170)
  }
  async function bounds() {
    const dim = await page.evaluate(() => {
      const box = document.querySelector('.board').getBoundingClientRect()
      return {
        w: box.width,
        h: box.height,
        b: box.bottom,
        window: innerHeight,
        overflow: [...document.querySelectorAll('main,.pane,.left,.workspace,.tools')]
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.className),
        images: [...document.images].every((i) => i.naturalWidth > 0),
      }
    })
    console.log(dim)
    assert(Math.abs(dim.w - dim.h) < 1 && dim.w > 265 && dim.b <= dim.window)
    assert(dim.images && !dim.overflow.length)
  }
  for (const [w, h, s] of [
    [1366, 768, 1],
    [1920, 1080, 1],
    [1093, 614, 1.25],
    [911, 512, 1.5],
    [1440, 853, 2],
    [810, 503, 1],
  ]) {
    await size(w, h, s)
    await bounds()
    await shot('scale' + w)
  }
  await size(1366, 768)
  await rookGuide()
  await click('Today')
  await see('25-minute plan')
  await shot('today')
  await click('10 min')
  await see('10-minute plan')
  await click('45 min')
  await see('45-minute plan')
  await click('Start routine')
  await page.waitForTimeout(1400)
  await click('Pause routine')
  assert((await saved()).timer.sec > 0)
  await click('Resume routine')
  await click('Clear timer')
  await click('Calculation')
  await click('Quiet plans')
  for (const [u, v] of [
    ['e1g1', 'g8f6'],
    ['c2c3', 'g8f6'],
  ]) {
    for (const x of [u, v]) {
      await sq(x.slice(0, 2)).click()
      await sq(x.slice(2)).click()
    }
    await page.getByLabel('Plan', { exact: true }).fill('Make room for a central break')
    await click('Save candidate')
  }
  await click('B')
  await click('Check both replies locally')
  await see('You chose B')
  await shot('plans')
  await click('Return to drills')
  await click('Today')
  await click('Day 7')
  await see('rematch')
  await click('Day 1')
  await click('Follow a diagonal')
  await see('Follow a diagonal')
  await click('Today')
  await click('Meet the rook')
  await sq('d4').focus()
  for (const k of ['Enter', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter']) await page.keyboard.press(k)
  await see('You played Rd7')
  await page
    .locator('.lesson-options button')
    .filter({ hasText: 'Only its first move can go that far.' })
    .click()
  await see('Look again')
  await see('d5 and d6')
  await shot('lesson-again')
  await page.keyboard.press('2')
  await see('That’s right!')
  await shot('lesson-right')
  await click('Ask about this position')
  await see('Your rook guards row 7.')
  assert.equal(await page.locator('.coach .answer-pin').count(), 0)
  assert.equal(await page.locator('.board .answer-pin').count(), 3)
  assert(!/FEN |JSON|OneDrive|ChatGPT|Codex|[.]json/.test(await page.locator('.pane').innerText()))
  assert(!fs.existsSync(info.coach))
  for (const [w, h, s] of [
    [1366, 768, 1],
    [1920, 1080, 1],
    [911, 512, 1.5],
    [1440, 853, 2],
    [810, 503, 1],
  ]) {
    await size(w, h, s)
    await bounds()
    await shot('coach' + w)
  }
  await size(1366, 768)
  await click('Watch last move')
  await sq('d4').locator('img').waitFor()
  await sq('d7').locator('img').waitFor()
  await page.locator('.board:not(.watching)').waitFor()
  assert.equal(await page.locator('.board .answer-pin').count(), 3)
  assert.equal(await button('Listen').count(), 0)
  await button('Lesson sounds on').waitFor()
  await click('Hint')
  await see('Trace the rook')
  await sq('g7').click()
  await page.locator('.challenge .verdict.again').waitFor()
  assert((await page.locator('.challenge .verdict').innerText()).includes('g7'))
  await sq('g8').locator('img').waitFor()
  await shot('coach-again')
  await page.keyboard.press('3')
  await see('You found it!')
  await shot('coach-right')
  await click('Play it on the board')
  await sq('h8').locator('img').waitFor()
  await click('Restore original position')
  await sq('g8').locator('img').waitFor()
  await sq('f8').click()
  await see('f8 also works')
  await click('Play it on the board')
  await click('Restore original position')
  await click('What does Rd7 mean?')
  await see('R means rook')
  await click('d')
  assert.equal(await page.locator('.board .square-trace').count(), 8)
  await shot('coach-notation')
  await click('7')
  assert.equal(await page.locator('.board .square-trace').count(), 8)
  const typeQuestion = async (q) => {
    await page.getByLabel('Ask a chess question').fill(q)
    await page.getByLabel('Ask a chess question').press('Enter')
  }
  await typeQuestion('Why can’t the black king go to g7?')
  await page.locator('.coach-answer').filter({ hasText: 'g7' }).waitFor()
  await shot('coach-why')
  await typeQuestion('What if Kf8?')
  await click('Play it on the board')
  await sq('f8').locator('img').waitFor()
  await click('Restore original position')
  await click('Try a move')
  await sq('g8').click()
  await sq('g7').click()
  await page.locator('.coach-answer').filter({ hasText: 'g7' }).waitFor()
  await click('Restore original position')
  await click('Share')
  await shot('optional-share')
  assert(!/FEN |JSON|OneDrive|[.]json/.test(await page.locator('.pane').innerText()))
  console.log(
    'Answered Rd7 immediately. Verified lesson and coach feedback, numbered squares, digit shortcuts, effect control, legal preview, illegal diagnosis, private default and optional share.',
  )
  await see('Copy for ChatGPT')
  await page.locator('summary').filter({ hasText: 'Include context' }).click()
  await page.getByLabel('Study and moves').check()
  await page.getByRole('checkbox', { name: 'Previous move' }).check()
  await page.locator('textarea').first().fill('How did the rook move? contact@example.org')
  await click('Copy for ChatGPT')
  await see('Copied.')
  const clip = fs.readFileSync(path.join(info.data, 'clipboard.txt'), 'utf8')
  assert(clip.includes('d4d7') && !clip.includes('@') && clip.includes('Black to move'))
  const openCodex = () => page.getByText('Local Codex', { exact: true }).first().click()
  await openCodex()
  await click('Save for local Codex')
  await see('Copy Codex request')
  const s = JSON.parse(fs.readFileSync(info.coach, 'utf8'))
  const b = new Chess(s.startingFen)
  b.move('d4d7')
  assert.equal(s.fen, b.fen())
  await click('Copy Codex request')
  await page.waitForTimeout(130)
  assert(fs.readFileSync(path.join(info.data, 'clipboard.txt'), 'utf8').includes(info.coach))
  const response = {
    schemaVersion: 1,
    snapshotId: s.snapshotId,
    fen: s.fen,
    explanation: 'Look across the seventh rank.',
    exercise: 'Trace a clear file.',
    variations: [{ label: 'Black steps aside', moves: ['g8f8', 'd7d4'] }],
  }
  const send = (o) => fs.writeFileSync(path.join(path.dirname(info.coach), 'reply.json'), JSON.stringify(o))
  send({ ...response, snapshotId: crypto.randomUUID() })
  await click('Load coach reply')
  await see('Stale reply')
  send({ ...response, variations: [{ label: 'Invalid', moves: ['g8g5'] }] })
  await click('Load coach reply')
  await page.waitForTimeout(170)
  assert.equal(await button('Reply').count(), 0)
  send(response)
  await click('Load coach reply')
  await see('Look across the seventh')
  await click('Study · Black steps aside')
  await click('Step forward')
  await sq('f8').locator('img').waitFor()
  await shot('reply')
  await click('Restore original position')
  await click('More questions')
  await click('Show a verified line')
  await see('sampled Stockfish')
  await click('More questions')
  await click('What is hanging?')
  await click('More questions')
  await click('What is my opponent threatening?')
  await click('Share')
  await openCodex()
  await page.getByText('Paste a reply', { exact: true }).first().click()
  await page.getByLabel('Paste a coach reply').fill(JSON.stringify(response))
  await click('Load coach reply')
  await see('Look across the seventh')
  await click('Share')
  await openCodex()
  await click('Delete snapshot')
  await click('Confirm deletion of latest.json')
  await see('Deleted latest.json')
  assert(!fs.existsSync(info.coach))
  await click('Return to study')
  await see('You played Rd7')
  await see('That’s right!')
  assert.deepEqual((await saved()).train.learn.moves, ['d4d7'])
  console.log('Coach clipboard, file, ID, illegal line, paste, SAN, local engine and restored game passed')
  await click('Progress')
  await see('Learning')
  await shot('progress')
  await click('Settings')
  await shot('settings-new')
  await page.getByLabel('Appearance').selectOption('dark')
  await page.getByLabel('Board palette').selectOption('slate')
  await page.getByLabel('Reduce motion').check()
  await shot('settings-dark')
  await click('Save backup')
  await see('Backup saved')
  await click('Learn')
  await page.getByText('Backup saved.', { exact: true }).first().waitFor({ state: 'hidden', timeout: 10000 })
  await shot('dark')
  await bounds()
  await click('Ask about this position')
  await typeQuestion('2')
  await see('Try again')
  await shot('coach-dark-again')
  await typeQuestion('f8')
  await see('f8 also works')
  await shot('coach-dark-right')
  await bounds()
  await click('Return to study')
  await click('Settings')
  await click('Clear learning data')
  await click('Cancel')
  await click('Clear learning data')
  await click('Clear data and restart')
  await click('Skip intro')
  await page.locator('.quick-start').waitFor()
  await click('Start lesson')
  await see('Your first move')
  assert.equal(Object.keys((await saved()).done).length, 0)
  await click('Settings')
  await click('Preview backup')
  await see('Backup contains')
  await click('Confirm restore')
  await see('Restored your training record')
  assert((await saved()).done['c01-l01'].independent)
  assert.equal((await saved()).prefs.dark, true)
  console.log('Routines, keyboard moves, theme, backup preview, reset, restore passed')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors, (await page.locator('body').innerText()).slice(-1400))
  await shot('failure')
  throw e
} finally {
  await app.close()
}
