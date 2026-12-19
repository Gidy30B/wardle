import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { test, expect } from 'playwright/test'
import { attachBrowserDiagnostics } from './browserDiagnostics.mjs'
import { visibleCalendarMonth } from './archiveLocators.mjs'
import { installSharedBrowserApiMocks } from './browserApiMocks.mjs'

const visualDirectory = path.resolve(process.cwd(), 'test-results', 'visual-review')

async function capture(page, name, testInfo, locator = null) {
  await mkdir(visualDirectory, { recursive: true })
  const target = locator ?? page
  await target.screenshot({
    path: path.join(visualDirectory, `${testInfo.project.name}-${name}.png`),
    fullPage: true,
    animations: 'disabled',
  })
}

async function open(page, scenario) {
  const errors = attachBrowserDiagnostics(page)
  await installSharedBrowserApiMocks(page)
  await page.goto(`/fixture.html?scenario=${scenario}`)
  await expect(page.getByTestId('fixture-ready')).toBeAttached()
  expect(errors, `Unexpected browser runtime diagnostics:\n${errors.join('\n')}`).toEqual([])
}

async function assertProductionStyling(page) {
  await page.evaluate(() => document.fonts?.ready)
  await expect(page.locator('#archive-calendar')).toBeVisible()
  const visibleCalendar = page.locator('#archive-calendar .grid.grid-cols-7:visible')
  await expect(visibleCalendar).toHaveCount(1)
  const styles = await visibleCalendar.evaluate((calendar) => {
    const recommendation = document.querySelector('section button')
    return {
      calendarDisplay: calendar ? getComputedStyle(calendar).display : '',
      calendarColumns: calendar ? getComputedStyle(calendar).gridTemplateColumns.split(' ').length : 0,
      recommendationPadding: recommendation ? getComputedStyle(recommendation).padding : '',
    }
  })
  expect(styles.calendarDisplay).toBe('grid')
  expect(styles.calendarColumns).toBe(7)
  expect(styles.recommendationPadding).not.toBe('0px')
  const progress = page.getByLabel('Archive progress')
  await expect(progress).toBeVisible()
  const progressStyles = await progress.evaluate((element) => ({
    display: getComputedStyle(element).display,
    columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
  }))
  expect(progressStyles.display).toBe('grid')
  expect(progressStyles.columns).toBeGreaterThanOrEqual(2)
}

test('Archive home and recommendation use production Archive components', async ({ page }, testInfo) => {
  await open(page, 'archive')
  await expect(page.getByText('Explore cases')).toBeVisible()
  await expect(page.getByText('Recommended for you')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play next case' })).toBeVisible()
  await expect(page.getByText('Why this case?')).toBeVisible()
  await assertProductionStyling(page)
  await capture(page, 'archive-home', testInfo)
  const hero = page.getByTestId('archive-recommendation-hero')
  await capture(page, 'archive-recommendation', testInfo, hero)
  const whyButton = hero.getByRole('button', { name: 'Why this case?' })
  await whyButton.click()
  const dialog = page.getByRole('dialog', { name: 'Why this case' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('available case')
  await capture(page, 'archive-why-this-case', testInfo, dialog)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(whyButton).toBeFocused()
  const dateTile = page.locator('#archive-calendar button[data-archive-tile-state="available"]:visible')
  await expect(dateTile).toHaveCount(1)
  await dateTile.click()
  await capture(page, 'archive-calendar', testInfo, page.locator('#archive-calendar'))
  const dateDialog = page.getByRole('dialog').filter({ hasText: 'December' })
  if (await dateDialog.isVisible()) {
    await dateDialog.getByRole('button', { name: 'Close date detail' }).click()
    await expect(dateDialog).toBeHidden()
  }
  const explore = page.locator('details').filter({ hasText: 'Explore cases' })
  await expect(explore).toHaveAttribute('open', '')
  await capture(page, 'archive-explore-expanded', testInfo, explore)
})

test('calendar date detail launches the canonical assignment', async ({ page }) => {
  await open(page, 'cross-month')
  const dateTile = page.locator('#archive-calendar button[data-archive-tile-state="available"]:visible')
  await expect(dateTile).toHaveCount(1)
  await dateTile.click()
  const isDesktop = await page.evaluate(() => window.innerWidth >= 640)
  const dateAssignment = isDesktop
    ? page.locator('#archive-calendar section:visible').filter({ hasText: 'December case' }).getByRole('button', { name: 'Play' })
    : page.getByRole('dialog').getByRole('button', { name: /December case.*Play case/ })
  await expect(dateAssignment).toHaveCount(1)
  await dateAssignment.click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-december')
})

test('recommendation and Explore Cases launch their intended assignments', async ({ page }) => {
  await open(page, 'cross-month')
  await page.getByRole('button', { name: 'Play next' }).click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-november')

  await open(page, 'archive')
  const month = visibleCalendarMonth(page)
  await expect(month).toHaveCount(1)
  await expect(month).toHaveText('December')
  const explore = page.locator('details').filter({ hasText: 'Explore cases' })
  await expect(explore).toHaveAttribute('open', '')
  const exploreAssignment = explore.getByRole('button', { name: /December case.*Play/ })
  await expect(exploreAssignment).toBeVisible()
  await exploreAssignment.click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-december')
})

test('resume presentation and why-this-case remain available', async ({ page }, testInfo) => {
  await open(page, 'resume')
  await expect(page.locator('section').filter({ hasText: 'Resume case' }).getByRole('button', { name: 'Resume case' })).toBeVisible()
  await capture(page, 'daily-waiting-resume', testInfo)
  await open(page, 'archive-resume-card')
  const resumeHero = page.getByTestId('archive-recommendation-hero')
  await expect(resumeHero.getByRole('button', { name: 'Resume case' })).toBeVisible()
  await capture(page, 'archive-resume-card', testInfo, resumeHero)
})

test('more than thirty Explore Cases results remain incrementally accessible', async ({ page }) => {
  await open(page, 'many-cases')
  const explore = page.locator('details').filter({ hasText: 'Explore cases' })
  await expect(explore).toHaveAttribute('open', '')
  await expect(explore.getByText('8 of 36')).toBeVisible()
  let previous = 8
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const more = explore.getByRole('button', { name: /Show more cases/ })
    if (!(await more.isVisible())) break
    await more.click()
    const count = Math.min(36, previous + 8)
    await expect(explore.getByText(new RegExp(`${count} of 36`))).toBeVisible()
    previous = count
  }
  await expect(explore.getByText('36 of 36')).toBeVisible()
  await expect(explore.getByText('Case 36', { exact: true })).toBeVisible()
})

test('V2 disabled restores the legacy archive presentation', async ({ page }) => {
  await open(page, 'legacy')
  await expect(page.getByText('Continue Archive')).toBeVisible()
  await expect(page.getByText('Explore cases')).toHaveCount(0)
})

test('legacy empty state remains explicit when no continuation exists', async ({ page }) => {
  await open(page, 'legacy-empty')
  await expect(page.getByText('No more playable cases in this month')).toBeVisible()
  await expect(page.getByText('Explore cases')).toHaveCount(0)
})

test('native gameplay surface exposes archive clue and diagnosis controls', async ({ page }, testInfo) => {
  await open(page, 'native-playing')
  await expect(page.getByText('Archive case')).toBeVisible()
  await expect(page.getByText('Patient has progressive exertional dyspnoea.')).toBeVisible()
  await expect(page.getByRole('textbox')).toBeVisible()
  await capture(page, 'archive-first-clue', testInfo)
})

test('calendar stays navigable through pending, empty and cached months', async ({ page }) => {
  await open(page, 'month-switch')
  const calendar = page.locator('#archive-calendar')
  const previous = calendar.getByRole('button', { name: 'Previous archive month' })
  const next = calendar.getByRole('button', { name: 'Next archive month' })
  const available = calendar.locator('button[data-archive-tile-state="available"]:visible')
  await expect(available).toHaveCount(1)
  await previous.click()
  await expect(calendar).toHaveAttribute('aria-busy', 'true')
  await expect(visibleCalendarMonth(page, 'November')).toBeVisible()
  await expect(page.getByText('Loading archive', { exact: true })).toHaveCount(0)
  await expect(available).toHaveCount(0)
  await expect(page.getByTestId('archive-recommendation-hero')).toBeVisible()
  await previous.click()
  await expect(visibleCalendarMonth(page, 'October')).toBeVisible()
  await expect(page.getByText('No playable cases this month', { exact: true })).toBeVisible()
  await next.click()
  await next.click()
  await expect(visibleCalendarMonth(page, 'December')).toBeVisible()
  await expect(calendar).toHaveAttribute('aria-busy', 'false')
  await expect(available).toHaveCount(1)
})
