import {
  generateDiagnosisTeachingRuleCandidates,
  reviewDiagnosisTeachingRule,
  seedLegacyDiagnosisTeachingRules,
} from '../../../../api/admin.ts';
import type {
  TeachingRuleActionPayload,
  WorkspaceActionExecutor,
} from './workspaceActionTypes.ts';

export const runTeachingRuleAction: WorkspaceActionExecutor = (
  actionId,
  payload,
  context,
) => {
  const actionPayload = payload as TeachingRuleActionPayload;

  switch (actionId) {
    case 'teachingRule.approve':
      return reviewDiagnosisTeachingRule(
        context.client,
        requireRuleId(actionPayload),
        buildDiagnosisTeachingRuleReviewPayload(actionPayload, 'approve'),
      );
    case 'teachingRule.reject':
      return reviewDiagnosisTeachingRule(
        context.client,
        requireRuleId(actionPayload),
        buildDiagnosisTeachingRuleReviewPayload(actionPayload, 'reject'),
      );
    case 'teachingRule.requestChanges':
      return reviewDiagnosisTeachingRule(
        context.client,
        requireRuleId(actionPayload),
        buildDiagnosisTeachingRuleReviewPayload(actionPayload, 'request_changes'),
      );
    case 'teachingRule.generateCandidates':
      return generateDiagnosisTeachingRuleCandidates(
        context.client,
        context.diagnosisRegistryId,
      );
    case 'teachingRule.seedLegacy':
      return seedLegacyDiagnosisTeachingRules(
        context.client,
        context.diagnosisRegistryId,
      );
    default:
      throw new Error(`Unsupported teaching rule action: ${actionId}`);
  }
};

function requireRuleId(payload: TeachingRuleActionPayload): string {
  if (!payload.ruleId) {
    throw new Error('Teaching rule action requires ruleId.');
  }
  return payload.ruleId;
}

export function buildDiagnosisTeachingRuleReviewPayload(
  payload: TeachingRuleActionPayload,
  action: 'approve' | 'reject' | 'request_changes',
) {
  const ruleId = requireRuleId(payload);
  if (!payload.expectedRevisionId || !payload.expectedVersion) {
    throw new Error(
      'Teaching rule review requires expectedRevisionId and expectedVersion.',
    );
  }
  return {
    action,
    expectedVersion: payload.expectedVersion,
    expectedRevisionId: payload.expectedRevisionId,
    idempotencyKey:
      payload.idempotencyKey ??
      `teaching-rule-review:${ruleId}:${payload.expectedRevisionId}:${action}`,
    rationale:
      payload.note ??
      (action === 'approve'
        ? null
        : action === 'reject'
          ? 'Rejected during Teaching Rule review.'
          : 'Changes requested during Teaching Rule review.'),
  };
}
