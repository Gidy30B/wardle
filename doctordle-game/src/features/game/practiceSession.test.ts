import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyPracticeSession, practiceSummary, recordPracticeCompletion, touchPracticeSession, PRACTICE_SESSION_TTL_MS } from './practiceSession.ts'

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

test('expires completion and goal activity at the inactivity boundary', () => {
  const started = '2026-12-19T10:00:00.000Z'
  const session = emptyPracticeSession('user-1', started)
  const atThirty = touchPracticeSession(session, new Date(Date.parse(started) + PRACTICE_SESSION_TTL_MS).toISOString())
  assert.equal(atThirty.completions.length, 0)
  assert.equal(atThirty.lastActivityAt, new Date(Date.parse(started) + PRACTICE_SESSION_TTL_MS).toISOString())
  const completion = recordPracticeCompletion(session, {
    sessionId: 'old-session', dailyCaseId: 'old-case', solved: true, attempts: 1,
    completedAt: new Date(Date.parse(started) + PRACTICE_SESSION_TTL_MS).toISOString(),
  })
  assert.equal(completion.completions.length, 0)
})

test('does not duplicate a restored historical completion', () => {
  const session = emptyPracticeSession('user-1', '2026-12-19T10:00:00.000Z')
  const outcome = { sessionId: 'same-session', dailyCaseId: 'same-case', solved: true, attempts: 1, completedAt: '2026-12-19T10:01:00.000Z' }
  const once = recordPracticeCompletion(session, outcome)
  assert.equal(recordPracticeCompletion(once, outcome).completions.length, 1)
})
