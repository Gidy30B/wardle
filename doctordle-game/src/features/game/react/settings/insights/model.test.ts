import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  history,
  calendar,
  accuracy,
  wardleRank,
  group,
  priority,
  recall,
  attempts,
  duration,
  time,
} from './model.ts'
import type { Entry } from './model.ts'
const date = new Date(2026, 11, 19, 12)
const row = (i: number, solved = true, difficulty = 'medium') =>
  ({
    sessionId: 's' + i,
    completedAt: new Date(2026, 11, 19 - i, 12).toISOString(),
    case: { difficulty },
    playerResult: { solved, attemptsUsed: 2, timeSecs: null },
  }) as Entry
const rows = (n: number) => Array.from({ length: n }, (_, i) => row(i))
test('normalizes duplicate sessions and rejects invalid timestamps', () =>
  assert.deepEqual(history([row(1), row(1), row(0), { ...row(5), completedAt: 'n/a' }]), rows(2)))
test('rolling window includes today, excludes future and old days', () => {
  let a = calendar([...rows(32), row(-1)], 4, date)
  assert.equal(a.items.length, 28)
  assert.equal(a.periods[0].items.length, 7)
  assert.equal(a.days[27].items[0].sessionId, 's0')
})
test('unmeasured values do not become zero', () => {
  assert.equal(accuracy([]), null)
  assert.equal(duration(rows(3)), null)
  assert.equal(attempts([row(1, false)]), null)
  assert.equal(time(59.9), '1m 00s')
})
test('rank comes from the stats report, preserving display names', () => {
  assert.equal(wardleRank('Senior Registrar'), 'Senior Registrar')
  assert.equal(wardleRank('  Medical_Officer '), 'Medical Officer')
})
test('missing rank never defaults to a practice stage', () => {
  for (const value of [undefined, null, '', '  ']) assert.equal(wardleRank(value), null)
})
test('no priority from sparse, unknown or perfect performance', () => {
  assert.equal(priority(group(rows(6), () => 'Neuro')), undefined)
  assert.equal(priority(group([row(1, false)], () => 'Neuro')), undefined)
  assert.equal(priority(group([...rows(4), row(6, false)], () => 'Unclassified')), undefined)
  assert.equal(priority(group([...rows(4), row(6, false)], () => 'Neuro'))?.score, 80)
})
test('counts only matching reviews and recovered misses', () => {
  const r = { recallAttempts: 2, recallCorrect: 1, lastWasCorrect: true }
  let a = recall([row(1, false)], { s1: r, other: r })
  assert.equal(a.total, 2)
  assert.equal(a.recovered, 1)
})
