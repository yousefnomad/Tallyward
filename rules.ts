import type { CommissionerConfig, RuleVersion } from './types'

export const RULE_APPROVAL = 'Demo only — synthetic rule, not approved for live use'
export const RULE_SOURCE = 'Tallyward demo contract (fictional, synthetic data)'

/** Versioned demo rules. Each carries its source, effective window and approval state. */
export const RULES: Record<string, RuleVersion> = {
  'DEMO-RATE-2026': {
    id: 'DEMO-RATE-2026',
    version: 'v1.0 (demo)',
    title: 'Agreed rate schedule',
    source: RULE_SOURCE,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    approval: RULE_APPROVAL,
    statement:
      'The agreed rate is the hourly rate on the funding order that covers the visit date. Supported charge = rate × delivered minutes ÷ 60, rounded to the nearest penny, half up, per visit. Final billed amounts are compared with this supported charge.',
  },
  'DEMO-WEEK-2026': {
    id: 'DEMO-WEEK-2026',
    version: 'v1.0 (demo)',
    title: 'Delivered-minutes model and weekly limit',
    source: RULE_SOURCE,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    approval: RULE_APPROVAL,
    statement:
      'Only actual delivered minutes count. One carer per visit; no rounding of duration. The authorised week runs Monday to Sunday. Delivered minutes in a week are compared with the weekly limit on the covering order. Where the limit is exceeded, the excess is flagged for review and is not valued automatically; supported totals continue to show the visits at the agreed rate until the excess is resolved.',
  },
  'DEMO-CUTOFF-2026': {
    id: 'DEMO-CUTOFF-2026',
    version: 'v1.0 (demo)',
    title: 'Billing cutoff and complete invoice export',
    source: RULE_SOURCE,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    approval: RULE_APPROVAL,
    statement:
      'A completed, authorised visit with no invoice line is treated as potentially unbilled only when the invoice export is marked complete and the billing cutoff has passed. The cutoff is the period end plus the commissioner billing offset in days. Missing invoice lines before the cutoff are not reported.',
  },
  'DEMO-DUE-2026': {
    id: 'DEMO-DUE-2026',
    version: 'v1.0 (demo)',
    title: 'Payment terms and overdue balances',
    source: RULE_SOURCE,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    approval: RULE_APPROVAL,
    statement:
      'Payments are held against whole invoices and may be recorded many times per invoice. A payment is never allocated to an individual visit without a documented allocation rule, so unpaid balances are reported at invoice level only. An invoice balance is overdue when the due date has passed. A missing payments file is not evidence of non-payment.',
  },
  'DEMO-EXPIRY-2026': {
    id: 'DEMO-EXPIRY-2026',
    version: 'v1.0 (demo)',
    title: 'Funding expiry review windows',
    source: RULE_SOURCE,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    approval: RULE_APPROVAL,
    statement:
      'Orders ending within 60, 30, 14 or 7 days of the review date are flagged for renewal. One issue is kept per order; recording a renewal request does not create duplicate reminders. An order that ends without a later order in place is shown as a funding gap.',
  },
}

/** Fictional commissioner configurations for demonstration only. Not real contract terms. */
export const COMMISSIONERS: CommissionerConfig[] = [
  {
    id: 'CRY',
    name: 'Croyford Borough Council (demo)',
    shortName: 'Croyford',
    ratePencePerHour: 2480,
    defaultWeeklyMinutes: 900,
    paymentTermsDays: 14,
    billingCutoffDays: 5,
  },
  {
    id: 'SUT',
    name: 'Suthend Borough Council (demo)',
    shortName: 'Suthend',
    ratePencePerHour: 2360,
    defaultWeeklyMinutes: 720,
    paymentTermsDays: 14,
    billingCutoffDays: 7,
  },
  {
    id: 'MER',
    name: 'Mersham Borough Council (demo)',
    shortName: 'Mersham',
    ratePencePerHour: 2520,
    defaultWeeklyMinutes: 600,
    paymentTermsDays: 21,
    billingCutoffDays: 5,
  },
]

export const DEMO_ORG = {
  name: 'Willowbridge Homecare',
  tagline: 'Independent homecare agency · South London (fictional)',
  currencyNote: 'All amounts in GBP, held as integer pence.',
}

export const DEMO_ACTOR = 'Demo reviewer (local)'

export const ISSUE_STATUS_LABELS: Record<string, string> = {
  review: 'In review',
  confirmed: 'Confirmed',
  evidence_prepared: 'Evidence prepared',
  submitted: 'Submitted',
  awaiting_response: 'Awaiting response',
  disputed: 'Disputed',
  partially_recovered: 'Partially recovered',
  recovered: 'Recovered',
  closed_no_recovery: 'Closed without recovery',
  dismissed: 'Dismissed',
}

export const ISSUE_STATUS_ORDER = [
  'review',
  'confirmed',
  'evidence_prepared',
  'submitted',
  'awaiting_response',
  'disputed',
  'partially_recovered',
  'recovered',
  'closed_no_recovery',
  'dismissed',
]
