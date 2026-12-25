// The phone and desktop share the same backup envelope and size limits.
const textLimit = 1024 * 1024
const profileLimit = 32 * textLimit
const utf8 = new TextEncoder()

function serialize(data: object) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid profile.')
  const content = JSON.stringify(data, (key, value) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw Error('Unsupported field.')
    if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Invalid number.')
    return value
  })
  if (utf8.encode(content).length > profileLimit) throw Error('Profile too large. Export some games first.')
  return content
}

async function digest(content: string) {
  const bytes = await crypto.subtle.digest('SHA-256', utf8.encode(content))
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
}

type Slot = { content: string; checksum: string }
let revision: string | undefined
let recovered: string | undefined

// Keep the order in which moves were made even when their checksums take different times.
let pending = Promise.resolve()
function ordered<T>(task: () => Promise<T>) {
  const result = pending.then(task)
  pending = result.then(
    () => {},
    () => {},
  )
  return result
}

export async function mobileRecovery() {
  await pending
  return recovered
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('boardwise-mobile', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('profiles')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Issue all database operations synchronously or in IDB callbacks. Awaiting
// Web Crypto inside a transaction would leave it idle and allow an early commit.
async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => () => T) {
  const db = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('profiles', mode)
      tx.onabort = () => reject(tx.error ?? Error('Another tab changed your progress. Reopen Boardwise.'))
      const result = run(tx.objectStore('profiles'))
      tx.oncomplete = () => resolve(result())
    })
  } finally {
    db.close()
  }
}

async function load() {
  const slots = await transaction('readonly', (store) => {
    const latest = store.get(0)
    const previous = store.get(1)
    return () => [latest.result, previous.result] as (Slot | undefined)[]
  })
  revision = slots[0]?.checksum
  recovered = undefined
  if (slots.every((row) => row === undefined)) return null
  for (const [index, row] of slots.entries()) {
    if (!row || row.checksum !== (await digest(row.content))) continue
    try {
      const data = JSON.parse(row.content)
      serialize(data)
      if (index === 1) recovered = 'Recovered the previous save. The latest save was unreadable.'
      return data
    } catch {
      // Try the previous slot without deleting the unreadable one.
    }
  }
  throw Error('Neither save could be read. Your data has been preserved.')
}

async function save(data: object, reset = false) {
  const content = serialize(data)
  return ordered(async () => {
    const checksum = await digest(content)
    await transaction('readwrite', (store) => {
      const request = store.get(0)
      request.onsuccess = () => {
        const current: Slot | undefined = request.result
        if (current?.checksum !== revision) return store.transaction.abort()
        if (reset) store.clear()
        else if (!recovered && current) {
          if (current.checksum === checksum) return
          store.put(current, 1)
        }
        store.put({ content, checksum }, 0)
      }
      return () => {}
    })
    revision = checksum
    recovered = undefined
  })
}

function download(name: string, content: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.download = name
  document.body.append(link)
  try {
    link.click()
    return true
  } finally {
    link.remove()
    // Give mobile download managers time to take ownership of the blob.
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }
}

async function readFile(kind: 'json' | 'pgn' | 'fen') {
  const file = await new Promise<File | undefined>((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.hidden = true
    // Some phone file pickers do not recognise chess extensions.
    if (kind === 'json') input.accept = 'application/json,.json'
    input.oncancel = input.onchange = () => {
      input.remove()
      resolve(input.files?.[0])
    }
    document.body.append(input)
    input.click()
  })
  if (!file) return null
  const limit = kind === 'json' ? profileLimit + 1024 : textLimit
  if (!file.size || file.size > limit) throw Error('File is empty or too large.')
  return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
}

function checkText(text: string) {
  if (typeof text !== 'string' || utf8.encode(text).length > textLimit)
    throw Error('Invalid or oversized text.')
}

export const mobileStore = {
  load: () => ordered(load),
  save,
  reset: (data) => save(data, true),
  async backup(data) {
    const content = serialize(data)
    const envelope = {
      format: 'Boardwise',
      version: 1,
      createdAt: new Date().toISOString(),
      checksum: await digest(content),
      data: JSON.parse(content),
    }
    return download(
      'Boardwise-' + envelope.createdAt.slice(0, 10) + '.json',
      JSON.stringify(envelope),
      'application/json',
    )
  },
  async restore() {
    const text = await readFile('json')
    if (text === null) return null
    const backup = JSON.parse(text)
    if (backup?.format !== 'Boardwise' || backup.version !== 1) throw Error('Unsupported Boardwise backup.')
    if (backup.checksum !== (await digest(serialize(backup.data))))
      throw Error('Damaged or incomplete backup.')
    return backup.data // The settings screen asks for confirmation before calling save().
  },
  async copy(text) {
    checkText(text)
    await navigator.clipboard.writeText(text)
  },
  importText: readFile,
  async exportText(kind, text) {
    checkText(text)
    return download('Boardwise.' + kind, text, 'application/octet-stream')
  },
} satisfies Pick<
  Window['bw'],
  'load' | 'save' | 'reset' | 'backup' | 'restore' | 'copy' | 'exportText' | 'importText'
>
