// Use the real offline engine and a disposable profile. No manual reviews or
// bookmarks should be needed before Today notices a pattern.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { devices, webkit } from 'playwright'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
const bank = (name) => JSON.parse(readFileSync(new URL('../content/' + name + '.json', import.meta.url)))
const games = [1, 0].map((daysAgo) => ({
  id: randomUUID(),
  at: Date.now() - daysAgo * 86400000,
  fen: DEFAULT_POSITION,
  moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
  times: [1100, 1200, 1300, 1400],
  base: 0,
  inc: 0,
  side: 'w',
  mode: 'friendly',
  level: 'Easy',
  autoFlip: false,
  reason: 'Checkmate',
  result: '0-1',
}))

const browser = await webkit.launch()
const page = await browser.newPage({
  ...devices['iPhone SE'],
  viewport: { width: 320, height: 568 },
  reducedMotion: 'reduce',
})
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.setDefaultTimeout(25000)
const load = () => page.evaluate(() => window.bw.load())
const tap = (name, root = page) => root.getByRole('button', { name, exact: true }).tap()
const focus = page.locator('.owl-focus[data-topic="kingSafety"]')
const arrows = () =>
  page.locator('.board .route[data-move]').evaluateAll((nodes) => nodes.map((el) => el.dataset.move))

async function checkFocus() {
  await focus.waitFor()
  await page.waitForFunction(() => {
    const card = document.querySelector('.owl-focus[data-topic="kingSafety"]')
    return card && (card.dataset.hits === '2' || /2 of 2 games/.test(card.innerText))
  })
  await page.waitForFunction(async () => (await window.bw.load()).owlMemory?.games.length === 2)
  const { owlMemory } = await load()
  assert.equal(new Set(owlMemory.games.map((g) => g.id)).size, 2)
  for (const game of owlMemory.games) assert(game.topics.includes('kingSafety'))
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  // The first row used to collapse at large text settings, pushing the
  // Challenge room image over the controls and hiding the lesson below.
  assert(
    await focus.evaluate((card) => {
      const lesson = document.querySelector('.today-lesson')
      const start = lesson.querySelector('button').getBoundingClientRect()
      const row = lesson.getBoundingClientRect()
      return (
        card.scrollHeight <= card.clientHeight + 1 &&
        card.getBoundingClientRect().bottom <= row.top &&
        start.height > 0 &&
        start.top >= row.top &&
        start.bottom <= row.bottom
      )
    }),
    'Today cards should fit their controls without overlapping',
  )
}

try {
  await page.goto(new URL('?offline=1', base).href)
  await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 90000 })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await tap('Skip intro')
  await page.waitForFunction(async () => (await window.bw.load())?.introSeen)
  const profile = await load()
  await page.evaluate((p) => window.bw.save(p), {
    ...profile,
    prefs: { ...profile.prefs, dark: true, size: 130 },
    page: 'play',
    guideOpen: false,
    guideSeen: true,
    game: games[1],
    games,
  })
  await page.reload()
  await tap('Today')
  await checkFocus()

  await tap('Why this?', focus)
  await focus.getByText(/Each gold mark/).waitFor()
  await tap('Why this?', focus)
  await tap('Retry my move', focus)
  await page.locator('.pattern-retry[data-phase="retry"]').waitFor()
  assert.deepEqual(await arrows(), [])
  await tap('Hint')
  const from = await page.locator('[data-square].hint').getAttribute('data-square')
  assert.deepEqual(await arrows(), [])
  await tap('Show move')
  const [suggestion] = await arrows()
  assert(suggestion?.startsWith(from))
  assert.notEqual(suggestion, 'g2g4')
  const board = new Chess()
  for (const move of ['f2f3', 'e7e5', suggestion]) board.move(move)
  const to = suggestion.slice(2, 4)
  for (const square of [from, to]) await page.locator('[data-square="' + square + '"]').tap()
  await page.locator('.pattern-retry[data-phase="solved"]').waitFor()
  assert.deepEqual(await arrows(), [suggestion])
  await tap('Original')
  assert.deepEqual(await arrows(), ['g2g4'])
  await tap('Your retry')
  assert.deepEqual(await arrows(), [suggestion])
  await page.waitForFunction(async () => (await window.bw.load()).owlMemory.reps.length === 1)
  const solved = await load()
  assert.equal(solved.owlMemory.reps[0].solo, false)
  assert.equal(solved.owlMemory.reps[0].topic, 'kingSafety')
  assert.deepEqual(solved.games, games)
  assert.deepEqual(solved.game, games[1])

  await tap('Back to Today')
  await checkFocus()
  await page.reload()
  await checkFocus()
  assert.deepEqual((await load()).owlMemory, solved.owlMemory, 'Reopening Today must not double-count games')

  // Two games reached the same board. Correcting it alone upgrades one
  // assisted exercise without filling both slots in the mastery meter.
  await tap('Retry my move', focus)
  await page.locator('.pattern-retry[data-phase="retry"]').waitFor()
  for (const square of [from, to]) await page.locator('[data-square="' + square + '"]').tap()
  await page.locator('.pattern-retry[data-phase="solved"]').waitFor()
  await page.waitForFunction(async () => (await window.bw.load()).owlMemory.reps[0].solo)
  await tap('Back to Today')
  await checkFocus()
  const independent = await load()
  assert.equal(independent.owlMemory.reps.length, 1)
  assert.equal(independent.owlMemory.reps[0].id, solved.owlMemory.reps[0].id)
  const suggestedTitle = await focus.locator('.focus-learn small').innerText()
  await tap('Start lesson', focus)
  await page.waitForFunction(async () => {
    const p = await window.bw.load()
    return p.page === 'learn' && p.train.learn?.id
  })
  const lesson = (await load()).train.learn.id
  assert(['c05-l03', 'c09-l03', 'c02-l02', 'c02-l03'].includes(lesson), 'Expected a king safety lesson')
  await page.getByRole('heading', { name: suggestedTitle, exact: true, level: 1 }).waitFor()
  await tap('Today')
  await checkFocus()
  await tap('Fresh puzzle', focus)
  await page.waitForFunction(async () => {
    const p = await window.bw.load()
    return p.page === 'puzzles' && !p.arenaOpen && p.train.puzzles?.id
  })
  const saved = await load()
  const puzzle = [...bank('puzzles'), ...bank('variety')].find((item) => item.id === saved.train.puzzles.id)
  assert(puzzle?.themes.includes('defensiveMove'))
  assert(new Chess(puzzle.fen).isCheck(), 'The recommended puzzle should start with the learner in check')
  await page.locator('.board [data-square].checked').waitFor()
  assert.deepEqual(saved.games, games)
  assert.deepEqual(saved.owlMemory, independent.owlMemory)
  assert.deepEqual(errors, [])
  console.log(
    'PASS WebKit 320px offline Today, recurring games, assisted and solo retries, matching lesson and puzzle',
  )
} catch (error) {
  console.error(errors, (await page.locator('main').innerText()).slice(0, 700))
  throw error
} finally {
  await browser.close()
}
