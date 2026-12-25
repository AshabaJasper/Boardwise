// A new set goes live only after every required file has been cached.
// Let existing games finish on the old version. The browser activates this one
// after all its predecessor's windows close.
const prefix = 'boardwise-' + self.registration.scope + '-'
const version = prefix + '__REVISION__'
const root = new URL(self.registration.scope)
const entry = new URL('index.html', root).href
const files = new Set([/*FILES*/].flat().map((file) => new URL(file, root).href))

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll([...files].map((url) => new Request(url, { cache: 'reload', credentials: 'omit' })))
    })(),
  )
})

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
