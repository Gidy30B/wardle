import {
  createContext,
  useContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

import type { DiagnosisWorkspacePrimaryNavItem } from '../features/editorial/workspace/viewModels/diagnosisWorkspaceNavigation.ts';
import type { WorkspaceWorkflowId } from '../features/editorial/workspace/viewModels/workflowNavigationViewModel.ts';

export type DiagnosisWorkspaceSidebarNavigation = {
  kind: 'diagnosisWorkspace';
  activeWorkflowId: WorkspaceWorkflowId;
  items: DiagnosisWorkspacePrimaryNavItem[];
  onSelectWorkflow: (workflowId: WorkspaceWorkflowId) => void;
};

export type DiagnosisWorkspaceTopbarContext = {
  editorialTargetUrl: '/editorial';
  diagnosisLabel: string;
};

export type SidebarNavigationContextValue = {
  diagnosisNavigation: DiagnosisWorkspaceSidebarNavigation | null;
  setDiagnosisNavigation: Dispatch<
    SetStateAction<DiagnosisWorkspaceSidebarNavigation | null>
  >;
  diagnosisTopbar: DiagnosisWorkspaceTopbarContext | null;
  setDiagnosisTopbar: Dispatch<
    SetStateAction<DiagnosisWorkspaceTopbarContext | null>
  >;
};

const SidebarNavigationContext =
  createContext<SidebarNavigationContextValue | null>(null);

export function SidebarNavigationProvider({
  value,
  children,
}: {
  value: SidebarNavigationContextValue;
  children: ReactNode;
}) {
  return (
    <SidebarNavigationContext.Provider value={value}>
      {children}
    </SidebarNavigationContext.Provider>
  );
}

export function useSidebarNavigation() {
  const value = useContext(SidebarNavigationContext);
  if (!value) {
    throw new Error(
      'useSidebarNavigation must be used within SidebarNavigationProvider',
    );
  }
  return value;
}
