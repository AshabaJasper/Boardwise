// Use a disposable, offline install. Drive native clicks/taps and the real chess controls.
import assert from 'node:assert/strict'
import { chromium, webkit, devices } from 'playwright'

const url = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
async function verify(browserType, phone) {
  const browser = await browserType.launch()
  const context = await browser.newContext(
    phone ? { ...devices['iPhone 14'], reducedMotion: 'reduce' } : { viewport: { width: 1366, height: 768 } },
  )
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(14000)
  const guide = page.locator('dialog.vg')
  const live = page.locator('dialog.live-tour')
  const target = live.locator('[data-tour-target]')
  const click = async (locator) => (phone ? locator.tap() : locator.click())
  const button = (name, root = page) => root.getByRole('button', { name, exact: true }).first()
  const state = () =>
    page.evaluate(async () => {
      const p = await window.bw.load()
      return Object.fromEntries(
        [
          'train',
          'game',
          'games',
          'attempts',
          'done',
          'prefs',
          'lab',
          'review',
          'page',
          'retries',
          'owlMemory',
          'owlCache',
          'routine',
        ].map((k) => [k, p[k]]),
      )
    })
  const step = (n) => live.locator('[data-step="' + n + '"]')
  let where = ''
  try {
    await page.goto(new URL('?offline=1', url).href)
    await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 90000 })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
    await click(button('Skip intro'))
    await click(button('Visual guide'))
    await guide.waitFor()
    const before = await state()
    const topics = guide.locator('.vg-list button')
    assert.equal(await topics.count(), 13)
    let actions = 0
    for (let t = 0; t < 13; t++) {
      if (await guide.locator('.vg-all').isVisible()) await click(guide.locator('.vg-all'))
      const name = await topics.nth(t).textContent()
      await click(topics.nth(t))
      if (phone && name === 'Settings') await page.setViewportSize({ width: 320, height: 565 })
      await click(button('Live tour', guide))
      const total = await live.locator('.tour-track i').count()
      assert(total >= 4, name)
      if (!t) {
        await target.waitFor()
        // A wrong tap, a digit and simply waiting must never solve a step.
        await click(live.locator('main button:visible:not([data-tour-target])').first())
        await live.getByText(/Tap the gold outline/).waitFor()
        await page.keyboard.press('2')
        await page.waitForTimeout(300)
        assert(await step(1).isVisible())
        assert.equal(await target.getAttribute('aria-label'), 'Square 2, b4')
        await click(target)
        await step(2).waitFor()
        await click(button('Restart tour', live))
        await step(1).waitFor()
        if (!phone) {
          await page.keyboard.press('Escape')
          await live.waitFor({ state: 'hidden' })
          assert.equal(await guide.locator('h2').textContent(), name)
          await click(button('Live tour', guide))
        }
      }
      for (let i = 1; i <= total; i++) {
        where = name + ' step ' + i
        await step(i).waitFor()
        await target.waitFor()
        await page.waitForFunction(() => {
          const el = document.querySelector('.live-tour [data-tour-target]')
          const ring = document.querySelector('.tour-ring')
          if (!el || !ring || ring.hidden) return false
          const rect = el.getBoundingClientRect(),
            spot = ring.getBoundingClientRect()
          const x = rect.x + rect.width / 2,
            y = rect.y + rect.height / 2
          return (
            el.contains(document.elementFromPoint(x, y)) &&
            Math.abs(x - spot.x - spot.width / 2) < 2 &&
            Math.abs(y - spot.y - spot.height / 2) < 2
          )
        })
        assert.equal(await target.count(), 1)
        assert(await live.locator('#tour-prompt').innerText())
        if (name === 'Learn' && i === 7)
          await target.dispatchEvent('pointercancel', { pointerType: 'touch', isPrimary: true })
        if (name === 'Coach' && i === 3) assert.equal(await target.textContent(), 'd')
        if (name === 'Board basics' && !phone) {
          await target.focus()
          await page.keyboard.press('Enter')
        } else await click(target)
        await step(i).waitFor({ state: 'detached' })
        actions++
      }
      await step('complete').waitFor()
      assert.equal(await target.count(), 0)
      if (t === 12) await click(button('Done', live))
      else await click(button('Exit tour', live))
      await live.waitFor({ state: 'hidden' })
      if (t < 12) assert.equal(await guide.locator('h2').textContent(), name)
    }
    await guide.waitFor({ state: 'hidden' })
    assert.deepEqual(await state(), before)
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      browserType.name(),
      actions,
      'offline tour actions across 13 topics, target alignment, incorrect taps, restart and saved profile',
    )
  } catch (e) {
    console.error(
      where,
      errors,
      (await live.count()) ? (await live.innerText()).slice(0, 340) : 'Outside tour',
    )
    throw e
  } finally {
    await browser.close()
  }
}
await verify(chromium, false)
await verify(webkit, true)
