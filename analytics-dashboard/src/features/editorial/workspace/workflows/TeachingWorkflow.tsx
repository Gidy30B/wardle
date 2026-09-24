import { WandSparkles } from 'lucide-react';

import { CurriculumCoverageBoard } from '../boards/CurriculumCoverageBoard.tsx';
import { ClinicianTeachingPlanBoard } from '../boards/ClinicianTeachingPlanBoard.tsx';
import { EditorialBriefBoard } from '../boards/EditorialBriefBoard.tsx';
import { TeachingRulesBoard } from '../boards/TeachingRulesBoard.tsx';
import { canRunWorkspaceAction } from '../actions/workspaceActionRegistry.ts';
import { getWorkspaceActionPendingKey } from '../actions/workspaceReviewActionPolicy.ts';
import { BoardVerdict, toneToBadge } from '../components/BoardVerdict.tsx';
import {
  Btn,
  CompactPanel,
  EditorialRow,
  StatusStrip,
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
  onNavigate,
}: WorkspaceWorkflowComponentProps) {
  const workflow = viewModel.teaching;
  const activeBoard =
    activeBoardId === 'teachingRules' || activeBoardId === 'curriculumCoverage'
      ? activeBoardId
      : 'editorialBrief';

  return (
    <div className="space-y-4">
      <BoardVerdict
        eyebrow={workflow.label}
        question={workflow.question}
        verdict={workflow.verdict}
        detail={workflow.detail}
        topConcerns={workflow.reviewItems.map((item) => item.title)}
        tone={workflow.tone}
      />

      <LocalBoardNav
        activeBoard={activeBoard}
        boards={workflow.boards}
        onSelect={(boardId) =>
          onNavigate?.({ workflowId: 'teaching', boardId })
        }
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
          />
        ) : (
          <>
            {workflow.presentation.mode === 'POPULATION' ? (
              <PopulationTeachingPlanBoard
                workflow={workflow}
                actionAccess={actionAccess}
                pendingAction={pendingAction}
                onRunAction={onRunAction}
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

function PopulationTeachingPlanBoard({
  workflow,
  actionAccess,
  pendingAction,
  onRunAction,
}: {
  workflow: WorkspaceWorkflowComponentProps['viewModel']['teaching'];
  actionAccess: WorkspaceWorkflowComponentProps['actionAccess'];
  pendingAction: WorkspaceWorkflowComponentProps['pendingAction'];
  onRunAction: WorkspaceWorkflowComponentProps['onRunAction'];
}) {
  const { presentation, teachingPlan } = workflow;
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
    presentation.primaryAction.kind === 'prepare-learning-priorities' &&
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
      <CompactPanel
        title={presentation.population.title}
        subtitle={presentation.modeSummary}
        action={
          <StatusBadge
            status={presentation.modeLabel}
            tone="info"
            className="px-2 py-1 text-[10px]"
          />
        }
      >
        <StatusStrip
          items={presentation.population.stages.map((stage) => ({
            label: stage.label,
            value: stage.status,
            tone: stage.tone,
          }))}
        />
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {presentation.population.stages.map((stage) => (
            <EditorialRow
              key={stage.id}
              title={stage.label}
              subtitle={`${stage.ownerCue}: ${stage.detail}`}
              tone={stage.tone}
              action={
                <StatusBadge
                  status={stage.status}
                  tone={stage.tone === 'danger' ? 'danger' : stage.tone}
                  className="px-2 py-1 text-[10px]"
                />
              }
            />
          ))}
        </div>
      </CompactPanel>

      <CompactPanel
        title="Next governed action"
        subtitle={presentation.primaryAction.reason}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-teal-border)] bg-[var(--color-teal-bg)] p-3">
          <div className="min-w-56 flex-1">
            <p className="text-sm font-semibold text-slate-100">
              {presentation.primaryAction.label}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              This action describes the next workflow step; authority still
              comes only from governed backend review and approval.
            </p>
            {showBriefGenerationAction && briefGenerationDisabledReason ? (
              <p className="mt-2 text-xs leading-5 text-amber-200">
                {briefGenerationDisabledReason}
              </p>
            ) : null}
          </div>
          {showBriefGenerationAction && briefGenerationAction ? (
            <Btn
              variant="primary"
              disabled={briefGenerationDisabled}
              onClick={() =>
                onRunAction(
                  'editorialBrief.generate',
                  {},
                  briefGenerationSubjectId,
                )
              }
            >
              <WandSparkles className="h-4 w-4" aria-hidden="true" />
              {briefGenerationPending
                ? 'Generating...'
                : briefGenerationAction.label}
            </Btn>
          ) : null}
        </div>
      </CompactPanel>

      <CompactPanel
        title="Downstream availability"
        subtitle="Downstream authoring is staged behind Teaching Plan readiness."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {presentation.population.downstream.map((item) => (
            <EditorialRow
              key={item.id}
              title={item.label}
              subtitle={`${item.status}: ${item.detail}`}
            />
          ))}
        </div>
      </CompactPanel>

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

function LocalBoardNav({
  activeBoard,
  boards,
  onSelect,
}: {
  activeBoard: WorkspaceBoardId;
  boards: WorkspaceWorkflowComponentProps['viewModel']['teaching']['boards'];
  onSelect: (boardId: WorkspaceBoardId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {boards.map((board) => {
        const active = board.id === activeBoard;

        return (
          <button
            key={board.id}
            type="button"
            onClick={() => onSelect(board.id)}
            className={[
              'rounded-lg border px-3 py-2 text-left transition',
              active
                ? 'border-[var(--color-teal)] bg-[var(--color-teal-bg)]'
                : 'border-[var(--color-navy-border)] bg-white/[0.03] hover:bg-white/[0.06]',
            ].join(' ')}
            aria-pressed={active}
          >
            <span className="block text-xs font-semibold text-slate-100">
              {board.label}
            </span>
            <span className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
              {board.itemCount} item(s)
              <StatusBadge
                status={board.tone}
                tone={toneToBadge(board.tone)}
                className="px-1.5 py-0.5 text-[9px]"
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
