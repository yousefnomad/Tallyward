import { expect, test, type Page } from '@playwright/test'

import { resolve, sep } from 'node:path'

// Run the same checks against the release bundle without a dev server.
// Only built assets can be served. No remote requests are needed.
test.beforeEach(async ({ page }) => {
  if (!process.env.TALLYWARD_DIST) return
  const root = resolve('dist')
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const path = resolve(root, url.pathname.slice(1) || 'index.html')
    if (url.origin !== 'http://tallyward.test' || !path.startsWith(root + sep)) return route.abort()
    await route.fulfill({ path })
  })
})

// Tallyward end-to-end checks.
//
// Every test starts from a fresh browser context, so localStorage is empty and the app
// opens on the built-in demo dataset. The built-in demo's expiry dates move with the real
// calendar, so assertions on demo data use shapes (currency format, counts) rather than
// exact totals. Exact figures are asserted on the worked acceptance fixture, which is
// loaded through Import → "Load sample with £6 receipt" (the same path a reviewer
// uses). That fixture assumes the review date is past 30 November 2026.

const GBP = /^£[\d,]+\.\d{2}$/

/** A clickable category tile on Overview (underbilling, overbilling or overdue), found by its label. */
function tile(page: Page, label: string) {
  return page
    .locator('section.tiles[aria-label="Review total by category"] button.tile')
    .filter({ has: page.locator('.tile-label', { hasText: label }) })
}

/** A summary tile on the Recoveries page, found by its label. */
function recoveryTile(page: Page, label: string) {
  return page
    .locator('.tiles[aria-label="Recovery summary"] .tile')
    .filter({ has: page.locator('.tile-label', { hasText: label }) })
}

/** Import the acceptance fixture plus its extra £6 receipt, then return to Overview. */
async function loadAcceptanceFixture(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await page.getByRole('button', { name: 'Load sample with £6 receipt' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'loaded into the workspace' })).toBeVisible()
  await page.locator('button.nav-item', { hasText: 'Overview' }).click()
  await expect(page.locator('#hero-title')).toHaveText('£27.00')
}

test.describe('desktop (1365 × 860)', () => {
  test('overview: amount, four stages, table reconciliation and keyboard access to issues', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('#hero-title')).toHaveText(GBP)
    await expect(page.getByRole('heading', { name: 'Care to cash' })).toBeVisible()
    const tiles = page.locator('.review-summary button.tile')
    await expect(tiles).toHaveCount(3)
    for (const button of await tiles.all()) await expect(button.locator('.tile-value')).toHaveText(GBP)
    const flow = page.locator('.flow')
    await expect(flow.locator('button.flow-stage')).toHaveCount(4)
    for (const stage of ['Commissioned', 'Delivered', 'Invoiced', 'Received']) {
      const button = flow.getByRole('button', { name: new RegExp('^' + stage + ': £') })
      await expect(button).toBeVisible()
      await expect(button.locator('strong')).toHaveText(GBP)
    }
    await flow.getByRole('button', { name: /^Delivered:/ }).focus()
    await expect(page.locator('.flow-detail')).toContainText('of authorised care delivered at agreed rates')
    await flow.getByRole('button', { name: /^Invoiced:/ }).hover()
    await expect(page.locator('.flow-detail')).toContainText('underbilling')
    await expect(page.locator('.flow-detail')).toContainText('overbilling')
    await page.getByRole('button', { name: 'Table', exact: true }).click()
    await expect(page.locator('.flow-table-wrap tbody tr')).toHaveCount(4)
    await expect(page.locator('.flow-table-wrap tfoot')).toContainText('Billing balances.')
    await expect(page.locator('.flow-table-wrap tfoot')).toContainText('counted once per invoice')
    await page.getByRole('button', { name: 'Flow', exact: true }).click()
    await expect(flow).toBeVisible()
    await tile(page, 'Overbilling').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Discrepancies' })).toBeVisible()
    await expect(page.locator('.filters select').first()).toHaveValue('overbilling')
    await expect(page.locator('.page-head .section-sub')).toContainText('issues shown')
  })

  test('acceptance fixture: totals, overdue invoice drawer, partial settlement and confirmed recovery', async ({
    page,
  }) => {
    await loadAcceptanceFixture(page)

    // £102 supported, £85 billed, £81 received (with the £6 receipt), £27.00 requiring review
    await expect(page.locator('.agency-name')).toContainText('Imported records')

    const under = tile(page, 'Underbilling')
    await expect(under.locator('.tile-value')).toHaveText('£20.00')
    await expect(under.locator('.tile-note')).toContainText('2 open issues')
    const over = tile(page, 'Overbilling')
    await expect(over.locator('.tile-value')).toHaveText('£3.00')
    await expect(over.locator('.tile-note')).toContainText('1 open issue')
    const overdue = tile(page, 'Overdue balances')
    await expect(overdue.locator('.tile-value')).toHaveText('£4.00')
    await expect(overdue.locator('.tile-note')).toContainText('1 open issue')

    const flow = page.locator('.flow')
    await expect(flow.locator('button.flow-stage[aria-label^="Delivered: £102.00."]')).toHaveCount(1)
    await expect(flow.locator('button.flow-stage[aria-label^="Invoiced: £85.00."]')).toHaveCount(1)
    await expect(flow.locator('button.flow-stage[aria-label^="Received: £81.00."]')).toHaveCount(1)
    await page.getByRole('button', { name: 'Table', exact: true }).click()
    await expect(page.locator('.flow-table-wrap tbody')).toContainText(
      'Supported £102.00 − underbilling £20.00 + overbilling £3.00 = invoiced £85.00',
    )

    // The £10 unpaid balance is counted once: £6 was received against INV-ACC-04, leaving £4.00 overdue
    await overdue.click()
    await expect(page.locator('.page-head .section-sub')).toContainText('1 of 5 issues shown')
    const row = page.locator('.ledger tbody tr').first()
    await expect(row).toContainText('INV-ACC-04')
    await expect(row).toContainText('£4.00')
    await row.locator('.row-btn').click()

    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer).toContainText('INV-ACC-04')
    await expect(drawer.getByRole('heading', { name: 'Exact calculation' })).toBeVisible()
    await expect(drawer.getByRole('heading', { name: 'Rule version used' })).toBeVisible()

    // Record a partial settlement: £1.50 of the remaining £4.00, with an evidence reference
    await drawer.locator('input[placeholder="6.00"]').fill('1.50')
    await drawer.locator('input[placeholder^="Remittance"]').fill('REM-E2E-1')
    await drawer.getByRole('button', { name: 'Record cash' }).click()
    await expect(drawer.getByRole('status')).toContainText('Settlement recorded')
    await expect(drawer.locator('.facts')).toContainText('Partially recovered')
    const settlementList = drawer
      .locator('.form-card', { hasText: 'Record settlement' })
      .locator('.mini-list')
    await expect(settlementList).toContainText('£1.50')
    await expect(settlementList).toContainText('REM-E2E-1')
    await expect(settlementList).toContainText('Payment against overdue invoice')

    await drawer.getByRole('button', { name: 'Close investigation' }).click()
    await expect(drawer).toBeHidden()

    // Recoveries: the £1.50 against the overdue invoice is confirmed; £2.50 + £20.00 underbilling stay open
    await page.locator('button.nav-item', { hasText: 'Recoveries' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Recoveries' })).toBeVisible()
    await expect(recoveryTile(page, 'Confirmed recoveries').locator('.tile-value')).toHaveText('£1.50')
    await expect(recoveryTile(page, 'Cash received earlier').locator('.tile-value')).toHaveText('£0.00')
    await expect(recoveryTile(page, 'Still recoverable').locator('.tile-value')).toHaveText('£22.50')
    await expect(recoveryTile(page, 'Issues with settlement activity').locator('.tile-value')).toHaveText('1')
    await expect(page.locator('.data-table')).toContainText('INV-ACC-04')
    await expect(page.locator('.data-table')).toContainText('REM-E2E-1')
  })

  test('printable report sheet opens inside the drawer and hides again', async ({ page }) => {
    await loadAcceptanceFixture(page)

    // Underbilling: V02 (£18.00, never invoiced) and V03 (£2.00, billed short)
    await tile(page, 'Underbilling').click()
    await expect(page.locator('.page-head .section-sub')).toContainText('2 of 5 issues shown')
    await page.locator('.ledger tbody tr:first-child .row-btn').click()

    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    const toggle = drawer.getByRole('button', { name: 'Prepare printable report' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('article.report-sheet')).toBeHidden()

    await toggle.click()
    const sheet = page.locator('article.report-sheet')
    await expect(sheet).toBeVisible()
    const preview = page.getByRole('dialog', { name: 'Report preview' })
    await expect(preview).toBeVisible()
    await expect(page.locator('.drawer button').filter({ hasText: 'Hide printable report' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(sheet).toContainText('Evidence pack')
    await expect(sheet).toContainText('Willowbridge Homecare')
    await expect(sheet).toContainText('DEMO-CUTOFF-2026')
    await expect(sheet.locator('.report-value')).toContainText('£18.00')
    await expect(sheet).toContainText('Potential underbilling')
    // Nothing is sent from here: the report only offers the browser's own Print dialog
    await expect(preview.getByRole('button', { name: 'Print / Save as PDF now' })).toBeVisible()
    await preview.getByRole('button', { name: 'Close preview' }).click()
    await expect(toggle).toBeFocused()
    await toggle.click()
    await expect(preview).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('keyboard: Enter opens the drawer, Tab stays inside it, Escape closes it and focus returns', async ({
    page,
  }) => {
    await loadAcceptanceFixture(page)

    const active = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        return {
          tag: el?.tagName ?? '',
          label: (el?.getAttribute('aria-label') || el?.textContent || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 60),
          inDrawer: !!el?.closest('.drawer'),
        }
      })

    await tile(page, 'Overdue balances').click()
    const rowBtn = page.locator('.ledger tbody tr:first-child .row-btn')
    await rowBtn.focus()
    await expect(rowBtn).toBeFocused()
    await page.keyboard.press('Enter')

    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    // Focus moves into the drawer when it opens
    await expect.poll(async () => (await active()).tag).toBe('ASIDE')
    expect((await active()).inDrawer).toBe(true)

    // Tab moves to the first control (Close)
    await page.keyboard.press('Tab')
    expect(await active()).toMatchObject({ inDrawer: true, label: 'Close investigation' })

    // Shift+Tab from the first control wraps to the last one instead of leaving the drawer
    await page.keyboard.press('Shift+Tab')
    const wrapped = await active()
    expect(wrapped.inDrawer).toBe(true)
    expect(wrapped.label).not.toBe('Close investigation')

    // Tab from the last control wraps back to the first
    await page.keyboard.press('Tab')
    expect(await active()).toMatchObject({ inDrawer: true, label: 'Close investigation' })

    // Escape closes the drawer and focus returns to the control that opened it
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(rowBtn).toBeFocused()
  })

  test('funding, recoveries and import pages render; reset demo returns to the built-in data', async ({
    page,
  }) => {
    await page.goto('/')

    await page.locator('button.nav-item', { hasText: 'Funding' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Funding' })).toBeVisible()
    await expect(page.locator('.page-head .section-sub')).toContainText(
      /Authorised orders reviewed as of \d{1,2} \w+ \d{4}/,
    )
    await expect(page.locator('.page')).toContainText('Each order appears once')

    await page.locator('button.nav-item', { hasText: 'Recoveries' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Recoveries' })).toBeVisible()
    // Before any decision is recorded, open underbilling and overdue balances still show as recoverable
    await expect(recoveryTile(page, 'Still recoverable').locator('.tile-value')).toHaveText(GBP)
    await expect(recoveryTile(page, 'Still recoverable').locator('.tile-value')).not.toHaveText('£0.00')
    await expect(recoveryTile(page, 'Confirmed recoveries').locator('.tile-value')).toHaveText('£0.00')
    await expect(page.locator('.page')).toContainText('No settlements yet')

    await page.getByRole('button', { name: 'Import CSV' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Import' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download demo CSVs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download small sample CSVs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download extra £6 receipt' })).toBeVisible()
    await expect(page.locator('input[type="file"]')).toHaveAttribute('accept', '.csv,text/csv')

    // Load the acceptance fixture, then Reset demo: back to the built-in demo dataset
    await page.getByRole('button', { name: 'Load sample with £6 receipt' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'loaded into the workspace' })).toBeVisible()
    await page.locator('.agency-trigger').click()
    await page.locator('.agency-pop button').click()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.locator('.agency-name')).toContainText('Imported records')
    await page.locator('.agency-trigger').click()
    await page.locator('.agency-pop button').click()
    await page.locator('.reset-dialog .btn-primary').click()
    await expect(page.locator('.agency-name')).toContainText('Willowbridge Homecare')
    await page.locator('button.nav-item', { hasText: 'Overview' }).click()
    await expect(page.locator('#hero-title')).toHaveText(GBP)
    await expect(page.locator('#hero-title')).not.toHaveText('£27.00')
  })
})

test.describe('phone (390 × 844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('menu, ledger cards and a full-screen drawer', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#hero-title')).toHaveText(GBP)

    // Stacked layout with no sideways page scroll
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)

    // The navigation is hidden until the menu button opens it
    const menuBtn = page.locator('.menu-btn')
    await expect(menuBtn).toBeVisible()
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.sidebar')).not.toBeInViewport()

    await menuBtn.click()
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.sidebar')).toBeInViewport()

    // Choosing a destination closes the menu and opens the ledger as stacked cards
    await page.locator('button.nav-item', { hasText: 'Discrepancies' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Discrepancies' })).toBeVisible()
    await expect(page.locator('.sidebar')).not.toBeInViewport()
    const firstRow = page.locator('.ledger tbody tr').first()
    await expect(firstRow).toBeVisible()
    await expect(firstRow.locator('.row-btn')).toBeVisible()

    // Opening a row gives a full-screen drawer with a readable calculation
    await firstRow.locator('.row-btn').click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole('heading', { name: 'Exact calculation' })).toBeVisible()
    await expect.poll(async () => Math.round((await drawer.boundingBox())?.x ?? -1)).toBe(0)
    const box = await drawer.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThanOrEqual(389)
    expect(Math.round(box!.x)).toBe(0)

    // The drawer traps focus on a phone too, and Escape closes it
    await page.keyboard.press('Tab')
    const focusInDrawer = await page.evaluate(() => !!document.activeElement?.closest('.drawer'))
    expect(focusInDrawer).toBe(true)

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(firstRow.locator('.row-btn')).toBeFocused()
  })
})

test('all destinations fit on small phones, tablets and desktops', async ({ page }) => {
  await page.goto('/')
  const checkWidth = async (width: number, view: string) => {
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect.soft(extra, view + ' at ' + width).toBeLessThanOrEqual(0)
  }
  for (const width of [320, 390, 768, 940, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await page.getByRole('button', { name: 'Tallyward home' }).click()
    await checkWidth(width, 'overview')
    await page.getByRole('button', { name: 'Table', exact: true }).click()
    await checkWidth(width, 'table')
    await page.getByRole('button', { name: 'Flow', exact: true }).click()
    for (const label of ['Discrepancies', 'Funding', 'Recoveries', 'Import']) {
      if (label === 'Import') await page.getByRole('button', { name: 'Import CSV' }).click()
      else {
        if (await page.locator('.menu-btn').isVisible()) await page.locator('.menu-btn').click()
        await page.locator('.nav-item', { hasText: label }).click()
      }
      await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible()
      await checkWidth(width, label)
      if (label === 'Funding' && width <= 390) {
        const order = page.locator('.funding-list button').first()
        await order.click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(order).toBeFocused()
      }
    }
  }
})

test('overview: filter periods and commissioners, open an issue and return to its row', async ({ page }) => {
  await page.goto('/')
  const payer = page.getByRole('combobox', { name: 'Commissioner' })
  const period = page.getByRole('combobox', { name: 'Period' })
  const initialTotal = await page.locator('#hero-title').textContent()
  await period.selectOption('all')
  await payer.selectOption({ index: 1 })
  await expect(page.locator('#hero-title')).not.toHaveText(initialTotal!)
  await page.reload()
  await expect(period).toHaveValue('all')
  await expect(payer).not.toHaveValue('all')
  const row = page.locator('.issue-entry').first()
  await row.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
})

test('a single orders file does not turn missing checks into zeroes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const csv =
    'order_id,person_ref,commissioner_id,start_date,end_date,weekly_minutes,rate_pence_per_hour,rule_id\nORD-ACC-01,P-AC01,CRY,2026-11-01,2026-12-31,2400,2400,DEMO-RATE-2026\n'
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'orders.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByRole('button', { name: /Confirm mapping and import/ }).click()
  await page.getByRole('button', { name: 'Go to overview' }).click()
  await expect(page.locator('#hero-title')).toHaveText('Incomplete')
  await expect(page.locator('.overview .banner')).toContainText('visits, invoices, payments')
  await expect(page.locator('.flow-stage:disabled')).toHaveCount(4)
  await expect(tile(page, 'Overdue balances')).toBeDisabled()
  await expect(page.locator('.cash')).not.toContainText('£0.00')
})
