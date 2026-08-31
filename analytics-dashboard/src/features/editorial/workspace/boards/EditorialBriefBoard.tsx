import { WandSparkles } from 'lucide-react';

import StatusBadge from '../../../../components/ui/StatusBadge';
import { Btn, CompactPanel, IssueSummaryStrip } from '../EditorialPrimitives.tsx';
import { BoardEmptyState } from '../components/BoardEmptyState.tsx';
import { BoardVerdict } from '../components/BoardVerdict.tsx';
import { WorkspaceReviewActionButtons } from '../components/WorkspaceReviewActionButtons.tsx';
import { canRunWorkspaceAction } from '../actions/workspaceActionRegistry.ts';
import { getWorkspaceActionPendingKey } from '../actions/workspaceReviewActionPolicy.ts';
import type {
  EditorialBriefActionPayload,
  WorkspaceActionAccess,
  WorkspaceActionId,
  WorkspaceActionRequestHandler,
} from '../actions/workspaceActionTypes.ts';
import type { EditorialBriefBoardViewModel } from '../viewModels/editorialWorkflowViewModel.ts';

export function EditorialBriefBoard({
  board,
  actionAccess,
  pendingAction,
  onRunAction,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
}) {
  return (
    <div className="space-y-4">
      <BoardVerdict
        eyebrow={board.label}
        question={board.question}
        verdict={board.verdict}
        detail={board.scaffoldReadiness.summary}
        topConcerns={[
          ...board.scaffoldReadiness.blockers,
          ...board.scaffoldReadiness.missing,
          ...board.scaffoldReadiness.warnings,
        ]}
        tone={board.tone}
      />

      {!board.exists ? (
        <BoardEmptyState
          title="Editorial Brief not created"
          detail="The diagnosis does not yet have governed editorial intent."
        />
      ) : (
        <BriefContent board={board} />
      )}

      <ScaffoldReadinessPanel board={board} />

      <BriefActionPanel
        board={board}
        actionAccess={actionAccess}
        pendingAction={pendingAction}
        onRunAction={onRunAction}
      />
    </div>
  );
}

function BriefContent({ board }: { board: EditorialBriefBoardViewModel }) {
  return (
    <CompactPanel
      title={
        board.needsReview
          ? 'Brief generated - review required'
          : 'Editorial Brief active'
      }
      subtitle={board.summary ?? 'No summary has been recorded for this brief.'}
    >
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <BriefMetric label="Status" value={board.status ?? 'Missing'} />
          <BriefMetric
            label="Version"
            value={board.version === null ? 'None' : `v${board.version}`}
          />
          <BriefMetric
            label="Generation-active"
            value={board.activeForGeneration ? 'Yes' : 'No'}
          />
          <BriefMetric
            label="Updated"
            value={board.updatedAt ? formatDate(board.updatedAt) : 'Unknown'}
          />
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <BriefList
            title="Learning goals"
            items={board.learningGoals}
            empty="No learning goals are present in the workspace projection."
          />
          <BriefList
            title="Required mimics"
            items={board.requiredMimics}
            empty="No required mimics are present in the workspace projection."
          />
          <BriefList
            title="Pitfalls"
            items={board.requiredPitfalls}
            empty="No pitfalls are present in the workspace projection."
          />
          <BriefList
            title="Key investigations"
            items={board.keyInvestigations}
            empty="No key investigations are present in the workspace projection."
          />
          <BriefList
            title="Education guidance"
            items={board.educationGuidance}
            empty="No Education guidance is present in the workspace projection."
          />
          <BriefList
            title="Case generation guidance"
            items={board.caseGenerationGuidance}
            empty="No Case generation guidance is present in the workspace projection."
          />
        </div>
      </div>
    </CompactPanel>
  );
}

function ScaffoldReadinessPanel({
  board,
}: {
  board: EditorialBriefBoardViewModel;
}) {
  return (
    <CompactPanel
      title="Scaffold readiness"
      subtitle="Backend readiness projection for Editorial Brief and Teaching Rules."
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            status={board.scaffoldReadiness.status}
            tone={board.scaffoldReadiness.ready ? 'success' : 'warning'}
          />
          {board.scaffoldReadiness.nextAction ? (
            <span className="text-xs leading-5 text-slate-400">
              Next action: {board.scaffoldReadiness.nextAction}
            </span>
          ) : null}
        </div>
        <IssueSummaryStrip
          blockers={[
            ...board.scaffoldReadiness.blockers,
            ...board.scaffoldReadiness.missing,
          ]}
          warnings={board.scaffoldReadiness.warnings}
        />
      </div>
    </CompactPanel>
  );
}

function BriefActionPanel({
  board,
  actionAccess,
  pendingAction,
  onRunAction,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
}) {
  const generate = board.generationAction;
  const subjectId = board.version
    ? `editorial-brief:${board.version}`
    : 'editorial-brief:missing';
  const generatePendingKey = getWorkspaceActionPendingKey(
    'editorialBrief.generate',
    subjectId,
  );
  const canGenerate = canRunWorkspaceAction(
    'editorialBrief.generate',
    actionAccess,
  );
  const generateDisabled =
    !generate?.enabled || !canGenerate || pendingAction === generatePendingKey;
  const disabledReason =
    generate?.disabledReason ??
    (!canGenerate ? 'Editorial access is required to generate the brief.' : null);

  return (
    <CompactPanel title="Governed actions">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-56 flex-1 text-sm leading-6 text-slate-400">
          Brief generation creates a draft for human review. Brief review controls
          scaffold use and does not publish learner-facing content.
        </p>
        {generate ? (
          <Btn
            variant="primary"
            disabled={generateDisabled}
            onClick={() =>
              onRunAction('editorialBrief.generate', {}, subjectId)
            }
          >
            <WandSparkles className="h-4 w-4" aria-hidden="true" />
            {pendingAction === generatePendingKey
              ? 'Generating...'
              : generate.label}
          </Btn>
        ) : null}
      </div>

      {disabledReason ? (
        <p className="mt-2 text-xs leading-5 text-amber-200">
          {disabledReason}
        </p>
      ) : null}

      <WorkspaceReviewActionButtons
        actionIds={board.reviewActions}
        access={actionAccess}
        payload={reviewPayload(board.reviewActions[0])}
        pendingAction={pendingAction}
        subjectId={subjectId}
        subjectLabel="Editorial Brief"
        onRunAction={(actionId, _payload, actionSubjectId) =>
          onRunAction(
            actionId,
            reviewPayload(actionId),
            actionSubjectId,
          )
        }
      />
    </CompactPanel>
  );
}

function BriefMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function BriefList({
  title,
  items,
  empty,
}: {
  title: string;
  items: string[];
  empty: string;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          {title}
        </p>
        <StatusBadge
          status={String(items.length)}
          tone={items.length ? 'info' : 'neutral'}
        />
      </div>
      {items.length ? (
        <ul className="space-y-1 text-sm leading-6 text-slate-300">
          {items.slice(0, 5).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm leading-6 text-slate-500">{empty}</p>
      )}
    </div>
  );
}

function reviewPayload(
  actionId: WorkspaceActionId | undefined,
): EditorialBriefActionPayload {
  if (actionId === 'editorialBrief.reviewApprove') {
    return { action: 'approve', note: 'Workspace Editorial Brief approval.' };
  }
  if (actionId === 'editorialBrief.reviewReject') {
    return { action: 'deprecate', note: 'Workspace Editorial Brief rejection.' };
  }
  return {
    action: 'needs_review',
    note: 'Workspace Editorial Brief changes requested.',
  };
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  } catch {
    return value;
  }
}
