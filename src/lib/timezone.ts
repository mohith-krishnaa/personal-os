export type ZonedDateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
  weekday: number
}

export type LocalDateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
}

export function isValidTimeZone(value: string): boolean {
  const timeZone = value.trim()
  if (!timeZone || timeZone.length > 100) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0)
    return true
  } catch {
    return false
  }
}

export function assertValidTimeZone(value: string): string {
  const timeZone = value.trim()
  if (!isValidTimeZone(timeZone)) throw new Error('Timezone must be a valid IANA timezone.')
  return timeZone
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

export function getZonedParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const tz = assertValidTimeZone(timeZone)
  const values: Record<string, number> = {}
  for (const part of formatterFor(tz).formatToParts(date)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value)
  }
  const timestamp = date.getTime()
  const millisecond = ((timestamp % 1000) + 1000) % 1000
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
    millisecond,
    weekday: new Date(Date.UTC(values.year, values.month - 1, values.day)).getUTCDay(),
  }
}

function getOffsetMs(timestamp: number, timeZone: string) {
  const parts = getZonedParts(new Date(timestamp), timeZone)
  const wallClockAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return wallClockAsUtc - Math.floor(timestamp / 1000) * 1000
}

function wallClockValue(parts: LocalDateTimeParts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond)
}

function matchesWallClock(actual: ZonedDateTimeParts, expected: LocalDateTimeParts) {
  return actual.year === expected.year
    && actual.month === expected.month
    && actual.day === expected.day
    && actual.hour === expected.hour
    && actual.minute === expected.minute
    && actual.second === expected.second
}

/**
 * Converts a wall-clock date/time in an IANA timezone to an absolute instant.
 * Ambiguous fall-back times select the earlier instant. Nonexistent spring-forward
 * times use compatible disambiguation: they move forward across the gap.
 */
export function zonedDateTimeToUtc(parts: LocalDateTimeParts, timeZone: string): Date {
  const tz = assertValidTimeZone(timeZone)
  const target = wallClockValue(parts)
  const offsets = new Set<number>()
  for (const sample of [target - 36 * 60 * 60 * 1000, target, target + 36 * 60 * 60 * 1000]) {
    offsets.add(getOffsetMs(sample, tz))
  }

  const candidates = Array.from(offsets, offset => target - offset)
  const matching = candidates.filter(candidate => matchesWallClock(getZonedParts(new Date(candidate), tz), parts))
  if (matching.length) return new Date(Math.min(...matching))

  // The local time falls inside a spring-forward gap. Pick the earliest mapped
  // instant whose wall-clock value is after the requested time.
  const afterGap = candidates
    .map(candidate => ({ candidate, actual: getZonedParts(new Date(candidate), tz) }))
    .filter(({ actual }) => wallClockValue({ ...actual, millisecond: 0 }) > wallClockValue({ ...parts, millisecond: 0 }))
    .sort((a, b) => a.candidate - b.candidate)
  if (afterGap.length) return new Date(afterGap[0].candidate)

  throw new Error('Local date/time could not be resolved in the selected timezone.')
}

export function parseLocalDateTime(value: string): LocalDateTimeParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value)
  if (!match) throw new Error('Local date/time must use YYYY-MM-DDTHH:mm format.')

  const [year, month, day, hour, minute] = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5])]
  const second = match[6] ? Number(match[6]) : 0
  const millisecond = match[7] ? Number(match[7].padEnd(3, '0')) : 0
  const calendarCheck = new Date(Date.UTC(year, month - 1, day))
  const validCalendarDate = calendarCheck.getUTCFullYear() === year
    && calendarCheck.getUTCMonth() === month - 1
    && calendarCheck.getUTCDate() === day

  if (!validCalendarDate || hour > 23 || minute > 59 || second > 59) {
    throw new Error('Local date/time is outside the valid calendar range.')
  }

  return { year, month, day, hour, minute, second, millisecond }
}

export function localDateTimeToUtc(value: string, timeZone: string): Date {
  return zonedDateTimeToUtc(parseLocalDateTime(value), timeZone)
}

export function calendarParts(parts: { year: number; month: number; day: number }) {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

export function addCalendarDays(parts: { year: number; month: number; day: number }, days: number) {
  return calendarParts({ year: parts.year, month: parts.month, day: parts.day + days })
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function addCalendarMonths(parts: { year: number; month: number; day: number }, months: number) {
  const monthIndex = parts.year * 12 + (parts.month - 1) + months
  const year = Math.floor(monthIndex / 12)
  const month = ((monthIndex % 12) + 12) % 12 + 1
  return { year, month, day: Math.min(parts.day, daysInMonth(year, month)) }
}

export function startOfLocalWeekDayNumber(parts: { year: number; month: number; day: number }) {
  const dayNumber = Date.UTC(parts.year, parts.month - 1, parts.day)
  const weekday = new Date(dayNumber).getUTCDay()
  return dayNumber - weekday * 24 * 60 * 60 * 1000
}

export function zonedDateTimeToUtcParts(date: Date, timeZone: string) {
  return getZonedParts(date, timeZone)
}
