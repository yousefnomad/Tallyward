import type { Dataset, InvoiceLine, Order, Payment, Sheets, Visit } from './types'
import { addDays, monthEnd, monthOf, weekStart } from './dates'
import { visitChargePence } from './money'
import { COMMISSIONERS } from './rules'

/** Column order used for every CSV download and by the sample-file generator. */
export const TABLE_COLUMNS: Record<keyof Sheets, string[]> = {
  orders: ['order_id', 'person_ref', 'commissioner_id', 'start_date', 'end_date', 'weekly_minutes', 'rate_pence_per_hour', 'rule_id'],
  visits: [
    'visit_id',
    'person_ref',
    'commissioner_id',
    'scheduled_start',
    'scheduled_minutes',
    'actual_start',
    'actual_minutes',
    'status',
    'carer_count',
  ],
  invoices: ['invoice_id', 'line_id', 'person_ref', 'commissioner_id', 'visit_id', 'period_start', 'period_end', 'billed_pence', 'due_date'],
  payments: ['payment_id', 'invoice_id', 'paid_date', 'amount_pence'],
}

/** Convert a dataset into string rows in canonical column order (for CSV downloads). */
export function datasetCsvs(dataset: Dataset): Sheets {
  return {
    orders: dataset.orders.map(o => ({
      order_id: o.order_id,
      person_ref: o.person_ref,
      commissioner_id: o.commissioner_id,
      start_date: o.start_date,
      end_date: o.end_date,
      weekly_minutes: String(o.weekly_minutes),
      rate_pence_per_hour: String(o.rate_pence_per_hour),
      rule_id: o.rule_id,
    })),
    visits: dataset.visits.map(v => ({
      visit_id: v.visit_id,
      person_ref: v.person_ref,
      commissioner_id: v.commissioner_id,
      scheduled_start: v.scheduled_start,
      scheduled_minutes: String(v.scheduled_minutes),
      actual_start: v.actual_start,
      actual_minutes: v.actual_minutes === null ? '' : String(v.actual_minutes),
      status: v.status,
      carer_count: String(v.carer_count),
    })),
    invoices: dataset.invoices.map(l => ({
      invoice_id: l.invoice_id,
      line_id: l.line_id,
      person_ref: l.person_ref,
      commissioner_id: l.commissioner_id,
      visit_id: l.visit_id,
      period_start: l.period_start,
      period_end: l.period_end,
      billed_pence: String(l.billed_pence),
      due_date: l.due_date,
    })),
    payments: dataset.payments.map(p => ({
      payment_id: p.payment_id,
      invoice_id: p.invoice_id,
      paid_date: p.paid_date,
      amount_pence: String(p.amount_pence),
    })),
  }
}

// ---------------------------------------------------------------------------
// Worked acceptance fixture (see README "Acceptance fixture")
// ---------------------------------------------------------------------------

const ACC_PERIOD_START = '2026-11-16'
const ACC_PERIOD_END = '2026-11-22'
const ACC_DUE = '2026-11-30'
const ACC_PAID = '2026-12-01'

/** Five visits for P-AC01 in one authorised week plus V06, a 60-minute visit with no order. */
export const ACCEPTANCE_FIXTURE: Dataset = {
  orders: [
    {
      order_id: 'ORD-ACC-01',
      person_ref: 'P-AC01',
      commissioner_id: 'CRY',
      start_date: '2026-11-01',
      end_date: '2026-12-31',
      weekly_minutes: 2400,
      rate_pence_per_hour: 2400,
      rule_id: 'DEMO-RATE-2026',
    },
  ],
  visits: [
    visit('V01', 'P-AC01', 'CRY', '2026-11-16T09:00', 60, 60, 'completed', 1),
    visit('V02', 'P-AC01', 'CRY', '2026-11-17T09:00', 45, 45, 'completed', 1),
    visit('V03', 'P-AC01', 'CRY', '2026-11-18T09:00', 60, 60, 'completed', 1),
    visit('V04', 'P-AC01', 'CRY', '2026-11-19T09:00', 60, 60, 'completed', 1),
    visit('V05', 'P-AC01', 'CRY', '2026-11-20T09:00', 30, 30, 'completed', 1),
    visit('V06', 'P-AC02', 'CRY', '2026-11-18T11:00', 60, 60, 'completed', 1),
  ],
  invoices: [
    line('INV-ACC-01', '1', 'P-AC01', 'V01', 2400),
    line('INV-ACC-03', '1', 'P-AC01', 'V03', 2200),
    line('INV-ACC-04', '1', 'P-AC01', 'V04', 2400),
    line('INV-ACC-05', '1', 'P-AC01', 'V05', 1500),
  ],
  payments: [
    payment('PAY-ACC-01', 'INV-ACC-01', ACC_PAID, 2400),
    payment('PAY-ACC-02', 'INV-ACC-03', ACC_PAID, 2200),
    payment('PAY-ACC-03', 'INV-ACC-04', ACC_PAID, 1400),
    payment('PAY-ACC-04', 'INV-ACC-05', ACC_PAID, 1500),
  ],
  meta: {
    name: 'Worked acceptance fixture (synthetic)',
    origin: 'acceptance',
    files: { orders: true, visits: true, invoices: true, payments: true },
    note: 'One authorised week for P-AC01 (Croyford, £24/hr, 40-hour weekly limit) plus V06, a 60-minute visit with no order.',
  },
}

/** Extra receipt used to show a partial recovery: £6 against INV-ACC-04 leaves £4 outstanding. */
export const ACCEPTANCE_EXTRA_PAYMENT: Payment = payment('PAY-ACC-06', 'INV-ACC-04', '2026-12-08', 600)

function visit(
  id: string,
  person: string,
  comm: string,
  scheduled: string,
  scheduledMinutes: number,
  actualMinutes: number | null,
  status: Visit['status'],
  carers: number,
): Visit {
  return {
    visit_id: id,
    person_ref: person,
    commissioner_id: comm,
    scheduled_start: scheduled,
    scheduled_minutes: scheduledMinutes,
    actual_start: scheduled,
    actual_minutes: actualMinutes,
    status,
    carer_count: carers,
  }
}

function line(invoiceId: string, lineId: string, person: string, visitId: string, billed: number): InvoiceLine {
  return {
    invoice_id: invoiceId,
    line_id: lineId,
    person_ref: person,
    commissioner_id: 'CRY',
    visit_id: visitId,
    period_start: ACC_PERIOD_START,
    period_end: ACC_PERIOD_END,
    billed_pence: billed,
    due_date: ACC_DUE,
  }
}

function payment(id: string, invoiceId: string, paidDate: string, amount: number): Payment {
  return { payment_id: id, invoice_id: invoiceId, paid_date: paidDate, amount_pence: amount }
}

// ---------------------------------------------------------------------------
// Deterministic demo dataset — fictional Willowbridge Homecare
// ---------------------------------------------------------------------------

export const DEMO_PERSON_COUNT = 85
export const DEMO_CARER_COUNT = 40
export const DEMO_MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']

const FIRST_NAMES = ['Ada', 'Bram', 'Cerys', 'Dara', 'Elin', 'Femi', 'Gwen', 'Hugo', 'Iris', 'Jae', 'Kit', 'Lena', 'Milo', 'Nell', 'Ola', 'Pip', 'Quinn', 'Rafi', 'Sena', 'Tess']
const LAST_NAMES = ['Ashby', 'Barrow', 'Calder', 'Dunmore', 'Ellery', 'Fenwick', 'Garrow', 'Halloway', 'Ilsom', 'Jarrow', 'Kelsey', 'Lomax', 'Marchetti', 'Norwood', 'Oakes', 'Pellow', 'Quill', 'Radley', 'Selby', 'Thorne']

/** Forty fictional carers, deterministic from fixed name lists. Carer names never leave the demo fixture. */
export function demoCarers(): string[] {
  const out: string[] = []
  for (let i = 0; i < DEMO_CARER_COUNT; i++) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length]
    const last = LAST_NAMES[(i * 7 + Math.floor(i / FIRST_NAMES.length) * 3) % LAST_NAMES.length]
    out.push(`${first} ${last}`)
  }
  return out
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number, width: number) => String(n).padStart(width, '0')

function addMinutesToNaive(value: string, minutes: number): string {
  const [date, time] = value.split('T')
  const [h, m] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${date}T${pad(Math.floor(total / 60) % 24, 2)}:${pad(total % 60, 2)}`
}

/**
 * Build the fictional Willowbridge Homecare dataset: 85 service references, three commissioners,
 * six complete months of visits (June–November 2026) and a fixed set of seeded anomalies so every
 * review category can be explored. Fully deterministic — same rows every time.
 */
export function buildDemoDataset(): Dataset {
  const rand = mulberry32(0x7a11)
  const orders: Order[] = []
  const visits: Visit[] = []
  const invoices: InvoiceLine[] = []
  const payments: Payment[] = []

  const personRef = (i: number) => `P-${pad(i + 1, 4)}`
  const invoiceSeq = (i: number) => pad(i + 1, 3)

  for (let i = 0; i < DEMO_PERSON_COUNT; i++) {
    const comm = COMMISSIONERS[i % COMMISSIONERS.length]
    const baseRate = comm.ratePencePerHour + (i % 5 === 0 ? 120 : 0)
    const weeklyLimit = 240 + (i % 3) * 30

    // ----- funding orders -----
    if (i === 29) {
      // No order at all: a delivered visit for this person has no funding cover.
    } else if (i === 31) {
      orders.push(
        mkOrder(`ORD-2026-${invoiceSeq(i)}-A`, i, comm.id, '2026-06-01', '2026-11-08', weeklyLimit, baseRate),
        mkOrder(`ORD-2026-${invoiceSeq(i)}-B`, i, comm.id, '2026-11-09', '2026-12-31', weeklyLimit, baseRate),
        mkOrder(`ORD-2026-${invoiceSeq(i)}-C`, i, comm.id, '2026-11-10', '2026-11-12', weeklyLimit, baseRate),
      )
    } else {
      const end =
        i === 27
          ? '2026-10-31' // expired with no replacement
          : i === 47
            ? '2027-01-02' // expiring within 7 days of 27 Dec 2026
            : i === 48
              ? '2027-01-06' // within 14 days
              : i === 49
                ? '2027-01-20' // within 30 days
                : i === 50
                  ? '2027-02-20' // within 60 days
                  : i === 51
                    ? '2026-12-20' // already expired
                    : i === 52
                      ? '2027-01-04' // within 14 days
                      : '2027-03-31'
      orders.push(mkOrder(`ORD-2026-${invoiceSeq(i)}`, i, comm.id, '2026-06-01', end, weeklyLimit, baseRate))
    }

    // ----- regular visits: two per week, Mondays–Fridays -----
    const pattern: Array<{ day: number; time: string; minutes: number }> = [
      { day: i % 4, time: '09:00', minutes: 120 },
      { day: 2 + (i % 3), time: '13:00', minutes: 60 + 30 * (i % 3) },
    ]
    if (i !== 29) {
      for (const month of DEMO_MONTHS) {
        let monday = weekStart(month + '-01')
        while (monday <= monthEnd(month)) {
          for (let k = 0; k < pattern.length; k++) {
            const p = pattern[k]
            const date = addDays(monday, p.day)
            if (monthOf(date) !== month) continue
            if (i === 27 && date > '2026-10-31') continue
            const id = `V-${date.replace(/-/g, '')}-${invoiceSeq(i)}-${k + 1}`
            const scheduledStart = `${date}T${p.time}`
            const shorter = rand() < 0.05 && p.minutes > 60
            const actualMinutes = shorter ? p.minutes - 15 : p.minutes
            const slip = Math.floor(rand() * 3) * 5
            visits.push({
              visit_id: id,
              person_ref: personRef(i),
              commissioner_id: comm.id,
              scheduled_start: scheduledStart,
              scheduled_minutes: p.minutes,
              actual_start: addMinutesToNaive(scheduledStart, slip),
              actual_minutes: actualMinutes,
              status: 'completed',
              carer_count: 1,
            })
          }
          monday = addDays(monday, 7)
        }
      }
    }
  }

  // ----- special visits -----
  const special = (id: string, i: number, comm: string, start: string, minutes: number, status: Visit['status'], actual: number | null, carers = 1): Visit => ({
    visit_id: id,
    person_ref: personRef(i),
    commissioner_id: comm,
    scheduled_start: start,
    scheduled_minutes: minutes,
    actual_start: start,
    actual_minutes: actual,
    status,
    carer_count: carers,
  })
  visits.push(
    special('V-SPEC-01', 27, COMMISSIONERS[27 % 3].id, '2026-11-12T10:00', 60, 'completed', 60), // order expired 31 Oct
    special('V-SPEC-02', 29, COMMISSIONERS[29 % 3].id, '2026-11-17T10:00', 60, 'completed', 60), // no order at all
    special('V-SPEC-03', 31, COMMISSIONERS[31 % 3].id, '2026-11-10T10:00', 60, 'completed', 60), // covered by orders B and C
    special('V-SPEC-04', 35, COMMISSIONERS[35 % 3].id, '2026-11-18T15:00', 90, 'completed', 90), // pushes the week over its limit
    special('V-SPEC-05', 35, COMMISSIONERS[35 % 3].id, '2026-11-20T15:00', 120, 'completed', 120),
    special('V-SPEC-06', 37, COMMISSIONERS[37 % 3].id, '2026-11-19T08:00', 60, 'completed', 60, 2), // double-up care
    special('V-SPEC-07', 43, COMMISSIONERS[43 % 3].id, '2026-11-14T09:00', 60, 'cancelled', null),
    special('V-SPEC-08', 43, COMMISSIONERS[43 % 3].id, '2026-11-21T09:00', 60, 'missed', 0),
  )
  visits.sort((a, b) => (a.scheduled_start < b.scheduled_start ? -1 : a.scheduled_start > b.scheduled_start ? 1 : a.visit_id.localeCompare(b.visit_id)))

  // ----- decide which visits are billed, skipped or duplicated -----
  const completedByPersonMonth = new Map<string, Visit[]>()
  for (const v of visits) {
    if (v.status !== 'completed') continue
    const key = `${v.person_ref}::${monthOf(v.scheduled_start)}`
    if (!completedByPersonMonth.has(key)) completedByPersonMonth.set(key, [])
    completedByPersonMonth.get(key)!.push(v)
  }

  const nonBillable = new Set<string>(['V-SPEC-01', 'V-SPEC-02', 'V-SPEC-03', 'V-SPEC-06'])
  const skipLine = new Set<string>() // delivered, authorised, never invoiced (unbilled scenario)
  const duplicateLine = new Set<string>() // visit billed twice (duplicate-line scenario)
  const duplicateVisit = new Map<string, Visit>() // extra copied visit row

  for (const month of DEMO_MONTHS) {
    // P-0004: the last visit of each month is never invoiced.
    const unbilled = completedByPersonMonth.get(`${personRef(3)}::${month}`) || []
    if (unbilled.length > 0) skipLine.add(unbilled[unbilled.length - 1].visit_id)
    // P-0016: the first visit of each month is billed on two invoice lines.
    const dup = completedByPersonMonth.get(`${personRef(15)}::${month}`) || []
    if (dup.length > 0) duplicateLine.add(dup[0].visit_id)
  }
  // P-0040: one November visit appears twice in the visits export.
  const nov40 = (completedByPersonMonth.get(`${personRef(39)}::2026-11`) || []).sort((a, b) =>
    a.scheduled_start < b.scheduled_start ? -1 : 1,
  )
  if (nov40.length > 1) {
    const original = nov40[1]
    nonBillable.add(original.visit_id)
    duplicateVisit.set(original.visit_id, { ...original })
  }

  // ----- invoices and payments, one invoice per person per month -----
  const rateFor = (i: number, comm: string) =>
    COMMISSIONERS.find(c => c.id === comm)!.ratePencePerHour + (i % 5 === 0 ? 120 : 0)

  for (let i = 0; i < DEMO_PERSON_COUNT; i++) {
    const comm = COMMISSIONERS[i % COMMISSIONERS.length]
    for (const month of DEMO_MONTHS) {
      const monthVisits = (completedByPersonMonth.get(`${personRef(i)}::${month}`) || [])
        .filter(v => !nonBillable.has(v.visit_id) && !skipLine.has(v.visit_id))
        .sort((a, b) => (a.scheduled_start < b.scheduled_start ? -1 : 1))
      if (monthVisits.length === 0) continue

      const invoiceId = `INV-${month.replace('-', '')}-${invoiceSeq(i)}`
      const periodStart = monthStartOf(month)
      const periodEnd = monthEnd(month)
      const dueDate = addDays(periodEnd, comm.paymentTermsDays)
      const rows: InvoiceLine[] = []
      let lineNo = 0

      for (const v of monthVisits) {
        const supported = visitChargePence(rateFor(i, v.commissioner_id), v.actual_minutes ?? 0)
        let billed = supported
        if (i === 7) {
          // P-0008: every line is billed 10% below the agreed rate.
          billed = supported - Math.max(25, Math.round(supported * 0.1))
        } else if (i === 11 && lineNo === 0) {
          // P-0012: the first line each month is billed 25% above supported delivery.
          billed = supported + Math.max(50, Math.round(supported * 0.25))
        }
        lineNo += 1
        rows.push({
          invoice_id: invoiceId,
          line_id: `L${lineNo}`,
          person_ref: v.person_ref,
          commissioner_id: v.commissioner_id,
          visit_id: v.visit_id,
          period_start: periodStart,
          period_end: periodEnd,
          billed_pence: billed,
          due_date: dueDate,
        })
        if (duplicateLine.has(v.visit_id)) {
          lineNo += 1
          rows.push({
            invoice_id: invoiceId,
            line_id: `L${lineNo}`,
            person_ref: v.person_ref,
            commissioner_id: v.commissioner_id,
            visit_id: v.visit_id,
            period_start: periodStart,
            period_end: periodEnd,
            billed_pence: supported,
            due_date: dueDate,
          })
        }
      }
      // November duplicate scenario only applies to November; other months for P-0016 keep the duplicate too.
      invoices.push(...rows)

      const total = rows.reduce((a, r) => a + r.billed_pence, 0)
      if (i === 23) continue // P-0024: invoice never paid (unpaid)
      const paidAmount = i === 19 ? Math.floor((total * 6) / 10) : total // P-0020: part-paid
      const paidDate = i % 2 === 0 ? dueDate : addDays(dueDate, -(i % 5))
      payments.push({
        payment_id: `PAY-${month.replace('-', '')}-${invoiceSeq(i)}`,
        invoice_id: invoiceId,
        paid_date: paidDate,
        amount_pence: paidAmount,
      })
    }
  }

  // Re-apply invoice ordering by invoice then line, payments by payment id.
  invoices.sort((a, b) => (a.invoice_id === b.invoice_id ? a.line_id.localeCompare(b.line_id) : a.invoice_id < b.invoice_id ? -1 : 1))
  payments.sort((a, b) => (a.payment_id < b.payment_id ? -1 : 1))
  // Append the copied visit row next to the original so duplicated visit IDs are visible in the export.
  for (const [afterId, copy] of duplicateVisit) {
    const idx = visits.findIndex(v => v.visit_id === afterId)
    if (idx >= 0) visits.splice(idx + 1, 0, copy)
  }
  orders.sort((a, b) => (a.order_id < b.order_id ? -1 : 1))

  return {
    orders,
    visits,
    invoices,
    payments,
    meta: {
      name: 'Willowbridge Homecare — demo (synthetic)',
      origin: 'demo',
      files: { orders: true, visits: true, invoices: true, payments: true },
      note: 'Fictional South London agency. 85 service references, 40 carers, 3 commissioner configurations, June–November 2026. All data is synthetic.',
    },
  }
}

function mkOrder(
  orderId: string,
  i: number,
  comm: string,
  start: string,
  end: string,
  weeklyMinutes: number,
  rate: number,
): Order {
  return {
    order_id: orderId,
    person_ref: `P-${pad(i + 1, 4)}`,
    commissioner_id: comm,
    start_date: start,
    end_date: end,
    weekly_minutes: weeklyMinutes,
    rate_pence_per_hour: rate,
    rule_id: 'DEMO-RATE-2026',
  }
}

function monthStartOf(month: string): string {
  return month + '-01'
}
