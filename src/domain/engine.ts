import type {
  CheckRun,
  Dataset,
  EngineResult,
  FlowBranch,
  InvoiceLine,
  Issue,
  IssueCategory,
  Order,
  Payment,
  PeriodOption,
  Reconciliation,
  Scope,
  Totals,
  Visit,
  VisitRow,
} from './types'
import { COMMISSIONERS, RULES, ISSUE_STATUS_LABELS } from './rules'
import {
  addDays,
  daysBetween,
  formatUKDate,
  londonParts,
  monthEnd,
  monthOf,
  weekStart,
  weekEnd,
} from './dates'
import { formatGBP, formatHours, formatMinutes, visitChargePence } from './money'

export interface EngineInput {
  dataset: Dataset
  period: PeriodOption
  commissionerId: string | 'all'
  /** Review date in Europe/London (ISO date). */
  asOf: string
}

const OWNER = 'Finance manager (demo)'

// Re-export names used by UI modules
export type { EngineResult, PeriodOption, Scope } from './types'
export { ISSUE_STATUS_LABELS }

function rule(ruleId: string) {
  return RULES[ruleId] || RULES['DEMO-RATE-2026']
}

function money(pence: number) {
  return formatGBP(pence)
}

export function periodOptionsFor(dataset: Dataset): PeriodOption[] {
  const months = new Set<string>()
  for (const v of dataset.visits) {
    const p = londonParts(v.scheduled_start)
    if (p) months.add(monthOf(p.date))
  }
  for (const o of dataset.orders) {
    if (months.size === 0) months.add(monthOf(o.start_date))
  }
  const sorted = Array.from(months).sort().reverse()
  const formatLabel = (m: string) => {
    const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1))
    return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
  }
  const opts: PeriodOption[] = sorted.map(m => ({
    id: m,
    label: formatLabel(m),
    start: m + '-01',
    end: monthEnd(m),
  }))
  if (opts.length > 1) {
    const start = opts[opts.length - 1].start
    const end = opts[0].end
    opts.unshift({ id: 'all', label: `All ${opts.length} months`, start, end })
  }
  if (opts.length === 0) {
    const today = new Date()
    const m = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}`
    opts.push({ id: m, label: formatLabel(m), start: m + '-01', end: monthEnd(m) })
  }
  return opts
}

function visitDateOf(v: Visit): string | null {
  const p = londonParts(v.scheduled_start)
  return p ? p.date : null
}

function expiryBucket(days: number): number {
  if (days < 0) return 0
  if (days <= 7) return 7
  if (days <= 14) return 14
  if (days <= 30) return 30
  return 60
}

/** Funding expiry review (check 8) — commissioner-scoped, not period-scoped. */
export function buildExpiryIssues(dataset: Dataset, commissionerId: string | 'all', asOf: string): Issue[] {
  const issues: Issue[] = []
  const orders = dataset.orders.filter(o => commissionerId === 'all' || o.commissioner_id === commissionerId)
  for (const o of orders) {
    const daysLeft = daysBetween(o.end_date, asOf)
    if (daysLeft > 60) continue
    // Another order for the same person and commissioner supersedes this expiry when it
    // covers this order's whole window, or starts soon after it ends (a renewal is in place).
    const superseded = dataset.orders.some(
      other => other.order_id !== o.order_id &&
        other.person_ref === o.person_ref &&
        other.commissioner_id === o.commissioner_id &&
        ((other.start_date <= o.start_date && other.end_date >= o.end_date) ||
          (other.start_date > o.end_date && other.start_date <= addDays(asOf, 60))),
    )
    if (superseded) continue
    const bucket = expiryBucket(daysLeft)
    const expired = daysLeft < 0
    const r = rule('DEMO-EXPIRY-2026')
    issues.push({
      id: `expiry:${o.order_id}`,
      category: 'expiry',
      categoryLabel: expired ? 'Funding ended — renewal not confirmed' : 'Funding expiring soon',
      tone: 'amber',
      reference: o.order_id,
      personRef: o.person_ref,
      commissionerId: o.commissioner_id,
      orderId: o.order_id,
      amountPence: null,
      amountLabel: 'Unknown value',
      direction: 'unknown',
      ageDays: expired ? Math.abs(daysLeft) : 0,
      owner: OWNER,
      title: expired
        ? `Order ${o.order_id} ended on ${formatUKDate(o.end_date)} with no replacement in place`
        : `Order ${o.order_id} ends on ${formatUKDate(o.end_date)} (${daysLeft} day${daysLeft === 1 ? '' : 's'} away)`,
      summary: expired
        ? `This order ended ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago. Any visit delivered after ${formatUKDate(o.end_date)} has no funding cover from this order. Confirm whether a renewal is in progress before care continues.`
        : `Funding for ${o.person_ref} ends on ${formatUKDate(o.end_date)}. Reviewing now leaves ${daysLeft} day${daysLeft === 1 ? '' : 's'} to confirm renewal with the commissioner.`,
      calculation: [
        { label: 'Review date', expression: 'as of', result: formatUKDate(asOf) },
        { label: 'Order end date', expression: o.end_date, result: formatUKDate(o.end_date) },
        {
          label: 'Days remaining',
          expression: `${o.end_date} − ${asOf}`,
          result: expired ? `${Math.abs(daysLeft)} days ago` : `${daysLeft} days`,
        },
      ],
      sourceRows: [
        {
          label: 'Order record',
          fields: [
            ['order_id', o.order_id],
            ['person_ref', o.person_ref],
            ['commissioner_id', o.commissioner_id],
            ['start_date', o.start_date],
            ['end_date', o.end_date],
            ['weekly_minutes', String(o.weekly_minutes)],
            ['rate_pence_per_hour', String(o.rate_pence_per_hour)],
            ['rule_id', o.rule_id],
          ],
        },
      ],
      rule: r,
      uncertainty: expired
        ? 'A renewal may exist outside these records. This issue reports the gap in the records provided; it does not prove funding has stopped.'
        : 'Renewal timing is not visible in these records. The order may already be in renewal with the commissioner.',
      recommendedAction: expired
        ? 'Confirm with the commissioner whether a replacement order is in progress and record its start date. Do not change care based on a missing order.'
        : 'Send a renewal request to the commissioner and set a follow-up date. Keep the order reference on file.',
      periodId: 'current',
      eventDate: o.end_date,
      meta: { bucketDays: expired ? null : bucket, orderIds: [o.order_id] },
    })
  }
  return issues
}

export function runEngine(input: EngineInput): EngineResult {
  const { dataset, period, commissionerId, asOf } = input
  const files = dataset.meta.files
  const issues: Issue[] = []
  const visitRows: VisitRow[] = []

  const scope: Scope = {
    periodId: period.id,
    periodLabel: period.label,
    periodStart: period.start,
    periodEnd: period.end,
    commissionerId,
  }

  const inScope = (commissioner: string) => commissionerId === 'all' || commissioner === commissionerId

  // ---------- index source records ----------
  const linesByVisit = new Map<string, InvoiceLine[]>()
  const linesByInvoice = new Map<string, InvoiceLine[]>()
  for (const line of dataset.invoices) {
    if (!linesByVisit.has(line.visit_id)) linesByVisit.set(line.visit_id, [])
    linesByVisit.get(line.visit_id)!.push(line)
    if (!linesByInvoice.has(line.invoice_id)) linesByInvoice.set(line.invoice_id, [])
    linesByInvoice.get(line.invoice_id)!.push(line)
  }
  const paymentsByInvoice = new Map<string, Payment[]>()
  for (const pay of dataset.payments) {
    if (pay.paid_date > asOf) continue
    if (!paymentsByInvoice.has(pay.invoice_id)) paymentsByInvoice.set(pay.invoice_id, [])
    paymentsByInvoice.get(pay.invoice_id)!.push(pay)
  }
  const ordersByPerson = new Map<string, Order[]>()
  for (const o of dataset.orders) {
    const key = `${o.person_ref}::${o.commissioner_id}`
    if (!ordersByPerson.has(key)) ordersByPerson.set(key, [])
    ordersByPerson.get(key)!.push(o)
  }

  // ---------- in-scope completed visits ----------
  const dated = dataset.visits
    .map(v => ({ v, date: visitDateOf(v) }))
    .filter((x): x is { v: Visit; date: string } => x.date !== null && x.v.status === 'completed' && inScope(x.v.commissioner_id) && x.date >= period.start && x.date <= period.end)

  // duplicate visit_id rows are ambiguous: flag and exclude from monetary totals
  const byVisitId = new Map<string, { v: Visit; date: string }[]>()
  for (const item of dated) {
    if (!byVisitId.has(item.v.visit_id)) byVisitId.set(item.v.visit_id, [])
    byVisitId.get(item.v.visit_id)!.push(item)
  }
  const uniqueVisits: { v: Visit; date: string }[] = []
  for (const [visitId, group] of byVisitId) {
    if (group.length > 1) {
      const sample = group[0]
      issues.push({
        id: `duplicate_visit:${visitId}`,
        category: 'duplicate',
        categoryLabel: 'Duplicate visit record',
        tone: 'amber',
        reference: visitId,
        personRef: sample.v.person_ref,
        commissionerId: sample.v.commissioner_id,
        visitId,
        amountPence: null,
        amountLabel: 'Unknown value',
        direction: 'unknown',
        ageDays: Math.max(0, daysBetween(asOf, sample.date)),
        owner: OWNER,
        title: `Visit ${visitId} appears ${group.length} times in the visits export`,
        summary: `The visits export contains ${group.length} completed rows with visit_id ${visitId}. Which row is the delivered visit cannot be established from the export, so this visit is left out of authorised totals until the duplicate is resolved.`,
        calculation: [
          { label: 'Matching rows', expression: `count(visit_id = ${visitId})`, result: String(group.length) },
          { label: 'Rows included in totals', expression: 'ambiguous — excluded', result: '0' },
        ],
        sourceRows: group.map((g, i) => ({
          label: `Visit row ${i + 1}`,
          fields: [
            ['visit_id', g.v.visit_id],
            ['person_ref', g.v.person_ref],
            ['commissioner_id', g.v.commissioner_id],
            ['scheduled_start', g.v.scheduled_start],
            ['actual_minutes', g.v.actual_minutes === null ? '' : String(g.v.actual_minutes)],
            ['status', g.v.status],
            ['carer_count', String(g.v.carer_count)],
          ],
        })),
        rule: rule('DEMO-WEEK-2026'),
        uncertainty: 'One of the rows may be a corrected duplicate. The engine cannot choose which one is genuine.',
        recommendedAction: 'Check the source rota system and re-export the visits file with one row per visit.',
        periodId: monthOf(sample.date),
        eventDate: sample.date,
        meta: { visitIds: [visitId] },
      })
    } else {
      uniqueVisits.push(group[0])
    }
  }

  // ---------- per-visit analysis ----------
  const weeklyMinutes = new Map<string, { minutes: number; limit: number; visits: string[]; order: Order }>()
  let supportedPence = 0
  let billedPence = 0
  let underbillingPence = 0
  let overbillingPence = 0
  let supportedMinutesTotal = 0
  let scheduledMinutesTotal = 0
  let deliveredMinutesTotal = 0
  const underbillingIssues: string[] = []
  const overbillingIssues: string[] = []
  const unpaidIssues: string[] = []
  let unknownValueCount = 0

  for (const { v, date } of uniqueVisits) {
    const inPeriodMonth = monthOf(date)
    scheduledMinutesTotal += v.scheduled_minutes

    // ----- order coverage -----
    let orderStatus: VisitRow['orderStatus'] = 'not_checked'
    let order: Order | null = null
    const expiryRule = rule('DEMO-EXPIRY-2026')
    if (files.orders) {
      const candidates = (ordersByPerson.get(`${v.person_ref}::${v.commissioner_id}`) || [])
        .filter(o => o.start_date <= date && date <= o.end_date)
      if (candidates.length > 1) {
        orderStatus = 'conflict'
        issues.push({
          id: `order_conflict:${v.visit_id}`,
          category: 'order_conflict',
          categoryLabel: 'Conflicting funding orders',
          tone: 'amber',
          reference: v.visit_id,
          personRef: v.person_ref,
          commissionerId: v.commissioner_id,
          visitId: v.visit_id,
          amountPence: null,
          amountLabel: 'Unknown value',
          direction: 'unknown',
          ageDays: Math.max(0, daysBetween(asOf, date)),
          owner: OWNER,
          title: `${candidates.length} orders cover visit ${v.visit_id} on ${formatUKDate(date)}`,
          summary: `More than one funding order covers ${v.person_ref} on the visit date. The agreed rate and weekly limit are ambiguous, so the visit is excluded from authorised monetary totals until one order is confirmed.`,
          calculation: [
            { label: 'Visit date', expression: v.scheduled_start, result: formatUKDate(date) },
            { label: 'Orders covering the date', expression: candidates.map(c => c.order_id).join(' and '), result: String(candidates.length) },
            { label: 'Amount included', expression: 'ambiguous — excluded', result: '£0.00' },
          ],
          sourceRows: [
            {
              label: 'Visit record',
              fields: [
                ['visit_id', v.visit_id],
                ['person_ref', v.person_ref],
                ['commissioner_id', v.commissioner_id],
                ['scheduled_start', v.scheduled_start],
                ['actual_minutes', v.actual_minutes === null ? '' : String(v.actual_minutes)],
                ['status', v.status],
              ],
            },
            ...candidates.map(c => ({
              label: `Order ${c.order_id}`,
              fields: [
                ['order_id', c.order_id],
                ['start_date', c.start_date],
                ['end_date', c.end_date],
                ['weekly_minutes', String(c.weekly_minutes)],
                ['rate_pence_per_hour', String(c.rate_pence_per_hour)],
                ['rule_id', c.rule_id],
              ] as [string, string][],
            })),
          ],
          rule: expiryRule,
          uncertainty: 'Only one order can authorise this care. The records do not show which order is current.',
          recommendedAction: 'Ask the commissioner to confirm which order applies and end-date or correct the overlapping order.',
          periodId: inPeriodMonth,
          eventDate: date,
          meta: { visitIds: [v.visit_id], orderIds: candidates.map(c => c.order_id) },
        })
      } else if (candidates.length === 1) {
        orderStatus = 'ok'
        order = candidates[0]
      } else {
        const prior = (ordersByPerson.get(`${v.person_ref}::${v.commissioner_id}`) || [])
          .filter(o => o.end_date < date)
          .sort((a, b) => (a.end_date < b.end_date ? 1 : -1))
        if (prior.length > 0) {
          orderStatus = 'expired'
          const last = prior[0]
          issues.push({
            id: `order_expired:${v.visit_id}`,
            category: 'order_expired',
            categoryLabel: 'Funding order expired before visit',
            tone: 'amber',
            reference: v.visit_id,
            personRef: v.person_ref,
            commissionerId: v.commissioner_id,
            visitId: v.visit_id,
            orderId: last.order_id,
            amountPence: null,
            amountLabel: 'Unknown value',
            direction: 'unknown',
            ageDays: Math.max(0, daysBetween(asOf, date)),
            owner: OWNER,
            title: `Visit ${v.visit_id} was delivered after order ${last.order_id} ended`,
            summary: `Care was delivered on ${formatUKDate(date)}, but the last order for ${v.person_ref} ended on ${formatUKDate(last.end_date)}. There is no order covering the visit, so the visit is excluded from authorised totals. A missing order needs clarification; it does not prove funding has stopped.`,
            calculation: [
              { label: 'Visit date', expression: v.scheduled_start, result: formatUKDate(date) },
              { label: 'Last order end date', expression: last.end_date, result: formatUKDate(last.end_date) },
              { label: 'Days after order ended', expression: `${date} − ${last.end_date}`, result: String(daysBetween(date, last.end_date)) },
              { label: 'Amount included', expression: 'no covering order — excluded', result: '£0.00' },
            ],
            sourceRows: [
              {
                label: 'Visit record',
                fields: [
                  ['visit_id', v.visit_id],
                  ['person_ref', v.person_ref],
                  ['commissioner_id', v.commissioner_id],
                  ['scheduled_start', v.scheduled_start],
                  ['actual_minutes', v.actual_minutes === null ? '' : String(v.actual_minutes)],
                  ['status', v.status],
                ],
              },
              {
                label: `Last order ${last.order_id}`,
                fields: [
                  ['order_id', last.order_id],
                  ['start_date', last.start_date],
                  ['end_date', last.end_date],
                  ['weekly_minutes', String(last.weekly_minutes)],
                  ['rate_pence_per_hour', String(last.rate_pence_per_hour)],
                  ['rule_id', last.rule_id],
                ],
              },
            ],
            rule: expiryRule,
            uncertainty: 'A renewal order may exist that was not included in the orders file.',
            recommendedAction: 'Ask the commissioner to confirm funding cover for the visit date, or supply the replacement order reference.',
            periodId: inPeriodMonth,
            eventDate: date,
            meta: { visitIds: [v.visit_id], orderIds: [last.order_id] },
          })
        } else {
          orderStatus = 'missing'
          issues.push({
            id: `order_missing:${v.visit_id}`,
            category: 'order_missing',
            categoryLabel: 'No funding order for delivered visit',
            tone: 'amber',
            reference: v.visit_id,
            personRef: v.person_ref,
            commissionerId: v.commissioner_id,
            visitId: v.visit_id,
            amountPence: null,
            amountLabel: 'Unknown value',
            direction: 'unknown',
            ageDays: Math.max(0, daysBetween(asOf, date)),
            owner: OWNER,
            title: `Visit ${v.visit_id} has no funding order covering ${formatUKDate(date)}`,
            summary: `Care was delivered to ${v.person_ref}, but no order for this commissioner covers the visit date. The visit is excluded from authorised totals. A missing order requires clarification; it never proves an entitlement or justifies changing care.`,
            calculation: [
              { label: 'Visit date', expression: v.scheduled_start, result: formatUKDate(date) },
              { label: 'Orders covering the date', expression: `orders(person_ref = ${v.person_ref})`, result: '0' },
              { label: 'Amount included', expression: 'no covering order — excluded', result: '£0.00' },
            ],
            sourceRows: [
              {
                label: 'Visit record',
                fields: [
                  ['visit_id', v.visit_id],
                  ['person_ref', v.person_ref],
                  ['commissioner_id', v.commissioner_id],
                  ['scheduled_start', v.scheduled_start],
                  ['actual_minutes', v.actual_minutes === null ? '' : String(v.actual_minutes)],
                  ['status', v.status],
                ],
              },
            ],
            rule: rule('DEMO-RATE-2026'),
            uncertainty: 'The order may be missing from the export, or funding may not be in place. Neither can be concluded from this data alone.',
            recommendedAction: 'Contact the commissioner to obtain or confirm the order. Keep the visit and rota record as evidence.',
            periodId: inPeriodMonth,
            eventDate: date,
            meta: { visitIds: [v.visit_id] },
          })
        }
      }
    }

    // ----- delivery support -----
    let authorised = false
    let supported: number | null = null
    let outcome: VisitRow['outcome'] = 'not_checked'
    let issueId: string | null = null

    if (order) {
      if (v.carer_count !== 1) {
        outcome = 'unsupported'
        issueId = `unsupported:${v.visit_id}`
        issues.push({
          id: `unsupported:${v.visit_id}`,
          category: 'unsupported',
          categoryLabel: 'Delivery needs review',
          tone: 'amber',
          reference: v.visit_id,
          personRef: v.person_ref,
          commissionerId: v.commissioner_id,
          visitId: v.visit_id,
          orderId: order.order_id,
          amountPence: null,
          amountLabel: 'Unknown value',
          direction: 'unknown',
          ageDays: Math.max(0, daysBetween(asOf, date)),
          owner: OWNER,
          title: `Visit ${v.visit_id} records ${v.carer_count} carers; the demo contract supports one`,
          summary: `The demo contract prices one carer per visit. This visit records ${v.carer_count} carers, so it is flagged for review and excluded from authorised totals rather than guessed.`,
          calculation: [
            { label: 'Carer count', expression: 'carer_count', result: String(v.carer_count) },
            { label: 'Contract support', expression: 'DEMO-WEEK-2026', result: 'one carer per visit' },
            { label: 'Amount included', expression: 'unsupported — excluded', result: '£0.00' },
          ],
          sourceRows: [
            {
              label: 'Visit record',
              fields: [
                ['visit_id', v.visit_id],
                ['carer_count', String(v.carer_count)],
                ['actual_minutes', v.actual_minutes === null ? '' : String(v.actual_minutes)],
                ['status', v.status],
              ],
            },
          ],
          rule: rule('DEMO-WEEK-2026'),
          uncertainty: 'Double-up care may be funded under a separate arrangement not represented in the demo rule.',
          recommendedAction: 'Check the rota and order for a double-up authorisation before including this visit in a claim.',
          periodId: inPeriodMonth,
          eventDate: date,
          meta: { visitIds: [v.visit_id], orderIds: [order.order_id] },
        })
      } else if (v.actual_minutes === null || !Number.isFinite(v.actual_minutes) || v.actual_minutes < 0) {
        outcome = 'unsupported'
        issueId = `unsupported:${v.visit_id}`
        issues.push({
          id: `unsupported:${v.visit_id}`,
          category: 'unsupported',
          categoryLabel: 'Delivery needs review',
          tone: 'amber',
          reference: v.visit_id,
          personRef: v.person_ref,
          commissionerId: v.commissioner_id,
          visitId: v.visit_id,
          orderId: order.order_id,
          amountPence: null,
          amountLabel: 'Unknown value',
          direction: 'unknown',
          ageDays: Math.max(0, daysBetween(asOf, date)),
          owner: OWNER,
          title: `Visit ${v.visit_id} is marked completed but has no delivered minutes`,
          summary: 'The demo contract pays on actual delivered minutes. Without them the supported amount cannot be calculated, so the visit is excluded from authorised totals and flagged for review.',
          calculation: [
            { label: 'Delivered minutes', expression: 'actual_minutes', result: v.actual_minutes === null ? 'missing' : String(v.actual_minutes) },
            { label: 'Amount included', expression: 'unsupported — excluded', result: '£0.00' },
          ],
          sourceRows: [
            {
              label: 'Visit record',
              fields: [
                ['visit_id', v.visit_id],
                ['status', v.status],
                ['scheduled_minutes', String(v.scheduled_minutes)],
                ['actual_minutes', v.actual_minutes === null ? '' : String(v.actual_minutes)],
              ],
            },
          ],
          rule: rule('DEMO-WEEK-2026'),
          uncertainty: 'Delivered minutes may be recorded in the rota system but missing from this export.',
          recommendedAction: 'Confirm the actual duration from the visit record and re-export the visits file.',
          periodId: inPeriodMonth,
          eventDate: date,
          meta: { visitIds: [v.visit_id], orderIds: [order.order_id] },
        })
      } else {
        authorised = true
        supported = visitChargePence(order.rate_pence_per_hour, v.actual_minutes)
        supportedPence += supported
        supportedMinutesTotal += v.actual_minutes
        deliveredMinutesTotal += v.actual_minutes

        // weekly minutes aggregation (check 7)
        const ws = weekStart(date)
        const key = `${v.person_ref}::${v.commissioner_id}::${ws}`
        if (!weeklyMinutes.has(key)) {
          weeklyMinutes.set(key, { minutes: 0, limit: order.weekly_minutes, visits: [], order })
        }
        const wk = weeklyMinutes.get(key)!
        wk.minutes += v.actual_minutes
        wk.visits.push(v.visit_id)
        wk.limit = Math.min(wk.limit, order.weekly_minutes)
      }
    }

    // ----- invoicing -----
    let billed: number | null = null
    let hasInvoice: boolean | null = null
    if (files.invoices) {
      const lines = linesByVisit.get(v.visit_id) || []
      hasInvoice = lines.length > 0
      billed = lines.reduce((a, l) => a + l.billed_pence, 0)
      if (authorised && supported !== null && order) {
        billedPence += billed
        // Billing cutoff uses the visit's own month end plus the commissioner's offset.
        const cutoffDate = addDays(monthEnd(monthOf(date)), cutoffDaysFor(v.commissioner_id))
        const cutoffPassed = asOf >= cutoffDate
        if (lines.length === 0) {
          if (cutoffPassed) {
            outcome = 'unbilled'
            underbillingPence += supported
            issueId = `unbilled:${v.visit_id}`
            underbillingIssues.push(issueId)
            issues.push({
              id: issueId,
              category: 'unbilled',
              categoryLabel: 'Delivered, not invoiced',
              tone: 'amber',
              reference: v.visit_id,
              personRef: v.person_ref,
              commissionerId: v.commissioner_id,
              visitId: v.visit_id,
              orderId: order.order_id,
              amountPence: supported,
              amountLabel: 'Potential underbilling',
              direction: 'underbilling',
              ageDays: Math.max(0, daysBetween(asOf, date)),
              owner: OWNER,
              title: `Visit ${v.visit_id} was delivered but does not appear on any invoice`,
              summary: `${formatMinutes(v.actual_minutes ?? 0)} of authorised care was delivered to ${v.person_ref} on ${formatUKDate(date)}, but the complete invoice export has no line for this visit. The billing cutoff (${formatUKDate(cutoffDate)}) has passed. The supported charge of ${money(supported)} may be unbilled.`,
              calculation: [
                { label: 'Delivered minutes', expression: 'actual_minutes', result: `${v.actual_minutes} min` },
                { label: 'Agreed rate', expression: 'order.rate_pence_per_hour', result: `${money(order.rate_pence_per_hour)} per hour` },
                { label: 'Supported charge', expression: `${money(order.rate_pence_per_hour)} × ${v.actual_minutes} ÷ 60, rounded half up`, result: money(supported) },
                { label: 'Billed', expression: 'invoice lines for visit', result: money(0) },
                { label: 'Difference', expression: `${money(supported)} − ${money(0)}`, result: money(supported) + ' short' },
              ],
              sourceRows: [
                {
                  label: 'Visit record',
                  fields: [
                    ['visit_id', v.visit_id],
                    ['person_ref', v.person_ref],
                    ['commissioner_id', v.commissioner_id],
                    ['scheduled_start', v.scheduled_start],
                    ['actual_start', v.actual_start],
                    ['actual_minutes', String(v.actual_minutes)],
                    ['status', v.status],
                    ['carer_count', String(v.carer_count)],
                  ],
                },
                {
                  label: `Order ${order.order_id}`,
                  fields: [
                    ['start_date', order.start_date],
                    ['end_date', order.end_date],
                    ['rate_pence_per_hour', String(order.rate_pence_per_hour)],
                    ['weekly_minutes', String(order.weekly_minutes)],
                    ['rule_id', order.rule_id],
                  ],
                },
                { label: 'Invoice lines', fields: [['matching visit_id', 'none found'], ['invoice export', 'complete'], ['cutoff date', cutoffDate]] },
              ],
              rule: rule('DEMO-CUTOFF-2026'),
              uncertainty: `This assumes the invoice export is complete and the billing cutoff (${formatUKDate(cutoffDate)}) has passed. An invoice raised outside this export would change the result.`,
              recommendedAction: `Check the billing system for a draft or missing invoice line for ${v.visit_id}. If none exists, raise an invoice for ${money(supported)} with the visit record as evidence.`,
              periodId: inPeriodMonth,
              eventDate: date,
              meta: { supportedPence: supported, billedPence: 0, visitIds: [v.visit_id], orderIds: [order.order_id] },
            })
          } else {
            outcome = 'awaiting_cutoff'
          }
        } else if (lines.length > 1) {
          outcome = 'duplicate'
          const exposure = Math.max(0, billed - supported)
          if (exposure > 0) {
            overbillingPence += exposure
            overbillingIssues.push(`duplicate:${v.visit_id}`)
          }
          issueId = `duplicate:${v.visit_id}`
          const last = lines[lines.length - 1]
          issues.push({
            id: issueId,
            category: 'duplicate',
            categoryLabel: exposure > 0 ? 'Duplicate invoice lines' : 'Duplicate invoice reference',
            tone: exposure > 0 ? 'coral' : 'amber',
            reference: v.visit_id,
            personRef: v.person_ref,
            commissionerId: v.commissioner_id,
            visitId: v.visit_id,
            invoiceId: last.invoice_id,
            orderId: order.order_id,
            amountPence: exposure,
            amountLabel: exposure > 0 ? 'Overbilling exposure' : 'No excess over supported amount',
            direction: exposure > 0 ? 'overbilling' : 'unknown',
            ageDays: Math.max(0, daysBetween(asOf, date)),
            owner: OWNER,
            title: `Visit ${v.visit_id} appears on ${lines.length} invoice lines`,
            summary: exposure > 0
              ? `The same visit is billed ${lines.length} times for a total of ${money(billed)}, against a supported charge of ${money(supported)}. The excess of ${money(exposure)} is exposure to overbilling and should be credited or explained before submission.`
              : `The same visit is billed across ${lines.length} lines totalling ${money(billed)}, which does not exceed the supported charge of ${money(supported)}. Confirm whether these are split lines or an accidental duplicate.`,
            calculation: [
              { label: 'Invoice lines for visit', expression: lines.map(l => `${l.invoice_id}/${l.line_id}`).join(' + '), result: String(lines.length) },
              { label: 'Total billed', expression: lines.map(l => money(l.billed_pence)).join(' + '), result: money(billed) },
              { label: 'Supported charge', expression: `${money(order.rate_pence_per_hour)} × ${v.actual_minutes} ÷ 60`, result: money(supported) },
              { label: 'Exposure', expression: `max(0, ${money(billed)} − ${money(supported)})`, result: money(exposure) },
            ],
            sourceRows: [
              ...lines.map(l => ({
                label: `Invoice line ${l.invoice_id}/${l.line_id}`,
                fields: [
                  ['invoice_id', l.invoice_id],
                  ['line_id', l.line_id],
                  ['visit_id', l.visit_id],
                  ['billed_pence', String(l.billed_pence)],
                  ['period_start', l.period_start],
                  ['period_end', l.period_end],
                  ['due_date', l.due_date],
                ] as [string, string][],
              })),
              {
                label: 'Visit record',
                fields: [
                  ['visit_id', v.visit_id],
                  ['scheduled_start', v.scheduled_start],
                  ['actual_minutes', String(v.actual_minutes)],
                  ['status', v.status],
                ],
              },
            ],
            rule: rule('DEMO-RATE-2026'),
            uncertainty: 'Split billing may be intentional. Without a documented allocation rule, the excess cannot be treated as supported delivery.',
            recommendedAction: exposure > 0
              ? `Remove or credit the duplicate line (${money(exposure)}) before the invoice is submitted, and check whether other visits share the same invoice reference.`
              : 'Confirm the lines are intentional split billing; otherwise credit the duplicate line.',
            periodId: inPeriodMonth,
            eventDate: date,
            meta: { billedPence: billed, supportedPence: supported, lines: lines.length, visitIds: [v.visit_id], invoiceIds: Array.from(new Set(lines.map(l => l.invoice_id))), orderIds: [order.order_id] },
          })
        } else {
          const variance = billed - supported
          if (variance < 0) {
            outcome = 'rate_variance'
            const shortfall = -variance
            underbillingPence += shortfall
            issueId = `rate_variance:${v.visit_id}`
            underbillingIssues.push(issueId)
            const line = lines[0]
            issues.push({
              id: issueId,
              category: 'rate_variance',
              categoryLabel: 'Billed below agreed rate',
              tone: 'amber',
              reference: v.visit_id,
              personRef: v.person_ref,
              commissionerId: v.commissioner_id,
              visitId: v.visit_id,
              invoiceId: line.invoice_id,
              orderId: order.order_id,
              amountPence: shortfall,
              amountLabel: 'Potential underbilling',
              direction: 'underbilling',
              ageDays: Math.max(0, daysBetween(asOf, date)),
              owner: OWNER,
              title: `Visit ${v.visit_id} was billed ${money(shortfall)} below the agreed rate`,
              summary: `${formatMinutes(v.actual_minutes ?? 0)} delivered at the agreed ${money(order.rate_pence_per_hour)} per hour supports ${money(supported)}. Invoice ${line.invoice_id} billed ${money(billed)}. The ${money(shortfall)} difference is potential underbilling.`,
              calculation: [
                { label: 'Delivered minutes', expression: 'actual_minutes', result: `${v.actual_minutes} min` },
                { label: 'Agreed rate', expression: 'order.rate_pence_per_hour', result: `${money(order.rate_pence_per_hour)} per hour` },
                { label: 'Supported charge', expression: `${money(order.rate_pence_per_hour)} × ${v.actual_minutes} ÷ 60`, result: money(supported) },
                { label: 'Billed', expression: `${line.invoice_id} / ${line.line_id}`, result: money(billed) },
                { label: 'Shortfall', expression: `${money(supported)} − ${money(billed)}`, result: money(shortfall) },
              ],
              sourceRows: [
                {
                  label: 'Invoice line',
                  fields: [
                    ['invoice_id', line.invoice_id],
                    ['line_id', line.line_id],
                    ['visit_id', line.visit_id],
                    ['billed_pence', String(line.billed_pence)],
                    ['period_start', line.period_start],
                    ['period_end', line.period_end],
                    ['due_date', line.due_date],
                  ],
                },
                {
                  label: 'Visit record',
                  fields: [
                    ['visit_id', v.visit_id],
                    ['person_ref', v.person_ref],
                    ['scheduled_start', v.scheduled_start],
                    ['actual_minutes', String(v.actual_minutes)],
                    ['status', v.status],
                  ],
                },
                {
                  label: `Order ${order.order_id}`,
                  fields: [
                    ['rate_pence_per_hour', String(order.rate_pence_per_hour)],
                    ['rule_id', order.rule_id],
                    ['start_date', order.start_date],
                    ['end_date', order.end_date],
                  ],
                },
              ],
              rule: rule('DEMO-RATE-2026'),
              uncertainty: 'The billed amount may reflect an agreed adjustment or credit note not present in these records.',
              recommendedAction: `Check the invoice calculation for ${line.invoice_id}. If ${money(shortfall)} was under-billed, raise an supplementary invoice line or include it in the clarification request.`,
              periodId: inPeriodMonth,
              eventDate: date,
              meta: { billedPence: billed, supportedPence: supported, lines: 1, visitIds: [v.visit_id], invoiceIds: [line.invoice_id], orderIds: [order.order_id] },
            })
          } else if (variance > 0) {
            outcome = 'overbilling'
            overbillingPence += variance
            issueId = `overbilling:${v.visit_id}`
            overbillingIssues.push(issueId)
            const line = lines[0]
            issues.push({
              id: issueId,
              category: 'overbilling',
              categoryLabel: 'Invoiced above supported delivery',
              tone: 'coral',
              reference: v.visit_id,
              personRef: v.person_ref,
              commissionerId: v.commissioner_id,
              visitId: v.visit_id,
              invoiceId: line.invoice_id,
              orderId: order.order_id,
              amountPence: variance,
              amountLabel: 'Overbilling exposure',
              direction: 'overbilling',
              ageDays: Math.max(0, daysBetween(asOf, date)),
              owner: OWNER,
              title: `Visit ${v.visit_id} was billed ${money(variance)} above supported delivery`,
              summary: `${formatMinutes(v.actual_minutes ?? 0)} delivered supports ${money(supported)} at the agreed rate, but invoice ${line.invoice_id} billed ${money(billed)}. The ${money(variance)} excess is overbilling exposure and should be corrected or explained before submission.`,
              calculation: [
                { label: 'Delivered minutes', expression: 'actual_minutes', result: `${v.actual_minutes} min` },
                { label: 'Agreed rate', expression: 'order.rate_pence_per_hour', result: `${money(order.rate_pence_per_hour)} per hour` },
                { label: 'Supported charge', expression: `${money(order.rate_pence_per_hour)} × ${v.actual_minutes} ÷ 60`, result: money(supported) },
                { label: 'Billed', expression: `${line.invoice_id} / ${line.line_id}`, result: money(billed) },
                { label: 'Exposure', expression: `${money(billed)} − ${money(supported)}`, result: money(variance) },
              ],
              sourceRows: [
                {
                  label: 'Invoice line',
                  fields: [
                    ['invoice_id', line.invoice_id],
                    ['line_id', line.line_id],
                    ['visit_id', line.visit_id],
                    ['billed_pence', String(line.billed_pence)],
                    ['period_start', line.period_start],
                    ['period_end', line.period_end],
                    ['due_date', line.due_date],
                  ],
                },
                {
                  label: 'Visit record',
                  fields: [
                    ['visit_id', v.visit_id],
                    ['person_ref', v.person_ref],
                    ['scheduled_start', v.scheduled_start],
                    ['actual_start', v.actual_start],
                    ['actual_minutes', String(v.actual_minutes)],
                    ['status', v.status],
                  ],
                },
                {
                  label: `Order ${order.order_id}`,
                  fields: [
                    ['rate_pence_per_hour', String(order.rate_pence_per_hour)],
                    ['rule_id', order.rule_id],
                    ['start_date', order.start_date],
                    ['end_date', order.end_date],
                  ],
                },
              ],
              rule: rule('DEMO-RATE-2026'),
              uncertainty: 'The excess may be a permissible additional charge (for example travel or a minimum call) not shown in the demo rule set.',
              recommendedAction: `Check invoice ${line.invoice_id} for a justification for the ${money(variance)} excess. If none supports it, credit the difference before submitting the week's figures.`,
              periodId: inPeriodMonth,
              eventDate: date,
              meta: { billedPence: billed, supportedPence: supported, lines: 1, visitIds: [v.visit_id], invoiceIds: [line.invoice_id], orderIds: [order.order_id] },
            })
          } else {
            outcome = 'matched'
          }
        }
      }
    }

    if (!order && orderStatus !== 'ok') {
      // No single covering order: delivery-dependent checks could not run, so the visit is not valued.
      if (orderStatus === 'missing') {
        outcome = 'order_missing'
        issueId = `order_missing:${v.visit_id}`
      } else if (orderStatus === 'expired') {
        outcome = 'order_expired'
        issueId = `order_expired:${v.visit_id}`
      } else if (orderStatus === 'conflict') {
        outcome = 'order_conflict'
        issueId = `order_conflict:${v.visit_id}`
      }
      if (orderStatus !== 'not_checked' && files.invoices) {
        const lines = linesByVisit.get(v.visit_id) || []
        billed = lines.reduce((a, l) => a + l.billed_pence, 0)
        hasInvoice = lines.length > 0
      }
    }

    if (outcome === 'not_checked' && files.invoices) {
      const lines = linesByVisit.get(v.visit_id) || []
      if (lines.length === 0) outcome = 'awaiting_cutoff'
    }

    visitRows.push({
      visit: v,
      visitDate: date,
      weekStart: weekStart(date),
      order,
      orderStatus,
      authorised,
      supportedPence: supported,
      billedPence: billed,
      hasInvoice,
      outcome,
      issueId,
    })
  }

  // ----- weekly limit issues -----
  for (const [key, wk] of weeklyMinutes) {
    if (wk.minutes > wk.limit) {
      const [personRef, comm, ws] = key.split('::')
      const excess = wk.minutes - wk.limit
      unknownValueCount += 1
      issues.push({
        id: `weekly_limit:${personRef}:${comm}:${ws}`,
        category: 'weekly_limit',
        categoryLabel: 'Weekly authorised limit exceeded',
        tone: 'amber',
        reference: `${personRef} · week of ${formatUKDate(ws)}`,
        personRef,
        commissionerId: comm,
        orderId: wk.order.order_id,
        amountPence: null,
        amountLabel: `Limit exceeded by ${formatMinutes(excess)} (not valued)`,
        direction: 'unknown',
        ageDays: Math.max(0, daysBetween(asOf, weekEnd(ws))),
        owner: OWNER,
        title: `${personRef} received ${formatMinutes(excess)} more than the weekly limit in the week of ${formatUKDate(ws)}`,
        summary: `Delivered minutes in the Monday–Sunday week of ${formatUKDate(ws)} totalled ${wk.minutes}, against an authorised weekly limit of ${wk.limit} minutes on order ${wk.order.order_id}. The excess of ${formatMinutes(excess)} is not valued automatically; it needs review before it is billed or written off.`,
        calculation: [
          { label: 'Authorised weekly limit', expression: `order ${wk.order.order_id}.weekly_minutes`, result: `${wk.limit} min` },
          { label: 'Delivered minutes in week', expression: wk.visits.join(' + '), result: `${wk.minutes} min` },
          { label: 'Excess', expression: `${wk.minutes} − ${wk.limit}`, result: `${excess} min` },
          { label: 'Monetary value', expression: 'not valued — requires review', result: 'Unknown' },
        ],
        sourceRows: [
          {
            label: 'Order record',
            fields: [
              ['order_id', wk.order.order_id],
              ['person_ref', personRef],
              ['commissioner_id', comm],
              ['weekly_minutes', String(wk.order.weekly_minutes)],
              ['rate_pence_per_hour', String(wk.order.rate_pence_per_hour)],
              ['rule_id', wk.order.rule_id],
            ],
          },
          { label: 'Visits in week', fields: wk.visits.map(id => ['visit_id', id] as [string, string]) },
        ],
        rule: rule('DEMO-WEEK-2026'),
        uncertainty: 'The limit may have been varied during the week. The last covering order is used for the limit shown.',
        recommendedAction: 'Confirm with the commissioner whether extra hours were authorised for this week before invoicing the excess.',
        periodId: monthOf(ws),
        eventDate: ws,
        meta: { weekStart: ws, excessMinutes: excess, weeklyLimitMinutes: wk.limit, orderIds: [wk.order.order_id], visitIds: wk.visits },
      })
    }
  }

  // ---------- invoice-level payment checks (check 6) ----------
  let receivedTotal = 0
  let excludedReceiptsPence = 0
  const pendingAllocation: string[] = []
  let outstandingTotal = 0
  let outstandingCount = 0
  const scopeVisitIds = new Set(visitRows.map(r => r.visit.visit_id))
  const rowByVisitId = new Map(visitRows.map(r => [r.visit.visit_id, r]))
  const scopeInvoices = new Map<string, InvoiceLine[]>()
  for (const [invoiceId, lines] of linesByInvoice) {
    const relevant = lines.filter(l => scopeVisitIds.has(l.visit_id))
    if (relevant.length === 0) continue
    if (commissionerId !== 'all' && !relevant.some(l => l.commissioner_id === commissionerId)) continue
    scopeInvoices.set(invoiceId, lines)
  }

  for (const [invoiceId, allLines] of scopeInvoices) {
    const invoiceTotal = allLines.reduce((a, l) => a + l.billed_pence, 0)
    const pays = paymentsByInvoice.get(invoiceId) || []
    const dueDate = allLines.map(l => l.due_date).sort().slice(-1)[0]
    const first = allLines[0]

    if (!files.payments || !files.invoices) continue
    // Mirror the billing scope. Payments are invoice-level, never per visit.
    const scopedBill = allLines.reduce((sum, line) => {
      const row = rowByVisitId.get(line.visit_id)
      return row?.authorised && row.supportedPence !== null ? sum + line.billed_pence : sum
    }, 0)
    const received = pays.reduce((a, p) => a + p.amount_pence, 0)
    const mixed = scopedBill > 0 && scopedBill < invoiceTotal
    const ambiguous = mixed && received > 0 && received < invoiceTotal
    if (ambiguous) pendingAllocation.push(invoiceId)
    // A fully paid invoice covers every line. For a mixed partial payment
    // no allocation is evidenced, so hold the receipt and balance for review.
    const applied = ambiguous ? 0 : Math.min(received, scopedBill)
    receivedTotal += applied
    excludedReceiptsPence += received - applied

    if (asOf > dueDate && received < invoiceTotal) {
      const outstanding = invoiceTotal - received
      const scopedOutstanding = ambiguous ? null : scopedBill - applied
      if (scopedOutstanding) {
        outstandingTotal += scopedOutstanding
        outstandingCount += 1
        unpaidIssues.push(`unpaid:${invoiceId}`)
      }
      const issueId = `unpaid:${invoiceId}`
      const visitIds = allLines.map(l => l.visit_id)
      const linkedRows = visitRows.filter(r => visitIds.includes(r.visit.visit_id))
      const overbilledOnInvoice = linkedRows.some(r => r.outcome === 'overbilling' || r.outcome === 'duplicate')
      issues.push({
        id: issueId,
        category: 'unpaid',
        categoryLabel: received > 0 ? 'Part-paid invoice past due date' : 'Invoice unpaid past due date',
        tone: 'amber',
        reference: invoiceId,
        personRef: first.person_ref,
        commissionerId: first.commissioner_id,
        invoiceId,
        amountPence: scopedOutstanding || null,
        amountLabel: scopedOutstanding ? 'Outstanding in scope' : 'Allocation requires review',
        direction: 'outstanding',
        ageDays: Math.max(0, daysBetween(asOf, dueDate)),
        owner: OWNER,
        title: ambiguous ? `Check payment allocation for ${invoiceId}` : `Invoice ${invoiceId} has ${money(outstanding)} outstanding after its due date`,
        summary: `Invoice ${invoiceId} totals ${money(invoiceTotal)} and fell due on ${formatUKDate(dueDate)}. Payments recorded against it total ${money(received)}, leaving ${money(outstanding)} outstanding ${daysBetween(asOf, dueDate)} day${daysBetween(asOf, dueDate) === 1 ? '' : 's'} after the due date. Payments are held at invoice level and are not allocated to individual visits.`,
        calculation: [
          { label: 'Invoice total', expression: allLines.map(l => money(l.billed_pence)).join(' + '), result: money(invoiceTotal) },
          { label: 'Payments received', expression: pays.length ? pays.map(p => money(p.amount_pence)).join(' + ') : 'none recorded', result: money(received) },
          { label: 'Outstanding balance', expression: `${money(invoiceTotal)} − ${money(received)}`, result: money(outstanding) },
          { label: 'Due date', expression: `${dueDate} vs review date ${asOf}`, result: `${daysBetween(asOf, dueDate)} days overdue` },
        ],
        sourceRows: [
          {
            label: `Invoice ${invoiceId}`,
            fields: allLines.flatMap(l => [
              ['line', `${l.line_id} · visit ${l.visit_id} · ${money(l.billed_pence)}`] as [string, string],
            ]).concat([
              ['due_date', dueDate],
              ['invoice total', money(invoiceTotal)],
            ]),
          },
          ...(pays.length > 0
            ? pays.map(p => ({
                label: `Payment ${p.payment_id}`,
                fields: [
                  ['payment_id', p.payment_id],
                  ['invoice_id', p.invoice_id],
                  ['paid_date', p.paid_date],
                  ['amount_pence', String(p.amount_pence)],
                ] as [string, string][],
              }))
            : [{ label: 'Payments', fields: [['matching invoice_id', 'none recorded']] as [string, string][] }]),
        ],
        rule: rule('DEMO-DUE-2026'),
        uncertainty: ambiguous ? 'The payment cannot be assigned to the selected lines without a remittance breakdown.' : overbilledOnInvoice
          ? 'Part or all of this invoice is also flagged as overbilled; the two amounts are reported separately and are not added together as the same money.'
          : 'A remittance may be in transit or posted to a different invoice reference. Payments recorded after the export are not included.',
        recommendedAction: ambiguous ? 'Request the remittance breakdown before chasing a balance.' : `Send a payment query for invoice ${invoiceId} quoting ${money(outstanding)} outstanding, and attach the remittance history.`,
        periodId: monthOf(rowByVisitId.get(first.visit_id)?.visitDate || asOf),
        eventDate: dueDate,
        meta: { billedPence: invoiceTotal, receivedPence: received, visitIds, invoiceIds: [invoiceId] },
      })
    }
  }

  // ---------- expiries ----------
  const expiryIssues = buildExpiryIssues(dataset, commissionerId, asOf)

  // ---------- totals ----------
  let commissionedMinutes = 0
  let commissionedPence = 0
  for (const wk of weeklyMinutes.values()) {
    commissionedMinutes += wk.limit
    commissionedPence += visitChargePence(wk.order.rate_pence_per_hour, wk.limit)
  }

  const reviewTotalPence = underbillingPence + overbillingPence + outstandingTotal

  const totals: Totals = {
    commissionedPence,
    commissionedMinutes,
    deliveredMinutes: deliveredMinutesTotal,
    supportedMinutes: supportedMinutesTotal,
    scheduledMinutes: scheduledMinutesTotal,
    supportedPence,
    billedPence,
    receivedPence: receivedTotal,
    excludedReceiptsPence,
    pendingAllocation,
    underbillingPence,
    overbillingPence,
    outstandingPence: outstandingTotal,
    outstandingCount,
    reviewTotalPence,
    unknownValueCount: issues.filter(i => i.amountPence === null).length,
  }

  const reconciliation: Reconciliation = {
    supportedPence,
    underbillingPence,
    overbillingPence,
    billedPence,
    balanced: supportedPence - underbillingPence + overbillingPence === billedPence,
  }

  // ---------- flow branches ----------
  const branches: FlowBranch[] = [
    {
      id: 'underbilling',
      label: 'Not invoiced or billed short',
      amountPence: underbillingPence,
      tone: 'amber',
      issueIds: underbillingIssues,
      note: 'Supported delivery that is not on an invoice at the agreed rate.',
    },
    {
      id: 'overbilling',
      label: 'Overbilling exposure',
      amountPence: overbillingPence,
      tone: 'coral',
      issueIds: overbillingIssues,
      note: 'Invoiced above supported delivery — correct or explain before submitting.',
    },
    {
      id: 'outstanding',
      label: 'Overdue unpaid balances',
      amountPence: outstandingTotal,
      tone: 'amber',
      issueIds: unpaidIssues,
      note: 'Invoice balances still unpaid after the due date.',
    },
  ]

  // ---------- checks executed ----------
  const checks: CheckRun[] = [
    files.visits && files.orders && files.invoices
      ? { id: 'unbilled', label: 'Delivered visits missing from invoices', status: 'ran', note: 'Requires visits, orders and a complete invoices export.' }
      : { id: 'unbilled', label: 'Delivered visits missing from invoices', status: 'needs_file', note: 'Needs orders, visits and invoices files. Not run — unbilled care has not been ruled out.' },
    files.visits && files.orders
      ? { id: 'orders', label: 'Funding order missing, expired or conflicting', status: 'ran', note: 'Requires orders and visits.' }
      : { id: 'orders', label: 'Funding order missing, expired or conflicting', status: 'needs_file', note: 'Needs orders and visits files. Not run — visits without an order cannot be identified.' },
    files.visits && files.orders && files.invoices
      ? { id: 'rate', label: 'Agreed rate compared with billed amount', status: 'ran', note: 'Requires orders, visits and invoices.' }
      : { id: 'rate', label: 'Agreed rate compared with billed amount', status: 'needs_file', note: 'Needs orders, visits and invoices files.' },
    files.visits && files.orders && files.invoices
      ? { id: 'over', label: 'Invoiced amount above supported delivery', status: 'ran', note: 'Requires orders, visits and invoices.' }
      : { id: 'over', label: 'Invoiced amount above supported delivery', status: 'needs_file', note: 'Needs orders, visits and invoices files.' },
    files.visits && files.invoices
      ? { id: 'dupes', label: 'Duplicate visit and invoice line references', status: 'ran', note: 'Requires visits and invoices.' }
      : { id: 'dupes', label: 'Duplicate visit and invoice line references', status: 'needs_file', note: 'Needs visits and invoices files.' },
    files.visits && files.invoices && files.payments
      ? { id: 'unpaid', label: 'Unpaid or part-paid invoices past due date', status: 'ran', note: 'Requires invoices, payments and visits.' }
      : {
          id: 'unpaid',
          label: 'Unpaid or part-paid invoices past due date',
          status: 'needs_file',
          note: files.invoices
            ? 'Payments file not imported. Unpaid balances are unknown — this is not evidence of non-payment.'
            : 'Needs invoices and payments files. Unpaid balances cannot be assessed.',
        },
    files.visits && files.orders
      ? { id: 'weekly', label: 'Weekly authorised limit', status: 'ran', note: 'Monday–Sunday week by person and commissioner.' }
      : { id: 'weekly', label: 'Weekly authorised limit', status: 'needs_file', note: 'Needs orders and visits files.' },
    files.orders
      ? { id: 'expiry', label: 'Funding expiry windows (60 / 30 / 14 / 7 days)', status: 'ran', note: 'Based on the review date, one issue per order.' }
      : { id: 'expiry', label: 'Funding expiry windows (60 / 30 / 14 / 7 days)', status: 'needs_file', note: 'Needs the orders file.' },
  ]

  const order: IssueCategory[] = ['overbilling', 'duplicate', 'unbilled', 'rate_variance', 'unpaid', 'order_missing', 'order_expired', 'order_conflict', 'weekly_limit', 'unsupported']
  issues.sort((a, b) => {
    const ai = order.indexOf(a.category)
    const bi = order.indexOf(b.category)
    if (ai !== bi) return ai - bi
    const av = a.amountPence ?? -1
    const bv = b.amountPence ?? -1
    if (av !== bv) return bv - av
    return a.reference.localeCompare(b.reference)
  })

  return {
    scope,
    visitRows,
    issues,
    expiryIssues,
    totals,
    branches,
    reconciliation,
    checks,
    asOf,
  }
}

/** Billing cutoff offset (days after month end) from the commissioner configuration, defaulting to 5. */
function cutoffDaysFor(commissionerId: string): number {
  const config = COMMISSIONERS.find(c => c.id === commissionerId)
  return config ? config.billingCutoffDays : 5
}

// Re-export to keep the local helper list tidy for callers
export { addDays, formatHours }
