import fs from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import ico from 'png-to-ico'
const mark = fs.readFileSync('public/mark.svg')
const frames = [16, 24, 32, 48, 64, 128, 256].map((width) =>
  new Resvg(mark, { fitTo: { mode: 'width', value: width } }).render().asPng(),
)
fs.writeFileSync('build/icon.ico', await ico(frames))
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
