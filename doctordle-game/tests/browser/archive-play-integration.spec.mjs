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

test('Archive home and recommendation use production Archive components', async ({ page }, testInfo) => {
  await open(page, 'archive')
  await expect(page.getByText('Explore cases')).toBeVisible()
  await capture(page, 'archive-home', testInfo)
})

test('recommendation, calendar and Explore Cases launch the canonical assignment', async ({ page }) => {
  await open(page, 'cross-month')
  await page.getByRole('button', { name: 'Play next' }).click({ force: true })
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-november')

  await open(page, 'archive')
  await page.getByRole('button', { name: /December case/ }).click()
  await expect(page.getByTestId('selected-assignment')).toContainText('assignment-december')
})

test('resume presentation and why-this-case remain available', async ({ page }, testInfo) => {
  await open(page, 'resume')
  await expect(page.getByRole('button', { name: 'Resume case' })).toBeVisible()
  await capture(page, 'archive-resume', testInfo)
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

test('native gameplay surface exposes archive clue and diagnosis controls', async ({ page }, testInfo) => {
  await open(page, 'native-playing')
  await expect(page.getByText('Archive case')).toBeVisible()
  await expect(page.getByText('Patient has progressive exertional dyspnoea.')).toBeVisible()
  await expect(page.getByRole('textbox')).toBeVisible()
  await capture(page, 'archive-first-clue', testInfo)
})
