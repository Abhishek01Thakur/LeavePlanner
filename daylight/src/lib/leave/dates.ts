/**
 * Calendar-date helpers. Dates are `YYYY-MM-DD` strings and all arithmetic is done in UTC,
 * so a date is never shifted by the browser or server time zone.
 */

export type YMD = string

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const VIEW_DAYS = 10
export const VIEW_STEP_DAYS = 14

function parts(ymd: YMD): [number, number, number] {
  const m = YMD_RE.exec(ymd)
  if (!m) throw new Error(`Invalid date: ${ymd}`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function toUTC(ymd: YMD): Date {
  const [y, mo, d] = parts(ymd)
  return new Date(Date.UTC(y, mo - 1, d))
}

function fromUTC(date: Date): YMD {
  return date.toISOString().slice(0, 10)
}

/** True when `value` is a real calendar date in `YYYY-MM-DD` form. */
export function isValidYMD(value: unknown): value is YMD {
  if (typeof value !== 'string') return false
  const m = YMD_RE.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

/** Accepts `YYYY-MM-DD` or an ISO timestamp and returns the calendar date part. */
export function normaliseYMD(value: unknown): YMD | null {
  if (typeof value !== 'string') return null
  const candidate = value.slice(0, 10)
  return isValidYMD(candidate) ? candidate : null
}

/** Stored form for the Payload `date` field: midday UTC so no time zone can move the day. */
export const toStoredDate = (ymd: YMD): string => `${ymd}T12:00:00.000Z`
export const fromStoredDate = (iso: string): YMD => iso.slice(0, 10)

export function addDays(ymd: YMD, n: number): YMD {
  const dt = toUTC(ymd)
  dt.setUTCDate(dt.getUTCDate() + n)
  return fromUTC(dt)
}

/** 0 = Sunday … 6 = Saturday */
export const weekdayIndex = (ymd: YMD): number => toUTC(ymd).getUTCDay()
export const isWeekday = (ymd: YMD): boolean => {
  const w = weekdayIndex(ymd)
  return w >= 1 && w <= 5
}

export function mondayOf(ymd: YMD): YMD {
  const w = weekdayIndex(ymd)
  const diff = w === 0 ? -6 : 1 - w
  return addDays(ymd, diff)
}

/** Today's calendar date in the given IANA time zone (defaults to the server's). */
export function todayYMD(timeZone?: string): YMD {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || undefined,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** `?start=` parsing: any valid date snaps to its Monday; anything else falls back to this week's Monday. */
export function parseStart(param: unknown, today: YMD): YMD {
  const ymd = normaliseYMD(param)
  return mondayOf(ymd ?? today)
}

/** The `count` working days (Mon–Fri) starting at `start`. */
export function workingDays(start: YMD, count = VIEW_DAYS): YMD[] {
  const out: YMD[] = []
  let cur = start
  while (out.length < count) {
    if (isWeekday(cur)) out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

export function dayParts(ymd: YMD) {
  const [y, m, d] = parts(ymd)
  const w = weekdayIndex(ymd)
  return {
    year: y,
    month: m,
    day: d,
    monthName: MONTHS[m - 1],
    monthShort: MONTHS[m - 1].slice(0, 3),
    weekdayShort: WEEKDAYS_SHORT[w],
    weekdayLong: WEEKDAYS_LONG[w],
  }
}

/** "March 10 – 21, 2025", "March 24 – April 4, 2025", "December 29, 2025 – January 9, 2026" */
export function rangeLabel(start: YMD, end: YMD): string {
  const a = dayParts(start)
  const b = dayParts(end)
  if (a.year !== b.year) return `${a.monthName} ${a.day}, ${a.year} – ${b.monthName} ${b.day}, ${b.year}`
  if (a.month !== b.month) return `${a.monthName} ${a.day} – ${b.monthName} ${b.day}, ${b.year}`
  return `${a.monthName} ${a.day} – ${b.day}, ${b.year}`
}

/** "Mar 10–21", "Mar 24–Apr 4" */
export function shortRangeLabel(start: YMD, end: YMD): string {
  const a = dayParts(start)
  const b = dayParts(end)
  if (start === end) return `${a.monthShort} ${a.day}`
  if (a.month === b.month && a.year === b.year) return `${a.monthShort} ${a.day}–${b.day}`
  return `${a.monthShort} ${a.day}–${b.monthShort} ${b.day}`
}

/** "Tue 11 Mar 2025" */
export function longDayLabel(ymd: YMD): string {
  const p = dayParts(ymd)
  return `${p.weekdayShort} ${p.day} ${p.monthShort} ${p.year}`
}

/** Leave year a date belongs to, for a leave year starting on the 1st of `startMonth` (1–12). */
export function leaveYearOf(ymd: YMD, startMonth = 1): number {
  const [y, m] = parts(ymd)
  return m >= startMonth ? y : y - 1
}

/** First and last calendar date of the month containing `ymd`. */
export function monthBounds(ymd: YMD): { from: YMD; to: YMD } {
  const [y, m] = parts(ymd)
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const nextFrom = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { from, to: addDays(nextFrom, -1) }
}

/** First and last calendar date of a leave year. */
export function leaveYearBounds(leaveYear: number, startMonth = 1): { from: YMD; to: YMD } {
  const mm = String(startMonth).padStart(2, '0')
  const from = `${leaveYear}-${mm}-01`
  const nextFrom = `${leaveYear + 1}-${mm}-01`
  return { from, to: addDays(nextFrom, -1) }
}
