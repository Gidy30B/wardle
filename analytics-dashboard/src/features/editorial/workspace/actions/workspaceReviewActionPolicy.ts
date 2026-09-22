import {
  canRunWorkspaceAction,
  isWorkspaceActionId,
  requiresConfirmation,
} from './workspaceActionRegistry.ts';
import type {
  WorkspaceActionAccess,
  WorkspaceActionId,
  WorkspaceActionPayload,
} from './workspaceActionTypes.ts';

export type SafeReviewSubject = {
  kind:
    | 'teachingRule'
    | 'editorialBrief'
    | 'editorialBriefCandidate'
    | 'evidenceRelationship'
    | 'reasoningPath'
    | 'clueRevision'
    | 'unsupportedClaim'
    | 'educationRevision'
    | 'educationCandidate'
    | 'educationPublication'
    | 'caseDraft'
    | 'caseRevision'
    | 'aiDraft'
    | 'publication'
    | 'publicationAuthorization'
    | 'lifecycle'
    | 'delete'
    | 'bulk'
    | 'generation';
  sourceId?: string | null;
  status?: string | null;
  repairable?: boolean;
  raw?: unknown;
};

export type ReviewItemActionSource = {
  kind: string;
  sourceId: string | null;
  reviewStatus?: string | null;
  repairable?: boolean;
  raw?: unknown;
};

export type WorkflowActionPolicyState =
  | 'wired'
  | 'deferred'
  | 'blockedByPermission'
  | 'blockedByConfirmationRequirement'
  | 'notApplicable';

export type WorkflowActionPolicyDecision = {
  actionId: WorkspaceActionId | null;
  state: WorkflowActionPolicyState;
};

const WORKFLOW_SAFE_ACTIONS = new Set<WorkspaceActionId>([
  'teachingRule.approve',
  'teachingRule.reject',
  'teachingRule.requestChanges',
  'editorialBrief.generate',
  'editorialBrief.reviewApprove',
  'editorialBrief.reviewReject',
  'editorialBrief.requestChanges',
  'editorialBriefCandidate.accept',
  'editorialBriefCandidate.reject',
  'editorialBriefCandidate.requestChanges',
  'editorialBriefCandidate.apply',
  'evidence.approveRelationship',
  'evidence.rejectRelationship',
  'reasoningPath.approve',
  'reasoningPath.reject',
  'reasoningPath.requestChanges',
  'clueRevision.approve',
  'clueRevision.reject',
  'clueRevision.requestChanges',
  'clueRevision.supersede',
  'caseDraft.accept',
  'caseDraft.reject',
  'caseDraft.requestChanges',
  'educationCandidate.accept',
  'educationCandidate.reject',
  'educationCandidate.requestChanges',
  'educationCandidate.apply',
  'educationRevision.approve',
  'educationRevision.reject',
  'educationRevision.requestChanges',
  'educationPublication.authorizeRevision',
  'educationPublication.withdraw',
  'caseRevision.startReview',
  'caseRevision.approve',
  'publication.authorizeRevision',
  'education.repairUnsupportedClaim',
  'education.generate',
  'education.regenerateSection',
]);

export function getReviewItemActions(
  subject: SafeReviewSubject,
): WorkspaceActionId[] {
  if (!subject.sourceId) return [];

  return applicableActions(subject).filter(
    (actionId) =>
      isActionSafeForWorkflowShell(actionId) &&
      !requiresConfirmation(actionId),
  );
}

export const getSafeReviewActionIds = getReviewItemActions;

export function getDeferredReviewItemActions(
  subject: SafeReviewSubject,
): WorkspaceActionId[] {
  if (!subject.sourceId) return [];

  return applicableActions(subject).filter(
    (actionId) =>
      !isActionSafeForWorkflowShell(actionId) || requiresConfirmation(actionId),
  );
}

export function isActionSafeForWorkflowShell(actionId: string): boolean {
  return isWorkspaceActionId(actionId) && WORKFLOW_SAFE_ACTIONS.has(actionId);
}

export function classifyReviewItemActions(
  subject: SafeReviewSubject,
  access: WorkspaceActionAccess,
): WorkflowActionPolicyDecision[] {
  if (!subject.sourceId) {
    return [{ actionId: null, state: 'notApplicable' }];
  }

  const actions = applicableActions(subject);
  if (!actions.length) {
    return [
      {
        actionId: null,
        state:
          subject.kind === 'aiDraft' || subject.kind === 'bulk'
            ? 'deferred'
            : 'notApplicable',
      },
    ];
  }

  return actions.map((actionId) => ({
    actionId,
    state: actionPolicyState(actionId, access),
  }));
}

export function getReviewActionSubject(
  item: ReviewItemActionSource,
): SafeReviewSubject | null {
  const common = {
    sourceId: item.sourceId,
    status: item.reviewStatus,
    raw: item.raw,
  };

  switch (item.kind) {
    case 'teaching_rule':
      return { kind: 'teachingRule', ...common };
    case 'editorial_brief':
      return { kind: 'editorialBrief', ...common };
    case 'editorial_brief_candidate':
      return { kind: 'editorialBriefCandidate', ...common };
    case 'evidence_relationship':
      return { kind: 'evidenceRelationship', ...common };
    case 'reasoning_path':
      return { kind: 'reasoningPath', ...common };
    case 'clue_revision_draft':
      return { kind: 'clueRevision', ...common };
    case 'clinical_case_draft':
      return { kind: 'caseDraft', ...common };
    case 'education_candidate':
      return { kind: 'educationCandidate', ...common };
    case 'education_revision':
      return { kind: 'educationRevision', ...common };
    case 'education_publication':
      return { kind: 'educationPublication', ...common };
    case 'case_revision':
      return { kind: 'caseRevision', ...common };
    case 'publication_authorization':
      return { kind: 'publicationAuthorization', ...common };
    case 'unsupported_claim':
      return {
        kind: 'unsupportedClaim',
        ...common,
        repairable: item.repairable,
      };
    default:
      return null;
  }
}

export function getReviewActionPayload(
  actionId: WorkspaceActionId,
  sourceId: string,
  source?: { raw?: unknown },
): WorkspaceActionPayload {
  if (actionId.startsWith('teachingRule.')) {
    const raw = recordPayload(source);
    const projectedRaw = recordPayload({ raw: raw.raw });
    return {
      ruleId: sourceId,
      expectedRevisionId:
        stringValue(raw.expectedRevisionId) ??
        stringValue(raw.currentRevisionId) ??
        stringValue(projectedRaw.currentRevisionId),
      expectedVersion:
        numberValue(raw.expectedVersion) ??
        numberValue(raw.version) ??
        numberValue(projectedRaw.version),
      note:
        actionId === 'teachingRule.requestChanges'
          ? 'Workspace Teaching Rule changes requested.'
          : actionId === 'teachingRule.reject'
            ? 'Workspace Teaching Rule rejected.'
            : undefined,
    };
  }
  if (actionId.startsWith('editorialBrief.')) {
    const raw = recordPayload(source);
    const projectedRaw = recordPayload({ raw: raw.raw });
    const expectedVersion =
      numberValue(raw.expectedVersion) ??
      numberValue(raw.version) ??
      numberValue(projectedRaw.version);
    if (actionId === 'editorialBrief.reviewApprove') {
      return {
        action: 'approve',
        expectedVersion,
        note: 'Workspace Editorial Brief approval.',
      };
    }
    if (actionId === 'editorialBrief.reviewReject') {
      return {
        action: 'reject',
        expectedVersion,
        note: 'Workspace Editorial Brief rejection.',
      };
    }
    if (actionId === 'editorialBrief.requestChanges') {
      return {
        action: 'request_changes',
        expectedVersion,
        note: 'Workspace Editorial Brief changes requested.',
      };
    }
  }
  if (actionId === 'editorialBrief.generate') return {};
  if (actionId.startsWith('editorialBriefCandidate.')) {
    return { candidateId: sourceId };
  }
  if (actionId.startsWith('evidence.')) return { relationshipId: sourceId };
  if (actionId.startsWith('reasoningPath.')) {
    return { reasoningPathId: sourceId };
  }
  if (actionId.startsWith('clueRevision.')) return { draftId: sourceId };
  if (actionId.startsWith('caseDraft.')) return { draftId: sourceId };
  if (actionId.startsWith('educationCandidate.')) {
    return {
      candidateId: sourceId,
      note: 'Workspace review decision.',
    };
  }
  if (actionId.startsWith('educationRevision.')) {
    const raw = recordPayload(source);
    return {
      educationId: stringValue(raw.educationId),
      revisionId: stringValue(raw.revisionId) ?? sourceId,
      expectedVersion: numberValue(raw.expectedVersion),
      note: 'Workspace Education revision decision.',
    };
  }
  if (actionId.startsWith('educationPublication.')) {
    const raw = recordPayload(source);
    return {
      educationId: stringValue(raw.educationId),
      revisionId: stringValue(raw.revisionId) ?? sourceId,
      expectedVersion: numberValue(raw.expectedVersion),
      expectedApprovalDecisionId: stringValue(raw.expectedApprovalDecisionId),
      expectedActivePublicationDecisionId: stringValue(
        raw.expectedActivePublicationDecisionId,
      ),
      publicationDecisionId: stringValue(raw.publicationDecisionId),
      note: 'Workspace Education publication decision.',
    };
  }
  if (actionId.startsWith('caseRevision.')) {
    const raw = recordPayload(source);
    return {
      caseId: stringValue(raw.caseId) ?? sourceId,
      revisionId: stringValue(raw.revisionId),
      reviewId: stringValue(raw.reviewId) ?? null,
    };
  }
  if (actionId === 'publication.authorizeRevision') {
    const raw = recordPayload(source);
    return {
      caseId: stringValue(raw.caseId) ?? sourceId,
      revisionId: stringValue(raw.revisionId),
      expectedApprovalDecisionId: stringValue(raw.expectedApprovalDecisionId),
      expectedMaterialContextHash: stringValue(raw.expectedMaterialContextHash),
      expectedValidationRunId: stringValue(raw.expectedValidationRunId),
      expectedActivePublicationDecisionId: stringValue(
        raw.expectedActivePublicationDecisionId,
      ),
    };
  }
  if (actionId === 'education.repairUnsupportedClaim') {
    return { claimId: sourceId };
  }
  return {};
}

export function getWorkspaceActionPendingKey(
  actionId: WorkspaceActionId,
  subjectId: string,
): string {
  return `${actionId}:${subjectId}`;
}

function applicableActions(subject: SafeReviewSubject): WorkspaceActionId[] {
  if (subject.kind === 'teachingRule') {
    if (subject.status === 'CANDIDATE') {
      return [
        'teachingRule.approve',
        'teachingRule.reject',
        'teachingRule.requestChanges',
      ];
    }
    if (subject.status === 'NEEDS_REVIEW') {
      return ['teachingRule.approve', 'teachingRule.reject'];
    }
  }

  if (
    subject.kind === 'evidenceRelationship' &&
    subject.status === 'CANDIDATE'
  ) {
    return ['evidence.approveRelationship', 'evidence.rejectRelationship'];
  }

  if (subject.kind === 'reasoningPath' && subject.status === 'CANDIDATE') {
    return [
      'reasoningPath.approve',
      'reasoningPath.reject',
      'reasoningPath.requestChanges',
    ];
  }

  if (subject.kind === 'clueRevision') {
    if (isPendingClueRevisionStatus(subject.status)) {
      return [
        'clueRevision.approve',
        'clueRevision.reject',
        'clueRevision.requestChanges',
        'clueRevision.supersede',
      ];
    }
    if (subject.status === 'APPROVED') return ['clueRevision.apply'];
  }

  if (subject.kind === 'caseDraft') {
    if (subject.status === 'PENDING_REVIEW') {
      return [
        'caseDraft.accept',
        'caseDraft.requestChanges',
        'caseDraft.reject',
      ];
    }
    if (subject.status === 'ACCEPTED') return ['caseDraft.apply'];
  }

  if (subject.kind === 'editorialBrief') {
    if (subject.status === 'DRAFT' || subject.status === 'NEEDS_REVIEW') {
      return [
        'editorialBrief.reviewApprove',
        'editorialBrief.requestChanges',
        'editorialBrief.reviewReject',
      ];
    }
    if (subject.status === 'APPROVED') {
      return ['editorialBrief.reviewApprove', 'editorialBrief.reviewReject'];
    }
  }

  if (subject.kind === 'editorialBriefCandidate') {
    if (subject.status === 'PENDING_REVIEW') {
      return [
        'editorialBriefCandidate.accept',
        'editorialBriefCandidate.requestChanges',
        'editorialBriefCandidate.reject',
      ];
    }
    if (subject.status === 'ACCEPTED') return ['editorialBriefCandidate.apply'];
  }

  if (subject.kind === 'educationCandidate') {
    if (subject.status === 'PENDING_REVIEW') {
      return [
        'educationCandidate.accept',
        'educationCandidate.requestChanges',
        'educationCandidate.reject',
      ];
    }
    if (subject.status === 'ACCEPTED') return ['educationCandidate.apply'];
  }

  if (subject.kind === 'educationRevision') {
    if (subject.status === 'NEEDS_REVIEW') {
      return [
        'educationRevision.approve',
        'educationRevision.requestChanges',
        'educationRevision.reject',
      ];
    }
  }

  if (subject.kind === 'educationPublication') {
    const raw = recordPayload(subject);
    if (subject.status === 'READY' && raw.ready === true) {
      return ['educationPublication.authorizeRevision'];
    }
    if (raw.publicationDecisionId) {
      return ['educationPublication.withdraw'];
    }
  }

  if (subject.kind === 'caseRevision') {
    if (subject.status === 'NEEDS_REVIEW') return ['caseRevision.startReview'];
    if (subject.status === 'IN_REVIEW') return ['caseRevision.approve'];
  }

  if (subject.kind === 'publicationAuthorization') {
    const raw = recordPayload(subject);
    if (subject.status === 'READY' && raw.ready === true) {
      return ['publication.authorizeRevision'];
    }
    return [];
  }

  if (subject.kind === 'unsupportedClaim' && subject.repairable) {
    return ['education.repairUnsupportedClaim'];
  }

  if (subject.kind === 'generation') {
    return subject.status === 'editorialBrief'
      ? ['editorialBrief.generate']
      : ['teachingRule.generateCandidates'];
  }
  if (subject.kind === 'lifecycle') {
    return ['publication.performLifecycleAction'];
  }
  if (subject.kind === 'publication') {
    return ['publication.markCaseReady'];
  }
  if (subject.kind === 'delete') return ['caseCoverage.delete'];

  return [];
}

function actionPolicyState(
  actionId: WorkspaceActionId,
  access: WorkspaceActionAccess,
): WorkflowActionPolicyState {
  if (requiresConfirmation(actionId)) {
    return 'blockedByConfirmationRequirement';
  }
  if (!isActionSafeForWorkflowShell(actionId)) return 'deferred';
  if (!canRunWorkspaceAction(actionId, access)) return 'blockedByPermission';
  return 'wired';
}

function isPendingClueRevisionStatus(status: string | null | undefined) {
  return [
    'DRAFT',
    'REVIEW_REQUIRED',
    'PENDING_REVIEW',
    'NEEDS_CHANGES',
    'pending',
    'needs_review',
  ].includes(status ?? '');
}

function recordPayload(source?: { raw?: unknown }): Record<string, unknown> {
  return source?.raw &&
    typeof source.raw === 'object' &&
    !Array.isArray(source.raw)
    ? (source.raw as Record<string, unknown>)
    : {};
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.length ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : undefined;
}
