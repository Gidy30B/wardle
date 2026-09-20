import StatusBadge from '../../../../components/ui/StatusBadge';
import {
  CompactPanel,
  EditorialRow,
  IssueSummaryStrip,
  StatusStrip,
} from '../EditorialPrimitives.tsx';
import type {
  ClinicianTeachingPlanViewModel,
  ClinicianTone,
} from '../viewModels/clinicianTeachingPlanViewModel.ts';

export function ClinicianTeachingPlanBoard({
  plan,
}: {
  plan: ClinicianTeachingPlanViewModel;
}) {
  return (
    <div className="space-y-4">
      <CompactPanel
        title="Teaching Plan"
        subtitle="Current governed diagnosis intent for clinical editing."
        action={
          <StatusBadge
            status={plan.summary.teachingPlan}
            tone={plan.summary.teachingPlan === 'ready' ? 'success' : 'warning'}
          />
        }
      >
        <div className="space-y-4">
          <StatusStrip
            items={[
              {
                label: 'Learning priorities',
                value: plan.summary.learningPriorities,
                tone: plan.learningPriorities.tone,
              },
              {
                label: 'Clinical teaching points',
                value: plan.summary.clinicalTeachingPoints,
                tone: plan.clinicalTeachingPoints.length
                  ? 'success'
                  : 'warning',
              },
              {
                label: 'Required distinctions',
                value: plan.summary.requiredDistinctions,
                tone: plan.requiredDistinctions.every(
                  (item) => item.teachingStatus === 'approved',
                )
                  ? 'success'
                  : 'warning',
              },
              {
                label: 'Curriculum',
                value: plan.summary.curriculum,
                tone: plan.curriculumRealization.tone,
              },
              {
                label: 'Education authoring',
                value: plan.summary.educationAuthoring,
                tone: plan.authoring.education.tone,
              },
              {
                label: 'Case authoring',
                value: plan.summary.caseAuthoring,
                tone: plan.authoring.cases.tone,
              },
              {
                label: 'Next action',
                value: plan.summary.nextAction,
                tone: 'info',
              },
            ]}
          />

          <IssueSummaryStrip blockers={[]} warnings={plan.warnings} />
        </div>
      </CompactPanel>

      <CompactPanel
        title="Learning priorities"
        subtitle={
          plan.learningPriorities.summary ??
          'No clinician-facing summary is recorded yet.'
        }
        action={
          <StatusBadge
            status={plan.learningPriorities.status}
            tone={plan.learningPriorities.tone}
          />
        }
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <ClinicalList
            title="Learning goals"
            items={plan.learningPriorities.learningGoals}
            empty="No learning goals are present in the governed projection."
          />
          <ClinicalList
            title="Important investigations"
            items={plan.learningPriorities.investigations}
            empty="No investigation priorities are present."
          />
          <ClinicalList
            title="Management priorities"
            items={plan.learningPriorities.managementPriorities}
            empty="No management priorities are present."
          />
          <ClinicalList
            title="Pitfalls"
            items={plan.learningPriorities.pitfalls}
            empty="No pitfalls are present."
          />
        </div>
        <GovernanceDetails
          title="Learning-priority governance details"
          rows={plan.learningPriorities.governanceDetails}
        />
      </CompactPanel>

      <CompactPanel
        title="Required distinctions"
        subtitle="Governed differential obligations from the current Teaching Plan."
      >
        {plan.requiredDistinctions.length ? (
          <div className="space-y-3">
            {plan.requiredDistinctions.map((distinction) => (
              <EditorialRow
                key={distinction.id}
                title={distinction.label}
                subtitle={distinction.teachingStatusLabel}
                tone={
                  distinction.teachingStatus === 'approved'
                    ? 'success'
                    : 'warning'
                }
                meta={
                  <StatusBadge
                    status={
                      distinction.teachingStatus === 'approved'
                        ? 'Approved'
                        : 'Needs review'
                    }
                    tone={
                      distinction.teachingStatus === 'approved'
                        ? 'success'
                        : 'warning'
                    }
                  />
                }
              >
                <div className="grid gap-2 sm:grid-cols-3">
                  <CoverageCell
                    label="Teaching distinction"
                    value={
                      distinction.teachingStatus === 'approved'
                        ? 'Approved'
                        : 'Needs review'
                    }
                    tone={
                      distinction.teachingStatus === 'approved'
                        ? 'success'
                        : 'warning'
                    }
                  />
                  <CoverageCell
                    label="Education coverage"
                    value={distinction.educationCoverage}
                    tone={coverageTone(distinction.educationCoverage)}
                  />
                  <CoverageCell
                    label="Case coverage"
                    value={distinction.caseCoverage}
                    tone={coverageTone(distinction.caseCoverage)}
                  />
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {distinction.curriculumNote}
                </p>
                <GovernanceDetails
                  title="Required-distinction governance details"
                  rows={distinction.governanceDetails}
                />
              </EditorialRow>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-500">
            No governed required distinctions are present in the current
            Teaching Plan.
          </p>
        )}
      </CompactPanel>

      <CompactPanel
        title="Clinical teaching points"
        subtitle={`${plan.clinicalTeachingPoints.length} authoritative teaching point(s).`}
      >
        {plan.clinicalTeachingPoints.length ? (
          <div className="space-y-3">
            {plan.clinicalTeachingPoints.map((point) => (
              <EditorialRow
                key={point.id}
                title={point.title}
                subtitle={point.rationale ?? 'No rationale recorded.'}
                tone={point.tone}
                meta={<StatusBadge status={point.type} tone="info" />}
              >
                {point.requiredDifferentialLabels.length ? (
                  <p className="text-xs leading-5 text-slate-400">
                    Required differential:{' '}
                    <span className="font-semibold text-slate-200">
                      {point.requiredDifferentialLabels.join(', ')}
                    </span>
                  </p>
                ) : null}
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Used for: {point.usedFor.join(', ') || 'Not specified'}
                </p>
                <GovernanceDetails
                  title="Teaching-point governance details"
                  rows={point.governanceDetails}
                />
              </EditorialRow>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-500">
            No authoritative clinical teaching points are present yet.
          </p>
        )}
      </CompactPanel>

      <CompactPanel
        title="Other proposed differentials"
        subtitle="AI/steward suggestions that are not governed required distinctions."
      >
        {plan.proposedDifferentials.length ? (
          <div className="space-y-2">
            <p className="text-xs leading-5 text-slate-500">
              Identity resolution is separate from clinical relationship
              approval.
            </p>
            {plan.proposedDifferentials.map((proposal) => (
              <EditorialRow
                key={proposal.id}
                title={proposal.label}
                subtitle={proposal.detail}
                tone={
                  proposal.lifecycle === 'RESOLVED_IDENTITY'
                    ? 'info'
                    : 'warning'
                }
                meta={
                  <StatusBadge
                    status={proposal.lifecycleLabel}
                    tone={
                      proposal.lifecycle === 'RESOLVED_IDENTITY'
                        ? 'info'
                        : 'warning'
                    }
                  />
                }
              >
                {proposal.resolvedLabel ? (
                  <p className="text-xs leading-5 text-slate-400">
                    Registry identity: {proposal.resolvedLabel}
                  </p>
                ) : null}
              </EditorialRow>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-500">
            No non-governed differential proposals are currently projected.
          </p>
        )}
      </CompactPanel>

      <CompactPanel
        title="Curriculum realization"
        subtitle="Downstream Education and Clinical Case representation."
      >
        <StatusStrip
          items={[
            {
              label: 'Education',
              value: plan.curriculumRealization.education,
              tone: coverageTone(plan.curriculumRealization.education),
            },
            {
              label: 'Cases',
              value: plan.curriculumRealization.cases,
              tone: coverageTone(plan.curriculumRealization.cases),
            },
            {
              label: 'Learning goals',
              value: plan.curriculumRealization.learningGoals,
              tone: plan.curriculumRealization.tone,
            },
            {
              label: 'Required distinctions',
              value: plan.curriculumRealization.requiredDistinctions,
              tone: plan.curriculumRealization.tone,
            },
          ]}
        />
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {plan.curriculumRealization.detail}
        </p>
      </CompactPanel>

      <CompactPanel
        title="Authoring"
        subtitle="Generation availability is separate from Teaching Plan readiness."
      >
        <div className="grid gap-3 md:grid-cols-2">
          <AuthoringState
            label="Education"
            status={plan.authoring.education.status}
            reason={plan.authoring.education.reason}
            tone={plan.authoring.education.tone}
          />
          <AuthoringState
            label="Cases"
            status={plan.authoring.cases.status}
            reason={plan.authoring.cases.reason}
            tone={plan.authoring.cases.tone}
          />
        </div>
      </CompactPanel>

      <CompactPanel
        title="Current next action"
        subtitle={plan.nextAction.reason}
        action={<StatusBadge status={plan.nextAction.kind} tone="info" />}
      >
        <p className="text-base font-semibold text-slate-100">
          {plan.nextAction.label}
        </p>
      </CompactPanel>

      <CompactPanel
        title="History & provenance"
        subtitle="Historical AI candidates remain inspectable but secondary to current governed material."
      >
        {plan.history.latestCandidate ? (
          <details className="rounded-lg border border-[var(--color-navy-border)] bg-white/5 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-100">
              AI Editorial Brief candidate
            </summary>
            <div className="mt-3 grid gap-2 text-xs leading-5 text-slate-400">
              <p>{plan.history.latestCandidate.baseBrief}</p>
              <p>Review: {plan.history.latestCandidate.status}</p>
              <p>Application: {plan.history.latestCandidate.application}</p>
              <p>Candidate ID: {plan.history.latestCandidate.id}</p>
              {plan.history.provenanceLines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </details>
        ) : (
          <p className="text-sm leading-6 text-slate-500">
            No AI Editorial Brief candidate history is currently projected.
          </p>
        )}
      </CompactPanel>
    </div>
  );
}

function ClinicalList({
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
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {title}
      </p>
      {items.length ? (
        <ul className="mt-2 space-y-1 text-sm leading-6 text-slate-300">
          {items.slice(0, 5).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm leading-6 text-slate-500">{empty}</p>
      )}
    </div>
  );
}

function CoverageCell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: ClinicianTone;
}) {
  return (
    <div className="rounded-md bg-white/5 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
      <StatusBadge status={tone} tone={tone} className="mt-2" />
    </div>
  );
}

function AuthoringState({
  label,
  status,
  reason,
  tone,
}: {
  label: string;
  status: string;
  reason: string | null;
  tone: ClinicianTone;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-100">{label}</p>
        <StatusBadge status={status} tone={tone} />
      </div>
      {reason ? (
        <p className="mt-2 text-xs leading-5 text-slate-400">{reason}</p>
      ) : null}
    </div>
  );
}

function GovernanceDetails({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; value: string }>;
}) {
  const visibleRows = rows.filter(hasVisibleGovernanceValue);
  if (!visibleRows.length) return null;

  return (
    <details className="mt-3 rounded-md border border-white/10 bg-white/[0.02] p-3">
      <summary className="cursor-pointer text-xs font-semibold text-slate-300">
        {title}
      </summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {visibleRows.map((row) => (
          <div key={row.label}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {row.label}
            </p>
            <p className="mt-1 break-all text-xs text-slate-300">{row.value}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

export function hasVisibleGovernanceValue(row: {
  label: string;
  value: string;
}) {
  const normalized = row.value.trim().toLowerCase();
  if (!normalized) return false;
  return !['none', 'unknown', 'not projected', 'n/a'].includes(normalized);
}

function coverageTone(value: string): ClinicianTone {
  const normalized = value.toLowerCase();
  if (
    normalized.includes('covered') ||
    normalized.includes('represented') ||
    normalized.includes('ready') ||
    normalized.includes('approved')
  ) {
    return 'success';
  }
  if (
    normalized.includes('missing') ||
    normalized.includes('gap') ||
    normalized.includes('partial')
  ) {
    return 'warning';
  }
  return 'neutral';
}
