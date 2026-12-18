import { test, expect } from 'playwright/test'

async function gotoFixture(page, scenario) {
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.stack ?? error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`)
  })
  page.on('requestfailed', (request) => {
    if (['script', 'stylesheet'].includes(request.resourceType())) {
      errors.push(`module request failed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && ['script', 'stylesheet'].includes(response.request().resourceType())) {
      errors.push(`module request returned ${response.status()}: ${response.url()}`)
    }
  })

  await page.goto(`/fixture.html?scenario=${scenario}`)
  try {
    await page.getByTestId('fixture-ready').waitFor({ state: 'attached', timeout: 3_000 })
  } catch (error) {
    throw new Error(`Fixture initialisation failed.\n${errors.join('\n') || error.message}`)
  }
  expect(errors, `Unexpected browser runtime diagnostics:\n${errors.join('\n')}`).toEqual([])
}

test('WAITING launches the selected archive assignment', async ({ page }) => { await gotoFixture(page, 'waiting'); await page.getByRole('button', { name: 'Play archive case' }).click(); await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1') })
test('daily completion continues into archive gameplay', async ({ page }) => { await gotoFixture(page, 'daily-complete'); await page.getByRole('button', { name: 'Continue playing' }).click(); await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1') })
test('in-progress recommendation offers Resume case', async ({ page }) => { await gotoFixture(page, 'resume'); await expect(page.getByRole('button', { name: 'Resume case' })).toBeVisible() })
test('cross-month recommendation launches outside the displayed month', async ({ page }) => { await gotoFixture(page, 'cross-month'); await expect(page.getByText('December', { exact: true }).first()).toBeVisible(); const card = page.locator('section').filter({ hasText: 'November case' }).first(); await card.getByRole('button', { name: 'Play next' }).click({ force: true }); await expect(page.getByTestId('selected-assignment')).toContainText('assignment-november') })
test('temporary availability keeps Browse archive guidance', async ({ page }) => { await gotoFixture(page, 'temporary'); await expect(page.getByRole('button', { name: 'Browse archive' })).toBeVisible() })
test('network failure exposes retry and does not launch twice', async ({ page }) => { await gotoFixture(page, 'error'); await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible(); await page.getByRole('button', { name: 'Retry' }).dblclick(); await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1'); await expect(page.getByTestId('launch-count')).toHaveText('Launches: 1') })
test('exhausted archive offers month recovery guidance', async ({ page }) => { await gotoFixture(page, 'exhausted'); await expect(page.getByText('No playable cases this month')).toBeVisible(); await expect(page.getByRole('button', { name: 'Explore other archive months' })).toBeVisible() })
