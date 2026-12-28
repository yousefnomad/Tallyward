import { describe, expect, it } from 'vitest'
import { ACCEPTANCE_EXTRA_PAYMENT, ACCEPTANCE_FIXTURE, datasetCsvs } from '../domain/fixtures'
import { runEngine } from '../domain/engine'
import { rowKey, sheetRowsToCsv } from '../domain/csv'
import type { Dataset, Issue, PeriodOption, TableName } from '../domain/types'
import {
  addSettlement,
  applySheetImport,
  classifySettlement,
  datasetFromImported,
  defaultRequestText,
  emptyState,
  fingerprint,
  hasImportedData,
  issueStateOf,
  recordRenewal,
  recoverySummary,
  saveEvidenceText,
  settledPence,
  withStatus,
  type PersistedState,
} from './store'

const NOV_2026: PeriodOption = { id: '2026-11', label: 'November 2026', start: '2026-11-01', end: '2026-11-30' }
const AS_OF = '2026-12-27'
const NOW = '2026-12-28T10:00:00Z'
const ACTOR = 'Demo reviewer (local)'
const TABLES: TableName[] = ['orders', 'visits', 'invoices', 'payments']

const ACCEPTANCE_WITH_RECEIPT: Dataset = {
  ...ACCEPTANCE_FIXTURE,
  payments: [...ACCEPTANCE_FIXTURE.payments, ACCEPTANCE_EXTRA_PAYMENT],
}

function importDataset(state: PersistedState, dataset: Dataset, stamp: string) {
  const csvs = datasetCsvs(dataset)
  const entries = []
  let next = state
  for (const table of TABLES) {
    const res = applySheetImport(next, table, csvs[table], `${table}.csv`, rowKey, stamp)
    next = res.state
    entries.push(res.entry)
  }
  return { state: next, entries }
}

function run(dataset: Dataset) {
  return runEngine({ dataset, period: NOV_2026, commissionerId: 'all', asOf: AS_OF })
}

function issueOf(dataset: Dataset, id: string): Issue {
  const found = run(dataset).issues.find(i => i.id === id)
  if (!found) throw new Error(`Issue ${id} not found`)
  return found
}

describe('importing sheets into the local workspace', () => {
  it('starts empty and reports whether anything has been imported', () => {
    const s = emptyState()
    expect(hasImportedData(s)).toBe(false)
    expect(s.log).toEqual([])
    expect(s.sheets).toEqual({ orders: [], visits: [], invoices: [], payments: [] })
  })

  it('adds rows on first import and reports identical re-imports as unchanged', () => {
    const csvs = datasetCsvs(ACCEPTANCE_WITH_RECEIPT)
    const first = applySheetImport(emptyState(), 'payments', csvs.payments, 'payments.csv', rowKey, NOW)
    expect(first.entry).toMatchObject({ table: 'payments', rows: 5, added: 5, updated: 0, unchanged: 0 })
    expect(first.entry.note).toBe('5 added, 0 updated, 0 unchanged.')
    expect(first.state.files.payments).toBe(true)
    expect(hasImportedData(first.state)).toBe(true)

    const second = applySheetImport(first.state, 'payments', csvs.payments, 'payments.csv', rowKey, NOW)
    expect(second.entry).toMatchObject({ rows: 5, added: 0, updated: 0, unchanged: 5 })
    expect(second.entry.note).toMatch(/Identical re-import — 5 rows already present, nothing duplicated/)
    expect(second.state.sheets.payments).toHaveLength(5)
    expect(second.state.log).toHaveLength(2)
    expect(second.entry.fingerprint).toBe(first.entry.fingerprint)
  })

  it('updates a changed row in place and appends genuinely new rows', () => {
    const csvs = datasetCsvs(ACCEPTANCE_FIXTURE)
    const first = applySheetImport(emptyState(), 'payments', csvs.payments, 'payments.csv', rowKey, NOW)
    const changed = csvs.payments.map(r => (r.payment_id === 'PAY-ACC-01' ? { ...r, amount_pence: '1' } : r))
    const second = applySheetImport(first.state, 'payments', changed, 'payments-fixed.csv', rowKey, NOW)
    expect(second.entry).toMatchObject({ rows: 4, added: 0, updated: 1, unchanged: 3 })
    expect(second.state.sheets.payments).toHaveLength(4)
    expect(second.state.sheets.payments.find(r => r.payment_id === 'PAY-ACC-01')?.amount_pence).toBe('1')
    expect(second.state.fileNames.payments).toBe('payments-fixed.csv')

    const withExtra = applySheetImport(first.state, 'payments', [datasetCsvs(ACCEPTANCE_WITH_RECEIPT).payments[4]], 'extra.csv', rowKey, NOW)
    expect(withExtra.entry).toMatchObject({ rows: 1, added: 1, updated: 0, unchanged: 0 })
    expect(withExtra.state.sheets.payments).toHaveLength(5)
  })

  it('keeps the latest 30 log entries', () => {
    let state = emptyState()
    const csvs = datasetCsvs(ACCEPTANCE_FIXTURE)
    for (let i = 0; i < 34; i++) state = applySheetImport(state, 'payments', csvs.payments, `payments-${i}.csv`, rowKey, NOW).state
    expect(state.log).toHaveLength(30)
    expect(state.log[0].fileName).toBe('payments-33.csv')
  })

  it('fingerprints are order-independent and change when a row changes', () => {
    const rows = datasetCsvs(ACCEPTANCE_FIXTURE).payments
    const a = fingerprint('payments', rows, rowKey)
    const b = fingerprint('payments', rows.slice().reverse(), rowKey)
    expect(a).toBe(b)
    const changed = rows.map(r => (r.payment_id === 'PAY-ACC-02' ? { ...r, amount_pence: '999' } : r))
    expect(fingerprint('payments', changed, rowKey)).not.toBe(a)
  })
})

describe('worked acceptance fixture through the import path', () => {
  it('imports the fixture plus the £6 receipt and reproduces the expected totals', () => {
    const { state, entries } = importDataset(emptyState(), ACCEPTANCE_WITH_RECEIPT, NOW)
    expect(entries.map(e => [e.table, e.added])).toEqual([
      ['orders', 1],
      ['visits', 6],
      ['invoices', 4],
      ['payments', 5],
    ])
    const dataset = datasetFromImported(state)
    expect(dataset.meta.origin).toBe('imported')

    const result = run(dataset)
    expect(result.totals).toMatchObject({
      supportedPence: 10200,
      billedPence: 8500,
      receivedPence: 8100,
      underbillingPence: 2000,
      overbillingPence: 300,
      outstandingPence: 400,
    })
    expect(result.totals.reviewTotalPence).toBe(2700)
    expect(result.reconciliation.balanced).toBe(true)
    expect(result.issues.find(i => i.id === 'unpaid:INV-ACC-04')?.amountPence).toBe(400)
    expect(result.issues.find(i => i.id === 'unpaid:INV-ACC-04')?.calculation.some(c => c.result === '£4.00')).toBe(true)
  })

  it('re-importing the same payments file still leaves £4 outstanding', () => {
    const first = importDataset(emptyState(), ACCEPTANCE_WITH_RECEIPT, NOW)
    const again = applySheetImport(first.state, 'payments', datasetCsvs(ACCEPTANCE_WITH_RECEIPT).payments, 'payments.csv', rowKey, '2026-12-29T09:00:00Z')
    expect(again.entry).toMatchObject({ added: 0, updated: 0, unchanged: 5 })
    expect(again.state.sheets.payments).toHaveLength(5)

    const result = run(datasetFromImported(again.state))
    expect(result.totals.receivedPence).toBe(8100)
    expect(result.totals.outstandingPence).toBe(400)
    expect(result.issues.find(i => i.id === 'unpaid:INV-ACC-04')?.amountPence).toBe(400)
  })

  it('a round-tripped CSV export re-imports as identical rows', () => {
    const csvs = datasetCsvs(ACCEPTANCE_WITH_RECEIPT)
    let state = emptyState()
    for (const table of TABLES) {
      const first = applySheetImport(state, table, csvs[table], `${table}.csv`, rowKey, NOW)
      const parsed = sheetRowsToCsv(table, csvs[table])
      expect(parsed.split('\r\n').filter(Boolean)).toHaveLength(csvs[table].length + 1)
      const second = applySheetImport(first.state, table, csvs[table], `${table}.csv`, rowKey, NOW)
      expect(second.entry.added + second.entry.updated).toBe(0)
      state = second.state
    }
    expect(state.sheets.invoices).toHaveLength(4)
  })
})

describe('settlements and recovery classification', () => {
  const underbilling = issueOf(ACCEPTANCE_WITH_RECEIPT, 'unbilled:V02') // V02 is 45 min at £24/hr = £18, period 2026-11
  const rateVariance = issueOf(ACCEPTANCE_WITH_RECEIPT, 'rate_variance:V03') // £2
  const overdue = issueOf(ACCEPTANCE_WITH_RECEIPT, 'unpaid:INV-ACC-04') // £4 after the £6 receipt
  const unknown = issueOf(ACCEPTANCE_WITH_RECEIPT, 'order_missing:V06')

  it('counts every open underbilling and overdue balance even before any decision is recorded', () => {
    const fresh = recoverySummary([underbilling, rateVariance, overdue, unknown], {})
    expect(fresh).toEqual({
      underbillingRecoveredPence: 0,
      cashReceivedEarlierPence: 0,
      otherResolvedPence: 0,
      recoverableOutstandingPence: 1800 + 200 + 400,
      confirmedRecoveriesPence: 0,
    })
  })

  it('classifies new cash against underbilling as recovery only after the period month end', () => {
    expect(classifySettlement(underbilling, '2026-12-01')).toBe('recovered_underbilling')
    expect(classifySettlement(underbilling, '2026-12-08')).toBe('recovered_underbilling')
    expect(classifySettlement(underbilling, '2026-11-30')).toBe('cash_received_earlier')
    expect(classifySettlement(underbilling, '2026-11-15')).toBe('cash_received_earlier')
    expect(classifySettlement(overdue, '2026-12-08')).toBe('other_resolution')
    expect(classifySettlement(unknown, '2026-12-08')).toBeNull()
  })

  it('records a partial settlement, sets status from the amounts, and counts it once', () => {
    const res = addSettlement({}, underbilling, { amountPence: 600, receivedDate: '2026-12-08', evidenceRef: ' REM-001 ', evidenceNote: 'BACS' }, ACTOR, NOW)
    expect(res.error).toBeNull()
    const st = res.states[underbilling.id]
    expect(st.status).toBe('partially_recovered')
    expect(st.settlements).toHaveLength(1)
    expect(st.settlements[0]).toMatchObject({ amountPence: 600, evidenceRef: 'REM-001', kind: 'recovered_underbilling', periodId: '2026-11' })
    expect(settledPence(st)).toBe(600)
    expect(st.history[0].action).toMatch(/Recorded £6\.00 on 2026-12-08 · Recovered underbilling/)
    expect(st.history[0].action).toMatch(/evidence REM-001/)

    const summary = recoverySummary([underbilling, rateVariance, overdue], res.states)
    expect(summary.underbillingRecoveredPence).toBe(600)
    expect(summary.cashReceivedEarlierPence).toBe(0)
    expect(summary.otherResolvedPence).toBe(0)
    expect(summary.confirmedRecoveriesPence).toBe(600)
    expect(summary.recoverableOutstandingPence).toBe(1800 - 600 + 200 + 400)

    const rest = addSettlement(res.states, underbilling, { amountPence: 1200, receivedDate: '2026-12-10', evidenceRef: 'REM-002', evidenceNote: '' }, ACTOR, NOW)
    expect(rest.error).toBeNull()
    expect(rest.states[underbilling.id].status).toBe('recovered')
    expect(settledPence(rest.states[underbilling.id])).toBe(1800)
    const full = recoverySummary([underbilling, rateVariance, overdue], rest.states)
    expect(full.underbillingRecoveredPence).toBe(1800)
    expect(full.confirmedRecoveriesPence).toBe(1800)
    expect(full.recoverableOutstandingPence).toBe(200 + 400)
  })

  it('does not count cash dated within the period as new recovery', () => {
    const res = addSettlement({}, underbilling, { amountPence: 600, receivedDate: '2026-11-20', evidenceRef: 'REM-OLD', evidenceNote: '' }, ACTOR, NOW)
    expect(res.error).toBeNull()
    expect(res.states[underbilling.id].status).toBe('partially_recovered')
    expect(res.states[underbilling.id].settlements[0].kind).toBe('cash_received_earlier')
    const summary = recoverySummary([underbilling], res.states)
    expect(summary.cashReceivedEarlierPence).toBe(600)
    expect(summary.underbillingRecoveredPence).toBe(0)
    expect(summary.confirmedRecoveriesPence).toBe(0)
    expect(summary.recoverableOutstandingPence).toBe(1200)
  })

  it('counts a payment against an overdue invoice as a confirmed recovery', () => {
    const res = addSettlement({}, overdue, { amountPence: 400, receivedDate: '2026-12-09', evidenceRef: 'BANK-77', evidenceNote: '' }, ACTOR, NOW)
    expect(res.error).toBeNull()
    expect(res.states[overdue.id].status).toBe('recovered')
    expect(res.states[overdue.id].settlements[0].kind).toBe('other_resolution')
    const summary = recoverySummary([underbilling, overdue], res.states)
    expect(summary.otherResolvedPence).toBe(400)
    expect(summary.confirmedRecoveriesPence).toBe(400)
    expect(summary.recoverableOutstandingPence).toBe(1800)
  })

  it('rejects settlements without evidence, for unknown values, over the open balance, or non-positive', () => {
    const base = { amountPence: 600, receivedDate: '2026-12-08', evidenceRef: 'REM-1', evidenceNote: '' }
    const cases: Array<[Issue, Parameters<typeof addSettlement>[2], RegExp]> = [
      [underbilling, { ...base, evidenceRef: '   ' }, /evidence is required/i],
      [underbilling, { ...base, amountPence: 0 }, /greater than zero/],
      [underbilling, { ...base, amountPence: 600.5 }, /greater than zero/],
      [underbilling, { ...base, receivedDate: '08/12/2026' }, /YYYY-MM-DD/],
      [underbilling, { ...base, amountPence: 1801 }, /more than the 18\.00 still open/],
      [underbilling, { ...base, receivedDate: '2026-02-30' }, /real date/],
      [underbilling, { ...base, receivedDate: '2026-12-29' }, /future/],
      [unknown, base, /no confirmed value/],
    ]
    for (const [issue, input, pattern] of cases) {
      const res = addSettlement({}, issue, input, ACTOR, NOW)
      expect(res.error).toMatch(pattern)
      expect(res.states).toEqual({})
    }
  })

  it('start from an existing issue state, respect prior settlements, and never mutate input state', () => {
    const first = addSettlement({}, underbilling, { amountPence: 1500, receivedDate: '2026-12-08', evidenceRef: 'REM-1', evidenceNote: '' }, ACTOR, NOW)
    const over = addSettlement(first.states, underbilling, { amountPence: 600, receivedDate: '2026-12-09', evidenceRef: 'REM-2', evidenceNote: '' }, ACTOR, NOW)
    expect(over.error).toMatch(/more than the 3\.00 still open/)
    expect(over.states).toBe(first.states)

    const second = addSettlement(first.states, underbilling, { amountPence: 300, receivedDate: '2026-12-09', evidenceRef: 'REM-2', evidenceNote: '' }, ACTOR, NOW)
    expect(second.error).toBeNull()
    const st = second.states[underbilling.id]
    expect(st.status).toBe('recovered')
    expect(st.settlements.map(s => s.id)).toEqual([`S-${underbilling.id}-1`, `S-${underbilling.id}-2`])
    expect(first.states[underbilling.id].settlements).toHaveLength(1)
    expect(first.states[underbilling.id].status).toBe('partially_recovered')
  })
})

describe('issue workflow state helpers', () => {
  const underbilling = issueOf(ACCEPTANCE_WITH_RECEIPT, 'unbilled:V02')

  it('issueStateOf returns an empty state without storing it', () => {
    const states = {}
    const st = issueStateOf(states, 'missing')
    expect(st).toEqual({ status: 'review', history: [], settlements: [] })
    expect(states).toEqual({})
  })

  it('withStatus appends to history and leaves other issues alone', () => {
    const next = withStatus({}, underbilling.id, 'confirmed', 'checked rota', ACTOR, NOW, 'Confirmed — request evidence')
    expect(next[underbilling.id].status).toBe('confirmed')
    expect(next[underbilling.id].history).toHaveLength(1)
    expect(next[underbilling.id].history[0]).toMatchObject({ at: NOW, actor: ACTOR, action: 'Status set to Confirmed — request evidence — checked rota' })
    const again = withStatus(next, underbilling.id, 'dismissed', 'duplicate of V01', ACTOR, NOW, 'Dismissed')
    expect(again[underbilling.id].history).toHaveLength(2)
    expect(next[underbilling.id].history).toHaveLength(1)
    expect(again['other']).toBeUndefined()
  })

  it('saveEvidenceText stores editable wording, keeps settlements, and logs the change', () => {
    const settled = addSettlement({}, underbilling, { amountPence: 600, receivedDate: '2026-12-08', evidenceRef: 'REM-1', evidenceNote: '' }, ACTOR, NOW).states
    const next = saveEvidenceText(settled, underbilling, 'Edited wording', ACTOR, '2026-12-28T11:00:00Z')
    const st = next[underbilling.id]
    expect(st.evidence).toEqual({ requestText: 'Edited wording', generatedAt: '2026-12-28T11:00:00Z', requestEdited: true })
    expect(st.settlements).toHaveLength(1)
    expect(st.history.at(-1)?.action).toBe('Saved edited clarification request')
    expect(issueStateOf(settled, underbilling.id).evidence).toBeUndefined()
  })

  it('recordRenewal keeps one renewal per order and updates it in place', () => {
    const expiry = { ...underbilling, category: 'expiry', direction: 'unknown' as const, amountPence: null }
    const first = recordRenewal({}, expiry.id, '2027-01-05', 'Emailed commissioner', ACTOR, NOW)
    expect(first[expiry.id].renewal).toEqual({ requestedAt: NOW, actor: ACTOR, followUpDate: '2027-01-05', note: 'Emailed commissioner' })
    expect(first[expiry.id].history).toHaveLength(1)
    const second = recordRenewal(first, expiry.id, '2027-01-12', 'Chased by phone', ACTOR, '2027-01-06T09:00:00Z')
    expect(second[expiry.id].renewal).toMatchObject({ followUpDate: '2027-01-12', note: 'Chased by phone', requestedAt: '2027-01-06T09:00:00Z' })
    expect(second[expiry.id].history).toHaveLength(2)
    expect(second[expiry.id].history[0].action).toBe('Renewal request recorded — follow up on 2027-01-05 (Emailed commissioner)')
    expect(second[expiry.id].history[1].action).toBe('Renewal request recorded — follow up on 2027-01-12 (Chased by phone)')
    expect(first[expiry.id].renewal?.followUpDate).toBe('2027-01-05')
  })

  it('drafts a factual, unsent request for every issue category', () => {
    const result = run(ACCEPTANCE_WITH_RECEIPT)
    for (const issue of [...result.issues, ...result.expiryIssues]) {
      const text = defaultRequestText(issue)
      expect(text.startsWith('Dear Commissioner team,')).toBe(true)
      expect(text).toContain(`Reference: ${issue.reference}`)
      expect(text).toContain('fictional demo agency — synthetic data')
    }
    const unpaidText = defaultRequestText(issueOf(ACCEPTANCE_WITH_RECEIPT, 'unpaid:INV-ACC-04'))
    expect(unpaidText).toContain('fell due on 30 Nov 2026')
    expect(unpaidText).toContain('Invoice INV-ACC-04')
  })
})
