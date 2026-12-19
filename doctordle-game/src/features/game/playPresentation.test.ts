import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePlayPresentation } from './playPresentation.ts'

test('resolves explicit continuation states without inspecting labels', () => {
  assert.equal(resolvePlayPresentation({ isFinalFeedback: true, archiveActive: false, hasContinuation: true }), 'daily-completed')
  assert.equal(resolvePlayPresentation({ isFinalFeedback: true, archiveActive: true, hasContinuation: true }), 'archive-completed')
  assert.equal(resolvePlayPresentation({ isFinalFeedback: false, archiveActive: true, hasContinuation: true }), 'archive-resume')
  assert.equal(resolvePlayPresentation({ isFinalFeedback: false, archiveActive: false, hasContinuation: false, noDailyScheduled: true }), 'no-daily')
  assert.equal(resolvePlayPresentation({ isFinalFeedback: false, archiveActive: false, hasContinuation: false, recommendationError: true }), 'network-failure')
  assert.equal(resolvePlayPresentation({ isFinalFeedback: false, archiveActive: false, hasContinuation: false, exhausted: true }), 'exhausted')
})
