import type { PracticeAvailability } from './game.types'

export type PracticeChallengeSize = {
  goals: Array<3 | 4 | 5>
  defaultGoal: 3 | null
  singleCase: boolean
  miniChallenge: boolean
  state: 'available' | 'exhausted' | 'unknown' | 'temporarily-unavailable'
}

export function resolvePracticeChallengeSize(availability?: PracticeAvailability | null): PracticeChallengeSize {
  if (!availability || availability.eligibleCountCapped == null) {
    return { goals: [], defaultGoal: null, singleCase: false, miniChallenge: false, state: availability?.state === 'temporarily_unavailable' ? 'temporarily-unavailable' : 'unknown' }
  }
  if (availability.eligibleCountCapped === 0) return { goals: [], defaultGoal: null, singleCase: false, miniChallenge: false, state: 'exhausted' }
  if (availability.eligibleCountCapped === 1) return { goals: [], defaultGoal: null, singleCase: true, miniChallenge: false, state: 'available' }
  if (availability.eligibleCountCapped === 2) return { goals: [], defaultGoal: null, singleCase: false, miniChallenge: true, state: 'available' }
  const max = availability.eligibleCountCapped
  return { goals: (max >= 5 ? [3, 4, 5] : max === 4 ? [3, 4] : [3]) as Array<3 | 4 | 5>, defaultGoal: 3, singleCase: false, miniChallenge: false, state: 'available' }
}
