// Run electron-builder on the host OS so native executables and helper apps match.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const mac = process.platform === 'darwin'
const win = process.platform === 'win32'
const cpu = process.arch
assert(['x64', 'arm64'].includes(cpu), 'Expected an Intel x64 or ARM64 desktop')
assert(['darwin', 'win32', 'linux'].includes(process.platform))
const suffix = cpu === 'x64' ? '' : '-' + cpu
const base = path.resolve('release')
const dir = path.join(base, (mac ? 'mac' : win ? 'win' : 'linux') + suffix + (mac ? '' : '-unpacked'))
const bundle = path.join(dir, 'Boardwise.app')
const executable = mac
  ? path.join(bundle, 'Contents', 'MacOS', 'Boardwise')
  : path.join(dir, win ? 'Boardwise.exe' : 'boardwise')
const resources = mac ? path.join(bundle, 'Contents', 'Resources') : path.join(dir, 'resources')
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' })
assert(fs.existsSync(executable), 'Missing native executable ' + executable)
for (const name of ['app.asar', 'docs/LICENSE', 'docs/README.md', 'notices/SOURCES.md'])
  assert(fs.statSync(path.join(resources, name)).size > 0)
for (const file of fs.readdirSync('engine'))
  assert.deepEqual(
    fs.readFileSync(path.join(resources, 'engine', file)),
    fs.readFileSync(path.join('engine', file)),
  )
const op = process.argv[2]
if (op === 'archive') {
  const name = path.join(base, 'Boardwise-' + pkg.version + '-' + (mac ? 'macOS' : 'Linux') + '-' + cpu)
  if (mac) {
    run('codesign', ['--force', '--deep', '--sign', '-', bundle])
    run('codesign', ['--verify', '--deep', '--strict', bundle])
    run('ditto', ['-c', '-k', '--keepParent', bundle, name + '.zip'])
  } else if (!win) {
    run('tar', [
      '-czf',
      name + '.tar.gz',
      '--transform=flags=r;s/^' + path.basename(dir) + '/Boardwise/',
      '-C',
      base,
      path.basename(dir),
    ])
  } else run(process.execPath, ['tools/verify-release.mjs', executable])
} else {
  assert(['test', 'smoke'].includes(op))
  const tests =
    op === 'smoke'
      ? ['tests/desktop-smoke.mjs']
      : pkg.scripts.ui.split(' && ').map((s) => s.replace(/^node /, ''))
  for (const test of tests) run(process.execPath, [test, executable])
}
