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
        actionPayload.action ?? 'approve',
      );
    case 'editorialBrief.reviewReject':
      return reviewDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
        actionPayload.action ?? 'deprecate',
      );
    case 'editorialBrief.requestChanges':
      return reviewDiagnosisEditorialBrief(
        context.client,
        context.diagnosisRegistryId,
        actionPayload.action ?? 'needs_review',
      );
    default:
      throw new Error(`Unsupported Editorial Brief action: ${actionId}`);
  }
};
