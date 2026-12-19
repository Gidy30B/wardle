export type PracticeOutcome = {
  sessionId: string
  dailyCaseId: string
  solved: boolean
  attempts: number | null
  completedAt: string
  specialty?: string | null
}

export type PracticeSession = {
  startedAt: string
  goal: 1 | 2 | 3 | 4 | 5
  completions: PracticeOutcome[]
}

const PREFIX = 'wardle.practice-session.v1'
const TTL_MS = 30 * 60 * 1000

function key(userId: string) {
  return `${PREFIX}.${userId}`
}

function validGoal(value: unknown): value is PracticeSession['goal'] {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5
}

export function emptyPracticeSession(now = new Date().toISOString()): PracticeSession {
  return { startedAt: now, goal: 3, completions: [] }
}

export function readPracticeSession(userId: string | null | undefined, now = Date.now()): PracticeSession {
  if (!userId || typeof sessionStorage === 'undefined') return emptyPracticeSession()
  try {
    const raw = sessionStorage.getItem(key(userId))
    if (!raw) return emptyPracticeSession()
    const parsed = JSON.parse(raw) as Partial<PracticeSession>
    const started = Date.parse(parsed.startedAt ?? '')
    if (!Number.isFinite(started) || now - started >= TTL_MS) return emptyPracticeSession()
    return {
      startedAt: parsed.startedAt!,
      goal: validGoal(parsed.goal) ? parsed.goal : 3,
      completions: Array.isArray(parsed.completions) ? parsed.completions : [],
    }
  } catch {
    return emptyPracticeSession()
  }
}

export function writePracticeSession(userId: string | null | undefined, session: PracticeSession) {
  if (!userId || typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(key(userId), JSON.stringify(session))
  } catch {
    // Storage is optional; gameplay must remain usable when it is unavailable.
  }
}

export function recordPracticeCompletion(session: PracticeSession, outcome: PracticeOutcome): PracticeSession {
  if (session.completions.some((item) => item.sessionId === outcome.sessionId)) return session
  return { ...session, completions: [...session.completions, outcome] }
}

export function practiceSummary(session: PracticeSession) {
  const completed = session.completions.length
  const solved = session.completions.filter((item) => item.solved).length
  const measuredAttempts = session.completions
    .map((item) => item.attempts)
    .filter((value): value is number => typeof value === 'number' && value > 0)
  return {
    completed,
    solved,
    accuracy: completed ? Math.round((solved / completed) * 100) : null,
    averageAttempts: measuredAttempts.length
      ? measuredAttempts.reduce((sum, value) => sum + value, 0) / measuredAttempts.length
      : null,
  }
}

export const PRACTICE_SESSION_TTL_MS = TTL_MS
