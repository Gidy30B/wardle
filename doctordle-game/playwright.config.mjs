import { defineConfig, devices } from 'playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  timeout: 15_000,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: { trace: 'on-first-retry', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node tests/browser/start-vite.mjs',
    url: 'http://127.0.0.1:4173/fixture.html',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
      },
    },
  ],
})
