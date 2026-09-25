import type { WorkspaceWorkflowId } from './workflowNavigationViewModel.ts';

export type DiagnosisWorkspacePrimaryNavItem = {
  workflowId: Exclude<WorkspaceWorkflowId, 'reviewQueue'>;
  label: string;
};

export const DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS: DiagnosisWorkspacePrimaryNavItem[] =
  [
    { workflowId: 'overview', label: 'Overview' },
    { workflowId: 'teaching', label: 'Teaching Plan' },
    { workflowId: 'reasoning', label: 'Diagnostic Reasoning' },
    { workflowId: 'content', label: 'Education' },
    { workflowId: 'cases', label: 'Clinical Cases' },
    { workflowId: 'publish', label: 'Publish' },
  ];

export function isPrimaryDiagnosisWorkspaceWorkflow(
  workflowId: WorkspaceWorkflowId,
): workflowId is DiagnosisWorkspacePrimaryNavItem['workflowId'] {
  return DIAGNOSIS_WORKSPACE_PRIMARY_NAV_ITEMS.some(
    (item) => item.workflowId === workflowId,
  );
}
