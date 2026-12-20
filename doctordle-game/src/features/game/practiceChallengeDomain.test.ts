import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolvePracticeChallengeSize } from './practiceChallengeDomain.ts'

describe('resolvePracticeChallengeSize', () => {
  const cases: Array<[number, Array<1 | 2 | 3 | 5>, 1 | 2 | 3 | null, boolean, boolean, string]> = [
    [0, [], null, false, false, 'exhausted'],
    [1, [1], 1, true, false, 'available'],
    [2, [1, 2], 2, false, true, 'available'],
    [3, [1, 3], 3, false, false, 'available'],
    [4, [1, 3], 3, false, false, 'available'],
    [5, [1, 3, 5], 3, false, false, 'available'],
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
