import { test, expect } from 'playwright/test'
import { attachBrowserDiagnostics } from './browserDiagnostics.mjs'
import { visibleCalendarMonth } from './archiveLocators.mjs'
import { installSharedBrowserApiMocks } from './browserApiMocks.mjs'

async function gotoFixture(page, scenario) {
  const errors = attachBrowserDiagnostics(page)
  await installSharedBrowserApiMocks(page)

  await page.goto(`/fixture.html?scenario=${scenario}`)
  try {
    await page.getByTestId('fixture-ready').waitFor({ state: 'attached', timeout: 3_000 })
  } catch (error) {
    throw new Error(`Fixture initialisation failed.\n${errors.join('\n') || error.message}`)
  }
  expect(errors, `Unexpected browser runtime diagnostics:\n${errors.join('\n')}`).toEqual([])
}

test('WAITING launches the selected archive assignment', async ({ page }) => { await gotoFixture(page, 'waiting'); await expect(page.getByRole('button', { name: 'Browse archive' })).toHaveCount(0); await page.getByRole('button', { name: 'Play archive case' }).click(); await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1') })
for (const [scenario, label] of [['daily-complete', 'Play next case'], ['daily-resume', 'Resume case']]) {
  test(`completed daily retains ${label} after reload`, async ({ page }) => {
    await page.route('**/api/notifications/preferences', route => route.fulfill({ json: { preferences: [] } }))
    await gotoFixture(page, scenario)
    const card = page.getByRole('region', { name: 'Daily case complete' })
    const action = card.getByRole('button', { name: label, exact: true })
    await expect(action).toBeVisible()
    await page.reload()
    await expect(card.getByText('02:00:00')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Browse archive' })).toHaveCount(0)
    await action.click()
    await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1')
  })
}
test('in-progress WAITING gameplay offers Resume case', async ({ page }) => {
  await gotoFixture(page, 'resume')
  const resumeButton = page.getByRole('button', { name: 'Resume case' })
  await expect(resumeButton).toBeVisible()
  await expect(resumeButton).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Browse archive' })).toHaveCount(0)
  await resumeButton.click()
  await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1')
})
test('cross-month recommendation launches outside the displayed month', async ({ page }) => { await gotoFixture(page, 'cross-month'); const month = visibleCalendarMonth(page); await expect(month).toHaveCount(1); await expect(month).toHaveText('December'); const card = page.getByTestId('archive-recommendation-hero'); await card.getByRole('button', { name: 'Play next' }).click(); await expect(page.getByTestId('selected-assignment')).toContainText('assignment-november') })
test('temporary availability keeps Browse archive guidance', async ({ page }) => { await gotoFixture(page, 'temporary'); await expect(page.getByRole('button', { name: 'Browse archive' })).toBeVisible() })
test('network failure exposes retry and does not launch twice', async ({ page }) => { await gotoFixture(page, 'error'); await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible(); await page.getByRole('button', { name: 'Retry' }).dblclick(); await expect(page.getByTestId('started-assignment')).toContainText('assignment-archive-1'); await expect(page.getByTestId('launch-count')).toHaveText('Launches: 1') })
test('exhausted archive offers month recovery guidance', async ({ page }) => { await gotoFixture(page, 'exhausted'); await expect(page.getByText('No playable cases this month')).toBeVisible(); await expect(page.getByRole('button', { name: 'Explore other archive months' })).toBeVisible() })
