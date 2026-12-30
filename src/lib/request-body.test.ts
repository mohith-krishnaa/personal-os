import assert from 'node:assert/strict'
import test from 'node:test'
import { readJsonBody } from './request-body'

test('reads valid JSON within the configured byte limit', async () => {
  const request = new Request('http://localhost/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: 'hello' }),
  })
  const result = await readJsonBody(request, 100)
  assert.deepEqual(result, { ok: true, value: { query: 'hello' } })
})

test('rejects an oversized body from its declared length before reading it', async () => {
  const request = new Request('http://localhost/api', {
    method: 'POST',
    headers: { 'content-length': '101' },
    body: '{}',
  })
  assert.deepEqual(await readJsonBody(request, 100), {
    ok: false,
    status: 413,
    error: 'Request body is too large.',
  })
})

test('rejects a body that exceeds the limit while streaming', async () => {
  const request = new Request('http://localhost/api', {
    method: 'POST',
    body: JSON.stringify('x'.repeat(101)),
  })
  const result = await readJsonBody(request, 100)
  assert.deepEqual(result, {
    ok: false,
    status: 413,
    error: 'Request body is too large.',
  })
})

test('rejects invalid JSON', async () => {
  const request = new Request('http://localhost/api', { method: 'POST', body: '{' })
  assert.deepEqual(await readJsonBody(request, 100), {
    ok: false,
    status: 400,
    error: 'Request body must be valid JSON.',
  })
})
