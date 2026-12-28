// CSV parsing, column mapping, row-level validation and formula-safe export escaping.
// No formula is ever evaluated: spreadsheet-style cells ("=…", "+…", "@…") are rejected on import.
import type { InvoiceLine, Order, Payment, SheetRow, TableName, Visit } from './types'
import { TABLE_COLUMNS } from './fixtures'
import { isValidISODate, londonParts } from './dates'
import { parseInteger } from './money'
import { RULES } from './rules'

export const TABLES: TableName[] = ['orders', 'visits', 'invoices', 'payments']

export const TABLE_LABELS: Record<TableName, string> = {
  orders: 'Funding orders',
  visits: 'Delivered visits',
  invoices: 'Invoice lines',
  payments: 'Payments',
}

export const TABLE_PURPOSE: Record<TableName, string> = {
  orders: 'Who is authorised for which care, at what rate and weekly limit, and until when.',
  visits: 'Care actually delivered: scheduled and actual start and minutes.',
  invoices: 'What was billed, against which visit, for which period and with what due date.',
  payments: 'Cash received against whole invoices. Several payments per invoice are allowed.',
}

export const PRIMARY_KEY: Record<TableName, string[]> = {
  orders: ['order_id'],
  visits: ['visit_id'],
  invoices: ['invoice_id', 'line_id'],
  payments: ['payment_id'],
}

export const VISIT_STATUSES = ['completed', 'cancelled', 'missed', 'scheduled'] as const

// ---------------------------------------------------------------------------
// Parsing (RFC 4180-style, comma separated, quoted fields, CRLF or LF)
// ---------------------------------------------------------------------------

export interface ParsedCsv {
  headers: string[]
  rows: string[][]
}

export function parseCsv(text: string): ParsedCsv {
  const src = text.replace(/^\uFEFF/, '')
  const records: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      cell += ch
      i++
      continue
    }
    if (ch === '"' && cell === '') {
      inQuotes = true
      i++
      continue
    }
    if (ch === ',') {
      row.push(cell)
      cell = ''
      i++
      continue
    }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      cell = ''
      records.push(row)
      row = []
      i++
      continue
    }
    cell += ch
    i++
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    records.push(row)
  }
  const nonEmpty = records.filter(r => r.some(c => c.trim() !== ''))
  const headers = (nonEmpty.shift() ?? []).map(h => h.trim())
  return { headers, rows: nonEmpty }
}

// ---------------------------------------------------------------------------
// Header detection: which table is this, and which column is which?
// ---------------------------------------------------------------------------

const ALIASES: Record<string, string[]> = {
  order_id: ['order_id', 'order', 'order_ref', 'order_reference', 'purchase_order', 'po_number'],
  visit_id: ['visit_id', 'visit', 'visit_ref', 'visit_reference', 'call_id', 'care_visit_id'],
  invoice_id: ['invoice_id', 'invoice', 'invoice_ref', 'invoice_reference', 'invoice_no', 'invoice_number'],
  line_id: ['line_id', 'line', 'line_no', 'line_number', 'invoice_line_id', 'invoice_line'],
  payment_id: ['payment_id', 'payment', 'payment_ref', 'payment_reference', 'receipt_id', 'remittance_id'],
  person_ref: ['person_ref', 'person', 'person_id', 'service_user_ref', 'service_user', 'service_user_id', 'client_ref', 'client_id', 'customer_ref'],
  commissioner_id: ['commissioner_id', 'commissioner', 'funder_id', 'funder', 'ccg_id', 'la_id', 'purchaser_id'],
  start_date: ['start_date', 'order_start', 'from_date', 'valid_from'],
  end_date: ['end_date', 'order_end', 'to_date', 'valid_to'],
  weekly_minutes: ['weekly_minutes', 'authorised_weekly_minutes', 'weekly_hours_minutes', 'week_minutes'],
  rate_pence_per_hour: ['rate_pence_per_hour', 'rate_pence', 'hourly_rate_pence', 'rate'],
  rule_id: ['rule_id', 'rule', 'rule_version', 'rule_ref'],
  scheduled_start: ['scheduled_start', 'scheduled_datetime', 'planned_start', 'start_datetime', 'scheduled_time'],
  scheduled_minutes: ['scheduled_minutes', 'planned_minutes', 'scheduled_duration'],
  actual_start: ['actual_start', 'actual_datetime', 'delivered_start', 'actual_time'],
  actual_minutes: ['actual_minutes', 'delivered_minutes', 'actual_duration'],
  status: ['status', 'visit_status'],
  carer_count: ['carer_count', 'carers', 'number_of_carers'],
  period_start: ['period_start', 'billing_period_start', 'charge_period_start'],
  period_end: ['period_end', 'billing_period_end', 'charge_period_end'],
  billed_pence: ['billed_pence', 'billed', 'billed_amount_pence', 'amount_billed_pence', 'line_amount_pence'],
  due_date: ['due_date', 'payment_due_date', 'due'],
  paid_date: ['paid_date', 'payment_date', 'date_paid', 'received_date'],
  amount_pence: ['amount_pence', 'amount', 'payment_amount_pence', 'amount_received_pence'],
}

const SENSITIVE =
  /(^|_)(nhs|ni|nino|national_insurance|insurance_number|dob|birth|diagnos|medical|health|condition|medication|address|postcode|post_code|phone|telephone|mobile|email|e_mail|bank|sort_code|account_number|iban|bic|swift|card|card_number|passport|ethnicity|religion|password|secret|pin)(_|$)/i

export function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s\-/]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

/** Headers that look like sensitive personal or financial data beyond the demo columns. */
export function sensitiveHeaders(headers: string[]): string[] {
  return headers.filter(h => SENSITIVE.test(normalizeHeader(h)))
}

export function duplicateHeaders(headers: string[]): string[] {
  const seen = new Set<string>()
  const dupes = new Set<string>()
  for (const h of headers) {
    const n = normalizeHeader(h)
    if (seen.has(n)) dupes.add(h)
    seen.add(n)
  }
  return Array.from(dupes)
}

/** Suggest which table a file holds, based on the headers it contains. Null when nothing fits well. */
export function suggestTable(headers: string[]): TableName | null {
  const normalized = headers.map(normalizeHeader)
  let best: { table: TableName; score: number } | null = null
  for (const table of TABLES) {
    const cols = TABLE_COLUMNS[table]
    const map = autoMapFromNormalized(normalized, cols)
    const mapped = Object.values(map).filter(Boolean).length
    const keyMapped = PRIMARY_KEY[table].every(k => map[k])
    if (!keyMapped) continue
    const score = mapped / cols.length
    if (!best || score > best.score) best = { table, score }
  }
  return best && best.score >= 0.5 ? best.table : null
}

function autoMapFromNormalized(normalized: string[], target: string[]): Record<string, string> {
  const lookup = new Map<string, number>()
  normalized.forEach((h, idx) => {
    if (!lookup.has(h)) lookup.set(h, idx)
  })
  const used = new Set<number>()
  const out: Record<string, string> = {}
  // Pass 1: exact matches on the target name.
  for (const col of target) {
    const idx = lookup.get(col)
    if (idx !== undefined && !used.has(idx)) {
      out[col] = String(idx)
      used.add(idx)
    }
  }
  // Pass 2: aliases.
  for (const col of target) {
    if (out[col]) continue
    for (const alias of ALIASES[col] ?? []) {
      const idx = lookup.get(alias)
      if (idx !== undefined && !used.has(idx)) {
        out[col] = String(idx)
        used.add(idx)
        break
      }
    }
  }
  return out
}

/** Suggest a source column index (as a string) for every target column of a table. */
export function suggestMapping(headers: string[], table: TableName): Record<string, string> {
  return autoMapFromNormalized(headers.map(normalizeHeader), TABLE_COLUMNS[table])
}

/** Apply a mapping (target column → source column index) to raw CSV rows. */
export function applyMapping(headers: string[], rawRows: string[][], mapping: Record<string, string>): SheetRow[] {
  const out: SheetRow[] = []
  for (const raw of rawRows) {
    const row: SheetRow = {}
    for (const [target, sourceIdx] of Object.entries(mapping)) {
      if (sourceIdx === '' || sourceIdx === undefined) continue
      const idx = Number(sourceIdx)
      row[target] = Number.isInteger(idx) && idx >= 0 && idx < headers.length ? (raw[idx] ?? '').trim() : ''
    }
    out.push(row)
  }
  return out
}

// ---------------------------------------------------------------------------
// Row-level validation
// ---------------------------------------------------------------------------

export interface RowError {
  /** 1-based CSV row number including the header row (so the first data row is 2). */
  row: number
  column: string
  message: string
  value?: string
}

export interface Validated<T> {
  records: T[]
  errors: RowError[]
  warnings: string[]
}

const str = (v: string | undefined) => (v ?? '').trim()
const isFormula = (v: string) => /^[=+@]/.test(v.trim())

function checkIdValue(row: number, column: string, value: string, errors: RowError[]) {
  if (!value) {
    errors.push({ row, column, message: `${column} is required` })
    return false
  }
  if (isFormula(value)) {
    errors.push({ row, column, message: `${column} looks like a formula and was not evaluated`, value })
    return false
  }
  return true
}

function validateCommon(row: number, column: string, value: string, errors: RowError[]): boolean {
  if (isFormula(value)) {
    errors.push({ row, column, message: `${column} starts with a spreadsheet formula character and was rejected`, value })
    return false
  }
  return true
}

export function validateOrders(rows: SheetRow[]): Validated<Order> {
  const errors: RowError[] = []
  const records: Order[] = []
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    const n = i + 2
    const before = errors.length
    const order_id = str(r.order_id)
    const person_ref = str(r.person_ref)
    const commissioner_id = str(r.commissioner_id)
    const start_date = str(r.start_date)
    const end_date = str(r.end_date)
    const rule_id = str(r.rule_id)
    checkIdValue(n, 'order_id', order_id, errors)
    checkIdValue(n, 'person_ref', person_ref, errors)
    checkIdValue(n, 'commissioner_id', commissioner_id, errors)
    if (!isValidISODate(start_date)) errors.push({ row: n, column: 'start_date', message: 'start_date must be a real date in YYYY-MM-DD form', value: start_date })
    if (!isValidISODate(end_date)) errors.push({ row: n, column: 'end_date', message: 'end_date must be a real date in YYYY-MM-DD form', value: end_date })
    if (isValidISODate(start_date) && isValidISODate(end_date) && end_date < start_date) {
      errors.push({ row: n, column: 'end_date', message: 'end_date is before start_date', value: end_date })
    }
    const weekly = parseInteger(str(r.weekly_minutes))
    if (weekly === null || weekly <= 0) errors.push({ row: n, column: 'weekly_minutes', message: 'weekly_minutes must be a whole number greater than zero', value: str(r.weekly_minutes) })
    const rate = parseInteger(str(r.rate_pence_per_hour))
    if (rate === null) errors.push({ row: n, column: 'rate_pence_per_hour', message: 'rate_pence_per_hour must be a whole number of pence', value: str(r.rate_pence_per_hour) })
    else if (rate > 100000) errors.push({ row: n, column: 'rate_pence_per_hour', message: 'rate_pence_per_hour looks implausible (over £1,000 per hour)', value: str(r.rate_pence_per_hour) })
    else if (rate === 0) errors.push({ row: n, column: 'rate_pence_per_hour', message: 'rate_pence_per_hour must be greater than zero', value: str(r.rate_pence_per_hour) })
    if (!rule_id) errors.push({ row: n, column: 'rule_id', message: 'rule_id is required', value: '' })
    else if (!RULES[rule_id]) errors.push({ row: n, column: 'rule_id', message: `Unknown rule_id "${rule_id}". Known demo rules: ${Object.keys(RULES).join(', ')}`, value: rule_id })
    if (order_id) {
      if (seen.has(order_id)) errors.push({ row: n, column: 'order_id', message: `Duplicate order_id "${order_id}" (first seen on row ${seen.get(order_id)})`, value: order_id })
      else seen.set(order_id, n)
    }
    if (errors.length === before && weekly !== null && rate !== null) {
      records.push({ order_id, person_ref, commissioner_id, start_date, end_date, weekly_minutes: weekly, rate_pence_per_hour: rate, rule_id })
    }
  })
  const warnings = commissionerWarnings(records.map(o => o.commissioner_id))
  return { records, errors, warnings }
}

export function validateVisits(rows: SheetRow[]): Validated<Visit> {
  const errors: RowError[] = []
  const records: Visit[] = []
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    const n = i + 2
    const before = errors.length
    const visit_id = str(r.visit_id)
    const person_ref = str(r.person_ref)
    const commissioner_id = str(r.commissioner_id)
    const scheduled_start = str(r.scheduled_start)
    const scheduledRaw = str(r.scheduled_minutes)
    const actual_start = str(r.actual_start)
    const actualRaw = str(r.actual_minutes)
    const status = str(r.status).toLowerCase()
    const carerRaw = str(r.carer_count)
    checkIdValue(n, 'visit_id', visit_id, errors)
    checkIdValue(n, 'person_ref', person_ref, errors)
    checkIdValue(n, 'commissioner_id', commissioner_id, errors)
    if (!londonParts(scheduled_start)) errors.push({ row: n, column: 'scheduled_start', message: 'scheduled_start must be YYYY-MM-DDTHH:mm or an ISO instant with a time zone', value: scheduled_start })
    const scheduled_minutes = parseInteger(scheduledRaw)
    if (scheduled_minutes === null) errors.push({ row: n, column: 'scheduled_minutes', message: 'scheduled_minutes must be a whole number of minutes', value: scheduledRaw })
    if (actual_start && !londonParts(actual_start)) errors.push({ row: n, column: 'actual_start', message: 'actual_start must be YYYY-MM-DDTHH:mm or an ISO instant with a time zone', value: actual_start })
    let actual_minutes: number | null = null
    if (actualRaw !== '') {
      actual_minutes = parseInteger(actualRaw)
      if (actual_minutes === null) errors.push({ row: n, column: 'actual_minutes', message: 'actual_minutes must be a whole number of minutes (or blank if no care was delivered)', value: actualRaw })
    }
    if (!(VISIT_STATUSES as readonly string[]).includes(status)) {
      errors.push({ row: n, column: 'status', message: `Unknown visit status "${str(r.status)}". Allowed: ${VISIT_STATUSES.join(', ')}`, value: str(r.status) })
    } else if (status === 'completed' && actual_minutes === null && !errors.some(e => e.row === n && e.column === 'actual_minutes')) {
      errors.push({ row: n, column: 'actual_minutes', message: 'A completed visit needs delivered minutes (actual_minutes)', value: '' })
    }
    let carer_count = 1
    if (carerRaw === '') {
      errors.push({ row: n, column: 'carer_count', message: 'carer_count is required (use 1 for a single carer)', value: '' })
    } else {
      const c = parseInteger(carerRaw)
      if (c === null || c < 1) errors.push({ row: n, column: 'carer_count', message: 'carer_count must be a whole number of 1 or more', value: carerRaw })
      else carer_count = c
    }
    validateCommon(n, 'visit_id', visit_id, errors)
    if (visit_id) {
      if (seen.has(visit_id)) errors.push({ row: n, column: 'visit_id', message: `Duplicate visit_id "${visit_id}" (first seen on row ${seen.get(visit_id)}). One row per visit, please.`, value: visit_id })
      else seen.set(visit_id, n)
    }
    if (errors.length === before && scheduled_minutes !== null) {
      records.push({
        visit_id,
        person_ref,
        commissioner_id,
        scheduled_start,
        scheduled_minutes,
        actual_start: actual_start || scheduled_start,
        actual_minutes,
        status,
        carer_count,
      })
    }
  })
  const warnings = commissionerWarnings(records.map(v => v.commissioner_id))
  return { records, errors, warnings }
}

export function validateInvoiceLines(rows: SheetRow[], knownVisits?: Map<string, Visit>, knownCommissioners?: Set<string>): Validated<InvoiceLine> {
  const errors: RowError[] = []
  const warnings: string[] = []
  const records: InvoiceLine[] = []
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    const n = i + 2
    const before = errors.length
    const invoice_id = str(r.invoice_id)
    const line_id = str(r.line_id)
    const person_ref = str(r.person_ref)
    const commissioner_id = str(r.commissioner_id)
    const visit_id = str(r.visit_id)
    const period_start = str(r.period_start)
    const period_end = str(r.period_end)
    const billedRaw = str(r.billed_pence)
    const due_date = str(r.due_date)
    checkIdValue(n, 'invoice_id', invoice_id, errors)
    checkIdValue(n, 'line_id', line_id, errors)
    checkIdValue(n, 'person_ref', person_ref, errors)
    checkIdValue(n, 'commissioner_id', commissioner_id, errors)
    checkIdValue(n, 'visit_id', visit_id, errors)
    if (!isValidISODate(period_start)) errors.push({ row: n, column: 'period_start', message: 'period_start must be a real date in YYYY-MM-DD form', value: period_start })
    if (!isValidISODate(period_end)) errors.push({ row: n, column: 'period_end', message: 'period_end must be a real date in YYYY-MM-DD form', value: period_end })
    if (isValidISODate(period_start) && isValidISODate(period_end) && period_end < period_start) {
      errors.push({ row: n, column: 'period_end', message: 'period_end is before period_start', value: period_end })
    }
    const billed = parseInteger(billedRaw)
    if (billed === null) errors.push({ row: n, column: 'billed_pence', message: 'billed_pence must be a whole number of pence (no £ sign or decimals)', value: billedRaw })
    if (!isValidISODate(due_date)) errors.push({ row: n, column: 'due_date', message: 'due_date must be a real date in YYYY-MM-DD form', value: due_date })
    if (invoice_id && line_id) {
      const key = `${invoice_id}\u0000${line_id}`
      if (seen.has(key)) errors.push({ row: n, column: 'line_id', message: `Duplicate invoice line ${invoice_id} / ${line_id} (first seen on row ${seen.get(key)})`, value: line_id })
      else seen.set(key, n)
    }
    // Reference checks (only when the referenced file is already in the workspace)
    if (visit_id && knownVisits) {
      const visit = knownVisits.get(visit_id)
      if (!visit) {
        errors.push({ row: n, column: 'visit_id', message: `visit_id "${visit_id}" is not in the imported visits file`, value: visit_id })
      } else if (visit.person_ref !== person_ref || visit.commissioner_id !== commissioner_id) {
        errors.push({
          row: n,
          column: 'visit_id',
          message: `Invoice line says ${person_ref}/${commissioner_id} but visit ${visit_id} is ${visit.person_ref}/${visit.commissioner_id}`,
          value: visit_id,
        })
      }
    }
    if (commissioner_id && knownCommissioners && !knownCommissioners.has(commissioner_id)) {
      errors.push({ row: n, column: 'commissioner_id', message: `commissioner_id "${commissioner_id}" has no configuration in this demo`, value: commissioner_id })
    }
    if (errors.length === before && billed !== null) {
      records.push({ invoice_id, line_id, person_ref, commissioner_id, visit_id, period_start, period_end, billed_pence: billed, due_date })
    }
  })
  if (!knownVisits && rows.length > 0) warnings.push('The visits file is not in the workspace yet, so invoice lines could not be checked against delivered visits. Import visits.csv to complete the reference check.')
  return { records, errors, warnings }
}

export function validatePayments(rows: SheetRow[], knownInvoices?: Set<string>): Validated<Payment> {
  const errors: RowError[] = []
  const warnings: string[] = []
  const records: Payment[] = []
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    const n = i + 2
    const before = errors.length
    const payment_id = str(r.payment_id)
    const invoice_id = str(r.invoice_id)
    const paid_date = str(r.paid_date)
    const amountRaw = str(r.amount_pence)
    checkIdValue(n, 'payment_id', payment_id, errors)
    checkIdValue(n, 'invoice_id', invoice_id, errors)
    if (!isValidISODate(paid_date)) errors.push({ row: n, column: 'paid_date', message: 'paid_date must be a real date in YYYY-MM-DD form', value: paid_date })
    const amount = parseInteger(amountRaw)
    if (amount === null) errors.push({ row: n, column: 'amount_pence', message: 'amount_pence must be a whole number of pence (no £ sign or decimals)', value: amountRaw })
    else if (amount === 0) errors.push({ row: n, column: 'amount_pence', message: 'amount_pence must be greater than zero', value: amountRaw })
    if (payment_id) {
      if (seen.has(payment_id)) errors.push({ row: n, column: 'payment_id', message: `Duplicate payment_id "${payment_id}" (first seen on row ${seen.get(payment_id)})`, value: payment_id })
      else seen.set(payment_id, n)
    }
    if (invoice_id && knownInvoices && !knownInvoices.has(invoice_id)) {
      errors.push({ row: n, column: 'invoice_id', message: `invoice_id "${invoice_id}" is not in the imported invoices file`, value: invoice_id })
    }
    if (errors.length === before && amount !== null) {
      records.push({ payment_id, invoice_id, paid_date, amount_pence: amount })
    }
  })
  if (!knownInvoices && rows.length > 0) warnings.push('The invoices file is not in the workspace yet, so payments could not be checked against invoices. Import invoices.csv to complete the reference check.')
  return { records, errors, warnings }
}

function commissionerWarnings(ids: string[]): string[] {
  const unknown = Array.from(new Set(ids.filter(id => !['CRY', 'SUT', 'MER'].includes(id))))
  if (unknown.length === 0) return []
  return [
    `Commissioner ${unknown.join(', ')} has no demo configuration. Visits still follow their own order, but the billing cutoff falls back to 5 days after month end.`,
  ]
}

/** Keys that identify a row within its table (used for idempotent upserts). */
export function rowKey(table: TableName, row: SheetRow): string {
  return PRIMARY_KEY[table].map(k => (row[k] ?? '').trim()).join('\u0000')
}

// ---------------------------------------------------------------------------
// Export: escape untrusted cells so spreadsheets never treat them as formulas
// ---------------------------------------------------------------------------

export function csvEscape(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"'
  return s
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(',')]
  for (const row of rows) lines.push(row.map(csvEscape).join(','))
  return lines.join('\r\n') + '\r\n'
}

/** CSV for a table of sheet rows in canonical column order. */
export function sheetRowsToCsv(table: TableName, rows: SheetRow[]): string {
  const cols = TABLE_COLUMNS[table]
  return toCsv(cols, rows.map(r => cols.map(c => r[c] ?? '')))
}
