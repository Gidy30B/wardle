import { test, expect } from 'playwright/test'
import { installSharedBrowserApiMocks } from './browserApiMocks.mjs'

for (const state of ['active', 'waiting', 'completed']) {
  test('Play shell fits the viewport in ' + state, async ({ page }, testInfo) => {
    test.setTimeout(60000)
    await installSharedBrowserApiMocks(page)
    await page.goto('/fixture.html?scenario=layout-' + state)
    const scroll = page.locator('[data-play-scroll]')
    await expect(scroll).toBeVisible()
    const widths = testInfo.project.name === 'mobile' ? [320,360,390,412] : [768,1024,1280,1366,1440]
    for (const width of widths) {
      await page.setViewportSize({width,height:width >= 1024 ? 768 : 844})
      await expect.poll(() => scroll.evaluate(el => {
        for (let node = el; node; node = node.parentElement) {
          if (node.scrollWidth > node.clientWidth + 1) return node.tagName
        }
        return null
      })).toBeNull()
      const rank = page.locator('[data-play-rank]')
      await expect(page.locator('[data-sidebar-progress]')).toHaveCount(0)
      await expect(page.locator('[data-play-streak]')).toBeVisible({ visible: width < 1024 })
      await expect(rank).toBeVisible({ visible: width >= 1280 })
      if (width >= 1280) {
        await expect(rank.locator('b').first()).toHaveText('4')
        await expect(rank.getByText('Level 4')).toBeVisible()
      }
      const primary = page.getByRole('button', {name: /^(Start practice|Play next case|Play archive case)$/})
      await expect(primary).toHaveCount(state === 'active' ? 0 : 1)
      if (state === 'waiting') await expect(primary).toBeInViewport()
      if (state === 'completed') {
        await expect(page.locator('summary').filter({ hasText: /Review case/i })).toHaveCount(0)
        await expect(page.getByRole('button', { name: /^Review case$/i })).toHaveCount(0)
        await expect(scroll.getByText(/progressive exertional dyspnoea/i).first()).toBeVisible()
        const target = width >= 1280 ? page.locator('main aside') : scroll
        await expect(target.getByRole('button', {name: /^(Start practice|Play next case|Play archive case)$/})).toBeVisible()
        await primary.scrollIntoViewIfNeeded()
        await expect(primary).toBeInViewport()
        await scroll.evaluate(el => {el.scrollTop = el.scrollHeight})
        await expect(scroll).toBeInViewport({ratio:0.98})
        await scroll.evaluate(el => {el.scrollTop = 0})
      }
      if (width >= 1280) await expect.poll(() => page.locator('[data-play-rank] img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      await page.screenshot({path:testInfo.outputPath(state+'-'+width+'.png'),animations:'disabled'})
    }
  })
}
