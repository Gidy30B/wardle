import type { PracticeOutcome } from './practiceSession.ts'
import { PRACTICE_SESSION_TTL_MS } from './practiceSession.ts'

export type PracticeChallengeStatus = 'idle' | 'starting' | 'active' | 'paused' | 'completed' | 'expired'
export type PracticeChallengeGoal = 1 | 2 | 3 | 4 | 5

export type PracticeChallenge = {
  challengeId: string
  ownerUserId: string
  goal: PracticeChallengeGoal
  status: Exclude<PracticeChallengeStatus, 'idle' | 'starting'>
  startedAt: string
  lastActivityAt: string
  currentDailyCaseId: string
  currentSessionId: string
  completedOutcomes: PracticeOutcome[]
  completedAt: string | null
}

export function isPracticeChallengeExpired(challenge: PracticeChallenge, now: string): boolean {
  const last = Date.parse(challenge.lastActivityAt)
  const current = Date.parse(now)
  return !Number.isFinite(last) || !Number.isFinite(current) || current - last >= PRACTICE_SESSION_TTL_MS
}

export function enrollPracticeChallenge(input: {
  ownerUserId: string
  challengeId: string
  goal: PracticeChallengeGoal
  supportedGoals: readonly number[]
  dailyCaseId: string
  sessionId: string
  now: string
}): PracticeChallenge | null {
  if (!input.ownerUserId || !input.supportedGoals.includes(input.goal) || !input.dailyCaseId || !input.sessionId) return null
  return {
    challengeId: input.challengeId,
    ownerUserId: input.ownerUserId,
    goal: input.goal,
    status: 'active',
    startedAt: input.now,
    lastActivityAt: input.now,
    currentDailyCaseId: input.dailyCaseId,
    currentSessionId: input.sessionId,
    completedOutcomes: [],
    completedAt: null,
  }
}

export function touchPracticeChallenge(challenge: PracticeChallenge, now: string): PracticeChallenge {
  if (isPracticeChallengeExpired(challenge, now)) return { ...challenge, status: 'expired' }
  if (Date.parse(now) < Date.parse(challenge.lastActivityAt)) return challenge
  return { ...challenge, lastActivityAt: now }
}

export function pausePracticeChallenge(challenge: PracticeChallenge, now: string): PracticeChallenge {
  const touched = touchPracticeChallenge(challenge, now)
  return touched.status === 'expired' ? touched : { ...touched, status: 'paused' }
}

export function resumePracticeChallenge(challenge: PracticeChallenge, now: string): PracticeChallenge {
  const touched = touchPracticeChallenge(challenge, now)
  return touched.status === 'expired' || touched.status === 'completed' ? touched : { ...touched, status: 'active' }
}

export function recordPracticeChallengeCompletion(
  challenge: PracticeChallenge,
  outcome: PracticeOutcome,
  now: string,
): PracticeChallenge {
  const current = touchPracticeChallenge(challenge, now)
  if (current.status !== 'active' || current.currentDailyCaseId !== outcome.dailyCaseId || current.currentSessionId !== outcome.sessionId) return current
  if (current.completedOutcomes.some((item) => item.sessionId === outcome.sessionId)) return current
  const completedOutcomes = [...current.completedOutcomes, outcome]
  const completed = completedOutcomes.length >= current.goal
  return {
    ...current,
    status: completed ? 'completed' : 'active',
    lastActivityAt: now >= current.lastActivityAt ? now : current.lastActivityAt,
    completedOutcomes,
    completedAt: completed ? outcome.completedAt : null,
  }
}

export function advancePracticeChallenge(
  challenge: PracticeChallenge,
  assignment: { dailyCaseId: string; sessionId: string },
  now: string,
): PracticeChallenge {
  const current = touchPracticeChallenge(challenge, now)
  if (current.status !== 'active') return current
  return { ...current, currentDailyCaseId: assignment.dailyCaseId, currentSessionId: assignment.sessionId, lastActivityAt: now }
}

const STORAGE_PREFIX = 'wardle.practice-challenge.v1'
const storageKey = (userId: string) => `${STORAGE_PREFIX}.${userId}`

export function readPracticeChallenge(userId: string | null | undefined, now = new Date().toISOString()): PracticeChallenge | null {
  if (!userId || typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(storageKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as PracticeChallenge
    if (parsed.ownerUserId !== userId || !parsed.challengeId || !parsed.currentDailyCaseId || !parsed.currentSessionId || !Array.isArray(parsed.completedOutcomes)) return null
    return isPracticeChallengeExpired(parsed, now) && parsed.status !== 'completed' ? { ...parsed, status: 'expired' } : parsed
  } catch {
    return null
  }
}

export function writePracticeChallenge(userId: string | null | undefined, challenge: PracticeChallenge): void {
  if (!userId || challenge.ownerUserId !== userId || typeof sessionStorage === 'undefined') return
  try { sessionStorage.setItem(storageKey(userId), JSON.stringify(challenge)) } catch { /* optional storage */ }
}
