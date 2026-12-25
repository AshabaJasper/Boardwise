// Exercise the real touch stream, including pointer capture, in a disposable profile.
import assert from 'node:assert/strict'
import { chromium, devices } from 'playwright'

const base = process.argv[2] || 'http://127.0.0.1:4178/Boardwise/'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ ...devices['Pixel 7'], deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  const session = await page.context().newCDPSession(page)
  const tap = (name) => page.getByRole('button', { name, exact: true }).first().tap()
  const square = (at) => page.locator('[data-square="' + at + '"]')
  async function center(at) {
    const box = await square(at).boundingBox()
    assert(box && box.width > 0, 'Missing square ' + at)
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  async function drag(from, to) {
    const [x, y] = await center(from)
    const [endX, endY] = await center(to)
    const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    await send('touchStart', [{ x, y }])
    for (let i = 1; i <= 8; i++)
      await send('touchMove', [{ x: x + ((endX - x) * i) / 8, y: y + ((endY - y) * i) / 8 }])
    // Pause over the destination square to simulate a deliberate drop.
    await page.waitForTimeout(150)
    await send('touchEnd', [])
  }

  await page.goto(base)
  await tap('Skip intro')
  await tap('More')
  await tap('Review')
  await tap('Draw an arrow')
  await page.locator('[aria-label="Draw an arrow"][aria-pressed="true"]').waitFor()
  const arrow = page.locator('.board-routes [data-move="e2e4"]:not(.preview-route)')
  await drag('e2', 'e4')
  await arrow.waitFor()
  assert.match(await square('e2').getAttribute('aria-label'), /White pawn/)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => {
    const tabs = document.querySelector('.phone-tabs')
    return tabs && tabs.clientHeight > tabs.clientWidth
  })
  await arrow.waitFor()
  await drag('e2', 'e4')
  await arrow.waitFor({ state: 'detached' })
  await tap('Draw an arrow')
  await page.locator('[aria-label="Draw an arrow"][aria-pressed="false"]').waitFor()
  await drag('e2', 'e4')
  await page.locator('[data-square="e4"][aria-label*="White pawn"]').waitFor()
  await page.setViewportSize({ width: 375, height: 667 })
  await tap('Play')
  await tap('Start game')
  await page.locator('.match-clocks').waitFor()
  await drag('e2', 'e4')
  await tap('History')
  await page.waitForFunction(() => document.querySelectorAll('.moveline button').length === 2)
  const data = await page.evaluate(() => window.bw.load())
  assert.equal(data.game.moves[0], 'e2e4')
  assert.deepEqual(errors, [])
  console.log('PASS Touch annotation, rotation, removal and drag moves in Review and Play')
} finally {
  await browser.close()
}
