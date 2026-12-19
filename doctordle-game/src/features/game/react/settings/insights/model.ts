import type { LearnLibraryCase } from '../../../game.types'
import type { LearnReviewStateByCaseKey } from '../../learn/learn.types'

export type Entry = LearnLibraryCase
export const stages = [
  ['Foundation', 'Start with your first three completed cases.'],
  ['Developing', 'Build consistency across different presentations.'],
  ['Intermediate', 'At least 7 cases with 68% accuracy.'],
  ['Advanced', '10 cases, 78% overall, 5 moderate or hard cases and 70% on moderate cases.'],
  ['Expert', '15 cases, 85% overall, 5 hard cases and 75% on hard cases.'],
] as const
export const percent = (n: number | null) => (n == null ? '—' : Math.round(n) + '%')
export const ratio = (x: number, y: number) => (y ? (100 * x) / y : null)
export const solved = (rows: Entry[]) => rows.filter((x) => x.playerResult.solved)
export const accuracy = (rows: Entry[]) => ratio(solved(rows).length, rows.length)
export const validAttempts = (e: Entry) =>
  Number.isInteger(e.playerResult.attemptsUsed) && e.playerResult.attemptsUsed > 0
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
export const attempts = (a: Entry[]) =>
  mean(
    solved(a)
      .filter(validAttempts)
      .map((x) => x.playerResult.attemptsUsed),
  )
export const duration = (a: Entry[]) =>
  mean(
    a
      .map((x) => x.playerResult.timeSecs)
      .filter((n): n is number => n !== null && Number.isFinite(n) && n >= 0),
  )
export function time(n: number | null) {
  if (n == null) return '—'
  const s = Math.round(n)
  return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'
}
export function history(rows: Entry[]) {
  const keys = new Set<string>()
  return rows
    .filter(
      (x) =>
        x.sessionId &&
        Number.isFinite(Date.parse(x.completedAt)) &&
        typeof x.playerResult?.solved === 'boolean',
    )
    .sort(
      (a, b) =>
        Date.parse(b.completedAt) - Date.parse(a.completedAt) || b.sessionId.localeCompare(a.sessionId),
    )
    .filter((x) => {
      if (keys.has(x.sessionId)) return false
      keys.add(x.sessionId)
      return true
    })
}
export function difficulty(x: Entry) {
  return x.case.difficulty?.trim().toLowerCase() || 'unknown'
}
// Read-only estimate from Learn history, aligned with AdaptiveDifficultyService.stageFor.
// The server alone determines the next case.
export function estimate(historyNewestFirst: Entry[]) {
  const a = historyNewestFirst.filter(validAttempts).slice(0, 20)
  const hard = a.filter((x) => difficulty(x) === 'hard'),
    medium = a.filter((x) => difficulty(x) === 'medium')
  const score = accuracy(a) ?? 0
  let stage = 0
  if (a.length >= 15 && score >= 85 && hard.length >= 5 && (accuracy(hard) ?? 0) >= 75) stage = 4
  else if (
    a.length >= 10 &&
    score >= 78 &&
    hard.length + medium.length >= 5 &&
    (accuracy(medium) ?? 0) >= 70
  )
    stage = 3
  else if (a.length >= 7 && score >= 68) stage = 2
  else if (a.length >= 3) stage = 1
  return { stage, count: a.length, score: accuracy(a), hard: hard.length, moderate: medium.length }
}
export function group(rows: Entry[], label: (x: Entry) => string) {
  const map = new Map<string, Entry[]>()
  for (const item of rows) {
    const key = label(item)
    const list = map.get(key) ?? []
    list.push(item)
    map.set(key, list)
  }
  return Array.from(map, ([name, items]) => ({ name, items, score: accuracy(items)! })).sort(
    (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name),
  )
}
export type Group = ReturnType<typeof group>[number]
export function priority(groups: Group[]) {
  return groups
    .filter((g) => g.name !== 'Unclassified' && g.items.length >= 5 && g.score < 100)
    .sort((a, b) => a.score - b.score)[0]
}
// Compare local calendar dates as UTC ordinals so a DST transition never shifts a bucket.
function ordinal(d: Date) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
}
export function calendar(rows: Entry[], weeks: number, now: Date) {
  const today = ordinal(now)
  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const date = new Date(now)
    date.setDate(now.getDate() + i - weeks * 7 + 1)
    return { date, items: [] as Entry[] }
  })
  for (const x of rows) days[days.length - 1 - today + ordinal(new Date(x.completedAt))]?.items.push(x)
  const periods = Array.from({ length: weeks }, (_, i) => ({
    end: days[i * 7 + 6].date,
    items: days.slice(i * 7, i * 7 + 7).flatMap((d) => d.items),
  }))
  return { days, periods, items: days.flatMap((d) => d.items).reverse() }
}
export function recall(rows: Entry[], state: LearnReviewStateByCaseKey) {
  let total = 0,
    correct = 0,
    reviewed = 0,
    recovered = 0
  const confidence = { again: 0, hard: 0, good: 0, easy: 0 }
  for (const x of rows) {
    const r = state[x.sessionId]
    if (!r) continue
    if (r.confidence && Object.hasOwn(confidence, r.confidence)) confidence[r.confidence]++
    if (
      !Number.isInteger(r.recallAttempts) ||
      r.recallAttempts <= 0 ||
      !Number.isInteger(r.recallCorrect) ||
      r.recallCorrect < 0 ||
      r.recallCorrect > r.recallAttempts
    )
      continue
    total += r.recallAttempts
    correct += r.recallCorrect
    reviewed++
    if (!x.playerResult.solved && r.lastWasCorrect) recovered++
  }
  return { total, correct, reviewed, recovered, confidence }
}
