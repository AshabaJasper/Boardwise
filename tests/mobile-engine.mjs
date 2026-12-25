// Also callable from the phone suite after disabling network access.
import { chromium, webkit, devices } from 'playwright'
import { DEFAULT_POSITION } from 'chess.js'
import { replay } from '../desktop/position.cjs'
import assert from 'node:assert/strict'

export async function checkMobileEngine(page) {
  await page.waitForFunction(() => typeof window.bw?.search === 'function')
  const input = { id: 'test', fen: DEFAULT_POSITION, moves: [], depth: 8, ms: 900, skill: 20 }
  const ask = (options) => page.evaluate((args) => window.bw.search(args), { ...input, ...options })
  for (const options of [
    { depth: 0 },
    { skill: 21 },
    { ms: -1 },
    { fen: DEFAULT_POSITION + '\nquit' },
    { moves: ['e2e5'] },
    { searchmoves: 'e2e4\nquit' },
  ])
    await assert.rejects(ask(options))
  const cancelled = await page.evaluate(async (args) => {
    const result = window.bw.search(args).then(
      () => 'unexpected result',
      (e) => e.message,
    )
    await window.bw.cancel(args.id)
    return result
  }, input)
  assert.match(cancelled, /cancelled/)
  const constrained = await ask({ moves: ['e2e4'], searchmoves: 'c7c5' })
  assert.equal(constrained.best, 'c7c5')
  assert.equal(constrained.pv[0], constrained.best)
  assert(Number.isInteger(constrained.cp))
  replay(DEFAULT_POSITION, ['e2e4', ...constrained.pv])
  const white = await ask({ fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1' })
  assert.equal(white.mate, 1)
  const black = await ask({ moves: ['f2f3', 'e7e5', 'g2g4'] })
  assert.equal(black.mate, -1)
  assert.equal(black.best, 'd8h4')
  const weak = await ask({ skill: 2, depth: 7, ms: 300 })
  assert.equal(weak.pv[0], weak.best)
  replay(DEFAULT_POSITION, weak.pv)
}

if (import.meta.main) {
  for (const [browserType, phone] of [
    [chromium, 'Pixel 7'],
    [webkit, 'iPhone 15'],
  ]) {
    const browser = await browserType.launch()
    try {
      const page = await browser.newPage(devices[phone])
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('requestfailed', (request) => {
        if (request.url().includes('/engine/')) errors.push(request.url())
      })
      const url = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
      url.searchParams.set('offline', '1')
      await page.goto(url.href)
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      await page.context().setOffline(true)
      await page.reload()
      await checkMobileEngine(page)
      assert.deepEqual(errors, [])
      console.log(
        browserType.name(),
        'passed offline phone Stockfish, cancellation, searchmoves, mate signs and skill tests',
      )
    } finally {
      await browser.close()
    }
  }
}
