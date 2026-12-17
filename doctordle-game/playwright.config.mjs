import { defineConfig, devices } from 'playwright/test'

const SERVER_ORIGIN = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/browser',
  timeout: 15_000,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: { baseURL: SERVER_ORIGIN, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node tests/browser/start-vite.mjs',
    url: `${SERVER_ORIGIN}/fixture.html`,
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
