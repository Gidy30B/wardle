import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advancePracticeChallenge,
  enrollPracticeChallenge,
  pausePracticeChallenge,
  recordPracticeChallengeCompletion,
  resumePracticeChallenge,
  touchPracticeChallenge,
} from './practiceChallenge.ts'

const base = () => enrollPracticeChallenge({
  ownerUserId: 'user-1', challengeId: 'challenge-1', goal: 3, supportedGoals: [3, 4, 5],
  dailyCaseId: 'case-1', sessionId: 'game-1', now: '2026-12-20T10:00:00.000Z',
})!

test('enrolls only after an eligible assignment and authoritative session exist', () => {
  assert.ok(base())
  assert.equal(enrollPracticeChallenge({ ...({} as Parameters<typeof enrollPracticeChallenge>[0]), ownerUserId: 'user-1', challengeId: 'c', goal: 2, supportedGoals: [3], dailyCaseId: '', sessionId: '', now: '2026-12-20T10:00:00.000Z' }), null)
})

test('keeps goal fixed and records solved and missed outcomes once', () => {
  const challenge = base()
  const outcome = { sessionId: 'game-1', dailyCaseId: 'case-1', solved: true, attempts: 2, completedAt: '2026-12-20T10:05:00.000Z' }
  const once = recordPracticeChallengeCompletion(challenge, outcome, outcome.completedAt)
  const twice = recordPracticeChallengeCompletion(once, outcome, '2026-12-20T10:06:00.000Z')
  assert.equal(once.completedOutcomes.length, 1)
  assert.equal(twice.completedOutcomes.length, 1)
  assert.equal(twice.goal, 3)
})

test('advances a three-case challenge without recreating ownership or goal', () => {
  let challenge = base()
  const assignments = [
    ['case-1', 'game-1'],
    ['case-2', 'game-2'],
    ['case-3', 'game-3'],
  ] as const

  for (let index = 0; index < assignments.length; index += 1) {
    const [dailyCaseId, sessionId] = assignments[index]
    if (index > 0) challenge = advancePracticeChallenge(challenge, { dailyCaseId, sessionId }, `2026-12-20T10:0${index}:00.000Z`)
    challenge = recordPracticeChallengeCompletion(challenge, {
      dailyCaseId,
      sessionId,
      solved: index !== 1,
      attempts: index + 2,
      completedAt: `2026-12-20T10:1${index}:00.000Z`,
    }, `2026-12-20T10:1${index}:00.000Z`)
  }

  assert.equal(challenge.challengeId, 'challenge-1')
  assert.equal(challenge.ownerUserId, 'user-1')
  assert.equal(challenge.goal, 3)
  assert.equal(challenge.status, 'completed')
  assert.deepEqual(challenge.completedOutcomes.map((item) => [item.dailyCaseId, item.sessionId]), assignments)
})

test('rejects wrong assignment or session and ignores delayed prior challenges', () => {
  const challenge = base()
  const wrong = recordPracticeChallengeCompletion(challenge, { sessionId: 'old', dailyCaseId: 'case-1', solved: true, attempts: 1, completedAt: '2026-12-20T10:01:00.000Z' }, '2026-12-20T10:01:00.000Z')
  assert.equal(wrong.completedOutcomes.length, 0)
  const advanced = advancePracticeChallenge(challenge, { dailyCaseId: 'case-2', sessionId: 'game-2' }, '2026-12-20T10:02:00.000Z')
  assert.equal(recordPracticeChallengeCompletion(advanced, { sessionId: 'game-1', dailyCaseId: 'case-1', solved: true, attempts: 1, completedAt: '2026-12-20T10:03:00.000Z' }, '2026-12-20T10:03:00.000Z').completedOutcomes.length, 0)
})

test('accepts the newly bound third session after a stale prior result is replayed', () => {
  let challenge = base()
  challenge = recordPracticeChallengeCompletion(challenge, {
    sessionId: 'game-1', dailyCaseId: 'case-1', solved: true, attempts: 2, completedAt: '2026-12-20T10:01:00.000Z',
  }, '2026-12-20T10:01:00.000Z')
  challenge = advancePracticeChallenge(challenge, { dailyCaseId: 'case-2', sessionId: 'game-2' }, '2026-12-20T10:02:00.000Z')
  challenge = recordPracticeChallengeCompletion(challenge, {
    sessionId: 'game-2', dailyCaseId: 'case-2', solved: false, attempts: 4, completedAt: '2026-12-20T10:03:00.000Z',
  }, '2026-12-20T10:03:00.000Z')
  challenge = advancePracticeChallenge(challenge, { dailyCaseId: 'case-3', sessionId: 'game-3' }, '2026-12-20T10:04:00.000Z')

  const stale = recordPracticeChallengeCompletion(challenge, {
    sessionId: 'game-2', dailyCaseId: 'case-2', solved: false, attempts: 4, completedAt: '2026-12-20T10:03:00.000Z',
  }, '2026-12-20T10:04:01.000Z')
  assert.equal(stale.completedOutcomes.length, 2)

  const completed = recordPracticeChallengeCompletion(challenge, {
    sessionId: 'game-3', dailyCaseId: 'case-3', solved: true, attempts: 3, completedAt: '2026-12-20T10:05:00.000Z',
  }, '2026-12-20T10:05:00.000Z')
  assert.equal(completed.status, 'completed')
  assert.equal(completed.completedOutcomes.length, 3)
})

test('does not consume a completion key when stale feedback is rejected', () => {
  let challenge = base()
  challenge = advancePracticeChallenge(challenge, { dailyCaseId: 'case-2', sessionId: 'game-2' }, '2026-12-20T10:01:00.000Z')

  const stale = recordPracticeChallengeCompletion(challenge, {
    sessionId: 'game-1', dailyCaseId: 'case-1', solved: true, attempts: 2, completedAt: '2026-12-20T10:02:00.000Z',
  }, '2026-12-20T10:02:00.000Z')
  assert.equal(stale.completedOutcomes.length, 0)

  const accepted = recordPracticeChallengeCompletion(stale, {
    sessionId: 'game-2', dailyCaseId: 'case-2', solved: true, attempts: 2, completedAt: '2026-12-20T10:03:00.000Z',
  }, '2026-12-20T10:03:00.000Z')
  const duplicate = recordPracticeChallengeCompletion(accepted, {
    sessionId: 'game-2', dailyCaseId: 'case-2', solved: true, attempts: 2, completedAt: '2026-12-20T10:03:00.000Z',
  }, '2026-12-20T10:04:00.000Z')
  assert.equal(accepted.completedOutcomes.length, 1)
  assert.equal(duplicate.completedOutcomes.length, 1)
})

test('reconciles three bound assignments exactly once after stale feedback at each transition', () => {
  let challenge = enrollPracticeChallenge({ ownerUserId: 'user-1', challengeId: 'challenge-3', goal: 3, supportedGoals: [1, 2, 3], dailyCaseId: 'case-a', sessionId: 'session-a', now: '2026-12-20T11:00:00.000Z' })!
  const assignments = [['case-a', 'session-a'], ['case-b', 'session-b'], ['case-c', 'session-c']] as const

  assignments.forEach(([dailyCaseId, sessionId], index) => {
    if (index > 0) challenge = advancePracticeChallenge(challenge, { dailyCaseId, sessionId }, `2026-12-20T11:0${index}:00.000Z`)
    const stale = recordPracticeChallengeCompletion(challenge, { dailyCaseId: `stale-${dailyCaseId}`, sessionId: `stale-${sessionId}`, solved: false, attempts: 1, completedAt: `2026-12-20T11:1${index}:00.000Z` }, `2026-12-20T11:1${index}:00.000Z`)
    assert.equal(stale.completedOutcomes.length, index)
    challenge = recordPracticeChallengeCompletion(stale, { dailyCaseId, sessionId, solved: index !== 1, attempts: index + 2, completedAt: `2026-12-20T11:2${index}:00.000Z` }, `2026-12-20T11:2${index}:00.000Z`)
    const duplicate = recordPracticeChallengeCompletion(challenge, { dailyCaseId, sessionId, solved: index !== 1, attempts: index + 2, completedAt: `2026-12-20T11:2${index}:00.000Z` }, `2026-12-20T11:2${index}:01.000Z`)
    assert.equal(duplicate.completedOutcomes.length, index + 1)
  })

  assert.equal(challenge.completedOutcomes.length, 3)
  assert.equal(challenge.status, 'completed')
})

test('expires at the boundary before touching and never moves time backwards', () => {
  const challenge = base()
  const atBoundary = touchPracticeChallenge(challenge, '2026-12-20T10:30:00.000Z')
  assert.equal(atBoundary.status, 'expired')
  const later = touchPracticeChallenge(challenge, '2026-12-20T09:59:00.000Z')
  assert.equal(later.lastActivityAt, challenge.lastActivityAt)
})

test('pause and resume preserve lifecycle without recreating ownership', () => {
  const paused = pausePracticeChallenge(base(), '2026-12-20T10:05:00.000Z')
  assert.equal(paused.status, 'paused')
  const resumed = resumePracticeChallenge(paused, '2026-12-20T10:06:00.000Z')
  assert.equal(resumed.status, 'active')
  assert.equal(resumed.ownerUserId, 'user-1')
})
