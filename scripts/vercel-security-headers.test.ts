import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const rule = config.headers?.find((item: { source?: string }) => item.source === '/(.*)')
const headers = Object.fromEntries((rule?.headers ?? []).map((header: { key: string; value: string }) => [header.key.toLowerCase(), header.value]))

test('Vercel applies baseline security headers to every response', () => {
  assert.ok(rule, 'catch-all header rule exists')
  assert.equal(headers['x-content-type-options'], 'nosniff')
  assert.equal(headers['x-frame-options'], 'DENY')
  assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin')
  assert.equal(headers['permissions-policy'], 'camera=(), microphone=(), geolocation=()')
  assert.equal(headers['x-permitted-cross-domain-policies'], 'none')
  assert.match(headers['strict-transport-security'], /^max-age=31536000$/)
})

test('Vercel cron configuration remains present alongside response headers', () => {
  assert.deepEqual(config.crons, [{ path: '/api/reminders/deliver', schedule: '*/5 * * * *' }])
})
