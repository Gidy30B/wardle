import { runCaseDraftAction } from './caseDraftActions.ts';
import { runCaseRevisionAction } from './caseRevisionActions.ts';
import { runClueRevisionAction } from './clueRevisionActions.ts';
import { runEducationCandidateAction } from './educationCandidateActions.ts';
import {
  runEducationPublicationAction,
  runEducationRevisionAction,
} from './educationGovernanceActions.ts';
import { runEditorialBriefAction } from './editorialBriefActions.ts';
import { runEditorialBriefCandidateAction } from './editorialBriefCandidateActions.ts';
import { runEducationAction } from './educationActions.ts';
import { runEvidenceAction } from './evidenceActions.ts';
import {
  runCaseAnnotationAction,
  runCaseCoverageAction,
  runPublicationAction,
} from './publicationActions.ts';
import { runReasoningPathAction } from './reasoningPathActions.ts';
import { runTeachingRuleAction } from './teachingRuleActions.ts';
import {
  canRunWorkspaceAction,
  getWorkspaceActionDescriptor,
  isWorkspaceActionId,
  requiresConfirmation,
} from './workspaceActionRegistry.ts';
import type {
  WorkspaceActionExecutorMap,
  WorkspaceActionId,
  WorkspaceActionPayload,
  WorkspaceActionResult,
  WorkspaceActionRunnerContext,
} from './workspaceActionTypes.ts';

export const DEFAULT_WORKSPACE_ACTION_EXECUTORS: WorkspaceActionExecutorMap = {
  editorialBrief: runEditorialBriefAction,
  editorialBriefCandidate: runEditorialBriefCandidateAction,
  caseAnnotation: runCaseAnnotationAction,
  caseDraft: runCaseDraftAction,
  caseRevision: runCaseRevisionAction,
  caseCoverage: runCaseCoverageAction,
  claimRepair: runEducationAction,
  clueRevision: runClueRevisionAction,
  education: runEducationAction,
  educationCandidate: runEducationCandidateAction,
  educationPublication: runEducationPublicationAction,
  educationRevision: runEducationRevisionAction,
  evidence: runEvidenceAction,
  lifecycle: runPublicationAction,
  publication: runPublicationAction,
  reasoningPath: runReasoningPathAction,
  teachingRule: runTeachingRuleAction,
};

export async function runWorkspaceAction(
  actionId: WorkspaceActionId | string,
  payload: WorkspaceActionPayload = {},
  context: WorkspaceActionRunnerContext,
  executors: WorkspaceActionExecutorMap = DEFAULT_WORKSPACE_ACTION_EXECUTORS,
): Promise<WorkspaceActionResult> {
  if (!isWorkspaceActionId(actionId)) {
    return failure(actionId, 'Unknown workspace action.', 'Unknown action id.');
  }

  const descriptor = getWorkspaceActionDescriptor(actionId);

  if (!canRunWorkspaceAction(actionId, context.access)) {
    return failure(
      actionId,
      descriptor.failureMessage,
      descriptor.requiredAccess === 'seniorEditorial'
        ? 'Senior editorial access is required for this action.'
        : 'Editorial access is required for this action.',
    );
  }

  if (requiresConfirmation(actionId) && payload.confirmed !== true) {
    return failure(
      actionId,
      descriptor.failureMessage,
      'This action requires explicit confirmation.',
    );
  }

  const executor = executors[descriptor.domain];
  if (!executor) {
    return failure(
      actionId,
      descriptor.failureMessage,
      `No executor registered for ${descriptor.domain}.`,
    );
  }

  safeCall(context.showPending, descriptor.label);

  try {
    const data = await executor(actionId, payload, context);
    await context.refreshWorkspace();
    safeCall(context.showSuccess, descriptor.successMessage);

    return {
      ok: true,
      actionId,
      data,
      message: descriptor.successMessage,
    };
  } catch (error) {
    const errorText = toErrorMessage(error);
    const governedFailure = classifyGovernedFailure(errorText);
    if (governedFailure.refresh) {
      await context.refreshWorkspace();
    }
    safeCall(
      context.showError,
      `${descriptor.failureMessage} ${governedFailure.message}`,
    );

    return failure(actionId, descriptor.failureMessage, governedFailure.message);
  }
}

function classifyGovernedFailure(message: string): {
  message: string;
  refresh: boolean;
} {
  const normalized = message.toLowerCase();
  if (
    normalized.includes('stale education governance command') ||
    normalized.includes('stale education approval') ||
    normalized.includes('stale education publication') ||
    normalized.includes('education changed since this view was loaded') ||
    normalized.includes('education candidate base version is stale') ||
    normalized.includes('editorial brief candidate base state is stale') ||
    normalized.includes('editorial_brief_candidate_stale_base') ||
    normalized.includes('stale editorial brief review') ||
    normalized.includes('stale_editorial_brief_version') ||
    normalized.includes('editorial brief review command no longer matches') ||
    normalized.includes('stale teaching rule review') ||
    normalized.includes('stale_teaching_rule_review') ||
    normalized.includes('stale teaching rule review idempotency state') ||
    normalized.includes('teaching rule changed since') ||
    normalized.includes('publication approval decision expectation is stale') ||
    normalized.includes('active education publication expectation is stale')
  ) {
    return {
      message:
        normalized.includes('teaching rule') ||
        normalized.includes('teaching_rule')
          ? 'This rule changed since you opened it. Refresh and review the latest revision.'
          : normalized.includes('editorial brief review') ||
            normalized.includes('stale_editorial_brief_version')
          ? 'This Editorial Brief changed since you opened it. Nothing was approved; the workspace has refreshed to show the current governed state.'
          : normalized.includes('editorial brief candidate') ||
          normalized.includes('editorial_brief_candidate_stale_base')
          ? 'The governed Editorial Brief changed since this candidate was generated. Nothing was applied; the workspace has refreshed to show the current governed state.'
          : 'Education changed since this review was opened. Nothing was applied; the workspace has refreshed to show the current governed state.',
      refresh: true,
    };
  }
  if (normalized.includes('already applied')) {
    return {
      message:
        'This candidate has already been applied. The workspace has refreshed so the resulting revision can be reviewed.',
      refresh: true,
    };
  }
  if (
    normalized.includes('already decided') ||
    normalized.includes('already has a current decision')
  ) {
    return {
      message:
        'This artifact already has a current decision. The workspace has refreshed to show the next available task.',
      refresh: true,
    };
  }
  if (
    normalized.includes('already published') ||
    normalized.includes('withdrawn') ||
    normalized.includes('superseded')
  ) {
    return {
      message:
        'Publication standing changed before this action completed. The workspace has refreshed to show current publication standing.',
      refresh: true,
    };
  }
  if (normalized.includes('unauthorized') || normalized.includes('forbidden')) {
    return {
      message: 'You do not hold authority for this decision.',
      refresh: false,
    };
  }
  if (normalized.includes('blocker')) {
    return {
      message:
        'Publication cannot be authorized until the listed blockers are resolved.',
      refresh: true,
    };
  }
  return { message, refresh: false };
}

function failure(
  actionId: WorkspaceActionId | string,
  message: string,
  error: string,
): WorkspaceActionResult {
  return {
    ok: false,
    actionId,
    message,
    error,
  };
}

function safeCall(
  callback: ((message: string) => void) | undefined,
  message: string,
) {
  try {
    callback?.(message);
  } catch {
    // Action callbacks are UI affordances; they must not make actions fail.
  }
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string' && error) {
    return error;
  }
  return 'Unknown error.';
}
