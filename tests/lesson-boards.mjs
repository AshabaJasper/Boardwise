// Build a separate, in-memory entry point. No test bridge in the shipped app,
// no saved profile, no calls to the network, desktop API or sync service.
import path from 'node:path'
import { build } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const puzzles = process.argv.includes('--puzzles')
const bundle = await build({
  configFile: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    write: false,
    lib: {
      entry: path.resolve(puzzles ? 'tests/puzzle-boards.tsx' : 'tests/lesson-boards.tsx'),
      name: 'course',
      formats: ['iife'],
    },
    commonjsOptions: { include: [/node_modules/, /\.cjs$/] },
  },
})
const assets = [bundle].flat().flatMap((b) => b.output)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/')
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' })
    if (/^\/[wb][kqrbnp]\.svg$/.test(pathname)) return route.fulfill({ path: path.join('public', pathname) })
    return route.abort()
  })
  await page.goto('http://boardwise.test/')
  for (const file of assets) {
    if (file.fileName.endsWith('.css')) await page.addStyleTag({ content: String(file.source) })
    if (file.type === 'chunk') await page.addScriptTag({ content: file.code })
  }
  assert.deepEqual(errors, [])
  const ids = await page.evaluate(() => window.course.ids)
  const total = {}
  const failures = []
  for (const id of ids) {
    try {
      const counts = await page.evaluate((id) => window.course.audit(id), id)
      assert.deepEqual(errors, [], id)
      for (const [key, n] of Object.entries(counts)) total[key] = (total[key] || 0) + n
    } catch (err) {
      failures.push(err.message.split('\n')[0])
      if (failures.length >= 12) break
    }
  }
  assert.equal(failures.length, 0, failures.join('\n'))
  console.log(
    puzzles ? 'Rendered Puzzles and Think Ahead in Chromium' : 'Rendered the full course in Chromium',
    total,
  )
} finally {
  await browser.close()
}
