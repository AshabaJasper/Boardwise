// A new set goes live only after every required file has been cached.
// Let existing games finish on the old version. The browser activates this one
// after all its predecessor's windows close.
const prefix = 'boardwise-' + self.registration.scope + '-'
const version = prefix + '__REVISION__'
const root = new URL(self.registration.scope)
const entry = new URL('index.html', root).href
const inventory = '__INVENTORY__'
const href = (file) => new URL(file, root).href
const files = new Set([...inventory.packed, ...inventory.files.map(([file]) => file)].map(href))

// Keep completed files across interruptions. Only this version uses this cache,
// and it cannot control a page until installation completes successfully.
async function download(name, expected) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30000)
    try {
      const response = await fetch(href(name), {
        cache: attempt ? 'reload' : 'default',
        signal: controller.signal,
      })
      if (!response.ok) throw Error('Could not download ' + name)
      if (!expected) return await response.json()
      const data = await response.arrayBuffer()
      const hash = await crypto.subtle.digest('SHA-256', data)
      const actual = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
      if (expected !== actual) throw Error('Stale asset ' + name)
      return new Response(data, { headers: { 'Content-Type': response.headers.get('Content-Type') } })
    } catch (error) {
      if (attempt === 2) throw error
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
    } finally {
      clearTimeout(timer)
    }
  }
}

async function install() {
  const previous = await caches.has(version)
  let cache = await caches.open(version)
  const saved = new Set((await cache.keys()).map((r) => r.url))
  // WebKit can retain an empty, unwritable cache handle after an aborted install.
  // Replace only an empty cache for the installing version. Never touch a live one.
  if (previous && !saved.size) {
    await caches.delete(version)
    cache = await caches.open(version)
  }
  const total = inventory.files.reduce((n, [, size]) => n + size, 0)
  let done = 0
  const notify = async () => {
    const percent = Math.min(99, Math.floor((done * 100) / total))
    const windows = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })
    for (const w of windows)
      if (w.url.startsWith(root.href)) w.postMessage({ type: 'boardwise-progress', percent })
  }
  const queue = [
    async () => {
      if (inventory.packed.every((file) => saved.has(href(file)))) return
      const contents = await download(inventory.bundle)
      for (const [name, mime, encoded] of contents) {
        if (!inventory.packed.includes(name)) throw Error('Unexpected offline asset')
        const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
        await cache.put(href(name), new Response(bytes, { headers: { 'Content-Type': mime } }))
      }
    },
  ]
  for (const [file, size, hash] of inventory.files)
    queue.push(async () => {
      if (!saved.has(href(file))) await cache.put(href(file), await download(file, hash))
      done += size
      await notify()
    })
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) await queue.shift()()
    }),
  )
  const complete = new Set((await cache.keys()).map((r) => r.url))
  if ([...files].some((url) => !complete.has(url))) throw Error('Incomplete offline download')
}

self.addEventListener('install', (event) => event.waitUntil(install()))

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith(prefix) && name !== version)
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== root.origin) return
  url.search = ''
  url.hash = ''
  const key = url.href === root.href ? entry : url.href
  if (!files.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      const hit = await cache.match(key)
      if (hit) return hit
      const response = await fetch(req)
      if (response.ok && response.type === 'basic') {
        try {
          await cache.put(key, response.clone())
        } catch {
          /* Storage may be full. */
        }
      }
      return response
    })(),
  )
})
