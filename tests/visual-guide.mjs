// Every screenshot must work offline. No signed-in browsers or real saves.
import assert from 'node:assert/strict'
import { chromium, webkit, devices } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const url = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')
const out = process.env.BW_GUIDE_SHOTS
if (out) fs.mkdirSync(out, { recursive: true })
async function check(engine, tag, config) {
  const browser = await engine.launch()
  const errors = []
  const context = await browser.newContext({ ...config, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200))
  })
  const guide = page.locator('dialog.vg')
  const button = (name, root = page) => root.getByRole('button', { name, exact: true }).first()
  const tap = async (name, root) => button(name, root).click()
  const shot = async (name) => {
    if (out) await page.screenshot({ path: path.join(out, tag + '-' + name + '.png') })
  }
  const open = async () => {
    await tap('Visual guide')
    await guide.waitFor()
  }
  const menu = async () => {
    if (await guide.locator('.vg-all').isVisible()) await tap('All topics', guide)
  }
  const close = async () => {
    await guide.locator('.vg-dismiss:visible').click()
    await guide.waitFor({ state: 'hidden' })
  }
  const inspect = async () => {
    const result = await guide.evaluate(async (el) => {
      const pic = el.querySelector('.vg-shot img')
      await pic.decode()
      const shot = pic.getBoundingClientRect()
      const marker = el.querySelector('.vg-spot').getBoundingClientRect()
      const focus = el.querySelector('.vg-annotation g rect').getBoundingClientRect()
      const pointer = el.querySelector('.vg-pointer').getBoundingClientRect()
      const title = el.querySelector('h2').getBoundingClientRect()
      const next = el.querySelector('.vg-next').getBoundingClientRect()
      const head = el.querySelector('.vg-top').getBoundingClientRect()
      const caption = el.querySelector('.vg-caption').getBoundingClientRect()
      const overflow = [...el.querySelectorAll('.vg-main,.vg-content,.vg-footer,.vg-top')].some(
        (n) => n.scrollWidth > n.clientWidth + 2,
      )
      return {
        name: pic.getAttribute('src'),
        width: pic.naturalWidth,
        picture: Math.abs(shot.width / shot.height - 16 / 9) < 0.02 && shot.width > 200,
        aligned:
          Math.abs(marker.left + marker.width / 2 - focus.left - focus.width / 2) < 2 &&
          Math.abs(marker.top + marker.height / 2 - focus.top - focus.height / 2) < 2 &&
          pointer.left >= shot.left - 2 &&
          pointer.right <= shot.right + 2 &&
          pointer.top >= shot.top - 2 &&
          pointer.bottom <= shot.bottom + 2,
        fit:
          !overflow &&
          marker.left >= shot.left - 1 &&
          marker.right <= shot.right + 1 &&
          marker.top >= shot.top - 1 &&
          marker.bottom <= shot.bottom + 1,
        clear:
          next.bottom <= innerHeight + 1 &&
          !(
            head.top < title.bottom &&
            head.bottom > title.top &&
            head.left < title.left + el.querySelector('h2').textContent.length * 10 + 32
          ),
        text: caption.width > 150,
        animated: el.querySelector('.vg-shot').getAnimations().length,
      }
    })
    assert(
      result.width > 0 &&
        result.aligned &&
        result.fit &&
        result.picture &&
        result.clear &&
        result.text &&
        !result.animated,
      JSON.stringify(result),
    )
    return result.name
  }
  try {
    await page.goto(new URL('?offline=1', url).href)
    assert.equal(await page.title(), 'Boardwise')
    assert.equal(new URL(page.url()).pathname, url.pathname)
    await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 90000 })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
    await open()
    await inspect()
    await close()
    await tap('Skip intro')
    await page.locator('nav').first().waitFor()
    await shot('bar')
    await open()
    await shot('home')
    await guide.locator('.vg-spot').click()
    assert.match(await inspect(), /home-warmup/)
    await tap('Enlarge picture', guide)
    await tap('Exit full picture', guide)
    await menu()
    await shot('topics')
    const count = await guide.locator('.vg-list button').count()
    assert.equal(count, 13)
    const seen = new Set()
    for (let i = 0; i < count; i++) {
      if (i) await menu()
      await guide.locator('.vg-list button').nth(i).click()
      const steps = guide.locator('.vg-progress button')
      const total = await steps.count()
      for (let n = 0; n < total; n++) {
        if (n) await tap('Next', guide)
        const id = await inspect()
        assert(!seen.has(id), id)
        seen.add(id)
        if (/\/(learn-spot|lab-reply|board-where|play-opponent|review-open)\.webp$/.test(id))
          await shot(path.basename(id, '.webp'))
      }
      assert(await button('Done', guide).isVisible())
    }
    await menu()
    const input = guide.getByRole('searchbox')
    await input.fill('clock')
    await input.press('Enter')
    assert.match(await inspect(), /play-clock/)
    await close()
    await page.locator('.nav-learn').first().click()
    await page.locator('[data-square]').first().waitFor()
    const board = () =>
      page
        .locator('[data-square] img')
        .evaluateAll((imgs) => imgs.map((i) => i.parentElement.dataset.square + i.getAttribute('src')))
    const before = await board()
    const attempts = await page.evaluate(async () => (await window.bw.load()).attempts)
    await page.keyboard.press('Shift+?')
    await guide.waitFor()
    assert.equal(await guide.locator('h2').textContent(), 'Learn')
    await page.keyboard.press('ArrowRight')
    assert.match(await inspect(), /learn-spot/)
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await guide.waitFor({ state: 'hidden' })
    assert.deepEqual(await board(), before)
    assert.deepEqual(await page.evaluate(async () => (await window.bw.load()).attempts), attempts)
    await open()
    await menu()
    await tap('Play', guide)
    await tap('Open Play', guide)
    await tap('Start game')
    await button('Pause').waitFor()
    await open()
    await close()
    await button('Resume game').waitFor()
    assert.equal(await page.locator('vite-error-overlay').count(), 0)
    assert.equal(await page.getByText('Couldn’t open this view').count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      tag,
      count,
      'topics,',
      seen.size,
      'offline screens, hotspot, zoom, search, scores, game pause and keyboard',
    )
  } catch (e) {
    console.log(tag, errors, (await page.locator('body').innerText()).slice(-450))
    await shot('failure')
    throw e
  } finally {
    await browser.close()
  }
}
await check(chromium, 'desktop', { viewport: { width: 1366, height: 768 } })
await check(webkit, 'phone', devices['iPhone 14'])
