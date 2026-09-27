import type { DiagnosisEditorialWorkspace } from '../../../../api/admin.types.ts';
import type { WorkspaceSemanticState } from './workspaceSemanticState.ts';
import type {
  WorkspaceWorkflowId,
  WorkspaceWorkflowNavItem,
} from './workflowNavigationViewModel.ts';

export type WorkspacePresentationMode = 'POPULATION' | 'MAINTENANCE';

export type PopulationStageId =
  | 'identity'
  | 'learningPriorities'
  | 'clinicalTeachingPoints'
  | 'clinicalReview'
  | 'authoring';

export type PopulationStageState =
  | 'ESTABLISHED'
  | 'NOT_PREPARED'
  | 'PREPARED_FOR_REVIEW'
  | 'NEEDS_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'WAITING'
  | 'BLOCKED'
  | 'READY';

export type WorkspacePopulationStage = {
  id: PopulationStageId;
  label: string;
  state: PopulationStageState;
  status: string;
  detail: string;
  ownerCue: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
};

export type TeachingPlanStageId = 'brief' | 'rules' | 'scaffold';

export type TeachingPlanStage = {
  id: TeachingPlanStageId;
  label: 'Learning Priorities' | 'Clinical Teaching Points' | 'Ready for Authoring';
  status: string;
  detail: string;
  state: 'complete' | 'current' | 'waiting' | 'blocked' | 'ready';
  tone: 'success' | 'warning' | 'danger' | 'neutral';
};

export type TeachingPlanFrameViewModel = {
  status: 'Blocked' | 'In review' | 'Ready';
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  summary: string;
  blockerCount: number;
  warningCount: number;
  nextAction: {
    kind: string;
    label: string;
    reason: string;
  };
  stages: TeachingPlanStage[];
};

export type WorkspacePresentationModeViewModel = {
  mode: WorkspacePresentationMode;
  modeLabel: string;
  modeSummary: string;
  primaryWorkflowId: WorkspaceWorkflowId;
  primaryAction: WorkspaceSemanticState['nextAction'];
  teachingPlanFrame: TeachingPlanFrameViewModel;
  population: {
    title: string;
    stages: WorkspacePopulationStage[];
    downstream: Array<{
      id: 'curriculum' | 'education' | 'cases' | 'publication';
      label: string;
      status: string;
      detail: string;
    }>;
  };
  navigation: WorkspaceWorkflowNavItem[];
};

export function buildWorkspacePresentationModeViewModel(input: {
  workspace: DiagnosisEditorialWorkspace;
  semanticState: WorkspaceSemanticState;
}): WorkspacePresentationModeViewModel {
  const { workspace, semanticState } = input;
  const mode = hasEstablishedTeachingPlan(workspace, semanticState)
    ? 'MAINTENANCE'
    : 'POPULATION';
  const stages = buildPopulationStages(workspace, semanticState);
  const primaryAction =
    mode === 'POPULATION'
      ? populationPrimaryAction(workspace, semanticState, stages)
      : semanticState.nextAction;
  const teachingPlanFrame = buildTeachingPlanFrame({
    workspace,
    semanticState,
    nextAction: primaryAction,
  });

  return {
    mode,
    modeLabel: mode === 'POPULATION' ? 'Population mode' : 'Maintenance mode',
    modeSummary:
      mode === 'POPULATION'
        ? 'Build a governed Teaching Plan before downstream authoring.'
        : 'Current governed Teaching Plan is established; maintain and extend it safely.',
    primaryWorkflowId: 'teaching',
    primaryAction,
    teachingPlanFrame,
    population: {
      title: 'Build Teaching Plan',
      stages,
      downstream: buildDownstreamPopulationStates(semanticState),
    },
    navigation:
      mode === 'POPULATION' ? populationNavigation() : maintenanceNavigation(),
  };
}

export function buildTeachingPlanFrame(input: {
  workspace: DiagnosisEditorialWorkspace;
  semanticState: WorkspaceSemanticState;
  nextAction?: WorkspaceSemanticState['nextAction'];
}): TeachingPlanFrameViewModel {
  const { workspace, semanticState } = input;
  const nextAction = input.nextAction ?? semanticState.nextAction;
  const candidate = latestBriefCandidate(workspace);
  const briefApproved =
    semanticState.learningPriorities.authoritative ||
    workspace.scaffoldReadiness?.authority.brief.authoritative === true;
  const rulesApproved =
    (workspace.scaffoldReadiness?.authority.teachingRules.authoritativeRuleIds
      .length ?? 0) > 0 &&
    (workspace.scaffoldReadiness?.authority.teachingRules.unsatisfiedObligations
      .length ?? 0) === 0;
  const scaffoldReady = Boolean(
    workspace.scaffoldReadiness?.scaffold.ready ||
      workspace.scaffoldReadiness?.authority.ready,
  );
  const scaffoldBlocked =
    (workspace.scaffoldReadiness?.metadata.blockers.length ?? 0) > 0 ||
    (workspace.scaffoldReadiness?.scaffold.blockers.length ?? 0) > 0 ||
    semanticState.findings.blockers.length > 0;
  const briefStage: TeachingPlanStage = briefApproved
    ? {
        id: 'brief',
        label: 'Learning Priorities',
        status: 'Approved',
        detail: 'Governed learning priorities are established.',
        state: 'complete',
        tone: 'success',
      }
    : candidate?.applicationStatus === 'SUCCESS'
      ? {
          id: 'brief',
          label: 'Learning Priorities',
          status: 'Awaiting approval',
          detail: 'Candidate content is applied and awaiting governance review.',
          state: 'current',
          tone: 'warning',
        }
      : candidate?.reviewStatus === 'ACCEPTED'
        ? {
            id: 'brief',
            label: 'Learning Priorities',
            status: 'Awaiting application',
            detail: 'Candidate review is complete; application remains separate.',
            state: 'current',
            tone: 'warning',
          }
        : candidate?.reviewStatus === 'PENDING_REVIEW' || candidate?.reviewStatus === 'NEEDS_CHANGES'
          ? {
              id: 'brief',
              label: 'Learning Priorities',
              status: 'In review',
              detail: 'Review the candidate and resolve diagnostic mimic identities.',
              state: 'current',
              tone: 'warning',
            }
          : {
              id: 'brief',
              label: 'Learning Priorities',
              status: 'Waiting',
              detail: 'Define the learning priorities required for review.',
              state: 'current',
              tone: 'neutral',
            };
  const rulesStage: TeachingPlanStage = !briefApproved
    ? {
        id: 'rules',
        label: 'Clinical Teaching Points',
        status: 'Waiting',
        detail: 'Requires governed Learning Priorities.',
        state: 'waiting',
        tone: 'neutral',
      }
    : semanticState.clinicalTeachingPoints.needsReviewCount > 0 ||
        semanticState.clinicalTeachingPoints.candidateCount > 0
      ? {
          id: 'rules',
          label: 'Clinical Teaching Points',
          status: 'In review',
          detail: 'Review the clinical teaching points required for authoring.',
          state: 'current',
          tone: 'warning',
        }
      : rulesApproved
        ? {
            id: 'rules',
            label: 'Clinical Teaching Points',
            status: 'Approved',
            detail: 'Required clinical teaching points are governed.',
            state: 'complete',
            tone: 'success',
          }
        : {
            id: 'rules',
            label: 'Clinical Teaching Points',
            status: 'Waiting',
            detail: 'Clinical teaching points have not been prepared yet.',
            state: 'waiting',
            tone: 'neutral',
          };
  const scaffoldStage: TeachingPlanStage = scaffoldReady
    ? {
        id: 'scaffold',
        label: 'Ready for Authoring',
        status: 'Ready',
        detail: 'Education and Clinical Case authoring can proceed.',
        state: 'ready',
        tone: 'success',
      }
    : scaffoldBlocked
      ? {
          id: 'scaffold',
          label: 'Ready for Authoring',
          status: 'Blocked',
          detail: 'Teaching Plan is not yet ready.',
          state: 'blocked',
          tone: 'danger',
        }
      : {
          id: 'scaffold',
          label: 'Ready for Authoring',
          status: 'Waiting',
          detail: 'Teaching Plan readiness is still being established.',
          state: 'waiting',
          tone: 'neutral',
        };
  const status = semanticState.teachingPlan.state === 'READY'
    ? 'Ready'
    : semanticState.teachingPlan.state === 'BLOCKED'
      ? 'Blocked'
      : 'In review';

  return {
    status,
    tone: status === 'Ready' ? 'success' : status === 'Blocked' ? 'danger' : 'warning',
    summary:
      'Define the learning priorities and clinical teaching points required before Education and Clinical Case authoring.',
    blockerCount: semanticState.scopedCounts.teachingPlanBlockers,
    warningCount: semanticState.scopedCounts.teachingPlanWarnings,
    nextAction: {
      kind: nextAction.kind,
      label: visibleTeachingPlanActionLabel(nextAction),
      reason: nextAction.reason,
    },
    stages: [briefStage, rulesStage, scaffoldStage],
  };
}

function visibleTeachingPlanActionLabel(action: WorkspaceSemanticState['nextAction']) {
  if (action.kind.includes('review-learning-priorities')) return 'Review Learning Priorities';
  if (action.kind.includes('apply-learning-priorities')) return 'Apply Learning Priorities';
  if (action.kind.includes('approve-learning-priorities')) return 'Approve Learning Priorities';
  if (
    action.kind.includes('review-clinical-teaching-points') ||
    action.kind.includes('complete-clinical-teaching-point')
  ) {
    return 'Review Clinical Teaching Points';
  }
  if (action.kind.includes('resolve') && action.kind.includes('authoring')) {
    return 'Resolve authoring readiness blockers';
  }
  if (action.kind === 'start-teaching-plan') return 'Build the clinical teaching plan';
  return action.label;
}

function hasEstablishedTeachingPlan(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState,
): boolean {
  const scaffold = workspace.scaffoldReadiness;
  if (scaffold?.scaffold.ready || scaffold?.authority.ready) return true;
  const briefAuthoritative = scaffold?.authority.brief.authoritative === true;
  const hasAuthoritativeRules =
    (scaffold?.authority.teachingRules.authoritativeRuleIds.length ?? 0) > 0;
  const noUnsatisfiedObligations =
    (scaffold?.authority.teachingRules.unsatisfiedObligations.length ?? 0) ===
    0;

  return (
    semanticState.teachingPlan.state === 'READY' &&
    briefAuthoritative &&
    hasAuthoritativeRules &&
    noUnsatisfiedObligations
  );
}

function buildPopulationStages(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState,
): WorkspacePopulationStage[] {
  const briefCandidate = latestBriefCandidate(workspace);
  const hasBrief = Boolean(workspace.editorialBrief.version);
  const briefStatus = workspace.editorialBrief.status ?? null;
  const learningState = learningPriorityStageState({
    semanticState,
    briefCandidateReview: briefCandidate?.reviewStatus ?? null,
    briefCandidateApplication: briefCandidate?.applicationStatus ?? null,
    hasBrief,
    briefStatus,
  });
  const teachingState = teachingPointStageState(semanticState);
  const reviewState = reviewStageState(workspace, semanticState);

  return [
    {
      id: 'identity',
      label: 'Diagnosis identity',
      state: 'ESTABLISHED',
      status: 'Established',
      detail: identityDetail(workspace),
      ownerCue: 'Prepared by editorial steward',
      tone: 'success',
    },
    {
      id: 'learningPriorities',
      label: 'Learning priorities',
      state: learningState.state,
      status: learningState.status,
      detail: learningState.detail,
      ownerCue: learningState.ownerCue,
      tone: learningState.tone,
    },
    {
      id: 'clinicalTeachingPoints',
      label: 'Clinical teaching points',
      state: teachingState.state,
      status: teachingState.status,
      detail: teachingState.detail,
      ownerCue: teachingState.ownerCue,
      tone: teachingState.tone,
    },
    {
      id: 'clinicalReview',
      label: 'Clinical review',
      state: reviewState.state,
      status: reviewState.status,
      detail: reviewState.detail,
      ownerCue: reviewState.ownerCue,
      tone: reviewState.tone,
    },
    {
      id: 'authoring',
      label: 'Ready for authoring',
      state: semanticState.teachingPlan.state === 'READY' ? 'READY' : 'WAITING',
      status:
        semanticState.teachingPlan.state === 'READY'
          ? 'Authoring available'
          : 'Locked until Teaching Plan is ready',
      detail:
        semanticState.teachingPlan.state === 'READY'
          ? 'Downstream Education and Clinical Case authoring can follow the governed gates.'
          : 'Education, Cases, and publication remain staged until Teaching Plan readiness.',
      ownerCue: 'Governance / senior review',
      tone: semanticState.teachingPlan.state === 'READY' ? 'success' : 'neutral',
    },
  ];
}

function learningPriorityStageState(input: {
  semanticState: WorkspaceSemanticState;
  briefCandidateReview: string | null;
  briefCandidateApplication: string | null;
  hasBrief: boolean;
  briefStatus: string | null;
}): Omit<WorkspacePopulationStage, 'id' | 'label'> {
  if (input.semanticState.learningPriorities.authoritative) {
    return {
      state: 'APPROVED',
      status: 'Approved',
      detail: 'Current learning priorities are exact-approved for scaffold use.',
      ownerCue: 'Clinical editor',
      tone: 'success',
    };
  }
  if (input.briefCandidateApplication === 'SUCCESS' && input.hasBrief) {
    return {
      state: 'NEEDS_REVIEW',
      status: 'Awaiting approval',
      detail: 'Applied learning-priority material awaits exact-current approval.',
      ownerCue: 'Clinical editor',
      tone: 'warning',
    };
  }
  if (
    input.briefCandidateReview === 'PENDING_REVIEW' ||
    input.briefCandidateReview === 'NEEDS_CHANGES'
  ) {
    return {
      state: 'PREPARED_FOR_REVIEW',
      status: 'Prepared for review',
      detail:
        'Candidate learning priorities are prepared but do not establish authority.',
      ownerCue: 'Ready for clinical review',
      tone: 'warning',
    };
  }
  if (input.briefCandidateReview === 'ACCEPTED') {
    return {
      state: 'PREPARED_FOR_REVIEW',
      status: 'Reviewed for application',
      detail:
        'Candidate learning priorities were reviewed and await separate controlled application.',
      ownerCue: 'Ready for controlled application',
      tone: 'warning',
    };
  }
  if (input.briefStatus === 'NEEDS_CHANGES') {
    return {
      state: 'CHANGES_REQUESTED',
      status: 'Changes requested',
      detail: 'Current learning-priority material needs revision before approval.',
      ownerCue: 'Editorial / knowledge steward',
      tone: 'warning',
    };
  }
  if (input.hasBrief) {
    return {
      state: 'NEEDS_REVIEW',
      status: 'Needs clinical review',
      detail: 'Applied learning-priority material is not exact-approved.',
      ownerCue: 'Clinical editor',
      tone: 'warning',
    };
  }
  return {
    state: 'NOT_PREPARED',
    status: 'Not prepared',
    detail: 'Prepare learning priorities from registry identity and source context.',
    ownerCue: 'Editorial / knowledge steward',
    tone: 'neutral',
  };
}

function teachingPointStageState(
  semanticState: WorkspaceSemanticState,
): Omit<WorkspacePopulationStage, 'id' | 'label'> {
  if (!semanticState.learningPriorities.authoritative) {
    return {
      state: 'WAITING',
      status: 'Waiting for approved learning priorities',
      detail: 'Clinical teaching points depend on governed learning priorities.',
      ownerCue: 'Editorial / knowledge steward',
      tone: 'neutral',
    };
  }
  if (semanticState.clinicalTeachingPoints.authoritativeCount > 0) {
    return {
      state:
        semanticState.clinicalTeachingPoints.needsReviewCount > 0
          ? 'NEEDS_REVIEW'
          : 'APPROVED',
      status:
        semanticState.clinicalTeachingPoints.needsReviewCount > 0
          ? `${semanticState.clinicalTeachingPoints.needsReviewCount} need clinical review`
          : `${semanticState.clinicalTeachingPoints.authoritativeCount} approved`,
      detail: `${semanticState.clinicalTeachingPoints.authoritativeCount} authoritative teaching point(s), ${semanticState.clinicalTeachingPoints.candidateCount} candidate(s).`,
      ownerCue: 'Clinical editor',
      tone:
        semanticState.clinicalTeachingPoints.needsReviewCount > 0
          ? 'warning'
          : 'success',
    };
  }
  if (semanticState.clinicalTeachingPoints.candidateCount > 0) {
    return {
      state: 'PREPARED_FOR_REVIEW',
      status: 'Candidate teaching points prepared',
      detail: `${semanticState.clinicalTeachingPoints.candidateCount} candidate teaching point(s) need review.`,
      ownerCue: 'Ready for clinical review',
      tone: 'warning',
    };
  }
  return {
    state: 'NOT_PREPARED',
    status: 'Not prepared',
    detail: 'Prepare clinical teaching points after learning priorities are approved.',
    ownerCue: 'Editorial / knowledge steward',
    tone: 'neutral',
  };
}

function reviewStageState(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState,
): Omit<WorkspacePopulationStage, 'id' | 'label'> {
  const candidate = latestBriefCandidate(workspace);
  const unsatisfiedObligation =
    workspace.scaffoldReadiness?.authority.teachingRules
      .unsatisfiedObligations[0];
  if (unsatisfiedObligation) {
    return {
      state: 'BLOCKED',
      status: 'Blocking issue',
      detail: unsatisfiedObligation.reason,
      ownerCue: 'Clinical editor',
      tone: 'danger',
    };
  }
  if (semanticState.teachingPlan.state === 'READY') {
    return {
      state: 'READY',
      status: 'Teaching Plan ready',
      detail: 'Canonical readiness says the Teaching Plan is ready.',
      ownerCue: 'Governance / senior review',
      tone: 'success',
    };
  }
  if (
    candidate?.reviewStatus === 'PENDING_REVIEW' ||
    candidate?.reviewStatus === 'NEEDS_CHANGES'
  ) {
    return {
      state: 'NEEDS_REVIEW',
      status: 'Candidate review',
      detail: 'Candidate learning priorities require clinical review.',
      ownerCue: 'Clinical editor',
      tone: 'warning',
    };
  }
  if (
    candidate?.reviewStatus === 'ACCEPTED' &&
    candidate.applicationStatus !== 'SUCCESS'
  ) {
    return {
      state: 'NEEDS_REVIEW',
      status: 'Awaiting application',
      detail:
        'Accepted learning priorities await separate controlled application.',
      ownerCue: 'Editorial / knowledge steward',
      tone: 'warning',
    };
  }
  if (candidate?.applicationStatus === 'SUCCESS' && workspace.editorialBrief.version) {
    return {
      state: 'NEEDS_REVIEW',
      status: 'Awaiting approval',
      detail: 'Learning priorities await governed approval.',
      ownerCue: 'Clinical editor',
      tone: 'warning',
    };
  }
  if (semanticState.teachingPlan.blockers.length) {
    return {
      state: 'BLOCKED',
      status: 'Blocking issue',
      detail: semanticState.teachingPlan.blockers[0].message,
      ownerCue: 'Clinical editor',
      tone: 'danger',
    };
  }
  return {
    state: 'WAITING',
    status: 'Not ready',
    detail: 'Clinical review becomes decisive once required material is prepared.',
    ownerCue: 'Clinical editor',
    tone: 'neutral',
  };
}

function populationPrimaryAction(
  workspace: DiagnosisEditorialWorkspace,
  semanticState: WorkspaceSemanticState,
  stages: WorkspacePopulationStage[],
): WorkspaceSemanticState['nextAction'] {
  const learning = stages.find((stage) => stage.id === 'learningPriorities');
  const teaching = stages.find((stage) => stage.id === 'clinicalTeachingPoints');
  const review = stages.find((stage) => stage.id === 'clinicalReview');

  if (learning?.state === 'NOT_PREPARED') {
    return {
      kind: 'prepare-learning-priorities',
      label: 'Prepare learning priorities',
      reason: 'Registry identity is established; learning priorities are the first scaffold step.',
    };
  }
  if (learning?.state === 'PREPARED_FOR_REVIEW') {
    const candidate = latestBriefCandidate(workspace);
    if (
      candidate?.reviewStatus === 'ACCEPTED' &&
      candidate.applicationStatus !== 'SUCCESS'
    ) {
      return {
        kind: 'apply-learning-priorities',
        label: 'Apply learning priorities',
        reason:
          'Candidate review is complete; applying remains separate from approval.',
      };
    }
    return {
      kind: 'review-learning-priorities',
      label: 'Review learning priorities',
      reason: 'Candidate learning priorities require clinical review before authority.',
    };
  }
  if (learning?.state === 'NEEDS_REVIEW') {
    return {
      kind: 'approve-learning-priorities',
      label: 'Approve current learning priorities',
      reason: 'Applied learning priorities are not exact-approved.',
    };
  }
  if (teaching?.state === 'NOT_PREPARED') {
    return {
      kind: 'prepare-clinical-teaching-points',
      label: 'Prepare clinical teaching points',
      reason: 'Learning priorities are approved; clinical teaching points are incomplete.',
    };
  }
  if (teaching?.state === 'PREPARED_FOR_REVIEW') {
    return {
      kind: 'review-clinical-teaching-points',
      label: 'Review clinical teaching points',
      reason: 'Candidate teaching points do not establish authority.',
    };
  }
  if (
    workspace.scaffoldReadiness?.authority.teachingRules.unsatisfiedObligations
      .length
  ) {
    return {
      kind: 'add-required-clinical-distinction',
      label: 'Add required clinical distinction',
      reason:
        review?.detail ??
        'A required clinical distinction is not yet covered by governed teaching authority.',
    };
  }
  return semanticState.nextAction;
}

function buildDownstreamPopulationStates(
  semanticState: WorkspaceSemanticState,
): WorkspacePresentationModeViewModel['population']['downstream'] {
  const waiting =
    semanticState.teachingPlan.state === 'READY'
      ? 'Available through governed authoring gates'
      : 'Available after Teaching Plan approval';
  return [
    {
      id: 'curriculum',
      label: 'Curriculum realization',
      status:
        semanticState.teachingPlan.state === 'READY'
          ? 'Not started'
          : 'Not applicable yet',
      detail:
        semanticState.teachingPlan.state === 'READY'
          ? 'Curriculum follows Education and Clinical Case realization.'
          : 'Coverage is not a mature-state failure before Teaching Plan readiness.',
    },
    {
      id: 'education',
      label: 'Education',
      status:
        semanticState.teachingPlan.state === 'READY'
          ? formatAuthoring(semanticState.authoring.education.state)
          : 'Not started',
      detail: waiting,
    },
    {
      id: 'cases',
      label: 'Cases',
      status:
        semanticState.teachingPlan.state === 'READY'
          ? formatAuthoring(semanticState.authoring.cases.state)
          : 'Waiting for Teaching Plan',
      detail:
        semanticState.teachingPlan.state === 'READY'
          ? (semanticState.authoring.cases.reason ?? waiting)
          : waiting,
    },
    {
      id: 'publication',
      label: 'Publication',
      status: 'Not yet applicable',
      detail: 'Publication readiness follows governed content and case realization.',
    },
  ];
}

function populationNavigation(): WorkspaceWorkflowNavItem[] {
  return [
    {
      id: 'teaching',
      label: 'Build Teaching Plan',
      question: 'Identity, learning priorities, teaching points, and review',
      boardIds: ['editorialBrief', 'teachingRules', 'curriculumCoverage'],
    },
    {
      id: 'reviewQueue',
      label: 'Review',
      question: 'Prepared material awaiting decision',
      boardIds: [],
    },
    {
      id: 'overview',
      label: 'Identity',
      question: 'Registry identity and governance context',
      boardIds: ['diagnosisHealth'],
    },
    {
      id: 'reasoning',
      label: 'Differentials',
      question: 'Required distinctions and proposed differentials',
      boardIds: ['differentials', 'diagnosticReasoning', 'evidence', 'reasoningPaths'],
    },
    {
      id: 'content',
      label: 'Education',
      question: 'Available after Teaching Plan approval',
      boardIds: ['education', 'scoringSystems', 'mnemonics', 'recallPrompts'],
    },
    {
      id: 'cases',
      label: 'Cases',
      question: 'Available after Teaching Plan readiness',
      boardIds: ['diagnosticCases', 'clueProgression', 'reasoningCoverage', 'discriminatorCoverage'],
    },
    {
      id: 'publish',
      label: 'Publication',
      question: 'Not yet applicable',
      boardIds: ['publicationReadiness'],
    },
  ];
}

function maintenanceNavigation(): WorkspaceWorkflowNavItem[] {
  return [
    {
      id: 'teaching',
      label: 'Teaching Plan',
      question: 'Current governed teaching intent',
      boardIds: ['editorialBrief', 'teachingRules', 'curriculumCoverage'],
    },
    {
      id: 'content',
      label: 'Education',
      question: 'Learner-facing content review',
      boardIds: ['education', 'scoringSystems', 'mnemonics', 'recallPrompts'],
    },
    {
      id: 'cases',
      label: 'Cases',
      question: 'Diagnostic reasoning coverage',
      boardIds: ['diagnosticCases', 'clueProgression', 'reasoningCoverage', 'discriminatorCoverage'],
    },
    {
      id: 'reasoning',
      label: 'Graph',
      question: 'Differential diagnosis support',
      boardIds: ['differentials', 'diagnosticReasoning', 'evidence', 'reasoningPaths'],
    },
    {
      id: 'overview',
      label: 'Governance',
      question: 'Current state and standing',
      boardIds: ['diagnosisHealth'],
    },
    {
      id: 'reviewQueue',
      label: 'Current Work',
      question: 'Review queue',
      boardIds: [],
    },
    {
      id: 'publish',
      label: 'Publication',
      question: 'Publication readiness',
      boardIds: ['publicationReadiness'],
    },
  ];
}

function latestBriefCandidate(workspace: DiagnosisEditorialWorkspace) {
  return [...(workspace.editorialBriefCandidates?.items ?? [])].sort(
    (left, right) =>
      (right.generatedAt ?? '').localeCompare(left.generatedAt ?? ''),
  )[0] ?? null;
}

function identityDetail(workspace: DiagnosisEditorialWorkspace): string {
  return [
    workspace.diagnosis.canonicalName ?? workspace.diagnosis.displayLabel,
    workspace.diagnosis.specialty,
    workspace.diagnosis.bodySystem,
  ]
    .filter(Boolean)
    .join(' - ');
}

function formatAuthoring(state: WorkspaceSemanticState['authoring']['education']['state']) {
  if (state === 'READY') return 'Ready';
  if (state === 'BLOCKED') return 'Blocked';
  return 'Unavailable';
}
