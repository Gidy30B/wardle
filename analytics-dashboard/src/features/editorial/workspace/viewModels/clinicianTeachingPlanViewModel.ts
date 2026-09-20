import type {
  DiagnosisEditorialBriefCandidate,
  DiagnosisEditorialWorkspace,
  DiagnosisTeachingRule,
  JsonValue,
  WorkspaceCoverageMatrixRow,
} from '../../../../api/admin.types.ts';
import {
  buildWorkspaceSemanticState,
  type WorkspaceSemanticState,
} from './workspaceSemanticState.ts';

export type ClinicianTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

export type RequiredDistinctionViewModel = {
  id: string;
  registryId: string;
  label: string;
  teachingStatus: 'approved' | 'needs_review';
  teachingStatusLabel: string;
  teachingRuleIds: string[];
  educationCoverage: string;
  caseCoverage: string;
  curriculumNote: string;
  governanceDetails: Array<{ label: string; value: string }>;
};

export type ProposedDifferentialViewModel = {
  id: string;
  label: string;
  lifecycle:
    | 'PROPOSED_DIFFERENTIAL'
    | 'RESOLVED_IDENTITY'
    | 'REQUIRED_TEACHING_DISTINCTION';
  lifecycleLabel: string;
  detail: string;
  resolvedLabel: string | null;
  registryId: string | null;
};

export type ClinicalTeachingPointViewModel = {
  id: string;
  title: string;
  type: string;
  status: string;
  tone: ClinicianTone;
  rationale: string | null;
  requiredDifferentialLabels: string[];
  usedFor: string[];
  governanceDetails: Array<{ label: string; value: string }>;
};

export type ClinicianTeachingPlanViewModel = {
  diagnosisLabel: string;
  summary: {
    teachingPlan: string;
    learningPriorities: string;
    clinicalTeachingPoints: string;
    requiredDistinctions: string;
    curriculum: string;
    educationAuthoring: string;
    caseAuthoring: string;
    nextAction: string;
  };
  learningPriorities: {
    status: string;
    tone: ClinicianTone;
    summary: string | null;
    educationalScope: string | null;
    coreClinicalPattern: string | null;
    learningGoals: string[];
    investigations: string[];
    managementPriorities: string[];
    pitfalls: string[];
    governanceDetails: Array<{ label: string; value: string }>;
  };
  requiredDistinctions: RequiredDistinctionViewModel[];
  proposedDifferentials: ProposedDifferentialViewModel[];
  clinicalTeachingPoints: ClinicalTeachingPointViewModel[];
  curriculumRealization: {
    state: string;
    education: string;
    cases: string;
    learningGoals: string;
    requiredDistinctions: string;
    detail: string;
    tone: ClinicianTone;
  };
  authoring: {
    education: {
      status: string;
      reason: string | null;
      tone: ClinicianTone;
    };
    cases: {
      status: string;
      reason: string | null;
      tone: ClinicianTone;
    };
  };
  nextAction: {
    label: string;
    reason: string;
    kind: string;
  };
  warnings: string[];
  history: {
    candidateCount: number;
    latestCandidate: {
      id: string;
      status: string;
      generatedAt: string | null;
      baseBrief: string;
      application: string;
    } | null;
    provenanceLines: string[];
  };
};

type RegistryLabelIndex = Map<string, string>;

export function buildClinicianTeachingPlanViewModel(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState = buildWorkspaceSemanticState(
    workspace,
  ),
): ClinicianTeachingPlanViewModel {
  const labels = buildRegistryLabelIndex(workspace);
  const authoritativeRuleIds = new Set(
    semanticState.clinicalTeachingPoints.authoritativeRuleIds,
  );
  const authoritativeRules = workspace.teachingRules.items.filter((rule) =>
    authoritativeRuleIds.has(rule.id),
  );
  const requiredDistinctions = buildRequiredDistinctions({
    workspace,
    labels,
    authoritativeRules,
  });
  const clinicalTeachingPoints = authoritativeRules.map((rule) =>
    teachingPointFromRule(rule, labels),
  );
  const proposedDifferentials = buildProposedDifferentials(
    workspace,
    labels,
    new Set(requiredDistinctions.map((item) => item.registryId)),
  );
  const latestCandidate = latestEditorialBriefCandidate(workspace);
  const curriculum = curriculumRealization(
    workspace,
    semanticState,
    requiredDistinctions,
  );

  return {
    diagnosisLabel: workspace.diagnosis.displayLabel,
    summary: {
      teachingPlan: semanticState.teachingPlan.label.replace(
        'Teaching Plan ',
        '',
      ),
      learningPriorities: learningPriorityStatus(semanticState),
      clinicalTeachingPoints: `${semanticState.clinicalTeachingPoints.authoritativeCount} authoritative`,
      requiredDistinctions: `${requiredDistinctions.filter((item) => item.teachingStatus === 'approved').length}/${requiredDistinctions.length} covered`,
      curriculum: curriculum.state,
      educationAuthoring: authoringLabel(
        semanticState.authoring.education.state,
      ),
      caseAuthoring: authoringLabel(semanticState.authoring.cases.state),
      nextAction: semanticState.nextAction.label,
    },
    learningPriorities: {
      status: learningPriorityStatus(semanticState),
      tone:
        semanticState.learningPriorities.state === 'READY'
          ? 'success'
          : semanticState.learningPriorities.state === 'BLOCKED'
            ? 'danger'
            : 'warning',
      summary: workspace.editorialBrief.summary,
      educationalScope: currentBriefString(workspace, 'educationalScope'),
      coreClinicalPattern: currentBriefString(workspace, 'coreClinicalPattern'),
      learningGoals: currentBriefList(workspace.editorialBrief.learningGoals),
      investigations: currentBriefList(
        workspace.editorialBrief.keyInvestigations,
      ),
      managementPriorities: currentBriefList(
        workspace.editorialBrief.managementAnchors,
      ),
      pitfalls: currentBriefList(workspace.editorialBrief.requiredPitfalls),
      governanceDetails: [
        detail('Backend artifact', 'DiagnosisEditorialBrief'),
        detail('Status', workspace.editorialBrief.status ?? 'Missing'),
        detail(
          'Version',
          workspace.editorialBrief.version === null
            ? 'None'
            : `v${workspace.editorialBrief.version}`,
        ),
        detail(
          'Authority basis',
          workspace.scaffoldReadiness?.authority.brief.approvalBasis ??
            'Not projected',
        ),
        detail(
          'Material hash',
          workspace.scaffoldReadiness?.authority.brief.materialHash ?? 'None',
        ),
      ],
    },
    requiredDistinctions,
    proposedDifferentials,
    clinicalTeachingPoints,
    curriculumRealization: curriculum,
    authoring: {
      education: {
        status: authoringLabel(semanticState.authoring.education.state),
        reason: semanticState.authoring.education.reason,
        tone: authoringTone(semanticState.authoring.education.state),
      },
      cases: {
        status: authoringLabel(semanticState.authoring.cases.state),
        reason: semanticState.authoring.cases.reason,
        tone: authoringTone(semanticState.authoring.cases.state),
      },
    },
    nextAction: semanticState.nextAction,
    warnings: semanticState.findings.warnings.map((warning) => warning.message),
    history: {
      candidateCount: workspace.editorialBriefCandidates?.summary.total ?? 0,
      latestCandidate: latestCandidate
        ? {
            id: latestCandidate.id,
            status: latestCandidate.reviewStatus,
            generatedAt: latestCandidate.generatedAt,
            baseBrief: latestCandidate.baseBriefVersion
              ? `Generated from Brief v${latestCandidate.baseBriefVersion}`
              : 'Generated without governed Brief base',
            application: latestCandidate.applicationStatus,
          }
        : null,
      provenanceLines: latestCandidate
        ? [
            `Provider: ${latestCandidate.generationProvider}`,
            `Model: ${latestCandidate.generationModel}`,
            `Context hash: ${latestCandidate.contextHash}`,
          ]
        : [],
    },
  };
}

function buildRequiredDistinctions(input: {
  workspace: DiagnosisEditorialWorkspace;
  labels: RegistryLabelIndex;
  authoritativeRules: DiagnosisTeachingRule[];
}): RequiredDistinctionViewModel[] {
  const { workspace, labels, authoritativeRules } = input;
  const obligations = [
    ...(workspace.scaffoldReadiness?.authority.teachingRules
      .requiredObligations ?? []),
  ];
  const satisfiedIds = new Set(
    (
      workspace.scaffoldReadiness?.authority.teachingRules
        .satisfiedObligations ?? []
    ).map((obligation) => obligation.artifactId),
  );
  const unsatisfiedIds = new Set(
    (
      workspace.scaffoldReadiness?.authority.teachingRules
        .unsatisfiedObligations ?? []
    ).map((obligation) => obligation.artifactId),
  );

  if (!workspace.scaffoldReadiness && !obligations.length) {
    briefRequiredMimics(workspace).forEach((mimic, index) => {
      obligations.push({
        key: `brief-required-mimic-${index}`,
        source: 'editorial_brief.requiredMimicIds',
        artifactType: 'DiagnosisRegistry',
        artifactId: mimic.registryId,
        index,
        reason: 'Required distinction from governed learning priorities.',
      });
      if (mimic.label) labels.set(mimic.registryId, mimic.label);
    });
  }

  return obligations.map((obligation) => {
    const matchingRules = authoritativeRules.filter((rule) =>
      ruleReferencesRegistryId(rule, obligation.artifactId),
    );
    const approved =
      satisfiedIds.has(obligation.artifactId) || matchingRules.length > 0;
    const coverage = coverageForRules(
      workspace,
      matchingRules.map((rule) => rule.id),
    );
    const label = labelForRegistryId(labels, obligation.artifactId);

    return {
      id: obligation.key,
      registryId: obligation.artifactId,
      label,
      teachingStatus:
        approved && !unsatisfiedIds.has(obligation.artifactId)
          ? 'approved'
          : 'needs_review',
      teachingStatusLabel:
        approved && !unsatisfiedIds.has(obligation.artifactId)
          ? 'Clinical distinction approved'
          : 'Needs clinical teaching-point review',
      teachingRuleIds: matchingRules.map((rule) => rule.id),
      educationCoverage: coverage.education,
      caseCoverage: coverage.cases,
      curriculumNote: coverage.note,
      governanceDetails: [
        detail('Registry ID', obligation.artifactId),
        detail('Obligation source', obligation.source),
        detail('Reason', obligation.reason),
      ],
    };
  });
}

function buildProposedDifferentials(
  workspace: DiagnosisEditorialWorkspace,
  labels: RegistryLabelIndex,
  requiredIds: Set<string>,
): ProposedDifferentialViewModel[] {
  const proposals = (workspace.editorialBriefCandidates?.items ?? []).flatMap(
    (candidate) => candidateMimicProposals(candidate),
  );
  const unique = new Map<string, ProposedDifferentialViewModel>();

  proposals.forEach((proposal, index) => {
    if (proposal.registryId && requiredIds.has(proposal.registryId)) return;
    const key = proposal.registryId ?? proposal.label.toLowerCase();
    if (unique.has(key)) return;
    const resolvedLabel = proposal.registryId
      ? labelForRegistryId(labels, proposal.registryId)
      : null;
    unique.set(key, {
      id: `proposed-differential-${index}`,
      label: proposal.label,
      lifecycle: proposal.registryId
        ? 'RESOLVED_IDENTITY'
        : 'PROPOSED_DIFFERENTIAL',
      lifecycleLabel: proposal.registryId
        ? 'Identity resolved'
        : 'Identity unresolved',
      detail: proposal.detail ?? 'AI/steward suggestion, not governed.',
      resolvedLabel,
      registryId: proposal.registryId,
    });
  });

  return [...unique.values()];
}

function teachingPointFromRule(
  rule: DiagnosisTeachingRule,
  labels: RegistryLabelIndex,
): ClinicalTeachingPointViewModel {
  const requiredDifferentialLabels = ruleRequiredDifferentialIds(rule).map(
    (id) => labelForRegistryId(labels, id),
  );
  return {
    id: rule.id,
    title: rule.title,
    type: teachingPointType(rule),
    status: rule.status,
    tone: ['APPROVED', 'ACTIVE'].includes(rule.status) ? 'success' : 'warning',
    rationale: rule.rationale,
    requiredDifferentialLabels,
    usedFor: [
      rule.appliesToEducation ? 'Education' : null,
      rule.appliesToCaseGeneration ? 'Case generation' : null,
      rule.appliesToGraph ? 'Differential graph' : null,
    ].filter((item): item is string => Boolean(item)),
    governanceDetails: [
      detail('Backend artifact', 'DiagnosisTeachingRule'),
      detail('Rule ID', rule.id),
      detail('Revision ID', rule.currentRevisionId ?? 'None'),
      detail('Material hash', rule.materialHash ?? 'None'),
      detail('Version', `v${rule.version}`),
    ],
  };
}

function curriculumRealization(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState,
  distinctions: RequiredDistinctionViewModel[],
): ClinicianTeachingPlanViewModel['curriculumRealization'] {
  const representedLearningGoals = workspace.learningGoalCoverage?.filter(
    (goal) => goal.coveragePct > 0,
  ).length;
  const totalLearningGoals =
    workspace.learningGoalCoverage?.length ??
    currentBriefList(workspace.editorialBrief.learningGoals).length;
  const exercisedRequiredDistinctions = distinctions.filter(
    (item) =>
      item.caseCoverage !== 'Missing' && item.caseCoverage !== 'Not realized',
  ).length;

  return {
    state: curriculumLabel(semanticState.curriculum.state),
    education:
      workspace.education.id === null
        ? 'Not authored'
        : semanticState.curriculum.educationState === 'NOT_ASSESSED'
          ? 'Not assessed'
          : semanticState.curriculum.educationGaps
          ? 'Gaps present'
          : 'Represented',
    cases:
      workspace.cases.summary.total === 0
        ? 'Not authored'
        : semanticState.curriculum.caseState === 'NOT_ASSESSED'
          ? 'Not assessed'
          : semanticState.curriculum.caseGaps
          ? 'Gaps present'
          : 'Represented',
    learningGoals: `${representedLearningGoals ?? 0}/${totalLearningGoals} represented`,
    requiredDistinctions: `${exercisedRequiredDistinctions}/${distinctions.length} exercised`,
    detail: curriculumRealizationDetail(semanticState),
    tone:
      semanticState.curriculum.state === 'ADEQUATE'
        ? 'success'
        : semanticState.curriculum.state === 'NOT_AUTHORED' ||
            semanticState.curriculum.state === 'NOT_ASSESSED'
          ? 'neutral'
          : 'warning',
  };
}

function curriculumRealizationDetail(
  semanticState: WorkspaceSemanticState,
): string {
  if (semanticState.curriculum.state === 'NOT_AUTHORED') {
    return 'Curriculum has not been realized yet.';
  }
  if (semanticState.curriculum.state === 'NOT_ASSESSED') {
    return 'Curriculum exists but coverage has not been assessed yet.';
  }

  return [
    semanticState.curriculum.educationState === 'NOT_AUTHORED'
      ? 'Education not authored'
      : `${semanticState.curriculum.educationGaps} recorded education gap${semanticState.curriculum.educationGaps === 1 ? '' : 's'}`,
    semanticState.curriculum.caseState === 'NOT_AUTHORED'
      ? 'Cases not authored'
      : `${semanticState.curriculum.caseGaps} recorded case gap${semanticState.curriculum.caseGaps === 1 ? '' : 's'}`,
  ].join('; ');
}

function buildRegistryLabelIndex(workspace: DiagnosisEditorialWorkspace) {
  const labels: RegistryLabelIndex = new Map();
  labels.set(workspace.diagnosis.id, workspace.diagnosis.displayLabel);

  briefRequiredMimics(workspace).forEach((mimic) => {
    if (mimic.label) labels.set(mimic.registryId, mimic.label);
  });

  (workspace.linkedDifferentials ?? []).forEach((link) => {
    labels.set(link.diagnosisRegistryId, link.displayLabel);
  });

  workspace.graph.teachingRelationships.forEach((relationship) => {
    labels.set(
      relationship.sourceDiagnosisRegistryId,
      relationship.sourceDiagnosisRegistry.displayLabel,
    );
    labels.set(
      relationship.targetDiagnosisRegistryId,
      relationship.targetDiagnosisRegistry.displayLabel,
    );
  });

  workspace.teachingRules.items.forEach((rule) => {
    ruleRequiredDifferentialRecords(rule).forEach((record) => {
      const id = registryIdFromRecord(record);
      const label = labelFromRecord(record);
      if (id && label) labels.set(id, label);
    });
  });

  (workspace.editorialBriefCandidates?.items ?? []).forEach((candidate) => {
    (candidate.mimicResolutionDecisions ?? []).forEach((decision) => {
      const label =
        decision.selectedDiagnosisRegistry?.displayLabel ??
        decision.selectedDiagnosisRegistry?.canonicalName ??
        null;
      if (label) labels.set(decision.selectedDiagnosisRegistryId, label);
    });
    candidateMimicProposals(candidate).forEach((proposal) => {
      if (proposal.registryId && proposal.resolvedLabel) {
        labels.set(proposal.registryId, proposal.resolvedLabel);
      }
    });
  });

  return labels;
}

function briefRequiredMimics(workspace: DiagnosisEditorialWorkspace) {
  const value = workspace.editorialBrief.requiredMimicIds;
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index) => {
      if (typeof item === 'string') {
        return { registryId: item, label: null, index };
      }
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const record = item as Record<string, JsonValue>;
        const registryId = registryIdFromRecord(record);
        if (!registryId) return null;
        return {
          registryId,
          label: labelFromRecord(record),
          index,
        };
      }
      return null;
    })
    .filter(
      (
        item,
      ): item is { registryId: string; label: string | null; index: number } =>
        Boolean(item),
    );
}

function candidateMimicProposals(candidate: DiagnosisEditorialBriefCandidate) {
  const proposed = recordValue(candidate.proposedBrief);
  const generatedDraft = recordValue(proposed.generatedDraft);
  const provenance = recordValue(proposed.provenance);
  const rows = [
    ...recordArray(proposed.proposedMimicResolutions),
    ...recordArray(provenance.proposedMimicResolutions),
  ];
  const fallback = recordArray(generatedDraft.importantMimics);
  const sourceRows = rows.length ? rows : fallback;

  return sourceRows.map((row, index) => {
    const resolution = recordValue(row.resolution);
    const reviewerResolution = (candidate.mimicResolutionDecisions ?? []).find(
      (decision) => decision.proposedMimicIndex === index,
    );
    const registryId =
      reviewerResolution?.selectedDiagnosisRegistryId ??
      stringValue(resolution.diagnosisRegistryId);
    const resolvedLabel = reviewerResolution
      ? (reviewerResolution.selectedDiagnosisRegistry?.displayLabel ??
        reviewerResolution.selectedDiagnosisRegistry?.canonicalName ??
        reviewerResolution.selectedDiagnosisRegistryId)
      : (stringValue(resolution.displayLabel) ??
        stringValue(resolution.canonicalName));

    return {
      label:
        stringValue(row.proposedName) ??
        stringValue(row.name) ??
        stringValue(row.diagnosis) ??
        `Differential proposal ${index + 1}`,
      registryId,
      resolvedLabel,
      detail: stringValue(row.whyConfused) ?? stringValue(row.keyDiscriminator),
    };
  });
}

function ruleReferencesRegistryId(
  rule: DiagnosisTeachingRule,
  registryId: string,
) {
  return ruleRequiredDifferentialIds(rule).includes(registryId);
}

function ruleRequiredDifferentialIds(rule: DiagnosisTeachingRule) {
  return ruleRequiredDifferentialRecords(rule)
    .map(registryIdFromRecord)
    .filter((item): item is string => Boolean(item));
}

function ruleRequiredDifferentialRecords(rule: DiagnosisTeachingRule) {
  const value = rule.requiredDifferentials;
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') {
        return { diagnosisRegistryId: item };
      }
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        return item as Record<string, JsonValue>;
      }
      return null;
    })
    .filter((item): item is Record<string, JsonValue> => Boolean(item));
}

function coverageForRules(
  workspace: DiagnosisEditorialWorkspace,
  ruleIds: string[],
) {
  const rows = ruleIds
    .map((ruleId) =>
      workspace.coverageMatrix.find((row) => row.teachingRuleId === ruleId),
    )
    .filter((row): row is WorkspaceCoverageMatrixRow => Boolean(row));
  const gaps = workspace.coverageGaps.filter(
    (gap) => gap.teachingRuleId && ruleIds.includes(gap.teachingRuleId),
  );
  const first = rows[0];
  return {
    education: gaps.some((gap) => gap.missingEducation)
      ? 'Missing'
      : coverageLabel(first?.educationCoverage),
    cases: gaps.some((gap) => gap.missingCases)
      ? 'Missing'
      : coverageLabel(first?.caseCoverage),
    note: gaps.length
      ? 'Downstream curriculum work remains.'
      : first
        ? 'No downstream gap reported for this distinction.'
        : 'No downstream realization has been projected yet.',
  };
}

function coverageLabel(
  value: WorkspaceCoverageMatrixRow['educationCoverage'] | undefined,
) {
  if (!value) return 'Not realized';
  if (value === 'covered') return 'Covered';
  if (value === 'partial') return 'Partial';
  if (value === 'missing') return 'Missing';
  return value;
}

function latestEditorialBriefCandidate(workspace: DiagnosisEditorialWorkspace) {
  return [...(workspace.editorialBriefCandidates?.items ?? [])].sort(
    (left, right) =>
      (right.generatedAt ?? '').localeCompare(left.generatedAt ?? ''),
  )[0];
}

function currentBriefString(
  workspace: DiagnosisEditorialWorkspace,
  key: string,
): string | null {
  const source = recordArray(workspace.editorialBrief.learningGoals)[0];
  return stringValue(source?.[key]);
}

function currentBriefList(value: JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const record = item as Record<string, JsonValue>;
        return (
          stringValue(record.content) ??
          stringValue(record.goal) ??
          stringValue(record.title) ??
          stringValue(record.label) ??
          stringValue(record.name) ??
          stringValue(record.investigation) ??
          stringValue(record.principle) ??
          stringValue(record.mistakenReasoning)
        );
      }
      return null;
    })
    .filter((item): item is string => Boolean(item));
}

function registryIdFromRecord(record: Record<string, JsonValue>) {
  return (
    stringValue(record.diagnosisRegistryId) ??
    stringValue(record.registryId) ??
    stringValue(record.requiredMimicRegistryId) ??
    stringValue(record.artifactId) ??
    stringValue(record.id)
  );
}

function labelFromRecord(record: Record<string, JsonValue>) {
  return (
    stringValue(record.displayLabel) ??
    stringValue(record.canonicalName) ??
    stringValue(record.label) ??
    stringValue(record.name) ??
    stringValue(record.diagnosis) ??
    stringValue(record.mimicName) ??
    stringValue(record.title)
  );
}

function labelForRegistryId(labels: RegistryLabelIndex, registryId: string) {
  return (
    labels.get(registryId) ?? `Registry diagnosis ${registryId.slice(0, 8)}`
  );
}

function teachingPointType(rule: DiagnosisTeachingRule) {
  if (rule.category === 'differential_concept')
    return 'Differential distinction';
  if (rule.category === 'investigation_concept')
    return 'Investigation principle';
  if (rule.category === 'management_concept') return 'Management principle';
  if (rule.category === 'pitfall_concept') return 'Pitfall prevention';
  return rule.category.replace(/_/g, ' ');
}

function learningPriorityStatus(semanticState: WorkspaceSemanticState) {
  if (semanticState.learningPriorities.state === 'READY') return 'Approved';
  if (semanticState.learningPriorities.state === 'BLOCKED') return 'Blocked';
  if (semanticState.learningPriorities.state === 'NOT_STARTED') {
    return 'Not started';
  }
  return 'Needs clinical review';
}

function authoringLabel(
  state: WorkspaceSemanticState['authoring']['education']['state'],
) {
  if (state === 'READY') return 'Ready';
  if (state === 'BLOCKED') return 'Blocked';
  return 'Unavailable';
}

function authoringTone(
  state: WorkspaceSemanticState['authoring']['education']['state'],
): ClinicianTone {
  if (state === 'READY') return 'success';
  if (state === 'BLOCKED') return 'danger';
  return 'warning';
}

function curriculumLabel(state: WorkspaceSemanticState['curriculum']['state']) {
  if (state === 'ADEQUATE') return 'Adequate';
  if (state === 'GAPS_PRESENT') return 'Gaps present';
  if (state === 'PARTIALLY_COVERED') return 'Partially covered';
  if (state === 'NOT_ASSESSED') return 'Not assessed';
  return 'Not yet realized';
}

function recordValue(value: unknown): Record<string, JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, JsonValue>)
    : {};
}

function recordArray(value: unknown): Array<Record<string, JsonValue>> {
  return Array.isArray(value)
    ? value
        .filter(
          (item) => item && typeof item === 'object' && !Array.isArray(item),
        )
        .map((item) => item as Record<string, JsonValue>)
    : [];
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function detail(label: string, value: string) {
  return { label, value };
}
