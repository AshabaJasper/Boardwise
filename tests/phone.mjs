// Run against the built preview or the published phone site. Always use disposable profiles.
import { chromium, webkit, devices } from 'playwright'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import fs from 'node:fs'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
const dir = process.env.BW_SCREENSHOTS
if (dir) fs.mkdirSync(dir, { recursive: true })
async function check(type, model, tag) {
  const browser = await type.launch()
  try {
    const context = await browser.newContext({
      ...devices[model],
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    })
    const errors = []
    await context.addInitScript(() => {
      window.proof = { animation: [], samples: [] }
      document.addEventListener('animationstart', (e) => window.proof.animation.push(e.animationName))
      if (!window.AudioBufferSourceNode) return
      const original = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const buffer = this.buffer
        window.proof.samples.push([buffer?.length, buffer?.sampleRate])
        window.soundContext = this.context
        return original.apply(this, args)
      }
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 250))
    })
    context.on('request', (req) => {
      if (/^https?:/.test(req.url()) && !req.url().startsWith(base.href))
        errors.push('External resource ' + req.url())
    })
    const saved = async (test) => {
      const limit = Date.now() + 20000
      do {
        const data = await page.evaluate(() => window.bw.load())
        if (test(data)) return data
        await page.waitForTimeout(100)
      } while (Date.now() < limit)
      throw Error('No saved state matching ' + test)
    }
    const button = (name) => page.getByRole('button', { name, exact: true }).first().tap()
    const tap = (sel) => page.locator(sel).first().tap()
    const square = (s) => tap('[data-square="' + s + '"]')
    const proof = async (name) => {
      await page.waitForTimeout(400)
      if (dir) await page.screenshot({ path: dir + '/' + tag + '-' + name + '.png' })
      assert.equal(await page.locator('vite-error-overlay').count(), 0)
      assert.equal(await page.getByText('Couldn’t open this view').count(), 0)
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth + 1 &&
            Array.from(document.images).every((im) => !im.complete || im.naturalWidth > 0),
        ),
        name,
      )
    }
    try {
      await page.goto(base.href + '?offline=1', { waitUntil: 'load' })
      assert.equal(await page.title(), 'Boardwise')
      assert.equal(new URL(page.url()).pathname, base.pathname)
      await page.getByRole('heading', { name: 'Find the rook' }).waitFor()
      await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 90000 })
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      assert(
        await page.evaluate(async () => {
          const url = document.querySelector('link[rel=manifest]').href
          const manifest = await (await fetch(url)).json()
          const home = new URL('./', location.href).href
          return (
            new URL(manifest.start_url, url).href === home &&
            new URL(manifest.scope, url).href === home &&
            manifest.display === 'standalone' &&
            manifest.icons.some((i) => i.purpose === 'maskable')
          )
        }),
      )
      await page.waitForTimeout(750)
      await proof('intro')
      await button('Option 2, White rook')
      await button('Option 3, Black pawn')
      await page.getByText('Learn the basics', { exact: true }).waitFor()
      const signals = await page.evaluate(() => ({ ...window.proof, state: window.soundContext?.state }))
      console.log(
        model,
        'Capture animation, samples, audio state',
        signals.animation.includes('take-slide'),
        signals.samples,
        signals.state,
      )
      assert(signals.animation.includes('take-slide'))
      if (
        type === webkit &&
        process.platform === 'win32' &&
        !(await page.evaluate(() => !!window.AudioContext))
      ) {
        console.log('Windows WebKit lacks Web Audio. Check iPhone sound in CI on macOS.')
      } else {
        assert(
          signals.samples.some(([length]) => length === 7607),
          'original capture sample',
        )
        assert.equal(signals.state, 'running')
      }
      await page.getByText('Learn the basics', { exact: true }).tap()
      await page.locator('[data-square="d4"]').waitFor()
      if (await page.getByText('Go to move', { exact: true }).isVisible())
        await page.getByText('Go to move', { exact: true }).tap()
      await proof('lesson')
      await square('d4')
      await square('d7')
      await saved((p) => p?.done?.['c01-l01'])
      await proof('reward')
      await context.setOffline(true)
      await page.goto(base.href, { waitUntil: 'load' })
      await page
        .getByText(/You played Rd7/)
        .first()
        .waitFor()
      await button('More')
      await proof('more')
      await tap('.nav-lab')
      await page.locator('.calc-tour').waitFor()
      await square('f7')
      await proof('fork')
      await square('g8')
      await square('d8')
      await page.waitForFunction(() => document.querySelectorAll('.calc-line .filled').length === 3)
      await tap('.nav-puzzles')
      await button('Quick wins')
      await saved((p) => p.train.puzzles?.filter?.pack === 'quick')
      await proof('puzzles')
      await tap('.nav-play')
      await button('Grandmaster')
      await proof('computer')
      await button('Start game')
      await page.locator('[data-square="e2"]').waitFor()
      await square('e2')
      await square('e4')
      const { game } = await saved((p) => p.game?.moves.length === 2)
      await proof('game')
      const history = page.locator('.history-toggle')
      assert.equal(await history.getAttribute('aria-expanded'), 'false')
      await button('History')
      await page.waitForFunction(() => document.querySelectorAll('.moveline button').length === 2)
      await button('History')
      assert.equal(game.level, 'Grandmaster')
      assert.equal(game.moves[0], 'e2e4')
      const board = new Chess(game.fen)
      for (const m of game.moves) board.move(m)
      assert.equal(board.turn(), 'w')
      await page.reload()
      await button('History')
      await page.waitForFunction(() => document.querySelectorAll('.moveline button').length === 2)
      await button('Start')
      await page.locator('[data-square="e2"][aria-label*="White pawn"]').waitFor()
      await button('Latest')
      await page.locator('[data-square="e4"][aria-label*="White pawn"]').waitFor()
      assert.deepEqual(errors, [])
      console.log(
        'PASS',
        model,
        'touch, capture animation, offline lesson, calculation, puzzle, engine and game restart',
        board.history(),
      )
    } catch (error) {
      console.error(
        model,
        errors,
        (
          await page
            .locator('body')
            .innerText({ timeout: 3000 })
            .catch(() => '')
        ).slice(0, 520),
      )
      if (dir) await page.screenshot({ path: dir + '/' + tag + '-fail.png' }).catch(() => {})
      throw error
    }
  } finally {
    await browser.close()
  }
}
const results = await Promise.allSettled([
  check(chromium, 'Pixel 7', 'android'),
  check(webkit, 'iPhone 14', 'ios'),
])
for (const result of results)
  if (result.status === 'rejected') {
    console.error(result.reason)
    process.exitCode = 1
  }
