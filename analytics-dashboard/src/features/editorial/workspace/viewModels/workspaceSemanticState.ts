import type {
  DiagnosisEditorialWorkspace,
  DiagnosisScaffoldReadinessEvaluation,
  DiagnosisTeachingRule,
  WorkspaceCoverageGap,
} from '../../../../api/admin.types.ts';

export type SemanticLayerState =
  | 'READY'
  | 'NEEDS_REVIEW'
  | 'BLOCKED'
  | 'NOT_STARTED';

export type CurriculumSemanticState =
  | 'NOT_AUTHORED'
  | 'NOT_ASSESSED'
  | 'GAPS_PRESENT'
  | 'PARTIALLY_COVERED'
  | 'ADEQUATE';

export type AuthoringSemanticState = 'READY' | 'UNAVAILABLE' | 'BLOCKED';

export type WorkspaceSemanticFinding = {
  id: string;
  layer:
    | 'teachingPlan'
    | 'learningPriorities'
    | 'clinicalTeachingPoints'
    | 'curriculum'
    | 'authoring';
  message: string;
  source: string;
};

export type WorkspaceWorkItemLayer =
  | 'TEACHING_PLAN'
  | 'CURRICULUM'
  | 'EDUCATION_AUTHORING'
  | 'CASE_AUTHORING'
  | 'REVIEW'
  | 'PUBLICATION'
  | 'GOVERNANCE';

export type WorkspaceDisplayWorkItem = {
  key: string;
  kind: 'BLOCKER' | 'WARNING' | 'WORK_ITEM';
  layer: WorkspaceWorkItemLayer;
  title: string;
  description?: string;
  sourceType: string;
  sourceId?: string | null;
  action?: {
    kind: string;
    label: string;
    target?: string;
  };
  consequences: string[];
};

export type WorkspaceSemanticState = {
  teachingPlan: {
    state: SemanticLayerState;
    label: string;
    blockers: WorkspaceSemanticFinding[];
    warnings: WorkspaceSemanticFinding[];
  };
  learningPriorities: {
    state: SemanticLayerState;
    authoritative: boolean;
    needsReview: boolean;
  };
  clinicalTeachingPoints: {
    authoritativeCount: number;
    needsReviewCount: number;
    candidateCount: number;
    state: SemanticLayerState;
    authoritativeRuleIds: string[];
  };
  curriculum: {
    state: CurriculumSemanticState;
    educationState: CurriculumSemanticState;
    caseState: CurriculumSemanticState;
    caseGaps: number;
    educationGaps: number;
    workItems: WorkspaceSemanticFinding[];
  };
  authoring: {
    education: {
      state: AuthoringSemanticState;
      reason: string | null;
    };
    cases: {
      state: AuthoringSemanticState;
      reason: string | null;
    };
  };
  nextAction: {
    kind: string;
    label: string;
    reason: string;
    ownerHint?: string;
  };
  findings: {
    blockers: WorkspaceSemanticFinding[];
    warnings: WorkspaceSemanticFinding[];
    workItems: WorkspaceSemanticFinding[];
  };
  displayWorkItems: WorkspaceDisplayWorkItem[];
  scopedCounts: {
    teachingPlanBlockers: number;
    teachingPlanWarnings: number;
    curriculumWorkItems: number;
    authoringBlockers: number;
    reviewItems: number;
    publicationBlockers: number;
  };
};

export function buildWorkspaceSemanticState(
  workspace: DiagnosisEditorialWorkspace,
): WorkspaceSemanticState {
  const scaffold = workspace.scaffoldReadiness;
  const scaffoldBlockers = [
    ...(scaffold?.metadata.blockers ?? []),
    ...(scaffold?.scaffold.blockers ?? []),
  ].map((message, index) =>
    finding({
      id: `teaching-plan-blocker-${index}`,
      layer: 'teachingPlan',
      source: 'scaffoldReadiness',
      message,
    }),
  );
  const scaffoldWarnings = unique([
    ...(scaffold?.scaffold.warnings ?? []),
    ...(scaffold?.authority.warnings ?? []),
    ...(scaffold?.authority.teachingRules.advisoryWarnings ?? []),
  ]).map((message, index) =>
    finding({
      id: `teaching-plan-warning-${index}`,
      layer: 'teachingPlan',
      source: 'scaffoldReadiness',
      message,
    }),
  );

  const authoritativeRuleIds =
    scaffold?.authority.teachingRules.authoritativeRuleIds ??
    fallbackAuthoritativeRuleIds(workspace.teachingRules.items);
  const needsReviewCount = workspace.teachingRules.items.filter((rule) =>
    ['NEEDS_REVIEW', 'DEPRECATED'].includes(rule.status),
  ).length;
  const candidateCount = workspace.teachingRules.items.filter(
    (rule) => rule.status === 'CANDIDATE',
  ).length;
  const learningPrioritiesAuthoritative =
    scaffold?.authority.brief.authoritative ??
    workspace.editorialBrief.activeForGeneration;

  const clinicalTeachingState = clinicalTeachingPointState({
    authoritativeCount: authoritativeRuleIds.length,
    needsReviewCount,
    candidateCount,
    scaffoldReady: scaffold?.scaffold.ready,
  });
  const teachingPlanState = teachingPlanStateFromAuthority({
    scaffoldReady: scaffold?.scaffold.ready,
    blockerCount: scaffoldBlockers.length,
    hasBrief: Boolean(workspace.editorialBrief.status),
    learningPrioritiesAuthoritative,
    clinicalTeachingState,
  });
  const curriculum = curriculumState(workspace.coverageGaps, workspace);
  const authoring = {
    education: authoringState(scaffold?.educationGeneration),
    cases: authoringState(scaffold?.caseGeneration),
  };
  const blockers = [
    ...scaffoldBlockers,
    ...(authoring.education.state === 'BLOCKED'
      ? [
          finding({
            id: 'education-authoring-blocked',
            layer: 'authoring',
            source: 'scaffoldReadiness.educationGeneration',
            message:
              authoring.education.reason ?? 'Education authoring is blocked.',
          }),
        ]
      : []),
    ...(authoring.cases.state === 'BLOCKED'
      ? [
          finding({
            id: 'case-authoring-blocked',
            layer: 'authoring',
            source: 'scaffoldReadiness.caseGeneration',
            message: authoring.cases.reason ?? 'Case authoring is blocked.',
          }),
        ]
      : []),
  ];
  const workItems = curriculum.workItems;
  const displayWorkItems = buildDisplayWorkItems({
    scaffoldBlockers,
    scaffoldWarnings,
    curriculum,
    authoring,
  });

  return {
    teachingPlan: {
      state: teachingPlanState,
      label: teachingPlanLabel(teachingPlanState),
      blockers: scaffoldBlockers,
      warnings: scaffoldWarnings,
    },
    learningPriorities: {
      state: learningPrioritiesAuthoritative
        ? 'READY'
        : workspace.editorialBrief.status
          ? 'NEEDS_REVIEW'
          : 'NOT_STARTED',
      authoritative: learningPrioritiesAuthoritative,
      needsReview: !learningPrioritiesAuthoritative,
    },
    clinicalTeachingPoints: {
      authoritativeCount: authoritativeRuleIds.length,
      needsReviewCount,
      candidateCount,
      state: clinicalTeachingState,
      authoritativeRuleIds,
    },
    curriculum,
    authoring,
    nextAction: nextAction({
      teachingPlanState,
      learningPrioritiesAuthoritative,
      clinicalTeachingState,
      scaffoldNextAction: scaffold?.scaffold.nextAction ?? null,
      authoring,
      curriculum,
      candidateCount,
      needsReviewCount,
    }),
    findings: {
      blockers,
      warnings: scaffoldWarnings,
      workItems,
    },
    displayWorkItems,
    scopedCounts: {
      teachingPlanBlockers: scaffoldBlockers.length,
      teachingPlanWarnings: scaffoldWarnings.length,
      curriculumWorkItems: curriculum.workItems.length,
      authoringBlockers: [
        authoring.education.state,
        authoring.cases.state,
      ].filter((state) => state === 'BLOCKED').length,
      reviewItems: candidateCount + needsReviewCount,
      publicationBlockers: 0,
    },
  };

  function clinicalTeachingPointState(input: {
    authoritativeCount: number;
    needsReviewCount: number;
    candidateCount: number;
    scaffoldReady?: boolean;
  }): SemanticLayerState {
    if (input.scaffoldReady) return 'READY';
    if (input.authoritativeCount > 0 && input.needsReviewCount === 0) {
      return input.candidateCount > 0 ? 'NEEDS_REVIEW' : 'READY';
    }
    if (input.needsReviewCount || input.candidateCount) return 'NEEDS_REVIEW';
    return 'NOT_STARTED';
  }

  function teachingPlanStateFromAuthority(input: {
    scaffoldReady?: boolean;
    blockerCount: number;
    hasBrief: boolean;
    learningPrioritiesAuthoritative: boolean;
    clinicalTeachingState: SemanticLayerState;
  }): SemanticLayerState {
    if (input.scaffoldReady) return 'READY';
    if (input.blockerCount) return 'BLOCKED';
    if (!input.hasBrief) return 'NOT_STARTED';
    if (!input.learningPrioritiesAuthoritative) return 'NEEDS_REVIEW';
    return input.clinicalTeachingState;
  }

  function curriculumState(
    gaps: WorkspaceCoverageGap[],
    current: DiagnosisEditorialWorkspace,
  ): WorkspaceSemanticState['curriculum'] {
    const caseGaps = gaps.filter((gap) => gap.missingCases).length;
    const educationGaps = gaps.filter((gap) => gap.missingEducation).length;
    const hasEducation = Boolean(current.education.id);
    const hasCases = current.cases.summary.total > 0;
    const hasMatrix = current.coverageMatrix.length > 0;
    const workItems = dedupeFindings(
      gaps.map((gap, index) =>
        finding({
          id: curriculumGapKey(gap, index),
          layer: 'curriculum',
          source: 'coverageGaps',
          message: `${gap.title}: ${gap.recommendedAction}`,
        }),
      ),
    );

    const educationState = curriculumAssetState({
      authored: hasEducation,
      assessed: hasMatrix || gaps.length > 0,
      gapCount: educationGaps,
    });
    const caseState = curriculumAssetState({
      authored: hasCases,
      assessed: hasMatrix || gaps.length > 0,
      gapCount: caseGaps,
    });
    const state =
      gaps.length
        ? 'GAPS_PRESENT'
        : !hasEducation && !hasCases
          ? 'NOT_AUTHORED'
          : hasMatrix && hasEducation && hasCases
            ? 'ADEQUATE'
            : hasMatrix
              ? 'PARTIALLY_COVERED'
              : 'NOT_ASSESSED';

    return { state, educationState, caseState, caseGaps, educationGaps, workItems };
  }
}

function fallbackAuthoritativeRuleIds(rules: DiagnosisTeachingRule[]) {
  return rules
    .filter((rule) => ['APPROVED', 'ACTIVE'].includes(rule.status))
    .map((rule) => rule.id);
}

function authoringState(
  readiness: DiagnosisScaffoldReadinessEvaluation | null | undefined,
): { state: AuthoringSemanticState; reason: string | null } {
  if (!readiness)
    return { state: 'UNAVAILABLE', reason: 'Readiness unavailable.' };
  if (readiness.ready) return { state: 'READY', reason: null };
  const reason =
    readiness.blockers[0] ??
    readiness.missing[0] ??
    readiness.summary ??
    'Generation readiness is unavailable.';
  return {
    state: readiness.blockers.length ? 'BLOCKED' : 'UNAVAILABLE',
    reason,
  };
}

function nextAction(input: {
  teachingPlanState: SemanticLayerState;
  learningPrioritiesAuthoritative: boolean;
  clinicalTeachingState: SemanticLayerState;
  scaffoldNextAction: string | null;
  authoring: WorkspaceSemanticState['authoring'];
  curriculum: WorkspaceSemanticState['curriculum'];
  candidateCount: number;
  needsReviewCount: number;
}): WorkspaceSemanticState['nextAction'] {
  if (input.teachingPlanState === 'BLOCKED') {
    if (!input.learningPrioritiesAuthoritative) {
      return {
        kind: 'review-learning-priorities',
        label: 'Review learning priorities',
        reason:
          'Teaching Plan readiness is blocked before downstream authoring.',
      };
    }
    return {
      kind: 'complete-clinical-teaching-point',
      label: 'Complete clinical teaching point authority',
      reason:
        input.scaffoldNextAction ??
        'A required governed teaching obligation is not yet authoritative.',
    };
  }
  if (input.teachingPlanState === 'NEEDS_REVIEW') {
    if (input.candidateCount || input.needsReviewCount) {
      return {
        kind: 'review-clinical-teaching-points',
        label: 'Review clinical teaching points',
        reason:
          'Candidate or review-needed teaching points exist without authority.',
      };
    }
    return {
      kind: 'review-learning-priorities',
      label: 'Review learning priorities',
      reason:
        'Learning-priority authority is required before scaffold readiness.',
    };
  }
  if (input.teachingPlanState === 'NOT_STARTED') {
    return {
      kind: 'start-teaching-plan',
      label: 'Start Teaching Plan',
      reason: 'No governed Teaching Plan authority has been established yet.',
    };
  }
  if (
    input.authoring.education.state === 'READY' &&
    ['NOT_AUTHORED', 'NOT_ASSESSED'].includes(input.curriculum.educationState)
  ) {
    return {
      kind: 'generate-education',
      label: 'Begin Education authoring',
      reason:
        'Teaching Plan is ready and curriculum has not been realized yet.',
    };
  }
  if (
    input.curriculum.state === 'GAPS_PRESENT' ||
    input.curriculum.state === 'PARTIALLY_COVERED'
  ) {
    return {
      kind: 'resolve-curriculum-work',
      label: 'Resolve curriculum coverage work',
      reason:
        'Downstream coverage gaps do not invalidate Teaching Plan readiness.',
    };
  }
  if (input.authoring.cases.state !== 'READY') {
    return {
      kind: 'resolve-case-authoring-readiness',
      label: 'Resolve case authoring readiness',
      reason:
        input.authoring.cases.reason ??
        'Case authoring is not currently executable.',
    };
  }
  return {
    kind: 'monitor-ready-workspace',
    label: 'Monitor governed workspace',
    reason:
      'Teaching Plan and downstream realization are not reporting blockers.',
  };
}

function teachingPlanLabel(state: SemanticLayerState) {
  if (state === 'READY') return 'Teaching Plan ready';
  if (state === 'BLOCKED') return 'Teaching Plan blocked';
  if (state === 'NEEDS_REVIEW') return 'Teaching Plan needs review';
  return 'Teaching Plan not started';
}

function finding(input: WorkspaceSemanticFinding): WorkspaceSemanticFinding {
  return input;
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function curriculumAssetState(input: {
  authored: boolean;
  assessed: boolean;
  gapCount: number;
}): CurriculumSemanticState {
  if (!input.authored) return 'NOT_AUTHORED';
  if (!input.assessed) return 'NOT_ASSESSED';
  if (input.gapCount) return 'GAPS_PRESENT';
  return 'ADEQUATE';
}

function curriculumGapKey(gap: WorkspaceCoverageGap, index: number) {
  return [
    'curriculum-gap',
    gap.teachingRuleId ?? gap.title.trim().toLowerCase(),
    gap.missingEducation ? 'education' : null,
    gap.missingCases ? 'cases' : null,
    gap.missingGraph ? 'graph' : null,
    gap.targetTab ?? null,
  ]
    .filter(Boolean)
    .join(':') || `curriculum-gap:${index}`;
}

function dedupeFindings(
  findings: WorkspaceSemanticFinding[],
): WorkspaceSemanticFinding[] {
  return [...new Map(findings.map((item) => [item.id, item])).values()];
}

function buildDisplayWorkItems(input: {
  scaffoldBlockers: WorkspaceSemanticFinding[];
  scaffoldWarnings: WorkspaceSemanticFinding[];
  curriculum: WorkspaceSemanticState['curriculum'];
  authoring: WorkspaceSemanticState['authoring'];
}): WorkspaceDisplayWorkItem[] {
  const items: WorkspaceDisplayWorkItem[] = [
    ...input.scaffoldBlockers.map((finding) => ({
      key: `teaching-plan:blocker:${finding.id}`,
      kind: 'BLOCKER' as const,
      layer: 'TEACHING_PLAN' as const,
      title: finding.message,
      sourceType: finding.source,
      sourceId: finding.id,
      action: {
        kind: 'review-teaching-plan',
        label: 'Review Teaching Plan',
        target: 'teaching',
      },
      consequences: ['Teaching Plan readiness'],
    })),
    ...input.scaffoldWarnings.map((finding) => ({
      key: `teaching-plan:warning:${finding.id}`,
      kind: 'WARNING' as const,
      layer: 'TEACHING_PLAN' as const,
      title: finding.message,
      sourceType: finding.source,
      sourceId: finding.id,
      consequences: ['Teaching Plan warning'],
    })),
    ...input.curriculum.workItems.map((finding) => ({
      key: `curriculum:${finding.id}`,
      kind: 'WORK_ITEM' as const,
      layer: 'CURRICULUM' as const,
      title: finding.message.split(':')[0] ?? finding.message,
      description: finding.message,
      sourceType: finding.source,
      sourceId: finding.id,
      action: {
        kind: 'realize-curriculum',
        label: 'Realize curriculum coverage',
        target: 'teaching',
      },
      consequences: [
        input.curriculum.educationGaps ? 'Education curriculum' : null,
        input.curriculum.caseGaps ? 'Case curriculum' : null,
        'Publication readiness',
      ].filter((item): item is string => Boolean(item)),
    })),
  ];

  if (input.authoring.education.state === 'BLOCKED') {
    items.push({
      key: 'education-authoring:blocker',
      kind: 'BLOCKER',
      layer: 'EDUCATION_AUTHORING',
      title:
        input.authoring.education.reason ?? 'Education authoring is blocked.',
      sourceType: 'scaffoldReadiness.educationGeneration',
      sourceId: 'education-authoring-blocked',
      consequences: ['Education authoring'],
    });
  }

  if (input.authoring.cases.state === 'BLOCKED') {
    items.push({
      key: 'case-authoring:blocker',
      kind: 'BLOCKER',
      layer: 'CASE_AUTHORING',
      title: input.authoring.cases.reason ?? 'Case authoring is blocked.',
      sourceType: 'scaffoldReadiness.caseGeneration',
      sourceId: 'case-authoring-blocked',
      consequences: ['Case authoring'],
    });
  }

  return [...new Map(items.map((item) => [item.key, item])).values()];
}
