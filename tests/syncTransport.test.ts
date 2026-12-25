import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pairingCode, keys, encrypt, decrypt } from '../src/syncTransport.ts'

test('grouped pairing code is normalized, invalid input never becomes a credential', async () => {
  assert.equal(pairingCode(' 0123-4567 89ab cdef ghjk mnpq rstv wxyz '), '0123456789ABCDEFGHJKMNPQRSTVWXYZ')
  for (const input of ['', '0'.repeat(31), 'O'.repeat(32), 'U'.repeat(32), '0'.repeat(33)]) {
    assert.equal(pairingCode(input), '')
    await assert.rejects(keys(input))
  }
})
test('a paired device reads the record, wrong keys and damaged transfers are rejected', async () => {
  const id = 'A'.repeat(32),
    a = await keys(id),
    b = await keys(id),
    other = await keys('B'.repeat(32))
  const record = { lesson: 'c01-l01', text: '♜'.repeat(20000) }
  const text = JSON.stringify(record)
  const first = await encrypt(a.key, text),
    second = await encrypt(a.key, text)
  assert.notEqual(first, second)
  assert.equal(a.token, b.token)
  assert.notEqual(a.token, other.token)
  assert.deepEqual(await decrypt(b.key, first), record)
  await assert.rejects(decrypt(other.key, first))
  await assert.rejects(decrypt(a.key, first.slice(0, -12)))
})
