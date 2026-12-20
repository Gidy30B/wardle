import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolvePracticeChallengeSize } from './practiceChallengeDomain.ts'

describe('resolvePracticeChallengeSize', () => {
  const cases: Array<[number, Array<3 | 4 | 5>, 3 | null, boolean, boolean, string]> = [
    [0, [], null, false, false, 'exhausted'],
    [1, [], null, true, false, 'available'],
    [2, [], null, false, true, 'available'],
    [3, [3], 3, false, false, 'available'],
    [4, [3, 4], 3, false, false, 'available'],
    [5, [3, 4, 5], 3, false, false, 'available'],
  ]
  for (const [count, goals, defaultGoal, singleCase, miniChallenge, state] of cases) it(`maps ${count} eligible assignments`, () => {
    assert.deepEqual(resolvePracticeChallengeSize({ state: count === 0 ? 'exhausted' : 'available', eligibleCountCapped: count as 0 | 1 | 2 | 3 | 4 | 5 }), { goals, defaultGoal, singleCase, miniChallenge, state })
  })

  it('does not invent an invitation when metadata is missing', () => {
    assert.deepEqual(resolvePracticeChallengeSize(), { goals: [], defaultGoal: null, singleCase: false, miniChallenge: false, state: 'unknown' })
  })

  it('preserves retry state for temporary unavailability', () => {
    assert.equal(resolvePracticeChallengeSize({ state: 'temporarily_unavailable', eligibleCountCapped: null }).state, 'temporarily-unavailable')
  })
})
