import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { chapters, findTopics, locate, order, topics } from '../src/guide/topics'

const images = new URL('../public/guide/', import.meta.url)

test('The guide covers every workspace with named, searchable steps and both navigation paths', () => {
  for (const id of [
    'home',
    'board',
    'today',
    'learn',
    'puzzles',
    'lab',
    'play',
    'review',
    'progress',
    'arena',
    'study',
    'coach',
    'settings',
  ])
    assert(Object.hasOwn(topics, id), 'Missing topic ' + id)
  assert.equal(findTopics('calculation')[0]?.id, 'lab')
  assert.deepEqual(Object.keys(chapters).sort(), [...order].sort())
  for (const id of order) {
    const { name, icon, why } = topics[id]
    assert(name.trim() && icon && why.trim(), id)
    assert(locate(id, false).trim() && locate(id, true).trim(), id)
    assert.equal(findTopics(name)[0]?.id, id, name)
    const steps = chapters[id]
    assert(steps.length, id)
    assert.equal(new Set(steps.map((s) => s.title)).size, steps.length, id + ' repeats a step title')
    for (const step of steps) assert(step.title.trim() && step.text.trim(), step.image)
  }
})

// Read the canvas dimensions directly from each WebP header. Browser encoders
// can emit an extended header, a simple lossy frame, or a lossless frame.
function dimensions(file: string) {
  const data = readFileSync(new URL(file, images))
  assert.equal(data.toString('ascii', 0, 4), 'RIFF', file)
  assert.equal(data.readUInt32LE(4) + 8, data.length, file)
  assert.equal(data.toString('ascii', 8, 12), 'WEBP', file)
  switch (data.toString('ascii', 12, 16)) {
    case 'VP8X':
      return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]
    case 'VP8 ':
      assert.equal(data.readUIntBE(23, 3), 0x9d012a, file)
      return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff]
    case 'VP8L': {
      assert.equal(data[20], 0x2f, file)
      const bits = data.readUInt32LE(21)
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
    }
    default:
      assert.fail('Unknown WebP header in ' + file)
  }
}

test('Each guide step has one 16:9 screenshot and a highlight fully inside it', () => {
  const files = new Set<string>()
  for (const id of order) {
    for (const { image, rect } of chapters[id]) {
      assert.match(image, /^[a-z]+-[a-z0-9-]+$/)
      assert(image.startsWith(id + '-'), image)
      const file = image + '.webp'
      assert(!files.has(file), 'Duplicate guide image ' + file)
      files.add(file)
      const [width, height] = dimensions(file)
      // Both the CSS crop and the device-scaled screenshot can round to a pixel.
      assert(width > 0 && height > 0 && Math.abs((width * 9) / 16 - height) <= 2, file)
      assert(rect.length === 4 && rect.every(Number.isFinite), image)
      const [x, y, w, h] = rect
      assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 100 && y + h <= 100, image + ' ' + rect)
    }
  }
  assert.deepEqual(
    readdirSync(images)
      .filter((f) => /\.webp$/i.test(f))
      .sort(),
    [...files].sort(),
  )
})

test('Guide searches land on the matching screenshot, including notation and settings', () => {
  const matches = (query: string) => findTopics(query).map(({ id, index }) => chapters[id][index].image)
  assert(matches('  rD7 ').includes('coach-read'))
  assert.equal(matches('recurring mistake')[0], 'today-focus')
  assert.equal(matches('clock')[0], 'play-clock')
  assert.equal(matches('reset')[0], 'settings-reset')
  assert.equal(matches('pair  a phone')[0], 'settings-link')
  assert.deepEqual(matches("king's escape"), matches('King’s escape'))
  assert.deepEqual(matches('no such topic in boardwise'), [])
})
