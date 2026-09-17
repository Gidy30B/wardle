import { useState } from 'react';
import type {
  DiagnosisEditorialWorkspace,
  DiagnosisTeachingRule,
  DiagnosisTeachingRuleReviewAction,
  DiagnosisTeachingRuleWritePayload,
  DiagnosisTeachingRulesResponse,
  WorkspaceCoverageMatrixRow,
} from '../../../../api/admin';
import StatusBadge from '../../../../components/ui/StatusBadge';
import TeachingRulesCard from '../../../cases/education/TeachingRulesCard';
import { CoverageMatrixCard } from '../CoveragePanels';
import {
  CoverageStateStrip,
  DistinctionStream,
  EditorialChipRow,
  EditorialFlowDivider,
  EditorialRow,
  EditorialStream,
  EmbeddedActionBar,
  EvidenceConfidenceStrip,
  OperatorDashboard,
  OperatorMetricGrid,
  ReasoningThread,
  SecondaryActionDisclosure,
  StreamDisclosure,
  TabNextStepCard,
  WorkflowStateInline,
} from '../EditorialPrimitives';
import { coverageCompositeStatus, formatLabel } from '../workspaceTransforms';
import {
  buildEditorialWorkspaceViewModel,
  type TeachingRuleCardViewModel,
} from '../viewModels/editorialWorkspaceViewModel';
import {
  getTeachingRuleEditDisabledReason,
  toTeachingRuleEditForm,
  toTeachingRuleEditPayload,
  type TeachingRuleEditForm,
} from './teachingRuleRevisionEditor';

export function TeachingLearningTab({
  workspace,
  rules,
  loading,
  pendingAction,
  selectedRow,
  canReviewRules,
  canEditRules,
  editDisabledReason,
  reviewDisabledReason,
  onGenerateCandidates,
  onSeedLegacy,
  onCreateRule,
  onUpdateRule,
  onReviewRule,
  onRowSelect,
}: {
  workspace: DiagnosisEditorialWorkspace;
  rules: DiagnosisTeachingRulesResponse | null;
  loading: boolean;
  pendingAction: string | null;
  selectedRow: WorkspaceCoverageMatrixRow | null;
  canReviewRules: boolean;
  canEditRules: boolean;
  editDisabledReason: string;
  reviewDisabledReason: string;
  onGenerateCandidates: () => void;
  onSeedLegacy: () => void;
  onCreateRule: (
    payload: DiagnosisTeachingRuleWritePayload,
  ) => Promise<boolean>;
  onUpdateRule: (
    ruleId: string,
    payload: DiagnosisTeachingRuleWritePayload,
  ) => Promise<boolean>;
  onReviewRule: (
    ruleId: string,
    action: DiagnosisTeachingRuleReviewAction,
    note?: string,
  ) => void;
  onRowSelect: (row: WorkspaceCoverageMatrixRow) => void;
}) {
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<TeachingRuleEditForm | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const focusRule = workspace.teachingRules.items.find(
    (rule) => rule.status !== 'ACTIVE',
  );
  const focusDetail =
    focusRule?.title ??
    (workspace.teachingRules.summary.needsReview
      ? 'Review candidates'
      : 'Maintain active rules');
  const coverageByRule = new Map(
    workspace.coverageMatrix
      .filter((row) => row.teachingRuleId)
      .map((row) => [row.teachingRuleId as string, row]),
  );
  const visibleRules = workspace.teachingRules.items.slice(0, 12);
  const viewModel = buildEditorialWorkspaceViewModel(workspace);
  const semanticState = viewModel.semanticState;

  function beginEditRule(rule: DiagnosisTeachingRule) {
    setEditingRuleId(rule.id);
    setEditForm(toTeachingRuleEditForm(rule));
    setEditError(null);
  }

  function cancelEditRule() {
    setEditingRuleId(null);
    setEditForm(null);
    setEditError(null);
  }

  async function saveEditRule(rule: DiagnosisTeachingRule) {
    if (!editForm) return;
    const payload = toTeachingRuleEditPayload(rule, editForm);
    if (!payload) {
      setEditError('Title is required.');
      return;
    }
    const success = await onUpdateRule(rule.id, payload);
    if (success) {
      cancelEditRule();
    }
  }

  return (
    <div className="space-y-4">
      {workspace.teachingRules.items.length === 0 ? (
        <TabNextStepCard
          title="No teaching rules yet"
          description="Start by generating constrained teaching rule candidates or seeding legacy rules, then approve the rules that should drive education, cases, and graph coverage."
          actionLabel="Generate candidates"
          onAction={onGenerateCandidates}
          disabled={pendingAction !== null}
        />
      ) : null}
      <div id="teaching-rules-stream" className="scroll-mt-24" tabIndex={-1}>
        <OperatorDashboard
          eyebrow="Teaching rules"
          title="Distinction command board"
          subtitle="Active rules, weak discriminators, evidence support, and generation coverage in the compact operator shape from the mockup."
          status={
            <WorkflowStateInline
              label={`${semanticState.clinicalTeachingPoints.needsReviewCount} needs review`}
              tone={
                semanticState.clinicalTeachingPoints.state === 'READY'
                  ? 'success'
                  : semanticState.clinicalTeachingPoints.state === 'BLOCKED'
                    ? 'danger'
                    : semanticState.clinicalTeachingPoints.needsReviewCount
                      ? 'warning'
                      : 'neutral'
              }
            />
          }
        >
          <OperatorMetricGrid
            items={[
              {
                label: 'Authoritative teaching points',
                value: viewModel.teachingRulesBoard.totals.authoritative,
                tone: viewModel.teachingRulesBoard.totals.authoritative
                  ? 'success'
                  : 'warning',
                detail: 'Governed exact-current teaching authority',
              },
              {
                label: 'Needs review',
                value:
                  viewModel.teachingRulesBoard.totals.needsReview +
                  viewModel.teachingRulesBoard.totals.candidate,
                tone:
                  viewModel.teachingRulesBoard.totals.needsReview +
                  viewModel.teachingRulesBoard.totals.candidate
                    ? 'warning'
                    : viewModel.teachingRulesBoard.totals.authoritative
                      ? 'success'
                      : 'neutral',
                detail: 'Candidate or review-needed teaching points',
              },
              {
                label: 'Case-linked',
                value: viewModel.teachingRulesBoard.totals.caseLinked,
                tone: viewModel.teachingRulesBoard.totals.caseLinked
                  ? 'success'
                  : 'warning',
                detail: 'Can influence playable case generation',
              },
              {
                label: 'Graph-linked',
                value: viewModel.teachingRulesBoard.totals.graphLinked,
                tone: viewModel.teachingRulesBoard.totals.graphLinked
                  ? 'success'
                  : 'warning',
                detail: 'Can support relationship graph edges',
              },
            ]}
          />
        </OperatorDashboard>
        <EditorialStream
          eyebrow="Teaching & learning"
          title="Clinical distinction stream"
          subtitle={`Focus: ${focusDetail}. Curate distinctions that drive education, cases, and differential graph coverage.`}
          action={
            <button
              type="button"
              onClick={onGenerateCandidates}
              disabled={pendingAction !== null}
              className="editorial-action editorial-action-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              Generate candidates
            </button>
          }
        >
          <CoverageStateStrip
            items={[
              {
                label: 'Authoritative',
                value: viewModel.teachingRulesBoard.totals.authoritative,
                tone: viewModel.teachingRulesBoard.totals.authoritative
                  ? 'success'
                  : 'warning',
              },
              {
                label: 'Needs review',
                value: workspace.teachingRules.summary.needsReview,
                tone: workspace.teachingRules.summary.needsReview
                  ? 'warning'
                  : 'success',
              },
              {
                label: 'Total',
                value: workspace.teachingRules.items.length,
                tone: workspace.teachingRules.items.length ? 'info' : 'warning',
              },
            ]}
          />

          <WeakRuleQueue
            rules={[
              ...viewModel.teachingRulesBoard.candidateRules,
              ...viewModel.teachingRulesBoard.weakRules,
            ]}
            coverageByRule={coverageByRule}
            canReviewRules={canReviewRules}
            canEditRules={canEditRules}
            editDisabledReason={editDisabledReason}
            reviewDisabledReason={reviewDisabledReason}
            pendingAction={pendingAction}
            onEditRule={beginEditRule}
            onReviewRule={onReviewRule}
            onRowSelect={onRowSelect}
          />

          {visibleRules.map((rule, index) => {
            const coverage = coverageByRule.get(rule.id);
            const composite = coverage
              ? coverageCompositeStatus(coverage)
              : null;
            const primaryAction = primaryTeachingRuleAction(rule);
            const primaryLabel =
              primaryAction === 'approve' ? 'Review distinction' : 'Activate';
            const revisionReady = hasCurrentRevision(rule);
            const ruleEditDisabledReason =
              getTeachingRuleEditDisabledReason(rule);
            const editReady = ruleEditDisabledReason === null;
            const reviewDisabledTitle = !canReviewRules
              ? reviewDisabledReason
              : !revisionReady
                ? 'Current revision unavailable'
                : undefined;
            const editDisabledTitle = !canEditRules
              ? editDisabledReason
              : (ruleEditDisabledReason ?? undefined);

            return (
              <DistinctionStream
                key={rule.id}
                title={rule.title}
                learnerConfusion={summarizeJson(rule.requiredDifferentials)}
                discriminator={rule.rationale}
                action={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <WorkflowStateInline
                      label={formatLabel(rule.status)}
                      tone={rule.status === 'ACTIVE' ? 'success' : 'warning'}
                    />
                    <button
                      type="button"
                      disabled={
                        !canEditRules || pendingAction !== null || !editReady
                      }
                      title={editDisabledTitle}
                      onClick={() => beginEditRule(rule)}
                      className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Edit
                    </button>
                    {primaryAction ? (
                      <button
                        type="button"
                        disabled={
                          !canReviewRules ||
                          pendingAction !== null ||
                          !revisionReady
                        }
                        title={reviewDisabledTitle}
                        onClick={() => onReviewRule(rule.id, primaryAction)}
                        className="editorial-action editorial-action-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {primaryLabel}
                      </button>
                    ) : null}
                  </div>
                }
              >
                <EditorialChipRow
                  items={[
                    {
                      label: formatLabel(rule.importance),
                      tone: rule.importance === 'critical' ? 'danger' : 'info',
                    },
                    {
                      label: rule.expectedEvidence
                        ? 'Evidence linked'
                        : 'Evidence missing',
                      tone: rule.expectedEvidence ? 'success' : 'warning',
                    },
                    {
                      label: rule.appliesToEducation
                        ? 'Education'
                        : 'No education target',
                      tone: rule.appliesToEducation ? 'success' : 'neutral',
                    },
                    {
                      label: rule.appliesToCaseGeneration
                        ? 'Cases'
                        : 'No case target',
                      tone: rule.appliesToCaseGeneration
                        ? 'success'
                        : 'neutral',
                    },
                    {
                      label: rule.appliesToGraph ? 'Graph' : 'No graph target',
                      tone: rule.appliesToGraph ? 'success' : 'neutral',
                    },
                    {
                      label: rule.currentRevisionNumber
                        ? `Revision ${rule.currentRevisionNumber}`
                        : 'Legacy material',
                      tone: rule.currentRevisionNumber ? 'info' : 'warning',
                    },
                  ]}
                />
                {editingRuleId === rule.id && editForm ? (
                  <TeachingRuleInlineEditor
                    form={editForm}
                    error={editError}
                    disabled={pendingAction !== null}
                    onChange={setEditForm}
                    onCancel={cancelEditRule}
                    onSave={() => void saveEditRule(rule)}
                  />
                ) : null}
                <StreamDisclosure
                  title="Support and coverage"
                  summary={composite?.label ?? 'Coverage context'}
                >
                  <ReasoningThread
                    items={[
                      {
                        label: 'Reasoning goal',
                        detail: formatLabel(rule.category),
                        tone: 'info',
                      },
                      {
                        label: 'Discriminator',
                        detail:
                          summarizeJson(rule.expectedEvidence) ??
                          rule.rationale ??
                          'No expected evidence has been attached.',
                        tone: rule.expectedEvidence ? 'success' : 'warning',
                      },
                      {
                        label: 'Revision authority',
                        detail: rule.currentReviewDecision
                          ? `${formatLabel(rule.currentReviewDecision.decision)} at ${rule.currentReviewDecision.occurredAt}`
                          : rule.currentRevisionId
                            ? `Awaiting review for ${rule.currentRevisionId}`
                            : 'Capture current material before review.',
                        tone: rule.currentReviewDecision
                          ? 'success'
                          : 'warning',
                      },
                      {
                        label: 'Generation impact',
                        detail:
                          [
                            rule.appliesToEducation ? 'education' : null,
                            rule.appliesToCaseGeneration
                              ? 'case generation'
                              : null,
                            rule.appliesToGraph ? 'graph' : null,
                          ]
                            .filter(Boolean)
                            .join(', ') || 'No generation targets enabled.',
                        tone:
                          rule.appliesToEducation ||
                          rule.appliesToCaseGeneration ||
                          rule.appliesToGraph
                            ? 'success'
                            : 'warning',
                      },
                    ]}
                  />
                  <div className="mt-3 grid gap-2 lg:grid-cols-2">
                    <EvidenceConfidenceStrip
                      items={[
                        {
                          label: 'Importance',
                          value: formatLabel(rule.importance),
                          tone:
                            rule.importance === 'critical'
                              ? 'danger'
                              : rule.importance === 'high'
                                ? 'warning'
                                : 'info',
                        },
                        {
                          label: 'Evidence',
                          value: rule.expectedEvidence ? 'Linked' : 'Missing',
                          tone: rule.expectedEvidence ? 'success' : 'warning',
                        },
                        {
                          label: 'Pitfalls',
                          value: rule.reasoningQualityWarnings?.length ?? 0,
                          tone: rule.reasoningQualityWarnings?.length
                            ? 'warning'
                            : 'success',
                        },
                      ]}
                    />
                    <CoverageStateStrip
                      items={[
                        {
                          label: 'Education',
                          value: coverage
                            ? formatLabel(coverage.educationCoverage)
                            : 'Unknown',
                          tone:
                            coverage?.educationCoverage === 'covered'
                              ? 'success'
                              : 'warning',
                        },
                        {
                          label: 'Cases',
                          value: coverage
                            ? formatLabel(coverage.caseCoverage)
                            : 'Unknown',
                          tone:
                            coverage?.caseCoverage === 'covered'
                              ? 'success'
                              : 'warning',
                        },
                        {
                          label: 'Graph',
                          value: coverage
                            ? formatLabel(coverage.graphCoverage)
                            : 'Unknown',
                          tone:
                            coverage?.graphCoverage === 'covered'
                              ? 'success'
                              : 'warning',
                        },
                      ]}
                    />
                  </div>
                </StreamDisclosure>
                <EmbeddedActionBar
                  note={
                    composite
                      ? `${composite.label}: ${coverage?.recommendedAction}`
                      : 'Coverage mapping will appear once this distinction is linked to the matrix.'
                  }
                >
                  {coverage ? (
                    <button
                      type="button"
                      onClick={() => onRowSelect(coverage)}
                      className="editorial-action"
                    >
                      Open coverage
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={
                      !canEditRules || pendingAction !== null || !editReady
                    }
                    title={editDisabledTitle}
                    onClick={() => beginEditRule(rule)}
                    className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Edit
                  </button>
                  <SecondaryActionDisclosure>
                    <button
                      type="button"
                      disabled={
                        !canReviewRules ||
                        pendingAction !== null ||
                        !revisionReady
                      }
                      title={reviewDisabledTitle}
                      onClick={() => onReviewRule(rule.id, 'needs_review')}
                      className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Needs review
                    </button>
                    <button
                      type="button"
                      disabled={
                        !canReviewRules ||
                        pendingAction !== null ||
                        !revisionReady
                      }
                      title={reviewDisabledTitle}
                      onClick={() => onReviewRule(rule.id, 'reject')}
                      className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={
                        !canReviewRules ||
                        pendingAction !== null ||
                        !revisionReady
                      }
                      title={reviewDisabledTitle}
                      onClick={() => onReviewRule(rule.id, 'request_changes')}
                      className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Request changes
                    </button>
                  </SecondaryActionDisclosure>
                </EmbeddedActionBar>
                {index < visibleRules.length - 1 ? (
                  <EditorialFlowDivider label="next distinction" />
                ) : null}
              </DistinctionStream>
            );
          })}

          <StreamDisclosure
            title="Rule editor and coverage matrix"
            summary={`${workspace.coverageMatrix.length} coverage rows, full create/edit tooling preserved`}
          >
            <div
              id="teaching-coverage-matrix"
              className="scroll-mt-24 space-y-3"
              tabIndex={-1}
            >
              <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/4 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="editorial-eyebrow">Advanced rule editor</p>
                  <WorkflowStateInline
                    label={`${visibleRules.length} shown`}
                    tone="info"
                  />
                </div>
                <TeachingRulesCard
                  rules={rules}
                  loading={loading}
                  error={null}
                  pendingAction={pendingAction}
                  onGenerateCandidates={onGenerateCandidates}
                  onSeedLegacy={onSeedLegacy}
                  onCreateRule={onCreateRule}
                  onUpdateRule={onUpdateRule}
                  onReviewRule={onReviewRule}
                  canReviewRules={canReviewRules}
                  reviewDisabledReason={reviewDisabledReason}
                />
              </div>
              <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/4 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="editorial-eyebrow">Coverage matrix</p>
                  <WorkflowStateInline
                    label={`${workspace.coverageMatrix.length} rows`}
                    tone={
                      workspace.coverageMatrix.length ? 'success' : 'warning'
                    }
                  />
                </div>
                <CoverageMatrixCard
                  rows={workspace.coverageMatrix}
                  selectedRow={selectedRow}
                  onRowSelect={onRowSelect}
                />
              </div>
            </div>
          </StreamDisclosure>
        </EditorialStream>
      </div>
    </div>
  );
}

function TeachingRuleInlineEditor({
  form,
  error,
  disabled,
  onChange,
  onCancel,
  onSave,
}: {
  form: TeachingRuleEditForm;
  error: string | null;
  disabled: boolean;
  onChange: (form: TeachingRuleEditForm) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  function patch(update: Partial<TeachingRuleEditForm>) {
    onChange({ ...form, ...update });
  }

  return (
    <div className="rounded-lg border border-[var(--color-teal)]/35 bg-slate-950/60 p-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Title
          <input
            type="text"
            value={form.title}
            disabled={disabled}
            onChange={(event) => patch({ title: event.target.value })}
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Rationale
          <textarea
            value={form.rationale}
            disabled={disabled}
            rows={3}
            onChange={(event) => patch({ rationale: event.target.value })}
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Acceptable manifestations
          <textarea
            value={form.acceptableManifestationsText}
            disabled={disabled}
            rows={4}
            onChange={(event) =>
              patch({ acceptableManifestationsText: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="One manifestation per line"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Required differentials
          <textarea
            value={form.requiredDifferentialsText}
            disabled={disabled}
            rows={4}
            onChange={(event) =>
              patch({ requiredDifferentialsText: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="One differential per line"
          />
        </label>
      </div>
      {error ? (
        <p className="mt-2 text-xs text-[var(--color-red)]">{error}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onCancel}
          className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onSave}
          className="editorial-action editorial-action-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          Save revision
        </button>
      </div>
    </div>
  );
}

function WeakRuleQueue({
  rules,
  coverageByRule,
  canReviewRules,
  canEditRules,
  editDisabledReason,
  reviewDisabledReason,
  pendingAction,
  onEditRule,
  onReviewRule,
  onRowSelect,
}: {
  rules: TeachingRuleCardViewModel[];
  coverageByRule: Map<string, WorkspaceCoverageMatrixRow>;
  canReviewRules: boolean;
  canEditRules: boolean;
  editDisabledReason: string;
  reviewDisabledReason: string;
  pendingAction: string | null;
  onEditRule: (rule: DiagnosisTeachingRule) => void;
  onReviewRule: (
    ruleId: string,
    action: DiagnosisTeachingRuleReviewAction,
    note?: string,
  ) => void;
  onRowSelect: (row: WorkspaceCoverageMatrixRow) => void;
}) {
  if (!rules.length) {
    return null;
  }

  return (
    <div className="rounded-lg border border-[var(--color-amber)]/25 bg-[var(--color-amber)]/10 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="editorial-eyebrow text-[var(--color-amber)]">
            Editorial queue
          </p>
          <h3 className="mt-1 text-sm font-semibold text-slate-100">
            Weak or candidate distinctions
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Tighten these before relying on the rule set for education, cases,
            or graph support.
          </p>
        </div>
        <StatusBadge status={`${rules.length} queued`} tone="warning" />
      </div>
      <div className="mt-3 grid gap-2">
        {rules.slice(0, 5).map((rule) => {
          const coverage = coverageByRule.get(rule.id);
          const primaryAction = primaryTeachingRuleAction(rule.raw);
          const revisionReady = hasCurrentRevision(rule.raw);
          const ruleEditDisabledReason = getTeachingRuleEditDisabledReason(
            rule.raw,
          );
          const editDisabledTitle = !canEditRules
            ? editDisabledReason
            : (ruleEditDisabledReason ?? undefined);
          const reviewDisabledTitle = !canReviewRules
            ? reviewDisabledReason
            : !revisionReady
              ? 'Current revision unavailable'
              : undefined;
          return (
            <EditorialRow
              key={rule.id}
              title={rule.title}
              subtitle={
                rule.reason ||
                'Needs evidence or review before becoming an active teaching distinction.'
              }
              tone={rule.raw.status === 'ACTIVE' ? 'warning' : 'danger'}
              meta={
                <StatusBadge
                  status={rule.state}
                  tone={rule.raw.status === 'ACTIVE' ? 'warning' : 'danger'}
                />
              }
              action={
                <div className="flex flex-wrap gap-2">
                  {coverage ? (
                    <button
                      type="button"
                      onClick={() => onRowSelect(coverage)}
                      className="editorial-action px-2 py-1 text-xs"
                    >
                      Coverage
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={
                      !canEditRules ||
                      pendingAction !== null ||
                      ruleEditDisabledReason !== null
                    }
                    title={editDisabledTitle}
                    onClick={() => onEditRule(rule.raw)}
                    className="editorial-action px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Edit
                  </button>
                  {primaryAction ? (
                    <button
                      type="button"
                      disabled={
                        !canReviewRules ||
                        pendingAction !== null ||
                        !revisionReady
                      }
                      title={reviewDisabledTitle}
                      onClick={() => onReviewRule(rule.id, primaryAction)}
                      className="editorial-action editorial-action-primary px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Promote
                    </button>
                  ) : null}
                </div>
              }
            >
              <EditorialChipRow
                items={[
                  {
                    label: rule.evidenceCount
                      ? 'Evidence linked'
                      : 'Evidence missing',
                    tone: rule.evidenceCount ? 'success' : 'warning',
                  },
                  {
                    label: `${rule.linkedCases} linked cases`,
                    tone: rule.linkedCases ? 'success' : 'neutral',
                  },
                  {
                    label: `${rule.graphEdges} graph edges`,
                    tone: rule.graphEdges ? 'success' : 'neutral',
                  },
                ]}
              />
            </EditorialRow>
          );
        })}
      </div>
    </div>
  );
}

function primaryTeachingRuleAction(
  rule: DiagnosisTeachingRule,
): DiagnosisTeachingRuleReviewAction | null {
  if (rule.status === 'CANDIDATE' || rule.status === 'NEEDS_REVIEW') {
    return 'approve';
  }
  if (rule.status === 'APPROVED') {
    return 'activate';
  }
  return null;
}

function hasCurrentRevision(rule: DiagnosisTeachingRule) {
  return Boolean(rule.currentRevisionId && typeof rule.version === 'number');
}

function summarizeJson(value: unknown) {
  if (!value) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === 'string'
          ? item
          : item && typeof item === 'object' && 'label' in item
            ? String((item as { label: unknown }).label)
            : null,
      )
      .filter(Boolean)
      .slice(0, 3)
      .join(', ');
  }
  if (typeof value === 'object' && 'summary' in value) {
    return String((value as { summary: unknown }).summary);
  }
  return null;
}
