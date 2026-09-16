import { Check, Search, WandSparkles } from 'lucide-react';
import { useState } from 'react';

import type { DiagnosisRegistrySearchItem } from '../../../../api/admin.types.ts';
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
import type {
  EditorialBriefBoardViewModel,
  EditorialBriefCandidatePacketViewModel,
} from '../viewModels/editorialWorkflowViewModel.ts';

export function EditorialBriefBoard({
  board,
  actionAccess,
  pendingAction,
  selectedCandidateId,
  onRunAction,
  onSearchDiagnosisRegistry,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  selectedCandidateId?: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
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
          title="Governed Editorial Brief missing"
          detail="The diagnosis does not yet have governed editorial intent."
        />
      ) : (
        <BriefContent board={board} />
      )}

      <CandidateReviewArea
        board={board}
        actionAccess={actionAccess}
        pendingAction={pendingAction}
        selectedCandidateId={selectedCandidateId}
        onRunAction={onRunAction}
        onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
      />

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
          ? 'Governed Editorial Brief - review required'
          : 'Governed Editorial Brief'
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
            title="Governed required mimics"
            items={board.requiredMimics}
            empty="Governed required mimics: 0"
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

function CandidateReviewArea({
  board,
  actionAccess,
  pendingAction,
  selectedCandidateId,
  onRunAction,
  onSearchDiagnosisRegistry,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  selectedCandidateId?: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
}) {
  const selected =
    board.candidates.find((candidate) => candidate.id === selectedCandidateId) ??
    board.candidates.find((candidate) => candidate.id === board.defaultCandidateId) ??
    null;

  return (
    <CompactPanel
      title="AI Editorial Brief Candidate"
      subtitle={
        selected
          ? 'AI-generated candidate content remains separate until accepted and applied.'
          : 'No AI Editorial Brief candidate is available in the workspace projection.'
      }
      action={
        <StatusBadge
          status={`${board.candidateSummary.total} candidate${
            board.candidateSummary.total === 1 ? '' : 's'
          }`}
          tone={board.candidateSummary.pendingReview ? 'warning' : 'neutral'}
        />
      }
    >
      {selected ? (
        <div className="space-y-4">
          <CandidateStatusStrip candidate={selected} />
          <CandidateProposal candidate={selected} />
          <CandidateMimics
            candidate={selected}
            pendingAction={pendingAction}
            onRunAction={onRunAction}
            onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
          />
          <CandidateQuality candidate={selected} />
          <CandidateProvenance candidate={selected} />
          <CandidateHistory candidate={selected} />
          <WorkspaceReviewActionButtons
            actionIds={selected.actionIds}
            access={actionAccess}
            payload={{ candidateId: selected.id }}
            pendingAction={pendingAction}
            subjectId={selected.id}
            subjectLabel="Editorial Brief candidate"
            includeConfirmationActions
            confirmationMessage={selected.application.confirmationMessage}
            onRunAction={onRunAction}
          />
          {selected.application.failureReason ? (
            <p className="text-xs leading-5 text-amber-200">
              {selected.application.failureReason}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm leading-6 text-slate-500">
          Generate creates a candidate for human review; it does not create or
          approve a governed Brief.
        </p>
      )}

      {board.candidates.length > 1 ? (
        <details className="mt-4 rounded-lg border border-white/10 bg-white/[0.02] p-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-300">
            Recent candidates
          </summary>
          <div className="mt-3 grid gap-2">
            {board.candidates.slice(0, 5).map((candidate) => (
              <div
                key={candidate.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2"
              >
                <span className="text-xs text-slate-300">{candidate.title}</span>
                <span className="text-xs text-slate-500">
                  {candidate.status.review} / {candidate.status.application}
                </span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </CompactPanel>
  );
}

function CandidateStatusStrip({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      <BriefMetric label="Generation" value={candidate.status.generation} />
      <BriefMetric
        label="Automated assessment"
        value={candidate.status.automatedAssessment}
      />
      <BriefMetric label="Candidate review" value={candidate.status.review} />
      <BriefMetric label="Application" value={candidate.status.application} />
      <BriefMetric label="Governed Brief" value={candidate.status.governedBrief} />
    </div>
  );
}

function CandidateProposal({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <BriefList
        title="Educational scope"
        items={single(candidate.proposal.educationalScope)}
        empty="Educational scope not assessed."
      />
      <BriefList
        title="Core clinical pattern"
        items={single(candidate.proposal.coreClinicalPattern)}
        empty="Core clinical pattern not assessed."
      />
      <BriefList
        title="Learning goals"
        items={candidate.proposal.learningGoals}
        empty="No learning goals proposed."
      />
      <BriefList
        title="High-value findings"
        items={candidate.proposal.highValueFindings}
        empty="No high-value findings proposed."
      />
      <BriefList
        title="Investigations"
        items={candidate.proposal.investigations}
        empty="No investigations proposed."
      />
      <BriefList
        title="Management anchors"
        items={candidate.proposal.managementAnchors}
        empty="No management anchors proposed."
      />
      <BriefList
        title="Pitfalls"
        items={candidate.proposal.pitfalls}
        empty="No pitfalls proposed."
      />
      <BriefList
        title="Uncertainties"
        items={candidate.proposal.uncertainties}
        empty="No uncertainties recorded."
      />
    </div>
  );
}

function CandidateMimics({
  candidate,
  pendingAction,
  onRunAction,
  onSearchDiagnosisRegistry,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase text-slate-400">
          Mimic identity proposals
        </p>
        <span className="text-xs text-slate-500">
          Proposed {candidate.mimicSummary.proposed} / Resolved identities{' '}
          {candidate.mimicSummary.resolved} / Unresolved{' '}
          {candidate.mimicSummary.unresolved}
        </span>
      </div>
      {candidate.proposal.importantMimics.length ? (
        <div className="mt-3 space-y-2">
          {candidate.proposal.importantMimics.map((mimic) => (
            <article
              key={mimic.id}
              className="rounded-md border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-100">
                  {mimic.proposedName}
                </p>
                <StatusBadge
                  status={identityLabel(mimic)}
                  tone={
                    mimic.identityStatus === 'RESOLVED'
                      ? mimic.resolutionSource === 'reviewer'
                        ? 'success'
                        : 'info'
                      : 'warning'
                  }
                />
              </div>
              {mimic.resolvedLabel ? (
                <p className="mt-1 text-xs text-slate-400">
                  Resolved to Registry: {mimic.resolvedLabel}
                </p>
              ) : null}
              {mimic.reviewerResolution ? (
                <p className="mt-1 text-xs text-teal-100/80">
                  Reviewer resolution
                  {mimic.reviewerResolution.decidedAt
                    ? ` - ${formatDate(mimic.reviewerResolution.decidedAt)}`
                    : ''}
                  {mimic.reviewerResolution.rationale
                    ? `: ${mimic.reviewerResolution.rationale}`
                    : ''}
                </p>
              ) : null}
              {mimic.whyConfused ? (
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {mimic.whyConfused}
                </p>
              ) : null}
              {mimic.keyDiscriminator ? (
                <p className="mt-1 text-sm leading-6 text-slate-400">
                  Discriminator: {mimic.keyDiscriminator}
                </p>
              ) : null}
              {mimic.suggestions.length ? (
                <p className="mt-2 text-xs text-slate-500">
                  Suggestions: {mimic.suggestions.join(', ')}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-amber-100/80">
                Identity resolution is not clinical relationship approval.
              </p>
              {mimic.canResolveIdentity && onSearchDiagnosisRegistry ? (
                <ResolveMimicIdentityForm
                  candidate={candidate}
                  mimic={mimic}
                  pendingAction={pendingAction}
                  onRunAction={onRunAction}
                  onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
                />
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm leading-6 text-slate-500">
          No mimic proposals generated.
        </p>
      )}
    </section>
  );
}

function ResolveMimicIdentityForm({
  candidate,
  mimic,
  pendingAction,
  onRunAction,
  onSearchDiagnosisRegistry,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
  mimic: EditorialBriefCandidatePacketViewModel['proposal']['importantMimics'][number];
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
}) {
  const [query, setQuery] = useState(mimic.proposedName);
  const [results, setResults] = useState<DiagnosisRegistrySearchItem[]>([]);
  const [selected, setSelected] = useState<DiagnosisRegistrySearchItem | null>(
    null,
  );
  const [rationale, setRationale] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const subjectId = `${candidate.id}:mimic:${mimic.proposalIndex}`;
  const pendingKey = getWorkspaceActionPendingKey(
    'editorialBriefCandidate.resolveMimicIdentity',
    subjectId,
  );
  const disabled = pendingAction === pendingKey;

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSelected(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const matches = await onSearchDiagnosisRegistry(trimmed);
      setResults(matches);
      setSelected((current) =>
        current && matches.some((match) => match.id === current.id)
          ? current
          : null,
      );
    } catch (error) {
      setSearchError(
        error instanceof Error ? error.message : 'Diagnosis search failed.',
      );
    } finally {
      setSearching(false);
    }
  }

  function handleSubmit() {
    if (!selected) return;
    const label =
      selected.displayLabel ?? selected.canonicalName ?? selected.id;
    onRunAction(
      'editorialBriefCandidate.resolveMimicIdentity',
      {
        candidateId: candidate.id,
        proposalIndex: mimic.proposalIndex,
        selectedDiagnosisRegistryId: selected.id,
        note:
          rationale.trim() ||
          `Resolve ${mimic.proposedName} to ${label}.`,
        confirmed: true,
      },
      subjectId,
    );
  }

  return (
    <div className="mt-3 rounded-md border border-white/10 bg-slate-950/30 p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-h-9 flex-1 rounded-md border border-white/10 bg-slate-950/70 px-3 text-sm text-slate-100 outline-none focus:border-teal-300/60"
          placeholder="Search Diagnosis Registry"
        />
        <Btn onClick={handleSearch} disabled={disabled || searching}>
          <Search className="h-3.5 w-3.5" />
          {searching ? 'Searching' : 'Search'}
        </Btn>
      </div>
      {searchError ? (
        <p className="mt-2 text-xs text-rose-200">{searchError}</p>
      ) : null}
      {results.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {results.map((result) => {
            const label =
              result.displayLabel ?? result.canonicalName ?? result.id;
            const active = selected?.id === result.id;
            return (
              <button
                key={result.id}
                type="button"
                onClick={() => setSelected(result)}
                className={[
                  'rounded-md border px-2.5 py-1.5 text-left text-xs transition',
                  active
                    ? 'border-teal-300/60 bg-teal-300/10 text-teal-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]',
                ].join(' ')}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}
      {selected ? (
        <textarea
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
          className="mt-2 min-h-20 w-full rounded-md border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal-300/60"
          placeholder="Reviewer rationale"
        />
      ) : null}
      <div className="mt-2 flex justify-end">
        <Btn
          variant="primary"
          onClick={handleSubmit}
          disabled={disabled || !selected}
        >
          <Check className="h-3.5 w-3.5" />
          Resolve identity
        </Btn>
      </div>
    </div>
  );
}

function CandidateQuality({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase text-slate-400">
          Automated quality findings
        </p>
        <StatusBadge
          status={candidate.validation.status}
          tone={candidate.validation.findings.length ? 'warning' : 'neutral'}
        />
      </div>
      {candidate.validation.findings.length ? (
        <div className="mt-3 space-y-2">
          {candidate.validation.findings.map((finding) => (
            <article
              key={finding.id}
              className="rounded-md border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-100">
                  {finding.section}
                </span>
                <StatusBadge
                  status={finding.severity}
                  tone={finding.severity === 'blocker' ? 'danger' : 'warning'}
                />
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                {finding.message}
              </p>
              {finding.affected.length ? (
                <p className="mt-1 text-xs text-slate-500">
                  Affected: {finding.affected.join(', ')}
                </p>
              ) : null}
              {finding.remediation ? (
                <p className="mt-1 text-xs text-amber-100/80">
                  {finding.remediation}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {candidate.validation.emptyState}
        </p>
      )}
    </section>
  );
}

function CandidateProvenance({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <details className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <summary className="cursor-pointer text-xs font-semibold text-slate-300">
        Provenance
      </summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {candidate.provenance.primary.map((item) => (
          <BriefMetric key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {candidate.provenance.technical.map((item) => (
          <BriefMetric key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">{candidate.base.label}</p>
      {candidate.base.staleReason ? (
        <p className="mt-1 text-xs text-amber-200">
          {candidate.base.staleReason}
        </p>
      ) : null}
    </details>
  );
}

function CandidateHistory({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <details className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <summary className="cursor-pointer text-xs font-semibold text-slate-300">
        Review history
      </summary>
      <div className="mt-3 space-y-2">
        {candidate.history.map((entry) => (
          <div key={entry.id} className="text-xs leading-5 text-slate-400">
            <span className="font-semibold text-slate-300">{entry.event}</span>
            {entry.at ? ` - ${formatDate(entry.at)}` : ''}
            {entry.rationale ? (
              <span className="block text-slate-500">{entry.rationale}</span>
            ) : null}
          </div>
        ))}
      </div>
    </details>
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
        payload={reviewPayload(board.reviewActions[0], board)}
        pendingAction={pendingAction}
        subjectId={subjectId}
        subjectLabel="Editorial Brief"
        onRunAction={(actionId, _payload, actionSubjectId) =>
          onRunAction(
            actionId,
            reviewPayload(actionId, board),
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
  board: EditorialBriefBoardViewModel,
): EditorialBriefActionPayload {
  const expectedVersion = board.version ?? undefined;
  if (actionId === 'editorialBrief.reviewApprove') {
    return {
      action: 'approve',
      expectedVersion,
      note: 'Workspace Editorial Brief approval.',
    };
  }
  if (actionId === 'editorialBrief.reviewReject') {
    return {
      action: 'reject',
      expectedVersion,
      note: 'Workspace Editorial Brief rejection.',
    };
  }
  return {
    action: 'request_changes',
    expectedVersion,
    note: 'Workspace Editorial Brief changes requested.',
  };
}

function single(value: string | null): string[] {
  return value ? [value] : [];
}

function identityLabel(
  mimic: EditorialBriefCandidatePacketViewModel['proposal']['importantMimics'][number],
) {
  if (mimic.resolutionSource === 'reviewer') return 'Reviewer resolved';
  if (mimic.resolutionSource === 'automatic') return 'Automatically resolved';
  if (mimic.identityStatus === 'AMBIGUOUS') return 'Ambiguous identity';
  if (mimic.identityStatus === 'SELF') return 'Self proposal';
  return 'Unresolved identity';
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
