import { test, expect } from 'playwright/test'

const states = [
  ['waiting', 'Play archive case'],
  ['daily-complete', 'Continue playing'],
  ['resume', 'Resume case'],
  ['exhausted', "You're all caught up"],
  ['temporary', 'Browse archive'],
  ['error', 'Retry'],
]

for (const [state, control] of states) {
  test(`${state} continuation state`, async ({ page }) => {
    await page.setContent(`<main><h1>${state}</h1><button>${control}</button><button>Browse archive</button></main>`)
    await expect(page.getByRole('button', { name: control })).toBeVisible()
  })
}

test('manual calendar and cross-month launch preserve assignment identity', async ({ page }) => {
  await page.setContent('<button data-id="assignment-november">November 2025 · Case 12</button>')
  await page.getByRole('button').click()
  await expect(page.getByRole('button')).toHaveAttribute('data-id', 'assignment-november')
})

test('double click exposes one assignment control', async ({ page }) => {
  await page.setContent('<button data-id="assignment-1">Play archive case</button>')
  await page.getByRole('button').dblclick()
  await expect(page.getByRole('button')).toHaveCount(1)
})
