// Integer-pence money helpers. No floating point arithmetic touches stored amounts.

export function roundHalfUpDiv(numerator: number, denominator: number): number {
  if (denominator <= 0) throw new Error('Denominator must be positive')
  return Math.floor((numerator * 2 + denominator) / (2 * denominator))
}

/** Supported charge for a visit: agreed hourly rate × delivered minutes ÷ 60, rounded half-up to the penny. */
export function visitChargePence(ratePencePerHour: number, deliveredMinutes: number): number {
  return roundHalfUpDiv(ratePencePerHour * deliveredMinutes, 60)
}

const gbp = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatGBP(pence: number, opts: { signed?: boolean } = {}): string {
  const sign = pence < 0 ? '\u2212' : opts.signed && pence > 0 ? '+' : ''
  return sign + gbp.format(Math.abs(pence) / 100)
}

export function formatGBPCompact(pence: number): string {
  const pounds = pence / 100
  if (Math.abs(pounds) >= 10000) {
    return '£' + new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(Math.round(pounds))
  }
  return formatGBP(pence)
}

/**
 * Strictly parse a non-negative money string into integer pence.
 * Accepts "24", "24.5", "24.50", "£24.50", "1,234.56". Rejects negatives, >2 decimals and formulas.
 */
export function parsePence(input: unknown): number | null {
  if (typeof input !== 'string') return null
  let s = input.trim()
  if (!s) return null
  if (s.startsWith('=') || s.startsWith('+') || s.startsWith('@')) return null
  s = s.replace(/^£/, '')
  if (s.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return null
  s = s.replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  const pence = Number(whole) * 100 + Number((frac + '00').slice(0, 2))
  if (!Number.isSafeInteger(pence) || pence < 0) return null
  return pence
}

/** Strictly parse a non-negative integer string. Rejects decimals, formulas and whitespace-only values. */
export function parseInteger(input: unknown): number | null {
  if (typeof input !== 'string') return null
  const s = input.trim()
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  if (!Number.isSafeInteger(n)) return null
  return n
}

export function formatHours(minutes: number): string {
  const hours = minutes / 60
  const rounded = Math.round(hours * 100) / 100
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(rounded) + (rounded === 1 ? ' hour' : ' hours')
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return m + ' min'
  if (m === 0) return h + ' h'
  return h + ' h ' + m + ' min'
}

export function formatPercent(numerator: number, denominator: number): string {
  if (!denominator) return '0%'
  return new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 }).format(numerator / denominator)
}
