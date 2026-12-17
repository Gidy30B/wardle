try {
  await import('playwright')
} catch {
  console.error('Playwright is not installed. Install with: npm install --save-dev playwright && npx playwright install chromium')
  process.exitCode = 2
}
