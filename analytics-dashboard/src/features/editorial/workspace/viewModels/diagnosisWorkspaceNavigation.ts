import type { WorkspaceWorkflowId } from './workflowNavigationViewModel.ts';

export type DiagnosisWorkspacePrimaryWorkflowId = Exclude<
  WorkspaceWorkflowId,
  'reviewQueue' | 'overview'
>;

export type DiagnosisWorkspacePrimaryNavItem = {
  workflowId: DiagnosisWorkspacePrimaryWorkflowId;
  label: string;
};

export const DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS: DiagnosisWorkspacePrimaryNavItem[] =
  [
    { workflowId: 'teaching', label: 'Teaching Plan' },
    { workflowId: 'reasoning', label: 'Diagnostic Reasoning' },
    { workflowId: 'content', label: 'Education' },
    { workflowId: 'cases', label: 'Clinical Cases' },
    { workflowId: 'publish', label: 'Publish' },
  ];

export const EDITORIAL_HOME_TARGET = '/editorial';

export function buildDiagnosisWorkspaceHeader(input: {
  diagnosis: {
    displayLabel?: string | null;
    canonicalName?: string | null;
    specialty?: string | null;
    category?: string | null;
    bodySystem?: string | null;
  };
  modeLabel?: string;
}) {
  const diagnosisName =
    nonEmpty(input.diagnosis.displayLabel) ??
    nonEmpty(input.diagnosis.canonicalName) ??
    'Diagnosis workspace';
  const context = [
    input.diagnosis.specialty,
    input.diagnosis.category,
    input.diagnosis.bodySystem,
  ]
    .map(nonEmpty)
    .filter((value): value is string => Boolean(value))
    .map(formatContextLabel)
    .join(' / ');

  return {
    breadcrumb: {
      label: 'Editorial',
      targetUrl: EDITORIAL_HOME_TARGET,
      currentLabel: diagnosisName,
    },
    diagnosisName,
    context: context || null,
    modeLabel: input.modeLabel ?? null,
  };
}

function nonEmpty(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed || null;
}

function formatContextLabel(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function isPrimaryDiagnosisWorkspaceWorkflow(
  workflowId: WorkspaceWorkflowId,
): workflowId is DiagnosisWorkspacePrimaryNavItem['workflowId'] {
  return DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.some(
    (item) => item.workflowId === workflowId,
  );
}
