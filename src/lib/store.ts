// Local-only persistence and issue workflow state. Everything lives in this browser's localStorage.
import type {
  Dataset,
  FilePresence,
  Issue,
  IssueState,
  IssueStatus,
  Order,
  RecoverySummary,
  Settlement,
  SheetRow,
  Sheets,
  TableName,
  Visit,
  InvoiceLine,
  Payment,
  VisitStatus,
} from '../domain/types'
import { isValidISODate, formatUKDate, monthEnd } from '../domain/dates'

export const STORAGE_KEY = 'tallyward.v1'

export interface ImportLogEntry {
  at: string
  table: TableName
  fileName: string
  rows: number
  added: number
  updated: number
  unchanged: number
  fingerprint: string
  note: string
}

export interface PersistedState {
  v: 1
  base: 'demo' | 'acceptance'
  periodId: string | null
  commissionerId: string
  issueStates: Record<string, IssueState>
  sheets: Sheets
  files: FilePresence
  fileNames: Partial<Record<TableName, string>>
  log: ImportLogEntry[]
}

export function emptyState(): PersistedState {
  return {
    v: 1,
    base: 'demo',
    periodId: null,
    commissionerId: 'all',
    issueStates: {},
    sheets: { orders: [], visits: [], invoices: [], payments: [] },
    files: { orders: false, visits: false, invoices: false, payments: false },
    fileNames: {},
    log: [],
  }
}

export function hasImportedData(state: PersistedState): boolean {
  return state.files.orders || state.files.visits || state.files.invoices || state.files.payments
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (!parsed || parsed.v !== 1) return emptyState()
    const base = emptyState()
    return {
      ...base,
      ...parsed,
      sheets: { ...base.sheets, ...(parsed.sheets ?? {}) },
      files: { ...base.files, ...(parsed.files ?? {}) },
      fileNames: parsed.fileNames ?? {},
      issueStates: parsed.issueStates ?? {},
      log: parsed.log ?? [],
    } as PersistedState
  } catch {
    return emptyState()
  }
}

export function saveState(state: PersistedState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Imported sheets → dataset
// ---------------------------------------------------------------------------

export function datasetFromImported(state: PersistedState): Dataset {
  const { sheets } = state
  const orders: Order[] = sheets.orders.map(r => ({
    order_id: r.order_id,
    person_ref: r.person_ref,
    commissioner_id: r.commissioner_id,
    start_date: r.start_date,
    end_date: r.end_date,
    weekly_minutes: Number(r.weekly_minutes),
    rate_pence_per_hour: Number(r.rate_pence_per_hour),
    rule_id: r.rule_id,
  }))
  const visits: Visit[] = sheets.visits.map(r => ({
    visit_id: r.visit_id,
    person_ref: r.person_ref,
    commissioner_id: r.commissioner_id,
    scheduled_start: r.scheduled_start,
    scheduled_minutes: Number(r.scheduled_minutes),
    actual_start: r.actual_start || r.scheduled_start,
    actual_minutes: r.actual_minutes === '' || r.actual_minutes === undefined ? null : Number(r.actual_minutes),
    status: r.status as VisitStatus,
    carer_count: Number(r.carer_count),
  }))
  const invoices: InvoiceLine[] = sheets.invoices.map(r => ({
    invoice_id: r.invoice_id,
    line_id: r.line_id,
    person_ref: r.person_ref,
    commissioner_id: r.commissioner_id,
    visit_id: r.visit_id,
    period_start: r.period_start,
    period_end: r.period_end,
    billed_pence: Number(r.billed_pence),
    due_date: r.due_date,
  }))
  const payments: Payment[] = sheets.payments.map(r => ({
    payment_id: r.payment_id,
    invoice_id: r.invoice_id,
    paid_date: r.paid_date,
    amount_pence: Number(r.amount_pence),
  }))
  return {
    orders,
    visits,
    invoices,
    payments,
    meta: {
      name: 'Imported CSV workspace (synthetic)',
      origin: 'imported',
      files: { ...state.files },
      note: 'Files imported into this browser only. Nothing is uploaded anywhere.',
    },
  }
}

/** Stable short fingerprint of a set of rows (order-independent). */
export function fingerprint(table: TableName, rows: SheetRow[], keyOf: (table: TableName, row: SheetRow) => string): string {
  const parts = rows.map(r => keyOf(table, r) + '=' + JSON.stringify(r)).sort()
  let h = 5381
  for (const p of parts.join('|')) {
    h = ((h << 5) + h + p.charCodeAt(0)) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export function applySheetImport(
  state: PersistedState,
  table: TableName,
  rows: SheetRow[],
  fileName: string,
  keyOf: (table: TableName, row: SheetRow) => string,
  now: string,
): { state: PersistedState; entry: ImportLogEntry } {
  const existing = state.sheets[table]
  const byKey = new Map(existing.map(r => [keyOf(table, r), r]))
  let added = 0
  let updated = 0
  let unchanged = 0
  for (const row of rows) {
    const key = keyOf(table, row)
    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, row)
      added += 1
    } else if (JSON.stringify(prev) === JSON.stringify(row)) {
      unchanged += 1
    } else {
      byKey.set(key, row)
      updated += 1
    }
  }
  const merged = Array.from(byKey.values())
  const entry: ImportLogEntry = {
    at: now,
    table,
    fileName,
    rows: rows.length,
    added,
    updated,
    unchanged,
    fingerprint: fingerprint(table, rows, keyOf),
    note:
      added === 0 && updated === 0
        ? `Identical re-import — ${unchanged} row${unchanged === 1 ? '' : 's'} already present, nothing duplicated.`
        : `${added} added, ${updated} updated, ${unchanged} unchanged.`,
  }
  return {
    state: {
      ...state,
      sheets: { ...state.sheets, [table]: merged },
      files: { ...state.files, [table]: true },
      fileNames: { ...state.fileNames, [table]: fileName },
      log: [entry, ...state.log].slice(0, 30),
    },
    entry,
  }
}

// ---------------------------------------------------------------------------
// Issue workflow state
// ---------------------------------------------------------------------------

export function issueStateOf(states: Record<string, IssueState>, id: string): IssueState {
  return states[id] ?? { status: 'review', history: [], settlements: [] }
}

export function settledPence(st: IssueState): number {
  return st.settlements.reduce((a, s) => a + s.amountPence, 0)
}

export function withStatus(
  states: Record<string, IssueState>,
  id: string,
  status: IssueStatus,
  note: string,
  actor: string,
  now: string,
  label: string,
): Record<string, IssueState> {
  const cur = issueStateOf(states, id)
  return {
    ...states,
    [id]: {
      ...cur,
      status,
      history: [...cur.history, { at: now, actor, action: `Status set to ${label}${note ? ` — ${note}` : ''}` }],
    },
  }
}

export interface SettlementInput {
  amountPence: number
  receivedDate: string
  evidenceRef: string
  evidenceNote: string
}

/** Classify a settlement for an issue. New cash against underbilling is recovery; cash dated within the period is not. */
export function classifySettlement(issue: Issue, receivedDate: string): Settlement['kind'] | null {
  if (issue.direction === 'underbilling') {
    return receivedDate <= monthEnd(issue.periodId) ? 'cash_received_earlier' : 'recovered_underbilling'
  }
  if (issue.direction === 'outstanding') return 'other_resolution'
  return null
}

export function addSettlement(
  states: Record<string, IssueState>,
  issue: Issue,
  input: SettlementInput,
  actor: string,
  now: string,
): { states: Record<string, IssueState>; error: string | null } {
  const cur = issueStateOf(states, issue.id)
  if (issue.amountPence === null || issue.direction === 'unknown') {
    return { states, error: 'This issue has no confirmed value yet, so cash cannot be recognised against it. Resolve the value first.' }
  }
  if (!Number.isSafeInteger(input.amountPence) || input.amountPence <= 0) {
    return { states, error: 'Enter a settlement amount greater than zero.' }
  }
  if (!isValidISODate(input.receivedDate)) {
    return { states, error: 'Enter a real date (YYYY-MM-DD).' }
  }
  if (input.receivedDate > now.slice(0, 10)) {
    return { states, error: 'Cash cannot be recorded with a future receipt date.' }
  }
  if (!input.evidenceRef.trim()) {
    return { states, error: 'Payment evidence is required before cash can be recognised. Add a remittance or bank reference.' }
  }
  const kind = classifySettlement(issue, input.receivedDate)
  if (!kind) return { states, error: 'This issue cannot be settled.' }
  const remaining = issue.amountPence - settledPence(cur)
  if (input.amountPence > remaining) {
    return { states, error: `That is more than the ${(remaining / 100).toFixed(2)} still open on this issue. Record only the amount actually received against it.` }
  }
  const settlement: Settlement = {
    id: `S-${issue.id}-${cur.settlements.length + 1}`,
    issueId: issue.id,
    amountPence: input.amountPence,
    receivedDate: input.receivedDate,
    evidenceRef: input.evidenceRef.trim(),
    evidenceNote: input.evidenceNote.trim(),
    recordedAt: now,
    actor,
    kind,
    periodId: issue.periodId,
  }
  const settlements = [...cur.settlements, settlement]
  const total = settledPence({ ...cur, settlements })
  const status: IssueStatus = total >= issue.amountPence ? 'recovered' : 'partially_recovered'
  const kindLabel =
    kind === 'recovered_underbilling'
      ? 'Recovered underbilling (cash received after the period)'
      : kind === 'cash_received_earlier'
        ? 'Cash received earlier (dated within the period — not new recovery)'
        : 'Payment against an overdue invoice'
  return {
    states: {
      ...states,
      [issue.id]: {
        ...cur,
        status,
        settlements,
        history: [
          ...cur.history,
          {
            at: now,
            actor,
            action: `Recorded ${(input.amountPence / 100).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })} on ${input.receivedDate} · ${kindLabel} · evidence ${settlement.evidenceRef}${input.evidenceNote ? ` (${input.evidenceNote})` : ''}`,
          },
        ],
      },
    },
    error: null,
  }
}

export function saveEvidenceText(
  states: Record<string, IssueState>,
  issue: Issue,
  text: string,
  actor: string,
  now: string,
): Record<string, IssueState> {
  const cur = issueStateOf(states, issue.id)
  const generated = cur.evidence?.generatedAt
  return {
    ...states,
    [issue.id]: {
      ...cur,
      evidence: { generatedAt: generated ?? now, requestText: text, requestEdited: text !== defaultRequestText(issue) },
      history: [...cur.history, { at: now, actor, action: 'Saved edited clarification request' }],
    },
  }
}

export function recordRenewal(
  states: Record<string, IssueState>,
  id: string,
  followUpDate: string,
  note: string,
  actor: string,
  now: string,
): Record<string, IssueState> {
  const cur = issueStateOf(states, id)
  return {
    ...states,
    [id]: {
      ...cur,
      renewal: { requestedAt: now, followUpDate, note, actor },
      history: [...cur.history, { at: now, actor, action: `Renewal request recorded — follow up on ${followUpDate}${note ? ` (${note})` : ''}` }],
    },
  }
}

// ---------------------------------------------------------------------------
// Recovery summary
// ---------------------------------------------------------------------------

export function recoverySummary(issues: Issue[], states: Record<string, IssueState>): RecoverySummary {
  let underbillingRecoveredPence = 0
  let cashReceivedEarlierPence = 0
  let otherResolvedPence = 0
  let recoverableOutstandingPence = 0
  for (const issue of issues) {
    const st = states[issue.id]
    if (st) {
      for (const s of st.settlements) {
        if (s.kind === 'recovered_underbilling') underbillingRecoveredPence += s.amountPence
        else if (s.kind === 'cash_received_earlier') cashReceivedEarlierPence += s.amountPence
        else otherResolvedPence += s.amountPence
      }
    }
    // Open balances count for every underbilling / overdue issue, whether or not a decision has been
    // recorded yet; settlements simply reduce what is still open.
    if ((issue.direction === 'underbilling' || issue.direction === 'outstanding') && issue.amountPence !== null) {
      recoverableOutstandingPence += Math.max(0, issue.amountPence - (st ? settledPence(st) : 0))
    }
  }
  return {
    underbillingRecoveredPence,
    cashReceivedEarlierPence,
    otherResolvedPence,
    recoverableOutstandingPence,
    confirmedRecoveriesPence: underbillingRecoveredPence + otherResolvedPence,
  }
}

// ---------------------------------------------------------------------------
// Report text + downloads
// ---------------------------------------------------------------------------

/**
 * Draft, editable factual request for clarification. It states only what the records show.
 * Tallyward never sends correspondence and never asserts a legal obligation.
 */
export function defaultRequestText(issue: Issue): string {
  const org = 'Willowbridge Homecare'
  const body: Record<string, string> = {
    unbilled: `Our review of care delivered in the period found that visit ${issue.visitId} (${issue.personRef}, ${issue.eventDate}) was delivered and does not appear on any invoice line in our records. Based on the agreed rate, the supported charge for this visit is ${issue.amountLabel === 'Potential underbilling' ? gbp(issue.amountPence) : 'shown in the calculation'}. We would be grateful if you could confirm whether this visit is due to be invoiced, and if so, on which invoice it will appear.`,
    rate_variance: `Invoice line ${issue.invoiceId} for visit ${issue.visitId} (${issue.personRef}) was billed below the hourly rate recorded on the funding order covering the visit date. We would be grateful if you could confirm the rate applied to this visit and let us know whether an adjustment is needed.`,
    overbilling: `Our review found that visit ${issue.visitId} (${issue.personRef}) was billed above the amount supported by the agreed rate and delivered minutes. We would be grateful if you could confirm the amount you expect to be invoiced for this visit before we finalise the figures.`,
    duplicate: `Visit ${issue.visitId} (${issue.personRef}) appears on more than one invoice line. We would be grateful if you could confirm whether both lines are intended, or whether one should be credited.`,
    duplicate_visit: `Visit ${issue.visitId} appears more than once in our visits export. We are checking the rota record and will confirm the delivered minutes once the duplicate is resolved.`,
    unpaid: `Invoice ${issue.invoiceId} fell due on ${formatUKDate(issue.eventDate)}. Payments recorded against the invoice do not yet cover the full invoice total. We would be grateful if you could confirm the payment position and quote the remittance reference for any payment already made.`,
    order_missing: `Care was delivered to ${issue.personRef} on ${issue.eventDate}, but we hold no funding order covering that date. We would be grateful if you could confirm whether an order is in place and, if so, provide the order reference.`,
    order_expired: `Care was delivered to ${issue.personRef} on ${issue.eventDate}, after the end date of the last funding order we hold. We would be grateful if you could confirm whether a replacement order is in place.`,
    order_conflict: `Our records show more than one funding order covering ${issue.personRef} on ${issue.eventDate}. We would be grateful if you could confirm which order applies so that we can review the visit against the correct rate and weekly limit.`,
    weekly_limit: `Our records show that care delivered to ${issue.personRef} in the week beginning ${issue.eventDate} exceeded the weekly minutes recorded on the funding order. We would be grateful if you could confirm whether additional hours were authorised for that week.`,
    unsupported: `Visit ${issue.visitId} (${issue.personRef}, ${issue.eventDate}) is recorded with more than one carer. We would be grateful if you could confirm whether this visit was authorised as a double-up call.`,
    expiry: `Funding order ${issue.reference} for ${issue.personRef} ends on ${issue.eventDate}. We would be grateful if you could confirm whether a renewal is in progress and, if so, the new end date.`,
  }
  const opener = 'Dear Commissioner team,'
  const closer = `Kind regards,\nFinance team\n${org} (fictional demo agency — synthetic data)`
  return `${opener}\n\n${body[issue.category] ?? issue.summary}\n\nReference: ${issue.reference}\nCommissioner: ${issue.commissionerId}\nPeriod: ${issue.periodId}\n\nWe are not asserting that any particular payment is due; we are seeking to reconcile our records with yours.\n\n${closer}`
}

function gbp(pence: number | null): string {
  if (pence === null) return 'not yet valued'
  return (pence / 100).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
