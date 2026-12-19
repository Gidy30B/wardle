import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyPracticeSession, practiceSummary, recordPracticeCompletion } from './practiceSession.ts'

test('records each authoritative practice session once', () => {
  const session = emptyPracticeSession('2026-12-19T10:00:00.000Z')
  const outcome = {
    sessionId: 'session-1', dailyCaseId: 'daily-1', solved: true, attempts: 2,
    completedAt: '2026-12-19T10:05:00.000Z',
  }
  const once = recordPracticeCompletion(session, outcome)
  const twice = recordPracticeCompletion(once, outcome)
  assert.equal(once.completions.length, 1)
  assert.equal(twice.completions.length, 1)
  assert.deepEqual(practiceSummary(once), { completed: 1, solved: 1, accuracy: 100, averageAttempts: 2 })
})

test('does not turn missing attempt measurements into zero', () => {
  const session = recordPracticeCompletion(emptyPracticeSession(), {
    sessionId: 'session-2', dailyCaseId: 'daily-2', solved: false, attempts: null,
    completedAt: '2026-12-19T10:05:00.000Z',
  })
  assert.equal(practiceSummary(session).averageAttempts, null)
})
