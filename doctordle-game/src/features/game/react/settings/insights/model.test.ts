import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  history,
  calendar,
  accuracy,
  estimate,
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
test('stage thresholds respect exposure and the 20 case window', () => {
  assert.deepEqual(
    [2, 3, 7, 10].map((n) => estimate(rows(n)).stage),
    [0, 1, 2, 3],
  )
  assert.equal(estimate(rows(20).concat(rows(6).map((_, i) => row(20 + i, true, 'hard')))).stage, 3)
  assert.equal(estimate(rows(15).map((x, i) => (i < 5 ? row(i, true, 'hard') : x))).stage, 4)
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
