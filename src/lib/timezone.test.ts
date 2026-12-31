import assert from 'node:assert/strict'
import test from 'node:test'
import { localDateTimeToUtc, parseLocalDateTime } from './timezone'

test('converts local daylight-saving dates to the correct UTC offset', () => {
  assert.equal(localDateTimeToUtc('2026-03-07T09:00', 'America/New_York').toISOString(), '2026-03-07T14:00:00.000Z')
  assert.equal(localDateTimeToUtc('2026-03-08T09:00', 'America/New_York').toISOString(), '2026-03-08T13:00:00.000Z')
})

test('handles fall-back ambiguity using the earlier instant', () => {
  assert.equal(localDateTimeToUtc('2026-11-01T01:30', 'America/New_York').toISOString(), '2026-11-01T05:30:00.000Z')
})

test('moves nonexistent spring-forward times forward across the gap', () => {
  assert.equal(localDateTimeToUtc('2026-03-08T02:30', 'America/New_York').toISOString(), '2026-03-08T07:30:00.000Z')
})

test('rejects invalid local dates and invalid timezones', () => {
  assert.throws(() => parseLocalDateTime('2026-02-30T09:00'), /valid calendar range/)
  assert.throws(() => localDateTimeToUtc('2026-02-28T09:00', 'Mars/Olympus'), /valid IANA timezone/)
})
