import {
  generateDiagnosisEditorialBrief,
  reviewDiagnosisEditorialBrief,
} from '../../../../api/admin.ts';
import type {
  EditorialBriefActionPayload,
  WorkspaceActionExecutor,
} from './workspaceActionTypes.ts';

export const runEditorialBriefAction: WorkspaceActionExecutor = (
  actionId,
  payload,
  context,
) => {
  const actionPayload = payload as EditorialBriefActionPayload;

  switch (actionId) {
    case 'editorialBrief.generate':
      return generateDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
      );
    case 'editorialBrief.reviewApprove':
      return reviewDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
        buildDiagnosisEditorialBriefReviewPayload(
          context.diagnosisRegistryId,
          actionPayload,
          'approve',
        ),
      );
    case 'editorialBrief.reviewReject':
      return reviewDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
        buildDiagnosisEditorialBriefReviewPayload(
          context.diagnosisRegistryId,
          actionPayload,
          'reject',
        ),
      );
    case 'editorialBrief.requestChanges':
      return reviewDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
        buildDiagnosisEditorialBriefReviewPayload(
          context.diagnosisRegistryId,
          actionPayload,
          'request_changes',
        ),
      );
    default:
      throw new Error(`Unsupported Editorial Brief action: ${actionId}`);
  }
};

export function buildDiagnosisEditorialBriefReviewPayload(
  diagnosisRegistryId: string,
  payload: EditorialBriefActionPayload,
  action: 'approve' | 'reject' | 'request_changes',
) {
  if (!payload.expectedVersion) {
    throw new Error('Editorial Brief review requires expectedVersion.');
  }
  return {
    action,
    expectedVersion: payload.expectedVersion,
    idempotencyKey:
      payload.idempotencyKey ??
      `editorial-brief-review:${diagnosisRegistryId}:v${payload.expectedVersion}:${action}`,
    rationale:
      payload.note ??
      (action === 'approve'
        ? null
        : action === 'reject'
          ? 'Rejected during Editorial Brief review.'
          : 'Changes requested during Editorial Brief review.'),
  };
}
