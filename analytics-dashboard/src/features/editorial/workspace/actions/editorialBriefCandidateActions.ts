import {
  applyDiagnosisEditorialBriefCandidate,
  resolveDiagnosisEditorialBriefCandidateMimic,
  reviewDiagnosisEditorialBriefCandidate,
} from '../../../../api/admin.ts';
import type {
  EditorialBriefCandidateActionPayload,
  WorkspaceActionExecutor,
} from './workspaceActionTypes.ts';

export const runEditorialBriefCandidateAction: WorkspaceActionExecutor = (
  actionId,
  payload,
  context,
) => {
  const actionPayload = payload as EditorialBriefCandidateActionPayload;
  const candidateId = requireCandidateId(actionPayload);

  switch (actionId) {
    case 'editorialBriefCandidate.accept':
      return reviewDiagnosisEditorialBriefCandidate(
        context.client,
        context.diagnosisRegistryId,
        candidateId,
        {
          action: 'accept',
          rationale: requireNote(actionPayload),
        },
      );
    case 'editorialBriefCandidate.reject':
      return reviewDiagnosisEditorialBriefCandidate(
        context.client,
        context.diagnosisRegistryId,
        candidateId,
        {
          action: 'reject',
          rationale: requireNote(actionPayload),
        },
      );
    case 'editorialBriefCandidate.requestChanges':
      return reviewDiagnosisEditorialBriefCandidate(
        context.client,
        context.diagnosisRegistryId,
        candidateId,
        {
          action: actionPayload.decision ?? 'request_changes',
          rationale: requireNote(actionPayload),
        },
      );
    case 'editorialBriefCandidate.resolveMimicIdentity':
      return resolveDiagnosisEditorialBriefCandidateMimic(
        context.client,
        context.diagnosisRegistryId,
        candidateId,
        requireProposalIndex(actionPayload),
        {
          selectedDiagnosisRegistryId: requireSelectedDiagnosisRegistryId(
            actionPayload,
          ),
          rationale: actionPayload.note ?? null,
        },
      );
    case 'editorialBriefCandidate.apply':
      return applyDiagnosisEditorialBriefCandidate(
        context.client,
        context.diagnosisRegistryId,
        candidateId,
        {
          idempotencyKey:
            actionPayload.idempotencyKey ??
            `editorial-brief-candidate-apply-${candidateId}`,
        },
      );
    default:
      throw new Error(`Unsupported Editorial Brief candidate action: ${actionId}`);
  }
};

function requireCandidateId(
  payload: EditorialBriefCandidateActionPayload,
): string {
  if (!payload.candidateId) {
    throw new Error('Editorial Brief candidate action requires candidateId.');
  }
  return payload.candidateId;
}

function requireProposalIndex(
  payload: EditorialBriefCandidateActionPayload,
): number {
  if (
    typeof payload.proposalIndex !== 'number' ||
    !Number.isInteger(payload.proposalIndex) ||
    payload.proposalIndex < 0
  ) {
    throw new Error('Editorial Brief candidate mimic resolution requires a proposal index.');
  }
  return payload.proposalIndex;
}

function requireSelectedDiagnosisRegistryId(
  payload: EditorialBriefCandidateActionPayload,
): string {
  if (!payload.selectedDiagnosisRegistryId) {
    throw new Error('Editorial Brief candidate mimic resolution requires a Registry identity.');
  }
  return payload.selectedDiagnosisRegistryId;
}

function requireNote(payload: EditorialBriefCandidateActionPayload): string {
  const note = payload.note?.trim();
  if (!note) {
    throw new Error('Editorial Brief candidate action requires a rationale.');
  }
  return note;
}
