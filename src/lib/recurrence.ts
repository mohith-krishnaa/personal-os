import {
  addCalendarDays,
  addCalendarMonths,
  assertValidTimeZone,
  daysInMonth,
  getZonedParts,
  isValidTimeZone,
  startOfLocalWeekDayNumber,
  zonedDateTimeToUtc,
} from '@/lib/timezone'

export type RecurrenceRule =
  | { frequency: 'DAILY'; interval: number; timezone?: string }
  | { frequency: 'WEEKLY'; interval: number; weekdays: number[]; anchorDate: string; timezone?: string }
  | { frequency: 'MONTHLY'; interval: number; dayOfMonth: number; anchorDayOfMonth?: number; timezone?: string }

function weeksFromAnchor(date: { year: number; month: number; day: number }, anchorDate: { year: number; month: number; day: number }) {
  const diff = startOfLocalWeekDayNumber(date) - startOfLocalWeekDayNumber(anchorDate)
  return Math.floor(diff / (7 * 24 * 60 * 60 * 1000))
}

function weekdayOf(parts: { year: number; month: number; day: number }) {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
}

export function nextOccurrence(from: Date, rule: RecurrenceRule): Date {
  if (Number.isNaN(from.getTime())) throw new Error('Recurrence start date is invalid.')
  const timeZone = assertValidTimeZone(rule.timezone?.trim() || 'UTC')
  const local = getZonedParts(from, timeZone)
  const time = { hour: local.hour, minute: local.minute, second: local.second, millisecond: local.millisecond }
  const date = { year: local.year, month: local.month, day: local.day }

  if (rule.frequency === 'DAILY') {
    return zonedDateTimeToUtc({ ...addCalendarDays(date, rule.interval), ...time }, timeZone)
  }

  if (rule.frequency === 'MONTHLY') {
    const target = addCalendarMonths(date, rule.interval)
    const anchorDay = rule.anchorDayOfMonth ?? rule.dayOfMonth
    return zonedDateTimeToUtc({
      ...target,
      day: Math.min(anchorDay, daysInMonth(target.year, target.month)),
      ...time,
    }, timeZone)
  }

  const anchorDate = new Date(rule.anchorDate)
  if (Number.isNaN(anchorDate.getTime())) throw new Error('Weekly recurrence anchor date is invalid.')
  const anchorLocal = getZonedParts(anchorDate, timeZone)
  const wanted = new Set(rule.weekdays)
  let candidateDate = date

  for (let i = 1; i <= 7 * (rule.interval + 1); i += 1) {
    candidateDate = addCalendarDays(candidateDate, 1)
    if (!wanted.has(weekdayOf(candidateDate))) continue

    const weekIndex = weeksFromAnchor(candidateDate, anchorLocal)
    if (weekIndex >= 0 && weekIndex % rule.interval === 0) {
      return zonedDateTimeToUtc({ ...candidateDate, ...time }, timeZone)
    }
  }

  throw new Error('Could not calculate the next weekly occurrence.')
}

export function validateRecurrence(rule: RecurrenceRule) {
  if (!Number.isInteger(rule.interval) || rule.interval < 1) {
    throw new Error('Recurrence interval must be a positive integer.')
  }

  if (rule.timezone !== undefined && !isValidTimeZone(rule.timezone)) {
    throw new Error('Recurrence timezone must be a valid IANA timezone.')
  }

  if (rule.frequency === 'WEEKLY') {
    if (!rule.weekdays.length || rule.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
      throw new Error('Weekly recurrence needs valid weekdays.')
    }
    if (Number.isNaN(Date.parse(rule.anchorDate))) {
      throw new Error('Weekly recurrence needs a valid anchor date.')
    }
  }

  if (rule.frequency === 'MONTHLY') {
    if (!Number.isInteger(rule.dayOfMonth) || rule.dayOfMonth < 1 || rule.dayOfMonth > 31) {
      throw new Error('Monthly recurrence needs a day from 1 to 31.')
    }
    if (rule.anchorDayOfMonth != null && (!Number.isInteger(rule.anchorDayOfMonth) || rule.anchorDayOfMonth < 1 || rule.anchorDayOfMonth > 31)) {
      throw new Error('Monthly recurrence anchor day must be from 1 to 31.')
    }
  }
}
