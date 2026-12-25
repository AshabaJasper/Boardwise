'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash, randomUUID } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')
const { requireThat } = require('./position.cjs')

const LIMIT = 32 * 1024 * 1024
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
function serialize(data) {
  requireThat(data && typeof data === 'object' && !Array.isArray(data), 'Invalid profile.')
  const bytes = JSON.stringify(data, (key, value) => {
    requireThat(!['__proto__', 'prototype', 'constructor'].includes(key), 'Unsupported field.')
    requireThat(typeof value !== 'number' || Number.isFinite(value), 'Invalid number.')
    return value
  })
  requireThat(Buffer.byteLength(bytes) <= LIMIT, 'Profile too large. Export games before continuing.')
  return bytes
}

// Keep the original file until a complete, flushed replacement exists on its volume.
function atomicWrite(file, bytes) {
  const temp = path.join(path.dirname(file), '.boardwise-' + randomUUID() + '.tmp')
  const fd = fs.openSync(temp, 'wx')
  try {
    try {
      fs.writeFileSync(fd, bytes, 'utf8')
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(temp, file)
  } catch (error) {
    try {
      fs.unlinkSync(temp)
    } catch {}
    throw error
  }
}

function readFile(file, maxBytes) {
  const fd = fs.openSync(file, 'r')
  try {
    const stat = fs.fstatSync(fd)
    requireThat(stat.isFile() && stat.size > 0 && stat.size <= maxBytes, 'File is empty or too large.')
    const bytes = Buffer.alloc(stat.size)
    let offset = 0
    while (offset < bytes.length) {
      const n = fs.readSync(fd, bytes, offset, bytes.length - offset)
      requireThat(n, 'File changed while reading.')
      offset += n
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } finally {
    fs.closeSync(fd)
  }
}

function backup(file, data) {
  const bytes = serialize(data)
  const envelope = {
    format: 'Boardwise',
    version: 1,
    createdAt: new Date().toISOString(),
    checksum: digest(bytes),
    data,
  }
  atomicWrite(file, JSON.stringify(envelope))
}
function restore(file) {
  const parsed = JSON.parse(readFile(file, LIMIT + 1024))
  requireThat(parsed?.format === 'Boardwise' && parsed.version === 1, 'Unsupported Boardwise backup.')
  requireThat(parsed.checksum === digest(serialize(parsed.data)), 'Damaged or incomplete backup.')
  return parsed.data // Renderer previews this candidate. Only explicit confirmation writes it.
}

class Storage {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true })
    this.db = new DatabaseSync(path.join(dir, 'boardwise.sqlite'))
    try {
      this.initialize()
    } catch (error) {
      this.db.close()
      throw error
    }
  }
  initialize() {
    const db = this.db
    db.exec('PRAGMA busy_timeout=3000;PRAGMA trusted_schema=OFF;PRAGMA secure_delete=ON;')
    const version = db.prepare('PRAGMA user_version').get().user_version
    requireThat(version <= 1, 'This profile was saved with a newer Boardwise. Update before opening it.')
    if (version === 0)
      db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE profiles (slot INTEGER PRIMARY KEY, content TEXT NOT NULL, checksum TEXT NOT NULL) STRICT;
      CREATE TABLE preferences (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
      PRAGMA user_version=1;
      COMMIT;`)
    db.exec('PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;')
    // Verify both slots on startup, including when info() is requested before load().
    this.load()
  }
  load() {
    const rows = this.db.prepare('SELECT * FROM profiles ORDER BY slot').all()
    for (const row of rows) {
      if (row.checksum !== digest(row.content)) continue
      try {
        const data = JSON.parse(row.content)
        serialize(data)
        if (row.slot === 1) {
          this.recovered = 'Recovered the previous save. The last update was unreadable.'
          this.badSlot = true
        }
        return data
      } catch {}
    }
    requireThat(!rows.length, 'Boardwise could not read either save. The database has been preserved.')
    return null
  }
  save(data, reset = false) {
    const bytes = serialize(data)
    const db = this.db
    db.exec('BEGIN IMMEDIATE')
    try {
      if (reset) db.exec('DELETE FROM profiles')
      else if (!this.badSlot)
        db.exec('INSERT OR REPLACE INTO profiles SELECT 1,content,checksum FROM profiles WHERE slot=0')
      db.prepare('INSERT OR REPLACE INTO profiles VALUES(0,?,?)').run(bytes, digest(bytes))
      db.exec('COMMIT')
      this.badSlot = false
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    if (reset) db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  }
  getFolder() {
    return this.db.prepare("SELECT value FROM preferences WHERE name='coachFolder'").get()?.value
  }
  setFolder(folder) {
    this.db.prepare("INSERT OR REPLACE INTO preferences VALUES('coachFolder',?)").run(folder)
  }
  close() {
    this.db.close()
  }
}
module.exports = { Storage, atomicWrite, readFile, backup, restore }
