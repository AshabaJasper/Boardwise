import fs from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import ico from 'png-to-ico'
const mark = fs.readFileSync('public/mark.svg')
const frames = [16, 24, 32, 48, 64, 128, 256].map((width) =>
  new Resvg(mark, { fitTo: { mode: 'width', value: width } }).render().asPng(),
)
fs.writeFileSync('build/icon.ico', await ico(frames))
// PNG-backed ICNS entries keep the same knight silhouette at each display scale.
const png = (width) => new Resvg(mark, { fitTo: { mode: 'width', value: width } }).render().asPng()
const iconEntry = (kind, bytes) => {
  const head = Buffer.alloc(8)
  head.write(kind, 'ascii')
  head.writeUInt32BE(bytes.length + 8, 4)
  return Buffer.concat([head, bytes])
}
const sizes = { icp4: 16, icp5: 32, icp6: 64, ic07: 128, ic08: 256, ic09: 512, ic10: 1024 }
fs.writeFileSync('build/icon.png', png(512))
fs.writeFileSync(
  'build/icon.icns',
  iconEntry('icns', Buffer.concat(Object.entries(sizes).map(([kind, width]) => iconEntry(kind, png(width))))),
)
for (const name of [
  'react',
  'react-dom',
  'lucide-react',
  '@fontsource-variable/source-serif-4',
  '@fontsource-variable/dm-sans',
  'chess.js',
]) {
  const base = 'node_modules/' + name + '/'
  const src = fs.readdirSync(base).find((n) => n.startsWith('LICENSE'))
  if (src) fs.copyFileSync(base + src, 'notices/' + name.split('/').pop() + '-LICENSE.txt')
}
fs.copyFileSync('SOURCES.md', 'notices/SOURCES.md')
