// Isolated browser profiles and synthetic files. Nothing touches the system clipboard.
import assert from 'node:assert/strict'
import { stripTypeScriptTypes } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium, webkit } from 'playwright'
import desktop from '../desktop/storage.cjs'

const source = stripTypeScriptTypes(fs.readFileSync('src/mobileStore.ts', 'utf8'))
const profile = {
  version: 1,
  notes: ['Légal ♞'],
  games: [],
  train: {},
  done: {},
  attempts: [],
  lab: [],
  retries: [],
}
const updated = { ...profile, done: { rook: true } }

async function test(browser) {
  const context = await browser.newContext({ isMobile: true, hasTouch: true })
  context.setDefaultTimeout(7000)
  await context.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<script type="module">' +
        source +
        '; window.bw = mobileStore; window.recovery = mobileRecovery</script>',
    }),
  )
  const open = async () => {
    const page = await context.newPage()
    await page.goto('https://boardwise.test/')
    return page
  }
  const page = await open()
  const load = () => page.evaluate(() => window.bw.load())
  assert.equal(await load(), null)
  const stale = await open()
  await stale.evaluate(() => window.bw.load())
  await page.evaluate(
    async ([a, b]) => {
      await Promise.all([window.bw.save(a), window.bw.save(b)])
    },
    [profile, updated],
  )
  await assert.rejects(
    stale.evaluate((p) => window.bw.save(p), profile),
    /Another tab/,
  )
  await stale.close()
  await page.reload()
  assert.deepEqual(await load(), updated)
  await assert.rejects(
    page.evaluate(() => window.bw.save({ constructor: 3 })),
    /Unsupported/,
  )
  assert.deepEqual(await load(), updated)

  async function download(kind, value) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.evaluate(
        ([kind, value]) => (kind === 'json' ? window.bw.backup(value) : window.bw.exportText(kind, value)),
        [kind, value],
      ),
    ])
    assert(file.suggestedFilename().endsWith('.' + kind))
    return file.path()
  }
  async function read(kind, file) {
    const event = page.waitForEvent('filechooser')
    await page.evaluate((kind) => {
      window.result = (kind === 'json' ? window.bw.restore() : window.bw.importText(kind)).then(
        (value) => ({ value }),
        (error) => ({ error: error.message }),
      )
    }, kind)
    const chooser = await event
    if (file) await chooser.setFiles(file)
    else await chooser.element().dispatchEvent('cancel')
    const result = await page.evaluate(() => window.result)
    if (result.error) throw Error(result.error)
    return result.value
  }
  assert.deepEqual(desktop.restore(await download('json', updated)), updated)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'boardwise-mobile-'))
  const backup = path.join(dir, 'backup.json')
  try {
    desktop.backup(backup, profile)
    assert.deepEqual(await read('json', backup), profile)
    assert.deepEqual(await load(), updated, 'Preview must not replace saved data')
    const changed = JSON.parse(fs.readFileSync(backup, 'utf8'))
    changed.data.version++
    fs.writeFileSync(backup, JSON.stringify(changed))
    await assert.rejects(read('json', backup), /Damaged/)
    assert.equal(await read('json', null), null)
  } finally {
    if (fs.existsSync(backup)) fs.unlinkSync(backup)
    fs.rmdirSync(dir)
  }
  for (const [kind, text] of [
    ['fen', '8/8/8/8/8/7k/8/4K3 w - - 0 1'],
    ['pgn', '[Event "Légal"]\n\n1. e4 e5 *'],
  ]) {
    const file = await download(kind, text)
    assert.equal(await read(kind, file), text)
    assert.equal(
      await page.evaluate(async (text) => {
        let copied
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async (s) => (copied = s) },
        })
        await window.bw.copy(text)
        return copied
      }, text),
      text,
    )
  }
  await assert.rejects(
    read('fen', { name: 'large.fen', mimeType: 'text/plain', buffer: Buffer.alloc(1024 * 1024 + 1) }),
    /too large/,
  )
  assert.equal(await page.locator('input').count(), 0)
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('boardwise-mobile')
        request.onsuccess = () => {
          const tx = request.result.transaction('profiles', 'readwrite')
          tx.objectStore('profiles').put({ content: 'unreadable', checksum: 'corrupt' }, 0)
          tx.oncomplete = () => {
            request.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  await page.reload()
  const [recovered, notice] = await page.evaluate(() => Promise.all([window.bw.load(), window.recovery()]))
  assert.deepEqual(recovered, profile)
  assert.match(notice, /Recovered/)
  const cleared = { version: 1, train: {} }
  await page.evaluate(
    async ([before, fresh]) => {
      await Promise.all([window.bw.save(before), window.bw.reset(fresh)])
    },
    [updated, cleared],
  )
  await page.reload()
  assert.deepEqual(await load(), cleared)
  const slots = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const request = indexedDB.open('boardwise-mobile')
        request.onsuccess = () => {
          const get = request.result.transaction('profiles').objectStore('profiles').getAllKeys()
          get.onsuccess = () => resolve(get.result)
        }
      }),
  )
  assert.deepEqual(slots, [0])
  await context.close()
}
for (const type of [chromium, webkit]) {
  const browser = await type.launch()
  try {
    await test(browser)
    console.log(
      'PASS',
      type.name(),
      'saves, conflicting tabs, restart, recovery, reset, desktop backup interchange, file picker, chess downloads, clipboard stub',
    )
  } finally {
    await browser.close()
  }
}
