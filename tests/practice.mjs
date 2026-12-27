// Drive only the isolated Electron window. No sessions or data from the real profile.
import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Chess } from 'chess.js'

const problems = JSON.parse(fs.readFileSync(new URL('../content/puzzles.json', import.meta.url)))
const kh7 = JSON.parse(fs.readFileSync(new URL('../content/kh7.json', import.meta.url)))
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined
const id = 'practice_' + Date.now(),
  out = path.resolve(import.meta.dirname, '../test-results', id)
fs.mkdirSync(out, { recursive: true })
console.log('Screenshots in', path.join('test-results', id))
let app, page
const problemsSeen = []
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const square = (s) => page.locator('[data-square="' + s + '"]')
const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
const shot = async (n) => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(out, n + '.png'), scale: 'css', animations: 'disabled' })
}
const saved = () => page.evaluate(() => window.bw.load())
const pieces = () =>
  page
    .locator('[data-square] img')
    .evaluateAll((images) =>
      images.map((im) => im.parentElement.dataset.square + ' ' + im.getAttribute('src')).sort(),
    )
async function move(u) {
  await square(u.slice(0, 2)).click()
  await square(u.slice(2, 4)).click()
  if (u[4]) {
    const picker = page.getByRole('dialog')
    assert.equal(await picker.getByRole('button').count(), 5)
    await picker
      .getByRole('button', { name: { q: 'queen', n: 'knight', b: 'bishop', r: 'rook' }[u[4]], exact: true })
      .click()
  }
}
async function filter(rating, side, theme = '', queue = '') {
  await click('Filters')
  await page.locator('.pane select').nth(0).selectOption(queue)
  await page.locator('.pane select').nth(1).selectOption(theme)
  await page.locator('.pane select').nth(3).selectOption(side)
  await page.getByLabel('Min difficulty').fill(String(rating))
  await page.getByLabel('Max difficulty').fill(String(rating))
  await click('Start practice')
  await see('Difficulty ' + rating)
}
function alternate(fen, move) {
  const b = new Chess(fen)
  return b.moves({ verbose: true }).find((m) => m.lan !== move && !m.san.endsWith('#') && !m.promotion).lan
}

try {
  app = await electron.launch({
    executablePath,
    args: [...(!executablePath ? ['.'] : []), '--bw-test=' + id, '--bw-dialog-fixtures', '--mute-audio'],
    timeout: 20000,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => problemsSeen.push(e.message))
  page.on('request', (r) => {
    if (!/^(file:|data:)/.test(r.url())) problemsSeen.push(r.url())
  })
  await click('Skip intro')
  await click('Start lesson')
  await page.waitForSelector('[data-square]')
  const profile = (await page.evaluate(() => window.bw.info())).data
  assert.equal(path.basename(profile), id)
  await see('Meet the rook')
  await click('Go to move')
  await click('Hint')
  await click('Which piece?')
  await click('Show arrow')
  await click('Reveal move')
  await move('d4d7')
  await see('You played Rd7')
  const first = await saved()
  assert.equal(first.done['c01-l01'].independent, false)
  assert.equal(first.attempts.at(-1).outcome, 'revealed')
  await click('Try another rook')
  await move('b3f3')
  await see('Solved independently')
  assert.equal((await saved()).done['c01-l02'].independent, true)
  console.log('Reveal stays practice. Fresh rook test independently completed.')

  await click('Puzzles')
  await filter(480, 'w')
  const a = problems.find((p) => p.id === '01ZHj')
  assert.equal((await saved()).train.puzzles.id, a.id)
  assert(!(await page.locator('.pane').innerText()).includes('Kingside Attack'))
  await move(a.moves[0])
  await see('Independent solve')
  const answer = (await saved()).attempts.at(-1)
  assert.equal(answer.outcome, 'independent')
  assert.equal(answer.due - answer.at, 90 * 60000)
  await filter(488, 'w')
  const b = problems.find((p) => p.id === '03PJo')
  await move(alternate(b.fen, b.moves[0]))
  await see('Legal, outside this line')
  assert.equal((await saved()).attempts.at(-1).outcome, 'incorrect')
  await click('Retry as practice')
  await move(b.moves[0])
  await see('Practice recorded')
  assert.equal((await saved()).attempts.filter((x) => x.id === b.id && x.outcome === 'independent').length, 0)
  await filter(954, 'b', 'underPromotion')
  await move('g2g1n')
  await see('Predict the reply')
  await see('Continue your idea')
  assert.deepEqual((await saved()).train.puzzles.moves, ['g2g1n', 'e2f2'])
  await move('g1f3')
  await see('Independent solve')
  await shot('underpromotion')
  // Advance the test window's calendar only, without changing Windows time.
  await page.clock.setFixedTime(new Date(answer.due + 1000))
  await filter(480, 'w', '', 'Due now')
  await move(a.moves[0])
  await see('Independent solve')
  const recalled = (await saved()).attempts.at(-1)
  assert.equal(recalled.review, true)
  assert.equal(recalled.level, 1)
  assert.equal(recalled.id, a.id)
  await page.clock.setFixedTime(new Date())
  console.log(
    'White mate, incorrect candidate, retry, Black underpromotion with automatic reply and scheduling passed.',
  )

  await click('Think Ahead')
  await page.getByLabel('My decisions').selectOption('10')
  await page.getByLabel('Mode', { exact: true }).selectOption('frozen')
  const drill = problems.find((p) => p.id === '0DIPb')
  await page.locator('.pane select').nth(2).selectOption(drill.id)
  const start = await pieces()
  await move(alternate(drill.fen, drill.moves[0]))
  await click('Undo half-move')
  assert.deepEqual((await saved()).train.lab.moves, [])
  for (const [j, u] of drill.moves.entries()) {
    await move(u)
    assert.deepEqual(await pieces(), start, 'Frozen board changed at ply ' + (j + 1))
    if (j === 8) await shot('frozen')
  }
  await see('Evaluate the result')
  assert.equal(await button('Submit prediction').isDisabled(), true)
  await click('Black')
  await click('Submit prediction')
  await see('10 of 10 unaided')
  const full = await saved()
  assert.equal(full.lab.at(-1).correct, 10)
  assert.deepEqual(full.train.lab.moves, drill.moves)
  assert.notDeepEqual(await pieces(), start)
  await shot('ten-decisions')
  await page.getByLabel('Mode', { exact: true }).selectOption('guided')
  await move(alternate(drill.fen, drill.moves[0]))
  await click('Unsure')
  await click('Submit prediction')
  await see('First difference at half-move 1')
  assert.equal((await saved()).lab.at(-1).correct, 0)
  await see('Best reply found')
  await click('Play through the reply')
  await page.locator('.review-tabs').waitFor()
  assert.equal((await saved()).review.cursor, 1)
  console.log(
    'Frozen correction, nineteen plies unchanged until submit, 10/10, first divergence, reply and branch passed.',
  )

  await click('King’s escape')
  for (const index of [2, 1, 0]) {
    const route = kh7.branches[index]
    await page.locator('.pane select').nth(0).selectOption(String(index))
    for (let j = 0; j < route.moves.length; j++) {
      await click('Show move')
      if (index === 2 && j === 2) {
        await see('Qxb8 would leave')
        assert((await page.locator('.arrows g').count()) > 0)
        await shot('countercheck')
      }
    }
    await see('Test every escape')
    assert.deepEqual((await saved()).train.study.moves, route.moves)
    const b = new Chess(kh7.fen)
    for (const u of route.moves) b.move(u)
    assert(b.isCheckmate())
    const k = b.findPiece({ type: 'k', color: 'w' })[0]
    for (let df = -1; df <= 1; df++)
      for (let dy = -1; dy <= 1; dy++) {
        const s = String.fromCharCode(k.charCodeAt(0) + df) + (+k[1] + dy)
        if (s === k || !/^[a-h][1-8]$/.test(s)) continue
        await square(s).click()
        const text = await page.locator('.pane').getByRole('status').innerText()
        assert(text.includes(s) && /covered|occupies/.test(text), text)
      }
    await shot('mate-' + index)
  }
  await page.locator('.pane select').nth(1).selectOption('black')
  await move('d6d8')
  await see('What would White play?')
  await page.locator('.pane select').nth(1).selectOption('white')
  await click('Show move')
  await move('h8h7')
  assert.deepEqual((await saved()).train.study.moves, ['d6d8', 'h8h7'])
  await page.locator('.pane select').nth(1).selectOption('explore')
  await move('d6d8')
  await move('e8d8')
  assert.deepEqual((await saved()).train.study.moves, ['d6d8', 'e8d8'])
  console.log(
    'Kh7 three mates, all adjacent king destinations, h-file countercheck, Black, White and exploration passed.',
  )

  // A disposable personal exercise has three different immediate mates.
  // Seed it through the test profile so the UI can try one absent from the stored line.
  const retry = {
    id: 'test-alt',
    fen: '7k/8/5KQ1/8/8/8/8/R7 w - - 0 1',
    moves: ['g6g7'],
    themes: ['personal'],
  }
  const data = await saved()
  await page.evaluate(
    ({ data, retry }) =>
      window.bw.save({
        ...data,
        page: 'puzzles',
        retries: [retry],
        train: { ...data.train, puzzles: { id: retry.id } },
      }),
    { data, retry },
  )
  await page.reload()
  await see('Personal retry')
  await move('a1a8')
  await see('Another mate!')
  const route = (path) => page.locator('.route[data-move="' + path + '"]')
  await route('a1a8').waitFor()
  await route('a8h8').waitFor()
  assert.equal(await route('g6g7').count(), 0)
  await click('Why this move worked')
  await route('a8h8').waitFor()
  await click('Show my move')
  await route('a1a8').waitFor()
  await click('Start')
  assert.equal(await page.locator('.route').count(), 0)
  await click('Latest')
  await route('a1a8').waitFor()
  assert.equal((await saved()).attempts.at(-1).outcome, 'independent')
  assert.deepEqual(problemsSeen, [])
  console.log('Accepted alternate mate. No external requests or uncaught renderer errors.')
} catch (e) {
  if (page && !page.isClosed()) {
    console.log((await page.locator('body').innerText()).slice(0, 1800), problemsSeen)
    await shot('failure')
  }
  throw e
} finally {
  if (app) await app.close()
}
