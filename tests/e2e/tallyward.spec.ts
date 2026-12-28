import { expect, test, type Page } from '@playwright/test'

// Tallyward end-to-end checks.
//
// Every test starts from a fresh browser context, so localStorage is empty and the app
// opens on the built-in demo dataset. The built-in demo's expiry dates move with the real
// calendar, so assertions on demo data use shapes (currency format, counts) rather than
// exact totals. Exact figures are asserted on the worked acceptance fixture, which is
// loaded through Import → "Load acceptance fixture + £6 receipt" (the same path a reviewer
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
  await page.locator('button.nav-item', { hasText: 'Bring in CSV exports' }).click()
  await page.getByRole('button', { name: 'Load acceptance fixture + £6 receipt' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'loaded into the workspace' })).toBeVisible()
  await page.locator('button.nav-item', { hasText: 'Where the money stands' }).click()
  await expect(page.locator('#hero-title')).toHaveText('£27.00')
}

test.describe('desktop (1365 × 860)', () => {
  test('overview: review total, category tiles, flow stages, table equivalent and a keyboard-operable branch', async ({ page }) => {
    await page.goto('/')

    // Hero amount and the three clickable category tiles
    await expect(page.locator('#hero-title')).toHaveText(GBP)
    await expect(page.getByRole('heading', { name: 'From commissioned care to cash' })).toBeVisible()
    const tiles = page.locator('section.tiles[aria-label="Review total by category"] button.tile')
    await expect(tiles).toHaveCount(3)
    for (let i = 0; i < 3; i++) {
      await expect(tiles.nth(i).locator('.tile-value')).toHaveText(GBP)
    }
    await expect(page.locator('section.tiles[aria-label="Review total by category"]')).toContainText('Issues with no reliable monetary value — never guessed')

    // Flow diagram: four stages and three branches, each with an exact amount in its accessible name
    const flow = page.locator('svg.flow')
    await expect(flow.locator('[role="button"]')).toHaveCount(7)
    for (const stage of ['Commissioned', 'Delivered', 'Invoiced', 'Received']) {
      await expect(flow.locator(`g.flow-stage[aria-label^="${stage}:"]`)).toHaveCount(1)
    }
    for (const branch of ['Not invoiced or billed short', 'Overbilling exposure', 'Overdue unpaid balances']) {
      await expect(flow.locator(`g.flow-branch[aria-label^="${branch}:"]`)).toHaveCount(1)
    }

    // Legend: every colour is paired with a label
    const legend = page.getByRole('list', { name: 'Legend' })
    await expect(legend).toContainText('Stage amount')
    await expect(legend).toContainText('Amber — unresolved difference')
    await expect(legend).toContainText('Coral — overbilling exposure')

    // Table equivalent of the flow, with the reconciliation check
    const table = page.locator('.flow-table-wrap table')
    await expect(page.locator('.flow-table-wrap summary')).toHaveText('Table equivalent of the flow')
    await expect(table.locator('tbody tr')).toHaveCount(4)
    await expect(table.locator('tfoot')).toContainText('(balanced)')
    await expect(table.locator('tfoot')).toContainText('counted once, at invoice level')

    // Focus or hover a stage → exact arithmetic in the polite live region
    await flow.locator('g.flow-stage[aria-label^="Delivered:"]').focus()
    await expect(page.locator('.flow-detail')).toContainText('of authorised care delivered at agreed rates')
    await flow.locator('g.flow-stage[aria-label^="Invoiced:"]').hover()
    await expect(page.locator('.flow-detail')).toContainText('underbilling')
    await expect(page.locator('.flow-detail')).toContainText('=')
    await expect(page.locator('.flow-detail')).toContainText('overbilling')

    // Keyboard: Enter on a branch opens the ledger filtered to that branch
    await flow.locator('g.flow-branch[aria-label^="Overbilling exposure:"]').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Discrepancies' })).toBeVisible()
    await expect(page.locator('.filters select').first()).toHaveValue('overbilling')
    await expect(page.locator('.page-head .section-sub')).toContainText('issues shown')
  })

  test('acceptance fixture: totals, overdue invoice drawer, partial settlement and confirmed recovery', async ({ page }) => {
    await loadAcceptanceFixture(page)

    // £102 supported, £85 billed, £81 received (with the £6 receipt), £27.00 requiring review
    await expect(page.locator('.demo-badge')).toHaveText(/Demo data · imported CSVs/)

    const under = tile(page, 'Not invoiced or billed short')
    await expect(under.locator('.tile-value')).toHaveText('£20.00')
    await expect(under.locator('.tile-note')).toContainText('2 open issues')
    const over = tile(page, 'Overbilling exposure')
    await expect(over.locator('.tile-value')).toHaveText('£3.00')
    await expect(over.locator('.tile-note')).toContainText('1 open issue')
    const overdue = tile(page, 'Overdue unpaid balances')
    await expect(overdue.locator('.tile-value')).toHaveText('£4.00')
    await expect(overdue.locator('.tile-note')).toContainText('1 open issue')

    const flow = page.locator('svg.flow')
    await expect(flow.locator('g.flow-stage[aria-label^="Delivered: £102.00."]')).toHaveCount(1)
    await expect(flow.locator('g.flow-stage[aria-label^="Invoiced: £85.00."]')).toHaveCount(1)
    await expect(flow.locator('g.flow-stage[aria-label^="Received: £81.00."]')).toHaveCount(1)
    await expect(page.locator('.flow-table-wrap tfoot')).toContainText(
      'Supported £102.00 − underbilling £20.00 + overbilling £3.00 = invoiced £85.00 (balanced)',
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
    const settlementList = drawer.locator('.form-card', { hasText: 'Record settlement' }).locator('.mini-list')
    await expect(settlementList).toContainText('£1.50')
    await expect(settlementList).toContainText('REM-E2E-1')
    await expect(settlementList).toContainText('Payment against overdue invoice')

    await drawer.getByRole('button', { name: 'Close investigation' }).click()
    await expect(drawer).toBeHidden()

    // Recoveries: the £1.50 against the overdue invoice is confirmed; £2.50 + £20.00 underbilling stay open
    await page.locator('button.nav-item', { hasText: 'Confirmed cash and evidence' }).click()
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
    await tile(page, 'Not invoiced or billed short').click()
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
    const preview = page.getByRole('dialog', {name:'Report preview'})
    await expect(preview).toBeVisible()
    await expect(page.locator('.drawer button').filter({hasText:'Hide printable report'})).toHaveAttribute('aria-expanded','true')
    await expect(sheet).toContainText('Evidence pack')
    await expect(sheet).toContainText('Willowbridge Homecare')
    await expect(sheet).toContainText('DEMO-CUTOFF-2026')
    await expect(sheet.locator('.report-value')).toContainText('£18.00')
    await expect(sheet).toContainText('Potential underbilling')
    // Nothing is sent from here: the report only offers the browser's own Print dialog
    await expect(preview.getByRole('button', {name:'Print / Save as PDF now'})).toBeVisible()
    await preview.getByRole('button', {name:'Close preview'}).click()
    await expect(toggle).toBeFocused()
    await toggle.click()
    await expect(preview).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('keyboard: Enter opens the drawer, Tab stays inside it, Escape closes it and focus returns', async ({ page }) => {
    await loadAcceptanceFixture(page)

    const active = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        return {
          tag: el?.tagName ?? '',
          label: (el?.getAttribute('aria-label') || el?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
          inDrawer: !!el?.closest('.drawer'),
        }
      })

    await tile(page, 'Overdue unpaid balances').click()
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

  test('funding, recoveries and import pages render; reset demo returns to the built-in data', async ({ page }) => {
    await page.goto('/')

    await page.locator('button.nav-item', { hasText: 'Orders, gaps and renewals' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Funding' })).toBeVisible()
    await expect(page.locator('.page-head .section-sub')).toContainText(/Authorised orders reviewed as of \d{1,2} \w+ \d{4}/)
    await expect(page.locator('.page')).toContainText('One issue per order')

    await page.locator('button.nav-item', { hasText: 'Confirmed cash and evidence' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Recoveries' })).toBeVisible()
    // Before any decision is recorded, open underbilling and overdue balances still show as recoverable
    await expect(recoveryTile(page, 'Still recoverable').locator('.tile-value')).toHaveText(GBP)
    await expect(recoveryTile(page, 'Still recoverable').locator('.tile-value')).not.toHaveText('£0.00')
    await expect(recoveryTile(page, 'Confirmed recoveries').locator('.tile-value')).toHaveText('£0.00')
    await expect(page.locator('.page')).toContainText('No settlements yet')

    await page.locator('button.nav-item', { hasText: 'Bring in CSV exports' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Import' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download demo CSVs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download acceptance fixture CSVs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Download extra £6 receipt' })).toBeVisible()
    await expect(page.locator('input[type="file"]')).toHaveAttribute('accept', '.csv,text/csv')

    // Load the acceptance fixture, then Reset demo: back to the built-in demo dataset
    await page.getByRole('button', { name: 'Load acceptance fixture + £6 receipt' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'loaded into the workspace' })).toBeVisible()
    await page.getByRole('button', { name: 'Reset demo' }).click()
    await expect(page.locator('.demo-badge')).toHaveText(/Demo data · Willowbridge demo/)
    await page.locator('button.nav-item', { hasText: 'Where the money stands' }).click()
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
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)

    // The sidebar is off-canvas until the menu button opens it
    const menuBtn = page.locator('.menu-btn')
    await expect(menuBtn).toBeVisible()
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.sidebar')).not.toBeInViewport()

    await menuBtn.click()
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.sidebar')).toBeInViewport()

    // Choosing a destination closes the menu and opens the ledger as stacked cards
    await page.locator('button.nav-item', { hasText: 'Every issue in the period' }).click()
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
