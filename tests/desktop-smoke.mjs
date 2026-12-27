// The macOS CI desktop can be occluded. Use DOM activation plus a wall-clock
// poll for each actual state transition, independent of the display refresh rate.
import { _electron as electron } from 'playwright'
import { Chess } from 'chess.js'
import assert from 'node:assert/strict'
import path from 'node:path'
const id = 'native_' + Date.now()
const executablePath = process.argv[2]
const errors = []
async function open() {
  const app = await electron.launch({
    executablePath,
    args: [
      ...(!executablePath ? ['.'] : []),
      '--bw-test=' + id,
      '--bw-dialog-fixtures',
      '--mute-audio',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
    ],
  })
  try {
    const page = await app.firstWindow()
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (!/^(file|data|blob):/.test(r.url())) errors.push(r.url())
    })
    const click = async (sel) => {
      await page.waitForFunction(
        (s) => {
          const e = document.querySelector(s)
          return e && !e.disabled && e.getClientRects().length
        },
        sel,
        { polling: 100 },
      )
      await page.evaluate((s) => document.querySelector(s).click(), sel)
    }
    const button = async (name) => {
      const b = page.getByRole('button', { name, exact: true }).first()
      await b.waitFor({ state: 'attached' })
      assert((await b.isVisible()) && (await b.isEnabled()), name)
      await b.evaluate((el) => el.click())
    }
    const square = (s) => click('[data-square="' + s + '"]')
    const check = async (test) => {
      const until = Date.now() + 30000
      while (!(await page.evaluate(test))) {
        if (Date.now() > until) throw Error('No state change for ' + test)
        await page.waitForTimeout(100)
      }
    }
    await check(() => window.bw && document.readyState === 'complete')
    assert.equal(path.basename((await page.evaluate(() => window.bw.info())).data), id)
    assert(page.url().startsWith('file:'))
    return { app, page, button, click, square, check }
  } catch (e) {
    await app.close()
    throw e
  }
}
let win = await open()
try {
  await win.button('Skip intro')
  await win.button('Start lesson')
  await win.click('nav .bw-help')
  await win.check(
    () =>
      document.querySelector('.vg-title h2')?.textContent === 'Learn' &&
      document.querySelector('.vg-shot img')?.naturalWidth > 0,
  )
  await win.click('.vg-spot')
  await win.check(
    () =>
      document.querySelector('.vg-shot img')?.src.endsWith('/guide/learn-spot.webp') &&
      document.querySelector('.vg-shot img').naturalWidth > 0,
  )
  await win.click('.vg-live')
  await win.check(() =>
    document.querySelector('.live-tour [data-tour-target]')?.textContent.includes('Meet the rook'),
  )
  await win.click('.live-tour [data-tour-target]')
  await win.check(() => document.querySelector('.live-tour [data-tour-target]')?.dataset.square === 'd5')
  await win.click('.live-tour [aria-label="Exit tour"]')
  await win.check(
    () =>
      !document.querySelector('.live-tour') &&
      document.querySelector('.vg-shot img')?.src.endsWith('/guide/learn-spot.webp'),
  )
  await win.click('.vg-top .vg-dismiss')
  await win.check(() => !document.querySelector('dialog.vg'))
  await win.square('d4')
  await win.square('d7')
  await win.check(async () => (await window.bw.load())?.done?.['c01-l01'])
  await win.app.close()
  win = await open()
  await win.check(() => document.body.innerText.includes('You played Rd7'))
  console.log('First move and local restart passed')
  await win.click('.nav-lab')
  await win.check(() => !!document.querySelector('.calc-tour'))
  for (const s of ['f7', 'g8', 'd8']) await win.square(s)
  await win.check(() => document.querySelectorAll('.calc-line .filled').length === 3)
  await win.click('.nav-puzzles')
  await win.button('Quick wins')
  await win.check(async () => (await window.bw.load()).train.puzzles?.filter?.pack === 'quick')
  await win.click('.nav-play')
  await win.button('Grandmaster')
  await win.button('Start game')
  await win.check(async () => (await window.bw.load()).game?.level === 'Grandmaster')
  await win.square('e2')
  await win.square('e4')
  await win.button('History')
  await win.check(() => document.querySelectorAll('.moveline button').length === 2)
  await win.check(async () => (await window.bw.load()).game?.moves.length === 2)
  const game = await win.page.evaluate(async () => (await window.bw.load()).game)
  assert.equal(game.moves[0], 'e2e4')
  console.log('Engine game', game.level, game.moves)
  assert.equal(game.moves.length, 2)
  const b = new Chess(game.fen)
  for (const move of game.moves) b.move(move)
  assert.equal(b.turn(), 'w')
  assert.deepEqual(errors, [])
  console.log('Packaged Think Ahead, Quick wins and Grandmaster engine reply passed', b.history())
} finally {
  await win.app.close()
}
