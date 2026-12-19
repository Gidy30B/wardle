import { test, expect } from 'playwright/test'
import { installSharedBrowserApiMocks } from './browserApiMocks.mjs'

const caseData = (clueIndex = 0) => ({
  id: 'case-archive-1',
  casePublicNumber: 901,
  displayLabel: 'Archive integration case',
  trackDisplayLabel: 'Archive',
  clues: [
    { id: 'clue-1', type: 'symptom', value: 'Progressive exertional dyspnoea.', order: 0 },
    { id: 'clue-2', type: 'exam', value: 'Bibasal inspiratory crackles.', order: 1 },
    { id: 'clue-3', type: 'lab', value: 'Reduced diffusion capacity.', order: 2 },
  ],
  clueIndex,
})

async function installGameplayApi(page, { resume = false } = {}) {
  let guessCount = resume ? 1 : 0
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api/, '')

    if (path === '/diagnosis-registry/dictionary') {
      return route.fulfill({ json: { version: 'browser-v1', generatedAt: new Date().toISOString(), items: [
        { id: 'dx-wrong', label: 'Asthma', aliases: [], priority: 1 },
        { id: 'dx-right', label: 'Interstitial lung disease', aliases: ['ILD'], priority: 2 },
      ] } })
    }
    if (path === '/diagnosis-registry/version') {
      return route.fulfill({ json: { version: 'browser-v1', generatedAt: new Date().toISOString(), diagnosisCount: 2, aliasCount: 1, selectionRequired: true, autocompleteEnabled: true } })
    }
    if (path === '/user/progress') {
      return route.fulfill({ json: { currentStreak: 2, bestStreak: 4, level: 2, rank: 'Learner', xpTotal: 120 } })
    }
    if (path === '/users/me/settings') {
      return route.fulfill({ json: { showTimer: false, hintsEnabled: true, autocompleteEnabled: true, difficultyPreference: 'balanced', spacedRepetitionEnabled: true, leaderboardProfilePublic: false } })
    }
    if (path === '/game/start') {
      const body = JSON.parse(request.postData() || '{}')
      expect(body.dailyCaseId).toBe('assignment-archive-1')
      return route.fulfill({ json: {
        state: 'ready', sessionId: 'session-archive-1', dailyCaseId: 'assignment-archive-1',
        startedAt: '2026-12-18T10:00:00.000Z', clueIndex: resume ? 1 : 0,
        attempts: resume ? [{ guess: 'Asthma', result: 'wrong', score: 0, clueIndexAtAttempt: 0 }] : [],
        case: caseData(resume ? 1 : 0),
      } })
    }
    if (path === '/game/guess') {
      guessCount += 1
      const body = JSON.parse(request.postData() || '{}')
      expect(body.sessionId).toBe('session-archive-1')
      const correct = body.diagnosisRegistryId === 'dx-right'
      return route.fulfill({ json: {
        result: correct ? 'correct' : 'wrong', score: correct ? 100 : 0, isTerminalCorrect: correct,
        attemptsCount: guessCount, clueIndex: correct ? 1 : 1, gameOver: correct,
        gameOverReason: correct ? 'correct' : null, completedAt: correct ? '2026-12-18T10:01:00.000Z' : null,
        case: caseData(1), explanation: correct ? { summary: 'The pattern supports interstitial lung disease.' } : null,
      } })
    }
    return route.fulfill({ json: {} })
  })
  await installSharedBrowserApiMocks(page)
}

test('native engine submits an incorrect diagnosis, advances the clue, then completes', async ({ page }) => {
  await installGameplayApi(page)
  await page.goto('/fixture.html?scenario=native-engine')
  const input = page.getByPlaceholder('Type your diagnosis...')
  await expect(input).toBeVisible()
  await expect(page.getByText('Progressive exertional dyspnoea.')).toBeVisible()
  await expect(page.getByText('Bibasal inspiratory crackles.')).toBeHidden()
  await input.fill('Asthma')
  await page.getByRole('button', { name: 'Asthma' }).click()
  await input.press('Enter')
  await expect(page.getByTestId('engine-attempt-count')).toHaveText('1')
  await expect(page.getByTestId('engine-clue-index')).toHaveText('1')
  await expect(page.getByText('Incorrect')).toBeVisible()
  await expect(page.getByText('Bibasal inspiratory crackles.')).toBeVisible()
  await expect(page.getByText('Reduced diffusion capacity.')).toBeHidden()

  await input.fill('Interstitial')
  await page.getByRole('button', { name: 'Interstitial lung disease' }).click()
  await input.press('Enter')
  await expect(page.getByTestId('engine-attempt-count')).toHaveText('2')
  const attemptHistory = page.getByText('Your guesses').locator('..')
  await expect(attemptHistory.getByText('Interstitial lung disease')).toBeVisible()
  await expect(attemptHistory.getByText('Correct', { exact: true })).toBeVisible()
  const resultModal = page.locator('div.fixed.z-50').filter({ has: page.getByRole('button', { name: 'Close result summary' }) })
  await expect(resultModal).toBeVisible()
  await expect(resultModal.getByText('Sharp Clinical Eye')).toBeVisible()
  await expect(resultModal.getByText('Diagnosed in 2 clues')).toBeVisible()
  await expect(resultModal.getByText('100')).toBeVisible()
  await expect(resultModal.getByRole('button', { name: 'Learning Notes' })).toBeVisible()
  await expect(resultModal.getByRole('button', { name: 'Close result summary' })).toBeVisible()
  // Click the exposed backdrop. The result card covers the button centre.
  await resultModal.getByRole('button', { name: 'Close result summary' }).click({ position: { x: 6, y: 6 } })
  await expect(resultModal).toBeHidden()
})

test('native engine resumes the same assignment at its persisted clue position', async ({ page }) => {
  await installGameplayApi(page, { resume: true })
  await page.goto('/fixture.html?scenario=native-engine-resume')
  await expect(page.getByTestId('engine-session')).toHaveText('session-archive-1')
  await expect(page.getByTestId('engine-assignment')).toHaveText('case-archive-1')
  await expect(page.getByTestId('engine-clue-index')).toHaveText('1')
  await expect(page.getByTestId('engine-attempt-count')).toHaveText('1')
  await expect(page.getByText('Asthma')).toBeVisible()
  await expect(page.getByText('Bibasal inspiratory crackles.')).toBeVisible()
})
