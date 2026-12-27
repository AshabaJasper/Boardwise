import { build } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'

const root = path.resolve('mobile')
const outDir = path.resolve('phone-dist')
const target = (name) => path.join(outDir, name)
await build({
  root,
  publicDir: path.resolve('public'),
  base: './',
  plugins: [
    {
      name: 'phone-effects',
      enforce: 'pre',
      // Reuse the same Kenney clips in PCM for devices without Ogg decoding.
      resolveId(source) {
        const clip = /^\.\/effects\/([\w-]+)\.ogg\?inline$/.exec(source)
        if (clip) return path.join(root, 'effects', clip[1] + '.wav') + '?inline'
      },
    },
  ],
  build: {
    target: ['chrome105', 'safari16'],
    outDir,
    emptyOutDir: true,
    commonjsOptions: { include: [/node_modules/, /\.cjs$/] },
  },
})
fs.mkdirSync(target('engine'))
for (const file of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm', 'Copying.txt'])
  fs.copyFileSync('engine/' + file, target('engine/' + file))
fs.cpSync('notices', target('notices'), { recursive: true })
fs.copyFileSync('LICENSE', target('LICENSE.txt'))
// The manifest's relative launch URL, scope, and icons must resolve from the app root.
fs.copyFileSync('mobile/app.webmanifest', target('app.webmanifest'))
const html = fs.readFileSync(target('index.html'), 'utf8')
fs.writeFileSync(
  target('index.html'),
  html.replace('</head>', '  <link rel="manifest" href="./app.webmanifest" />\n  </head>'),
)

const mark = fs.readFileSync('public/mark.svg', 'utf8')
const knight = mark.slice(mark.indexOf('>') + 1, mark.lastIndexOf('</svg>'))
for (const [name, size, inset] of [
  ['touch', 180, 5],
  ['icon-192', 192, 0],
  ['icon-512', 512, 0],
  ['maskable', 512, 10],
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#102f24"/><g transform="translate(${inset} ${inset}) scale(${1 - inset / 32})">${knight}</g></svg>`
  fs.writeFileSync(
    target(name + '.png'),
    new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  )
}

const assets = fs
  .readdirSync(outDir, { recursive: true })
  .filter((file) => fs.statSync(target(file)).isFile())
  .map((file) => file.replaceAll('\\', '/'))
  .sort()
const worker = fs.readFileSync('mobile/offline.js', 'utf8')
const revision = createHash('sha256').update(worker)
// Combine the small files into a single request for high-latency mobile networks.
const types = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
const packed = []
const files = []
let bytes = 0
for (const file of assets) {
  const content = fs.readFileSync(target(file))
  const mime = types[path.extname(file)]
  if (mime && content.length < 48000) packed.push([file, mime, content.toString('base64')])
  else files.push([file, content.length, createHash('sha256').update(content).digest('hex')])
  revision.update(file).update(content)
  bytes += content.length
}
const id = revision.digest('hex').slice(0, 20)
const bundle = Buffer.from(JSON.stringify(packed))
const bundleName = 'offline-' + id + '.json'
fs.writeFileSync(target(bundleName), bundle)
const inventory = { bundle: bundleName, packed: packed.map(([file]) => file), files }
fs.writeFileSync(
  target('sw.js'),
  worker.replace('__REVISION__', id).replace("'__INVENTORY__'", JSON.stringify(inventory)),
)
console.log(`Offline version ${id}, ${assets.length} files, ${(bytes / 1e6).toFixed(2)} MB`)
