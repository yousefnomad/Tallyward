// Date helpers. Calendar dates are ISO YYYY-MM-DD strings; arithmetic uses UTC so DST never shifts a calendar day.
// Instants (with Z or an offset) are attributed to Europe/London before their date is taken.

export const LONDON_TZ = 'Europe/London'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function isoFromUTCParts(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function dateToUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function addDays(iso: string, days: number): string {
  const dt = new Date(dateToUTC(iso) + days * 86400000)
  return isoFromUTCParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

/** Whole calendar days from b to a (a − b). */
export function daysBetween(a: string, b: string): number {
  return Math.round((dateToUTC(a) - dateToUTC(b)) / 86400000)
}

/** Monday = 0 … Sunday = 6. */
export function mondayIndex(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

/** Monday of the Monday–Sunday week containing the date. */
export function weekStart(iso: string): string {
  return addDays(iso, -mondayIndex(iso))
}

export function weekEnd(iso: string): string {
  return addDays(weekStart(iso), 6)
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7)
}

export function monthStart(month: string): string {
  return month + '-01'
}

export function monthEnd(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month}-${String(last).padStart(2, '0')}`
}

const LONDON_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: LONDON_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export interface LondonParts {
  date: string
  time: string
}

/**
 * Split a scheduled/actual start value into a Europe/London calendar date and HH:mm time.
 * - "YYYY-MM-DDTHH:mm" (no zone) is treated as London wall time.
 * - Values with "Z" or ±hh:mm are converted to Europe/London (handles GMT/BST).
 * Returns null when the value is malformed.
 */
export function londonParts(value: unknown): LondonParts | null {
  if (typeof value !== 'string') return null
  const s = value.trim()
  const naive = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/)
  if (naive) {
    if (!isValidISODate(naive[1])) return null
    const hh = Number(naive[2])
    const mm = Number(naive[3])
    if (hh > 23 || mm > 59) return null
    return { date: naive[1], time: `${naive[2]}:${naive[3]}` }
  }
  // Instant with an explicit zone
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) return null
  const t = Date.parse(s)
  if (Number.isNaN(t)) return null
  const parts = LONDON_PARTS.formatToParts(new Date(t))
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  const date = `${get('year')}-${get('month')}-${get('day')}`
  if (!isValidISODate(date)) return null
  return { date, time: `${get('hour')}:${get('minute')}` }
}

const UK_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const UK_DATE_SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const UK_WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export function formatUKDate(iso: string): string {
  if (!isValidISODate(iso)) return iso
  return UK_DATE.format(new Date(dateToUTC(iso)))
}

export function formatUKDateShort(iso: string): string {
  if (!isValidISODate(iso)) return iso
  return UK_DATE_SHORT.format(new Date(dateToUTC(iso)))
}

export function formatUKWeekdayDate(iso: string): string {
  if (!isValidISODate(iso)) return iso
  return UK_WEEKDAY.format(new Date(dateToUTC(iso)))
}

export function formatMonthLabel(month: string): string {
  const d = new Date(dateToUTC(month + '-01'))
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
}

export function todayLondon(now: Date = new Date()): string {
  const parts = LONDON_PARTS.formatToParts(now)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function nowLondonStamp(now: Date = new Date()): string {
  const parts = LONDON_PARTS.formatToParts(now)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`
}
