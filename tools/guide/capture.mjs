// Rebuild one group of tutorial screenshots with a disposable browser profile.
// Run npm run phone:build, then node tools/guide/capture.mjs training (or games / dashboard).
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { chromium } from 'playwright'
import { preview } from 'vite'

const group = process.argv[2]
if (!['training', 'games', 'dashboard', 'board'].includes(group))
  throw Error('Choose training, games, dashboard or board')
const capture = (await import('./' + group + '.mjs')).default
const server = process.env.BW_CAPTURE_URL
  ? null
  : await preview({
      base: '/Boardwise/',
      build: { outDir: 'phone-dist' },
      preview: { port: 4190, host: '127.0.0.1' },
    })
const base = process.env.BW_CAPTURE_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1366, height: 900 },
  deviceScaleFactor: 1.75,
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
})
const canvas = await browser.newPage()
const steps = {}
const frames = []
const errors = []
await page.route('**/*', (route) =>
  route.request().url().startsWith(base) ? route.continue() : route.abort(),
)
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(6000)
const button = (label) => page.getByRole('button', { name: label, exact: true }).first()
const click = (label) => button(label).click()
const move = async (u) => {
  for (const s of [u.slice(0, 2), u.slice(2, 4)]) await page.locator('[data-square="' + s + '"]').click()
}
let original
async function open(room, patch = {}) {
  const prefs = {
    ...original.prefs,
    dark: false,
    motion: false,
    sound: false,
    lessonSound: false,
    ...patch.prefs,
  }
  const data = {
    ...original,
    guideOpen: false,
    guideSeen: true,
    introOpen: false,
    introSeen: true,
    page: room,
    ...patch,
    prefs,
  }
  await page.evaluate((data) => window.bw.save(data), data)
  await page.reload()
  await page.waitForSelector('main')
  await page.evaluate(() => document.fonts.ready)
}
async function shot(name, title, text, locator, { width = 570, x = 0.5, y = 0.5 } = {}) {
  const topic = name.split('-')[0]
  if (!/^[a-z]+-[a-z0-9-]+$/.test(name) || frames.some((f) => f.name === name)) throw Error(name)
  await locator.waitFor({ state: 'visible' })
  await locator.scrollIntoViewIfNeeded()
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
  })
  await page.waitForTimeout(125)
  const r = await locator.boundingBox()
  const vp = page.viewportSize()
  const height = Math.round((width * 9) / 16)
  const clamp = (n, max) => Math.min(max, Math.max(0, Math.round(n)))
  const clip = {
    x: clamp(r.x + r.width / 2 - width * x, vp.width - width),
    y: clamp(r.y + r.height / 2 - height * y, vp.height - height),
    width,
    height,
  }
  const rect = [(r.x - clip.x) / width, (r.y - clip.y) / height, r.width / width, r.height / height].map(
    (v) => Math.round(v * 10000) / 100,
  )
  const [a, b, w, h] = rect
  if (a < -0.2 || b < -0.2 || a + w > 100.2 || b + h > 100.2 || w <= 0 || h <= 0)
    throw Error(name + ' target outside crop ' + JSON.stringify(rect))
  const png = await page.screenshot({ clip, animations: 'disabled', scale: 'device' })
  const image = await canvas.evaluate(async (data) => {
    const el = new Image()
    el.src = 'data:image/png;base64,' + data
    await el.decode()
    const c = document.createElement('canvas')
    c.width = el.naturalWidth
    c.height = el.naturalHeight
    c.getContext('2d').drawImage(el, 0, 0)
    return c.toDataURL('image/webp', 0.9)
  }, png.toString('base64'))
  fs.mkdirSync('public/guide', { recursive: true })
  fs.writeFileSync('public/guide/' + name + '.webp', Buffer.from(image.split(',')[1], 'base64'))
  frames.push({ name, rect, image })
  ;(steps[topic] ??= []).push({ image: name, title, text, rect })
  console.log(name, rect)
}
try {
  await page.goto(base)
  await click('Skip intro')
  await page.waitForSelector('nav')
  await page.waitForTimeout(300)
  original = await page.evaluate(() => window.bw.load())
  await capture({ page, open, click, move, shot, button })
  if (errors.length) throw Error(errors.join(', '))
  fs.mkdirSync('src/guide', { recursive: true })
  fs.writeFileSync('src/guide/' + group + '.json', JSON.stringify(steps, null, 2) + '\n')
} catch (e) {
  console.error((await page.locator('body').innerText()).slice(0, 1100))
  throw e
} finally {
  if (frames.length) {
    const dst = path.join(os.tmpdir(), 'bw-' + group + '.jpg')
    await canvas.setViewportSize({ width: 1200, height: 250 * Math.ceil(frames.length / 3) })
    await canvas.evaluate(async (list) => {
      document.body.style =
        'display:grid;grid-template-columns:repeat(3,400px);margin:0;background:#ddd;font-family:sans-serif'
      for (const {
        name,
        image,
        rect: [x, y, w, h],
      } of list) {
        const item = document.createElement('div')
        item.style = 'position:relative;height:250px'
        item.innerHTML =
          '<img style="width:100%;display:block" src="' +
          image +
          '"><div style="position:absolute;outline:3px solid orange;top:' +
          y * 2.25 +
          'px;left:' +
          x +
          '%;width:' +
          w +
          '%;height:' +
          h * 2.25 +
          'px"></div>' +
          name
        document.body.append(item)
      }
      await Promise.all([...document.images].map((i) => i.decode()))
    }, frames)
    await canvas.screenshot({ path: dst, quality: 85 })
    console.log(dst)
  }
  await browser.close()
  await server?.close()
}
