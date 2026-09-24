import assert from 'node:assert/strict';
import test from 'node:test';
import type { ApiClient } from '../../../../api/client.ts';
import { buildDiagnosisEditorialBriefReviewPayload } from './editorialBriefActions.ts';
import { buildDiagnosisTeachingRuleReviewPayload } from './teachingRuleActions.ts';
import { runWorkspaceAction } from './workspaceActionRunner.ts';
import type {
  WorkspaceActionExecutorMap,
  WorkspaceActionRunnerContext,
} from './workspaceActionTypes.ts';

function makeContext(
  overrides: Partial<WorkspaceActionRunnerContext> = {},
): WorkspaceActionRunnerContext {
  return {
    access: {
      canAccessEditorial: true,
      canPublishEditorial: true,
    },
    client: {} as ApiClient,
    diagnosisRegistryId: 'dx-1',
    refreshWorkspace: async () => {},
    ...overrides,
  };
}

test('runner rejects unknown action ids', async () => {
  const result = await runWorkspaceAction(
    'not.real',
    {},
    makeContext(),
    {},
  );

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Unknown action id.');
});

test('runner returns failure when a domain action is missing required ids', async () => {
  const result = await runWorkspaceAction(
    'teachingRule.requestChanges',
    {},
    makeContext(),
  );

  assert.equal(result.ok, false);
  assert.match(result.error ?? '', /ruleId/);
});

test('runner blocks senior actions without senior editorial access', async () => {
  let called = false;
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => {
      called = true;
    },
  };

  const result = await runWorkspaceAction(
    'teachingRule.approve',
    { ruleId: 'rule-1' },
    makeContext({
      access: {
        canAccessEditorial: true,
        canPublishEditorial: false,
      },
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(called, false);
  assert.match(result.error ?? '', /Senior editorial access/);
});

test('runner blocks confirmation-required actions without confirmation', async () => {
  let called = false;
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => {
      called = true;
    },
  };

  const result = await runWorkspaceAction(
    'clueRevision.apply',
    { draftId: 'draft-1' },
    makeContext(),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(called, false);
  assert.match(result.error ?? '', /confirmation/);
});

test('runner dispatches Clinical Case Draft review and apply actions', async () => {
  const calls: Array<{ actionId: string; payload: unknown }> = [];
  let refreshCount = 0;
  const executors: WorkspaceActionExecutorMap = {
    caseDraft: async (actionId, payload) => {
      calls.push({ actionId, payload });
      return { ok: true };
    },
  };
  const context = makeContext({
    refreshWorkspace: async () => {
      refreshCount += 1;
    },
  });

  const accept = await runWorkspaceAction(
    'caseDraft.accept',
    { draftId: 'draft-1' },
    context,
    executors,
  );
  const apply = await runWorkspaceAction(
    'caseDraft.apply',
    { draftId: 'draft-1', confirmed: true },
    context,
    executors,
  );

  assert.equal(accept.ok, true);
  assert.equal(apply.ok, true);
  assert.deepEqual(
    calls.map((call) => call.actionId),
    ['caseDraft.accept', 'caseDraft.apply'],
  );
  assert.equal(refreshCount, 2);
});

test('runner dispatches expanded safe review actions and refreshes each success', async () => {
  const calls: Array<{ actionId: string; payload: unknown }> = [];
  let refreshCount = 0;
  const recordCall = async (actionId: string, payload: unknown) => {
    calls.push({ actionId, payload });
    return { saved: true };
  };
  const executors: WorkspaceActionExecutorMap = {
    editorialBrief: recordCall,
    teachingRule: recordCall,
    evidence: recordCall,
    reasoningPath: recordCall,
    clueRevision: recordCall,
    caseDraft: recordCall,
    claimRepair: recordCall,
    education: recordCall,
    editorialBriefCandidate: recordCall,
  };
  const context = makeContext({
    refreshWorkspace: async () => {
      refreshCount += 1;
    },
  });
  const actions = [
    ['editorialBrief.reviewApprove', { expectedVersion: 3 }],
    [
      'editorialBrief.requestChanges',
      { expectedVersion: 3, note: 'Needs changes.' },
    ],
    ['editorialBrief.reviewReject', { expectedVersion: 3, note: 'Reject.' }],
    ['teachingRule.reject', { ruleId: 'rule-1' }],
    ['teachingRule.requestChanges', { ruleId: 'rule-1' }],
    ['evidence.rejectRelationship', { relationshipId: 'evidence-1' }],
    ['reasoningPath.reject', { reasoningPathId: 'path-1' }],
    ['reasoningPath.requestChanges', { reasoningPathId: 'path-1' }],
    ['clueRevision.approve', { draftId: 'draft-1' }],
    ['clueRevision.reject', { draftId: 'draft-1' }],
    ['clueRevision.requestChanges', { draftId: 'draft-1' }],
    ['clueRevision.supersede', { draftId: 'draft-1' }],
    ['caseDraft.accept', { draftId: 'draft-1' }],
    ['caseDraft.reject', { draftId: 'draft-1' }],
    ['caseDraft.requestChanges', { draftId: 'draft-1' }],
    ['editorialBriefCandidate.accept', { candidateId: 'candidate-1', note: 'Reviewed.' }],
    [
      'editorialBriefCandidate.requestChanges',
      { candidateId: 'candidate-1', note: 'Needs changes.' },
    ],
    ['editorialBriefCandidate.reject', { candidateId: 'candidate-1', note: 'Reject.' }],
    ['education.repairUnsupportedClaim', { claimId: 'claim-1' }],
    ['education.generate', {}],
  ] as const;

  for (const [actionId, payload] of actions) {
    const result = await runWorkspaceAction(
      actionId,
      payload,
      context,
      executors,
    );
    assert.equal(result.ok, true, actionId);
  }

  assert.deepEqual(
    calls.map((call) => call.actionId),
    actions.map(([actionId]) => actionId),
  );
  assert.equal(refreshCount, actions.length);
});

test('runner executes Editorial Brief generation through the canonical route', async () => {
  const calls: Array<{ path: string; payload: unknown }> = [];
  let refreshed = false;
  const client = {
    post: async (path: string, payload?: unknown) => {
      calls.push({ path, payload });
      return {
        id: 'brief-candidate-1',
        reviewStatus: 'PENDING_REVIEW',
        applicationStatus: 'NOT_REQUESTED',
      };
    },
  } as unknown as ApiClient;

  const result = await runWorkspaceAction(
    'editorialBrief.generate',
    {},
    makeContext({
      client,
      diagnosisRegistryId: '042c4a0c-e767-438c-9ac6-0b399c11d058',
      refreshWorkspace: async () => {
        refreshed = true;
      },
    }),
  );

  assert.equal(result.ok, true);
  assert.equal(refreshed, true);
  assert.deepEqual(calls, [
    {
      path: '/admin/diagnosis-workspace/042c4a0c-e767-438c-9ac6-0b399c11d058/editorial-brief/generate',
      payload: undefined,
    },
  ]);
  assert.deepEqual(result.data, {
    id: 'brief-candidate-1',
    reviewStatus: 'PENDING_REVIEW',
    applicationStatus: 'NOT_REQUESTED',
  });
});

test('runner executes known actions and refreshes on success', async () => {
  let called = false;
  let refreshed = false;
  const pendingMessages: string[] = [];
  const successMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => {
      called = true;
      return { saved: true };
    },
  };

  const result = await runWorkspaceAction(
    'teachingRule.requestChanges',
    { ruleId: 'rule-1' },
    makeContext({
      refreshWorkspace: async () => {
        refreshed = true;
      },
      showPending: (message) => pendingMessages.push(message),
      showSuccess: (message) => successMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, true);
  assert.equal(called, true);
  assert.equal(refreshed, true);
  assert.deepEqual(result.data, { saved: true });
  assert.deepEqual(pendingMessages, ['Request teaching rule changes']);
  assert.deepEqual(successMessages, ['Teaching rule changes requested.']);
});

test('runner returns structured failure when an executor fails', async () => {
  let refreshed = false;
  const errorMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => {
      throw new Error('API exploded');
    },
  };

  const result = await runWorkspaceAction(
    'teachingRule.requestChanges',
    { ruleId: 'rule-1' },
    makeContext({
      refreshWorkspace: async () => {
        refreshed = true;
      },
      showError: (message) => errorMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshed, false);
  assert.equal(result.error, 'API exploded');
  assert.match(errorMessages[0], /Unable to request teaching rule changes/);
});

test('Editorial Brief review payload binds current version and idempotency', () => {
  assert.deepEqual(
    buildDiagnosisEditorialBriefReviewPayload(
      'dx-1',
      { expectedVersion: 3 },
      'approve',
    ),
    {
      action: 'approve',
      expectedVersion: 3,
      idempotencyKey: 'editorial-brief-review:dx-1:v3:approve',
      rationale: null,
    },
  );
  assert.deepEqual(
    buildDiagnosisEditorialBriefReviewPayload(
      'dx-1',
      { expectedVersion: 3, note: 'More precise mimic coverage needed.' },
      'request_changes',
    ),
    {
      action: 'request_changes',
      expectedVersion: 3,
      idempotencyKey: 'editorial-brief-review:dx-1:v3:request_changes',
      rationale: 'More precise mimic coverage needed.',
    },
  );
  assert.deepEqual(
    buildDiagnosisEditorialBriefReviewPayload(
      'dx-1',
      { expectedVersion: 3, note: 'Reject current material.' },
      'reject',
    ),
    {
      action: 'reject',
      expectedVersion: 3,
      idempotencyKey: 'editorial-brief-review:dx-1:v3:reject',
      rationale: 'Reject current material.',
    },
  );
});

test('Editorial Brief review payload refuses status-only mutation shape', () => {
  assert.throws(
    () =>
      buildDiagnosisEditorialBriefReviewPayload(
        'dx-1',
        { action: 'approve' },
        'approve',
      ),
    /expectedVersion/,
  );
});

test('teaching rule review payload binds the exact current revision', () => {
  const payload = {
    ruleId: 'rule-1',
    expectedRevisionId: 'revision-2',
    expectedVersion: 2,
  };

  for (const action of ['approve', 'reject', 'request_changes'] as const) {
    const reviewPayload = buildDiagnosisTeachingRuleReviewPayload(
      payload,
      action,
    );

    assert.equal(reviewPayload.expectedRevisionId, 'revision-2');
    assert.equal(reviewPayload.expectedVersion, 2);
    assert.equal(
      reviewPayload.idempotencyKey,
      `teaching-rule-review:rule-1:revision-2:${action}`,
    );
  }
});

test('teaching rule request changes passes reviewer rationale', () => {
  const reviewPayload = buildDiagnosisTeachingRuleReviewPayload(
    {
      ruleId: 'rule-1',
      expectedRevisionId: 'revision-2',
      expectedVersion: 2,
      note: 'Clarify the investigation role before approval.',
    },
    'request_changes',
  );

  assert.equal(
    reviewPayload.rationale,
    'Clarify the investigation role before approval.',
  );
});

test('teaching rule review payload refuses missing current revision metadata', () => {
  assert.throws(
    () =>
      buildDiagnosisTeachingRuleReviewPayload(
        { ruleId: 'rule-1', expectedVersion: 2 },
        'approve',
      ),
    /expectedRevisionId and expectedVersion/,
  );
});

test('runner refreshes and normalizes stale Education governance conflicts', async () => {
  let refreshCount = 0;
  const errorMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    educationRevision: async () => {
      throw new Error(
        'Stale education approval: expected version 2, current version 3',
      );
    },
  };

  const result = await runWorkspaceAction(
    'educationRevision.approve',
    {
      educationId: 'education-1',
      revisionId: 'revision-2',
      expectedVersion: 2,
      confirmed: true,
    },
    makeContext({
      refreshWorkspace: async () => {
        refreshCount += 1;
      },
      showError: (message) => errorMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshCount, 1);
  assert.match(result.error ?? '', /Education changed since this review was opened/);
  assert.match(errorMessages[0], /Nothing was applied/);
});

test('runner refreshes and normalizes stale Teaching Rule revision conflicts', async () => {
  let refreshCount = 0;
  const errorMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => {
      throw new Error('STALE_TEACHING_RULE_REVIEW');
    },
  };

  const result = await runWorkspaceAction(
    'teachingRule.approve',
    {
      ruleId: 'rule-1',
      expectedRevisionId: 'revision-1',
      expectedVersion: 1,
    },
    makeContext({
      refreshWorkspace: async () => {
        refreshCount += 1;
      },
      showError: (message) => errorMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshCount, 1);
  assert.match(result.error ?? '', /This rule changed since you opened it/);
  assert.match(errorMessages[0], /review the latest revision/);
});

test('runner refreshes already-applied Education candidate conflicts', async () => {
  let refreshed = false;
  const executors: WorkspaceActionExecutorMap = {
    educationCandidate: async () => {
      throw new Error('Candidate already applied');
    },
  };

  const result = await runWorkspaceAction(
    'educationCandidate.apply',
    { candidateId: 'candidate-1', confirmed: true },
    makeContext({
      refreshWorkspace: async () => {
        refreshed = true;
      },
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshed, true);
  assert.match(result.error ?? '', /already been applied/i);
});

test('runner refreshes stale Editorial Brief candidate conflicts', async () => {
  let refreshCount = 0;
  const errorMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    editorialBriefCandidate: async () => {
      throw new Error('EDITORIAL_BRIEF_CANDIDATE_STALE_BASE');
    },
  };

  const result = await runWorkspaceAction(
    'editorialBriefCandidate.apply',
    { candidateId: 'candidate-1', confirmed: true },
    makeContext({
      refreshWorkspace: async () => {
        refreshCount += 1;
      },
      showError: (message) => errorMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshCount, 1);
  assert.match(result.error ?? '', /governed Editorial Brief changed/i);
  assert.match(errorMessages[0], /Nothing was applied/);
});

test('runner refreshes stale governed Editorial Brief review conflicts', async () => {
  let refreshCount = 0;
  const errorMessages: string[] = [];
  const executors: WorkspaceActionExecutorMap = {
    editorialBrief: async () => {
      throw new Error('STALE_EDITORIAL_BRIEF_VERSION');
    },
  };

  const result = await runWorkspaceAction(
    'editorialBrief.reviewApprove',
    { expectedVersion: 3 },
    makeContext({
      refreshWorkspace: async () => {
        refreshCount += 1;
      },
      showError: (message) => errorMessages.push(message),
    }),
    executors,
  );

  assert.equal(result.ok, false);
  assert.equal(refreshCount, 1);
  assert.match(result.error ?? '', /Editorial Brief changed since you opened it/);
  assert.match(errorMessages[0], /Nothing was approved/);
});

test('runner treats notification callbacks as best-effort', async () => {
  const executors: WorkspaceActionExecutorMap = {
    teachingRule: async () => ({ saved: true }),
  };

  const result = await runWorkspaceAction(
    'teachingRule.requestChanges',
    { ruleId: 'rule-1' },
    makeContext({
      showPending: () => {
        throw new Error('pending toast broke');
      },
      showSuccess: () => {
        throw new Error('success toast broke');
      },
    }),
    executors,
  );

  assert.equal(result.ok, true);
});
