import type {
  DiagnosisEditorialWorkspace,
  DiagnosisEducationCandidate,
  DiagnosisEditorialBriefCandidate,
  DiagnosisTeachingRule,
  JsonValue,
  WorkspaceClinicalCaseDraft,
  WorkspaceCoverageGap,
  WorkspaceCoverageMatrixRow,
} from '../../../../api/admin.types.ts';
import {
  buildCaseReasoningViewModel,
  type CaseReasoningCardViewModel,
  type CaseReasoningViewModel,
  type ClueProgressionCaseViewModel,
  type DiscriminatorCoverageRowViewModel,
  type ReasoningCoverageRowViewModel,
} from './caseReasoningViewModel.ts';
import {
  buildDiagnosticReasoningViewModel,
  type DiagnosticReasoningViewModel,
} from './diagnosticReasoningViewModel.ts';
import {
  buildContentCoverageViewModel,
  type ContentCoverageViewModel,
  type ContentCoverageRowViewModel,
  type ContentTeachingRiskViewModel,
  type EducationCoverageCardViewModel,
  type MnemonicCardViewModel,
  type RecallPromptCardViewModel,
  type ScoringSystemCardViewModel,
} from './contentCoverageViewModel.ts';
import {
  buildClinicalCaseDraftReviewPacket,
  type ClinicalCaseDraftReviewPacketViewModel,
} from './clinicalCaseDraftReviewPacketViewModel.ts';
import {
  buildEducationWorkPackets,
  type EducationCandidatePacketViewModel,
  type EducationPublicationPacketViewModel,
  type EducationRevisionPacketViewModel,
} from './educationWorkPacketViewModel.ts';
import type { WorkspaceActionId } from '../actions/workspaceActionTypes.ts';
import {
  buildKnowledgeGraphViewModel,
  type KnowledgeGraphViewModel,
  type KnowledgeReviewItem,
} from './knowledgeGraphViewModel.ts';
import {
  buildWorkspaceSemanticState,
  type WorkspaceSemanticState,
} from './workspaceSemanticState.ts';
import {
  buildClinicianTeachingPlanViewModel,
  type ClinicianTeachingPlanViewModel,
} from './clinicianTeachingPlanViewModel.ts';
import {
  buildWorkspacePresentationModeViewModel,
  type WorkspacePresentationModeViewModel,
} from './workspacePresentationModeViewModel.ts';
import type {
  WorkspaceBoardId,
  WorkspaceWorkflowId,
} from './workflowNavigationViewModel.ts';

export type WorkflowTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

export type WorkflowBoardSummary = {
  id: WorkspaceBoardId;
  label: string;
  question: string;
  verdict: string;
  tone: WorkflowTone;
  itemCount: number;
};

export type WorkflowSectionViewModel = {
  id: WorkspaceWorkflowId;
  label: string;
  question: string;
  verdict: string;
  detail: string;
  tone: WorkflowTone;
  reviewItems: KnowledgeReviewItem[];
  boards: WorkflowBoardSummary[];
};

export type ReviewQueueItemViewModel = KnowledgeReviewItem & {
  groupId: ReviewQueueGroupId;
  editorialReason: string;
  metadata: string[];
};

export type ReviewQueueGroupId =
  | 'publicationBlockers'
  | 'diagnosticReasoning'
  | 'unsupportedClaims'
  | 'drafts'
  | 'reviewCandidates'
  | 'caseReasoning'
  | 'contentCoverage'
  | 'coverageGaps'
  | 'governance';

export type ReviewQueueGroupViewModel = {
  id: ReviewQueueGroupId;
  label: string;
  description: string;
  items: ReviewQueueItemViewModel[];
};

export type ReviewQueueWorkflowViewModel = WorkflowSectionViewModel & {
  items: ReviewQueueItemViewModel[];
  groups: ReviewQueueGroupViewModel[];
};

export type OverviewConcernViewModel = {
  id: string;
  severity: 'blocker' | 'warning' | 'info';
  title: string;
  detail: string;
};

export type OverviewStandingRowViewModel = {
  id:
    | 'teachingCoverage'
    | 'caseReasoning'
    | 'educationQuality'
    | 'evidenceReasoning'
    | 'publicationReadiness';
  label: string;
  status: string;
  detail: string;
  tone: WorkflowTone;
};

export type OverviewWorkflowViewModel = WorkflowSectionViewModel & {
  clinicalVerdict: string;
  concerns: OverviewConcernViewModel[];
  standing: OverviewStandingRowViewModel[];
};

export type PublishChecklistStatus = 'passing' | 'warning' | 'blocked';

export type PublishChecklistItemViewModel = {
  id: string;
  label: string;
  status: PublishChecklistStatus;
  detail: string;
  tone: WorkflowTone;
  source:
    | 'readiness'
    | 'workspace'
    | 'lifecycle'
    | 'coverage'
    | 'claims'
    | 'cases'
    | 'diagnosticReasoning'
    | 'education'
    | 'evidence';
};

export type PublishWorkflowViewModel = WorkflowSectionViewModel & {
  checklist: PublishChecklistItemViewModel[];
  blocked: PublishChecklistItemViewModel[];
  passing: PublishChecklistItemViewModel[];
  educationPublicationPacket: EducationPublicationPacketViewModel | null;
};

export type CurriculumCoverageGoalViewModel = {
  id: string;
  title: string;
  category: string;
  importance: string;
  status: string;
  tone: WorkflowTone;
  educationCoverage: string;
  caseCoverage: string;
  graphCoverage: string;
  linkedCasesCount: number;
  evidenceSupportCount: number;
  missingCaseSupport: boolean;
  missingEducationSupport: boolean;
  recommendedAction: string;
};

export type CurriculumCoverageGapViewModel = {
  id: string;
  title: string;
  severity: 'blocker' | 'warning' | 'info';
  recommendedAction: string;
  missingEducation: boolean;
  missingCases: boolean;
  missingGraph: boolean;
};

export type CurriculumCoverageBoardViewModel = WorkflowBoardSummary & {
  goals: CurriculumCoverageGoalViewModel[];
  gaps: CurriculumCoverageGapViewModel[];
  missingCaseSupportCount: number;
  missingEducationSupportCount: number;
  discriminatorExpectationCount: number;
};

export type TeachingRuleCardViewModel = {
  id: string;
  currentRevisionId: string | null;
  version: number;
  title: string;
  category: string;
  importance: string;
  status: string;
  rationale: string | null;
  appliesToEducation: boolean;
  appliesToCaseGeneration: boolean;
  appliesToGraph: boolean;
  supportsDiagnosticDiscrimination: boolean;
  warnings: string[];
  raw: DiagnosisTeachingRule;
  tone: WorkflowTone;
};

export type TeachingRulesBoardViewModel = WorkflowBoardSummary & {
  activeRules: TeachingRuleCardViewModel[];
  candidateRules: TeachingRuleCardViewModel[];
  weakRules: TeachingRuleCardViewModel[];
  authoritativeCount: number;
  needsReviewCount: number;
  candidateCount: number;
  generationAction: WorkspaceScaffoldActionViewModel | null;
  generationBlockedReason: string | null;
};

export type WorkspaceScaffoldActionViewModel = {
  actionId:
    | 'editorialBrief.generate'
    | 'teachingRule.generateCandidates'
    | 'education.generate';
  label: string;
  enabled: boolean;
  disabledReason: string | null;
};

export type EditorialBriefBoardViewModel = WorkflowBoardSummary & {
  exists: boolean;
  status: string | null;
  version: number | null;
  activeForGeneration: boolean;
  needsReview: boolean;
  summary: string | null;
  updatedAt: string | null;
  learningGoals: string[];
  requiredMimics: string[];
  requiredPitfalls: string[];
  keyInvestigations: string[];
  managementAnchors: string[];
  educationGuidance: string[];
  caseGenerationGuidance: string[];
  graphGuidance: string[];
  candidateSummary: {
    total: number;
    pendingReview: number;
    accepted: number;
    awaitingApplication: number;
    applied: number;
    rejected: number;
    blockerCount: number;
    warningCount: number;
  };
  candidates: EditorialBriefCandidatePacketViewModel[];
  defaultCandidateId: string | null;
  scaffoldReadiness: {
    status: string;
    ready: boolean;
    summary: string;
    blockers: string[];
    warnings: string[];
    missing: string[];
    nextAction: string | null;
  };
  generationAction: WorkspaceScaffoldActionViewModel | null;
  reviewActions: Array<
    | 'editorialBrief.reviewApprove'
    | 'editorialBrief.requestChanges'
    | 'editorialBrief.reviewReject'
  >;
};

export type EditorialBriefCandidatePacketViewModel = {
  type: 'editorialBriefCandidate';
  id: string;
  diagnosisRegistryId: string;
  title: string;
  tone: WorkflowTone;
  status: {
    generation: string;
    automatedAssessment: string;
    review: string;
    application: string;
    governedBrief: string;
  };
  base: {
    label: string;
    stale: boolean;
    staleReason: string | null;
  };
  proposal: {
    educationalScope: string | null;
    coreClinicalPattern: string | null;
    learningGoals: string[];
    importantMimics: EditorialBriefMimicProposalViewModel[];
    highValueFindings: string[];
    investigations: string[];
    managementAnchors: string[];
    pitfalls: string[];
    difficultyGuidance: string[];
    caseGenerationGuidance: string[];
    educationGuidance: string[];
    uncertainties: string[];
  };
  validation: {
    status: string;
    findings: EditorialBriefQualityFindingViewModel[];
    emptyState: string;
  };
  mimicSummary: {
    proposed: number;
    resolved: number;
    registryCandidates: number;
    ambiguous: number;
    unresolved: number;
    self: number;
  };
  provenance: {
    primary: Array<{ label: string; value: string }>;
    technical: Array<{ label: string; value: string }>;
  };
  history: Array<{
    id: string;
    event: string;
    actorUserId: string | null;
    at: string | null;
    rationale?: string | null;
  }>;
  actionIds: WorkspaceActionId[];
  application: {
    allowed: boolean;
    status: string;
    resultingBriefVersion: number | null;
    failureReason: string | null;
    confirmationMessage: string;
  };
};

export type EditorialBriefMimicProposalViewModel = {
  id: string;
  proposalIndex: number;
  proposedName: string;
  whyConfused: string | null;
  keyDiscriminator: string | null;
  identityStatus: 'RESOLVED' | 'AMBIGUOUS' | 'UNRESOLVED' | 'SELF';
  presentationState: 'RESOLVED' | 'REGISTRY_CANDIDATE' | 'UNRESOLVED';
  resolutionSource:
    | 'automatic'
    | 'reviewer'
    | 'unresolved'
    | 'ambiguous'
    | 'self';
  resolvedLabel: string | null;
  resolvedDiagnosisRegistryId: string | null;
  registryCandidateId?: string | null;
  reviewerResolution: {
    id: string;
    reviewerUserId: string | null;
    rationale: string | null;
    decidedAt: string | null;
  } | null;
  suggestions: string[];
  detail: string | null;
  canResolveIdentity: boolean;
};

export type EditorialBriefQualityFindingViewModel = {
  id: string;
  section: string;
  severity: 'blocker' | 'warning' | 'info';
  message: string;
  affected: string[];
  remediation: string | null;
  code: string | null;
};

export type TeachingWorkflowViewModel = WorkflowSectionViewModel & {
  presentation: WorkspacePresentationModeViewModel;
  teachingPlan: ClinicianTeachingPlanViewModel;
  editorialBrief: EditorialBriefBoardViewModel;
  curriculumCoverage: CurriculumCoverageBoardViewModel;
  teachingRules: TeachingRulesBoardViewModel;
};

export type DiagnosticReasoningBoardViewModel = WorkflowBoardSummary & {
  coreClaim: DiagnosticReasoningViewModel['coreDiagnosticClaim'];
  comparisons: DiagnosticReasoningViewModel['diagnosticComparisons'];
  discriminators: DiagnosticReasoningViewModel['discriminatorMap'];
  narratives: DiagnosticReasoningViewModel['reasoningNarratives'];
  teachingRisks: DiagnosticReasoningViewModel['teachingRisks'];
  pendingActions: ReviewQueueItemViewModel[];
};

export type EvidenceBoardViewModel = WorkflowBoardSummary & {
  activeRelationships: KnowledgeGraphViewModel['evidence']['active'];
  candidateRelationships: KnowledgeGraphViewModel['evidence']['candidates'];
  lowTrustRelationships: KnowledgeGraphViewModel['evidence']['lowTrust'];
  unsupportedClaims: KnowledgeGraphViewModel['evidence']['unsupportedClaims'];
  coverage: KnowledgeGraphViewModel['evidence']['coverage'];
};

export type DifferentialsBoardViewModel = WorkflowBoardSummary & {
  linkedMimics: KnowledgeGraphViewModel['differentials']['linkedMimics'];
  unresolvedMappings: KnowledgeGraphViewModel['differentials']['unresolvedMappings'];
  discriminatorGaps: KnowledgeGraphViewModel['differentials']['discriminatorGaps'];
  weakComparisons: DiagnosticReasoningViewModel['diagnosticComparisons'];
};

export type ReasoningPathsBoardViewModel = WorkflowBoardSummary & {
  activePaths: KnowledgeGraphViewModel['reasoning']['activePaths'];
  candidatePaths: KnowledgeGraphViewModel['reasoning']['paths'];
  weakPaths: KnowledgeGraphViewModel['reasoning']['weakPaths'];
  generationReadyPaths: KnowledgeGraphViewModel['reasoning']['generationReadyPaths'];
  narratives: DiagnosticReasoningViewModel['reasoningNarratives'];
};

export type ReasoningWorkflowViewModel = WorkflowSectionViewModel & {
  diagnosticReasoning: DiagnosticReasoningBoardViewModel;
  evidence: EvidenceBoardViewModel;
  differentials: DifferentialsBoardViewModel;
  reasoningPaths: ReasoningPathsBoardViewModel;
};

export type DiagnosticCasesBoardViewModel = WorkflowBoardSummary & {
  cases: CaseReasoningCardViewModel[];
  clueRevisionDrafts: KnowledgeGraphViewModel['cases']['clueRevisionDrafts'];
  clinicalCaseDraftPackets: ClinicalCaseDraftReviewPacketViewModel[];
};

export type ClueProgressionBoardViewModel = WorkflowBoardSummary & {
  cases: ClueProgressionCaseViewModel[];
};

export type CaseReasoningCoverageBoardViewModel = WorkflowBoardSummary & {
  rows: ReasoningCoverageRowViewModel[];
  gapCount: number;
};

export type DiscriminatorCoverageBoardViewModel = WorkflowBoardSummary & {
  rows: DiscriminatorCoverageRowViewModel[];
  gapCount: number;
};

export type CasesWorkflowViewModel = WorkflowSectionViewModel & {
  diagnosticCases: DiagnosticCasesBoardViewModel;
  clueProgression: ClueProgressionBoardViewModel;
  reasoningCoverage: CaseReasoningCoverageBoardViewModel;
  discriminatorCoverage: DiscriminatorCoverageBoardViewModel;
  teachingRisks: CaseReasoningViewModel['teachingRisks'];
  blockers: CaseReasoningViewModel['blockers'];
};

export type EducationBoardViewModel = WorkflowBoardSummary & {
  sections: EducationCoverageCardViewModel[];
  coverage: ContentCoverageRowViewModel[];
  teachingRisks: ContentTeachingRiskViewModel[];
  candidatePackets: EducationCandidatePacketViewModel[];
  revisionPacket: EducationRevisionPacketViewModel | null;
  generationAction: WorkspaceScaffoldActionViewModel | null;
  standingSummary: ReturnType<
    typeof buildEducationWorkPackets
  >['standingSummary'];
};

export type ScoringSystemsBoardViewModel = WorkflowBoardSummary & {
  scoringSystems: ScoringSystemCardViewModel[];
};

export type MnemonicsBoardViewModel = WorkflowBoardSummary & {
  mnemonics: MnemonicCardViewModel[];
};

export type RecallPromptsBoardViewModel = WorkflowBoardSummary & {
  recallPrompts: RecallPromptCardViewModel[];
};

export type ContentWorkflowViewModel = WorkflowSectionViewModel & {
  education: EducationBoardViewModel;
  scoringSystems: ScoringSystemsBoardViewModel;
  mnemonics: MnemonicsBoardViewModel;
  recallPrompts: RecallPromptsBoardViewModel;
  teachingRisks: ContentCoverageViewModel['teachingRisks'];
  blockers: ContentCoverageViewModel['blockers'];
};

export type EditorialWorkflowViewModel = {
  diagnosis: {
    id: string;
    name: string;
  };
  knowledge: KnowledgeGraphViewModel;
  diagnosticReasoning: DiagnosticReasoningViewModel;
  reviewQueue: ReviewQueueWorkflowViewModel;
  overview: OverviewWorkflowViewModel;
  teaching: TeachingWorkflowViewModel;
  reasoning: ReasoningWorkflowViewModel;
  cases: CasesWorkflowViewModel;
  content: ContentWorkflowViewModel;
  publish: PublishWorkflowViewModel;
  presentation: WorkspacePresentationModeViewModel;
  workflows: Record<WorkspaceWorkflowId, WorkflowSectionViewModel>;
};

export function buildEditorialWorkflowViewModel(
  workspace: DiagnosisEditorialWorkspace,
): EditorialWorkflowViewModel {
  const semanticState = buildWorkspaceSemanticState(workspace);
  const knowledge = buildKnowledgeGraphViewModel(workspace);
  const diagnosticReasoning = buildDiagnosticReasoningViewModel(knowledge);
  const caseReasoning = buildCaseReasoningViewModel({
    workspace,
    knowledge,
    diagnosticReasoning,
  });
  const contentCoverage = buildContentCoverageViewModel({
    workspace,
    knowledge,
    diagnosticReasoning,
    caseReasoning,
  });
  const educationWorkPackets = buildEducationWorkPackets(workspace);
  const reviewQueueItems = buildReviewQueueItems(
    knowledge.reviewItems,
    diagnosticReasoning,
    caseReasoning.reviewItems,
    caseReasoning.cases,
    contentCoverage.reviewItems,
    workspace.clinicalCaseDrafts?.items ?? [],
    workspace.educationCandidates?.items ?? [],
    workspace,
  );
  const reviewQueueGroups = buildReviewQueueGroups(reviewQueueItems);
  const overviewConcerns = buildOverviewConcerns(
    knowledge,
    diagnosticReasoning,
  );
  const overviewStanding = buildOverviewStandingRows(
    workspace,
    knowledge,
    diagnosticReasoning,
  );
  const publishChecklist = buildPublishChecklist(
    workspace,
    knowledge,
    diagnosticReasoning,
  );
  const curriculumCoverageBoard = buildCurriculumCoverageBoard(
    workspace,
    knowledge,
    diagnosticReasoning,
    semanticState,
  );
  const clinicianTeachingPlan = buildClinicianTeachingPlanViewModel(
    workspace,
    semanticState,
  );
  const presentation = buildWorkspacePresentationModeViewModel({
    workspace,
    semanticState,
  });
  const editorialBriefBoard = buildEditorialBriefBoard(workspace);
  const teachingRulesBoard = buildTeachingRulesBoard(
    workspace,
    diagnosticReasoning,
    semanticState,
  );
  const diagnosticReasoningBoard = buildDiagnosticReasoningBoard(
    diagnosticReasoning,
    reviewQueueItems,
  );
  const evidenceBoard = buildEvidenceBoard(knowledge);
  const differentialsBoard = buildDifferentialsBoard(
    knowledge,
    diagnosticReasoning,
  );
  const reasoningPathsBoard = buildReasoningPathsBoard(
    knowledge,
    diagnosticReasoning,
  );
  const diagnosticCasesBoard = buildDiagnosticCasesBoard(
    caseReasoning,
    knowledge,
    workspace.clinicalCaseDrafts?.items ?? [],
  );
  const clueProgressionBoard = buildClueProgressionBoard(caseReasoning);
  const caseReasoningCoverageBoard =
    buildCaseReasoningCoverageBoard(caseReasoning);
  const discriminatorCoverageBoard =
    buildDiscriminatorCoverageBoard(caseReasoning);
  const educationBoard = buildEducationBoard(
    contentCoverage,
    workspace,
    educationWorkPackets.candidates,
    educationWorkPackets.revision,
    educationWorkPackets.standingSummary,
  );
  const scoringSystemsBoard = buildScoringSystemsBoard(contentCoverage);
  const mnemonicsBoard = buildMnemonicsBoard(contentCoverage);
  const recallPromptsBoard = buildRecallPromptsBoard(contentCoverage);

  const reviewQueue = buildWorkflowSection({
    id: 'reviewQueue',
    label: 'Editorial Review',
    question: 'Editorial review queue',
    verdict:
      reviewQueueItems.length > 0
        ? `${reviewQueueItems.length} editorial item(s) need attention.`
        : 'No editorial review items.',
    detail: `${blockerCount(reviewQueueItems)} blocker(s), ${warningCount(
      reviewQueueItems,
    )} warning(s).`,
    tone:
      blockerCount(reviewQueueItems) > 0
        ? 'danger'
        : reviewQueueItems.length > 0
          ? 'warning'
          : 'success',
    reviewItems: reviewQueueItems,
    boards: [],
    items: reviewQueueItems,
    groups: reviewQueueGroups,
  } satisfies ReviewQueueWorkflowViewModel);

  const overview = buildWorkflowSection({
    id: 'overview',
    label: 'Diagnosis Governance',
    question: 'Educational safety review',
    verdict: diagnosticReasoning.coreDiagnosticClaim.claim,
    detail: diagnosticReasoning.coreDiagnosticClaim.supportSummary,
    tone: toneFromSupport(diagnosticReasoning.coreDiagnosticClaim.supportLevel),
    reviewItems: reviewItemsForWorkflow(knowledge.reviewItems, 'overview'),
    boards: [
      boardSummary({
        id: 'diagnosisHealth',
        label: 'Diagnosis Governance',
        question: 'Educational safety review',
        verdict: diagnosticReasoning.coreDiagnosticClaim.supportSummary,
        tone: toneFromSupport(
          diagnosticReasoning.coreDiagnosticClaim.supportLevel,
        ),
        itemCount: knowledge.blockers.length,
      }),
    ],
    clinicalVerdict: buildClinicalVerdict(knowledge, diagnosticReasoning),
    concerns: overviewConcerns,
    standing: overviewStanding,
  } satisfies OverviewWorkflowViewModel);

  const teaching = buildWorkflowSection({
    id: 'teaching',
    label:
      presentation.mode === 'POPULATION' ? 'Build Teaching Plan' : 'Teaching Plan',
    question:
      presentation.mode === 'POPULATION'
        ? 'Identity, learning priorities, teaching points, and review'
        : 'Current governed teaching intent',
    verdict:
      presentation.mode === 'POPULATION'
        ? presentation.modeSummary
        : buildTeachingVerdict(semanticState),
    detail:
      presentation.mode === 'POPULATION'
        ? `Next action: ${presentation.primaryAction.label}.`
        : `Teaching Plan ${clinicianTeachingPlan.summary.teachingPlan}; curriculum ${clinicianTeachingPlan.summary.curriculum}; case authoring ${clinicianTeachingPlan.summary.caseAuthoring}.`,
    tone:
      semanticState.teachingPlan.state === 'BLOCKED'
        ? 'danger'
        : semanticState.teachingPlan.state === 'READY'
          ? 'success'
          : 'warning',
    reviewItems: reviewItemsForWorkflow(knowledge.reviewItems, 'teaching'),
    boards: [
      {
        ...editorialBriefBoard,
        label:
          presentation.mode === 'POPULATION'
            ? 'Build Teaching Plan'
            : 'Teaching Plan',
        question:
          presentation.mode === 'POPULATION'
            ? 'Scaffold progression'
            : 'Current governed teaching intent',
        verdict:
          presentation.mode === 'POPULATION'
            ? presentation.primaryAction.label
            : clinicianTeachingPlan.summary.teachingPlan,
      },
      teachingRulesBoard,
      curriculumCoverageBoard,
    ],
    presentation,
    teachingPlan: clinicianTeachingPlan,
    editorialBrief: editorialBriefBoard,
    curriculumCoverage: curriculumCoverageBoard,
    teachingRules: teachingRulesBoard,
  } satisfies TeachingWorkflowViewModel);

  const reasoning = buildWorkflowSection({
    id: 'reasoning',
    label: 'Diagnostic Reasoning',
    question: 'Differential diagnosis support',
    verdict:
      diagnosticReasoning.diagnosticComparisons.length > 0
        ? `${diagnosticReasoning.diagnosticComparisons.length} diagnostic comparison(s).`
        : 'No diagnostic comparisons yet.',
    detail: `${diagnosticReasoning.discriminatorMap.length} discriminator(s), ${diagnosticReasoning.publicationReasoningBlockers.length} reasoning blocker(s).`,
    tone:
      diagnosticReasoning.publicationReasoningBlockers.length > 0
        ? 'danger'
        : diagnosticReasoning.teachingRisks.length > 0
          ? 'warning'
          : 'success',
    reviewItems: reviewItemsForWorkflow(knowledge.reviewItems, 'reasoning'),
    boards: [
      diagnosticReasoningBoard,
      evidenceBoard,
      differentialsBoard,
      reasoningPathsBoard,
    ],
    diagnosticReasoning: diagnosticReasoningBoard,
    evidence: evidenceBoard,
    differentials: differentialsBoard,
    reasoningPaths: reasoningPathsBoard,
  } satisfies ReasoningWorkflowViewModel);

  const cases = buildWorkflowSection({
    id: 'cases',
    label: 'Clinical Case Coverage',
    question: 'Diagnostic reasoning coverage',
    verdict: buildCasesVerdict(caseReasoning),
    detail: `${caseReasoning.reasoningCoverage.filter((row) => !row.casesCovered).length} reasoning gap(s), ${caseReasoning.clueProgression.filter((item) => item.leakRisk || item.tone === 'warning').length} progression risk(s), ${caseReasoning.discriminatorCoverage.filter((row) => !row.casesCovered).length} discriminator gap(s).`,
    tone: caseReasoning.blockers.length
      ? 'danger'
      : caseReasoning.teachingRisks.length
        ? 'warning'
        : 'success',
    reviewItems: [
      ...reviewItemsForWorkflow(knowledge.reviewItems, 'cases'),
      ...caseReasoning.reviewItems,
    ],
    boards: [
      diagnosticCasesBoard,
      clueProgressionBoard,
      caseReasoningCoverageBoard,
      discriminatorCoverageBoard,
    ],
    diagnosticCases: diagnosticCasesBoard,
    clueProgression: clueProgressionBoard,
    reasoningCoverage: caseReasoningCoverageBoard,
    discriminatorCoverage: discriminatorCoverageBoard,
    teachingRisks: caseReasoning.teachingRisks,
    blockers: caseReasoning.blockers,
  } satisfies CasesWorkflowViewModel);

  const content = buildWorkflowSection({
    id: 'content',
    label: 'Learner Content',
    question: 'Learner-facing content review',
    verdict: buildContentVerdict(contentCoverage),
    detail: `${contentCoverage.education.length} education section(s), ${contentCoverage.scoringSystems.length} scoring system(s), ${contentCoverage.recallPrompts.length} recall prompt(s).`,
    tone: contentCoverage.blockers.length || educationBoard.tone === 'danger'
      ? 'danger'
      : contentCoverage.teachingRisks.length > 0 ||
          educationBoard.tone === 'warning'
        ? 'warning'
        : 'success',
    reviewItems: [
      ...reviewItemsForWorkflow(knowledge.reviewItems, 'content'),
      ...contentCoverage.reviewItems,
    ],
    boards: [
      educationBoard,
      scoringSystemsBoard,
      mnemonicsBoard,
      recallPromptsBoard,
    ],
    education: educationBoard,
    scoringSystems: scoringSystemsBoard,
    mnemonics: mnemonicsBoard,
    recallPrompts: recallPromptsBoard,
    teachingRisks: contentCoverage.teachingRisks,
    blockers: contentCoverage.blockers,
  } satisfies ContentWorkflowViewModel);

  const publish = buildWorkflowSection({
    id: 'publish',
    label: 'Publication Readiness',
    question: 'Publication readiness',
    verdict:
      knowledge.blockers.length > 0
        ? `${knowledge.blockers.length} blocker(s) before publish.`
        : 'No publication blockers in the workflow projection.',
    detail: `${workspace.readinessBreakdown.length} readiness item(s), ${diagnosticReasoning.publicationReasoningBlockers.length} reasoning blocker(s).`,
    tone: knowledge.blockers.length > 0 ? 'danger' : 'success',
    reviewItems: reviewItemsForWorkflow(knowledge.reviewItems, 'publish'),
    boards: [
      boardSummary({
        id: 'publicationReadiness',
        label: 'Publication Readiness',
        question: 'Publication readiness',
        verdict: `${knowledge.blockers.length} blocker(s).`,
        tone: knowledge.blockers.length ? 'danger' : 'success',
        itemCount: workspace.readinessBreakdown.length,
      }),
    ],
    checklist: publishChecklist,
    blocked: publishChecklist.filter((item) => item.status === 'blocked'),
    passing: publishChecklist.filter((item) => item.status === 'passing'),
    educationPublicationPacket: educationWorkPackets.publication,
  } satisfies PublishWorkflowViewModel);

  return {
    diagnosis: {
      id: workspace.diagnosis.id,
      name: workspace.diagnosis.displayLabel,
    },
    knowledge,
    diagnosticReasoning,
    reviewQueue,
    overview,
    teaching,
    reasoning,
    cases,
    content,
    publish,
    presentation,
    workflows: {
      reviewQueue,
      overview,
      teaching,
      reasoning,
      cases,
      content,
      publish,
    },
  };
}

function buildCurriculumCoverageBoard(
  workspace: DiagnosisEditorialWorkspace,
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
  semanticState: WorkspaceSemanticState,
): CurriculumCoverageBoardViewModel {
  const goals = workspace.coverageMatrix.map((row) =>
    mapCoverageGoal(row, workspace.coverageGaps, workspace, knowledge),
  );
  const gaps = workspace.coverageGaps.map(mapCoverageGap);
  const hasBlocker = gaps.some((gap) => gap.severity === 'blocker');
  const hasWarning =
    gaps.length > 0 || goals.some((goal) => goal.tone === 'warning');
  const missingCaseSupportCount = goals.filter(
    (goal) => goal.missingCaseSupport,
  ).length;
  const missingEducationSupportCount = goals.filter(
    (goal) => goal.missingEducationSupport,
  ).length;

  return {
    id: 'curriculumCoverage',
    label: 'Curriculum Coverage',
    question: 'Teaching objective coverage',
    verdict:
      semanticState.curriculum.state === 'NOT_AUTHORED'
        ? 'Curriculum has not been realized yet.'
        : semanticState.curriculum.state === 'NOT_ASSESSED'
          ? 'Curriculum exists but coverage has not been assessed yet.'
        : `${goals.length} teaching goal(s), ${gaps.length} downstream work item(s).`,
    tone:
      semanticState.curriculum.state === 'ADEQUATE'
        ? 'success'
        : semanticState.curriculum.state === 'NOT_AUTHORED' ||
            semanticState.curriculum.state === 'NOT_ASSESSED'
          ? 'neutral'
          : hasBlocker || hasWarning
            ? 'warning'
            : 'info',
    itemCount: goals.length,
    goals,
    gaps,
    missingCaseSupportCount,
    missingEducationSupportCount,
    discriminatorExpectationCount:
      diagnosticReasoning.discriminatorMap.length +
      diagnosticReasoning.diagnosticComparisons.filter(
        (comparison) => comparison.discriminators.length === 0,
      ).length,
  };
}

function mapCoverageGoal(
  row: WorkspaceCoverageMatrixRow,
  gaps: WorkspaceCoverageGap[],
  workspace: DiagnosisEditorialWorkspace,
  knowledge: KnowledgeGraphViewModel,
): CurriculumCoverageGoalViewModel {
  const rowGaps = gaps.filter(
    (gap) =>
      (row.teachingRuleId && gap.teachingRuleId === row.teachingRuleId) ||
      gap.title === row.title,
  );
  const linkedGoalCoverage = workspace.learningGoalCoverage?.find(
    (goal) =>
      goal.learningGoal === row.title ||
      goal.learningGoalId === row.teachingRuleId,
  );
  const linkedCaseCoverage =
    workspace.caseLearningGoalCoverage?.filter(
      (goal) =>
        goal.learningGoal === row.title ||
        goal.learningGoalId === row.teachingRuleId,
    ) ?? [];
  const missingCaseSupport =
    row.caseCoverage !== 'covered' || rowGaps.some((gap) => gap.missingCases);
  const missingEducationSupport =
    row.educationCoverage !== 'covered' ||
    rowGaps.some((gap) => gap.missingEducation);
  const hasBlocker = rowGaps.some((gap) => gap.severity === 'blocker');
  const hasWarning =
    row.fullCoverageStatus !== 'covered' ||
    rowGaps.length > 0 ||
    missingCaseSupport ||
    missingEducationSupport;

  return {
    id: row.teachingRuleId ?? row.stableKey,
    title: row.title,
    category: String(row.category),
    importance: String(row.importance),
    status: row.fullCoverageStatus,
    tone: hasBlocker ? 'danger' : hasWarning ? 'warning' : 'success',
    educationCoverage: row.educationCoverage,
    caseCoverage: row.caseCoverage,
    graphCoverage: row.graphCoverage,
    linkedCasesCount:
      linkedGoalCoverage?.coveredByCaseIds.length ?? linkedCaseCoverage.length,
    evidenceSupportCount:
      row.graphCoverage === 'covered'
        ? knowledge.evidence.active.length +
          knowledge.evidence.coverage.discriminatorEvidenceCount
        : 0,
    missingCaseSupport,
    missingEducationSupport,
    recommendedAction:
      rowGaps[0]?.recommendedAction ??
      row.recommendedAction ??
      'No action recommended.',
  };
}

function mapCoverageGap(
  gap: WorkspaceCoverageGap,
  index: number,
): CurriculumCoverageGapViewModel {
  return {
    id: gap.teachingRuleId ?? `coverage-gap:${index}`,
    title: gap.title,
    severity: gap.severity,
    recommendedAction: gap.recommendedAction,
    missingEducation: gap.missingEducation,
    missingCases: gap.missingCases,
    missingGraph: gap.missingGraph,
  };
}

function buildEditorialBriefBoard(
  workspace: DiagnosisEditorialWorkspace,
): EditorialBriefBoardViewModel {
  const brief = workspace.editorialBrief;
  const scaffold = workspace.scaffoldReadiness?.scaffold;
  const candidates = buildEditorialBriefCandidatePackets(workspace);
  const defaultCandidate =
    candidates.find(
      (candidate) => candidate.status.review === 'PENDING_REVIEW',
    ) ??
    candidates.find(
      (candidate) =>
        candidate.status.review === 'ACCEPTED' && candidate.application.allowed,
    ) ??
    candidates.find(
      (candidate) => candidate.status.application === 'SUCCESS',
    ) ??
    candidates[0] ??
    null;
  const exists = Boolean(brief.version);
  const briefAuthority = workspace.scaffoldReadiness?.authority?.brief;
  const lacksExactApproval =
    isBriefAuthorityPresent(briefAuthority) &&
    briefAuthority?.authoritative === false;
  const needsReview =
    ['DRAFT', 'NEEDS_REVIEW'].includes(brief.status ?? '') ||
    lacksExactApproval;
  const blockers = scaffold?.blockers ?? [];
  const warnings = scaffold?.warnings ?? [];
  const missing = scaffold?.missing ?? [];
  const tone: WorkflowTone = !exists
    ? 'warning'
    : needsReview || blockers.length
      ? 'warning'
      : brief.activeForGeneration
        ? 'success'
        : 'danger';

  return {
    id: 'editorialBrief',
    label: 'Editorial Brief',
    question: 'Diagnosis scaffold intent',
    verdict: !exists
      ? 'Editorial Brief not created.'
      : needsReview
        ? 'Brief generated - review required.'
        : brief.activeForGeneration
          ? 'Editorial Brief active.'
          : `Editorial Brief ${brief.status ?? 'inactive'}.`,
    tone,
    itemCount: (exists ? 1 : 0) + candidates.length,
    exists,
    status: brief.status,
    version: brief.version,
    activeForGeneration: brief.activeForGeneration,
    needsReview,
    summary: brief.summary,
    updatedAt: brief.updatedAt,
    learningGoals: jsonList(brief.learningGoals),
    requiredMimics: jsonList(brief.requiredMimicIds),
    requiredPitfalls: jsonList(brief.requiredPitfalls),
    keyInvestigations: jsonList(brief.keyInvestigations),
    managementAnchors: jsonList(brief.managementAnchors),
    educationGuidance: jsonList(brief.educationGuidance),
    caseGenerationGuidance: jsonList(brief.caseGenerationGuidance),
    graphGuidance: jsonList(brief.graphGuidance),
    candidateSummary: {
      total:
        workspace.editorialBriefCandidates?.summary.total ?? candidates.length,
      pendingReview:
        workspace.editorialBriefCandidates?.summary.pendingReview ??
        candidates.filter(
          (candidate) => candidate.status.review === 'PENDING_REVIEW',
        ).length,
      accepted:
        workspace.editorialBriefCandidates?.summary.accepted ??
        candidates.filter((candidate) => candidate.status.review === 'ACCEPTED')
          .length,
      awaitingApplication:
        workspace.editorialBriefCandidates?.summary.awaitingApplication ??
        candidates.filter((candidate) => candidate.application.allowed).length,
      applied:
        workspace.editorialBriefCandidates?.summary.applied ??
        candidates.filter(
          (candidate) => candidate.status.application === 'SUCCESS',
        ).length,
      rejected:
        workspace.editorialBriefCandidates?.summary.rejected ??
        candidates.filter((candidate) => candidate.status.review === 'REJECTED')
          .length,
      blockerCount:
        workspace.editorialBriefCandidates?.summary.blockerCount ??
        candidates.reduce(
          (count, candidate) =>
            count +
            candidate.validation.findings.filter(
              (finding) => finding.severity === 'blocker',
            ).length,
          0,
        ),
      warningCount:
        workspace.editorialBriefCandidates?.summary.warningCount ??
        candidates.reduce(
          (count, candidate) =>
            count +
            candidate.validation.findings.filter(
              (finding) => finding.severity === 'warning',
            ).length,
          0,
        ),
    },
    candidates,
    defaultCandidateId: defaultCandidate?.id ?? null,
    scaffoldReadiness: {
      status: scaffold?.stage ?? 'SCAFFOLD_IN_REVIEW',
      ready: scaffold?.ready ?? false,
      summary:
        scaffold?.summary ??
        (exists
          ? 'Scaffold readiness has not been projected.'
          : 'Editorial Brief is missing.'),
      blockers,
      warnings,
      missing,
      nextAction: scaffold?.nextAction ?? null,
    },
    generationAction: editorialBriefGenerationAction({
      workspace,
      candidates,
      exists,
    }),
    reviewActions: needsReview
      ? [
          'editorialBrief.reviewApprove',
          'editorialBrief.requestChanges',
          'editorialBrief.reviewReject',
        ]
      : [],
  };
}

function isBriefAuthorityPresent(
  authority:
    | NonNullable<
        NonNullable<
          DiagnosisEditorialWorkspace['scaffoldReadiness']
        >['authority']
      >['brief']
    | undefined,
) {
  if (!authority) return false;
  const alternate = authority as { exists?: boolean };
  return authority.present === true || alternate.exists === true;
}

function editorialBriefGenerationAction(input: {
  workspace: DiagnosisEditorialWorkspace;
  candidates: EditorialBriefCandidatePacketViewModel[];
  exists: boolean;
}): WorkspaceScaffoldActionViewModel | null {
  if (input.exists || hasActiveEditorialBriefCandidate(input.candidates)) {
    return null;
  }

  const action = actionFromWorkspace(
    input.workspace,
    'generate-editorial-brief',
    'editorialBrief.generate',
  );
  if (!action) return null;

  return {
    ...action,
    label: 'Generate learning priorities',
  };
}

function hasActiveEditorialBriefCandidate(
  candidates: EditorialBriefCandidatePacketViewModel[],
) {
  return candidates.some((candidate) => {
    if (candidate.status.application === 'SUCCESS') return true;
    if (candidate.status.review === 'REJECTED') return false;
    if (candidate.status.review === 'SUPERSEDED') return false;
    return true;
  });
}

function buildEditorialBriefCandidatePackets(
  workspace: DiagnosisEditorialWorkspace,
): EditorialBriefCandidatePacketViewModel[] {
  return (workspace.editorialBriefCandidates?.items ?? []).map((candidate) =>
    buildEditorialBriefCandidatePacket(workspace, candidate),
  );
}

function buildEditorialBriefCandidatePacket(
  workspace: DiagnosisEditorialWorkspace,
  candidate: DiagnosisEditorialBriefCandidate,
): EditorialBriefCandidatePacketViewModel {
  const proposed = recordValue(candidate.proposedBrief);
  const generatedDraft = recordValue(proposed.generatedDraft);
  const validationFindings = editorialBriefQualityFindings(candidate);
  const mimicProposals = editorialBriefMimicProposals(candidate);
  const automatedAssessment = editorialBriefAutomatedAssessment(
    candidate,
    validationFindings,
  );
  const reviewStatus = candidate.reviewStatus;
  const applicationStatus = candidate.applicationStatus;
  const allowed = Boolean(candidate.applicationAllowed);
  const stale = Boolean(candidate.stale);
  const tone: WorkflowTone = stale
    ? 'danger'
    : validationFindings.some((finding) => finding.severity === 'blocker')
      ? 'danger'
      : applicationStatus === 'SUCCESS'
        ? 'success'
        : reviewStatus === 'REJECTED' || reviewStatus === 'NEEDS_CHANGES'
          ? 'warning'
          : 'info';

  return {
    type: 'editorialBriefCandidate',
    id: candidate.id,
    diagnosisRegistryId: candidate.diagnosisRegistryId,
    title: `Editorial Brief Candidate ${candidate.generatedAt ? formatDate(candidate.generatedAt) : candidate.id}`,
    tone,
    status: {
      generation: 'Completed',
      automatedAssessment,
      review: reviewStatus,
      application: applicationStatus,
      governedBrief: workspace.editorialBrief.version
        ? `${workspace.editorialBrief.status ?? 'Unknown'} v${workspace.editorialBrief.version}`
        : 'Missing',
    },
    base: {
      label: candidate.baseBriefVersion
        ? `Generated from governed Editorial Brief v${candidate.baseBriefVersion}`
        : 'Generated with no existing governed Editorial Brief',
      stale,
      staleReason: candidate.staleReason ?? null,
    },
    proposal: {
      educationalScope: stringValue(generatedDraft.educationalScope),
      coreClinicalPattern: stringValue(generatedDraft.coreClinicalPattern),
      learningGoals: stringListValue(generatedDraft.learningGoals),
      importantMimics: mimicProposals,
      highValueFindings: editorialBriefHighValueFindings(
        generatedDraft.highValueFindings,
      ),
      investigations: editorialBriefInvestigations(
        generatedDraft.keyInvestigations,
      ),
      managementAnchors: editorialBriefManagementAnchors(
        generatedDraft.managementAnchors,
      ),
      pitfalls: editorialBriefPitfalls(generatedDraft.pitfalls),
      difficultyGuidance: stringListValue(generatedDraft.difficultyGuidance),
      caseGenerationGuidance: stringListValue(
        generatedDraft.caseGenerationGuidance,
      ),
      educationGuidance: stringListValue(generatedDraft.educationGuidance),
      uncertainties: stringListValue(generatedDraft.uncertainties),
    },
    validation: {
      status: automatedAssessment,
      findings: validationFindings,
      emptyState: candidate.validation
        ? 'No validator findings were returned.'
        : 'Automated assessment details were not projected.',
    },
    mimicSummary: {
      proposed: mimicProposals.length,
      resolved: mimicProposals.filter(
        (mimic) => mimic.presentationState === 'RESOLVED',
      ).length,
      registryCandidates: mimicProposals.filter(
        (mimic) => mimic.presentationState === 'REGISTRY_CANDIDATE',
      ).length,
      ambiguous: mimicProposals.filter(
        (mimic) => mimic.identityStatus === 'AMBIGUOUS',
      ).length,
      unresolved: mimicProposals.filter(
        (mimic) => mimic.presentationState === 'UNRESOLVED',
      ).length,
      self: mimicProposals.filter((mimic) => mimic.identityStatus === 'SELF')
        .length,
    },
    provenance: {
      primary: [
        factRow('Provider', candidate.generationProvider),
        factRow('Model', candidate.generationModel),
        factRow('Generated', formatDate(candidate.generatedAt)),
        factRow('Generator', candidate.generatorVersion ?? 'Not recorded'),
        factRow('Prompt', candidate.promptVersion ?? 'Not recorded'),
        factRow(
          'Base Brief',
          candidate.baseBriefVersion
            ? `v${candidate.baseBriefVersion}`
            : 'None',
        ),
      ],
      technical: [
        factRow('Candidate ID', candidate.id),
        factRow('Context hash', candidate.contextHash),
        factRow('Base Brief ID', candidate.baseBriefId ?? 'None'),
        factRow(
          'Base material hash',
          candidate.baseBriefMaterialHash ?? 'None',
        ),
      ],
    },
    history: [
      {
        id: `${candidate.id}:generated`,
        event: 'AI candidate generated',
        actorUserId: null,
        at: candidate.generatedAt,
      },
      ...(candidate.reviewDecisions ?? []).map((decision) => ({
        id: decision.id,
        event: `Candidate ${decision.decision}`,
        actorUserId: decision.reviewerUserId,
        at: decision.decidedAt,
        rationale: decision.rationale,
      })),
      ...(candidate.applicationCommands ?? []).map((command) => ({
        id: command.id,
        event: `Application ${command.status}`,
        actorUserId: command.actorUserId,
        at: command.completedAt ?? command.createdAt,
        rationale: command.conflictReason,
      })),
    ],
    actionIds: editorialBriefCandidateActions(candidate),
    application: {
      allowed,
      status: applicationStatus,
      resultingBriefVersion: candidate.resultingBriefVersion,
      failureReason:
        candidate.applicationFailureReason ?? candidate.staleReason ?? null,
      confirmationMessage:
        'Apply this accepted Editorial Brief candidate? Applying creates or updates the governed Editorial Brief as NEEDS_REVIEW. It does not approve the Brief or change scaffold readiness by itself.',
    },
  };
}

function editorialBriefCandidateActions(
  candidate: DiagnosisEditorialBriefCandidate,
): WorkspaceActionId[] {
  if (candidate.reviewStatus === 'PENDING_REVIEW') {
    return [
      'editorialBriefCandidate.accept',
      'editorialBriefCandidate.requestChanges',
      'editorialBriefCandidate.reject',
    ];
  }
  if (
    candidate.reviewStatus === 'ACCEPTED' &&
    candidate.applicationAllowed &&
    candidate.applicationStatus !== 'SUCCESS'
  ) {
    return ['editorialBriefCandidate.apply'];
  }
  return [];
}

function editorialBriefMimicProposals(
  candidate: DiagnosisEditorialBriefCandidate,
): EditorialBriefMimicProposalViewModel[] {
  const proposed = recordValue(candidate.proposedBrief);
  const generatedDraft = recordValue(proposed.generatedDraft);
  const provenance = recordValue(proposed.provenance);
  const reviewerResolutions = new Map(
    (candidate.mimicResolutionDecisions ?? []).map((decision) => [
      decision.proposedMimicIndex,
      decision,
    ]),
  );
  const candidates = [
    ...recordArray(proposed.proposedMimicResolutions),
    ...recordArray(provenance.proposedMimicResolutions),
  ];
  const fallback = recordArray(generatedDraft.importantMimics);
  const rows = candidates.length ? candidates : fallback;
  const projections = Array.isArray((candidate as any).mimicIdentityProjection)
    ? (candidate as any).mimicIdentityProjection
    : [];

  return rows.map((row, index) => {
    const resolution = recordValue(row.resolution);
    const automaticStatus = identityStatus(
      resolution,
      candidate.diagnosisRegistryId,
    );
    const reviewerResolution = reviewerResolutions.get(index);
    const projection = projections[index] ?? {};
    const projectedId = stringValue(projection.diagnosisRegistryId);
    const status = reviewerResolution || projectedId
      ? 'RESOLVED'
      : stringValue(projection.registryCandidateId)
        ? 'AMBIGUOUS'
        : automaticStatus;
    const selectedRegistry = reviewerResolution?.selectedDiagnosisRegistry;
    const resolvedDiagnosisRegistryId =
      reviewerResolution?.selectedDiagnosisRegistryId ??
      projectedId ??
      (status === 'RESOLVED'
        ? stringValue(resolution.diagnosisRegistryId)
          : null);
    const registryCandidateId =
      stringValue(projection.registryCandidateId) ??
      stringValue(row.registryCandidateId);
    const presentationState = resolvedDiagnosisRegistryId
      ? 'RESOLVED'
      : registryCandidateId
        ? 'REGISTRY_CANDIDATE'
        : 'UNRESOLVED';
    const suggestions = recordArray(resolution.suggestions)
      .map(
        (suggestion) =>
          stringValue(suggestion.displayLabel) ??
          stringValue(suggestion.canonicalName) ??
          stringValue(suggestion.diagnosisRegistryId),
      )
      .filter((item): item is string => Boolean(item));

    return {
      id: `${candidate.id}:mimic:${index}`,
      proposalIndex: index,
      proposedName:
        stringValue(row.proposedName) ??
        stringValue(row.name) ??
        stringValue(row.diagnosis) ??
        `Mimic proposal ${index + 1}`,
      whyConfused: stringValue(row.whyConfused),
      keyDiscriminator: stringValue(row.keyDiscriminator),
      identityStatus: status,
      presentationState,
      resolutionSource: reviewerResolution
        ? 'reviewer'
        : automaticStatus === 'RESOLVED'
          ? 'automatic'
          : automaticStatus === 'AMBIGUOUS'
            ? 'ambiguous'
            : automaticStatus === 'SELF'
              ? 'self'
              : 'unresolved',
      resolvedLabel: reviewerResolution
        ? (selectedRegistry?.displayLabel ??
          selectedRegistry?.canonicalName ??
          reviewerResolution.selectedDiagnosisRegistryId)
        : status === 'RESOLVED'
          ? (stringValue(resolution.displayLabel) ??
            stringValue(resolution.canonicalName) ??
            stringValue(resolution.diagnosisRegistryId))
          : null,
      resolvedDiagnosisRegistryId,
      registryCandidateId,
      reviewerResolution: reviewerResolution
        ? {
            id: reviewerResolution.id,
            reviewerUserId: reviewerResolution.reviewerUserId,
            rationale: reviewerResolution.rationale,
            decidedAt: reviewerResolution.decidedAt,
          }
        : null,
      suggestions,
      detail:
        stringValue(resolution.matchType) ||
        typeof resolution.confidence === 'number'
          ? [
              stringValue(resolution.matchType),
              typeof resolution.confidence === 'number'
                ? `confidence ${resolution.confidence}`
                : null,
            ]
              .filter(Boolean)
              .join(' - ')
          : null,
      canResolveIdentity:
        !stringValue(projection.registryCandidateId) &&
        (Boolean(reviewerResolution) ||
          Boolean(projectedId) ||
          ['UNRESOLVED', 'AMBIGUOUS'].includes(automaticStatus)) &&
        ['PENDING_REVIEW', 'NEEDS_CHANGES'].includes(candidate.reviewStatus) &&
        candidate.applicationStatus === 'NOT_REQUESTED',
    };
  });
}

function editorialBriefQualityFindings(
  candidate: DiagnosisEditorialBriefCandidate,
): EditorialBriefQualityFindingViewModel[] {
  const validation = candidate.validation;
  const metadata = recordValue(
    validation?.metadata ?? candidate.validationMetadata,
  );
  const summary = recordValue(
    validation?.summary ?? candidate.validationSummary,
  );
  const findings = [
    ...recordArray(metadata.findings),
    ...recordArray(summary.findings),
  ];
  if (findings.length) {
    return findings.map((finding, index) =>
      qualityFindingFromRecord(finding, index),
    );
  }

  return [
    ...stringListValue(
      validation?.blockers ?? candidate.validationBlockers,
    ).map((message, index) => ({
      id: `${candidate.id}:blocker:${index}`,
      section: 'Automated assessment',
      severity: 'blocker' as const,
      message,
      affected: [],
      remediation: 'Resolve this blocker before accepting the candidate.',
      code: null,
    })),
    ...stringListValue(
      validation?.warnings ?? candidate.validationWarnings,
    ).map((message, index) => ({
      id: `${candidate.id}:warning:${index}`,
      section: 'Automated assessment',
      severity: 'warning' as const,
      message,
      affected: [],
      remediation: 'Review this warning before accepting the candidate.',
      code: null,
    })),
  ];
}

function editorialBriefAutomatedAssessment(
  candidate: DiagnosisEditorialBriefCandidate,
  findings: EditorialBriefQualityFindingViewModel[],
) {
  if (findings.some((finding) => finding.severity === 'blocker')) {
    return 'BLOCKED';
  }
  if (findings.some((finding) => finding.severity === 'warning')) {
    return 'PASS WITH WARNINGS';
  }

  const validation = candidate.validation;
  const summary = recordValue(
    validation?.summary ?? candidate.validationSummary,
  );
  const summaryStatus = stringValue(summary.status);
  if (summaryStatus === 'BLOCKED') return 'BLOCKED';
  if (summaryStatus === 'PASS_WITH_WARNINGS') return 'PASS WITH WARNINGS';
  if (summaryStatus === 'PASS') return 'PASSED';

  const status = validation?.status ?? candidate.validationStatus;
  return status === 'PASSED' || status === 'PASS' ? 'PASSED' : status;
}

function editorialBriefHighValueFindings(value: unknown): string[] {
  return projectRichEditorialBriefItems(value, (record) =>
    joinParts(
      stringValue(record.finding),
      labeledPart('Role', record.diagnosticRole),
      labeledPart('Why it matters', record.whyItMatters),
    ),
  );
}

function editorialBriefInvestigations(value: unknown): string[] {
  return projectRichEditorialBriefItems(value, (record) =>
    joinParts(
      stringValue(record.investigation),
      labeledPart('Question', record.clinicalQuestion),
      labeledPart('Role', record.role),
      labeledPart('Priority', record.priority),
      labeledPart('Expected', record.expectedInterpretation),
      labeledPart('Caution', record.caution),
    ),
  );
}

function editorialBriefManagementAnchors(value: unknown): string[] {
  return projectRichEditorialBriefItems(value, (record) =>
    joinParts(
      stringValue(record.principle),
      labeledPart('Reason', record.reason),
      labeledPart('Scope', record.scope),
    ),
  );
}

function editorialBriefPitfalls(value: unknown): string[] {
  return projectRichEditorialBriefItems(value, (record) =>
    joinParts(
      stringValue(record.mistakenReasoning),
      labeledPart('Correction', record.correctivePrinciple),
    ),
  );
}

function projectRichEditorialBriefItems(
  value: unknown,
  project: (record: Record<string, JsonValue>) => string | null,
): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        return project(item as Record<string, JsonValue>);
      }
      return null;
    })
    .filter((item): item is string => Boolean(item?.trim()));
}

function labeledPart(label: string, value: unknown): string | null {
  const text = stringValue(value);
  return text ? `${label}: ${text}` : null;
}

function joinParts(...parts: Array<string | null>) {
  const present = parts.filter((part): part is string => Boolean(part));
  return present.length ? present.join(' | ') : null;
}

function qualityFindingFromRecord(
  finding: Record<string, JsonValue>,
  index: number,
): EditorialBriefQualityFindingViewModel {
  const severity = stringValue(finding.severity);
  return {
    id:
      stringValue(finding.id) ??
      stringValue(finding.code) ??
      `finding:${index}`,
    section: labelize(
      stringValue(finding.domain) ?? stringValue(finding.section) ?? 'General',
    ),
    severity:
      severity === 'blocker' || severity === 'warning' || severity === 'info'
        ? severity
        : 'warning',
    message:
      stringValue(finding.message) ??
      stringValue(finding.detail) ??
      'Automated quality finding requires review.',
    affected: stringListValue(finding.affectedPaths ?? finding.affected),
    remediation: stringValue(finding.remediation),
    code: stringValue(finding.code),
  };
}

function identityStatus(
  resolution: Record<string, JsonValue>,
  diagnosisRegistryId: string,
): EditorialBriefMimicProposalViewModel['identityStatus'] {
  const status = stringValue(resolution.status);
  const resolvedId = stringValue(resolution.diagnosisRegistryId);
  if (resolvedId && resolvedId === diagnosisRegistryId) return 'SELF';
  if (status === 'RESOLVED' && resolvedId) return 'RESOLVED';
  if (status === 'AMBIGUOUS') return 'AMBIGUOUS';
  return 'UNRESOLVED';
}

function buildTeachingRulesBoard(
  workspace: DiagnosisEditorialWorkspace,
  diagnosticReasoning: DiagnosticReasoningViewModel,
  semanticState: WorkspaceSemanticState,
): TeachingRulesBoardViewModel {
  const rules = workspace.teachingRules.items.map((rule) =>
    mapTeachingRuleCard(rule, diagnosticReasoning),
  );
  const authoritativeRuleIds = new Set(
    semanticState.clinicalTeachingPoints.authoritativeRuleIds,
  );
  const activeRules = rules.filter((rule) => authoritativeRuleIds.has(rule.id));
  const candidateRules = rules.filter(
    (rule) =>
      !authoritativeRuleIds.has(rule.id) &&
      ['CANDIDATE', 'NEEDS_REVIEW'].includes(rule.status),
  );
  const weakRules = rules.filter(
    (rule) =>
      authoritativeRuleIds.has(rule.id) &&
      (rule.tone === 'warning' ||
        rule.tone === 'danger' ||
        !rule.supportsDiagnosticDiscrimination),
  );
  const warningCount =
    weakRules.length +
    semanticState.clinicalTeachingPoints.candidateCount +
    semanticState.clinicalTeachingPoints.needsReviewCount;

  return {
    id: 'teachingRules',
    label: 'Authoritative Teaching Points',
    question: 'Clinical teaching point authority',
    verdict:
      semanticState.clinicalTeachingPoints.authoritativeCount > 0
        ? `${semanticState.clinicalTeachingPoints.authoritativeCount} authoritative, ${semanticState.clinicalTeachingPoints.candidateCount + semanticState.clinicalTeachingPoints.needsReviewCount} candidate/review teaching point(s).`
        : rules.length
          ? 'Teaching points exist, but none are authoritative yet.'
          : 'No governed teaching points have been created yet.',
    tone:
      semanticState.clinicalTeachingPoints.state === 'READY'
        ? warningCount
          ? 'warning'
          : 'success'
        : semanticState.clinicalTeachingPoints.state === 'BLOCKED'
          ? 'danger'
          : 'warning',
    itemCount: rules.length,
    activeRules,
    candidateRules,
    weakRules,
    authoritativeCount: semanticState.clinicalTeachingPoints.authoritativeCount,
    needsReviewCount: semanticState.clinicalTeachingPoints.needsReviewCount,
    candidateCount: semanticState.clinicalTeachingPoints.candidateCount,
    generationAction: actionFromWorkspace(
      workspace,
      'generate-teaching-rule-candidates',
      'teachingRule.generateCandidates',
    ),
    generationBlockedReason:
      workspace.scaffoldReadiness?.scaffold.ready === false &&
      workspace.scaffoldReadiness.scaffold.nextAction !==
        'Generate Teaching Rule Candidates'
        ? workspace.scaffoldReadiness.scaffold.summary
        : null,
  };
}

function mapTeachingRuleCard(
  rule: DiagnosisTeachingRule,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): TeachingRuleCardViewModel {
  const warnings = rule.reasoningQualityWarnings ?? [];
  const supportsDiagnosticDiscrimination =
    rule.appliesToGraph ||
    rule.category === 'differential_concept' ||
    rule.category === 'pitfall_concept' ||
    diagnosticReasoning.discriminatorMap.some((discriminator) =>
      discriminator.label.toLowerCase().includes(rule.title.toLowerCase()),
    );
  const needsReview = ['CANDIDATE', 'NEEDS_REVIEW', 'DEPRECATED'].includes(
    rule.status,
  );

  return {
    id: rule.id,
    currentRevisionId: rule.currentRevisionId,
    version: rule.version,
    title: rule.title,
    category: rule.category,
    importance: rule.importance,
    status: rule.status,
    rationale: rule.rationale,
    appliesToEducation: rule.appliesToEducation,
    appliesToCaseGeneration: rule.appliesToCaseGeneration,
    appliesToGraph: rule.appliesToGraph,
    supportsDiagnosticDiscrimination,
    warnings,
    raw: rule,
    tone:
      rule.status === 'DEPRECATED'
        ? 'danger'
        : warnings.length || needsReview || !supportsDiagnosticDiscrimination
          ? 'warning'
          : 'success',
  };
}

function buildDiagnosticReasoningBoard(
  diagnosticReasoning: DiagnosticReasoningViewModel,
  reviewQueueItems: ReviewQueueItemViewModel[],
): DiagnosticReasoningBoardViewModel {
  return {
    id: 'diagnosticReasoning',
    label: 'Diagnostic Reasoning',
    question: 'Differential diagnosis support',
    verdict: diagnosticReasoning.coreDiagnosticClaim.supportSummary,
    tone: toneFromSupport(diagnosticReasoning.coreDiagnosticClaim.supportLevel),
    itemCount: diagnosticReasoning.diagnosticComparisons.length,
    coreClaim: diagnosticReasoning.coreDiagnosticClaim,
    comparisons: diagnosticReasoning.diagnosticComparisons,
    discriminators: diagnosticReasoning.discriminatorMap,
    narratives: diagnosticReasoning.reasoningNarratives,
    teachingRisks: diagnosticReasoning.teachingRisks,
    pendingActions: reviewQueueItems.filter(
      (item) => item.groupId === 'diagnosticReasoning',
    ),
  };
}

function buildEvidenceBoard(
  knowledge: KnowledgeGraphViewModel,
): EvidenceBoardViewModel {
  const blockerCount = knowledge.evidence.unsupportedClaims.filter(
    (claim) => claim.blocksPublication,
  ).length;
  const warningCount =
    knowledge.evidence.candidates.length +
    knowledge.evidence.lowTrust.length +
    knowledge.evidence.unsupportedClaims.length;

  return {
    id: 'evidence',
    label: 'Evidence Support',
    question: 'Evidence support review',
    verdict: `${knowledge.evidence.active.length} active, ${knowledge.evidence.candidates.length} candidate evidence relationship(s).`,
    tone: blockerCount ? 'danger' : warningCount ? 'warning' : 'success',
    itemCount: knowledge.evidence.relationships.length,
    activeRelationships: knowledge.evidence.active,
    candidateRelationships: knowledge.evidence.candidates,
    lowTrustRelationships: knowledge.evidence.lowTrust,
    unsupportedClaims: knowledge.evidence.unsupportedClaims,
    coverage: knowledge.evidence.coverage,
  };
}

function buildDifferentialsBoard(
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): DifferentialsBoardViewModel {
  const weakComparisons = diagnosticReasoning.diagnosticComparisons.filter(
    (comparison) =>
      comparison.confidence === 'weak' ||
      comparison.verdict !== 'target_beats_mimic',
  );
  const blockerCount = diagnosticReasoning.publicationReasoningBlockers.length;
  const warningCount =
    weakComparisons.length +
    knowledge.differentials.unresolvedMappings.length +
    knowledge.differentials.discriminatorGaps.length;

  return {
    id: 'differentials',
    label: 'Differentials',
    question: 'Mimic distinction coverage',
    verdict: `${diagnosticReasoning.diagnosticComparisons.length} A-vs-B comparison(s), ${weakComparisons.length} weak comparison(s).`,
    tone: blockerCount ? 'danger' : warningCount ? 'warning' : 'success',
    itemCount: knowledge.differentials.linkedMimics.length,
    linkedMimics: knowledge.differentials.linkedMimics,
    unresolvedMappings: knowledge.differentials.unresolvedMappings,
    discriminatorGaps: knowledge.differentials.discriminatorGaps,
    weakComparisons,
  };
}

function buildReasoningPathsBoard(
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): ReasoningPathsBoardViewModel {
  const candidatePaths = knowledge.reasoning.paths.filter(
    (path) => path.status === 'CANDIDATE',
  );
  const blockerCount = knowledge.reasoning.ungroundedWarnings.filter(
    (warning) => warning.severity === 'blocker',
  ).length;
  const warningCount =
    knowledge.reasoning.weakPaths.length +
    diagnosticReasoning.reasoningNarratives.filter(
      (narrative) => narrative.readiness !== 'strong',
    ).length;

  return {
    id: 'reasoningPaths',
    label: 'Reasoning Paths',
    question: 'Reasoning path review',
    verdict: `${knowledge.reasoning.activePaths.length} active, ${knowledge.reasoning.weakPaths.length} weak path(s).`,
    tone: blockerCount ? 'danger' : warningCount ? 'warning' : 'success',
    itemCount: knowledge.reasoning.paths.length,
    activePaths: knowledge.reasoning.activePaths,
    candidatePaths,
    weakPaths: knowledge.reasoning.weakPaths,
    generationReadyPaths: knowledge.reasoning.generationReadyPaths,
    narratives: diagnosticReasoning.reasoningNarratives,
  };
}

function buildTeachingVerdict(semanticState: WorkspaceSemanticState): string {
  if (semanticState.teachingPlan.state === 'NOT_STARTED') {
    return 'Teaching scaffold is blocked until an Editorial Brief is generated.';
  }

  if (semanticState.teachingPlan.state === 'BLOCKED') {
    return 'Teaching scaffold is blocked until the Editorial Brief is reviewed.';
  }

  if (semanticState.teachingPlan.state === 'READY') {
    if (semanticState.authoring.cases.state === 'BLOCKED') {
      return 'Teaching Plan is ready; case authoring is blocked by a separate generation gate.';
    }
    if (
      semanticState.curriculum.state === 'GAPS_PRESENT' ||
      semanticState.curriculum.state === 'PARTIALLY_COVERED'
    ) {
      return 'Teaching Plan is ready; downstream curriculum realization needs work.';
    }
    if (
      semanticState.curriculum.state === 'NOT_AUTHORED' ||
      semanticState.curriculum.state === 'NOT_ASSESSED'
    ) {
      return 'Teaching Plan is ready; curriculum has not been realized yet.';
    }
    return 'Teaching Plan is ready for downstream authoring and review.';
  }

  return 'Teaching Plan needs clinical review before downstream authoring.';
}

function buildDiagnosticCasesBoard(
  caseReasoning: CaseReasoningViewModel,
  knowledge: KnowledgeGraphViewModel,
  clinicalCaseDrafts: WorkspaceClinicalCaseDraft[] = [],
): DiagnosticCasesBoardViewModel {
  const blockers = caseReasoning.cases.filter(
    (caseItem) => caseItem.quality === 'blocked',
  ).length;
  const warnings = caseReasoning.cases.filter(
    (caseItem) => caseItem.quality === 'watch',
  ).length;

  const draftPackets = clinicalCaseDrafts.map(
    buildClinicalCaseDraftReviewPacket,
  );

  return {
    id: 'diagnosticCases',
    label: 'Diagnostic Cases',
    question: 'Diagnostic reasoning coverage',
    verdict: caseReasoning.cases.length
      ? `${caseReasoning.cases.length} case reasoning projection(s), ${draftPackets.length} draft packet(s), ${blockers} blocked.`
      : 'No diagnostic cases are projected yet.',
    tone: blockers ? 'danger' : warnings ? 'warning' : 'success',
    itemCount: caseReasoning.cases.length + draftPackets.length,
    cases: caseReasoning.cases,
    clinicalCaseDraftPackets: draftPackets,
    clueRevisionDrafts: knowledge.cases.clueRevisionDrafts.filter((draft) =>
      [
        'DRAFT',
        'REVIEW_REQUIRED',
        'PENDING_REVIEW',
        'NEEDS_CHANGES',
        'pending',
        'needs_review',
      ].includes(draft.status),
    ),
  };
}

function buildClueProgressionBoard(
  caseReasoning: CaseReasoningViewModel,
): ClueProgressionBoardViewModel {
  const blockers = caseReasoning.clueProgression.filter(
    (item) => item.leakRisk || item.tone === 'danger',
  ).length;
  const warnings = caseReasoning.clueProgression.filter(
    (item) => item.tone === 'warning',
  ).length;

  return {
    id: 'clueProgression',
    label: 'Clue Progression',
    question: 'Clue progression review',
    verdict: caseReasoning.clueProgression.length
      ? `${caseReasoning.clueProgression.length} clue progression timeline(s).`
      : 'No clue progression analysis is available yet.',
    tone: blockers ? 'danger' : warnings ? 'warning' : 'success',
    itemCount: caseReasoning.clueProgression.length,
    cases: caseReasoning.clueProgression,
  };
}

function buildCaseReasoningCoverageBoard(
  caseReasoning: CaseReasoningViewModel,
): CaseReasoningCoverageBoardViewModel {
  const gapCount = caseReasoning.reasoningCoverage.filter(
    (row) => !row.casesCovered || row.tone === 'danger',
  ).length;
  const warningCount = caseReasoning.reasoningCoverage.filter(
    (row) => row.tone === 'warning',
  ).length;

  return {
    id: 'reasoningCoverage',
    label: 'Reasoning Coverage',
    question: 'Case reasoning coverage',
    verdict: caseReasoning.reasoningCoverage.length
      ? `${caseReasoning.reasoningCoverage.length} diagnostic comparison coverage row(s).`
      : 'No diagnostic comparison coverage rows are projected yet.',
    tone: gapCount ? 'danger' : warningCount ? 'warning' : 'success',
    itemCount: caseReasoning.reasoningCoverage.length,
    rows: caseReasoning.reasoningCoverage,
    gapCount,
  };
}

function buildDiscriminatorCoverageBoard(
  caseReasoning: CaseReasoningViewModel,
): DiscriminatorCoverageBoardViewModel {
  const gapCount = caseReasoning.discriminatorCoverage.filter(
    (row) => !row.casesCovered || row.tone === 'danger',
  ).length;
  const warningCount = caseReasoning.discriminatorCoverage.filter(
    (row) => row.tone === 'warning',
  ).length;

  return {
    id: 'discriminatorCoverage',
    label: 'Discriminator Coverage',
    question: 'Discriminator teaching coverage',
    verdict: caseReasoning.discriminatorCoverage.length
      ? `${caseReasoning.discriminatorCoverage.length} discriminator coverage row(s).`
      : 'No discriminator coverage rows are projected yet.',
    tone: gapCount ? 'danger' : warningCount ? 'warning' : 'success',
    itemCount: caseReasoning.discriminatorCoverage.length,
    rows: caseReasoning.discriminatorCoverage,
    gapCount,
  };
}

function buildEducationBoard(
  contentCoverage: ContentCoverageViewModel,
  workspace: DiagnosisEditorialWorkspace,
  candidatePackets: EducationCandidatePacketViewModel[],
  revisionPacket: EducationRevisionPacketViewModel | null,
  standingSummary: ReturnType<
    typeof buildEducationWorkPackets
  >['standingSummary'],
): EducationBoardViewModel {
  const blockers = contentCoverage.education.filter(
    (section) => section.tone === 'danger',
  ).length;
  const warnings = contentCoverage.education.filter(
    (section) => section.tone === 'warning',
  ).length;

  return {
    id: 'education',
    label: 'Learner Content',
    question: 'Learner content quality',
    verdict: contentCoverage.education.length
      ? `${contentCoverage.education.length} education section projection(s); ${workspace.education.status} status.`
      : 'No education content has been projected yet.',
    tone: blockers
      ? 'danger'
      : warnings || !workspace.education.id
        ? 'warning'
        : 'success',
    itemCount: contentCoverage.education.length,
    sections: contentCoverage.education,
    coverage: contentCoverage.coverage,
    teachingRisks: contentCoverage.teachingRisks.filter(
      (risk) => risk.targetBoard === 'education',
    ),
    candidatePackets,
    revisionPacket,
    generationAction: actionFromWorkspace(
      workspace,
      'generate-education',
      'education.generate',
    ),
    standingSummary,
  };
}

function buildScoringSystemsBoard(
  contentCoverage: ContentCoverageViewModel,
): ScoringSystemsBoardViewModel {
  const gaps = contentCoverage.scoringSystems.filter(
    (system) => system.issues.length > 0,
  ).length;

  return {
    id: 'scoringSystems',
    label: 'Scoring Systems',
    question: 'Scoring system coverage',
    verdict: contentCoverage.scoringSystems.length
      ? `${contentCoverage.scoringSystems.length} scoring system projection(s), ${gaps} gap(s).`
      : 'No scoring systems are projected from the current education payload.',
    tone: gaps
      ? 'warning'
      : contentCoverage.scoringSystems.length
        ? 'success'
        : 'neutral',
    itemCount: contentCoverage.scoringSystems.length,
    scoringSystems: contentCoverage.scoringSystems,
  };
}

function buildMnemonicsBoard(
  contentCoverage: ContentCoverageViewModel,
): MnemonicsBoardViewModel {
  const gaps = contentCoverage.mnemonics.filter(
    (mnemonic) => mnemonic.issues.length > 0,
  ).length;

  return {
    id: 'mnemonics',
    label: 'Mnemonics',
    question: 'Memory aid coverage',
    verdict: contentCoverage.mnemonics.length
      ? `${contentCoverage.mnemonics.length} mnemonic projection(s), ${gaps} gap(s).`
      : 'No mnemonic-like pearls are projected from the current education payload.',
    tone: gaps
      ? 'warning'
      : contentCoverage.mnemonics.length
        ? 'success'
        : 'neutral',
    itemCount: contentCoverage.mnemonics.length,
    mnemonics: contentCoverage.mnemonics,
  };
}

function buildRecallPromptsBoard(
  contentCoverage: ContentCoverageViewModel,
): RecallPromptsBoardViewModel {
  const weakPrompts = contentCoverage.recallPrompts.filter(
    (prompt) => prompt.reasoningDepth === 'definition_only',
  ).length;

  return {
    id: 'recallPrompts',
    label: 'Recall Prompts',
    question: 'Recall prompt quality',
    verdict: contentCoverage.recallPrompts.length
      ? `${contentCoverage.recallPrompts.length} recall prompt projection(s), ${weakPrompts} definition-only.`
      : 'No recall prompts are projected from the current education payload.',
    tone: weakPrompts
      ? 'warning'
      : contentCoverage.recallPrompts.length
        ? 'success'
        : 'neutral',
    itemCount: contentCoverage.recallPrompts.length,
    recallPrompts: contentCoverage.recallPrompts,
  };
}

function buildContentVerdict(
  contentCoverage: ContentCoverageViewModel,
): string {
  const missingEducation = contentCoverage.education.some(
    (section) => section.status === 'not_authored',
  );
  const blockingClaims = contentCoverage.teachingRisks.filter(
    (risk) =>
      risk.title === 'Unsupported education claim' &&
      risk.severity === 'blocker',
  ).length;
  const missingReasoningCoverage = contentCoverage.teachingRisks.filter(
    (risk) => risk.title === 'Missing reasoning coverage in education',
  ).length;
  const missingDiscriminatorCoverage = contentCoverage.teachingRisks.filter(
    (risk) => risk.title === 'Missing education support for discriminator',
  ).length;
  const scoringGaps = contentCoverage.teachingRisks.filter(
    (risk) => risk.targetBoard === 'scoringSystems',
  ).length;
  const recallIssues = contentCoverage.teachingRisks.filter(
    (risk) => risk.targetBoard === 'recallPrompts',
  ).length;

  if (missingEducation) {
    return 'Learner-facing Education has not been authored yet.';
  }

  if (blockingClaims > 0) {
    return `${blockingClaims} unsupported education claim(s) block safe content review.`;
  }

  if (missingReasoningCoverage > 0) {
    return `${missingReasoningCoverage} diagnostic reasoning coverage gap(s) in learner-facing content.`;
  }

  if (missingDiscriminatorCoverage > 0) {
    return `${missingDiscriminatorCoverage} discriminator(s) need education support.`;
  }

  if (scoringGaps > 0) {
    return `${scoringGaps} scoring-system teaching gap(s) need review.`;
  }

  if (recallIssues > 0) {
    return `${recallIssues} recall prompt(s) test memorization more than reasoning.`;
  }

  return 'Learner-facing content aligns with the current reasoning projection.';
}

function buildCasesVerdict(caseReasoning: CaseReasoningViewModel): string {
  const reasoningGaps = caseReasoning.reasoningCoverage.filter(
    (row) => !row.casesCovered,
  ).length;
  const clueRisks = caseReasoning.clueProgression.filter(
    (item) =>
      item.leakRisk || item.tone === 'warning' || item.tone === 'danger',
  ).length;
  const discriminatorGaps = caseReasoning.discriminatorCoverage.filter(
    (row) => !row.casesCovered,
  ).length;

  if (reasoningGaps > 0) {
    return `${reasoningGaps} diagnostic comparison(s) lack case support.`;
  }

  if (clueRisks > 0) {
    return `${clueRisks} clue progression risk(s) need review before cases can teach safely.`;
  }

  if (discriminatorGaps > 0) {
    return `${discriminatorGaps} discriminator(s) are not yet taught in cases.`;
  }

  if (!caseReasoning.cases.length) {
    return 'No diagnostic cases are available yet.';
  }

  return 'Cases currently align with the projected diagnostic reasoning.';
}

function buildReviewQueueItems(
  reviewItems: KnowledgeReviewItem[],
  diagnosticReasoning: DiagnosticReasoningViewModel,
  caseReviewItems: KnowledgeReviewItem[] = [],
  caseGovernanceItems: CaseReasoningCardViewModel[] = [],
  contentReviewItems: KnowledgeReviewItem[] = [],
  clinicalCaseDrafts: WorkspaceClinicalCaseDraft[] = [],
  educationCandidates: DiagnosisEducationCandidate[] = [],
  workspace?: DiagnosisEditorialWorkspace,
): ReviewQueueItemViewModel[] {
  const reasoningReviewItems = diagnosticReasoning.teachingRisks.map(
    (risk) => ({
      id: `diagnostic-risk:${risk.id}`,
      kind: 'reasoning_path' as const,
      severity: risk.severity,
      title: risk.title,
      detail: risk.detail,
      targetWorkflow: 'reasoning' as const,
      targetBoard: 'differentials' as const,
      sourceId:
        risk.reasoningPathId ?? risk.caseId ?? risk.comparisonId ?? null,
      groupId: 'diagnosticReasoning' as const,
      editorialReason: risk.detail,
      metadata: [
        risk.comparisonId ? `Comparison ${risk.comparisonId}` : null,
        risk.caseId ? `Case ${risk.caseId}` : null,
        risk.reasoningPathId ? `Path ${risk.reasoningPathId}` : null,
      ].filter((item): item is string => Boolean(item)),
    }),
  );

  return sortReviewQueueItems([
    ...reviewItems.map((item) => ({
      ...item,
      groupId: groupForReviewItem(item),
      editorialReason: editorialReasonForReviewItem(item),
      metadata: metadataForReviewItem(item),
    })),
    ...caseReviewItems.map((item) => ({
      ...item,
      groupId: groupForReviewItem(item),
      editorialReason: editorialReasonForReviewItem(item),
      metadata: metadataForReviewItem(item),
    })),
    ...caseGovernanceItems.flatMap(mapCaseGovernanceQueueItem),
    ...contentReviewItems.map((item) => ({
      ...item,
      groupId: groupForReviewItem(item),
      editorialReason: editorialReasonForReviewItem(item),
      metadata: metadataForReviewItem(item),
    })),
    ...clinicalCaseDrafts.flatMap(mapClinicalCaseDraftQueueItem),
    ...educationCandidates.flatMap(mapEducationCandidateQueueItem),
    ...(workspace?.editorialBriefCandidates?.items ?? []).flatMap(
      mapEditorialBriefCandidateQueueItem,
    ),
    ...mapEditorialBriefQueueItems(workspace),
    ...mapEducationGovernanceQueueItems(workspace),
    ...reasoningReviewItems,
  ]);
}

function mapEditorialBriefCandidateQueueItem(
  candidate: DiagnosisEditorialBriefCandidate,
): ReviewQueueItemViewModel[] {
  if (candidate.reviewStatus === 'PENDING_REVIEW') {
    return [
      {
        id: `editorial-brief-candidate-review:${candidate.id}`,
        kind: 'editorial_brief_candidate',
        severity: candidate.validation?.blockerCount ? 'blocker' : 'warning',
        title: 'Review Editorial Brief candidate',
        detail:
          firstStringValueFromCandidate(candidate, 'summary') ??
          'An AI Editorial Brief candidate needs a human review decision.',
        targetWorkflow: 'teaching',
        targetBoard: 'editorialBrief',
        sourceId: candidate.id,
        reviewStatus: candidate.reviewStatus,
        raw: { candidateId: candidate.id },
        groupId: 'drafts',
        editorialReason:
          'AI candidate content is not a governed Editorial Brief until it is accepted and separately applied.',
        metadata: [
          `Generated: ${formatDate(candidate.generatedAt)}`,
          `Assessment: ${candidate.validation?.status ?? candidate.validationStatus}`,
          `Application: ${candidate.applicationStatus}`,
        ],
      },
    ];
  }

  if (
    candidate.reviewStatus === 'ACCEPTED' &&
    candidate.applicationStatus !== 'SUCCESS'
  ) {
    return [
      {
        id: `editorial-brief-candidate-apply:${candidate.id}`,
        kind: 'editorial_brief_candidate',
        severity: candidate.applicationAllowed ? 'warning' : 'blocker',
        title: candidate.applicationAllowed
          ? 'Apply accepted Editorial Brief candidate'
          : 'Accepted Editorial Brief candidate is stale',
        detail:
          candidate.staleReason ??
          'The accepted candidate can be applied to create or update the governed Editorial Brief as NEEDS_REVIEW.',
        targetWorkflow: 'teaching',
        targetBoard: 'editorialBrief',
        sourceId: candidate.id,
        reviewStatus: candidate.reviewStatus,
        raw: { candidateId: candidate.id },
        groupId: 'drafts',
        editorialReason:
          'Candidate acceptance did not change the governed Brief. Application remains a separate controlled step.',
        metadata: [
          `Candidate: ${candidate.id}`,
          `Application: ${candidate.applicationStatus}`,
          candidate.baseBriefVersion
            ? `Base Brief: v${candidate.baseBriefVersion}`
            : 'Base Brief: none',
        ],
      },
    ];
  }

  return [];
}

function firstStringValueFromCandidate(
  candidate: DiagnosisEditorialBriefCandidate,
  key: string,
): string | null {
  const proposed = recordValue(candidate.proposedBrief);
  const draft = recordValue(proposed.generatedDraft);
  const mapped = recordValue(proposed.mappedBriefPayload);
  return stringValue(draft[key]) ?? stringValue(mapped[key]);
}

function mapEditorialBriefQueueItems(
  workspace: DiagnosisEditorialWorkspace | undefined,
): ReviewQueueItemViewModel[] {
  const brief = workspace?.editorialBrief;
  if (!workspace || !brief?.version) {
    return [];
  }

  const briefAuthority = workspace.scaffoldReadiness?.authority?.brief;
  const lacksExactApproval =
    isBriefAuthorityPresent(briefAuthority) &&
    briefAuthority?.authoritative === false;
  const reviewableStatus = ['DRAFT', 'NEEDS_REVIEW'].includes(
    brief.status ?? '',
  );
  if (!reviewableStatus && !lacksExactApproval) {
    return [];
  }

  return [
    {
      id: `editorial-brief-review:${workspace.diagnosis.id}:${brief.version}`,
      kind: 'editorial_brief',
      severity: 'warning',
      title: 'Review Editorial Brief',
      detail:
        brief.summary ??
        'The Editorial Brief exists but must be reviewed before scaffold use.',
      targetWorkflow: 'teaching',
      targetBoard: 'editorialBrief',
      sourceId: workspace.diagnosis.id,
      reviewStatus: brief.status,
      raw: {
        diagnosisRegistryId: workspace.diagnosis.id,
        expectedVersion: brief.version,
        version: brief.version,
        authoritative: briefAuthority?.authoritative ?? null,
        authorityBlockers: briefAuthority?.blockers ?? [],
      },
      groupId: 'drafts',
      editorialReason:
        'The diagnosis scaffold cannot drive Teaching Rule generation until the Editorial Brief is approved or active.',
      metadata: [
        `Diagnosis: ${workspace.diagnosis.id}`,
        `Version: v${brief.version}`,
        `Status: ${brief.status}`,
      ],
    },
  ];
}

function mapEducationGovernanceQueueItems(
  workspace: DiagnosisEditorialWorkspace | undefined,
): ReviewQueueItemViewModel[] {
  if (!workspace?.educationGovernance || !workspace.education.id) {
    return [];
  }

  const governance = workspace.educationGovernance;
  const items: ReviewQueueItemViewModel[] = [];
  if (governance.reviewAction && governance.currentRevisionId) {
    items.push({
      id: `education-revision-review:${workspace.education.id}:${governance.currentRevisionId}`,
      kind: 'education_revision',
      severity: 'warning',
      title: 'Review exact Education revision',
      detail: `Current Education ${versionLabel(governance.currentVersion)} requires an exact revision decision.`,
      targetWorkflow: 'content',
      targetBoard: 'education',
      sourceId: governance.currentRevisionId,
      reviewStatus: 'NEEDS_REVIEW',
      raw: {
        educationId: workspace.education.id,
        revisionId: governance.currentRevisionId,
        expectedVersion: governance.currentVersion,
      },
      groupId: 'governance',
      editorialReason:
        'Applied Education material is awaiting exact revision approval; approval does not publish it.',
      metadata: [
        `Education: ${workspace.education.id}`,
        `Revision: ${governance.currentRevisionId}`,
        `Version: ${versionLabel(governance.currentVersion)}`,
      ],
    });
  }

  const readiness = governance.publicationReadiness;
  if (readiness && governance.currentRevisionId) {
    const ready = readiness.result === 'READY';
    const alreadyStanding =
      governance.standingPublication?.educationRevisionId ===
        readiness.educationRevisionId &&
      governance.standingPublication?.standing === 'AUTHORIZED';
    if (ready && alreadyStanding) {
      return items;
    }
    items.push({
      id: `education-publication:${readiness.educationId}:${readiness.educationRevisionId}`,
      kind: 'education_publication',
      severity: ready ? 'warning' : 'blocker',
      title: ready
        ? 'Authorize exact Education publication'
        : 'Resolve Education publication blockers',
      detail: `${readiness.result}; ${readiness.blockers.length} blocker(s), ${readiness.warnings.length} warning(s).`,
      targetWorkflow: 'publish',
      targetBoard: 'publicationReadiness',
      sourceId: readiness.educationRevisionId,
      reviewStatus: readiness.result,
      raw: {
        educationId: readiness.educationId,
        revisionId: readiness.educationRevisionId,
        expectedVersion: readiness.version,
        expectedApprovalDecisionId: readiness.approvalDecisionId,
        expectedActivePublicationDecisionId:
          readiness.activePublicationDecisionId,
        publicationDecisionId: governance.standingPublication?.id,
        ready,
      },
      groupId: ready ? 'governance' : 'publicationBlockers',
      editorialReason: ready
        ? 'This approved Education revision is ready for separate publication authorization.'
        : 'Education publication authorization is blocked until readiness passes.',
      metadata: [
        `Education: ${readiness.educationId}`,
        `Revision: ${readiness.educationRevisionId}`,
        `Version: v${readiness.version}`,
      ],
    });
  }

  return items;
}

function mapEducationCandidateQueueItem(
  candidate: DiagnosisEducationCandidate,
): ReviewQueueItemViewModel[] {
  const staleAccepted =
    candidate.reviewStatus === 'ACCEPTED' &&
    (!candidate.applicationAllowed || candidate.stale);
  if (
    candidate.reviewStatus !== 'PENDING_REVIEW' &&
    !candidate.applicationAllowed &&
    !staleAccepted
  ) {
    return [];
  }

  const apply =
    candidate.reviewStatus === 'ACCEPTED' &&
    candidate.applicationAllowed &&
    !candidate.stale;
  return [
    {
      id: apply
        ? `education-candidate-apply:${candidate.id}`
        : staleAccepted
          ? `education-candidate-stale:${candidate.id}`
          : `education-candidate:${candidate.id}`,
      kind: 'education_candidate',
      severity:
        staleAccepted || (candidate.validation?.blockerCount ?? 0) > 0
          ? 'blocker'
          : 'warning',
      title: apply
        ? 'Apply accepted Education candidate'
        : staleAccepted
          ? 'Resolve stale Education candidate'
          : 'Review generated Education candidate',
      detail:
        candidate.scope === 'SECTION' && candidate.section
          ? `Proposed ${candidate.section} section from Education version ${candidate.baseEducationVersion ?? 'new'}.`
          : `Proposed whole Education from version ${candidate.baseEducationVersion ?? 'new'}.`,
      targetWorkflow: 'content',
      targetBoard: 'education',
      sourceId: candidate.id,
      reviewStatus: staleAccepted ? 'STALE_ACCEPTED' : candidate.reviewStatus,
      raw: candidate,
      groupId: 'drafts',
      editorialReason: apply
        ? 'Accepted Education candidate is awaiting separate controlled application.'
        : staleAccepted
          ? 'Education changed after this candidate was accepted; nothing has been applied and the current Education state must be reviewed.'
          : 'AI-generated Education remains candidate knowledge until human review.',
      metadata: [
        `Scope: ${candidate.scope}`,
        candidate.section ? `Section: ${candidate.section}` : null,
        `Validation: ${candidate.validation?.status ?? candidate.validationStatus}`,
        `Candidate: ${candidate.id}`,
      ].filter((item): item is string => Boolean(item)),
    },
  ];
}

function mapClinicalCaseDraftQueueItem(
  draft: WorkspaceClinicalCaseDraft,
): ReviewQueueItemViewModel[] {
  if (draft.reviewStatus !== 'PENDING_REVIEW' && !draft.applicationAllowed) {
    return [];
  }

  const apply = draft.reviewStatus === 'ACCEPTED' && draft.applicationAllowed;
  const item: ReviewQueueItemViewModel = {
    id: apply
      ? `clinical-case-draft-apply:${draft.id}`
      : `clinical-case-draft:${draft.id}`,
    kind: 'clinical_case_draft',
    severity: draft.validation.blockerCount > 0 ? 'blocker' : 'warning',
    title: apply
      ? 'Apply accepted Clinical Case Draft'
      : 'Review generated Clinical Case Draft',
    detail:
      draft.sourceIssueSummary ??
      draft.generatedCase.summary ??
      draft.generationPurposeLabel,
    targetWorkflow: 'cases',
    targetBoard: 'diagnosticCases',
    sourceId: draft.id,
    reviewStatus: draft.reviewStatus,
    raw: draft,
    groupId: 'drafts',
    editorialReason: apply
      ? 'Accepted draft is awaiting separate controlled application.'
      : 'Generated candidate case needs a human review decision before it can be applied.',
    metadata: [
      `Diagnosis: ${draft.diagnosisDisplayName}`,
      `Validation: ${draft.validation.status}`,
      `Draft: ${draft.id}`,
    ],
  };

  return [item];
}

function mapCaseGovernanceQueueItem(
  caseItem: CaseReasoningCardViewModel,
): ReviewQueueItemViewModel[] {
  const governance = caseItem.revisionGovernance;
  const revisionId = governance?.currentRevision?.id;
  if (!governance || !revisionId) return [];

  if (!governance.app006Approval.approved) {
    const hasActiveReview = Boolean(governance.review.activeReviewId);
    return [
      {
        id: hasActiveReview
          ? `case-revision-approval:${caseItem.id}:${revisionId}`
          : `case-revision-review:${caseItem.id}:${revisionId}`,
        kind: 'case_revision',
        severity: hasActiveReview ? 'warning' : 'blocker',
        title: hasActiveReview
          ? 'Approve exact CaseRevision'
          : 'Start CaseRevision review',
        detail: caseItem.title,
        targetWorkflow: 'cases',
        targetBoard: 'diagnosticCases',
        sourceId: caseItem.id,
        reviewStatus: hasActiveReview ? 'IN_REVIEW' : 'NEEDS_REVIEW',
        raw: {
          caseId: caseItem.id,
          revisionId,
          reviewId: governance.review.activeReviewId,
        },
        groupId: 'governance',
        editorialReason: hasActiveReview
          ? 'The current CaseRevision has an active review and needs APP-006 governed approval.'
          : 'The applied case has a current CaseRevision but no active revision review.',
        metadata: [
          `Case: ${caseItem.id}`,
          `Revision: ${revisionId}`,
          `Status: ${caseItem.status}`,
        ],
      },
    ];
  }

  const readiness = governance.publication.readiness;
  if (!governance.publication.authorized) {
    return [
      {
        id: `publication-authorization:${caseItem.id}:${revisionId}`,
        kind: 'publication_authorization',
        severity: readiness?.result === 'READY' ? 'warning' : 'blocker',
        title: 'Authorize exact revision publication',
        detail: readiness
          ? `${readiness.result}; ${readiness.blockers.length} blocker(s), ${readiness.warnings.length} warning(s).`
          : 'Publication readiness has not been projected for this revision.',
        targetWorkflow: 'publish',
        targetBoard: 'publicationReadiness',
        sourceId: caseItem.id,
        reviewStatus: readiness?.result ?? 'BLOCKED',
        raw: {
          caseId: caseItem.id,
          revisionId,
          expectedApprovalDecisionId: readiness?.approvalDecisionId ?? null,
          expectedMaterialContextHash: readiness?.materialContextHash ?? null,
          expectedValidationRunId: readiness?.validationRunId ?? null,
          expectedActivePublicationDecisionId:
            readiness?.activePublicationDecisionId ?? null,
          ready: readiness?.result === 'READY',
        },
        groupId: 'governance',
        editorialReason:
          readiness?.result === 'READY'
            ? 'APP-006 approval and validation are ready for APP-008A publication authorization.'
            : 'APP-008A publication authorization is blocked until readiness passes.',
        metadata: [
          `Case: ${caseItem.id}`,
          `Revision: ${revisionId}`,
          `APP-006: ${governance.app006Approval.decisionId ?? 'missing'}`,
        ],
      },
    ];
  }

  if (!governance.scheduling.scheduled) {
    return [
      {
        id: `publication-scheduler:${caseItem.id}:${revisionId}`,
        kind: 'publication_authorization',
        severity: 'info',
        title: 'Awaiting exact DailyCase binding',
        detail:
          'APP-008A is authorized; scheduler has not bound a DailyCase yet.',
        targetWorkflow: 'publish',
        targetBoard: 'publicationReadiness',
        sourceId: caseItem.id,
        reviewStatus: 'AUTHORIZED_UNSCHEDULED',
        raw: {
          caseId: caseItem.id,
          revisionId,
          publicationDecisionId:
            governance.publication.activePublicationDecisionId,
        },
        groupId: 'governance',
        editorialReason:
          'The publication decision is authorized and waiting for APP-008B exact scheduled binding.',
        metadata: [
          `Case: ${caseItem.id}`,
          `Revision: ${revisionId}`,
          `Publication: ${
            governance.publication.activePublicationDecisionId ?? 'authorized'
          }`,
        ],
      },
    ];
  }

  return [];
}

function buildReviewQueueGroups(
  items: ReviewQueueItemViewModel[],
): ReviewQueueGroupViewModel[] {
  const definitions: Array<Omit<ReviewQueueGroupViewModel, 'items'>> = [
    {
      id: 'publicationBlockers',
      label: 'Publication blockers',
      description: 'Issues that directly block publication readiness.',
    },
    {
      id: 'diagnosticReasoning',
      label: 'Diagnostic reasoning deficiencies',
      description: 'Weak or unsafe A-vs-B teaching logic.',
    },
    {
      id: 'unsupportedClaims',
      label: 'Unsupported education claims',
      description: 'Claims that need evidence or repair.',
    },
    {
      id: 'drafts',
      label: 'Pending editorial drafts',
      description: 'Generated editorial work awaiting human decision.',
    },
    {
      id: 'reviewCandidates',
      label: 'Editorial review candidates',
      description: 'Candidate artifacts that need review.',
    },
    {
      id: 'caseReasoning',
      label: 'Case reasoning deficiencies',
      description:
        'Case progression, discriminator, and reasoning coverage issues.',
    },
    {
      id: 'contentCoverage',
      label: 'Learner content deficiencies',
      description: 'Education, scoring, mnemonic, and recall prompt gaps.',
    },
    {
      id: 'coverageGaps',
      label: 'Coverage deficiencies',
      description: 'Missing curriculum, case, or graph support.',
    },
    {
      id: 'governance',
      label: 'Registry and governance',
      description: 'Registry or workspace governance issues.',
    },
  ];

  return definitions
    .map((definition) => ({
      ...definition,
      items: items.filter((item) => item.groupId === definition.id),
    }))
    .filter((group) => group.items.length > 0);
}

function buildClinicalVerdict(
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): string {
  if (diagnosticReasoning.publicationReasoningBlockers.length > 0) {
    return 'Not safe to teach yet: diagnostic separation has blocker-level gaps.';
  }

  if (knowledge.blockers.length > 0) {
    return 'Not ready for publication: editorial blockers remain.';
  }

  if (diagnosticReasoning.teachingRisks.length > 0) {
    return 'Teachable with caution: reasoning risks need senior review.';
  }

  return 'Safe to review as a teachable diagnosis: no blocker-level concerns are projected.';
}

function buildOverviewConcerns(
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): OverviewConcernViewModel[] {
  return [
    ...diagnosticReasoning.teachingRisks.map((risk) => ({
      id: `reasoning:${risk.id}`,
      severity: risk.severity,
      title: risk.title,
      detail: risk.detail,
    })),
    ...knowledge.blockers.map((blocker) => ({
      id: `knowledge:${blocker.id}`,
      severity: 'blocker' as const,
      title: blocker.title,
      detail: blocker.detail,
    })),
    ...knowledge.evidence.unsupportedClaims
      .filter((claim) => claim.blocksPublication)
      .map((claim) => ({
        id: `claim:${claim.id}`,
        severity: 'blocker' as const,
        title: 'Unsupported publication claim',
        detail: claim.claimText,
      })),
  ]
    .sort(
      (left, right) =>
        severityRank(left.severity) - severityRank(right.severity),
    )
    .slice(0, 3);
}

function buildOverviewStandingRows(
  workspace: DiagnosisEditorialWorkspace,
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): OverviewStandingRowViewModel[] {
  return [
    {
      id: 'teachingCoverage',
      label: 'Teaching coverage',
      status: workspace.coverageGaps.length
        ? 'Needs coverage work'
        : 'No gaps reported',
      detail: `${workspace.coverageGaps.length} gap(s), ${workspace.coverageMatrix.length} coverage row(s).`,
      tone: workspace.coverageGaps.some((gap) => gap.severity === 'blocker')
        ? 'danger'
        : workspace.coverageGaps.length
          ? 'warning'
          : 'success',
    },
    {
      id: 'caseReasoning',
      label: 'Case reasoning coverage',
      status: workspace.cases.summary.blockerCount ? 'Blocked' : 'Reviewable',
      detail: `${knowledge.cases.prematureLockInCases.length} premature lock-in risk(s), ${knowledge.cases.unresolvedMimicCases.length} unresolved mimic case(s).`,
      tone: workspace.cases.summary.blockerCount
        ? 'danger'
        : workspace.cases.summary.warningCount
          ? 'warning'
          : 'success',
    },
    {
      id: 'educationQuality',
      label: 'Learner content quality',
      status: workspace.education.status,
      detail: `${workspace.education.blockers.length} blocker(s), ${workspace.education.warnings.length} warning(s).`,
      tone: workspace.education.blockers.length
        ? 'danger'
        : workspace.education.warnings.length
          ? 'warning'
          : 'info',
    },
    {
      id: 'evidenceReasoning',
      label: 'Evidence and reasoning grounding',
      status: diagnosticReasoning.publicationReasoningBlockers.length
        ? 'Reasoning blocked'
        : 'Reasoning projected',
      detail: `${diagnosticReasoning.diagnosticComparisons.length} comparison(s), ${knowledge.evidence.lowTrust.length} low-trust evidence item(s).`,
      tone: diagnosticReasoning.publicationReasoningBlockers.length
        ? 'danger'
        : diagnosticReasoning.teachingRisks.length
          ? 'warning'
          : 'success',
    },
    {
      id: 'publicationReadiness',
      label: 'Publication readiness',
      status: knowledge.blockers.length ? 'Blocked' : 'No blockers projected',
      detail: `${knowledge.blockers.length} blocker(s), ${workspace.readinessBreakdown.length} readiness item(s).`,
      tone: knowledge.blockers.length ? 'danger' : 'success',
    },
  ];
}

function buildPublishChecklist(
  workspace: DiagnosisEditorialWorkspace,
  knowledge: KnowledgeGraphViewModel,
  diagnosticReasoning: DiagnosticReasoningViewModel,
): PublishChecklistItemViewModel[] {
  return [
    checklistItem({
      id: 'readiness',
      label: 'Readiness assessment',
      blocked: workspace.readinessBreakdown.some(
        (item) => item.severity === 'blocker',
      ),
      warning: workspace.readinessBreakdown.some(
        (item) => item.severity === 'warning',
      ),
      passDetail: 'Readiness breakdown has no blocker-level items.',
      issueDetail: `${workspace.readinessBreakdown.length} readiness item(s) require review.`,
      source: 'readiness',
    }),
    checklistItem({
      id: 'workspace',
      label: 'Editorial blockers',
      blocked: workspace.workspaceSummary.blockers.length > 0,
      warning: workspace.workspaceSummary.warnings.length > 0,
      passDetail: 'Workspace summary reports no blockers.',
      issueDetail: `${workspace.workspaceSummary.blockers.length} blocker(s), ${workspace.workspaceSummary.warnings.length} warning(s).`,
      source: 'workspace',
    }),
    checklistItem({
      id: 'lifecycle',
      label: 'Registry governance',
      blocked:
        workspace.lifecycle.ready === 'blocked' ||
        Boolean(workspace.lifecycleGovernance?.blockers.length),
      warning: workspace.lifecycle.ready !== 'complete',
      passDetail: 'Lifecycle is complete enough for publication review.',
      issueDetail: `Ready state is ${workspace.lifecycle.ready}.`,
      source: 'lifecycle',
    }),
    checklistItem({
      id: 'coverage',
      label: 'Coverage deficiencies',
      blocked: workspace.coverageGaps.some((gap) => gap.severity === 'blocker'),
      warning: workspace.coverageGaps.length > 0,
      passDetail: 'No blocker-level coverage gaps are reported.',
      issueDetail: `${workspace.coverageGaps.length} coverage gap(s).`,
      source: 'coverage',
    }),
    checklistItem({
      id: 'claims',
      label: 'Unsupported claims',
      blocked: knowledge.evidence.unsupportedClaims.some(
        (claim) => claim.blocksPublication,
      ),
      warning: knowledge.evidence.unsupportedClaims.length > 0,
      passDetail: 'No unsupported claims are blocking publication.',
      issueDetail: `${knowledge.evidence.unsupportedClaims.length} unsupported claim(s).`,
      source: 'claims',
    }),
    checklistItem({
      id: 'cases',
      label: 'Case reasoning deficiencies',
      blocked:
        workspace.cases.summary.blockerCount > 0 ||
        knowledge.cases.prematureLockInCases.length > 0,
      warning:
        workspace.cases.summary.warningCount > 0 ||
        knowledge.cases.unresolvedMimicCases.length > 0,
      passDetail: 'Case reasoning has no blocker-level projections.',
      issueDetail: `${workspace.cases.summary.blockerCount} case blocker(s), ${knowledge.cases.prematureLockInCases.length} premature lock-in risk(s).`,
      source: 'cases',
    }),
    checklistItem({
      id: 'diagnostic-reasoning',
      label: 'Diagnostic reasoning deficiencies',
      blocked: diagnosticReasoning.publicationReasoningBlockers.length > 0,
      warning: diagnosticReasoning.teachingRisks.length > 0,
      passDetail: 'Diagnostic reasoning has no blocker-level A-vs-B gaps.',
      issueDetail: `${diagnosticReasoning.publicationReasoningBlockers.length} reasoning blocker(s), ${diagnosticReasoning.teachingRisks.length} teaching risk(s).`,
      source: 'diagnosticReasoning',
    }),
    checklistItem({
      id: 'education',
      label: 'Learner content deficiencies',
      blocked: workspace.education.blockers.length > 0,
      warning: workspace.education.warnings.length > 0,
      passDetail: 'Education has no blocker-level issues.',
      issueDetail: `${workspace.education.blockers.length} blocker(s), ${workspace.education.warnings.length} warning(s).`,
      source: 'education',
    }),
    checklistItem({
      id: 'evidence',
      label: 'Evidence and reasoning support',
      blocked: knowledge.reasoning.ungroundedWarnings.some(
        (warning) => warning.severity === 'blocker',
      ),
      warning:
        knowledge.evidence.lowTrust.length > 0 ||
        knowledge.reasoning.weakPaths.length > 0,
      passDetail: 'Evidence and reasoning support are not reporting blockers.',
      issueDetail: `${knowledge.evidence.lowTrust.length} low-trust evidence item(s), ${knowledge.reasoning.weakPaths.length} weak path(s).`,
      source: 'evidence',
    }),
  ];
}

function checklistItem(params: {
  id: string;
  label: string;
  blocked: boolean;
  warning: boolean;
  passDetail: string;
  issueDetail: string;
  source: PublishChecklistItemViewModel['source'];
}): PublishChecklistItemViewModel {
  const status: PublishChecklistStatus = params.blocked
    ? 'blocked'
    : params.warning
      ? 'warning'
      : 'passing';

  return {
    id: params.id,
    label: params.label,
    status,
    detail: status === 'passing' ? params.passDetail : params.issueDetail,
    tone:
      status === 'blocked'
        ? 'danger'
        : status === 'warning'
          ? 'warning'
          : 'success',
    source: params.source,
  };
}

function groupForReviewItem(item: KnowledgeReviewItem): ReviewQueueGroupId {
  if (item.severity === 'blocker' && item.targetWorkflow === 'publish') {
    return 'publicationBlockers';
  }

  if (item.kind === 'unsupported_claim') return 'unsupportedClaims';
  if (
    item.kind === 'discriminator_draft' ||
    item.kind === 'clinical_case_draft' ||
    item.kind === 'education_candidate' ||
    item.kind === 'clue_revision_draft'
  ) {
    return 'drafts';
  }
  if (
    item.kind === 'teaching_rule' ||
    item.kind === 'evidence_relationship' ||
    item.kind === 'teaching_relationship' ||
    item.kind === 'reasoning_path' ||
    item.kind === 'graph_candidate'
  ) {
    return 'reviewCandidates';
  }
  if (item.kind === 'case_quality') return 'caseReasoning';
  if (item.targetWorkflow === 'content') return 'contentCoverage';
  if (item.kind === 'coverage_gap') return 'coverageGaps';
  if (item.kind === 'readiness' || item.kind === 'workspace_blocker') {
    return item.targetWorkflow === 'publish'
      ? 'publicationBlockers'
      : 'governance';
  }
  return 'governance';
}

function editorialReasonForReviewItem(item: KnowledgeReviewItem): string {
  if (item.severity === 'blocker') {
    return `Blocker: ${item.detail}`;
  }
  if (item.severity === 'warning') {
    return `Needs review: ${item.detail}`;
  }
  return item.detail;
}

function metadataForReviewItem(item: KnowledgeReviewItem): string[] {
  return [
    `Workflow: ${item.targetWorkflow}`,
    item.targetBoard ? `Board: ${item.targetBoard}` : null,
    item.sourceId ? `Source: ${item.sourceId}` : null,
  ].filter((value): value is string => Boolean(value));
}

function sortReviewQueueItems(
  items: ReviewQueueItemViewModel[],
): ReviewQueueItemViewModel[] {
  const deduped = dedupeReviewQueueItems(items);
  const groupRank: Record<ReviewQueueGroupId, number> = {
    publicationBlockers: 0,
    diagnosticReasoning: 1,
    unsupportedClaims: 2,
    drafts: 3,
    reviewCandidates: 4,
    caseReasoning: 5,
    contentCoverage: 6,
    coverageGaps: 7,
    governance: 8,
  };

  return deduped.sort((left, right) => {
    const severityDelta =
      severityRank(left.severity) - severityRank(right.severity);
    if (severityDelta !== 0) return severityDelta;
    return groupRank[left.groupId] - groupRank[right.groupId];
  });
}

function dedupeReviewQueueItems(
  items: ReviewQueueItemViewModel[],
): ReviewQueueItemViewModel[] {
  const seen = new Map<string, ReviewQueueItemViewModel>();

  items.forEach((item) => {
    const key = reviewQueueDedupeKey(item);
    const existing = seen.get(key);

    if (
      !existing ||
      severityRank(item.severity) < severityRank(existing.severity)
    ) {
      seen.set(key, item);
    } else if (existing) {
      seen.set(key, mergeReviewQueueItems(existing, item));
    }
  });

  return [...seen.values()];
}

function reviewQueueDedupeKey(item: ReviewQueueItemViewModel): string {
  if (item.kind === 'unsupported_claim' && item.sourceId) {
    return `${item.kind}:${item.sourceId}`;
  }

  if (item.kind === 'coverage_gap') {
    const raw = recordValue(item.raw);
    return [
      'coverage_gap',
      item.sourceId ?? stringValue(raw.teachingRuleId) ?? item.title,
      raw.missingEducation ? 'education' : null,
      raw.missingCases ? 'cases' : null,
      raw.missingGraph ? 'graph' : null,
    ]
      .filter(Boolean)
      .join(':');
  }

  return [
    item.kind,
    item.targetWorkflow,
    item.targetBoard ?? 'none',
    item.sourceId ?? item.title,
  ].join(':');
}

function mergeReviewQueueItems(
  existing: ReviewQueueItemViewModel,
  incoming: ReviewQueueItemViewModel,
): ReviewQueueItemViewModel {
  return {
    ...existing,
    metadata: uniqueStrings([...existing.metadata, ...incoming.metadata]),
    editorialReason: uniqueStrings([
      existing.editorialReason,
      incoming.editorialReason,
    ]).join(' '),
  };
}

function severityRank(severity: 'blocker' | 'warning' | 'info'): number {
  if (severity === 'blocker') return 0;
  if (severity === 'warning') return 1;
  return 2;
}

function buildWorkflowSection<T extends WorkflowSectionViewModel>(
  section: T,
): T {
  return section;
}

function boardSummary(summary: WorkflowBoardSummary): WorkflowBoardSummary {
  return summary;
}

function reviewItemsForWorkflow(
  reviewItems: KnowledgeReviewItem[],
  workflowId: WorkspaceWorkflowId,
): KnowledgeReviewItem[] {
  return reviewItems.filter((item) => item.targetWorkflow === workflowId);
}

function actionFromWorkspace(
  workspace: DiagnosisEditorialWorkspace,
  backendActionId: string,
  actionId: WorkspaceScaffoldActionViewModel['actionId'],
): WorkspaceScaffoldActionViewModel | null {
  const action = workspace.availableActions.find(
    (item) => item.id === backendActionId,
  );
  if (!action) return null;

  return {
    actionId,
    label: action.label,
    enabled: action.enabled,
    disabledReason: action.disabledReason,
  };
}

function factRow(label: string, value: string | number | null | undefined) {
  return {
    label,
    value:
      value === null || value === undefined || value === ''
        ? 'Unknown'
        : String(value),
  };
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

function stringListValue(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const record = item as Record<string, JsonValue>;
        return firstString(
          record.title,
          record.label,
          record.content,
          record.name,
          record.message,
        );
      }
      return null;
    })
    .filter((item): item is string => Boolean(item?.trim()));
}

function jsonList(value: JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const record = item as Record<string, JsonValue>;
        return firstString(
          record.title,
          record.label,
          record.content,
          record.name,
        );
      }
      return null;
    })
    .filter((item): item is string => Boolean(item?.trim()));
}

function labelize(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

function firstString(...values: Array<JsonValue | undefined>) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function warningCount(items: KnowledgeReviewItem[]): number {
  return items.filter((item) => item.severity === 'warning').length;
}

function blockerCount(items: KnowledgeReviewItem[]): number {
  return items.filter((item) => item.severity === 'blocker').length;
}

function toneFromSupport(
  supportLevel: DiagnosticReasoningViewModel['coreDiagnosticClaim']['supportLevel'],
): WorkflowTone {
  if (supportLevel === 'strong') return 'success';
  if (supportLevel === 'watch') return 'warning';
  return 'danger';
}

function versionLabel(version: number | null | undefined): string {
  return version === null || version === undefined
    ? 'unknown version'
    : `v${version}`;
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}
