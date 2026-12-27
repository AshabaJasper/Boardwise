// Distinct browser profiles, real moves and local Stockfish. Only the loopback
// preview can reach the network. The relay holds one opaque record in memory.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { Chess, DEFAULT_POSITION, SQUARES } from 'chess.js'
import { chromium, devices, webkit } from 'playwright'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
assert(['127.0.0.1', 'localhost'].includes(base.hostname))
const code = randomUUID().replaceAll('-', '').toUpperCase()
const note = 'Private laptop note ' + randomUUID()
const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
const button = (page, name) => page.getByRole('button', { name, exact: true }).first()
const square = (page, name) => page.locator('[data-square="' + name + '"]')
const load = (page) => page.evaluate(() => window.bw.load())
const errors = []
let version = '',
  data

async function device(browser, options) {
  const context = await browser.newContext({ ...options, serviceWorkers: 'block', reducedMotion: 'reduce' })
  await context.route('**/*', async (route, request) => {
    if (new URL(request.url()).origin === base.origin) return route.continue()
    if (request.url() !== 'https://boardwise-progress.vercel.app/api/sync') {
      errors.push('Unexpected external request to ' + new URL(request.url()).origin)
      return route.abort()
    }
    const headers = {
      'access-control-allow-origin': base.origin,
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': 'content-type, authorization',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const body = request.postDataJSON()
    if (body.op === 'read') {
      return route.fulfill({ headers, json: { version, data: body.version === version ? undefined : data } })
    }
    if (body.version !== version) return route.fulfill({ headers, status: 409, json: { version } })
    assert.equal(body.op, 'write')
    assert.match(body.data, /^[A-Za-z0-9+/]{40,}={0,2}$/)
    version = randomUUID()
    data = body.data
    return route.fulfill({ headers, json: { version } })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(25000)
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}

async function link(page) {
  await page.goto(base.href + '#pair=' + code)
  const dialog = page.getByRole('dialog', { name: 'Sync progress' })
  await button(dialog, 'Connect').click()
  await dialog.waitFor({ state: 'hidden' })
}

async function saved(page, check) {
  for (let i = 0; i < 200; i++) {
    const profile = await load(page)
    if (profile && check(profile)) return profile
    await wait(100)
  }
  assert.fail('Timed out waiting for saved progress: ' + check)
}

async function position(page, line) {
  const board = new Chess()
  for (const uci of line) board.move(uci)
  const pieces = await page
    .locator('.board [data-square]')
    .evaluateAll((squares) =>
      Object.fromEntries(
        squares.map((s) => [s.dataset.square, s.querySelector('img')?.src.split('/').at(-1) ?? null]),
      ),
    )
  for (const sq of SQUARES) {
    const piece = board.get(sq)
    assert.equal(pieces[sq], piece ? piece.color + piece.type + '.svg' : null, 'Wrong piece on ' + sq)
  }
}

const desktop = await chromium.launch()
let mobile
try {
  mobile = await webkit.launch()
  const laptop = await device(desktop, { viewport: { width: 1366, height: 850 } })
  const phone = await device(mobile, devices['iPhone 14'])
  await link(laptop)
  const first = version
  await button(laptop, 'Play').click()
  await button(laptop, 'Play my cousin').click()
  await laptop.getByRole('combobox', { name: 'Clock', exact: true }).selectOption('10+5')
  await button(laptop, 'Start game').click()
  for (const uci of moves) {
    await square(laptop, uci.slice(0, 2)).click()
    await square(laptop, uci.slice(2)).click()
  }
  await laptop.getByText('Black wins', { exact: true }).first().waitFor()
  await button(laptop, 'Today').click()
  await button(laptop, 'Retry my move').waitFor()
  const source = await saved(laptop, (p) => p.owlCache?.[0]?.points?.length)
  const game = source.games[0]
  assert.deepEqual(game.moves, moves)
  assert.equal(game.result, '0-1')
  assert.equal(game.base, 600000)
  assert.equal(game.inc, 5000)
  const finding = (p) =>
    p.owlCache?.find((c) => c.id === game.id)?.points.find((pt) => pt.topic === 'kingSafety')?.finding
  assert.equal(finding(source).move, moves[2])

  await button(laptop, 'Review').click()
  await button(laptop, 'Review last game').click()
  await button(laptop, 'Back to moves').click()
  await button(laptop, 'Notes').click()
  await laptop.getByLabel('Comment at this position').fill(note)
  await saved(laptop, (p) => Object.values(p.review?.notes || {}).includes(note))
  await button(laptop, 'Settings').click()
  await laptop.locator('.sync-panel [data-state="synced"]').waitFor()
  assert.notEqual(version, first, 'Playing the game must trigger an automatic upload')

  // Pair from Settings so we can inspect the transferred position before
  // opening Today or Review has any opportunity to analyse the game locally.
  const paused = {
    id: randomUUID(),
    at: Date.now(),
    fen: DEFAULT_POSITION,
    moves: ['d2d4', 'd7d5'],
    times: [970, 1600],
    base: 0,
    inc: 0,
    side: 'w',
    mode: 'friendly',
    level: 'Club',
    autoFlip: false,
    pending: 840,
  }
  await phone.goto(base.href)
  await button(phone, 'Skip intro').tap()
  const profile = await saved(phone, (p) => p.introSeen)
  await phone.evaluate((p) => window.bw.save(p), {
    ...profile,
    guideOpen: false,
    guideSeen: true,
    page: 'settings',
    game: paused,
  })
  await phone.reload()
  await button(phone, 'Link this device').waitFor()
  await link(phone)
  const copy = await saved(phone, (p) => p.games.length)
  assert.equal(copy.page, 'settings')
  assert.deepEqual(copy.game, paused)
  assert.equal(copy.games.length, 1)
  for (const key of [
    'id',
    'at',
    'fen',
    'moves',
    'times',
    'mode',
    'side',
    'autoFlip',
    'level',
    'base',
    'inc',
    'reason',
    'result',
  ])
    assert.deepEqual(copy.games[0][key], game[key], key)
  assert(!JSON.stringify(copy).includes(note))
  assert(!JSON.stringify(copy).includes(code))
  const turn = finding(copy)
  assert(turn, 'The analysed turn must arrive before opening either practice screen')
  assert.equal(turn.i, 2)
  for (const key of ['fen', 'move', 'side']) assert.equal(turn[key], finding(source)[key])
  assert.equal(turn.candidate.best, finding(source).candidate.best)
  assert.equal(turn.actual.pv[1], moves[3])

  await button(phone, 'More').tap()
  await button(phone, 'Review').tap()
  await button(phone, 'Review last game').tap()
  await phone.locator('.owl-review[data-phase="played"]').waitFor()
  const arrows = () =>
    phone.locator('.board .route[data-move]').evaluateAll((nodes) => nodes.map((el) => el.dataset.move))
  if (!(await arrows()).includes(moves[2])) await button(phone, 'Move 2').tap()
  await position(phone, moves.slice(0, 2))
  assert.deepEqual(await arrows(), [moves[2]])
  await button(phone, 'See the reply').tap()
  await position(phone, moves.slice(0, 3))
  assert.deepEqual(await arrows(), [moves[3]])
  await button(phone, 'Back to moves').tap()
  await button(phone, 'Files').tap()
  const games = phone.getByRole('combobox', { name: 'Finished games' })
  await games.waitFor()
  assert.deepEqual(
    await games.locator('option:enabled').evaluateAll((options) => options.map((o) => o.value)),
    [game.id],
  )
  await games.selectOption(game.id)
  await button(phone, 'Review with owl').waitFor()
  await button(phone, 'Today').tap()
  await button(phone, 'Retry my move').tap()
  await phone.locator('.pattern-retry[data-phase="retry"]').waitFor()
  await position(phone, moves.slice(0, 2))
  await square(phone, 'g2').tap()
  await square(phone, 'g3').tap()
  await phone.locator('.pattern-retry[data-phase="solved"]').waitFor()
  await position(phone, [...moves.slice(0, 2), 'g2g3'])
  const solved = await saved(phone, (p) => p.owlMemory?.reps?.[0]?.solo)
  assert.deepEqual(solved.game, paused)
  assert.deepEqual(solved.games, copy.games)
  assert.equal(solved.review.id, game.id)

  await button(phone, 'Back to Today').tap()
  await button(phone, 'More').tap()
  await button(phone, 'Settings').tap()
  await phone.locator('.sync-panel [data-state="synced"]').waitFor()
  await laptop.evaluate(() => window.dispatchEvent(new Event('focus')))
  const back = await saved(laptop, (p) => p.owlMemory?.reps?.length)
  assert.deepEqual(back.owlMemory.reps, solved.owlMemory.reps)
  assert.deepEqual(back.games, [game])
  assert(Object.values(back.review.notes).includes(note))
  assert(!JSON.stringify(back).includes(paused.id))
  assert.deepEqual(errors, [])
  console.log(
    'PASS laptop ↔ iPhone saved game, original position, exact retry, solo credit and private notes',
  )
} finally {
  await mobile?.close()
  await desktop.close()
}
