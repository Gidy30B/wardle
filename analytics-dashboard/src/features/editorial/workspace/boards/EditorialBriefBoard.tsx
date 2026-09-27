import { Search, WandSparkles } from 'lucide-react';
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
  onCreateRegistryCandidateFromMimic,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  selectedCandidateId?: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
  onCreateRegistryCandidateFromMimic?: (input: { diagnosisRegistryId: string; candidateId: string; proposedMimicIndex: number; proposedCanonicalName?: string; proposedDisplayLabel?: string; proposedAliases?: string[] }) => Promise<{ ok: boolean; error?: string }>;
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
        onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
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

export function BriefContent({
  board,
}: {
  board: EditorialBriefBoardViewModel;
}) {
  return (
    <CompactPanel
      title={
        board.needsReview
          ? 'Governed Learning Priorities - review required'
          : 'Governed Learning Priorities'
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
            label="Active for generation"
            value={board.activeForGeneration ? 'Yes' : 'No'}
          />
          <BriefMetric
            label="Updated"
            value={board.updatedAt ? formatDate(board.updatedAt) : 'Unknown'}
          />
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <BriefList
            title="Learning priorities"
            items={board.learningGoals}
            empty="No learning goals are present in the workspace projection."
          />
          <BriefList
            title="Required diagnostic mimics"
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

export function CandidateReviewArea({
  board,
  actionAccess,
  pendingAction,
  selectedCandidateId,
  onRunAction,
  onSearchDiagnosisRegistry,
  onCreateRegistryCandidateFromMimic,
}: {
  board: EditorialBriefBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  selectedCandidateId?: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
  onCreateRegistryCandidateFromMimic?: (input: { diagnosisRegistryId: string; candidateId: string; proposedMimicIndex: number; proposedCanonicalName?: string; proposedDisplayLabel?: string; proposedAliases?: string[] }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const selected =
    board.candidates.find((candidate) => candidate.id === selectedCandidateId) ??
    board.candidates.find((candidate) => candidate.id === board.defaultCandidateId) ??
    null;

  return (
    <CompactPanel
        title="Learning Priorities Candidate"
      subtitle={
        selected
          ? 'Candidate content remains separate until reviewed and applied.'
          : 'No Learning Priorities candidate is available in the workspace projection.'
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
          <WorkspaceReviewActionButtons
            actionIds={selected.actionIds}
            access={actionAccess}
            payload={{ candidateId: selected.id }}
            pendingAction={pendingAction}
            subjectId={selected.id}
            subjectLabel="Learning Priorities candidate"
            includeConfirmationActions
            confirmationMessage={selected.application.confirmationMessage}
            onRunAction={onRunAction}
          />
          <CandidateProposal candidate={selected} />
          <CandidateMimics
            candidate={selected}
            pendingAction={pendingAction}
            onRunAction={onRunAction}
            onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
            onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
          />
          <CandidateQuality candidate={selected} />
          <CandidateProvenance candidate={selected} />
          <CandidateHistory candidate={selected} />
          {selected.application.failureReason ? (
            <p className="text-xs leading-5 text-amber-200">
              {selected.application.failureReason}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm leading-6 text-slate-500">
          Generation creates a candidate for human review; it does not create or
          approve governed Learning Priorities.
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
    <div className="grid gap-2 sm:grid-cols-3">
      <BriefMetric label="Generation" value={candidate.status.generation} />
      <BriefMetric label="Review" value={candidate.status.review} />
      <BriefMetric label="Application" value={candidate.status.application} />
    </div>
  );
}

function CandidateProposal({
  candidate,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
      <section className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-4">
        <p className="text-xs font-semibold uppercase text-slate-400">Clinical scope</p>
        <p className="mt-2 text-sm leading-6 text-slate-200">{candidate.proposal.educationalScope ?? 'Not provided.'}</p>
      </section>
      <section className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-4">
        <p className="text-xs font-semibold uppercase text-slate-400">Core clinical pattern</p>
        <p className="mt-2 text-sm leading-6 text-slate-200">{candidate.proposal.coreClinicalPattern ?? 'Not provided.'}</p>
      </section>
      </div>
      <PriorityList items={candidate.proposal.learningGoals} />
      <details className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <summary className="cursor-pointer text-xs font-semibold text-slate-300">Additional Clinical Detail</summary>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
      <BriefList
        title={`High-value findings (${candidate.proposal.highValueFindings.length})`}
        items={candidate.proposal.highValueFindings} empty="None proposed." />
      <BriefList
        title={`Investigations (${candidate.proposal.investigations.length})`}
        items={candidate.proposal.investigations}
        empty="No investigations proposed."
      />
      <BriefList
        title={`Management priorities (${candidate.proposal.managementAnchors.length})`}
        items={candidate.proposal.managementAnchors}
        empty="No management anchors proposed."
      />
      <BriefList
        title={`Common pitfalls (${candidate.proposal.pitfalls.length})`}
        items={candidate.proposal.pitfalls}
        empty="No pitfalls proposed."
      />
      <BriefList
        title={`Clinical uncertainties (${candidate.proposal.uncertainties.length})`}
        items={candidate.proposal.uncertainties}
        empty="No uncertainties recorded."
      />
        </div>
      </details>
    </div>
  );
}

function CandidateMimics({
  candidate,
  pendingAction,
  onRunAction,
  onSearchDiagnosisRegistry,
  onCreateRegistryCandidateFromMimic,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry?: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
  onCreateRegistryCandidateFromMimic?: (input: { diagnosisRegistryId: string; candidateId: string; proposedMimicIndex: number; proposedCanonicalName?: string; proposedDisplayLabel?: string; proposedAliases?: string[] }) => Promise<{ ok: boolean; error?: string }>;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-teal-border)] bg-[var(--color-teal-bg)]/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-100">
          Diagnostic Mimics
        </p>
        <span className="text-xs text-slate-400">
          {candidate.mimicSummary.proposed} proposed · {candidate.mimicSummary.resolved} resolved ·{' '}
          {candidate.mimicSummary.registryCandidates} Registry candidate{candidate.mimicSummary.registryCandidates === 1 ? '' : 's'} ·{' '}
          {candidate.mimicSummary.unresolved} unresolved
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        Identity resolution identifies the diagnosis; clinical relationship review remains part of Learning Priorities.
      </p>
      {candidate.proposal.importantMimics.length ? (
        <div className="mt-4 space-y-3">
          {candidate.proposal.importantMimics.map((mimic) => (
            <article
              key={mimic.id}
              className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-100">
                  {mimic.proposedName}
                </p>
                <StatusBadge
                  status={mimic.presentationState.replace('_', ' ')}
                  tone={mimicPresentationTone(mimic.presentationState)}
                />
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <MimicReasoning label="Why it can be confused" value={mimic.whyConfused} />
                <MimicReasoning label="Key discriminator" value={mimic.keyDiscriminator} />
              </div>
              <MimicIdentitySummary mimic={mimic} />
              {mimic.canResolveIdentity && onSearchDiagnosisRegistry ? (
                <ResolveMimicIdentityForm
                  candidate={candidate}
                  mimic={mimic}
                  pendingAction={pendingAction}
                  onRunAction={onRunAction}
                  onSearchDiagnosisRegistry={onSearchDiagnosisRegistry}
                  onCreateRegistryCandidateFromMimic={onCreateRegistryCandidateFromMimic}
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

function MimicReasoning({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">{label}</p>
      <p className="mt-1 text-sm leading-6 text-slate-300">{value ?? 'Not provided.'}</p>
    </div>
  );
}

function MimicIdentitySummary({
  mimic,
}: {
  mimic: EditorialBriefCandidatePacketViewModel['proposal']['importantMimics'][number];
}) {
  if (mimic.presentationState === 'RESOLVED') {
    return (
      <div className="mt-3 rounded-md border border-[var(--color-green)]/25 bg-[var(--color-green)]/5 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-green)]">Registry identity</p>
        <p className="mt-1 text-sm font-medium text-slate-100">{mimic.resolvedLabel ?? mimic.resolvedDiagnosisRegistryId}</p>
      </div>
    );
  }

  if (mimic.presentationState === 'REGISTRY_CANDIDATE') {
    return (
      <div className="mt-3 rounded-md border border-sky-300/25 bg-sky-300/5 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sky-200">Proposed Registry identity</p>
        <p className="mt-1 text-sm font-medium text-slate-100">{mimic.proposedName}</p>
        <p className="mt-1 text-xs text-sky-100/80">Status: Awaiting Registry review</p>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-md border border-[var(--color-amber)]/25 bg-[var(--color-amber)]/5 px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-amber)]">Registry identity</p>
      <p className="mt-1 text-sm text-slate-200">Not resolved</p>
    </div>
  );
}

function mimicPresentationTone(
  state: EditorialBriefCandidatePacketViewModel['proposal']['importantMimics'][number]['presentationState'],
) {
  if (state === 'RESOLVED') return 'success';
  if (state === 'REGISTRY_CANDIDATE') return 'info';
  return 'warning';
}

function ResolveMimicIdentityForm({
  candidate,
  mimic,
  pendingAction,
  onRunAction,
  onSearchDiagnosisRegistry,
  onCreateRegistryCandidateFromMimic,
}: {
  candidate: EditorialBriefCandidatePacketViewModel;
  mimic: EditorialBriefCandidatePacketViewModel['proposal']['importantMimics'][number];
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onSearchDiagnosisRegistry: (
    query: string,
  ) => Promise<DiagnosisRegistrySearchItem[]>;
  onCreateRegistryCandidateFromMimic?: (input: { diagnosisRegistryId: string; candidateId: string; proposedMimicIndex: number; proposedCanonicalName?: string; proposedDisplayLabel?: string; proposedAliases?: string[] }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [proposalMode, setProposalMode] = useState(false);
  const [canonicalName, setCanonicalName] = useState(mimic.proposedName);
  const [displayLabel, setDisplayLabel] = useState(mimic.proposedName);
  const [aliases, setAliases] = useState('');
  const [query, setQuery] = useState(mimic.proposedName);
  const [results, setResults] = useState<DiagnosisRegistrySearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [creatingCandidate, setCreatingCandidate] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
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
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const matches = await onSearchDiagnosisRegistry(trimmed);
      setResults(matches);
    } catch (error) {
      setSearchError(
        error instanceof Error ? error.message : 'Diagnosis search failed.',
      );
    } finally {
      setSearching(false);
    }
  }

  function handleSubmitResult(result: DiagnosisRegistrySearchItem) {
    const label = result.displayLabel ?? result.canonicalName ?? result.id;
    onRunAction(
      'editorialBriefCandidate.resolveMimicIdentity',
      {
        candidateId: candidate.id,
        proposalIndex: mimic.proposalIndex,
        selectedDiagnosisRegistryId: result.id,
        note: `Resolve ${mimic.proposedName} to ${label}.`,
        confirmed: true,
      },
      subjectId,
    );
  }

  async function handleCreateRegistryCandidate() {
    const proposedCanonicalName = canonicalName.trim();
    const proposedDisplayLabel = displayLabel.trim();
    if (!proposedCanonicalName || !proposedDisplayLabel) {
      setProposalError(
        'Proposed canonical diagnosis and display label are required.',
      );
      return;
    }
    if (!onCreateRegistryCandidateFromMimic || creatingCandidate) return;

    setCreatingCandidate(true);
    setProposalError(null);
    const result = await onCreateRegistryCandidateFromMimic({
      diagnosisRegistryId: candidate.diagnosisRegistryId,
      candidateId: candidate.id,
      proposedMimicIndex: mimic.proposalIndex,
      proposedCanonicalName,
      proposedDisplayLabel,
      proposedAliases: aliases
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    });
    setCreatingCandidate(false);
    if (!result.ok) {
      setProposalError(result.error ?? 'Registry Candidate creation failed.');
      return;
    }
    setOpen(false);
    setProposalMode(false);
    setCanonicalName(mimic.proposedName);
    setDisplayLabel(mimic.proposedName);
    setAliases('');
  }

  return (
    <div className="mt-3">
      <Btn variant="primary" onClick={() => setOpen(true)} disabled={disabled}>
        {mimic.presentationState === 'RESOLVED' ? 'Change identity' : 'Resolve identity'}
      </Btn>
      {open ? <div className="mt-3 rounded-md border border-teal-300/30 bg-slate-950/80 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-300">Resolve diagnosis identity</p>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Clinical context</p>
      <p className="mt-2 text-sm font-semibold text-slate-100">{mimic.proposedName}</p>
      <p className="mt-2 text-[11px] font-semibold uppercase text-slate-500">Why it can be confused</p>
      <p className="text-sm text-slate-300">{mimic.whyConfused ?? 'Not provided.'}</p>
      <p className="mt-2 text-[11px] font-semibold uppercase text-slate-500">Key discriminator</p>
      <p className="text-sm text-slate-300">{mimic.keyDiscriminator ?? 'Not provided.'}</p>
      {proposalMode ? <>
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-slate-300">Propose Registry diagnosis</p>
      <div className="mt-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Original AI/source proposal</p>
        <p className="mt-1 text-sm text-slate-200">{mimic.proposedName}</p>
      </div>
      <label className="mt-2 block text-xs text-slate-400">Proposed canonical diagnosis<input value={canonicalName} onChange={(event) => setCanonicalName(event.target.value)} className="mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100" /></label>
      <label className="mt-2 block text-xs text-slate-400">Display label<input value={displayLabel} onChange={(event) => setDisplayLabel(event.target.value)} className="mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100" /></label>
      <label className="mt-2 block text-xs text-slate-400">Aliases<input value={aliases} onChange={(event) => setAliases(event.target.value)} placeholder="Optional, comma-separated" className="mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100" /></label>
      {proposalError ? <p className="mt-2 text-xs text-rose-200">{proposalError}</p> : null}
      </> : null}
      {!proposalMode ? <><p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Registry identity</p><div className="mt-2 flex flex-col gap-2 sm:flex-row">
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
      </div></> : null}
      {searchError ? (
        <p className="mt-2 text-xs text-rose-200">{searchError}</p>
      ) : null}
      {results.length ? (
        <div className="mt-2 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Search results</p>
          {results.map((result) => {
            const label =
              result.displayLabel ?? result.canonicalName ?? result.id;
            return (
              <div
                key={result.id}
                className={[
                  'rounded-md border p-3 text-left text-xs transition',
                  'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]',
                ].join(' ')}
              >
                <p className="font-semibold text-slate-100">{label}</p>
                <p className="mt-1 text-slate-400">Canonical identity: {result.canonicalName}</p>
                {result.matchSource ? <p className="mt-1 text-slate-400">Matched by: {result.matchSource}</p> : null}
                {result.aliasPreview?.length ? <p className="mt-1 text-slate-400">Aliases: {result.aliasPreview.join(' · ')}</p> : null}
                {result.category || result.bodySystem || result.specialty ? <p className="mt-1 text-slate-400">{[result.category, result.bodySystem, result.specialty].filter(Boolean).join(' · ')}</p> : null}
                <p className="mt-1 text-slate-400">Status: {result.status}</p>
                <Btn variant="primary" onClick={() => handleSubmitResult(result)} disabled={disabled}>
                  Use this diagnosis
                </Btn>
              </div>
            );
          })}
        </div>
      ) : null}
      {!proposalMode ? <div className="mt-3 flex items-center justify-between gap-2"><p className="text-xs text-slate-400">No suitable Registry diagnosis?</p><Btn onClick={() => setProposalMode(true)}>Propose new Registry diagnosis</Btn></div> : null}
      <div className="mt-2 flex flex-wrap justify-between gap-2">
        {onCreateRegistryCandidateFromMimic && proposalMode ? <Btn variant="primary" onClick={handleCreateRegistryCandidate} disabled={creatingCandidate}>{creatingCandidate ? 'Creating Registry candidate…' : 'Create Registry candidate'}</Btn> : null}
        {proposalMode ? <Btn onClick={() => setProposalMode(false)} disabled={creatingCandidate}>Back to Registry search</Btn> : null}
        <Btn onClick={() => setOpen(false)} disabled={creatingCandidate}>Close</Btn>
      </div>
    </div> : null}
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
      title="Authoring readiness"
      subtitle="Backend readiness projection for Learning Priorities and Clinical Teaching Points."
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

export function BriefActionPanel({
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
    <CompactPanel title="Governed Learning Priorities">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-56 flex-1 text-sm leading-6 text-slate-400">
          Generation creates a draft for human review. Review controls use of
          Learning Priorities and does not publish learner-facing content.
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

function PriorityList({ items }: { items: string[] }) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
        Learning Priorities ({items.length})
      </p>
      {items.length ? (
        <ol className="mt-3 space-y-3">
          {items.map((item, index) => (
            <li key={item} className="flex gap-3 text-sm leading-6 text-slate-200">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--color-teal)]/35 text-xs font-semibold text-[var(--color-teal)]">
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-sm leading-6 text-slate-500">No learning priorities proposed.</p>
      )}
    </section>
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
