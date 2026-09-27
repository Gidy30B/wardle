import { WandSparkles } from 'lucide-react';

import { CurriculumCoverageBoard } from '../boards/CurriculumCoverageBoard.tsx';
import { ClinicianTeachingPlanBoard } from '../boards/ClinicianTeachingPlanBoard.tsx';
import {
  BriefActionPanel,
  BriefContent,
  CandidateReviewArea,
  EditorialBriefBoard,
} from '../boards/EditorialBriefBoard.tsx';
import { TeachingRulesBoard } from '../boards/TeachingRulesBoard.tsx';
import { canRunWorkspaceAction } from '../actions/workspaceActionRegistry.ts';
import { getWorkspaceActionPendingKey } from '../actions/workspaceReviewActionPolicy.ts';
import { toneToBadge } from '../components/BoardVerdict.tsx';
import {
  Btn,
  CompactPanel,
  EditorialRow,
} from '../EditorialPrimitives.tsx';
import type { WorkspaceWorkflowComponentProps } from '../WorkspaceWorkflowRegistry.ts';
import type { WorkspaceBoardId } from '../viewModels/workflowNavigationViewModel.ts';
import StatusBadge from '../../../../components/ui/StatusBadge';

export function TeachingWorkflow({
  viewModel,
  actionAccess,
  pendingAction,
  activeBoardId,
  activePacketTarget,
  onRunAction,
  onUpdateTeachingRule,
  onSearchDiagnosisRegistry,
  onCreateRegistryCandidateFromMimic,
  onNavigate,
}: WorkspaceWorkflowComponentProps) {
  const workflow = viewModel.teaching;
  const activeBoard =
    activeBoardId === 'teachingRules' || activeBoardId === 'curriculumCoverage'
      ? activeBoardId
      : 'editorialBrief';

  return (
    <div className="space-y-4">
      <TeachingPlanFrame
        workflow={workflow}
        activeBoard={activeBoard}
        onSelect={(boardId) => onNavigate?.({ workflowId: 'teaching', boardId })}
      />

      {activeBoard === 'editorialBrief' ? (
        activePacketTarget?.type === 'editorialBriefCandidate' ? (
          <EditorialBriefBoard
            board={workflow.editorialBrief}
            actionAccess={actionAccess}
            pendingAction={pendingAction}
            selectedCandidateId={activePacketTarget.id}
            onRunAction={onRunAction}
            onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
            onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
          />
        ) : (
          <>
            {workflow.presentation.mode === 'POPULATION' ? (
              <PopulationTeachingPlanBoard
                workflow={workflow}
                actionAccess={actionAccess}
                pendingAction={pendingAction}
                onRunAction={onRunAction}
                onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
                onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
              />
            ) : (
              <ClinicianTeachingPlanBoard plan={workflow.teachingPlan} />
            )}
          </>
        )
      ) : activeBoard === 'teachingRules' ? (
        <TeachingRulesBoard
          board={workflow.teachingRules}
          actionAccess={actionAccess}
          pendingAction={pendingAction}
          onRunAction={onRunAction}
          onUpdateRule={onUpdateTeachingRule}
        />
      ) : (
        <CurriculumCoverageBoard board={workflow.curriculumCoverage} />
      )}
    </div>
  );
}

function TeachingPlanFrame({
  workflow,
  activeBoard,
  onSelect,
}: {
  workflow: WorkspaceWorkflowComponentProps['viewModel']['teaching'];
  activeBoard: WorkspaceBoardId;
  onSelect: (boardId: WorkspaceBoardId) => void;
}) {
  const frame = workflow.presentation.teachingPlanFrame;
  const stageBoard: Record<string, WorkspaceBoardId | null> = {
    brief: 'editorialBrief',
    rules: 'teachingRules',
    scaffold: null,
  };

  return (
    <section className="rounded-xl border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-4 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="editorial-eyebrow">Teaching Plan</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-100">
            Build the clinical teaching plan
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{frame.summary}</p>
        </div>
        <StatusBadge
          status={frame.status}
          tone={toneToBadge(frame.tone)}
          className="px-2 py-1 text-[10px]"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {frame.blockerCount > 0 ? (
          <span className="text-[var(--color-rose)]">
            {frame.blockerCount} blocker{frame.blockerCount === 1 ? '' : 's'}
          </span>
        ) : null}
        {frame.blockerCount > 0 && frame.warningCount > 0 ? (
          <span className="text-slate-600" aria-hidden="true">·</span>
        ) : null}
        {frame.warningCount > 0 ? (
          <span className="text-[var(--color-amber)]">
            {frame.warningCount} warning{frame.warningCount === 1 ? '' : 's'}
          </span>
        ) : null}
        {frame.blockerCount === 0 && frame.warningCount === 0 ? (
          <span className="text-[var(--color-green)]">No blockers projected</span>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {frame.stages.map((stage, index) => {
          const boardId = stageBoard[stage.id];
          const selectable = Boolean(boardId);
          const active = boardId === activeBoard || stage.state === 'current';
          return (
            <button
              key={stage.id}
              type="button"
              disabled={!selectable}
              onClick={() => boardId && onSelect(boardId)}
              className={[
                'rounded-lg border px-3 py-3 text-left transition',
                active
                  ? 'border-[var(--color-teal)] bg-[var(--color-teal-bg)] shadow-[0_0_0_1px_rgba(45,212,191,0.08)]'
                  : 'border-[var(--color-navy-border)] bg-white/[0.03]',
                selectable ? 'hover:bg-white/[0.06]' : 'cursor-default opacity-75',
              ].join(' ')}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Stage {index + 1}
              </span>
              <span className="mt-1 block text-sm font-semibold text-slate-100">
                {stage.label}
              </span>
              <span className={`mt-1 block text-sm font-medium ${stageToneClass(stage.tone)}`}>
                {stage.status}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-400">
                {stage.detail}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-navy-border)] pt-3 text-xs text-slate-400">
        <span>Coverage details remain available for readiness review.</span>
        <button
          type="button"
          className="font-semibold text-[var(--color-teal)] hover:text-slate-100"
          onClick={() => onSelect('curriculumCoverage')}
        >
          View coverage details
        </button>
      </div>
    </section>
  );
}

function stageToneClass(tone: 'success' | 'warning' | 'danger' | 'neutral') {
  if (tone === 'success') return 'text-[var(--color-green)]';
  if (tone === 'warning') return 'text-[var(--color-amber)]';
  if (tone === 'danger') return 'text-[var(--color-rose)]';
  return 'text-slate-400';
}

function PopulationTeachingPlanBoard({
  workflow,
  actionAccess,
  pendingAction,
  onRunAction,
  onSearchDiagnosisRegistry,
  onCreateRegistryCandidateFromMimic,
}: {
  workflow: WorkspaceWorkflowComponentProps['viewModel']['teaching'];
  actionAccess: WorkspaceWorkflowComponentProps['actionAccess'];
  pendingAction: WorkspaceWorkflowComponentProps['pendingAction'];
  onRunAction: WorkspaceWorkflowComponentProps['onRunAction'];
  onSearchDiagnosisRegistry: WorkspaceWorkflowComponentProps['onSearchDiagnosisRegistry'];
  onCreateRegistryCandidateFromMimic?: WorkspaceWorkflowComponentProps['onCreateRegistryCandidateFromMimic'];
}) {
  const { teachingPlan } = workflow;
  const editorialBrief = workflow.editorialBrief;
  const hasBriefCandidate = editorialBrief.candidates.length > 0;
  const briefGenerationAction = workflow.editorialBrief.generationAction;
  const briefGenerationSubjectId = 'editorial-brief:missing';
  const briefGenerationPending =
    pendingAction ===
    getWorkspaceActionPendingKey(
      'editorialBrief.generate',
      briefGenerationSubjectId,
    );
  const briefGenerationPermitted = canRunWorkspaceAction(
    'editorialBrief.generate',
    actionAccess,
  );
  const showBriefGenerationAction =
    workflow.presentation.primaryAction.kind === 'prepare-learning-priorities' &&
    Boolean(briefGenerationAction);
  const briefGenerationDisabled =
    !briefGenerationAction?.enabled ||
    !briefGenerationPermitted ||
    briefGenerationPending;
  const briefGenerationDisabledReason =
    briefGenerationAction?.disabledReason ??
    (!briefGenerationPermitted
      ? 'Editorial access is required to generate learning priorities.'
      : null);

  return (
    <div className="space-y-4">
      {hasBriefCandidate ? (
        <CandidateReviewArea
          board={editorialBrief}
          actionAccess={actionAccess}
          pendingAction={pendingAction}
          selectedCandidateId={editorialBrief.defaultCandidateId}
          onRunAction={onRunAction}
          onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
          onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
        />
      ) : null}

      {editorialBrief.exists ? (
        <>
          <BriefContent board={editorialBrief} />
          <BriefActionPanel
            board={editorialBrief}
            actionAccess={actionAccess}
            pendingAction={pendingAction}
            onRunAction={onRunAction}
          />
        </>
      ) : null}

      {showBriefGenerationAction && briefGenerationAction ? (
        <CompactPanel title={briefGenerationAction.label} subtitle={briefGenerationDisabledReason ?? undefined}>
          <Btn
            variant="primary"
            disabled={briefGenerationDisabled}
            onClick={() => onRunAction('editorialBrief.generate', {}, briefGenerationSubjectId)}
          >
            <WandSparkles className="h-4 w-4" aria-hidden="true" />
            {briefGenerationPending ? 'Generating...' : briefGenerationAction.label}
          </Btn>
        </CompactPanel>
      ) : null}

      <CompactPanel
        title="Differentials during population"
        subtitle="Required distinctions are separated from candidate proposals."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Required distinctions
            </p>
            {teachingPlan.requiredDistinctions.length ? (
              teachingPlan.requiredDistinctions.map((distinction) => (
                <EditorialRow
                  key={distinction.id}
                  title={distinction.label}
                  subtitle={`${distinction.teachingStatusLabel}: ${distinction.curriculumNote}`}
                />
              ))
            ) : (
              <p className="text-xs text-slate-400">
                No required distinctions have been established yet.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Proposed differentials
            </p>
            {teachingPlan.proposedDifferentials.length ? (
              teachingPlan.proposedDifferentials.map((proposal) => (
                <EditorialRow
                  key={proposal.id}
                  title={proposal.label}
                  subtitle={`${proposal.lifecycleLabel}: ${proposal.detail}`}
                />
              ))
            ) : (
              <p className="text-xs text-slate-400">
                Proposed differentials will remain candidate material until
                reviewed and linked.
              </p>
            )}
          </div>
        </div>
      </CompactPanel>
    </div>
  );
}
