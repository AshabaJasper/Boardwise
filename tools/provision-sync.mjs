// Run locally once on the owner's desktop. Never commit the generated file.
import fs from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import os from 'node:os'

const base =
  process.platform === 'win32'
    ? process.env.APPDATA
    : process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Application Support')
      : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config')
const file = process.argv[2] || path.join(base, 'Boardwise', 'sync.key')
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const code = Array.from(randomBytes(32), (byte) => alphabet[byte & 31]).join('')
const sha = (text) => createHash('sha256').update(text).digest('hex')
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, code, { flag: 'wx', mode: 0o600 })
process.stdout.write(sha(sha('Boardwise/access/v1/' + code)))
