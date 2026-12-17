import { defineConfig, devices } from 'playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  timeout: 15_000,
  workers: 1,
  use: { trace: 'on-first-retry', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
  ],
})
