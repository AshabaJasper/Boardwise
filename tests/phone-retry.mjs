// Simulate a connection loss during initial setup, before the engine reaches the cache.
import { chromium, webkit, devices } from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import path from 'node:path'
import { once } from 'node:events'

const dir = 'phone-dist'
const files = new Set(
  fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => fs.statSync(path.join(dir, f)).isFile())
    .map((f) => f.replaceAll('\\', '/')),
)
const mime = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.html': 'text/html',
  '.webmanifest': 'application/manifest+json',
}
for (const type of [chromium, webkit]) {
  let interrupt = true,
    bundles = 0,
    tries = 0
  const server = createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
    if (!files.has(file)) return res.writeHead(404).end()
    if (file.startsWith('offline-')) bundles++
    if (file.endsWith('.wasm')) {
      tries++
      if (interrupt) return res.writeHead(503, { 'Cache-Control': 'no-store' }).end()
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(file)] || 'application/json',
      'Cache-Control': 'no-store',
    })
    res.end(fs.readFileSync(path.join(dir, file)))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const browser = await type.launch()
  try {
    const page = await browser.newPage(devices['iPhone 14'])
    const base = 'http://127.0.0.1:' + server.address().port + '/'
    await page.goto(base + '?offline=1')
    await page.getByText('Offline download paused', { exact: true }).waitFor({ timeout: 20000 })
    assert.equal(tries, 3)
    assert.equal(bundles, 1)
    assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), false)
    interrupt = false
    await page.getByRole('button', { name: 'Retry', exact: true }).tap()
    await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 20000 })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    // WebKit can discard the entire partial cache with the failed worker.
    if (type === chromium) assert.equal(bundles, 1, 'Duplicate download after retry')
    else assert(bundles === 1 || bundles === 2)
    assert.equal(tries, 4)
    await page.context().setOffline(true)
    await page.goto(base)
    await page.getByText('Find the rook', { exact: true }).waitFor()
    assert(
      await page.evaluate(
        async () =>
          (await (await fetch('./engine/stockfish-19-lite-single.wasm')).arrayBuffer()).byteLength > 1000000,
      ),
    )
    console.log(
      'PASS',
      type.name(),
      'interrupted installation, retry, offline relaunch', {bundles},
    )
  } finally {
    await browser.close()
    server.close()
  }
}
