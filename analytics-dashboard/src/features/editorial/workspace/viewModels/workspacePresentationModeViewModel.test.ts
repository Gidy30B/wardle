/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { DiagnosisEditorialWorkspace } from '../../../../api/admin.types.ts';
import type { WorkspaceSemanticState } from './workspaceSemanticState.ts';
import { buildTeachingPlanFrame } from './workspacePresentationModeViewModel.ts';

describe('teaching plan presentation frame', () => {
  it('shows a pending Brief candidate as review required and rules as waiting', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace({ candidateReview: 'PENDING_REVIEW' }),
      semanticState: semanticState(),
    });

    assert.deepEqual(stageStatuses(frame), [
      ['Learning Priorities', 'In review'],
      ['Clinical Teaching Points', 'Waiting'],
      ['Ready for Authoring', 'Waiting'],
    ]);
  });

  it('keeps accepted-but-unapplied Brief material separate from approval', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace({ candidateReview: 'ACCEPTED' }),
      semanticState: semanticState(),
    });

    assert.equal(frame.stages[0]?.status, 'Awaiting application');
    assert.equal(frame.stages[1]?.status, 'Waiting');
  });

  it('shows applied Brief material as awaiting approval', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace({ candidateApplication: 'SUCCESS', briefVersion: 1 }),
      semanticState: semanticState(),
    });

    assert.equal(frame.stages[0]?.status, 'Awaiting approval');
  });

  it('shows approved Brief and pending Teaching Rules review', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace({ briefAuthoritative: true }),
      semanticState: semanticState({ ruleCandidates: 2 }),
    });

    assert.deepEqual(stageStatuses(frame), [
      ['Learning Priorities', 'Approved'],
      ['Clinical Teaching Points', 'In review'],
      ['Ready for Authoring', 'Waiting'],
    ]);
  });

  it('shows scaffold blockers and ready state without changing upstream stages', () => {
    const blocked = buildTeachingPlanFrame({
      workspace: workspace({
        briefAuthoritative: true,
        ruleIds: ['rule-1'],
        scaffoldBlockers: ['Required distinction missing'],
      }),
      semanticState: semanticState(),
    });
    const ready = buildTeachingPlanFrame({
      workspace: workspace({
        briefAuthoritative: true,
        ruleIds: ['rule-1'],
        scaffoldReady: true,
      }),
      semanticState: semanticState(),
    });

    assert.equal(blocked.stages[2]?.status, 'Blocked');
    assert.equal(ready.stages[2]?.status, 'Ready');
    assert.equal(ready.stages[1]?.status, 'Approved');
  });

  it('keeps blocker and warning counts semantically distinct', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace(),
      semanticState: semanticState({ blockers: 2, warnings: 5 }),
    });

    assert.equal(frame.blockerCount, 2);
    assert.equal(frame.warningCount, 5);
  });

  it('maps canonical action kinds to clinician-facing labels without changing kinds', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace(),
      semanticState: semanticState({ nextAction: {
        kind: 'review-learning-priorities',
        label: 'Review learning priorities',
        reason: 'Candidate requires review.',
      } }),
    });

    assert.equal(frame.nextAction.kind, 'review-learning-priorities');
    assert.equal(frame.nextAction.label, 'Review Learning Priorities');
  });

  it('keeps exactly three clinician-facing stages with concise guidance', () => {
    const frame = buildTeachingPlanFrame({
      workspace: workspace({ candidateReview: 'PENDING_REVIEW' }),
      semanticState: semanticState(),
    });

    assert.deepEqual(frame.stages.map((stage) => stage.label), [
      'Learning Priorities',
      'Clinical Teaching Points',
      'Ready for Authoring',
    ]);
    assert.equal(frame.stages.every((stage) => Boolean(stage.detail)), true);
    assert.equal(frame.status, 'In review');
  });
});

function stageStatuses(frame: ReturnType<typeof buildTeachingPlanFrame>) {
  return frame.stages.map((stage) => [stage.label, stage.status]);
}

function workspace(input: {
  candidateReview?: string;
  candidateApplication?: string;
  briefVersion?: number | null;
  briefAuthoritative?: boolean;
  ruleIds?: string[];
  scaffoldBlockers?: string[];
  scaffoldReady?: boolean;
} = {}) {
  return {
    editorialBrief: { version: input.briefVersion ?? null },
    editorialBriefCandidates: {
      items: input.candidateReview || input.candidateApplication
        ? [{
            generatedAt: '2026-01-01T00:00:00.000Z',
            reviewStatus: input.candidateReview ?? null,
            applicationStatus: input.candidateApplication ?? null,
          }]
        : [],
    },
    scaffoldReadiness: {
      metadata: { blockers: input.scaffoldBlockers ?? [] },
      scaffold: {
        ready: input.scaffoldReady ?? false,
        blockers: input.scaffoldBlockers ?? [],
      },
      authority: {
        ready: input.scaffoldReady ?? false,
        brief: { authoritative: input.briefAuthoritative ?? false },
        teachingRules: {
          authoritativeRuleIds: input.ruleIds ?? [],
          unsatisfiedObligations: [],
        },
      },
    },
  } as unknown as DiagnosisEditorialWorkspace;
}

function semanticState(input: {
  briefAuthoritative?: boolean;
  ruleCandidates?: number;
  blockers?: number;
  warnings?: number;
  nextAction?: { kind: string; label: string; reason: string };
} = {}) {
  return {
    learningPriorities: {
      authoritative: input.briefAuthoritative ?? false,
    },
    clinicalTeachingPoints: {
      authoritativeCount: 0,
      candidateCount: input.ruleCandidates ?? 0,
      needsReviewCount: 0,
    },
    teachingPlan: { state: 'IN_PROGRESS' },
    findings: {
      blockers: Array.from({ length: input.blockers ?? 0 }),
      warnings: Array.from({ length: input.warnings ?? 0 }),
    },
    scopedCounts: {
      teachingPlanBlockers: input.blockers ?? 0,
      teachingPlanWarnings: input.warnings ?? 0,
    },
    nextAction: input.nextAction ?? {
      kind: 'start-teaching-plan',
      label: 'Start Teaching Plan',
      reason: 'Teaching Plan is not started.',
    },
  } as unknown as WorkspaceSemanticState;
}
