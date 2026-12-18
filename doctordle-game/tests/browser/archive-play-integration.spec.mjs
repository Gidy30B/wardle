import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { test, expect } from 'playwright/test'
import { attachBrowserDiagnostics } from './browserDiagnostics.mjs'

const visualDirectory = path.resolve(process.cwd(), 'test-results', 'visual-review')

async function capture(page, name, testInfo) {
  await mkdir(visualDirectory, { recursive: true })
  await page.screenshot({
    path: path.join(visualDirectory, `${testInfo.project.name}-${name}.png`),
    fullPage: true,
    animations: 'disabled',
  })
}

async function open(page, scenario) {
  const errors = attachBrowserDiagnostics(page)
  await page.goto(`/fixture.html?scenario=${scenario}`)
  await expect(page.getByTestId('fixture-ready')).toBeAttached()
  expect(errors, `Unexpected browser runtime diagnostics:\n${errors.join('\n')}`).toEqual([])
}

async function assertProductionStyling(page) {
  await page.evaluate(() => document.fonts?.ready)
  await expect(page.locator('#archive-calendar')).toBeVisible()
  const styles = await page.locator('#archive-calendar').evaluate((element) => {
    const calendar = element.querySelector('.grid.grid-cols-7')
    const recommendation = document.querySelector('section button[aria-label*="Play next case"], section button')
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
  await capture(page, 'archive-recommendation', testInfo)
  await page.getByText('Why this case?').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await capture(page, 'archive-why-this-case', testInfo)
  await page.keyboard.press('Escape')
  await page.locator('details').filter({ hasText: 'Explore cases' }).locator('summary').click()
  await capture(page, 'archive-explore-expanded', testInfo)
  await capture(page, 'archive-calendar', testInfo)
})

test('calendar date detail launches the canonical assignment', async ({ page }) => {
  await open(page, 'cross-month')
  await open(page, 'archive')
  const dateTile = page.locator('button[data-archive-tile-state="available"]:visible')
  await expect(dateTile).toHaveCount(1)
  await dateTile.click()
  const dateAssignment = page.getByRole('button', { name: /December case.*Play/ })
  await expect(dateAssignment).toBeVisible()
  await dateAssignment.click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-december')
})

test('recommendation and Explore Cases launch their intended assignments', async ({ page }) => {
  await open(page, 'cross-month')
  await page.getByRole('button', { name: 'Play next' }).click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-november')

  await open(page, 'archive')
  const explore = page.locator('details').filter({ hasText: 'Explore cases' })
  await explore.locator('summary').click()
  const exploreAssignment = explore.getByRole('button', { name: /December case.*Play/ })
  await expect(exploreAssignment).toBeVisible()
  await exploreAssignment.click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-december')
})

test('resume presentation and why-this-case remain available', async ({ page }, testInfo) => {
  await open(page, 'resume')
  await expect(page.getByRole('button', { name: 'Resume case' })).toBeVisible()
  await capture(page, 'daily-waiting-resume', testInfo)
  await open(page, 'archive-resume-card')
  await expect(page.getByRole('button', { name: 'Resume case' })).toBeVisible()
  await capture(page, 'archive-resume-card', testInfo)
})

test('more than thirty Explore Cases results remain incrementally accessible', async ({ page }) => {
  await open(page, 'many-cases')
  const explore = page.locator('details').filter({ hasText: 'Explore cases' })
  await explore.locator('summary').click()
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
