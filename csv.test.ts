import { describe, expect, it } from 'vitest'
import {
  applyMapping,
  csvEscape,
  duplicateHeaders,
  normalizeHeader,
  parseCsv,
  rowKey,
  sensitiveHeaders,
  sheetRowsToCsv,
  suggestMapping,
  suggestTable,
  toCsv,
  validateInvoiceLines,
  validateOrders,
  validatePayments,
  validateVisits,
} from './csv'
import { ACCEPTANCE_FIXTURE, TABLE_COLUMNS, datasetCsvs } from './fixtures'
import type { SheetRow, Visit } from './types'

const orderRow = (over: Partial<SheetRow> = {}): SheetRow => ({
  order_id: 'ORD-1',
  person_ref: 'P-001',
  commissioner_id: 'CRY',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  weekly_minutes: '300',
  rate_pence_per_hour: '2400',
  rule_id: 'DEMO-RATE-2026',
  ...over,
})

const visitRow = (over: Partial<SheetRow> = {}): SheetRow => ({
  visit_id: 'V-1',
  person_ref: 'P-001',
  commissioner_id: 'CRY',
  scheduled_start: '2026-11-04T09:00',
  scheduled_minutes: '60',
  actual_start: '2026-11-04T09:00',
  actual_minutes: '60',
  status: 'completed',
  carer_count: '1',
  ...over,
})

const invoiceRow = (over: Partial<SheetRow> = {}): SheetRow => ({
  invoice_id: 'INV-1',
  line_id: 'L-1',
  person_ref: 'P-001',
  commissioner_id: 'CRY',
  visit_id: 'V-1',
  period_start: '2026-11-01',
  period_end: '2026-11-30',
  billed_pence: '2400',
  due_date: '2026-12-14',
  ...over,
})

const paymentRow = (over: Partial<SheetRow> = {}): SheetRow => ({
  payment_id: 'PAY-1',
  invoice_id: 'INV-1',
  paid_date: '2026-12-01',
  amount_pence: '2400',
  ...over,
})

describe('parseCsv', () => {
  it('handles quoted commas, escaped quotes, CRLF line endings and a BOM', () => {
    const text = '\uFEFFreference,note,amount\r\nV-1,"Visit, morning",2400\r\nV-2,"He said ""hello""",1200\r\n'
    const parsed = parseCsv(text)
    expect(parsed.headers).toEqual(['reference', 'note', 'amount'])
    expect(parsed.rows).toEqual([
      ['V-1', 'Visit, morning', '2400'],
      ['V-2', 'He said "hello"', '1200'],
    ])
  })

  it('accepts LF endings, skips blank lines and keeps empty cells', () => {
    const parsed = parseCsv('a,b,c\n1,,3\n\n4,5,\n')
    expect(parsed.headers).toEqual(['a', 'b', 'c'])
    expect(parsed.rows).toEqual([
      ['1', '', '3'],
      ['4', '5', ''],
    ])
  })

  it('returns empty headers for an empty file', () => {
    expect(parseCsv('')).toEqual({ headers: [], rows: [] })
    expect(parseCsv('\n\n')).toEqual({ headers: [], rows: [] })
  })

  it('preserves leading zeros in IDs', () => {
    const parsed = parseCsv('person_ref,note\n00123,ok\n')
    expect(parsed.rows[0][0]).toBe('00123')
  })
})

describe('header detection and mapping', () => {
  it('normalizes headings', () => {
    expect(normalizeHeader('  Visit ID ')).toBe('visit_id')
    expect(normalizeHeader('Person-Ref')).toBe('person_ref')
    expect(normalizeHeader('Hourly Rate (pence)')).toBe('hourly_rate_pence')
  })

  it('flags sensitive headings such as NHS number, date of birth and bank details', () => {
    const flagged = sensitiveHeaders(['visit_id', 'NHS Number', 'Date of Birth', 'Bank account', 'client_email', 'postcode', 'amount_pence'])
    expect(flagged).toEqual(['NHS Number', 'Date of Birth', 'Bank account', 'client_email', 'postcode'])
    // The canonical demo columns must never be flagged.
    for (const table of Object.keys(TABLE_COLUMNS) as Array<keyof typeof TABLE_COLUMNS>) {
      expect(sensitiveHeaders(TABLE_COLUMNS[table])).toEqual([])
    }
  })

  it('flags duplicate headings after normalization', () => {
    expect(duplicateHeaders(['Visit ID', 'visit_id', 'note'])).toEqual(['visit_id'])
    expect(duplicateHeaders(['a', 'b', 'c'])).toEqual([])
  })

  it('detects each table from the canonical headings and from friendly aliases', () => {
    expect(suggestTable(TABLE_COLUMNS.orders)).toBe('orders')
    expect(suggestTable(TABLE_COLUMNS.visits)).toBe('visits')
    expect(suggestTable(TABLE_COLUMNS.invoices)).toBe('invoices')
    expect(suggestTable(TABLE_COLUMNS.payments)).toBe('payments')
    expect(suggestTable(['Visit ID', 'Client ref', 'Funder', 'Scheduled start', 'Scheduled minutes', 'Actual start', 'Delivered minutes', 'Status', 'Carers'])).toBe(
      'visits',
    )
    expect(suggestTable(['name', 'favourite colour'])).toBeNull()
  })

  it('suggests a mapping for every canonical column and applies it by index', () => {
    const headers = ['Payment', 'Invoice No', 'Date Paid', 'Payment Amount (pence)']
    expect(suggestTable(headers)).toBe('payments')
    const mapping = suggestMapping(headers, 'payments')
    expect(mapping).toEqual({ payment_id: '0', invoice_id: '1', paid_date: '2', amount_pence: '3' })
    const rows = applyMapping(headers, [['PAY-9', ' INV-9 ', '2026-12-01', '400']], mapping)
    expect(rows).toEqual([{ payment_id: 'PAY-9', invoice_id: 'INV-9', paid_date: '2026-12-01', amount_pence: '400' }])
  })

  it('drops unmapped columns and tolerates short rows', () => {
    const rows = applyMapping(['a', 'b'], [['1'], ['1', '2']], { b: '1', c: '9' })
    // A mapped source column that is missing or out of range yields an empty cell; unmapped targets are omitted.
    expect(rows).toEqual([{ b: '', c: '' }, { b: '2', c: '' }])
  })
})

describe('validateOrders', () => {
  it('accepts a valid row and reports the CSV row number on errors', () => {
    const good = validateOrders([orderRow()])
    expect(good.errors).toEqual([])
    expect(good.records).toHaveLength(1)
    expect(good.records[0]).toMatchObject({ order_id: 'ORD-1', weekly_minutes: 300, rate_pence_per_hour: 2400 })

    const bad = validateOrders([
      orderRow(),
      orderRow({ order_id: 'ORD-2', start_date: '2026-03-01', end_date: '2026-02-01', weekly_minutes: '0', rate_pence_per_hour: '24.80', rule_id: 'NOPE' }),
    ])
    const cols = bad.errors.map(e => `${e.row}:${e.column}`)
    expect(cols).toEqual(expect.arrayContaining(['3:end_date', '3:weekly_minutes', '3:rate_pence_per_hour', '3:rule_id']))
    expect(bad.errors.find(e => e.column === 'end_date')?.message).toMatch(/before start_date/)
    expect(bad.records).toHaveLength(1) // the bad row is not imported as a record
  })

  it('rejects duplicate order IDs and formula-like values', () => {
    const dup = validateOrders([orderRow(), orderRow()])
    expect(dup.errors.some(e => e.row === 3 && /Duplicate order_id/.test(e.message))).toBe(true)

    const formula = validateOrders([orderRow({ order_id: '=HYPERLINK("http://x")' })])
    expect(formula.errors.some(e => e.column === 'order_id' && /formula/.test(e.message))).toBe(true)
    expect(formula.records).toHaveLength(0)
  })

  it('warns about an unconfigured commissioner but still accepts the row', () => {
    const res = validateOrders([orderRow({ commissioner_id: 'XYZ' })])
    expect(res.errors).toEqual([])
    expect(res.records).toHaveLength(1)
    expect(res.warnings[0]).toMatch(/XYZ/)
  })
})

describe('validateVisits', () => {
  it('accepts completed, cancelled and missed visits with the right minutes', () => {
    const res = validateVisits([
      visitRow(),
      visitRow({ visit_id: 'V-2', status: 'cancelled', actual_minutes: '' }),
      visitRow({ visit_id: 'V-3', status: 'missed', actual_start: '', actual_minutes: '' }),
    ])
    expect(res.errors).toEqual([])
    expect(res.records.map(v => [v.visit_id, v.actual_minutes])).toEqual([
      ['V-1', 60],
      ['V-2', null],
      ['V-3', null],
    ])
    // actual_start falls back to scheduled_start when blank
    expect(res.records[2].actual_start).toBe('2026-11-04T09:00')
  })

  it('requires delivered minutes on a completed visit and a valid status', () => {
    const res = validateVisits([
      visitRow({ actual_minutes: '' }),
      visitRow({ visit_id: 'V-2', status: 'done' }),
      visitRow({ visit_id: 'V-3', scheduled_start: '04/11/2026 09:00' }),
      visitRow({ visit_id: 'V-4', carer_count: '0' }),
    ])
    const cols = res.errors.map(e => `${e.row}:${e.column}`)
    expect(cols).toEqual(expect.arrayContaining(['2:actual_minutes', '3:status', '4:scheduled_start', '5:carer_count']))
    expect(res.records).toHaveLength(0)
  })

  it('rejects duplicate visit IDs and a repeated visit row', () => {
    const res = validateVisits([visitRow(), visitRow()])
    expect(res.errors).toHaveLength(1)
    expect(res.errors[0]).toMatchObject({ row: 3, column: 'visit_id' })
    expect(res.errors[0].message).toMatch(/Duplicate visit_id "V-1"/)
  })

  it('rejects formula characters in ID fields', () => {
    const res = validateVisits([visitRow({ visit_id: '+SUM(A1)' })])
    expect(res.errors.some(e => /formula/.test(e.message))).toBe(true)
    expect(res.records).toHaveLength(0)
  })
})

describe('validateInvoiceLines', () => {
  const knownVisits = new Map<string, Visit>([
    [
      'V-1',
      {
        visit_id: 'V-1',
        person_ref: 'P-001',
        commissioner_id: 'CRY',
        scheduled_start: '2026-11-04T09:00',
        scheduled_minutes: 60,
        actual_start: '2026-11-04T09:00',
        actual_minutes: 60,
        status: 'completed',
        carer_count: 1,
      },
    ],
  ])
  const knownCommissioners = new Set(['CRY', 'SUT', 'MER'])

  it('accepts a valid line and warns when visits are not imported yet', () => {
    const withoutVisits = validateInvoiceLines([invoiceRow()])
    expect(withoutVisits.errors).toEqual([])
    expect(withoutVisits.warnings).toHaveLength(1)
    expect(withoutVisits.warnings[0]).toMatch(/visits file is not in the workspace/)
  })

  it('checks references against already-imported visits, people and commissioners', () => {
    const res = validateInvoiceLines(
      [
        invoiceRow(),
        invoiceRow({ line_id: 'L-2', visit_id: 'V-404' }),
        invoiceRow({ line_id: 'L-3', person_ref: 'P-999' }),
        invoiceRow({ line_id: 'L-4', commissioner_id: 'XYZ' }),
      ],
      knownVisits,
      knownCommissioners,
    )
    const cols = res.errors.map(e => `${e.row}:${e.column}`)
    expect(cols).toEqual(expect.arrayContaining(['3:visit_id', '4:visit_id', '5:commissioner_id']))
    expect(res.errors.find(e => e.row === 3)?.message).toMatch(/not in the imported visits file/)
    expect(res.errors.find(e => e.row === 4)?.message).toMatch(/P-999\/CRY but visit V-1 is P-001\/CRY/)
    expect(res.records.map(r => r.line_id)).toEqual(['L-1'])
    expect(res.warnings).toEqual([])
  })

  it('requires unique invoice/line pairs and whole-pence amounts', () => {
    const res = validateInvoiceLines([
      invoiceRow(),
      invoiceRow(),
      invoiceRow({ line_id: 'L-2', billed_pence: '24.00' }),
      invoiceRow({ line_id: 'L-3', period_start: '2026-11-30', period_end: '2026-11-01' }),
    ])
    const cols = res.errors.map(e => `${e.row}:${e.column}`)
    expect(cols).toEqual(expect.arrayContaining(['3:line_id', '4:billed_pence', '5:period_end']))
    // Same line_id on a different invoice is allowed.
    const other = validateInvoiceLines([invoiceRow(), invoiceRow({ invoice_id: 'INV-2' })])
    expect(other.errors).toEqual([])
  })
})

describe('validatePayments', () => {
  it('accepts a valid payment and warns when invoices are missing', () => {
    const res = validatePayments([paymentRow()])
    expect(res.errors).toEqual([])
    expect(res.records).toHaveLength(1)
    expect(res.warnings[0]).toMatch(/invoices file is not in the workspace/)
  })

  it('rejects unknown invoices, zero amounts, duplicate IDs and impossible dates', () => {
    const res = validatePayments(
      [
        paymentRow(),
        paymentRow({ payment_id: 'PAY-2', invoice_id: 'INV-404' }),
        paymentRow({ payment_id: 'PAY-3', amount_pence: '0' }),
        paymentRow({ payment_id: 'PAY-4', paid_date: '2026-13-01' }),
        paymentRow(),
      ],
      new Set(['INV-1']),
    )
    const cols = res.errors.map(e => `${e.row}:${e.column}`)
    expect(cols).toEqual(expect.arrayContaining(['3:invoice_id', '4:amount_pence', '5:paid_date', '6:payment_id']))
    expect(res.warnings).toEqual([])
    expect(res.records.map(r => r.payment_id)).toEqual(['PAY-1'])
  })
})

describe('export helpers', () => {
  it('escapes spreadsheet formula characters so cells are treated as text', () => {
    expect(csvEscape('=1+1')).toBe("'=1+1")
    expect(csvEscape('+447700900000')).toBe("'+447700900000")
    expect(csvEscape('-1')).toBe("'-1")
    expect(csvEscape('@SUM')).toBe("'@SUM")
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
    expect(csvEscape('plain')).toBe('plain')
    expect(csvEscape(null)).toBe('')
  })

  it('writes CRLF CSV with a trailing newline', () => {
    expect(toCsv(['a', 'b'], [['1', '=x'], ['y,z', 'q"r']])).toBe('a,b\r\n1,\'=x\r\n"y,z","q""r"\r\n')
  })

  it('round-trips acceptance sheets through CSV text', () => {
    const csvs = datasetCsvs(ACCEPTANCE_FIXTURE)
    for (const table of ['orders', 'visits', 'invoices', 'payments'] as const) {
      const text = sheetRowsToCsv(table, csvs[table])
      expect(text.startsWith(TABLE_COLUMNS[table].join(','))).toBe(true)
      const parsed = parseCsv(text)
      expect(parsed.headers).toEqual(TABLE_COLUMNS[table])
      expect(parsed.rows).toHaveLength(csvs[table].length)
      const mapping = suggestMapping(parsed.headers, table)
      expect(applyMapping(parsed.headers, parsed.rows, mapping)).toEqual(csvs[table])
      expect(suggestTable(parsed.headers)).toBe(table)
    }
  })

  it('builds row keys from each table’s primary key', () => {
    expect(rowKey('orders', orderRow())).toBe('ORD-1')
    expect(rowKey('invoices', invoiceRow({ line_id: 'L-7' }))).toBe('INV-1\u0000L-7')
    expect(rowKey('visits', visitRow({ visit_id: ' V-9 ' }))).toBe('V-9')
    expect(rowKey('payments', paymentRow())).toBe('PAY-1')
  })
})
