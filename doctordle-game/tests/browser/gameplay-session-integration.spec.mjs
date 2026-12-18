import { test, expect } from 'playwright/test'

const caseData = (clueIndex = 0) => ({
  id: 'case-archive-1',
  casePublicNumber: 901,
  displayLabel: 'Archive integration case',
  trackDisplayLabel: 'Archive',
  clues: [
    { id: 'clue-1', type: 'symptom', value: 'Progressive exertional dyspnoea.', order: 1 },
    { id: 'clue-2', type: 'exam', value: 'Bibasal inspiratory crackles.', order: 2 },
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
      return route.fulfill({ json: {
        state: 'ready', sessionId: 'session-archive-1', dailyCaseId: 'assignment-archive-1',
        startedAt: '2026-12-18T10:00:00.000Z', clueIndex: resume ? 1 : 0, case: caseData(resume ? 1 : 0),
      } })
    }
    if (path === '/game/guess') {
      guessCount += 1
      const body = JSON.parse(request.postData() || '{}')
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
}

test('native engine submits an incorrect diagnosis, advances the clue, then completes', async ({ page }) => {
  await installGameplayApi(page)
  await page.goto('/fixture.html?scenario=native-engine')
  const input = page.getByPlaceholder('Type your diagnosis...')
  await expect(input).toBeVisible()
  await input.fill('Asthma')
  await page.getByRole('button', { name: 'Asthma' }).click()
  await input.press('Enter')
  await expect(page.getByTestId('engine-attempt-count')).toHaveText('1')
  await expect(page.getByText('Incorrect')).toBeVisible()
  await expect(page.getByText('Bibasal inspiratory crackles.')).toBeVisible()

  await input.fill('Interstitial')
  await page.getByRole('button', { name: 'Interstitial lung disease' }).click()
  await input.press('Enter')
  await expect(page.getByText('Case complete')).toBeVisible()
  await expect(page.getByText('The pattern supports interstitial lung disease.')).toBeVisible()
})

test('native engine resumes the same assignment at its persisted clue position', async ({ page }) => {
  await installGameplayApi(page, { resume: true })
  await page.goto('/fixture.html?scenario=native-engine-resume')
  await expect(page.getByTestId('engine-session')).toHaveText('session-archive-1')
  await expect(page.getByTestId('engine-assignment')).toHaveText('case-archive-1')
  await expect(page.getByTestId('engine-clue-index')).toHaveText('1')
  await expect(page.getByText('Bibasal inspiratory crackles.')).toBeVisible()
})
