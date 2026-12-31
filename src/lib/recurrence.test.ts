import assert from 'node:assert/strict'
import test from 'node:test'
import { nextOccurrence, validateRecurrence } from './recurrence'

test('daily recurrence advances by the configured interval', () => {
  const next = nextOccurrence(new Date('2026-01-01T09:00:00Z'), { frequency: 'DAILY', interval: 3 })
  assert.equal(next.toISOString(), '2026-01-04T09:00:00.000Z')
})

test('weekly recurrence advances to another selected weekday in the same cycle', () => {
  const next = nextOccurrence(new Date('2026-01-05T09:00:00Z'), {
    frequency: 'WEEKLY',
    interval: 1,
    weekdays: [1, 3],
    anchorDate: '2026-01-05T09:00:00Z',
  })
  assert.equal(next.toISOString(), '2026-01-07T09:00:00.000Z')
})

test('weekly interval is anchored to the recurrence cycle', () => {
  const next = nextOccurrence(new Date('2026-01-07T09:00:00Z'), {
    frequency: 'WEEKLY',
    interval: 2,
    weekdays: [1, 3],
    anchorDate: '2026-01-05T09:00:00Z',
  })
  assert.equal(next.toISOString(), '2026-01-19T09:00:00.000Z')
})

test('monthly recurrence clamps day 31 to shorter months without losing the anchor', () => {
  const rule = { frequency: 'MONTHLY' as const, interval: 1, dayOfMonth: 31, anchorDayOfMonth: 31 }
  const february = nextOccurrence(new Date('2026-01-31T09:00:00Z'), rule)
  const march = nextOccurrence(february, rule)
  assert.equal(february.toISOString(), '2026-02-28T09:00:00.000Z')
  assert.equal(march.toISOString(), '2026-03-31T09:00:00.000Z')
})

test('daily recurrence preserves local wall time across spring-forward DST', () => {
  const next = nextOccurrence(new Date('2026-03-07T14:00:00Z'), {
    frequency: 'DAILY',
    interval: 1,
    timezone: 'America/New_York',
  })
  assert.equal(next.toISOString(), '2026-03-08T13:00:00.000Z')
})

test('daily recurrence preserves local wall time across fall-back DST', () => {
  const next = nextOccurrence(new Date('2026-10-31T13:00:00Z'), {
    frequency: 'DAILY',
    interval: 1,
    timezone: 'America/New_York',
  })
  assert.equal(next.toISOString(), '2026-11-01T14:00:00.000Z')
})

test('weekly recurrence preserves local wall time when DST changes', () => {
  const next = nextOccurrence(new Date('2026-03-02T14:00:00Z'), {
    frequency: 'WEEKLY',
    interval: 1,
    weekdays: [1],
    anchorDate: '2026-03-02T14:00:00Z',
    timezone: 'America/New_York',
  })
  assert.equal(next.toISOString(), '2026-03-09T13:00:00.000Z')
})

test('monthly recurrence keeps the anchor day and local time across DST', () => {
  const rule = {
    frequency: 'MONTHLY' as const,
    interval: 1,
    dayOfMonth: 31,
    anchorDayOfMonth: 31,
    timezone: 'America/New_York',
  }
  const february = nextOccurrence(new Date('2026-01-31T14:00:00Z'), rule)
  const march = nextOccurrence(february, rule)
  assert.equal(february.toISOString(), '2026-02-28T14:00:00.000Z')
  assert.equal(march.toISOString(), '2026-03-31T13:00:00.000Z')
})

test('invalid weekly rules are rejected', () => {
  assert.throws(() => validateRecurrence({
    frequency: 'WEEKLY',
    interval: 1,
    weekdays: [],
    anchorDate: '2026-01-05T09:00:00Z',
  }))
})

test('invalid recurrence timezones are rejected', () => {
  assert.throws(() => validateRecurrence({
    frequency: 'DAILY',
    interval: 1,
    timezone: 'Mars/Olympus',
  }), /valid IANA timezone/)
})
