import type { DiagnosisEditorialWorkspace } from '../../../api/admin';
import { buildWorkspaceSemanticState } from './viewModels/workspaceSemanticState';
import { buildWorkspacePresentationModeViewModel } from './viewModels/workspacePresentationModeViewModel';
import { buildDiagnosisWorkspaceHeader } from './viewModels/diagnosisWorkspaceNavigation';
import type { WorkspaceTab } from './workspaceTypes';
import { WORKSPACE_TABS } from './workspaceTypes';

export function WorkspaceHeader({
  workspace,
}: {
  workspace: DiagnosisEditorialWorkspace;
}) {
  const semanticState = buildWorkspaceSemanticState(workspace);
  const presentation = buildWorkspacePresentationModeViewModel({
    workspace,
    semanticState,
  });
  const header = buildDiagnosisWorkspaceHeader({
    diagnosis: workspace.diagnosis,
    modeLabel: presentation.modeLabel.replace(' mode', ''),
  });

  return (
    <section className="border-b border-[var(--color-navy-border)] pb-5 text-white">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold uppercase sm:text-3xl">
            {header.diagnosisName}
          </h1>
          {header.context ? (
            <p className="mt-2 text-sm text-slate-400">{header.context}</p>
          ) : null}
        </div>
        <span className="shrink-0 text-sm font-medium text-[var(--color-teal)]">
          {header.modeLabel}
        </span>
      </div>
    </section>
  );
}

export function TabBar({
  activeTab,
  onChange,
}: {
  activeTab: WorkspaceTab;
  onChange: (tab: WorkspaceTab) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-1">
      <div className="flex min-w-max gap-1">
        {WORKSPACE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`workspace-tab-${tab.id}`}
            aria-pressed={activeTab === tab.id}
            onClick={() => onChange(tab.id)}
            className={[
              'rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors sm:px-4',
              activeTab === tab.id
                ? 'bg-[var(--color-teal)]/12 text-[var(--color-teal)] ring-1 ring-[var(--color-teal)]/25 font-semibold'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
