import type { PracticeAvailability } from './game.types'

export type PracticeChallengeSize = {
  goals: Array<1 | 2 | 3 | 5>
  defaultGoal: 1 | 2 | 3 | null
  singleCase: boolean
  miniChallenge: boolean
  state: 'available' | 'exhausted' | 'unknown' | 'temporarily-unavailable'
}

export function resolvePracticeChallengeSize(availability?: PracticeAvailability | null): PracticeChallengeSize {
  if (!availability || availability.eligibleCountCapped == null) {
    return { goals: [], defaultGoal: null, singleCase: false, miniChallenge: false, state: availability?.state === 'temporarily_unavailable' ? 'temporarily-unavailable' : 'unknown' }
  }
  if (availability.eligibleCountCapped === 0) return { goals: [], defaultGoal: null, singleCase: false, miniChallenge: false, state: 'exhausted' }
  if (availability.eligibleCountCapped === 1) return { goals: [1], defaultGoal: 1, singleCase: true, miniChallenge: false, state: 'available' }
  if (availability.eligibleCountCapped === 2) return { goals: [1, 2], defaultGoal: 2, singleCase: false, miniChallenge: true, state: 'available' }
  const max = availability.eligibleCountCapped
  return { goals: (max >= 5 ? [1, 3, 5] : [1, 3]) as Array<1 | 2 | 3 | 5>, defaultGoal: 3, singleCase: false, miniChallenge: false, state: 'available' }
}
