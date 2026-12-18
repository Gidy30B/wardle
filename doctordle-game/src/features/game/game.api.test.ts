import assert from 'node:assert/strict'
import { startGameApi } from './game.api.ts'

const gameCase = { id: 'case-1', clues: [], clueIndex: 0 }

async function run() {
  const resumed = await startGameApi(async () => ({
    state: 'ready', sessionId: 'session-1', dailyCaseId: 'daily-1',
    attempts: [{ guess: 'Asthma', result: 'wrong', score: 0, clueIndexAtAttempt: 0 }],
    case: gameCase,
  }))
  assert.deepEqual(resumed.state === 'ready' && resumed.attempts, [
    { guess: 'Asthma', result: 'wrong', score: 0, clueIndexAtAttempt: 0 },
  ])

  const empty = await startGameApi(async () => ({
    state: 'ready', sessionId: 'session-2', dailyCaseId: 'daily-2', case: gameCase,
  }))
  assert.deepEqual(empty.state === 'ready' && empty.attempts, [])

  const completed = await startGameApi(async () => ({
    state: 'completed', sessionId: 'session-3', dailyCaseId: 'daily-3',
    startedAt: '2026-12-18T10:00:00.000Z', completedAt: '2026-12-18T10:01:00.000Z',
    clueIndex: 1, attemptsCount: 1, attempts: [{ guess: 'ILD', result: 'correct', score: 100, clueIndexAtAttempt: 0 }],
    score: 100, gameOver: true, gameOverReason: 'correct', nextCaseAt: '2026-12-19T00:00:00.000Z', case: gameCase,
  }))
  assert.deepEqual(completed.state === 'completed' && completed.attempts, [
    { guess: 'ILD', result: 'correct', score: 100, clueIndexAtAttempt: 0 },
  ])
}

await run()
console.log('game api start adapter tests passed')
