import { describe, expect, it } from 'vitest'
import { ACCEPTANCE_EXTRA_PAYMENT, ACCEPTANCE_FIXTURE, buildDemoDataset, datasetCsvs } from './fixtures'
import { periodOptionsFor, runEngine } from './engine'
import { formatGBP, parsePence, roundHalfUpDiv, visitChargePence } from './money'
import { addDays, daysBetween, formatUKDate, londonParts, monthEnd, weekEnd, weekStart } from './dates'
import type { Dataset, Issue, PeriodOption } from './types'

const NOV_2026: PeriodOption = { id: '2026-11', label: 'November 2026', start: '2026-11-01', end: '2026-11-30' }
const AS_OF = '2026-12-27'

function run(dataset: Dataset, overrides: Partial<{ period: PeriodOption; commissionerId: string; asOf: string }> = {}) {
  return runEngine({
    dataset,
    period: overrides.period ?? NOV_2026,
    commissionerId: overrides.commissionerId ?? 'all',
    asOf: overrides.asOf ?? AS_OF,
  })
}

function issue(result: ReturnType<typeof run>, id: string): Issue {
  const found = result.issues.find(i => i.id === id) ?? result.expiryIssues.find(i => i.id === id)
  if (!found) throw new Error(`Issue ${id} not found. Have: ${result.issues.map(i => i.id).join(', ')}`)
  return found
}

function withPayments(dataset: Dataset, extra: Dataset['payments']): Dataset {
  return { ...dataset, payments: [...dataset.payments, ...extra] }
}

describe('worked acceptance fixture', () => {
  const result = run(ACCEPTANCE_FIXTURE)

  it('produces the expected totals', () => {
    expect(result.totals.supportedPence).toBe(10200)
    expect(result.totals.billedPence).toBe(8500)
    expect(result.totals.receivedPence).toBe(7500)
    expect(result.totals.underbillingPence).toBe(2000)
    expect(result.totals.overbillingPence).toBe(300)
    expect(result.totals.outstandingPence).toBe(1000)
    expect(result.totals.reviewTotalPence).toBe(3300)
  })

  it('reconciles supported − underbilling + overbilling = billed', () => {
    expect(result.reconciliation.balanced).toBe(true)
    expect(result.reconciliation.supportedPence - result.reconciliation.underbillingPence + result.reconciliation.overbillingPence).toBe(
      result.reconciliation.billedPence,
    )
    expect(10200 - 2000 + 300).toBe(8500 - 0)
  })

  it('classifies each of the five visits', () => {
    const row = (id: string) => result.visitRows.find(r => r.visit.visit_id === id)!
    expect(row('V01')).toMatchObject({ authorised: true, supportedPence: 2400, billedPence: 2400, outcome: 'matched', issueId: null })
    expect(row('V02')).toMatchObject({ authorised: true, supportedPence: 1800, billedPence: 0, hasInvoice: false, outcome: 'unbilled' })
    expect(row('V03')).toMatchObject({ authorised: true, supportedPence: 2400, billedPence: 2200, outcome: 'rate_variance' })
    expect(row('V04')).toMatchObject({ authorised: true, supportedPence: 2400, billedPence: 2400, outcome: 'matched' })
    expect(row('V05')).toMatchObject({ authorised: true, supportedPence: 1200, billedPence: 1500, outcome: 'overbilling' })

    expect(issue(result, 'unbilled:V02').amountPence).toBe(1800)
    expect(issue(result, 'rate_variance:V03').amountPence).toBe(200)
    expect(issue(result, 'overbilling:V05').amountPence).toBe(300)
  })

  it('keeps the unpaid balance at invoice level and counts it once', () => {
    const unpaid = issue(result, 'unpaid:INV-ACC-04')
    expect(unpaid.amountPence).toBe(1000)
    expect(unpaid.direction).toBe('outstanding')
    expect(result.issues.filter(i => i.category === 'unpaid')).toHaveLength(1)
    expect(unpaid.meta.billedPence).toBe(2400)
    expect(unpaid.meta.receivedPence).toBe(1400)
    expect(unpaid.calculation.some(c => c.result === '£10.00')).toBe(true)
  })

  it('excludes the visit with no order from authorised monetary totals', () => {
    const v06 = result.visitRows.find(r => r.visit.visit_id === 'V06')!
    expect(v06).toMatchObject({ authorised: false, orderStatus: 'missing', supportedPence: null, billedPence: 0, hasInvoice: false, outcome: 'order_missing' })
    expect(v06.issueId).toBe('order_missing:V06')
    const missing = issue(result, 'order_missing:V06')
    expect(missing.amountPence).toBeNull()
    expect(missing.amountLabel).toBe('Unknown value')
    expect(result.totals.supportedPence).toBe(10200) // would be 12600 if V06 were valued
    expect(result.totals.unknownValueCount).toBeGreaterThanOrEqual(1)
  })

  it('shows coupled flow branches that agree with the ledger', () => {
    const branch = (id: string) => result.branches.find(b => b.id === id)!
    expect(branch('underbilling')).toMatchObject({ amountPence: 2000, tone: 'amber' })
    expect(branch('underbilling').issueIds.sort()).toEqual(['rate_variance:V03', 'unbilled:V02'])
    expect(branch('overbilling')).toMatchObject({ amountPence: 300, tone: 'coral', issueIds: ['overbilling:V05'] })
    expect(branch('outstanding')).toMatchObject({ amountPence: 1000, tone: 'amber', issueIds: ['unpaid:INV-ACC-04'] })
    // Every paired signal carries a label.
    for (const b of result.branches) expect(b.label.length).toBeGreaterThan(3)
  })

  it('treats a £6 receipt against V04 as partial recovery, leaving £4 outstanding', () => {
    const after = run(withPayments(ACCEPTANCE_FIXTURE, [ACCEPTANCE_EXTRA_PAYMENT]))
    expect(after.totals.receivedPence).toBe(8100)
    expect(after.totals.outstandingPence).toBe(400)
    expect(after.totals.reviewTotalPence).toBe(2700)
    expect(issue(after, 'unpaid:INV-ACC-04').amountPence).toBe(400)
    expect(after.totals.supportedPence).toBe(10200)
    expect(after.totals.billedPence).toBe(8500)
  })

  it('does not change the balance when the same receipt is re-imported', () => {
    const once = withPayments(ACCEPTANCE_FIXTURE, [ACCEPTANCE_EXTRA_PAYMENT])
    const twice = withPayments(ACCEPTANCE_FIXTURE, [ACCEPTANCE_EXTRA_PAYMENT, { ...ACCEPTANCE_EXTRA_PAYMENT }])
    // The import layer upserts payments by payment_id, so a re-import yields the same dataset.
    const deduped: Dataset = { ...twice, payments: Array.from(new Map(twice.payments.map(p => [p.payment_id, p])).values()) }
    expect(run(deduped).totals.outstandingPence).toBe(run(once).totals.outstandingPence)
    expect(run(deduped).totals.receivedPence).toBe(8100)
    expect(run(deduped).totals.outstandingPence).toBe(400)
  })

  it('does not report unbilled care before the billing cutoff has passed', () => {
    const before = run(ACCEPTANCE_FIXTURE, { asOf: '2026-12-04' }) // cutoff for CRY is 5 Dec 2026
    expect(before.totals.underbillingPence).toBe(200) // rate shortfall only
    expect(before.totals.outstandingPence).toBe(1000) // due date 30 Nov has passed
    expect(before.visitRows.find(r => r.visit.visit_id === 'V02')!.outcome).toBe('awaiting_cutoff')
    expect(before.issues.some(i => i.id === 'unbilled:V02')).toBe(false)
    const onCutoff = run(ACCEPTANCE_FIXTURE, { asOf: '2026-12-05' })
    expect(onCutoff.totals.underbillingPence).toBe(2000)
  })

  it('does not report overdue invoices before the due date', () => {
    const early = run(ACCEPTANCE_FIXTURE, { asOf: '2026-11-29' })
    expect(early.totals.outstandingPence).toBe(0)
    expect(early.issues.some(i => i.category === 'unpaid')).toBe(false)
    const dueDay = run(ACCEPTANCE_FIXTURE, { asOf: '2026-11-30' })
    expect(dueDay.totals.outstandingPence).toBe(0)
    const dayAfter = run(ACCEPTANCE_FIXTURE, { asOf: '2026-12-01' })
    expect(dayAfter.totals.outstandingPence).toBe(1000)
  })

  it('reports a missing payments file as unknown, not as non-payment', () => {
    const noPayments: Dataset = {
      ...ACCEPTANCE_FIXTURE,
      payments: [],
      meta: { ...ACCEPTANCE_FIXTURE.meta, files: { ...ACCEPTANCE_FIXTURE.meta.files, payments: false } },
    }
    const res = run(noPayments)
    expect(res.totals.receivedPence).toBe(0)
    expect(res.totals.outstandingPence).toBe(0)
    expect(res.issues.some(i => i.category === 'unpaid')).toBe(false)
    const check = res.checks.find(c => c.id === 'unpaid')!
    expect(check.status).toBe('needs_file')
    expect(check.note).toMatch(/not evidence of non-payment/i)
  })

  it('narrows to a single commissioner', () => {
    const other = run(ACCEPTANCE_FIXTURE, { commissionerId: 'SUT' })
    expect(other.totals.supportedPence).toBe(0)
    expect(other.issues).toHaveLength(0)
  })
})

describe('rounding and money', () => {
  it('rounds half up to the nearest penny per visit', () => {
    expect(visitChargePence(2400, 60)).toBe(2400)
    expect(visitChargePence(2400, 45)).toBe(1800)
    expect(visitChargePence(2400, 30)).toBe(1200)
    expect(visitChargePence(2450, 15)).toBe(613) // 612.5 → 613
    expect(visitChargePence(6124, 6)).toBe(612) // 612.4 → 612
    expect(roundHalfUpDiv(1, 2)).toBe(1)
    expect(roundHalfUpDiv(3, 2)).toBe(2)
    expect(roundHalfUpDiv(1, 3)).toBe(0)
    expect(roundHalfUpDiv(2, 3)).toBe(1)
    expect(visitChargePence(2480, 45)).toBe(1860)
  })

  it('formats GBP from integer pence', () => {
    expect(formatGBP(10200)).toBe('£102.00')
    expect(formatGBP(300)).toBe('£3.00')
    expect(formatGBP(0)).toBe('£0.00')
    expect(formatGBP(-500)).toBe('\u2212£5.00')
    expect(formatGBP(-500)).not.toContain('£-')
  })

  it('rejects malformed and formula-like money strings', () => {
    expect(parsePence('24.50')).toBe(2450)
    expect(parsePence('£1,234.56')).toBe(123456)
    expect(parsePence('24')).toBe(2400)
    expect(parsePence('=1+1')).toBeNull()
    expect(parsePence('+24')).toBeNull()
    expect(parsePence('@SUM(A1)')).toBeNull()
    expect(parsePence('-5')).toBeNull()
    expect(parsePence('24.505')).toBeNull()
    expect(parsePence('')).toBeNull()
    expect(parsePence('12abc')).toBeNull()
  })
})

describe('Europe/London dates', () => {
  it('uses Monday–Sunday weeks', () => {
    expect(weekStart('2026-11-16')).toBe('2026-11-16') // Monday
    expect(weekStart('2026-11-22')).toBe('2026-11-16') // Sunday belongs to the same week
    expect(weekStart('2026-11-23')).toBe('2026-11-23')
    expect(weekEnd('2026-11-18')).toBe('2026-11-22')
    expect(weekStart('2026-11-23')).not.toBe(weekStart('2026-11-22'))
  })

  it('handles month ends and day arithmetic across months and years', () => {
    expect(monthEnd('2026-11')).toBe('2026-11-30')
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(addDays('2026-11-30', 5)).toBe('2026-12-05')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-12-27', '2026-12-05')).toBe(22)
    expect(daysBetween('2026-12-05', '2026-12-27')).toBe(-22)
    expect(formatUKDate('2026-11-30')).toBe('30 Nov 2026')
  })

  it('attributes zoned instants to the Europe/London calendar date across BST/GMT', () => {
    expect(londonParts('2026-11-16T09:00')).toEqual({ date: '2026-11-16', time: '09:00' })
    expect(londonParts('2026-07-01T23:30:00Z')).toEqual({ date: '2026-07-02', time: '00:30' }) // BST = UTC+1
    expect(londonParts('2026-12-01T23:30:00Z')).toEqual({ date: '2026-12-01', time: '23:30' }) // GMT = UTC
    expect(londonParts('2026-03-29T00:30:00Z')).toEqual({ date: '2026-03-29', time: '00:30' }) // still GMT before 01:00 UTC
    expect(londonParts('2026-03-29T01:30:00Z')).toEqual({ date: '2026-03-29', time: '02:30' }) // BST begins at 01:00 UTC
    expect(londonParts('2026-10-25T00:30:00Z')).toEqual({ date: '2026-10-25', time: '01:30' }) // still BST
    expect(londonParts('2026-10-25T01:30:00Z')).toEqual({ date: '2026-10-25', time: '01:30' }) // GMT resumes at 01:00 UTC
    expect(londonParts('2026-02-30T09:00')).toBeNull()
    expect(londonParts('not a date')).toBeNull()
  })

  it('uses the London date of a zoned visit when matching orders', () => {
    const base: Dataset = {
      orders: [{ order_id: 'O1', person_ref: 'P1', commissioner_id: 'CRY', start_date: '2026-07-02', end_date: '2026-07-02', weekly_minutes: 600, rate_pence_per_hour: 2400, rule_id: 'DEMO-RATE-2026' }],
      visits: [
        {
          visit_id: 'VD',
          person_ref: 'P1',
          commissioner_id: 'CRY',
          scheduled_start: '2026-07-01T23:30:00Z', // 00:30 on 2 July in London (BST)
          scheduled_minutes: 30,
          actual_start: '2026-07-01T23:30:00Z',
          actual_minutes: 30,
          status: 'completed',
          carer_count: 1,
        },
      ],
      invoices: [
        { invoice_id: 'I1', line_id: '1', person_ref: 'P1', commissioner_id: 'CRY', visit_id: 'VD', period_start: '2026-07-01', period_end: '2026-07-31', billed_pence: 1200, due_date: '2026-07-31' },
      ],
      payments: [{ payment_id: 'PAY1', invoice_id: 'I1', paid_date: '2026-07-31', amount_pence: 1200 }],
      meta: { name: 'tz', origin: 'demo', files: { orders: true, visits: true, invoices: true, payments: true }, note: '' },
    }
    const july: PeriodOption = { id: '2026-07', label: 'July 2026', start: '2026-07-01', end: '2026-07-31' }
    const res = run(base, { period: july })
    expect(res.visitRows).toHaveLength(1)
    expect(res.visitRows[0].visitDate).toBe('2026-07-02')
    expect(res.visitRows[0].outcome).toBe('matched')
  })
})

describe('engine checks', () => {
  function mini(over: Partial<Dataset>): Dataset {
    return {
      orders: [
        { order_id: 'O1', person_ref: 'P1', commissioner_id: 'CRY', start_date: '2026-06-01', end_date: '2026-12-31', weekly_minutes: 600, rate_pence_per_hour: 2400, rule_id: 'DEMO-RATE-2026' },
      ],
      visits: [
        { visit_id: 'VA', person_ref: 'P1', commissioner_id: 'CRY', scheduled_start: '2026-06-22T09:00', scheduled_minutes: 60, actual_start: '2026-06-22T09:00', actual_minutes: 60, status: 'completed', carer_count: 1 },
        { visit_id: 'VB', person_ref: 'P1', commissioner_id: 'CRY', scheduled_start: '2026-06-28T09:00', scheduled_minutes: 60, actual_start: '2026-06-28T09:00', actual_minutes: 60, status: 'completed', carer_count: 1 },
      ],
      invoices: [
        { invoice_id: 'I1', line_id: '1', person_ref: 'P1', commissioner_id: 'CRY', visit_id: 'VA', period_start: '2026-06-01', period_end: '2026-06-30', billed_pence: 2400, due_date: '2026-07-14' },
        { invoice_id: 'I1', line_id: '2', person_ref: 'P1', commissioner_id: 'CRY', visit_id: 'VB', period_start: '2026-06-01', period_end: '2026-06-30', billed_pence: 2400, due_date: '2026-07-14' },
      ],
      payments: [{ payment_id: 'PAY1', invoice_id: 'I1', paid_date: '2026-07-14', amount_pence: 4800 }],
      meta: { name: 'mini', origin: 'demo', files: { orders: true, visits: true, invoices: true, payments: true }, note: '' },
      ...over,
    }
  }
  const june: PeriodOption = { id: '2026-06', label: 'June 2026', start: '2026-06-01', end: '2026-06-30' }

  it('flags a duplicate invoice line as overbilling exposure without double-counting', () => {
    const base = mini({})
    const dupLine: Dataset = {
      ...base,
      invoices: [...base.invoices, { ...base.invoices[1], line_id: '3' }], // VB billed twice
      payments: [{ ...base.payments[0], amount_pence: 7200 }],
    }
    const res = run(dupLine, { period: june, asOf: '2026-08-01' })
    expect(res.issues.some(i => i.id === 'duplicate:VA')).toBe(false) // VA is billed once
    const dup = issue(res, 'duplicate:VB')
    expect(dup.amountPence).toBe(2400)
    expect(dup.meta.lines).toBe(2)
    expect(res.totals.supportedPence).toBe(4800)
    expect(res.totals.billedPence).toBe(7200)
    expect(res.totals.overbillingPence).toBe(2400)
    expect(res.totals.underbillingPence).toBe(0)
    expect(res.totals.receivedPence).toBe(7200) // paid as billed, so the excess is not also an unpaid balance
    expect(res.issues.some(i => i.category === 'unpaid')).toBe(false)
    expect(res.reconciliation.balanced).toBe(true)
  })

  it('excludes duplicate visit rows from monetary totals', () => {
    const base = mini({})
    const dupVisit: Dataset = { ...base, visits: [...base.visits, { ...base.visits[0] }] }
    const res = run(dupVisit, { period: june, asOf: '2026-08-01' })
    expect(issue(res, 'duplicate_visit:VA').amountPence).toBeNull()
    // VA is excluded and not valued; VB is supported at £24 and billed once at £24.
    expect(res.visitRows.some(r => r.visit.visit_id === 'VA')).toBe(false)
    expect(res.totals.supportedPence).toBe(2400)
    expect(res.totals.billedPence).toBe(2400)
    expect(res.totals.overbillingPence).toBe(0)
    expect(res.reconciliation.balanced).toBe(true)
  })

  it('flags conflicting orders and keeps the visit out of totals', () => {
    const base = mini({})
    const conflict: Dataset = {
      ...base,
      orders: [...base.orders, { ...base.orders[0], order_id: 'O2', start_date: '2026-06-25', end_date: '2026-06-30' }],
    }
    const res = run(conflict, { period: june, asOf: '2026-08-01' })
    const c = issue(res, 'order_conflict:VB')
    expect(c.amountPence).toBeNull()
    expect(c.meta.orderIds?.sort()).toEqual(['O1', 'O2'])
    expect(res.visitRows.find(r => r.visit.visit_id === 'VB')!.outcome).toBe('order_conflict')
    expect(res.totals.supportedPence).toBe(2400) // only VA
  })

  it('treats an order that ended before the visit as expired cover, not as absence of funding', () => {
    const base = mini({})
    const ended: Dataset = { ...base, orders: [{ ...base.orders[0], end_date: '2026-06-25' }] }
    const res = run(ended, { period: june, asOf: '2026-08-01' })
    const e = issue(res, 'order_expired:VB')
    expect(e.amountPence).toBeNull()
    expect(e.summary).toMatch(/does not prove funding has stopped/i)
    expect(res.totals.supportedPence).toBe(2400)
  })

  it('flags one weekly-limit issue per person, commissioner and Monday–Sunday week', () => {
    const base = mini({})
    const tight: Dataset = { ...base, orders: [{ ...base.orders[0], weekly_minutes: 100 }] }
    const res = run(tight, { period: june, asOf: '2026-08-01' })
    const weekly = res.issues.filter(i => i.category === 'weekly_limit')
    expect(weekly).toHaveLength(1)
    expect(weekly[0].id).toBe('weekly_limit:P1:CRY:2026-06-22')
    expect(weekly[0].meta.excessMinutes).toBe(20)
    expect(weekly[0].amountPence).toBeNull()
    expect(res.totals.supportedPence).toBe(4800) // excess is not valued automatically
  })

  it('treats unsupported delivery (more than one carer) as unknown value', () => {
    const base = mini({})
    const doubleUp: Dataset = { ...base, visits: [{ ...base.visits[0], carer_count: 2 }, base.visits[1]] }
    const res = run(doubleUp, { period: june, asOf: '2026-08-01' })
    const u = issue(res, 'unsupported:VA')
    expect(u.amountPence).toBeNull()
    expect(res.totals.supportedPence).toBe(2400)
  })

  it('reports missing files as checks that could not run', () => {
    const base = mini({})
    const noOrders: Dataset = {
      ...base,
      orders: [],
      meta: { ...base.meta, files: { orders: false, visits: true, invoices: true, payments: true } },
    }
    const res = run(noOrders, { period: june, asOf: '2026-08-01' })
    const byId = (id: string) => res.checks.find(c => c.id === id)!
    expect(byId('orders').status).toBe('needs_file')
    expect(byId('unbilled').status).toBe('needs_file')
    expect(byId('rate').status).toBe('needs_file')
    expect(byId('unpaid').status).toBe('ran')
    expect(byId('dupes').status).toBe('ran')
    expect(byId('expiry').status).toBe('needs_file')
    // Without orders nothing is authorised: no guessed monetary totals.
    expect(res.totals.supportedPence).toBe(0)
    expect(res.totals.billedPence).toBe(0)
    expect(res.totals.underbillingPence).toBe(0)
    expect(res.totals.overbillingPence).toBe(0)
    expect(res.totals.receivedPence).toBe(0)
  })

  it('only counts completed visits and ignores scheduled, cancelled and missed rows', () => {
    const base = mini({})
    const mixed: Dataset = {
      ...base,
      visits: [
        base.visits[0],
        { ...base.visits[1], visit_id: 'VC', status: 'cancelled', actual_minutes: null },
        { ...base.visits[1], visit_id: 'VD', status: 'missed', actual_minutes: 0 },
        { ...base.visits[1], visit_id: 'VE', status: 'scheduled' },
      ],
    }
    const res = run(mixed, { period: june, asOf: '2026-08-01' })
    expect(res.visitRows.map(r => r.visit.visit_id)).toEqual(['VA'])
  })
})

describe('deterministic demo dataset', () => {
  const demo = buildDemoDataset()
  const result = runEngine({ dataset: demo, period: { id: 'all', label: 'All 6 months', start: '2026-06-01', end: '2026-11-30' }, commissionerId: 'all', asOf: AS_OF })

  it('is deterministic', () => {
    const again = buildDemoDataset()
    expect(JSON.stringify(again)).toBe(JSON.stringify(demo))
    expect(datasetCsvs(demo).visits.length).toBe(demo.visits.length)
  })

  it('has 85 service references, 40 carers, three commissioners and six months of visits', () => {
    expect(new Set(demo.visits.map(v => v.person_ref)).size).toBe(85)
    expect(new Set(demo.orders.map(o => o.commissioner_id)).size).toBe(3)
    const months = new Set(demo.visits.map(v => v.scheduled_start.slice(0, 7)))
    expect(Array.from(months).sort()).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'])
    expect(demo.visits.length).toBeGreaterThan(3000)
    expect(demo.orders.every(o => o.person_ref !== 'P-0030')).toBe(true) // P-0030 has no order
  })

  it('offers one period per month plus an all-months option, newest first', () => {
    const opts = periodOptionsFor(demo)
    expect(opts[0].id).toBe('all')
    expect(opts.slice(1).map(o => o.id)).toEqual(['2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06'])
    expect(opts[1]).toMatchObject({ label: 'November 2026', start: '2026-11-01', end: '2026-11-30' })
  })

  it('reconciles for every month and for the full period', () => {
    for (const period of periodOptionsFor(demo)) {
      const res = runEngine({ dataset: demo, period, commissionerId: 'all', asOf: AS_OF })
      expect(res.reconciliation.balanced).toBe(true)
      expect(res.totals.reviewTotalPence).toBe(res.totals.underbillingPence + res.totals.overbillingPence + res.totals.outstandingPence)
    }
  })

  it('seeds every review category', () => {
    const categories = new Set(result.issues.map(i => i.category))
    for (const c of ['unbilled', 'rate_variance', 'overbilling', 'duplicate', 'unpaid', 'order_missing', 'order_expired', 'order_conflict', 'weekly_limit', 'unsupported']) {
      expect(categories.has(c as Issue['category'])).toBe(true)
    }
    // Duplicate visit records (two completed rows sharing one visit_id) are seeded as well.
    expect(result.issues.some(i => i.id.startsWith('duplicate_visit:'))).toBe(true)
    // Issues in the ledger keep expiry separate.
    expect(result.issues.some(i => i.category === 'expiry')).toBe(false)
    expect(result.expiryIssues.length).toBeGreaterThan(0)
  })

  it('places funding expiries in the 7, 14, 30 and 60 day windows and shows expired gaps', () => {
    const buckets = new Set(result.expiryIssues.map(i => i.meta.bucketDays))
    expect(buckets.has(7)).toBe(true)
    expect(buckets.has(14)).toBe(true)
    expect(buckets.has(30)).toBe(true)
    expect(buckets.has(60)).toBe(true)
    expect(result.expiryIssues.some(i => i.meta.bucketDays === null)).toBe(true)
    // At most one expiry issue per order id.
    const ids = result.expiryIssues.map(i => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('never reports false unbilled care for scheduled, cancelled or missed visits', () => {
    const nonCompleted = new Set(demo.visits.filter(v => v.status !== 'completed').map(v => v.visit_id))
    expect(result.issues.some(i => i.visitId && nonCompleted.has(i.visitId))).toBe(false)
  })

  it('produces a non-trivial November review total spread over all three commissioners', () => {
    const nov = runEngine({ dataset: demo, period: NOV_2026, commissionerId: 'all', asOf: AS_OF })
    expect(nov.totals.supportedPence).toBeGreaterThan(100000)
    expect(nov.totals.underbillingPence).toBeGreaterThan(0)
    expect(nov.totals.overbillingPence).toBeGreaterThan(0)
    expect(nov.totals.outstandingPence).toBeGreaterThan(0)
    expect(nov.totals.reviewTotalPence).toBeLessThan(nov.totals.billedPence * 0.25)
    for (const c of ['CRY', 'SUT', 'MER']) {
      const scoped = runEngine({ dataset: demo, period: NOV_2026, commissionerId: c, asOf: AS_OF })
      expect(scoped.totals.supportedPence).toBeGreaterThan(0)
      expect(scoped.reconciliation.balanced).toBe(true)
    }
  })
})

describe('invoice scope and payment dates', () => {
  it('keeps the November cash stage on the same basis as its invoice lines', () => {
    const { totals } = run(buildDemoDataset())
    expect(totals).toMatchObject({
      billedPence: 2956527, receivedPence: 2903227, outstandingPence: 53300,
      excludedReceiptsPence: 8260, pendingAllocation: [],
    })
    expect(totals.billedPence - totals.receivedPence).toBe(totals.outstandingPence)
  })

  it('holds a partial payment on a mixed invoice for allocation', () => {
    const data = buildDemoDataset()
    const id = 'INV-202611-032'
    data.payments = data.payments.filter(p => p.invoice_id !== id)
    data.payments.push({invoice_id:id,payment_id:'part',amount_pence:10000,paid_date:'2026-12-01'})
    const result = run(data)
    expect(result.totals.pendingAllocation).toEqual([id])
    expect(result.totals.receivedPence).toBe(2903227 - 24780)
    expect(issue(result, 'unpaid:' + id).amountPence).toBeNull()
    expect(result.totals.outstandingPence).toBe(53300)
  })

  it('ignores future payments and recognises them on their receipt date', () => {
    const data = {...ACCEPTANCE_FIXTURE, payments:[...ACCEPTANCE_FIXTURE.payments, ACCEPTANCE_EXTRA_PAYMENT]}
    expect(run(data,{asOf:'2026-12-07'}).totals.receivedPence).toBe(7500)
    expect(run(data,{asOf:'2026-12-08'}).totals.receivedPence).toBe(8100)
  })

  it('does not turn a malformed thousands separator into a larger payment', () => {
    expect(parsePence('1,50')).toBeNull()
    expect(parsePence('1,500.05')).toBe(150005)
  })
})
