export type VisitStatus = 'completed' | 'cancelled' | 'missed' | 'scheduled'

export interface Order {
  order_id: string
  person_ref: string
  commissioner_id: string
  start_date: string
  end_date: string
  weekly_minutes: number
  rate_pence_per_hour: number
  rule_id: string
}

export interface Visit {
  visit_id: string
  person_ref: string
  commissioner_id: string
  scheduled_start: string
  scheduled_minutes: number
  actual_start: string
  actual_minutes: number | null
  status: VisitStatus | string
  carer_count: number
}

export interface InvoiceLine {
  invoice_id: string
  line_id: string
  person_ref: string
  commissioner_id: string
  visit_id: string
  period_start: string
  period_end: string
  billed_pence: number
  due_date: string
}

export interface Payment {
  payment_id: string
  invoice_id: string
  paid_date: string
  amount_pence: number
}

export type TableName = 'orders' | 'visits' | 'invoices' | 'payments'
export type SheetRow = { [key: string]: string }

/** Imported files staged per table. Rows keep their original string values. */
export interface Sheets {
  orders: SheetRow[]
  visits: SheetRow[]
  invoices: SheetRow[]
  payments: SheetRow[]
}

export interface FilePresence {
  orders: boolean
  visits: boolean
  invoices: boolean
  payments: boolean
}

export type DatasetOrigin = 'demo' | 'acceptance' | 'imported'

export interface Dataset {
  orders: Order[]
  visits: Visit[]
  invoices: InvoiceLine[]
  payments: Payment[]
  meta: {
    name: string
    origin: DatasetOrigin
    files: FilePresence
    note: string
  }
}

export interface CommissionerConfig {
  id: string
  name: string
  shortName: string
  /** Fictional demo configuration — never a real contract term. */
  ratePencePerHour: number
  defaultWeeklyMinutes: number
  paymentTermsDays: number
  /** Days after period end by which the invoice export is complete. */
  billingCutoffDays: number
}

export interface PeriodOption {
  id: string
  label: string
  start: string
  end: string
}

export interface RuleVersion {
  id: string
  version: string
  title: string
  source: string
  effectiveFrom: string
  effectiveTo: string | null
  approval: string
  statement: string
}

export type IssueTone = 'amber' | 'coral' | 'neutral'

export type IssueCategory =
  | 'unbilled'
  | 'rate_variance'
  | 'overbilling'
  | 'duplicate'
  | 'unpaid'
  | 'order_missing'
  | 'order_expired'
  | 'order_conflict'
  | 'weekly_limit'
  | 'expiry'
  | 'unsupported'

export type IssueDirection = 'underbilling' | 'overbilling' | 'outstanding' | 'unknown'

export interface CalcLine {
  label: string
  expression: string
  result: string
}

export interface SourceRow {
  label: string
  fields: [string, string][]
}

export interface Issue {
  id: string
  category: IssueCategory
  categoryLabel: string
  tone: IssueTone
  reference: string
  personRef: string
  commissionerId: string
  visitId?: string
  invoiceId?: string
  orderId?: string
  /** Monetary value in pence, or null when the value is unknown (never guessed). */
  amountPence: number | null
  amountLabel: string
  direction: IssueDirection
  ageDays: number
  owner: string
  title: string
  summary: string
  calculation: CalcLine[]
  sourceRows: SourceRow[]
  rule: RuleVersion
  uncertainty: string
  recommendedAction: string
  periodId: string
  eventDate: string
  meta: {
    billedPence?: number
    supportedPence?: number
    receivedPence?: number
    lines?: number
    weekStart?: string
    excessMinutes?: number
    weeklyLimitMinutes?: number
    bucketDays?: number | null
    visitIds?: string[]
    invoiceIds?: string[]
    orderIds?: string[]
  }
}

export type IssueStatus =
  | 'review'
  | 'confirmed'
  | 'evidence_prepared'
  | 'submitted'
  | 'awaiting_response'
  | 'disputed'
  | 'partially_recovered'
  | 'recovered'
  | 'closed_no_recovery'
  | 'dismissed'

export interface HistoryEvent {
  at: string
  actor: string
  action: string
  note?: string
}

export interface Settlement {
  id: string
  issueId: string
  amountPence: number
  receivedDate: string
  evidenceRef: string
  evidenceNote: string
  recordedAt: string
  actor: string
  /** 'recovered_underbilling' = new cash against an underbilling issue; 'cash_received_earlier' = cash dated before the issue period closed. */
  kind: 'recovered_underbilling' | 'cash_received_earlier' | 'other_resolution'
  periodId: string
}

export interface EvidenceState {
  generatedAt: string
  requestText: string
  requestEdited: boolean
  csv?: string
}

export interface RenewalNote {
  requestedAt: string
  followUpDate: string
  note: string
  actor: string
}

export interface IssueState {
  status: IssueStatus
  history: HistoryEvent[]
  settlements: Settlement[]
  evidence?: EvidenceState
  renewal?: RenewalNote
}

export interface RecoverySummary {
  underbillingRecoveredPence: number
  cashReceivedEarlierPence: number
  otherResolvedPence: number
  recoverableOutstandingPence: number
  confirmedRecoveriesPence: number
}

export interface Totals {
  /** Authorised weekly capacity for the weeks in scope, valued at the agreed rate. Capacity, not cash. */
  commissionedPence: number
  commissionedMinutes: number
  deliveredMinutes: number
  supportedMinutes: number
  scheduledMinutes: number
  supportedPence: number
  billedPence: number
  receivedPence: number
  excludedReceiptsPence: number
  pendingAllocation: string[]
  underbillingPence: number
  overbillingPence: number
  outstandingPence: number
  outstandingCount: number
  reviewTotalPence: number
  unknownValueCount: number
}

export interface FlowBranch {
  id: string
  label: string
  amountPence: number
  tone: 'amber' | 'coral'
  issueIds: string[]
  note: string
}

export interface CheckRun {
  id: string
  label: string
  status: 'ran' | 'needs_file' | 'not_applicable'
  note: string
}

export interface Reconciliation {
  supportedPence: number
  underbillingPence: number
  overbillingPence: number
  billedPence: number
  balanced: boolean
}

export interface Scope {
  periodId: string
  periodLabel: string
  periodStart: string
  periodEnd: string
  commissionerId: string | 'all'
  /** True when the complete invoice export has been supplied. */
  invoicesComplete?: boolean
}

export type VisitOutcome =
  | 'matched'
  | 'unbilled'
  | 'rate_variance'
  | 'overbilling'
  | 'duplicate'
  | 'awaiting_cutoff'
  | 'order_missing'
  | 'order_expired'
  | 'order_conflict'
  | 'unsupported'
  | 'not_checked'

export interface VisitRow {
  visit: Visit
  visitDate: string
  weekStart: string
  order: Order | null
  orderStatus: 'ok' | 'missing' | 'expired' | 'conflict' | 'not_checked'
  authorised: boolean
  supportedPence: number | null
  billedPence: number | null
  hasInvoice: boolean | null
  outcome: VisitOutcome
  issueId: string | null
}

export interface EngineResult {
  scope: Scope
  visitRows: VisitRow[]
  issues: Issue[]
  expiryIssues: Issue[]
  totals: Totals
  branches: FlowBranch[]
  reconciliation: Reconciliation
  checks: CheckRun[]
  asOf: string
}
