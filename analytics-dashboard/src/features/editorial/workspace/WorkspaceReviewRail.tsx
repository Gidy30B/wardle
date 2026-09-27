import StatusBadge from '../../../components/ui/StatusBadge';
import { ReviewQueueItem } from './components/ReviewQueueItem.tsx';
import { CompactPanel } from './EditorialPrimitives.tsx';
import type {
  EditorialWorkflowViewModel,
  WorkflowTone,
} from './viewModels/editorialWorkflowViewModel.ts';
import type {
  WorkspaceBoardId,
  WorkspacePacketTarget,
  WorkspaceWorkflowId,
} from './viewModels/workflowNavigationViewModel.ts';
import type {
  WorkspaceActionAccess,
  WorkspaceActionRequestHandler,
} from './actions/workspaceActionTypes.ts';

export function WorkspaceReviewRail({
  viewModel,
  activeWorkflowId,
  actionAccess,
  pendingAction,
  onRunAction,
  onNavigate,
}: {
  viewModel: EditorialWorkflowViewModel;
  activeWorkflowId: WorkspaceWorkflowId;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onNavigate?: (target: {
    workflowId: WorkspaceWorkflowId;
    boardId?: WorkspaceBoardId | null;
    packetType?: WorkspacePacketTarget['type'] | null;
    packetId?: string | null;
  }) => void;
}) {
  const activeWorkflow = viewModel.workflows[activeWorkflowId];
  const globalItems = viewModel.reviewQueue.items.slice(0, 5);
  const activeItems = viewModel.reviewQueue.items
    .filter((item) => item.targetWorkflow === activeWorkflowId)
    .slice(0, 3);
  const blockerCount = viewModel.reviewQueue.items.filter(
    (item) => item.severity === 'blocker',
  ).length;

  if (activeWorkflowId === 'teaching') {
    const frame = viewModel.teaching.presentation.teachingPlanFrame;
    const actionBoard = nextActionBoard(viewModel.teaching.presentation.primaryAction.kind);
    const learningPriorities = viewModel.teaching.editorialBrief;
    const candidate = learningPriorities.candidates.find(
      (item) => item.id === learningPriorities.defaultCandidateId,
    );
    const attention = [
      ...(candidate && candidate.mimicSummary.unresolved > 0
        ? [`${candidate.mimicSummary.unresolved} unresolved mimic ${candidate.mimicSummary.unresolved === 1 ? 'identity' : 'identities'}`]
        : []),
      ...(candidate
        ? [`Candidate: ${candidate.status.review} / ${candidate.status.application}`]
        : []),
      ...learningPriorities.scaffoldReadiness.blockers,
    ].slice(0, 4);
    return (
      <aside
        data-testid="workspace-review-rail"
        className="hidden space-y-2 text-[0.8125rem] xl:sticky xl:top-20 xl:block xl:self-start"
      >
        <CompactPanel title="Current objective" subtitle="Complete Learning Priorities review">
          <p className="text-sm font-semibold text-slate-100">
            {frame.nextAction.label}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-400">{frame.nextAction.reason}</p>
          {onNavigate && actionBoard ? (
            <button
              type="button"
              className="mt-3 rounded-md border border-[var(--color-teal)]/40 bg-[var(--color-teal-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-teal)] transition hover:bg-[var(--color-teal)]/20"
              onClick={() => onNavigate({ workflowId: 'teaching', boardId: actionBoard })}
            >
              Review
            </button>
          ) : null}
        </CompactPanel>

        <CompactPanel title="Needs attention" subtitle={`${frame.blockerCount} blocker${frame.blockerCount === 1 ? '' : 's'} · ${frame.warningCount} warning${frame.warningCount === 1 ? '' : 's'}`}>
          {attention.length ? (
            <ul className="space-y-2 text-sm leading-5 text-slate-300">
              {attention.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : (
            <p className="text-sm leading-5 text-slate-400">No current Teaching Plan blockers are projected.</p>
          )}
          {onNavigate ? (
            <button
              type="button"
              className="mt-3 rounded-md border border-[var(--color-navy-border)] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/5"
              onClick={() => onNavigate({ workflowId: 'reviewQueue' })}
            >
              View findings
            </button>
          ) : null}
        </CompactPanel>

        <CompactPanel title="Identity progression">
          <p className="text-xs leading-5 text-slate-400">
            UNRESOLVED <span className="px-1 text-slate-600">→</span> REGISTRY CANDIDATE <span className="px-1 text-slate-600">→</span> RESOLVED
          </p>
        </CompactPanel>
      </aside>
    );
  }

  return (
    <aside
      data-testid="workspace-review-rail"
      className="hidden space-y-2 text-[0.8125rem] xl:sticky xl:top-20 xl:block xl:self-start"
    >
      <CompactPanel
        title={activeWorkflow.label}
        subtitle={activeWorkflow.question}
        action={
          <StatusBadge
            status={activeWorkflow.tone}
            tone={toneToBadge(activeWorkflow.tone)}
          />
        }
      >
        <p className="mb-3 text-sm leading-6 text-slate-400">
          {activeWorkflow.verdict}
        </p>
        <ReviewItemList
          title="Workflow findings"
          emptyText="No findings for this workflow."
          items={activeItems}
          actionAccess={actionAccess}
          pendingAction={pendingAction}
          onRunAction={onRunAction}
          onNavigate={onNavigate}
        />
      </CompactPanel>

      <CompactPanel
        title="Editorial review queue"
        subtitle={`${blockerCount} blocker${blockerCount !== 1 ? 's' : ''} total`}
      >
        <ReviewItemList
          title="Blockers and warnings"
          emptyText="No review items pending."
          items={globalItems}
          actionAccess={actionAccess}
          pendingAction={pendingAction}
          onRunAction={onRunAction}
          onNavigate={onNavigate}
        />
      </CompactPanel>
    </aside>
  );
}

function nextActionBoard(kind: string): WorkspaceBoardId | null {
  if (kind.includes('learning-priorities') || kind.includes('editorial-brief')) {
    return 'editorialBrief';
  }
  if (kind.includes('teaching') || kind.includes('clinical-distinction')) {
    return 'teachingRules';
  }
  return null;
}

function ReviewItemList({
  title,
  emptyText,
  items,
  actionAccess,
  pendingAction,
  onRunAction,
  onNavigate,
}: {
  title: string;
  emptyText: string;
  items: EditorialWorkflowViewModel['reviewQueue']['items'];
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onNavigate?: (target: {
    workflowId: WorkspaceWorkflowId;
    boardId?: WorkspaceBoardId | null;
    packetType?: WorkspacePacketTarget['type'] | null;
    packetId?: string | null;
  }) => void;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
        {title}
      </p>
      {items.length ? (
        <div className="mt-2 space-y-2">
          {items.map((item) => (
            <ReviewQueueItem
              key={item.id}
              item={item}
              compact
              actionAccess={actionAccess}
              pendingAction={pendingAction}
              onRunAction={onRunAction}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm leading-6 text-slate-400">{emptyText}</p>
      )}
    </div>
  );
}

function toneToBadge(tone: WorkflowTone) {
  if (tone === 'danger') return 'danger';
  if (tone === 'warning') return 'warning';
  if (tone === 'success') return 'success';
  return 'info';
}
