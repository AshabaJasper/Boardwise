// Two independent profiles. Only the local preview is allowed onto the network.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium, devices, webkit } from 'playwright'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
assert(['127.0.0.1', 'localhost'].includes(base.hostname))
const endpoint = 'https://boardwise-progress.vercel.app/api/sync'
const code = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const auth =
  'Bearer ' +
  createHash('sha256')
    .update('Boardwise/access/v1/' + code)
    .digest('hex')
const button = (page, name) => page.getByRole('button', { name, exact: true }).first()
const dialog = (page) => page.getByRole('dialog', { name: 'Sync progress' })
const square = (page, s) => page.locator('[data-square="' + s + '"]')
const errors = []
let version = '',
  data,
  conflict = false

async function published(previous) {
  for (let i = 0; i < 200; ++i) {
    if (version !== previous) return version
    await wait(100)
  }
  assert.fail('No automatic upload after progress changed')
}

async function device(browser, options) {
  const context = await browser.newContext({ ...options, serviceWorkers: 'block' })
  const client = { calls: 0, offline: false }
  await context.route('**/*', async (route, request) => {
    if (new URL(request.url()).origin === base.origin) return route.continue()
    if (request.url() !== endpoint) {
      errors.push('Unexpected external request to ' + new URL(request.url()).origin)
      return route.abort()
    }
    if (client.offline) return route.abort('internetdisconnected')
    const headers = {
      'access-control-allow-origin': base.origin,
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': 'content-type, authorization',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    client.calls++
    assert.equal(request.method(), 'POST')
    if (request.headers().authorization !== auth) return route.fulfill({ headers, status: 401, json: {} })
    assert(!request.postData().includes(code))
    assert(!request.postData().includes('c01-l01'))
    const body = request.postDataJSON()
    if (body.op === 'read') {
      return route.fulfill({ headers, json: { version, data: body.version === version ? undefined : data } })
    }
    assert.equal(body.op, 'write')
    assert.match(body.data, /^[A-Za-z0-9+/]{40,}={0,2}$/)
    if (body.version !== version || conflict) {
      conflict = false
      return route.fulfill({ headers, status: 409, json: { version } })
    }
    data = body.data
    version = createHash('sha256').update(data).digest('hex')
    return route.fulfill({ headers, json: { version } })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  return { page, client }
}

const desktop = await chromium.launch()
let mobile
try {
  mobile = await webkit.launch()
  const { page: laptop, client: a } = await device(desktop, { viewport: { width: 1366, height: 850 } })
  const { page: phone, client: b } = await device(mobile, devices['iPhone 14'])
  await laptop.goto(base.href)
  await button(laptop, 'Skip intro').click()
  await button(laptop, 'Start lesson').click()
  await square(laptop, 'd5').waitFor()
  // The laptop has noticed a repeated mistake. Only the topics and practice
  // history should be needed to personalise the paired phone's Today page.
  const now = Date.now()
  const owlMemory = {
    games: [
      { id: 'local-a', at: now - 3000, topics: ['kingSafety'] },
      { id: 'local-b', at: now - 2000, topics: ['kingSafety'] },
    ],
    reps: [{ id: 'repeat-a', at: now - 1000, topic: 'kingSafety', solo: false }],
  }
  await laptop.waitForFunction(async () => (await window.bw.load())?.train.learn?.id === 'c01-l01')
  await laptop.evaluate(async (owlMemory) => {
    await window.bw.save({ ...(await window.bw.load()), owlMemory })
  }, owlMemory)
  await laptop.reload()
  await square(laptop, 'd5').waitFor()
  await button(laptop, 'Settings').click()
  await laptop.locator('#appearance').selectOption('dark')
  await button(laptop, 'Link this device').click()
  const input = dialog(laptop).getByLabel('Private code')
  await input.fill('Z'.repeat(32))
  assert.equal(a.calls, 0)
  await button(laptop, 'Connect').click()
  await dialog(laptop).getByRole('alert').waitFor()
  assert.equal(version, '')
  await input.fill(code.match(/.{4}/g).join(' ').toLowerCase())
  await button(laptop, 'Connect').click()
  await dialog(laptop).waitFor({ state: 'hidden' })
  const first = await published('')
  await button(laptop, 'Learn').click()
  await square(laptop, 'd5').click()
  await laptop.getByText('You found it!').first().waitFor()
  await published(first)

  // A scanned QR link requires confirmation, then opens the exact unfinished question.
  await phone.goto(base.href + '#pair=' + code)
  await dialog(phone).waitFor()
  assert.equal(new URL(phone.url()).hash, '')
  assert.equal(b.calls, 0)
  await button(phone, 'Connect').tap()
  await phone.getByText('You found it!').first().waitFor()
  const saved = await phone.evaluate(() => window.bw.load())
  assert.equal(saved.train.learn.spot, 'd5')
  assert.equal(saved.prefs.dark, false)
  assert.deepEqual(saved.owlMemory, owlMemory)
  assert.deepEqual(saved.games, [])
  assert(!JSON.stringify(saved).includes(code), 'A backup must never include the pairing secret')

  // Play while disconnected, then retry a stale write on reconnect without user action.
  b.offline = true
  await phone.context().setOffline(true)
  const before = version
  await square(phone, 'd7').tap()
  await phone.getByText('You played Rd7').first().waitFor()
  await phone.waitForFunction(async () => !!(await window.bw.load())?.done?.['c01-l01'])
  assert.equal(version, before)
  // The laptop independently starts a puzzle while the phone's lesson is pending.
  await button(laptop, 'Puzzles').click()
  await button(laptop, 'Quick wins').click()
  await button(laptop, 'Learn').click()
  const concurrent = await published(before)
  conflict = true
  b.offline = false
  await phone.context().setOffline(false)
  await published(concurrent)
  assert(!conflict)
  await phone.waitForFunction(async () => (await window.bw.load())?.train.puzzles?.filter?.pack === 'quick')
  await laptop.evaluate(() => window.dispatchEvent(new Event('focus')))
  await laptop.getByText('You played Rd7').first().waitFor()
  await laptop.reload()
  await square(laptop, 'd7').waitFor()
  const resumed = await laptop.evaluate(() => window.bw.load())
  assert.deepEqual(resumed.train.learn.moves, ['d4d7'])
  assert.equal(resumed.train.puzzles.filter.pack, 'quick')
  assert.equal(resumed.prefs.dark, true)
  assert.deepEqual(resumed.owlMemory, owlMemory)
  assert(resumed.done['c01-l01'])

  await button(phone, 'More').tap()
  await button(phone, 'Settings').tap()
  await button(phone, 'Turn off sync').tap()
  await button(phone, 'Turn off here').tap()
  await button(phone, 'Link this device').waitFor()
  const calls = b.calls
  await phone.reload()
  await button(phone, 'Link this device').waitFor()
  assert.equal(b.calls, calls)
  assert((await phone.evaluate(() => window.bw.load())).done['c01-l01'])
  assert.deepEqual(errors, [])
  console.log('PASS Chromium ↔ iPhone pairing, owl memory, lesson handoff, offline retry, conflict and disconnect')
} finally {
  await mobile?.close()
  await desktop.close()
}
