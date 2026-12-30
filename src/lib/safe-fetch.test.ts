import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchPublicHttp, isPublicAddress } from './safe-fetch'

test('blocks loopback, private, link-local, and reserved addresses', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '172.16.2.3',
    '192.168.1.10',
    '169.254.169.254',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ]) assert.equal(isPublicAddress(address), false, `${address} must be blocked`)
})

test('allows representative globally routable addresses', () => {
  assert.equal(isPublicAddress('8.8.8.8'), true)
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true)
})

test('rejects non-HTTP protocols before making a network request', async () => {
  await assert.rejects(fetchPublicHttp('file:///etc/passwd'), /Only HTTP and HTTPS/)
})

test('rejects loopback targets before making a network request', async () => {
  await assert.rejects(fetchPublicHttp('http://127.0.0.1/'), /Private and reserved/)
})

test('rejects non-standard ports before making a network request', async () => {
  await assert.rejects(fetchPublicHttp('http://example.com:8080/'), /standard port/)
})