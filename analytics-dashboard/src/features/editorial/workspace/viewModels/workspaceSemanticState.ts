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
  | 'NOT_STARTED'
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
    const hasRealizedContent =
      Boolean(current.education.id) || current.cases.summary.total > 0;
    const workItems = gaps.map((gap, index) =>
      finding({
        id: `curriculum-gap-${index}`,
        layer: 'curriculum',
        source: 'coverageGaps',
        message: `${gap.title}: ${gap.recommendedAction}`,
      }),
    );

    if (!current.coverageMatrix.length && !hasRealizedContent) {
      return { state: 'NOT_STARTED', caseGaps, educationGaps, workItems };
    }
    if (gaps.length) {
      return { state: 'GAPS_PRESENT', caseGaps, educationGaps, workItems };
    }
    if (current.coverageMatrix.length && hasRealizedContent) {
      return { state: 'ADEQUATE', caseGaps, educationGaps, workItems };
    }
    return { state: 'PARTIALLY_COVERED', caseGaps, educationGaps, workItems };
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
    input.curriculum.state === 'NOT_STARTED'
  ) {
    return {
      kind: 'generate-education',
      label: 'Generate education draft',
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
