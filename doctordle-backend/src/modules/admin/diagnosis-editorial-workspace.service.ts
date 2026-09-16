import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  CaseEditorialStatus,
  ClinicalCaseDraftReviewDecision,
  ClinicalCaseDraftStatus,
  DiagnosisEducationCandidateApplicationStatus,
  DiagnosisEducationCandidateScope,
  DiagnosisEducationCandidateStatus,
  DiagnosisEditorialBriefCandidateApplicationStatus,
  DiagnosisEditorialBriefCandidateStatus,
  CaseSource,
  DifferentialResolutionStatus,
  DiagnosisRegistryCandidateStatus,
  DiagnosisGraphCandidateStatus,
  DiagnosisGraphCandidateType,
  DiagnosisGraphFactStatus,
  DiagnosisEducationStatus,
  DiagnosisEducationPublicationStanding,
  DiagnosisEducationRevisionApprovalStanding,
  Prisma,
  ValidationOutcome,
} from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import { DiagnosisGraphCandidatesService } from '../diagnosis-graph/diagnosis-graph-candidates.service';
import { DifferentialLinkService } from '../diagnosis-graph/differential-link.service';
import {
  EducationRevisionQualityAnalyzer,
  type EducationRevisionAnalysis,
} from '../education/education-revision-quality-analyzer.service';
import {
  DiagnosisEducationGovernanceService,
  type EducationPublicationReadiness,
} from '../education/diagnosis-education-governance.service';
import { CaseQualityProjectionService } from './case-quality-projection.service';
import {
  ClueProgressionAnalysisService,
  type CaseClueDiscriminatorAnnotationInput,
  type ClueProgressionAnalysis,
} from './clue-progression-analysis.service';
import {
  DiagnosisWorkspaceQualityService,
  type DiagnosisWorkspaceQualitySummary,
} from './diagnosis-workspace-quality.service';
import { TeachingRulesAdminService } from './teaching-rules-admin.service';
import {
  TeachingUnitCoverageService,
  type TeachingUnitCoverageMap,
} from './teaching-unit-coverage.service';
import { DiagnosisEditorialBriefService } from '../education/diagnosis-editorial-brief.service';
import { buildDiagnosisEditorialBriefMaterialHash } from '../education/diagnosis-editorial-brief-material';
import { DiagnosisEditorialOnboardingService } from './diagnosis-editorial-onboarding.service';
import { DiagnosisRegistryLifecyclePolicyService } from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';
import { EvidenceCoverageService } from './evidence-coverage.service';
import { ReasoningPathService } from './reasoning-path.service';
import { EditorialTriageProjectionService } from './editorial-triage-projection.service';
import { statusAfterEducationContentMutation } from '../education/education-mutation-policy';
import {
  CasePublicationGovernanceService,
  type PublicationReadiness,
} from './case-publication-governance.service';

type LifecycleState = 'complete' | 'warning' | 'blocked' | 'not_started';
type ReadinessSeverity = 'info' | 'warning' | 'blocker';
type TargetTab =
  | 'overview'
  | 'teaching-rules'
  | 'editorial-brief'
  | 'education'
  | 'cases'
  | 'graph';

type CoverageStatus = 'covered' | 'partial' | 'missing' | 'unknown';

type ActionDescriptor = {
  id: string;
  label: string;
  source?: string;
  sourceId?: string;
  severity?: ReadinessSeverity;
  permission?: string;
  targetTab: TargetTab;
  enabled: boolean;
  disabledReason: string | null;
  targetEndpoint?: string;
};

type DiscriminatorDraftKind =
  | 'targeted_discriminator_case'
  | 'clue_revision_proposal';

type DiscriminatorDraftReviewPayload = {
  draftKind: DiscriminatorDraftKind;
  generationIntent: string;
  diagnosisRegistryId: string;
  caseId?: string;
  sourceClueOrder?: number;
  sourceClueIndex?: number;
  mimicDiagnosisId?: string;
  mimicName: string;
  discriminator: string;
  learnerRisk?: string;
  editorialReason?: string;
  proposedOutput: {
    title?: string;
    caseDraft?: unknown;
    clueRevision?: {
      originalClue?: string;
      revisedClue?: string;
      addedClue?: string;
      rationale?: string;
      expectedEffect?: string;
    };
    clueProgressionRationale?: string;
    expectedMimicElimination?: string;
    expectedLearnerTakeaway?: string;
  };
  reviewGuidance: {
    primaryQuestion: string;
    acceptEffect: string;
    rejectEffect: string;
    requestChangesHint: string;
    safetyNotes: string[];
  };
};

type ClueRevisionMaterializationResult = {
  materialized: boolean;
  status:
    | 'not_applicable'
    | 'materialized'
    | 'accepted_audit_only'
    | 'blocked_case_not_editable'
    | 'pending';
  reason?: string;
  revisionDraftId?: string;
  note?: string;
};

type CaseClueRevisionDraftRow = {
  id: string;
  caseId: string;
  sourceAuditId: string;
  clueOrder: number | null;
  clueIndex: number | null;
  originalClue: string | null;
  revisedClue: string | null;
  addedClue: string | null;
  rationale: string | null;
  expectedEffect: string | null;
  status: string;
  reviewerUserId: string | null;
  decisionAt: Date | null;
  decisionByUserId: string | null;
  decisionNote: string | null;
  appliedAt: Date | null;
  appliedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type CaseClueRevisionDraftWithCase = CaseClueRevisionDraftRow & {
  case: {
    id: string;
    editorialStatus: CaseEditorialStatus | null;
    clues: Prisma.JsonValue | null;
    title: string;
    date: Date;
    difficulty: string;
    history: string;
    symptoms: string[];
    labs: Prisma.JsonValue | null;
    explanation: Prisma.JsonValue | null;
    differentials: string[];
    diagnosisId: string | null;
    diagnosisRegistryId: string | null;
    proposedDiagnosisText: string;
    diagnosisMappingStatus: Prisma.JsonValue | string;
    diagnosisMappingMethod: Prisma.JsonValue | string;
    diagnosisMappingConfidence: number | null;
    diagnosisEditorialNote: string | null;
  };
};

type CaseRow = {
  id: string;
  title: string;
  difficulty: string;
  editorialStatus: CaseEditorialStatus | null;
  date: Date;
  clues: Prisma.JsonValue | null;
  differentials: string[];
  explanation: Prisma.JsonValue | null;
  validationRuns: Array<{
    id: string;
    revisionId: string | null;
    outcome: ValidationOutcome | null;
    summary: Prisma.JsonValue | null;
    findings: Prisma.JsonValue | null;
    startedAt: Date;
    completedAt: Date | null;
  }>;
  currentRevisionId: string | null;
  currentRevision: {
    id: string;
    revisionNumber: number;
    source: CaseSource | null;
    createdAt: Date;
  } | null;
  reviews: Array<{
    id: string;
    revisionId: string | null;
    reviewerUserId: string | null;
    decision: string | null;
    notes: string | null;
    materialContextHash: string | null;
    reviewContextIdentity: string | null;
    createdAt: Date;
    decidedAt: Date | null;
  }>;
  governedApprovalDecisions: Array<{
    id: string;
    targetRevisionId: string;
    reviewId: string;
    status: string;
    outcome: string;
    effectiveAction: string;
    materialContextHash?: string | null;
    occurredAt: Date;
    createdAt: Date;
  }>;
  publicationDecisions: Array<{
    id: string;
    caseRevisionId: string;
    approvalDecisionId: string;
    materialContextHash: string;
    validationRunId: string | null;
    standing: string;
    readinessResult: string;
    outcome: string;
    effectiveAction: string;
    occurredAt: Date;
    effectiveAt: Date;
    dailyCases: Array<{
      id: string;
      date: Date;
      track: string;
      sequenceIndex: number;
      caseRevisionId: string | null;
      publicationDecisionId: string | null;
      createdAt: Date;
    }>;
  }>;
  dailyCases: Array<{
    id: string;
    date: Date;
    track: string;
    sequenceIndex: number;
    caseRevisionId: string | null;
    publicationDecisionId: string | null;
    createdAt: Date;
  }>;
  clueProgressionAnalyses?: Array<{
    diagnosticStates: Prisma.JsonValue;
    mimicCollapses: Prisma.JsonValue;
    discriminatorEmergences: Prisma.JsonValue;
    differentialElimination?: Prisma.JsonValue;
    leadingDifferentials: Prisma.JsonValue;
    remainingMimics: Prisma.JsonValue;
    discriminatorSignals: Prisma.JsonValue;
    editorialSignals: Prisma.JsonValue;
    likelyLockInClue: number | null;
    confidenceEstimate: number | null;
    ambiguityScore: number;
    prematureLeakFlag: boolean;
    unresolvedAmbiguityFlag: boolean;
    totalMimicsTracked?: number;
    eliminatedMimicCount?: number;
    unresolvedMimicCount?: number;
    persistentConfusionCount?: number;
    weakEliminationCount?: number;
    explicitDiscriminatorAnnotationCount?: number;
    heuristicOnlyEliminationCount?: number;
    missingEditorialAnnotationCount?: number;
    editorialNotes: string | null;
    analysisVersion: string;
    generatedAt: Date;
  }>;
  clueDiscriminatorAnnotations?: Array<{
    id: string;
    caseId: string;
    clueOrder: number;
    clueIndex: number | null;
    eliminatedDiagnosisId: string | null;
    eliminatedDiagnosisName: string;
    discriminator: string;
    reasoning: string | null;
    eliminationStrength: string;
    educationalValue: string;
    reviewerUserId: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  clueRevisionDrafts?: Array<{
    id: string;
    caseId: string;
    sourceAuditId: string;
    clueOrder: number | null;
    clueIndex: number | null;
    originalClue: string | null;
    revisedClue: string | null;
    addedClue: string | null;
    rationale: string | null;
    expectedEffect: string | null;
    status: string;
    reviewerUserId: string | null;
    decisionAt: Date | null;
    decisionByUserId: string | null;
    decisionNote: string | null;
    appliedAt: Date | null;
    appliedByUserId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
};

type ClinicalCaseDraftRow = {
  id: string;
  diagnosisRegistryId: string;
  generationPurpose: string;
  generationMethod: string;
  selectionSource: string | null;
  sourceIssue: Prisma.JsonValue | null;
  generationContext: Prisma.JsonValue;
  generationContextHash: string;
  generatedContent: Prisma.JsonValue;
  validationStatus: ValidationOutcome;
  validationSummary: Prisma.JsonValue;
  validationFindings: Prisma.JsonValue;
  blockingFindings: Prisma.JsonValue | null;
  warningFindings: Prisma.JsonValue | null;
  reviewStatus: ClinicalCaseDraftStatus;
  acceptedAt: Date | null;
  appliedAt: Date | null;
  resultingCaseId: string | null;
  resultingCaseRevisionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  latestReviewDecision: {
    id: string;
    decision: ClinicalCaseDraftReviewDecision;
    rationale: string | null;
    reviewerUserId: string | null;
    decidedAt: Date;
  } | null;
  reviewDecisions: Array<{
    id: string;
    decision: ClinicalCaseDraftReviewDecision;
    rationale: string | null;
    reviewerUserId: string | null;
    decidedAt: Date;
  }>;
  applicationCommands: Array<{
    id: string;
    status: string;
    commandAction: string;
    actorUserId: string | null;
    resultCaseId: string | null;
    resultCaseRevisionId: string | null;
    conflictReason: string | null;
    createdAt: Date;
    completedAt: Date | null;
  }>;
};

type EducationGovernanceDecisionSummary = {
  id: string;
  kind: 'approval' | 'publication';
  educationId: string;
  diagnosisRegistryId: string;
  educationRevisionId: string;
  version: number;
  outcome?: string | null;
  standing: string;
  actorUserId: string | null;
  authorityRationale: string | null;
  occurredAt: string;
  effectiveAt?: string | null;
  withdrawnAt?: string | null;
  supersedesDecisionId?: string | null;
  supersedesPublicationId?: string | null;
  approvalDecisionId?: string | null;
};

const educationApprovalDecisionSelect = {
  id: true,
  educationId: true,
  diagnosisRegistryId: true,
  educationRevisionId: true,
  version: true,
  outcome: true,
  standing: true,
  actorUserId: true,
  authorityRationale: true,
  occurredAt: true,
  supersedesDecisionId: true,
};

const educationPublicationDecisionSelect = {
  id: true,
  educationId: true,
  diagnosisRegistryId: true,
  educationRevisionId: true,
  version: true,
  approvalDecisionId: true,
  readinessResult: true,
  standing: true,
  actorUserId: true,
  authorityRationale: true,
  occurredAt: true,
  effectiveAt: true,
  withdrawnAt: true,
  supersedesPublicationId: true,
};

type DiagnosisEducationCandidateRow = {
  id: string;
  diagnosisRegistryId: string;
  educationId: string | null;
  scope: DiagnosisEducationCandidateScope;
  section: string | null;
  baseEducationVersion: number | null;
  baseEducationRevisionId: string | null;
  originalSection: Prisma.JsonValue | null;
  proposedEducation: Prisma.JsonValue | null;
  proposedSection: Prisma.JsonValue | null;
  proposedReferences: Prisma.JsonValue | null;
  generationProvider: string;
  generationModel: string;
  generatorVersion: string | null;
  promptVersion: string | null;
  generatedAt: Date;
  generationPurpose: string;
  sourceIssue: Prisma.JsonValue | null;
  inputContext: Prisma.JsonValue;
  contextHash: string;
  sourceArtifactIds: Prisma.JsonValue | null;
  validationStatus: ValidationOutcome;
  validationSummary: Prisma.JsonValue;
  validationBlockers: Prisma.JsonValue | null;
  validationWarnings: Prisma.JsonValue | null;
  validationMetadata: Prisma.JsonValue | null;
  reviewStatus: DiagnosisEducationCandidateStatus;
  acceptedAt: Date | null;
  appliedAt: Date | null;
  resultingEducationId: string | null;
  resultingEducationVersion: number | null;
  resultingRevisionId: string | null;
  applicationStatus: DiagnosisEducationCandidateApplicationStatus;
  applicationFailureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  latestReviewDecision: {
    id: string;
    decision: string;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: Date;
  } | null;
  reviewDecisions: Array<{
    id: string;
    decision: string;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: Date;
  }>;
  applicationCommands: Array<{
    id: string;
    status: string;
    commandAction: string;
    actorUserId: string | null;
    resultEducationId: string | null;
    resultEducationVersion: number | null;
    resultRevisionId: string | null;
    conflictReason: string | null;
    createdAt: Date;
    completedAt: Date | null;
  }>;
};

type DiagnosisEditorialBriefCandidateRow = {
  id: string;
  diagnosisRegistryId: string;
  baseBriefId: string | null;
  baseBriefVersion: number | null;
  baseBriefMaterialHash: string | null;
  generationPurpose: string;
  generationProvider: string;
  generationModel: string;
  generatorVersion: string | null;
  promptVersion: string | null;
  generatedAt: Date;
  inputContext: Prisma.JsonValue;
  contextHash: string;
  sourceArtifactIds: Prisma.JsonValue | null;
  proposedBrief: Prisma.JsonValue;
  resolvedMimics: Prisma.JsonValue | null;
  unresolvedMimics: Prisma.JsonValue | null;
  validationStatus: ValidationOutcome;
  validationSummary: Prisma.JsonValue;
  validationBlockers: Prisma.JsonValue | null;
  validationWarnings: Prisma.JsonValue | null;
  validationMetadata: Prisma.JsonValue | null;
  reviewStatus: DiagnosisEditorialBriefCandidateStatus;
  acceptedAt: Date | null;
  acceptedByUserId: string | null;
  supersededByCandidateId: string | null;
  applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus;
  appliedAt: Date | null;
  appliedByUserId: string | null;
  resultingBriefId: string | null;
  resultingBriefVersion: number | null;
  applicationFailureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  latestReviewDecision: {
    id: string;
    decision: string;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: Date;
  } | null;
  reviewDecisions: Array<{
    id: string;
    decision: string;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: Date;
  }>;
  applicationCommands: Array<{
    id: string;
    status: string;
    commandAction: string;
    actorUserId: string | null;
    resultBriefId: string | null;
    resultBriefVersion: number | null;
    conflictReason: string | null;
    createdAt: Date;
    completedAt: Date | null;
  }>;
  mimicResolutionDecisions: Array<{
    id: string;
    proposedMimicIndex: number;
    originalProposedDiagnosis: string;
    selectedDiagnosisRegistryId: string;
    decision: string;
    reviewerUserId: string | null;
    rationale: string | null;
    decidedAt: Date;
    createdAt: Date;
    selectedDiagnosisRegistry: {
      id: string;
      displayLabel: string;
      canonicalName: string;
    };
  }>;
};

type GraphFactRow = {
  id: string;
  type: DiagnosisGraphCandidateType;
  label: string;
  targetDiagnosisRegistryId: string | null;
  updatedAt: Date;
};

type RegistryRow = {
  id: string;
  canonicalName: string;
  displayLabel: string;
  onboardingStatus: string | null;
  onboardingStartedAt: Date | null;
  onboardingCompletedAt: Date | null;
  specialty: string | null;
  category: string | null;
  bodySystem: string | null;
  difficultyBand: string | null;
  aliases: Array<{ term: string }>;
  education: {
    id: string;
    editorialStatus: string;
    version: number;
    updatedAt: Date;
    summary: Prisma.JsonValue | null;
    clinicalPattern: Prisma.JsonValue | null;
    keySymptoms: Prisma.JsonValue | null;
    keySigns: Prisma.JsonValue | null;
    examPearls: Prisma.JsonValue | null;
    scoringSystems: Prisma.JsonValue | null;
    investigations: Prisma.JsonValue | null;
    differentials: Prisma.JsonValue | null;
    management: Prisma.JsonValue | null;
    complications: Prisma.JsonValue | null;
    pitfalls: Prisma.JsonValue | null;
    recallPrompts: Prisma.JsonValue | null;
    references: Prisma.JsonValue | null;
  } | null;
  editorialBrief: {
    id: string;
    status: string;
    version: number;
    summary: string;
    learningGoals: Prisma.JsonValue;
    requiredTeachingRuleIds: Prisma.JsonValue | null;
    requiredMimicIds: Prisma.JsonValue | null;
    requiredPitfalls: Prisma.JsonValue | null;
    keyInvestigations: Prisma.JsonValue | null;
    managementAnchors: Prisma.JsonValue | null;
    difficultyGuidance: Prisma.JsonValue | null;
    caseGenerationGuidance: Prisma.JsonValue | null;
    educationGuidance: Prisma.JsonValue | null;
    graphGuidance: Prisma.JsonValue | null;
    updatedAt: Date | string;
  } | null;
  editorialBriefCandidates: DiagnosisEditorialBriefCandidateRow[];
  cases: CaseRow[];
  clinicalCaseDrafts: ClinicalCaseDraftRow[];
  diagnosisEducationCandidates: DiagnosisEducationCandidateRow[];
  graphFacts: GraphFactRow[];
};

@Injectable()
export class DiagnosisEditorialWorkspaceService {
  private readonly fallbackEditorialTriageProjectionService =
    new EditorialTriageProjectionService();
  private readonly fallbackClueProgressionAnalysisService =
    new ClueProgressionAnalysisService();

  constructor(
    private readonly prisma: PrismaService,
    private readonly diagnosisWorkspaceQualityService: DiagnosisWorkspaceQualityService,
    private readonly teachingUnitCoverageService: TeachingUnitCoverageService,
    private readonly teachingRulesAdminService: TeachingRulesAdminService,
    private readonly diagnosisEditorialBriefService: DiagnosisEditorialBriefService,
    private readonly educationRevisionQualityAnalyzer: EducationRevisionQualityAnalyzer,
    private readonly caseQualityProjectionService: CaseQualityProjectionService,
    private readonly diagnosisGraphCandidatesService: DiagnosisGraphCandidatesService,
    private readonly differentialLinkService?: DifferentialLinkService,
    @Optional()
    private readonly diagnosisEditorialOnboardingService?: DiagnosisEditorialOnboardingService,
    @Optional()
    private readonly diagnosisRegistryLifecyclePolicyService?: DiagnosisRegistryLifecyclePolicyService,
    @Optional()
    private readonly evidenceCoverageService?: EvidenceCoverageService,
    @Optional()
    private readonly reasoningPathService?: ReasoningPathService,
    @Optional()
    private readonly editorialTriageProjectionService?: EditorialTriageProjectionService,
    @Optional()
    private readonly clueProgressionAnalysisService?: ClueProgressionAnalysisService,
    @Optional()
    private readonly casePublicationGovernanceService?: CasePublicationGovernanceService,
    @Optional()
    private readonly diagnosisEducationGovernanceService?: DiagnosisEducationGovernanceService,
  ) {}

  async getFullWorkspace(diagnosisRegistryId: string) {
    const registry = await this.loadRegistry(diagnosisRegistryId);
    if (!registry) {
      throw new NotFoundException('Diagnosis registry entry not found');
    }

    const [
      summaryResult,
      coverageResult,
      rulesResult,
      briefResult,
      revisionsResult,
      graphCandidatesResult,
      differentialSummaryResult,
      differentialCoverageResult,
      linkedDifferentialsResult,
      teachingRelationshipsResult,
      evidenceGraphResult,
      registryCandidateCountsResult,
      onboardingResult,
      lifecycleGovernanceResult,
      scaffoldReadinessResult,
      evidenceCoverageResult,
      reasoningPathsResult,
      unsupportedClaimsResult,
      caseLearningGoalCoverageResult,
      caseEscalationAnnotationsResult,
      aiDraftAuditTrailResult,
    ] = await Promise.allSettled([
      this.diagnosisWorkspaceQualityService.getSummary(diagnosisRegistryId),
      this.teachingUnitCoverageService.getCoverage(diagnosisRegistryId),
      this.teachingRulesAdminService.listRules(diagnosisRegistryId),
      this.diagnosisEditorialBriefService.getBrief(diagnosisRegistryId),
      this.educationRevisionQualityAnalyzer.listRevisions(diagnosisRegistryId),
      this.diagnosisGraphCandidatesService.listCandidates({
        diagnosisRegistryId,
      }),
      this.getDifferentialResolutionSummary(diagnosisRegistryId),
      this.differentialLinkService?.getCoverageForDiagnosis(
        diagnosisRegistryId,
      ),
      this.differentialLinkService?.getLinkedDifferentialsForDiagnosis(
        diagnosisRegistryId,
      ),
      this.getTeachingRelationships(diagnosisRegistryId),
      this.getEvidenceGraph(diagnosisRegistryId),
      this.getRegistryCandidateCounts(diagnosisRegistryId),
      this.diagnosisEditorialOnboardingService?.getOnboarding(
        diagnosisRegistryId,
      ),
      this.diagnosisRegistryLifecyclePolicyService?.getLifecycle(
        diagnosisRegistryId,
      ),
      this.diagnosisRegistryLifecyclePolicyService?.getScaffoldReadiness(
        diagnosisRegistryId,
      ),
      this.evidenceCoverageService?.getDiagnosis(diagnosisRegistryId),
      this.reasoningPathService?.listPaths({ diagnosisRegistryId }),
      this.getUnsupportedClaimsBySection(diagnosisRegistryId),
      this.getPersistedCaseLearningGoalCoverage(diagnosisRegistryId),
      this.getPersistedCaseEscalationAnnotations(diagnosisRegistryId),
      this.getAiDraftAuditTrail(diagnosisRegistryId),
    ]);

    const compositionWarnings = this.compositionWarnings({
      summaryResult,
      coverageResult,
      rulesResult,
      briefResult,
      revisionsResult,
      graphCandidatesResult,
    });
    const summary = this.valueOrNull(summaryResult);
    const coverage = this.valueOrNull(coverageResult);
    const rules = this.valueOrNull(rulesResult) ?? {
      diagnosisRegistryId,
      diagnosisName: this.diagnosisName(registry),
      rules: [],
    };
    const briefResponse = this.valueOrNull(briefResult);
    const revisions = this.valueOrNull(revisionsResult)?.revisions ?? [];
    const graphCandidates = this.valueOrNull(graphCandidatesResult) ?? [];
    const differentialResolutionSummary =
      this.valueOrNull(differentialSummaryResult) ??
      this.emptyDifferentialResolutionSummary();
    const differentialCoverage =
      this.valueOrNull(differentialCoverageResult) ??
      this.emptyDifferentialCoverage();
    const linkedDifferentials =
      this.valueOrNull(linkedDifferentialsResult) ?? [];
    const teachingRelationships =
      this.valueOrNull(teachingRelationshipsResult) ?? [];
    const evidenceGraph =
      this.valueOrNull(evidenceGraphResult) ?? this.emptyEvidenceGraph();
    const registryCandidateCounts =
      this.valueOrNull(registryCandidateCountsResult) ??
      this.emptyRegistryCandidateCounts();
    const onboarding = this.valueOrNull(onboardingResult) ?? null;
    const lifecycleGovernance =
      this.valueOrNull(lifecycleGovernanceResult) ?? null;
    const scaffoldReadiness = this.valueOrNull(scaffoldReadinessResult) ?? null;
    const evidenceCoverage = this.valueOrNull(evidenceCoverageResult) ?? null;
    const reasoningPaths = this.valueOrNull(reasoningPathsResult) ?? [];
    const unsupportedClaimsBySection =
      this.valueOrNull(unsupportedClaimsResult) ?? [];
    const persistedCaseLearningGoalCoverage =
      this.valueOrNull(caseLearningGoalCoverageResult) ?? [];
    const persistedCaseEscalationAnnotations =
      this.valueOrNull(caseEscalationAnnotationsResult) ?? [];
    const aiDraftAuditTrail = this.valueOrNull(aiDraftAuditTrailResult) ?? [];
    const materializedClueRevisionDrafts =
      this.projectMaterializedClueRevisionDrafts(registry.cases);
    const clueRevisionDraftsByAuditId = new Map(
      materializedClueRevisionDrafts.map((draft) => [
        draft.sourceAuditId,
        draft,
      ]),
    );
    const discriminatorDraftReviews = this.projectDiscriminatorDraftReviews(
      aiDraftAuditTrail,
      clueRevisionDraftsByAuditId,
    );
    const caseGovernanceSnapshots = await this.getCaseGovernanceSnapshots(
      registry.cases,
    );
    const cases = this.buildCases(registry.cases, {
      diagnosisRegistryId: registry.id,
      diagnosisName: this.diagnosisName(registry),
      linkedDifferentials,
      teachingRelationships,
      governanceSnapshots: caseGovernanceSnapshots,
    });
    const educationCandidates = this.buildEducationCandidateInventory(
      registry.diagnosisEducationCandidates,
      registry.education?.version ?? null,
    );
    const editorialBriefCandidates =
      this.buildEditorialBriefCandidateInventory(
        registry.editorialBriefCandidates,
        briefResponse?.brief ?? registry.editorialBrief,
      );
    const educationGovernance = await this.buildEducationGovernanceSummary(
      registry,
      revisions[0],
    );
    const clinicalCaseDrafts = this.buildClinicalCaseDraftInventory(
      registry.clinicalCaseDrafts,
      this.diagnosisName(registry),
    );
    const coverageMatrix = this.buildCoverageMatrix({
      coverage,
      rules: rules.rules,
    });
    const coverageGaps = this.buildCoverageGaps(coverageMatrix);
    const lifecycle = this.buildLifecycle({
      rules: rules.rules,
      summary,
      registry,
      coverageGaps,
    });
    const readinessBreakdown = this.buildReadinessBreakdown({
      summary,
      coverageGaps,
      compositionWarnings,
      scaffoldReadiness,
    });
    const recommendedActions = this.buildRecommendedActions({
      registry,
      summary,
      coverageGaps,
      graphCandidateCount: graphCandidates.length,
      educationCandidates,
      editorialBriefCandidates,
      educationGovernance,
      scaffoldReadiness,
    });
    const availableActions = this.buildAvailableActions({
      registry,
      hasEducation: Boolean(registry.education),
      scaffoldReadiness,
    });
    const learningGoalCoverage = this.buildLearningGoalCoverage({
      registry,
      brief: briefResponse?.brief ?? registry.editorialBrief,
      cases,
      coverageGaps,
      teachingRelationships,
      evidenceCoverage,
      reasoningPaths,
      persistedCoverage: persistedCaseLearningGoalCoverage,
    });
    const caseEscalationCoverage = this.buildCaseEscalationCoverage({
      persistedAnnotations: persistedCaseEscalationAnnotations,
      reasoningPaths,
      cases,
    });
    const escalationCoverage = this.buildEscalationCoverage({
      reasoningPaths,
      teachingRelationships,
      evidenceGraph,
      cases,
      evidenceCoverage,
      caseEscalationCoverage,
    });
    const maturityGovernance = this.buildMaturityGovernance({
      registry,
      summary,
      cases,
      coverageGaps,
      differentialCoverage,
      evidenceCoverage,
      lifecycleGovernance,
      escalationCoverage,
      learningGoalCoverage,
    });
    const clueProgressionWarnings = this.buildClueProgressionWarnings(
      cases.items,
    );
    const editorialPrioritization = this.withClueProgressionPrioritization(
      this.triageProjectionService.project({
        workspaceBlockerCount: summary?.blockers.length ?? 0,
        coverageBlockerCount: coverageGaps.filter(
          (gap) => gap.severity === 'blocker',
        ).length,
        missingGraphGapCount: coverageGaps.filter((gap) => gap.missingGraph)
          .length,
        unsupportedClaimCount: unsupportedClaimsBySection.length,
        unsupportedClaimBlockerCount: unsupportedClaimsBySection.filter(
          (claim) => claim.blocksPublication || claim.severity === 'blocker',
        ).length,
        escalationMissing: !escalationCoverage.coversEscalation,
        totalDifferentials: differentialCoverage.totalDifferentials,
        resolvedDifferentials: differentialCoverage.resolvedLinks,
        discriminatorRuleCount: rules.rules.filter((rule) =>
          ['differential_concept', 'pitfall_concept'].includes(rule.category),
        ).length,
        totalCases: cases.summary.total,
        usableCases: cases.summary.usable,
        evidenceCoverageScore: evidenceCoverage?.coverageScore ?? null,
        lowTrustDraftCount:
          evidenceCoverage?.coverageBreakdown?.lowTrustDraftCount ?? 0,
        blockedDraftCount:
          evidenceCoverage?.coverageBreakdown?.blockedDraftCount ?? 0,
        hallucinationRiskDraftCount:
          evidenceCoverage?.coverageBreakdown?.hallucinationRiskDraftCount ?? 0,
        pendingDraftCount:
          aiDraftAuditTrail.filter((audit) =>
            ['PENDING_REVIEW', 'REVIEW_REQUIRED'].includes(audit.reviewStatus),
          ).length +
          clinicalCaseDrafts.summary.pendingReview +
          educationCandidates.summary.pendingReview,
        maturityOverall: maturityGovernance.breakdown.overall,
        lifecyclePlayable: lifecycle.gameplay === 'complete',
        lifecycleActive: lifecycle.curriculum !== 'blocked',
        hasEducation: Boolean(registry.education),
        activeTeachingRuleCount: rules.rules.length,
        graphRelationshipCount: registry.graphFacts.length,
      }),
      cases,
      discriminatorDraftReviews,
    );

    return {
      diagnosis: {
        id: registry.id,
        displayLabel: registry.displayLabel,
        canonicalName: registry.canonicalName,
        aliases: registry.aliases.map((alias) => alias.term),
        specialty: registry.specialty,
        category: registry.category,
        bodySystem: registry.bodySystem,
        difficultyBand: registry.difficultyBand,
        onboardingStatus: registry.onboardingStatus,
        onboardingStartedAt: registry.onboardingStartedAt
          ? this.toIso(registry.onboardingStartedAt)
          : null,
        onboardingCompletedAt: registry.onboardingCompletedAt
          ? this.toIso(registry.onboardingCompletedAt)
          : null,
      },
      onboarding,
      onboardingStatus:
        onboarding?.onboardingStatus ?? registry.onboardingStatus,
      onboardingProgress: onboarding?.progress ?? null,
      onboardingRecommendations: onboarding?.recommendedActions ?? [],
      lifecycle,
      lifecycleGovernance,
      scaffoldReadiness,
      workspaceSummary: {
        status:
          summary?.overallWorkspaceStatus ??
          (lifecycle.ready === 'complete' ? 'ready' : 'needs_review'),
        overallScore: summary?.teachingCoverage.overall ?? null,
        graphReadiness: summary?.educationQuality.graphReadiness ?? null,
        educationScore: summary?.educationQuality.score ?? null,
        caseQualitySummary: summary?.caseQuality ?? cases.summary,
        blockers: summary?.blockers ?? [],
        warnings: this.unique([
          ...(summary?.warnings ?? []),
          ...compositionWarnings,
          ...clueProgressionWarnings,
        ]),
        recommendedActions: summary?.recommendedNextActions ?? [],
        unresolvedDifferentialCount:
          differentialResolutionSummary.unresolved +
          differentialResolutionSummary.ambiguous,
        registryCandidateCount: registryCandidateCounts.registryCandidateCount,
        pendingRegistryCandidateCount:
          registryCandidateCounts.pendingRegistryCandidateCount,
        differentialResolutionSummary,
        differentialCoverage,
      },
      readinessBreakdown,
      coverageMatrix,
      coverageGaps,
      teachingRules: {
        summary: this.teachingRuleSummary(rules.rules),
        items: rules.rules,
      },
      editorialBrief: this.buildEditorialBrief(
        briefResponse?.brief ?? registry.editorialBrief,
      ),
      editorialBriefCandidates,
      education: this.buildEducation(registry.education, summary, revisions[0]),
      educationGovernance,
      educationCandidates,
      revisions: {
        latest: revisions[0] ?? null,
        items: revisions,
      },
      cases,
      clinicalCaseDrafts,
      graph: {
        readiness:
          summary?.graphReadiness.status ??
          this.graphReadinessFromRegistry(registry),
        factCount:
          summary?.graphReadiness.factCount ?? registry.graphFacts.length,
        candidateCount:
          summary?.graphReadiness.candidateCount ?? graphCandidates.length,
        reviewableCandidateCount:
          summary?.graphReadiness.reviewableCandidateCount ??
          graphCandidates.filter((candidate) =>
            this.isReviewableCandidateStatus(String(candidate.status)),
          ).length,
        candidates: graphCandidates,
        factsSummary: this.graphFactsSummary(registry.graphFacts),
        teachingRelationships,
      },
      evidenceGraph,
      evidenceCoverage,
      reasoningPaths,
      linkedDifferentials,
      unsupportedClaimsBySection,
      learningGoalCoverage,
      caseLearningGoalCoverage: persistedCaseLearningGoalCoverage,
      caseEscalationCoverage,
      escalationCoverage,
      maturityBreakdown: maturityGovernance.breakdown,
      maturityWeighting: maturityGovernance.weighting,
      maturityExplanation: maturityGovernance.explanation,
      editorialPrioritization,
      aiDraftAuditTrail,
      discriminatorDraftReviews,
      materializedClueRevisionDrafts,
      editorialLearning: {
        available: revisions.length >= 2,
        candidateCounts: {
          teachingRuleCandidates: rules.rules.filter(
            (rule) => rule.status === 'CANDIDATE',
          ).length,
          graphFactCandidates: graphCandidates.filter((candidate) =>
            this.isReviewableCandidateStatus(String(candidate.status)),
          ).length,
          patternImprovementCandidates: 0,
          diagnosisSpecificPearlCandidates: 0,
        },
        recentThemes: this.recentLearningThemes(revisions),
      },
      recommendedActions,
      availableActions,
    };
  }

  private get triageProjectionService() {
    return (
      this.editorialTriageProjectionService ??
      this.fallbackEditorialTriageProjectionService
    );
  }

  private get clueProgressionService() {
    return (
      this.clueProgressionAnalysisService ??
      this.fallbackClueProgressionAnalysisService
    );
  }

  async repairUnsupportedClaim(input: {
    diagnosisRegistryId: string;
    claimId: string;
    userId?: string | null;
  }) {
    const claim = await this.findUnsupportedClaim(
      input.diagnosisRegistryId,
      input.claimId,
    );
    if (!claim) {
      throw new NotFoundException('Unsupported claim signal not found');
    }

    const evidenceIds = claim.evidenceIds;
    const proposedClaim = this.proposeClaimRepair(claim.claimText, evidenceIds);
    const confidence = evidenceIds.length ? 0.72 : 0.42;
    const audit = await this.prisma.aiDraftRevisionAudit.create({
      data: {
        diagnosisRegistryId: input.diagnosisRegistryId,
        actionType: 'repair_unsupported_claim',
        sourceIssue: {
          claimId: claim.claimId,
          sectionId: claim.sectionId,
          sectionType: claim.sectionType,
          severity: claim.severity,
          originalClaim: claim.claimText,
        } as Prisma.InputJsonValue,
        inputContext: {
          repairTarget: claim.repairTarget,
          evidenceIds,
          sourceType: claim.sourceType,
          artifactId: claim.artifactId,
        } as Prisma.InputJsonValue,
        generatedOutput: {
          originalClaim: claim.claimText,
          proposedClaim,
          evidenceIds,
          confidence,
        } as Prisma.InputJsonValue,
        affectedArtifactType: claim.sourceType,
        affectedArtifactId: claim.artifactId,
        reviewStatus: 'PENDING_REVIEW',
        createdByUserId: input.userId ?? null,
      },
    });

    return {
      repairId: audit.id,
      auditId: audit.id,
      claimId: claim.claimId,
      targetClaimId: claim.claimId,
      targetSectionId: claim.sectionId,
      targetTab: 'education',
      originalClaim: claim.claimText,
      proposedClaim,
      evidenceIds,
      confidence,
      reviewStatus: audit.reviewStatus,
      revisionId: audit.id,
    };
  }

  async decideAiDraftRevision(input: {
    diagnosisRegistryId: string;
    auditId: string;
    decision: 'accept' | 'reject' | 'request_changes' | 'supersede';
    userId: string;
    note?: string | null;
  }) {
    const audit = await this.prisma.aiDraftRevisionAudit.findFirst({
      where: {
        id: input.auditId,
        diagnosisRegistryId: input.diagnosisRegistryId,
      },
    });
    if (!audit) {
      throw new NotFoundException('AI draft revision audit not found');
    }

    const materialization =
      input.decision === 'accept'
        ? await this.applyAcceptedDraftOutput(audit, input.userId)
        : null;

    const status = this.reviewStatusForDecision(input.decision);
    const updated = await this.prisma.aiDraftRevisionAudit.update({
      where: { id: audit.id },
      data: {
        editorDecision: input.decision,
        reviewStatus: status,
        reviewerUserId: input.userId,
        decisionAt: new Date(),
        reviewNote: this.aiDraftDecisionNote({
          audit,
          decision: input.decision,
          note: input.note,
          materialization,
        }),
      },
    });

    return {
      ...updated,
      materialization: materialization ?? {
        materialized: false,
        status: 'not_applicable',
      },
    };
  }

  async updateClueRevisionDraft(input: {
    draftId: string;
    payload: {
      revisedClue?: string | null;
      addedClue?: string | null;
      rationale?: string | null;
      expectedEffect?: string | null;
      decisionNote?: string | null;
    };
    reviewerUserId: string;
  }) {
    const draft = await this.loadCaseClueRevisionDraft(input.draftId);
    if (!['PENDING_REVIEW', 'NEEDS_CHANGES'].includes(draft.status)) {
      throw new BadRequestException(
        'Only pending or needs-changes clue revision drafts can be edited',
      );
    }

    const data: Prisma.CaseClueRevisionDraftUpdateInput = {
      reviewerUserId: input.reviewerUserId,
    };
    if ('revisedClue' in input.payload) {
      data.revisedClue = this.nullableTrim(input.payload.revisedClue);
    }
    if ('addedClue' in input.payload) {
      data.addedClue = this.nullableTrim(input.payload.addedClue);
    }
    if ('rationale' in input.payload) {
      data.rationale = this.nullableTrim(input.payload.rationale);
    }
    if ('expectedEffect' in input.payload) {
      data.expectedEffect = this.nullableTrim(input.payload.expectedEffect);
    }
    if ('decisionNote' in input.payload) {
      data.decisionNote = this.nullableTrim(input.payload.decisionNote);
    }

    const updated = await this.prisma.caseClueRevisionDraft.update({
      where: { id: draft.id },
      data,
    });

    return this.caseClueRevisionDraftDto(updated);
  }

  async approveClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
    note?: string | null;
  }) {
    return this.decideClueRevisionDraft({
      ...input,
      status: 'APPROVED',
      allowedStatuses: ['PENDING_REVIEW', 'NEEDS_CHANGES'],
    });
  }

  async rejectClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
    note?: string | null;
  }) {
    return this.decideClueRevisionDraft({
      ...input,
      status: 'REJECTED',
      allowedStatuses: ['PENDING_REVIEW', 'NEEDS_CHANGES'],
    });
  }

  async requestChangesForClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
    note?: string | null;
  }) {
    return this.decideClueRevisionDraft({
      ...input,
      status: 'NEEDS_CHANGES',
      allowedStatuses: ['PENDING_REVIEW', 'NEEDS_CHANGES'],
    });
  }

  async supersedeClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
    note?: string | null;
  }) {
    const draft = await this.loadCaseClueRevisionDraft(input.draftId);
    if (draft.status === 'APPLIED') {
      throw new BadRequestException(
        'Applied clue revision drafts cannot be superseded',
      );
    }
    const updated = await this.prisma.caseClueRevisionDraft.update({
      where: { id: draft.id },
      data: {
        status: 'SUPERSEDED',
        decisionAt: new Date(),
        decisionByUserId: input.reviewerUserId,
        decisionNote: input.note ?? null,
      },
    });
    return this.caseClueRevisionDraftDto(updated);
  }

  async applyApprovedClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
  }) {
    const draft = await this.loadCaseClueRevisionDraft(input.draftId);
    if (draft.status === 'APPLIED') {
      return {
        ...this.caseClueRevisionDraftDto(draft),
        applied: true,
        reason: 'already_applied',
        caseId: draft.caseId,
      };
    }
    if (draft.status !== 'APPROVED') {
      throw new BadRequestException(
        'Only approved clue revision drafts can be applied',
      );
    }
    if (!this.canMaterializeClueRevision(draft.case)) {
      const blocked = await this.prisma.caseClueRevisionDraft.update({
        where: { id: draft.id },
        data: {
          status: 'BLOCKED_CASE_NOT_EDITABLE',
          decisionAt: new Date(),
          decisionByUserId: input.reviewerUserId,
          decisionNote: 'Target case is not editable.',
        },
      });
      return {
        ...this.caseClueRevisionDraftDto(blocked),
        applied: false,
        reason: 'target_case_not_editable',
        caseId: draft.caseId,
      };
    }

    return {
      ...this.caseClueRevisionDraftDto(draft),
      applied: false,
      reason: 'app007_expected_revision_required',
      caseId: draft.caseId,
    };
  }

  async upsertCaseLearningGoalCoverage(input: {
    diagnosisRegistryId: string;
    coverageId?: string | null;
    payload: {
      caseId: string;
      learningGoalId: string;
      learningGoal: string;
      coverageStrength?: number;
      coveredDiscriminators?: string[];
      missingDiscriminators?: string[];
      coveredMimics?: string[];
      missingMimics?: string[];
      evidenceSource?: string;
    };
    userId: string;
  }) {
    await this.assertCaseBelongsToDiagnosis(
      input.diagnosisRegistryId,
      input.payload.caseId,
    );
    const data = {
      diagnosisRegistryId: input.diagnosisRegistryId,
      caseId: input.payload.caseId,
      learningGoalId: input.payload.learningGoalId,
      learningGoal: input.payload.learningGoal,
      coverageStrength: this.clampPercent(input.payload.coverageStrength ?? 0),
      coveredDiscriminators: (input.payload.coveredDiscriminators ??
        []) as Prisma.InputJsonValue,
      missingDiscriminators: (input.payload.missingDiscriminators ??
        []) as Prisma.InputJsonValue,
      coveredMimics: (input.payload.coveredMimics ??
        []) as Prisma.InputJsonValue,
      missingMimics: (input.payload.missingMimics ??
        []) as Prisma.InputJsonValue,
      evidenceSource: input.payload.evidenceSource ?? 'editorial_annotation',
    };
    const row = input.coverageId
      ? await this.prisma.caseLearningGoalCoverage.update({
          where: { id: input.coverageId },
          data,
          include: { case: { select: { id: true, title: true } } },
        })
      : await this.prisma.caseLearningGoalCoverage.upsert({
          where: {
            caseId_learningGoalId: {
              caseId: input.payload.caseId,
              learningGoalId: input.payload.learningGoalId,
            },
          },
          update: data,
          create: data,
          include: { case: { select: { id: true, title: true } } },
        });
    await this.recordCoverageAudit({
      diagnosisRegistryId: input.diagnosisRegistryId,
      actionType: input.coverageId
        ? 'update_case_learning_goal_coverage'
        : 'create_case_learning_goal_coverage',
      caseId: row.caseId,
      affectedArtifactType: 'CASE_LEARNING_GOAL_COVERAGE',
      affectedArtifactId: row.id,
      payload: row,
      userId: input.userId,
    });
    return this.caseLearningGoalCoverageDto(row);
  }

  async deleteCaseLearningGoalCoverage(input: {
    diagnosisRegistryId: string;
    coverageId: string;
    userId: string;
  }) {
    const row = await this.prisma.caseLearningGoalCoverage.findFirst({
      where: {
        id: input.coverageId,
        diagnosisRegistryId: input.diagnosisRegistryId,
      },
      include: { case: { select: { id: true, title: true } } },
    });
    if (!row) {
      throw new NotFoundException('Case learning-goal coverage row not found');
    }
    await this.prisma.caseLearningGoalCoverage.delete({
      where: { id: row.id },
    });
    await this.recordCoverageAudit({
      diagnosisRegistryId: input.diagnosisRegistryId,
      actionType: 'delete_case_learning_goal_coverage',
      caseId: row.caseId,
      affectedArtifactType: 'CASE_LEARNING_GOAL_COVERAGE',
      affectedArtifactId: row.id,
      payload: row,
      userId: input.userId,
    });
    return { deleted: true, id: row.id };
  }

  async upsertCaseEscalationAnnotation(input: {
    diagnosisRegistryId: string;
    annotationId?: string | null;
    payload: {
      caseId: string;
      escalationType: string;
      covered?: boolean;
      evidenceStrength?: number;
      reasoningPathId?: string | null;
      notes?: string | null;
    };
    userId: string;
  }) {
    await this.assertCaseBelongsToDiagnosis(
      input.diagnosisRegistryId,
      input.payload.caseId,
    );
    const data = {
      diagnosisRegistryId: input.diagnosisRegistryId,
      caseId: input.payload.caseId,
      escalationType: input.payload.escalationType,
      covered: input.payload.covered ?? false,
      evidenceStrength: this.clampPercent(input.payload.evidenceStrength ?? 0),
      reasoningPathId: input.payload.reasoningPathId ?? null,
      notes: input.payload.notes ?? null,
    };
    const row = input.annotationId
      ? await this.prisma.caseEscalationAnnotation.update({
          where: { id: input.annotationId },
          data,
          include: { case: { select: { id: true, title: true } } },
        })
      : await this.prisma.caseEscalationAnnotation.upsert({
          where: {
            caseId_escalationType: {
              caseId: input.payload.caseId,
              escalationType: input.payload.escalationType,
            },
          },
          update: data,
          create: data,
          include: { case: { select: { id: true, title: true } } },
        });
    await this.recordCoverageAudit({
      diagnosisRegistryId: input.diagnosisRegistryId,
      actionType: input.annotationId
        ? 'update_case_escalation_annotation'
        : 'create_case_escalation_annotation',
      caseId: row.caseId,
      affectedArtifactType: 'CASE_ESCALATION_ANNOTATION',
      affectedArtifactId: row.id,
      payload: row,
      userId: input.userId,
    });
    return this.caseEscalationAnnotationDto(row);
  }

  async deleteCaseEscalationAnnotation(input: {
    diagnosisRegistryId: string;
    annotationId: string;
    userId: string;
  }) {
    const row = await this.prisma.caseEscalationAnnotation.findFirst({
      where: {
        id: input.annotationId,
        diagnosisRegistryId: input.diagnosisRegistryId,
      },
      include: { case: { select: { id: true, title: true } } },
    });
    if (!row) {
      throw new NotFoundException('Case escalation annotation not found');
    }
    await this.prisma.caseEscalationAnnotation.delete({
      where: { id: row.id },
    });
    await this.recordCoverageAudit({
      diagnosisRegistryId: input.diagnosisRegistryId,
      actionType: 'delete_case_escalation_annotation',
      caseId: row.caseId,
      affectedArtifactType: 'CASE_ESCALATION_ANNOTATION',
      affectedArtifactId: row.id,
      payload: row,
      userId: input.userId,
    });
    return { deleted: true, id: row.id };
  }

  async listDiscriminatorAnnotationsForCase(caseId: string) {
    const rows = await this.prisma.caseClueDiscriminatorAnnotation.findMany({
      where: { caseId },
      orderBy: [{ clueOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return this.caseClueDiscriminatorAnnotationDtos(rows);
  }

  async createDiscriminatorAnnotation(
    caseId: string,
    payload: {
      clueOrder?: number;
      clueIndex?: number | null;
      eliminatedDiagnosisId?: string | null;
      eliminatedDiagnosisName?: string;
      discriminator?: string;
      reasoning?: string | null;
      eliminationStrength?: string;
      educationalValue?: string;
    },
    reviewerUserId: string,
  ) {
    await this.assertCaseExists(caseId);
    const data = this.discriminatorAnnotationData(payload, reviewerUserId);
    const row = await this.prisma.caseClueDiscriminatorAnnotation.create({
      data: { ...data, caseId },
    });
    await this.recordDiscriminatorAnnotationAudit(
      'create_case_clue_discriminator_annotation',
      row,
      reviewerUserId,
    );
    return this.caseClueDiscriminatorAnnotationDto(row);
  }

  async updateDiscriminatorAnnotation(
    caseId: string,
    annotationId: string,
    payload: {
      clueOrder?: number;
      clueIndex?: number | null;
      eliminatedDiagnosisId?: string | null;
      eliminatedDiagnosisName?: string;
      discriminator?: string;
      reasoning?: string | null;
      eliminationStrength?: string;
      educationalValue?: string;
    },
    reviewerUserId: string,
  ) {
    const existing =
      await this.prisma.caseClueDiscriminatorAnnotation.findFirst({
        where: { id: annotationId, caseId },
      });
    if (!existing) {
      throw new NotFoundException('Discriminator annotation not found');
    }
    const row = await this.prisma.caseClueDiscriminatorAnnotation.update({
      where: { id: annotationId },
      data: this.discriminatorAnnotationData(
        { ...existing, ...payload },
        reviewerUserId,
      ),
    });
    await this.recordDiscriminatorAnnotationAudit(
      'update_case_clue_discriminator_annotation',
      row,
      reviewerUserId,
    );
    return this.caseClueDiscriminatorAnnotationDto(row);
  }

  async deleteDiscriminatorAnnotation(
    caseId: string,
    annotationId: string,
    reviewerUserId: string,
  ) {
    const row = await this.prisma.caseClueDiscriminatorAnnotation.findFirst({
      where: { id: annotationId, caseId },
    });
    if (!row) {
      throw new NotFoundException('Discriminator annotation not found');
    }
    await this.prisma.caseClueDiscriminatorAnnotation.delete({
      where: { id: annotationId },
    });
    await this.recordDiscriminatorAnnotationAudit(
      'delete_case_clue_discriminator_annotation',
      row,
      reviewerUserId,
    );
    return { deleted: true, id: row.id };
  }

  async loadRegistry(diagnosisRegistryId: string): Promise<RegistryRow | null> {
    return this.prisma.diagnosisRegistry.findUnique({
      where: { id: diagnosisRegistryId },
      select: {
        id: true,
        canonicalName: true,
        displayLabel: true,
        onboardingStatus: true,
        onboardingStartedAt: true,
        onboardingCompletedAt: true,
        specialty: true,
        category: true,
        bodySystem: true,
        difficultyBand: true,
        aliases: {
          where: { active: true },
          select: { term: true },
          orderBy: { term: 'asc' },
        },
        education: {
          select: {
            id: true,
            editorialStatus: true,
            version: true,
            updatedAt: true,
            summary: true,
            clinicalPattern: true,
            keySymptoms: true,
            keySigns: true,
            examPearls: true,
            scoringSystems: true,
            investigations: true,
            differentials: true,
            management: true,
            complications: true,
            pitfalls: true,
            recallPrompts: true,
            references: true,
          },
        },
        editorialBrief: {
          select: {
            id: true,
            status: true,
            version: true,
            summary: true,
            learningGoals: true,
            requiredTeachingRuleIds: true,
            requiredMimicIds: true,
            requiredPitfalls: true,
            keyInvestigations: true,
            managementAnchors: true,
            difficultyGuidance: true,
            caseGenerationGuidance: true,
            educationGuidance: true,
            graphGuidance: true,
            updatedAt: true,
          },
        },
        editorialBriefCandidates: {
          orderBy: [{ createdAt: 'desc' }],
          take: 50,
          select: {
            id: true,
            diagnosisRegistryId: true,
            baseBriefId: true,
            baseBriefVersion: true,
            baseBriefMaterialHash: true,
            generationPurpose: true,
            generationProvider: true,
            generationModel: true,
            generatorVersion: true,
            promptVersion: true,
            generatedAt: true,
            inputContext: true,
            contextHash: true,
            sourceArtifactIds: true,
            proposedBrief: true,
            resolvedMimics: true,
            unresolvedMimics: true,
            validationStatus: true,
            validationSummary: true,
            validationBlockers: true,
            validationWarnings: true,
            validationMetadata: true,
            reviewStatus: true,
            acceptedAt: true,
            acceptedByUserId: true,
            supersededByCandidateId: true,
            applicationStatus: true,
            appliedAt: true,
            appliedByUserId: true,
            resultingBriefId: true,
            resultingBriefVersion: true,
            applicationFailureReason: true,
            createdAt: true,
            updatedAt: true,
            latestReviewDecision: {
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            reviewDecisions: {
              orderBy: [{ decidedAt: 'asc' }],
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            applicationCommands: {
              orderBy: [{ createdAt: 'asc' }],
              select: {
                id: true,
                status: true,
                commandAction: true,
                actorUserId: true,
                resultBriefId: true,
                resultBriefVersion: true,
                conflictReason: true,
                createdAt: true,
                completedAt: true,
              },
            },
            mimicResolutionDecisions: {
              orderBy: [{ proposedMimicIndex: 'asc' }],
              select: {
                id: true,
                proposedMimicIndex: true,
                originalProposedDiagnosis: true,
                selectedDiagnosisRegistryId: true,
                decision: true,
                reviewerUserId: true,
                rationale: true,
                decidedAt: true,
                createdAt: true,
                selectedDiagnosisRegistry: {
                  select: {
                    id: true,
                    displayLabel: true,
                    canonicalName: true,
                  },
                },
              },
            },
          },
        },
        cases: {
          orderBy: [{ date: 'desc' }],
          take: 50,
          select: {
            id: true,
            title: true,
            difficulty: true,
            editorialStatus: true,
            date: true,
            currentRevisionId: true,
            clues: true,
            differentials: true,
            explanation: true,
            currentRevision: {
              select: {
                id: true,
                revisionNumber: true,
                source: true,
                createdAt: true,
              },
            },
            validationRuns: {
              orderBy: [{ startedAt: 'desc' }],
              take: 1,
              select: {
                id: true,
                revisionId: true,
                outcome: true,
                summary: true,
                findings: true,
                startedAt: true,
                completedAt: true,
              },
            },
            reviews: {
              orderBy: [{ createdAt: 'desc' }],
              take: 5,
              select: {
                id: true,
                revisionId: true,
                reviewerUserId: true,
                decision: true,
                notes: true,
                materialContextHash: true,
                reviewContextIdentity: true,
                createdAt: true,
                decidedAt: true,
              },
            },
            governedApprovalDecisions: {
              orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
              take: 5,
              select: {
                id: true,
                targetRevisionId: true,
                reviewId: true,
                status: true,
                outcome: true,
                effectiveAction: true,
                occurredAt: true,
                createdAt: true,
              },
            },
            publicationDecisions: {
              orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
              take: 5,
              select: {
                id: true,
                caseRevisionId: true,
                approvalDecisionId: true,
                materialContextHash: true,
                validationRunId: true,
                standing: true,
                readinessResult: true,
                outcome: true,
                effectiveAction: true,
                occurredAt: true,
                effectiveAt: true,
                dailyCases: {
                  orderBy: [{ date: 'asc' }, { sequenceIndex: 'asc' }],
                  take: 10,
                  select: {
                    id: true,
                    date: true,
                    track: true,
                    sequenceIndex: true,
                    caseRevisionId: true,
                    publicationDecisionId: true,
                    createdAt: true,
                  },
                },
              },
            },
            dailyCases: {
              orderBy: [{ date: 'asc' }, { sequenceIndex: 'asc' }],
              take: 10,
              select: {
                id: true,
                date: true,
                track: true,
                sequenceIndex: true,
                caseRevisionId: true,
                publicationDecisionId: true,
                createdAt: true,
              },
            },
            clueProgressionAnalyses: {
              orderBy: [{ generatedAt: 'desc' }],
              take: 1,
              select: {
                diagnosticStates: true,
                mimicCollapses: true,
                discriminatorEmergences: true,
                differentialElimination: true,
                leadingDifferentials: true,
                remainingMimics: true,
                discriminatorSignals: true,
                editorialSignals: true,
                likelyLockInClue: true,
                confidenceEstimate: true,
                ambiguityScore: true,
                prematureLeakFlag: true,
                unresolvedAmbiguityFlag: true,
                totalMimicsTracked: true,
                eliminatedMimicCount: true,
                unresolvedMimicCount: true,
                persistentConfusionCount: true,
                weakEliminationCount: true,
                explicitDiscriminatorAnnotationCount: true,
                heuristicOnlyEliminationCount: true,
                missingEditorialAnnotationCount: true,
                editorialNotes: true,
                analysisVersion: true,
                generatedAt: true,
              },
            },
            clueDiscriminatorAnnotations: {
              orderBy: [{ clueOrder: 'asc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                caseId: true,
                clueOrder: true,
                clueIndex: true,
                eliminatedDiagnosisId: true,
                eliminatedDiagnosisName: true,
                discriminator: true,
                reasoning: true,
                eliminationStrength: true,
                educationalValue: true,
                reviewerUserId: true,
                reviewedAt: true,
                createdAt: true,
                updatedAt: true,
              },
            },
            clueRevisionDrafts: {
              orderBy: [{ clueOrder: 'asc' }, { createdAt: 'desc' }],
              select: {
                id: true,
                caseId: true,
                sourceAuditId: true,
                clueOrder: true,
                clueIndex: true,
                originalClue: true,
                revisedClue: true,
                addedClue: true,
                rationale: true,
                expectedEffect: true,
                status: true,
                reviewerUserId: true,
                decisionAt: true,
                decisionByUserId: true,
                decisionNote: true,
                appliedAt: true,
                appliedByUserId: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
        clinicalCaseDrafts: {
          orderBy: [{ createdAt: 'desc' }],
          take: 50,
          select: {
            id: true,
            diagnosisRegistryId: true,
            generationPurpose: true,
            generationMethod: true,
            selectionSource: true,
            sourceIssue: true,
            generationContext: true,
            generationContextHash: true,
            generatedContent: true,
            validationStatus: true,
            validationSummary: true,
            validationFindings: true,
            blockingFindings: true,
            warningFindings: true,
            reviewStatus: true,
            acceptedAt: true,
            appliedAt: true,
            resultingCaseId: true,
            resultingCaseRevisionId: true,
            createdAt: true,
            updatedAt: true,
            latestReviewDecision: {
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            reviewDecisions: {
              orderBy: [{ decidedAt: 'asc' }],
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            applicationCommands: {
              orderBy: [{ createdAt: 'asc' }],
              select: {
                id: true,
                status: true,
                commandAction: true,
                actorUserId: true,
                resultCaseId: true,
                resultCaseRevisionId: true,
                conflictReason: true,
                createdAt: true,
                completedAt: true,
              },
            },
          },
        },
        diagnosisEducationCandidates: {
          orderBy: [{ createdAt: 'desc' }],
          take: 50,
          select: {
            id: true,
            diagnosisRegistryId: true,
            educationId: true,
            scope: true,
            section: true,
            baseEducationVersion: true,
            baseEducationRevisionId: true,
            originalSection: true,
            proposedEducation: true,
            proposedSection: true,
            proposedReferences: true,
            generationProvider: true,
            generationModel: true,
            generatorVersion: true,
            promptVersion: true,
            generatedAt: true,
            generationPurpose: true,
            sourceIssue: true,
            inputContext: true,
            contextHash: true,
            sourceArtifactIds: true,
            validationStatus: true,
            validationSummary: true,
            validationBlockers: true,
            validationWarnings: true,
            validationMetadata: true,
            reviewStatus: true,
            acceptedAt: true,
            appliedAt: true,
            resultingEducationId: true,
            resultingEducationVersion: true,
            resultingRevisionId: true,
            applicationStatus: true,
            applicationFailureReason: true,
            createdAt: true,
            updatedAt: true,
            latestReviewDecision: {
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            reviewDecisions: {
              orderBy: [{ decidedAt: 'asc' }],
              select: {
                id: true,
                decision: true,
                rationale: true,
                reviewerUserId: true,
                decidedAt: true,
              },
            },
            applicationCommands: {
              orderBy: [{ createdAt: 'asc' }],
              select: {
                id: true,
                status: true,
                commandAction: true,
                actorUserId: true,
                resultEducationId: true,
                resultEducationVersion: true,
                resultRevisionId: true,
                conflictReason: true,
                createdAt: true,
                completedAt: true,
              },
            },
          },
        },
        graphFacts: {
          where: { status: DiagnosisGraphFactStatus.ACTIVE },
          orderBy: [{ type: 'asc' }, { label: 'asc' }],
          select: {
            id: true,
            type: true,
            label: true,
            targetDiagnosisRegistryId: true,
            updatedAt: true,
          },
        },
      },
    });
  }

  private async getTeachingRelationships(diagnosisRegistryId: string) {
    return this.prisma.diagnosisTeachingRelationship.findMany({
      where: {
        OR: [
          { sourceDiagnosisRegistryId: diagnosisRegistryId },
          { targetDiagnosisRegistryId: diagnosisRegistryId },
        ],
      },
      include: {
        sourceDiagnosisRegistry: {
          select: { id: true, displayLabel: true, canonicalName: true },
        },
        targetDiagnosisRegistry: {
          select: { id: true, displayLabel: true, canonicalName: true },
        },
        supportingGraphFact: {
          select: { id: true, type: true, label: true, status: true },
        },
        supportingTeachingRule: {
          select: { id: true, stableKey: true, title: true, status: true },
        },
      },
      orderBy: [
        {
          status: 'asc',
        },
        { updatedAt: 'desc' },
      ],
      take: 100,
    });
  }

  private async getEvidenceGraph(diagnosisRegistryId: string) {
    const relationships =
      await this.prisma.diagnosisEvidenceRelationship.findMany({
        where: { diagnosisRegistryId },
        include: {
          evidenceNode: true,
          supportingTeachingRelationship: {
            select: {
              id: true,
              relationshipType: true,
              teachingPurpose: true,
              status: true,
            },
          },
          supportingTeachingRule: {
            select: { id: true, stableKey: true, title: true, status: true },
          },
          supportingCase: {
            select: { id: true, title: true, editorialStatus: true },
          },
        },
        orderBy: [
          { status: 'asc' },
          { discriminatorWeight: 'desc' },
          { strength: 'desc' },
          { updatedAt: 'desc' },
        ],
        take: 150,
      });
    const active = relationships.filter(
      (relationship) => relationship.status === 'ACTIVE',
    );

    return {
      summary: {
        total: relationships.length,
        active: active.length,
        discriminatorEvidence: relationships.filter(
          (relationship) =>
            relationship.relationshipType === 'DISCRIMINATES' ||
            relationship.discriminatorWeight >= 3,
        ).length,
        weakEvidenceCoverage: active.filter(
          (relationship) => relationship.strength <= 1,
        ).length,
        byType: relationships.reduce<Record<string, number>>(
          (acc, relationship) => {
            const type = relationship.evidenceNode.evidenceType;
            acc[type] = (acc[type] ?? 0) + 1;
            return acc;
          },
          {},
        ),
      },
      relationships,
    };
  }

  private emptyEvidenceGraph() {
    return {
      summary: {
        total: 0,
        active: 0,
        discriminatorEvidence: 0,
        weakEvidenceCoverage: 0,
        byType: {},
      },
      relationships: [],
    };
  }

  private async getDifferentialResolutionSummary(diagnosisRegistryId: string) {
    const [caseRows, educationRows] = await Promise.all([
      this.prisma.caseDifferentialMapping.groupBy({
        by: ['status'],
        where: {
          case: { diagnosisRegistryId },
        },
        _count: { _all: true },
      }),
      this.prisma.educationDifferentialMapping.groupBy({
        by: ['status'],
        where: { diagnosisRegistryId },
        _count: { _all: true },
      }),
    ]);
    const summary = this.emptyDifferentialResolutionSummary();

    for (const row of [...caseRows, ...educationRows]) {
      const count = row._count._all;
      if (row.status === DifferentialResolutionStatus.RESOLVED) {
        summary.resolved += count;
      } else if (row.status === DifferentialResolutionStatus.AMBIGUOUS) {
        summary.ambiguous += count;
      } else if (row.status === DifferentialResolutionStatus.UNRESOLVED) {
        summary.unresolved += count;
      } else if (row.status === DifferentialResolutionStatus.REJECTED) {
        summary.rejected += count;
      }
    }

    return summary;
  }

  private async getRegistryCandidateCounts(diagnosisRegistryId: string) {
    const [registryCandidateCount, pendingRegistryCandidateCount] =
      await Promise.all([
        this.prisma.diagnosisRegistryCandidate.count({
          where: { contextDiagnosisRegistryId: diagnosisRegistryId },
        }),
        this.prisma.diagnosisRegistryCandidate.count({
          where: {
            contextDiagnosisRegistryId: diagnosisRegistryId,
            status: {
              in: [
                DiagnosisRegistryCandidateStatus.CANDIDATE,
                DiagnosisRegistryCandidateStatus.NEEDS_REVIEW,
                DiagnosisRegistryCandidateStatus.APPROVED_PENDING_CREATE,
              ],
            },
          },
        }),
      ]);

    return {
      registryCandidateCount,
      pendingRegistryCandidateCount,
    };
  }

  private emptyDifferentialResolutionSummary() {
    return {
      resolved: 0,
      ambiguous: 0,
      unresolved: 0,
      rejected: 0,
    };
  }

  private emptyDifferentialCoverage() {
    return {
      totalDifferentials: 0,
      resolvedLinks: 0,
      unresolvedMappings: 0,
    };
  }

  private emptyRegistryCandidateCounts() {
    return {
      registryCandidateCount: 0,
      pendingRegistryCandidateCount: 0,
    };
  }

  private async getUnsupportedClaimsBySection(diagnosisRegistryId: string) {
    const runs = await this.prisma.reasoningDraftValidationRun.findMany({
      where: { diagnosisRegistryId },
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        artifactType: true,
        artifactId: true,
        trustTier: true,
        validationStatus: true,
        unsupportedClaimSignals: true,
        createdAt: true,
      },
    });
    const claims = new Map<
      string,
      {
        sectionId: string;
        sectionType: string;
        claimId: string;
        claimText: string;
        severity: ReadinessSeverity;
        artifactId: string;
        evidenceIds: string[];
        repairTarget: string;
        sourceType: string;
        createdAt: string;
        repairableAutomatically: boolean;
        blocksPublication: boolean;
      }
    >();

    for (const run of runs) {
      for (const signal of this.asRecordArray(run.unsupportedClaimSignals)) {
        const claimText =
          this.stringValue(signal.message) ??
          this.stringValue(signal.claimText) ??
          this.stringValue(signal.code) ??
          'Unsupported claim requires review.';
        const sectionType =
          this.stringValue(signal.sectionType) ??
          this.sectionTypeFromArtifact(String(run.artifactType));
        const sectionId =
          this.stringValue(signal.sectionId) ??
          `${run.artifactType}:${run.artifactId}`;
        const claimId =
          this.stringValue(signal.claimId) ??
          this.stableKey(`${sectionId}:${claimText}`);
        const key = `${sectionId}:${claimId}`;
        if (claims.has(key)) {
          continue;
        }

        claims.set(key, {
          sectionId,
          sectionType,
          claimId,
          claimText,
          severity:
            run.trustTier === 'BLOCKED' || run.validationStatus === 'FAILED'
              ? 'blocker'
              : 'warning',
          artifactId: run.artifactId,
          evidenceIds: this.stringArray(signal.evidenceIds),
          repairTarget:
            this.stringValue(signal.repairTarget) ??
            `${run.artifactType}:${run.artifactId}`,
          sourceType: String(run.artifactType),
          createdAt: this.toIso(run.createdAt),
          repairableAutomatically:
            run.artifactType === 'EDUCATION_SECTION' ||
            run.artifactType === 'TEACHING_RULE',
          blocksPublication:
            run.trustTier === 'BLOCKED' || run.validationStatus === 'FAILED',
        });
      }
    }

    return [...claims.values()].sort(
      (left, right) =>
        Number(right.blocksPublication) - Number(left.blocksPublication) ||
        right.createdAt.localeCompare(left.createdAt),
    );
  }

  private async findUnsupportedClaim(
    diagnosisRegistryId: string,
    claimId: string,
  ) {
    const claims =
      await this.getUnsupportedClaimsBySection(diagnosisRegistryId);
    return claims.find((claim) => claim.claimId === claimId) ?? null;
  }

  private proposeClaimRepair(claimText: string, evidenceIds: string[]) {
    const softened = claimText
      .replace(/\balways\b/gi, 'can')
      .replace(/\bnever\b/gi, 'does not typically')
      .replace(/\bpathognomonic\b/gi, 'supportive')
      .replace(/\bdiagnostic of\b/gi, 'supportive of')
      .replace(/\brules out\b/gi, 'makes less likely')
      .replace(/\brules in\b/gi, 'supports')
      .replace(/\bdefinitive\b/gi, 'supportive')
      .replace(/\bguarantees\b/gi, 'supports');
    const evidenceSuffix = evidenceIds.length
      ? ` Supported evidence: ${evidenceIds.join(', ')}.`
      : ' Evidence support still needs to be linked before acceptance.';
    return `${softened}${softened.endsWith('.') ? '' : '.'}${evidenceSuffix}`;
  }

  private async getPersistedCaseLearningGoalCoverage(
    diagnosisRegistryId: string,
  ) {
    const rows = await this.prisma.caseLearningGoalCoverage.findMany({
      where: { diagnosisRegistryId },
      include: {
        case: { select: { id: true, title: true } },
      },
      orderBy: [
        { learningGoalId: 'asc' },
        { coverageStrength: 'desc' },
        { updatedAt: 'desc' },
      ],
      take: 500,
    });

    return rows.map((row) => ({
      caseId: row.caseId,
      caseTitle: row.case.title,
      learningGoalId: row.learningGoalId,
      learningGoal: row.learningGoal,
      coverageStrength: row.coverageStrength,
      coveredDiscriminators: this.stringArray(row.coveredDiscriminators),
      missingDiscriminators: this.stringArray(row.missingDiscriminators),
      coveredMimics: this.stringArray(row.coveredMimics),
      missingMimics: this.stringArray(row.missingMimics),
      evidenceSource: row.evidenceSource,
      updatedAt: this.toIso(row.updatedAt),
    }));
  }

  private async getPersistedCaseEscalationAnnotations(
    diagnosisRegistryId: string,
  ) {
    const rows = await this.prisma.caseEscalationAnnotation.findMany({
      where: { diagnosisRegistryId },
      include: {
        case: { select: { id: true, title: true } },
      },
      orderBy: [
        { covered: 'desc' },
        { evidenceStrength: 'desc' },
        { updatedAt: 'desc' },
      ],
      take: 250,
    });

    return rows.map((row) => ({
      caseId: row.caseId,
      caseTitle: row.case.title,
      escalationType: row.escalationType,
      covered: row.covered,
      evidenceStrength: row.evidenceStrength,
      reasoningPathId: row.reasoningPathId,
      notes: row.notes,
      coverageSource: 'explicit' as const,
      updatedAt: this.toIso(row.updatedAt),
    }));
  }

  private async getAiDraftAuditTrail(diagnosisRegistryId: string) {
    const rows = await this.prisma.aiDraftRevisionAudit.findMany({
      where: { diagnosisRegistryId },
      orderBy: [{ createdAt: 'desc' }],
      take: 25,
      select: {
        id: true,
        caseId: true,
        actionType: true,
        sourceIssue: true,
        inputContext: true,
        generatedOutput: true,
        editorDecision: true,
        affectedArtifactType: true,
        affectedArtifactId: true,
        reviewStatus: true,
        createdByUserId: true,
        reviewerUserId: true,
        decisionAt: true,
        reviewNote: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      caseId: row.caseId,
      actionType: row.actionType,
      sourceIssue: row.sourceIssue,
      inputContext: row.inputContext,
      generatedOutput: row.generatedOutput,
      editorDecision: row.editorDecision,
      affectedArtifactType: row.affectedArtifactType,
      affectedArtifactId: row.affectedArtifactId,
      reviewStatus: row.reviewStatus,
      ...this.discriminatorDraftAuditProjection(row),
      createdByUserId: row.createdByUserId,
      reviewerUserId: row.reviewerUserId,
      decisionAt: row.decisionAt ? this.toIso(row.decisionAt) : null,
      reviewNote: row.reviewNote,
      createdAt: this.toIso(row.createdAt),
    }));
  }

  private projectDiscriminatorDraftReviews(
    audits: Array<{
      id: string;
      caseId?: string | null;
      actionType: string;
      sourceIssue: Prisma.JsonValue;
      inputContext?: Prisma.JsonValue;
      generatedOutput: Prisma.JsonValue;
      affectedArtifactType: string;
      affectedArtifactId: string;
      reviewStatus: string;
      reviewNote?: string | null;
      createdAt: string;
    }>,
    clueRevisionDraftsByAuditId: Map<
      string,
      ReturnType<
        DiagnosisEditorialWorkspaceService['projectMaterializedClueRevisionDrafts']
      >[number]
    >,
  ) {
    return audits
      .map((audit) => {
        const projection = this.discriminatorDraftAuditProjection(audit);
        if (!projection.discriminatorDraftReview) {
          return null;
        }
        return {
          auditId: audit.id,
          actionType: audit.actionType,
          affectedArtifactType: audit.affectedArtifactType,
          affectedArtifactId: audit.affectedArtifactId,
          reviewStatus: audit.reviewStatus,
          createdAt: audit.createdAt,
          ...projection,
          ...this.discriminatorDraftMaterializationProjection(
            audit,
            projection.draftKind,
            clueRevisionDraftsByAuditId.get(audit.id),
          ),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }

  private discriminatorDraftMaterializationProjection(
    audit: { id: string; reviewStatus: string; reviewNote?: string | null },
    draftKind?: DiscriminatorDraftKind,
    draft?: ReturnType<
      DiagnosisEditorialWorkspaceService['projectMaterializedClueRevisionDrafts']
    >[number],
  ) {
    if (draftKind !== 'clue_revision_proposal') {
      return { acceptedMaterializationStatus: 'not_applicable' as const };
    }
    if (draft) {
      const status = ['APPLIED', 'APPROVED', 'REJECTED', 'SUPERSEDED'].includes(
        draft.status,
      )
        ? draft.status.toLowerCase()
        : 'materialized';
      return {
        acceptedMaterializationStatus: status,
        revisionDraftId: draft.id,
      };
    }
    if (audit.reviewStatus !== 'ACCEPTED') {
      return { acceptedMaterializationStatus: 'pending' as const };
    }
    if (
      audit.reviewNote?.includes(
        'Accepted as proposal only; target case is not editable.',
      )
    ) {
      return {
        acceptedMaterializationStatus: 'blocked_case_not_editable' as const,
      };
    }
    return { acceptedMaterializationStatus: 'accepted_audit_only' as const };
  }

  private discriminatorDraftAuditProjection(audit: {
    id?: string;
    caseId?: string | null;
    actionType: string;
    sourceIssue: Prisma.JsonValue;
    inputContext?: Prisma.JsonValue;
    generatedOutput: Prisma.JsonValue;
  }) {
    const reviewPayload = this.parseDiscriminatorDraftReviewPayload(audit);
    if (!reviewPayload) {
      return {};
    }

    return {
      draftKind: reviewPayload.draftKind,
      generationIntent: reviewPayload.generationIntent,
      mimicName: reviewPayload.mimicName,
      discriminator: reviewPayload.discriminator,
      caseId: reviewPayload.caseId ?? audit.caseId ?? null,
      sourceClueOrder: reviewPayload.sourceClueOrder ?? null,
      sourceClueIndex: reviewPayload.sourceClueIndex ?? null,
      targetTab:
        reviewPayload.draftKind === 'targeted_discriminator_case'
          ? 'cases'
          : 'cases',
      discriminatorDraftReview: reviewPayload,
    };
  }

  private parseDiscriminatorDraftReviewPayload(audit: {
    actionType: string;
    sourceIssue: Prisma.JsonValue;
    inputContext?: Prisma.JsonValue;
    generatedOutput: Prisma.JsonValue;
    caseId?: string | null;
  }): DiscriminatorDraftReviewPayload | null {
    if (!this.isDiscriminatorDraftAudit(audit.actionType)) {
      return null;
    }
    const generatedOutput = this.jsonRecord(audit.generatedOutput);
    const embedded = this.jsonRecord(generatedOutput.reviewPayload);
    const embeddedTarget = this.jsonRecord(generatedOutput.discriminatorTarget);
    const sourceIssue = this.jsonRecord(audit.sourceIssue);
    const sourceTarget = this.jsonRecord(sourceIssue.target);
    const inputContext = this.jsonRecord(audit.inputContext);
    const contextTarget = this.jsonRecord(inputContext.discriminatorTarget);
    const target = Object.keys(embeddedTarget).length
      ? embeddedTarget
      : Object.keys(sourceTarget).length
        ? sourceTarget
        : contextTarget;
    const draftKind =
      this.stringValue(embedded.draftKind) ??
      (audit.actionType === 'generate_targeted_discriminator_case'
        ? 'targeted_discriminator_case'
        : 'clue_revision_proposal');
    if (
      draftKind !== 'targeted_discriminator_case' &&
      draftKind !== 'clue_revision_proposal'
    ) {
      return null;
    }
    const mimicName =
      this.stringValue(embedded.mimicName) ??
      this.stringValue(target.mimicName);
    const discriminator =
      this.stringValue(embedded.discriminator) ??
      this.stringValue(target.discriminator);
    const generationIntent =
      this.stringValue(embedded.generationIntent) ??
      this.stringValue(target.generationIntent);
    if (!mimicName || !discriminator || !generationIntent) {
      return null;
    }

    return {
      draftKind,
      generationIntent,
      diagnosisRegistryId:
        this.stringValue(embedded.diagnosisRegistryId) ??
        this.stringValue(target.diagnosisRegistryId) ??
        '',
      caseId:
        this.stringValue(embedded.caseId) ??
        this.stringValue(target.caseId) ??
        audit.caseId ??
        undefined,
      sourceClueOrder:
        this.numberValue(embedded.sourceClueOrder) ??
        this.numberValue(target.sourceClueOrder) ??
        this.numberValue(inputContext.desiredClueOrder),
      sourceClueIndex:
        this.numberValue(embedded.sourceClueIndex) ??
        this.numberValue(target.sourceClueIndex),
      mimicDiagnosisId:
        this.stringValue(embedded.mimicDiagnosisId) ??
        this.stringValue(target.mimicDiagnosisId) ??
        undefined,
      mimicName,
      discriminator,
      learnerRisk:
        this.stringValue(embedded.learnerRisk) ??
        this.stringValue(target.learnerRisk) ??
        undefined,
      editorialReason:
        this.stringValue(embedded.editorialReason) ??
        this.stringValue(target.editorialReason) ??
        this.stringValue(generatedOutput.editorialRationale) ??
        undefined,
      proposedOutput: this.discriminatorProposedOutput({
        draftKind,
        embedded,
        generatedOutput,
        inputContext,
        mimicName,
        discriminator,
      }),
      reviewGuidance: this.buildDiscriminatorReviewGuidance(
        generationIntent,
        draftKind,
      ),
    };
  }

  private discriminatorProposedOutput(input: {
    draftKind: DiscriminatorDraftKind;
    embedded: Record<string, Prisma.JsonValue>;
    generatedOutput: Record<string, Prisma.JsonValue>;
    inputContext: Record<string, Prisma.JsonValue>;
    mimicName: string;
    discriminator: string;
  }): DiscriminatorDraftReviewPayload['proposedOutput'] {
    const embeddedOutput = this.jsonRecord(input.embedded.proposedOutput);
    if (Object.keys(embeddedOutput).length) {
      return embeddedOutput as DiscriminatorDraftReviewPayload['proposedOutput'];
    }
    if (input.draftKind === 'targeted_discriminator_case') {
      const result = this.jsonRecord(input.generatedOutput.result);
      const generatedCase =
        this.jsonRecord(result.generatedCase) ||
        this.jsonRecord(input.generatedOutput.caseDraft);
      return {
        title: this.stringValue(generatedCase.title) ?? undefined,
        caseDraft: Object.keys(generatedCase).length ? generatedCase : result,
        clueProgressionRationale:
          'Generated case should keep the mimic plausible early, then separate it with the target discriminator.',
        expectedMimicElimination:
          this.stringValue(input.generatedOutput.intendedMimicElimination) ??
          input.mimicName,
        expectedLearnerTakeaway: input.discriminator,
      };
    }
    const proposedClue =
      this.stringValue(input.generatedOutput.proposedClue) ??
      this.stringValue(input.generatedOutput.replacementOrAdditionalClue);
    const originalClue = this.stringValue(input.inputContext.existingClue);
    return {
      clueRevision: {
        originalClue: originalClue ?? undefined,
        revisedClue: originalClue ? (proposedClue ?? undefined) : undefined,
        addedClue: originalClue ? undefined : (proposedClue ?? undefined),
        rationale:
          this.stringValue(input.generatedOutput.editorialRationale) ??
          undefined,
        expectedEffect:
          this.stringValue(input.generatedOutput.expectedProgressionEffect) ??
          `Strengthens explicit elimination of ${input.mimicName}.`,
      },
      clueProgressionRationale:
        'Revision should make the mimic collapse traceable at the target clue.',
      expectedMimicElimination:
        this.stringValue(input.generatedOutput.intendedMimicElimination) ??
        input.mimicName,
      expectedLearnerTakeaway: input.discriminator,
    };
  }

  private buildDiscriminatorReviewGuidance(
    intent: string,
    draftKind: DiscriminatorDraftKind,
  ): DiscriminatorDraftReviewPayload['reviewGuidance'] {
    const caseDraft = draftKind === 'targeted_discriminator_case';
    return {
      primaryQuestion: caseDraft
        ? 'Does this draft case safely teach the missing discriminator?'
        : 'Does this clue revision make mimic elimination explicit without leaking the answer?',
      acceptEffect: caseDraft
        ? 'Marks the case draft repair as accepted for editorial case drafting; it does not publish.'
        : 'Marks the clue revision proposal as accepted for editorial repair; it does not mutate published cases.',
      rejectEffect:
        'Keeps the detected gap open and records that this draft should not be used.',
      requestChangesHint:
        'Name the missing clinical evidence, clue timing, or learner-confusion issue the next draft should fix.',
      safetyNotes: [
        'Draft-only output: no autonomous publishing.',
        'Editors must verify clinical accuracy and clue pacing before use.',
        intent === 'must_not_miss_separation'
          ? 'Must-not-miss separation requires extra senior review.'
          : 'Confirm the discriminator is specific enough to teach the intended distinction.',
      ],
    };
  }

  private isDiscriminatorDraftAudit(actionType: string) {
    return (
      actionType === 'generate_targeted_discriminator_case' ||
      actionType === 'generate_clue_revision_proposal'
    );
  }

  private reviewStatusForDecision(
    decision: 'accept' | 'reject' | 'request_changes' | 'supersede',
  ) {
    if (decision === 'accept') return 'ACCEPTED';
    if (decision === 'reject') return 'REJECTED';
    if (decision === 'request_changes') return 'NEEDS_CHANGES';
    return 'SUPERSEDED';
  }

  private defaultDraftDecisionNote(
    audit: { actionType: string },
    decision: 'accept' | 'reject' | 'request_changes' | 'supersede',
  ) {
    if (
      decision !== 'accept' ||
      !this.isDiscriminatorDraftAudit(audit.actionType)
    ) {
      return null;
    }
    if (audit.actionType === 'generate_targeted_discriminator_case') {
      return 'Accepted for editorial case drafting; no publication was performed.';
    }
    return 'Accepted revision proposal; no case or clue mutation was performed.';
  }

  private aiDraftDecisionNote(input: {
    audit: { actionType: string };
    decision: 'accept' | 'reject' | 'request_changes' | 'supersede';
    note?: string | null;
    materialization: ClueRevisionMaterializationResult | null;
  }) {
    const defaultNote =
      input.materialization?.note ??
      this.defaultDraftDecisionNote(input.audit, input.decision);
    if (input.note && defaultNote) {
      return `${input.note} ${defaultNote}`;
    }
    return input.note ?? defaultNote ?? null;
  }

  private async applyAcceptedDraftOutput(
    audit: {
      id: string;
      actionType?: string;
      caseId?: string | null;
      affectedArtifactType: string;
      affectedArtifactId: string;
      sourceIssue: Prisma.JsonValue;
      inputContext?: Prisma.JsonValue;
      generatedOutput: Prisma.JsonValue;
    },
    reviewerUserId: string,
  ): Promise<ClueRevisionMaterializationResult> {
    if (this.isDiscriminatorDraftAudit(audit.actionType ?? '')) {
      return this.materializeAcceptedClueRevisionDraft(audit, reviewerUserId);
    }

    if (
      audit.affectedArtifactType !== 'EDUCATION_SECTION' &&
      audit.affectedArtifactType !== 'EDUCATION'
    ) {
      return { materialized: false, status: 'not_applicable' };
    }

    const education = await this.prisma.diagnosisEducation.findUnique({
      where: { id: audit.affectedArtifactId },
    });
    if (!education) {
      throw new NotFoundException('Target education draft not found');
    }
    if (education.editorialStatus === DiagnosisEducationStatus.PUBLISHED) {
      throw new BadRequestException(
        'Accepted claim repairs can only update draft education artifacts',
      );
    }

    const sourceIssue = this.jsonRecord(audit.sourceIssue);
    const generatedOutput = this.jsonRecord(audit.generatedOutput);
    const section = this.educationJsonField(
      this.stringValue(sourceIssue.sectionId),
    );
    const currentValue = (education as Record<string, unknown>)[section] as
      | Prisma.JsonValue
      | null
      | undefined;
    const repairEntry = {
      type: 'CLAIM_REPAIR',
      originalClaim: this.stringValue(generatedOutput.originalClaim),
      acceptedClaim: this.stringValue(generatedOutput.proposedClaim),
      proposedClaim: this.stringValue(generatedOutput.proposedClaim),
      evidenceIds: this.stringArray(generatedOutput.evidenceIds),
      acceptedAt: new Date().toISOString(),
      reviewerUserId,
      sourceAuditId: audit.id,
    };

    await this.prisma.diagnosisEducation.update({
      where: { id: education.id },
      data: {
        editorialStatus: statusAfterEducationContentMutation(
          education.editorialStatus,
        ),
        [section]: this.appendDraftRepair(currentValue, repairEntry),
      },
    });

    return { materialized: false, status: 'not_applicable' };
  }

  private async materializeAcceptedClueRevisionDraft(
    audit: {
      id: string;
      actionType?: string;
      caseId?: string | null;
      affectedArtifactId: string;
      sourceIssue: Prisma.JsonValue;
      inputContext?: Prisma.JsonValue;
      generatedOutput: Prisma.JsonValue;
    },
    reviewerUserId: string,
  ): Promise<ClueRevisionMaterializationResult> {
    const reviewPayload = this.parseDiscriminatorDraftReviewPayload({
      actionType: audit.actionType ?? '',
      sourceIssue: audit.sourceIssue,
      inputContext: audit.inputContext,
      generatedOutput: audit.generatedOutput,
      caseId: audit.caseId,
    });
    if (!reviewPayload) {
      return {
        materialized: false,
        status: 'accepted_audit_only',
        reason: 'malformed_review_payload',
        note: 'Accepted as proposal only; clue revision payload was incomplete.',
      };
    }
    if (reviewPayload.draftKind !== 'clue_revision_proposal') {
      return {
        materialized: false,
        status: 'not_applicable',
        reason: 'targeted_discriminator_case_audit_only',
      };
    }

    const clueRevision = reviewPayload.proposedOutput.clueRevision;
    if (
      !clueRevision ||
      (!clueRevision.revisedClue && !clueRevision.addedClue)
    ) {
      return {
        materialized: false,
        status: 'accepted_audit_only',
        reason: 'missing_proposed_clue',
        note: 'Accepted as proposal only; clue revision payload was incomplete.',
      };
    }

    const caseId =
      reviewPayload.caseId ?? audit.caseId ?? audit.affectedArtifactId ?? null;
    if (!caseId) {
      return {
        materialized: false,
        status: 'accepted_audit_only',
        reason: 'missing_case_id',
        note: 'Accepted as proposal only; target case was not identified.',
      };
    }

    const targetCase = await this.prisma.case.findFirst({
      where: { id: caseId },
      select: { id: true, editorialStatus: true },
    });
    if (!targetCase) {
      return {
        materialized: false,
        status: 'accepted_audit_only',
        reason: 'target_case_not_found',
        note: 'Accepted as proposal only; target case was not found.',
      };
    }
    if (!this.canMaterializeClueRevision(targetCase)) {
      return {
        materialized: false,
        status: 'blocked_case_not_editable',
        reason: 'target_case_not_editable',
        note: 'Accepted as proposal only; target case is not editable.',
      };
    }

    const existing = await this.prisma.caseClueRevisionDraft.findUnique({
      where: { sourceAuditId: audit.id },
      select: { id: true },
    });
    if (existing) {
      return {
        materialized: true,
        status: 'materialized',
        revisionDraftId: existing.id,
        reason: 'already_materialized',
        note: 'Materialized as draft case clue revision.',
      };
    }

    const draft = await this.prisma.caseClueRevisionDraft.create({
      data: {
        caseId: targetCase.id,
        sourceAuditId: audit.id,
        clueOrder: reviewPayload.sourceClueOrder ?? null,
        clueIndex: reviewPayload.sourceClueIndex ?? null,
        originalClue: clueRevision.originalClue ?? null,
        revisedClue: clueRevision.revisedClue ?? null,
        addedClue: clueRevision.addedClue ?? null,
        rationale: clueRevision.rationale ?? null,
        expectedEffect: clueRevision.expectedEffect ?? null,
        status: 'PENDING_REVIEW',
        reviewerUserId,
      },
      select: { id: true },
    });

    return {
      materialized: true,
      status: 'materialized',
      revisionDraftId: draft.id,
      note: 'Materialized as draft case clue revision.',
    };
  }

  private canMaterializeClueRevision(targetCase: {
    editorialStatus: CaseEditorialStatus | null;
  }) {
    const editableStatuses: CaseEditorialStatus[] = [
      CaseEditorialStatus.DRAFT,
      CaseEditorialStatus.REVIEW,
      CaseEditorialStatus.NEEDS_EDIT,
    ];
    return targetCase.editorialStatus
      ? editableStatuses.includes(targetCase.editorialStatus)
      : false;
  }

  private async decideClueRevisionDraft(input: {
    draftId: string;
    reviewerUserId: string;
    note?: string | null;
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_CHANGES';
    allowedStatuses: string[];
  }) {
    const draft = await this.loadCaseClueRevisionDraft(input.draftId);
    if (!input.allowedStatuses.includes(draft.status)) {
      throw new BadRequestException(
        `Clue revision draft cannot move from ${draft.status} to ${input.status}`,
      );
    }
    const updated = await this.prisma.caseClueRevisionDraft.update({
      where: { id: draft.id },
      data: {
        status: input.status,
        decisionAt: new Date(),
        decisionByUserId: input.reviewerUserId,
        decisionNote: input.note ?? null,
      },
    });
    return this.caseClueRevisionDraftDto(updated);
  }

  private async loadCaseClueRevisionDraft(
    draftId: string,
  ): Promise<CaseClueRevisionDraftWithCase> {
    const draft = await this.prisma.caseClueRevisionDraft.findUnique({
      where: { id: draftId },
      include: {
        case: {
          select: this.caseRevisionSnapshotSelect(),
        },
      },
    });
    if (!draft) {
      throw new NotFoundException('Case clue revision draft not found');
    }
    return draft as CaseClueRevisionDraftWithCase;
  }

  private patchCaseCluesForRevisionDraft(draft: CaseClueRevisionDraftWithCase) {
    const clues = this.cloneClueArray(draft.case.clues);
    if (!draft.revisedClue && !draft.addedClue) {
      throw new BadRequestException(
        'Clue revision draft has no proposed clue text',
      );
    }
    let targetIndex = this.resolveClueIndex(clues, draft);
    let originalClue: Prisma.JsonValue | undefined =
      targetIndex !== null ? clues[targetIndex] : undefined;
    if (draft.revisedClue) {
      if (targetIndex === null) {
        throw new BadRequestException(
          'Revised clue requires an existing clueOrder or clueIndex target',
        );
      }
      originalClue = clues[targetIndex];
      clues[targetIndex] = this.replaceClueText(
        clues[targetIndex],
        draft.revisedClue,
      );
    }
    if (draft.addedClue) {
      const insertAt = targetIndex === null ? clues.length : targetIndex + 1;
      clues.splice(
        insertAt,
        0,
        this.buildAddedClue(draft.addedClue, originalClue, insertAt),
      );
      targetIndex = insertAt;
    }
    return {
      clues: this.normalizeClueOrder(clues) as Prisma.InputJsonValue,
      originalClue,
    };
  }

  private cloneClueArray(value: Prisma.JsonValue | null): Prisma.JsonValue[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return JSON.parse(JSON.stringify(value)) as Prisma.JsonValue[];
  }

  private resolveClueIndex(
    clues: Prisma.JsonValue[],
    draft: { clueIndex: number | null; clueOrder: number | null },
  ) {
    if (
      typeof draft.clueIndex === 'number' &&
      draft.clueIndex >= 0 &&
      draft.clueIndex < clues.length
    ) {
      return draft.clueIndex;
    }
    if (typeof draft.clueOrder === 'number') {
      const byOrder = clues.findIndex((clue) => {
        if (!clue || typeof clue !== 'object' || Array.isArray(clue)) {
          return false;
        }
        return (
          this.numberValue((clue as Record<string, Prisma.JsonValue>).order) ===
          draft.clueOrder
        );
      });
      if (byOrder >= 0) {
        return byOrder;
      }
      if (draft.clueOrder >= 0 && draft.clueOrder < clues.length) {
        return draft.clueOrder;
      }
    }
    return null;
  }

  private replaceClueText(
    clue: Prisma.JsonValue,
    text: string,
  ): Prisma.JsonValue {
    if (typeof clue === 'string') {
      return text;
    }
    if (clue && typeof clue === 'object' && !Array.isArray(clue)) {
      const record = clue as Record<string, Prisma.JsonValue>;
      return {
        ...record,
        value: text,
        text,
        sourceRevisionDraft: 'case_clue_revision_draft',
      } as Prisma.JsonValue;
    }
    return { type: 'history', value: text, text } as Prisma.JsonValue;
  }

  private buildAddedClue(
    text: string,
    neighbor: Prisma.JsonValue | undefined,
    order: number,
  ): Prisma.JsonValue {
    const base =
      neighbor && typeof neighbor === 'object' && !Array.isArray(neighbor)
        ? (neighbor as Record<string, Prisma.JsonValue>)
        : {};
    return {
      type: this.stringValue(base.type) ?? 'history',
      value: text,
      text,
      order,
      sourceRevisionDraft: 'case_clue_revision_draft',
    } as Prisma.JsonValue;
  }

  private normalizeClueOrder(clues: Prisma.JsonValue[]) {
    return clues.map((clue, index) => {
      if (clue && typeof clue === 'object' && !Array.isArray(clue)) {
        return {
          ...(clue as Record<string, Prisma.JsonValue>),
          order: index,
        } as Prisma.JsonValue;
      }
      return clue;
    });
  }

  private appliedClueRevisionNote(
    draft: CaseClueRevisionDraftWithCase,
    patch: { originalClue?: Prisma.JsonValue },
  ) {
    return [
      `Applied clue revision draft ${draft.id}.`,
      `Source audit ${draft.sourceAuditId}.`,
      draft.originalClue
        ? `Original clue: ${draft.originalClue}.`
        : patch.originalClue
          ? `Original clue snapshot: ${JSON.stringify(patch.originalClue)}.`
          : null,
      draft.revisedClue ? `Revised clue: ${draft.revisedClue}.` : null,
      draft.addedClue ? `Added clue: ${draft.addedClue}.` : null,
      draft.expectedEffect ? `Expected effect: ${draft.expectedEffect}.` : null,
    ]
      .filter(Boolean)
      .join(' ');
  }

  private appendCaseEditorialNote(current: string | null, note: string) {
    return [current, note].filter(Boolean).join('\n');
  }

  private caseRevisionSnapshotSelect() {
    return {
      id: true,
      editorialStatus: true,
      clues: true,
      title: true,
      date: true,
      difficulty: true,
      history: true,
      symptoms: true,
      labs: true,
      explanation: true,
      differentials: true,
      diagnosisId: true,
      diagnosisRegistryId: true,
      proposedDiagnosisText: true,
      diagnosisMappingStatus: true,
      diagnosisMappingMethod: true,
      diagnosisMappingConfidence: true,
      diagnosisEditorialNote: true,
    } as const;
  }

  private async createCaseRevisionSnapshot(
    tx: Prisma.TransactionClient,
    input: {
      caseRecord: ReturnType<
        DiagnosisEditorialWorkspaceService['caseRevisionSnapshotSelect']
      > extends infer _T
        ? CaseClueRevisionDraftWithCase['case']
        : never;
      createdByUserId: string;
    },
  ) {
    const latestRevision = await tx.caseRevision.findFirst({
      where: { caseId: input.caseRecord.id },
      orderBy: { revisionNumber: 'desc' },
      select: { revisionNumber: true },
    });
    const revision = await tx.caseRevision.create({
      data: {
        caseId: input.caseRecord.id,
        revisionNumber: (latestRevision?.revisionNumber ?? 0) + 1,
        source: CaseSource.ADMIN_EDIT,
        title: input.caseRecord.title,
        date: input.caseRecord.date,
        difficulty: input.caseRecord.difficulty,
        history: input.caseRecord.history,
        symptoms: input.caseRecord.symptoms,
        labs: this.toNullableJsonValue(input.caseRecord.labs),
        clues: this.toNullableJsonValue(input.caseRecord.clues),
        explanation: this.toNullableJsonValue(input.caseRecord.explanation),
        differentials: input.caseRecord.differentials,
        diagnosisId: input.caseRecord.diagnosisId,
        diagnosisRegistryId: input.caseRecord.diagnosisRegistryId,
        proposedDiagnosisText: input.caseRecord.proposedDiagnosisText,
        diagnosisMappingStatus: input.caseRecord
          .diagnosisMappingStatus as never,
        diagnosisMappingMethod: input.caseRecord
          .diagnosisMappingMethod as never,
        diagnosisMappingConfidence: input.caseRecord.diagnosisMappingConfidence,
        diagnosisEditorialNote: input.caseRecord.diagnosisEditorialNote,
        createdByUserId: input.createdByUserId,
      },
      select: { id: true },
    });
    await tx.case.update({
      where: { id: input.caseRecord.id },
      data: { currentRevisionId: revision.id },
    });
  }

  private toNullableJsonValue(
    value: Prisma.JsonValue | null,
  ): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
    return value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
  }

  private nullableTrim(value: string | null | undefined) {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private appendDraftRepair(
    currentValue: Prisma.JsonValue | null | undefined,
    repairEntry: Record<string, Prisma.JsonValue>,
  ): Prisma.InputJsonValue {
    const appendUnique = (items: Array<Record<string, Prisma.JsonValue>>) => {
      const sourceAuditId = this.stringValue(repairEntry.sourceAuditId);
      const exists = items.some(
        (item) =>
          sourceAuditId &&
          this.stringValue(item.sourceAuditId) === sourceAuditId,
      );
      return exists ? items : [...items, repairEntry];
    };

    if (Array.isArray(currentValue)) {
      const sourceAuditId = this.stringValue(repairEntry.sourceAuditId);
      const exists = currentValue.some(
        (item) =>
          sourceAuditId &&
          Boolean(item) &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          this.stringValue(
            (item as Record<string, Prisma.JsonValue>).sourceAuditId,
          ) === sourceAuditId,
      );
      return (
        exists ? currentValue : [...currentValue, repairEntry]
      ) as Prisma.InputJsonValue;
    }
    if (
      currentValue &&
      typeof currentValue === 'object' &&
      !Array.isArray(currentValue)
    ) {
      const record = currentValue as Record<string, Prisma.JsonValue>;
      return {
        ...record,
        claimRepairs: appendUnique(this.asRecordArray(record.claimRepairs)),
      } as Prisma.InputJsonValue;
    }
    return [repairEntry] as Prisma.InputJsonValue;
  }

  private educationJsonField(sectionId: string | null) {
    const field = sectionId ?? 'references';
    const allowed = new Set([
      'summary',
      'clinicalPattern',
      'keySymptoms',
      'keySigns',
      'examPearls',
      'scoringSystems',
      'investigations',
      'differentials',
      'management',
      'complications',
      'pitfalls',
      'recallPrompts',
      'references',
    ]);
    return allowed.has(field) ? field : 'references';
  }

  private async assertCaseBelongsToDiagnosis(
    diagnosisRegistryId: string,
    caseId: string,
  ) {
    const caseRecord = await this.prisma.case.findFirst({
      where: { id: caseId, diagnosisRegistryId },
      select: { id: true },
    });
    if (!caseRecord) {
      throw new BadRequestException(
        'Case does not belong to this diagnosis workspace',
      );
    }
  }

  private async assertCaseExists(caseId: string) {
    const caseRecord = await this.prisma.case.findFirst({
      where: { id: caseId },
      select: { id: true },
    });
    if (!caseRecord) {
      throw new BadRequestException('Case does not exist');
    }
  }

  private discriminatorAnnotationData(
    payload: {
      clueOrder?: number;
      clueIndex?: number | null;
      eliminatedDiagnosisId?: string | null;
      eliminatedDiagnosisName?: string;
      discriminator?: string;
      reasoning?: string | null;
      eliminationStrength?: string;
      educationalValue?: string;
    },
    reviewerUserId: string,
  ) {
    if (
      typeof payload.clueOrder !== 'number' ||
      Number.isNaN(payload.clueOrder)
    ) {
      throw new BadRequestException('clueOrder must be numeric');
    }
    const eliminatedDiagnosisName = payload.eliminatedDiagnosisName?.trim();
    if (!eliminatedDiagnosisName) {
      throw new BadRequestException('eliminatedDiagnosisName is required');
    }
    const discriminator = payload.discriminator?.trim();
    if (!discriminator) {
      throw new BadRequestException('discriminator is required');
    }
    const eliminationStrength = this.constrainedValue(
      payload.eliminationStrength ?? 'moderate',
      ['weak', 'moderate', 'strong'],
      'eliminationStrength',
    );
    const educationalValue = this.constrainedValue(
      payload.educationalValue ?? 'medium',
      ['low', 'medium', 'high'],
      'educationalValue',
    );

    return {
      clueOrder: Math.trunc(payload.clueOrder),
      clueIndex:
        typeof payload.clueIndex === 'number'
          ? Math.trunc(payload.clueIndex)
          : null,
      eliminatedDiagnosisId: payload.eliminatedDiagnosisId ?? null,
      eliminatedDiagnosisName,
      discriminator,
      reasoning: payload.reasoning?.trim() || null,
      eliminationStrength,
      educationalValue,
      reviewerUserId,
      reviewedAt: new Date(),
    };
  }

  private constrainedValue<T extends string>(
    value: string,
    allowed: readonly T[],
    field: string,
  ): T {
    if (!allowed.includes(value as T)) {
      throw new BadRequestException(
        `${field} must be one of ${allowed.join(', ')}`,
      );
    }
    return value as T;
  }

  private async recordCoverageAudit(input: {
    diagnosisRegistryId: string;
    actionType: string;
    caseId: string;
    affectedArtifactType: string;
    affectedArtifactId: string;
    payload: unknown;
    userId: string;
  }) {
    await this.prisma.aiDraftRevisionAudit.create({
      data: {
        diagnosisRegistryId: input.diagnosisRegistryId,
        caseId: input.caseId,
        actionType: input.actionType,
        sourceIssue: { source: 'coverage_annotation' } as Prisma.InputJsonValue,
        inputContext: { caseId: input.caseId } as Prisma.InputJsonValue,
        generatedOutput: this.toInputJson(input.payload),
        affectedArtifactType: input.affectedArtifactType,
        affectedArtifactId: input.affectedArtifactId,
        reviewStatus: 'ACCEPTED',
        createdByUserId: input.userId,
        reviewerUserId: input.userId,
        decisionAt: new Date(),
        editorDecision: 'coverage_annotation_saved',
      },
    });
  }

  private async recordDiscriminatorAnnotationAudit(
    actionType: string,
    row: { id: string; caseId: string },
    userId: string,
  ) {
    const caseRecord = await this.prisma.case.findFirst({
      where: { id: row.caseId },
      select: { diagnosisRegistryId: true },
    });
    if (!caseRecord?.diagnosisRegistryId) {
      return;
    }
    await this.prisma.aiDraftRevisionAudit.create({
      data: {
        diagnosisRegistryId: caseRecord.diagnosisRegistryId,
        caseId: row.caseId,
        actionType,
        sourceIssue: {
          source: 'clue_discriminator_annotation',
        } as Prisma.InputJsonValue,
        inputContext: { caseId: row.caseId } as Prisma.InputJsonValue,
        generatedOutput: this.toInputJson(row),
        affectedArtifactType: 'CASE_CLUE_DISCRIMINATOR_ANNOTATION',
        affectedArtifactId: row.id,
        reviewStatus: 'ACCEPTED',
        createdByUserId: userId,
        reviewerUserId: userId,
        decisionAt: new Date(),
        editorDecision: actionType,
      },
    });
  }

  private caseLearningGoalCoverageDto(row: {
    caseId: string;
    case: { title: string };
    learningGoalId: string;
    learningGoal: string;
    coverageStrength: number;
    coveredDiscriminators: Prisma.JsonValue | null;
    missingDiscriminators: Prisma.JsonValue | null;
    coveredMimics: Prisma.JsonValue | null;
    missingMimics: Prisma.JsonValue | null;
    evidenceSource: string;
    updatedAt: Date;
  }) {
    return {
      caseId: row.caseId,
      caseTitle: row.case.title,
      learningGoalId: row.learningGoalId,
      learningGoal: row.learningGoal,
      coverageStrength: row.coverageStrength,
      coveredDiscriminators: this.stringArray(row.coveredDiscriminators),
      missingDiscriminators: this.stringArray(row.missingDiscriminators),
      coveredMimics: this.stringArray(row.coveredMimics),
      missingMimics: this.stringArray(row.missingMimics),
      evidenceSource: row.evidenceSource,
      updatedAt: this.toIso(row.updatedAt),
    };
  }

  private caseEscalationAnnotationDto(row: {
    caseId: string;
    case: { title: string };
    escalationType: string;
    covered: boolean;
    evidenceStrength: number;
    reasoningPathId: string | null;
    notes: string | null;
    updatedAt: Date;
  }) {
    return {
      caseId: row.caseId,
      caseTitle: row.case.title,
      escalationType: row.escalationType,
      covered: row.covered,
      evidenceStrength: row.evidenceStrength,
      reasoningPathId: row.reasoningPathId,
      notes: row.notes,
      coverageSource: 'explicit' as const,
      updatedAt: this.toIso(row.updatedAt),
      status: row.covered ? 'explicitly_covered' : 'needs_review',
    };
  }

  private caseClueDiscriminatorAnnotationInputs(
    rows: Array<{
      id: string;
      caseId: string;
      clueOrder: number;
      clueIndex: number | null;
      eliminatedDiagnosisId: string | null;
      eliminatedDiagnosisName: string;
      discriminator: string;
      reasoning: string | null;
      eliminationStrength: string;
      educationalValue: string;
    }>,
  ): CaseClueDiscriminatorAnnotationInput[] {
    return rows.map((row) => ({
      id: row.id,
      caseId: row.caseId,
      clueOrder: row.clueOrder,
      clueIndex: row.clueIndex,
      eliminatedDiagnosisId: row.eliminatedDiagnosisId,
      eliminatedDiagnosisName: row.eliminatedDiagnosisName,
      discriminator: row.discriminator,
      reasoning: row.reasoning,
      eliminationStrength: this.constrainedAnnotationValue(
        row.eliminationStrength,
        ['weak', 'moderate', 'strong'],
        'moderate',
      ),
      educationalValue: this.constrainedAnnotationValue(
        row.educationalValue,
        ['low', 'medium', 'high'],
        'medium',
      ),
    }));
  }

  private caseClueDiscriminatorAnnotationDtos(
    rows: Array<{
      id: string;
      caseId: string;
      clueOrder: number;
      clueIndex: number | null;
      eliminatedDiagnosisId: string | null;
      eliminatedDiagnosisName: string;
      discriminator: string;
      reasoning: string | null;
      eliminationStrength: string;
      educationalValue: string;
      reviewerUserId: string | null;
      reviewedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ) {
    return rows.map((row) => this.caseClueDiscriminatorAnnotationDto(row));
  }

  private caseClueDiscriminatorAnnotationDto(row: {
    id: string;
    caseId: string;
    clueOrder: number;
    clueIndex: number | null;
    eliminatedDiagnosisId: string | null;
    eliminatedDiagnosisName: string;
    discriminator: string;
    reasoning: string | null;
    eliminationStrength: string;
    educationalValue: string;
    reviewerUserId: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      caseId: row.caseId,
      clueOrder: row.clueOrder,
      clueIndex: row.clueIndex,
      eliminatedDiagnosisId: row.eliminatedDiagnosisId,
      eliminatedDiagnosisName: row.eliminatedDiagnosisName,
      discriminator: row.discriminator,
      reasoning: row.reasoning,
      eliminationStrength: row.eliminationStrength,
      educationalValue: row.educationalValue,
      reviewerUserId: row.reviewerUserId,
      reviewedAt: row.reviewedAt ? this.toIso(row.reviewedAt) : null,
      createdAt: this.toIso(row.createdAt),
      updatedAt: this.toIso(row.updatedAt),
    };
  }

  private projectMaterializedClueRevisionDrafts(cases: CaseRow[]) {
    return cases.flatMap((caseRecord) =>
      this.caseClueRevisionDraftDtos(
        caseRecord.clueRevisionDrafts ?? [],
        caseRecord.editorialStatus,
      ),
    );
  }

  private caseClueRevisionDraftDtos(
    rows: NonNullable<CaseRow['clueRevisionDrafts']>,
    editorialStatus?: CaseEditorialStatus | null,
  ) {
    return rows.map((row) =>
      this.caseClueRevisionDraftDto(
        editorialStatus === undefined
          ? row
          : { ...row, case: { editorialStatus } },
      ),
    );
  }

  private caseClueRevisionDraftDto(
    row: CaseClueRevisionDraftRow & {
      case?: { editorialStatus: CaseEditorialStatus | null };
    },
  ) {
    const editable = row.case
      ? this.canMaterializeClueRevision(row.case)
      : true;
    const blockedReason = editable ? null : 'Target case is not editable.';
    return {
      id: row.id,
      caseId: row.caseId,
      sourceAuditId: row.sourceAuditId,
      clueOrder: row.clueOrder,
      clueIndex: row.clueIndex,
      originalClue: row.originalClue,
      revisedClue: row.revisedClue,
      addedClue: row.addedClue,
      rationale: row.rationale,
      expectedEffect: row.expectedEffect,
      status: row.status,
      reviewerUserId: row.reviewerUserId,
      decisionAt: row.decisionAt ? this.toIso(row.decisionAt) : null,
      decisionByUserId: row.decisionByUserId,
      decisionNote: row.decisionNote,
      appliedAt: row.appliedAt ? this.toIso(row.appliedAt) : null,
      appliedByUserId: row.appliedByUserId,
      createdAt: this.toIso(row.createdAt),
      updatedAt: this.toIso(row.updatedAt),
      canEdit:
        editable && ['PENDING_REVIEW', 'NEEDS_CHANGES'].includes(row.status),
      canApprove:
        editable && ['PENDING_REVIEW', 'NEEDS_CHANGES'].includes(row.status),
      canApply: editable && row.status === 'APPROVED',
      blockedReason,
    };
  }

  private constrainedAnnotationValue<T extends string>(
    value: string,
    allowed: readonly T[],
    fallback: T,
  ): T {
    return allowed.includes(value as T) ? (value as T) : fallback;
  }

  private buildLearningGoalCoverage(input: {
    registry: RegistryRow;
    brief: { learningGoals?: Prisma.JsonValue } | null | undefined;
    cases: ReturnType<DiagnosisEditorialWorkspaceService['buildCases']>;
    coverageGaps: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageGaps']
    >;
    teachingRelationships: Array<{
      relationshipType: string;
      status: string;
      targetDiagnosisRegistryId: string;
    }>;
    evidenceCoverage: {
      missingEvidence?: Array<{ type: string; label: string }>;
    } | null;
    reasoningPaths: Array<{
      status: string;
      escalationEvidenceNodeIds: string[];
    }>;
    persistedCoverage: Array<{
      caseId: string;
      learningGoalId: string;
      learningGoal: string;
      coverageStrength: number;
      coveredDiscriminators: string[];
      missingDiscriminators: string[];
      coveredMimics: string[];
      missingMimics: string[];
    }>;
  }) {
    const learningGoals = this.stringArray(input.brief?.learningGoals);
    if (input.persistedCoverage.length) {
      const goalIds = [
        ...new Set(input.persistedCoverage.map((row) => row.learningGoalId)),
      ];
      return goalIds.map((learningGoalId) => {
        const rows = input.persistedCoverage.filter(
          (row) => row.learningGoalId === learningGoalId,
        );
        const strongest = rows.reduce(
          (max, row) => Math.max(max, row.coverageStrength),
          0,
        );
        return {
          learningGoalId,
          learningGoal: rows[0]?.learningGoal ?? learningGoalId,
          coveredByCaseIds: rows
            .filter((row) => row.coverageStrength > 0)
            .map((row) => row.caseId),
          uncoveredDiscriminators: this.unique(
            rows.flatMap((row) => row.missingDiscriminators),
          ),
          missingMimics: this.unique(rows.flatMap((row) => row.missingMimics)),
          generationPriority:
            strongest >= 80 ? 'low' : strongest >= 45 ? 'medium' : 'high',
          coveragePct: strongest,
        };
      });
    }

    const alignedCaseIds = input.cases.items
      .filter(
        (caseItem) =>
          caseItem.qualityProjection.sourceSummary.hasTeachingAlignment,
      )
      .map((caseItem) => caseItem.id);
    const missingMimics = input.teachingRelationships
      .filter(
        (relationship) =>
          relationship.relationshipType === 'MIMIC_CONFUSION' &&
          relationship.status !== 'ACTIVE',
      )
      .map((relationship) => relationship.targetDiagnosisRegistryId);
    const uncoveredDiscriminators =
      input.evidenceCoverage?.missingEvidence
        ?.filter((item) => String(item.type).includes('discriminator'))
        .map((item) => item.label) ?? [];
    const hasEscalationGap = !input.reasoningPaths.some(
      (path) =>
        path.status === 'ACTIVE' && path.escalationEvidenceNodeIds.length > 0,
    );
    const caseGapCount = input.coverageGaps.filter(
      (gap) => gap.missingCases,
    ).length;

    return learningGoals.map((goal, index) => {
      const coveredByCaseIds =
        alignedCaseIds.length && caseGapCount === 0 ? alignedCaseIds : [];
      const missing = [
        ...missingMimics,
        ...(hasEscalationGap ? ['escalation_coverage'] : []),
      ];
      return {
        learningGoalId: this.stableKey(goal) || `goal-${index + 1}`,
        learningGoal: goal,
        coveredByCaseIds,
        uncoveredDiscriminators,
        missingMimics: missing,
        generationPriority:
          coveredByCaseIds.length === 0 ||
          uncoveredDiscriminators.length > 0 ||
          missing.length > 0
            ? 'high'
            : 'low',
        coveragePct: coveredByCaseIds.length ? 100 : 0,
      };
    });
  }

  private buildEscalationCoverage(input: {
    reasoningPaths: Array<{
      id: string;
      status: string;
      reasoningGoal: string;
      escalationEvidenceNodeIds: string[];
    }>;
    teachingRelationships: Array<{
      relationshipType: string;
      status: string;
      learnerPitfall: string | null;
      commonConfusionReason: string | null;
    }>;
    evidenceGraph: {
      relationships: Array<{
        relationshipType: string;
        status: string;
      }>;
    };
    cases: ReturnType<DiagnosisEditorialWorkspaceService['buildCases']>;
    evidenceCoverage: { coverageWeaknesses?: string[] } | null;
    caseEscalationCoverage: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCaseEscalationCoverage']
    >;
  }) {
    const escalationPaths = input.reasoningPaths.filter(
      (path) => path.escalationEvidenceNodeIds.length > 0,
    );
    const activeEscalationPath = escalationPaths.find(
      (path) => path.status === 'ACTIVE',
    );
    const activeEscalationRelationships = input.teachingRelationships.filter(
      (relationship) =>
        relationship.relationshipType === 'ESCALATION_CONTRAST' &&
        relationship.status === 'ACTIVE',
    );
    const escalationEvidence = input.evidenceGraph.relationships.filter(
      (relationship) =>
        relationship.relationshipType === 'ESCALATES' &&
        relationship.status === 'ACTIVE',
    );
    const escalationCaseIds = input.caseEscalationCoverage.length
      ? input.caseEscalationCoverage
          .filter((annotation) => annotation.covered)
          .map((annotation) => annotation.caseId)
      : activeEscalationPath && input.cases.summary.usable
        ? input.cases.items
            .filter(
              (caseItem) =>
                this.isUsableCaseStatus(caseItem.editorialStatus) &&
                !caseItem.qualityProjection.blockers.length,
            )
            .map((caseItem) => caseItem.id)
        : [];
    const escalationType =
      activeEscalationPath?.reasoningGoal ??
      activeEscalationRelationships[0]?.learnerPitfall ??
      activeEscalationRelationships[0]?.commonConfusionReason ??
      null;

    return {
      coversEscalation:
        input.caseEscalationCoverage.some((annotation) => annotation.covered) ||
        (Boolean(activeEscalationPath) &&
          (activeEscalationRelationships.length > 0 ||
            escalationEvidence.length > 0)),
      escalationType,
      escalationReasoningPathId: activeEscalationPath?.id ?? null,
      escalationCaseIds,
      missingEscalationTeaching: activeEscalationRelationships.length === 0,
      weakEscalationEvidence:
        escalationEvidence.length === 0 ||
        Boolean(
          input.evidenceCoverage?.coverageWeaknesses?.includes(
            'weak_escalation_evidence',
          ),
        ),
      noPlayableEscalationCase: escalationCaseIds.length === 0,
    };
  }

  private buildCaseEscalationCoverage(input: {
    persistedAnnotations: Array<{
      caseId: string;
      caseTitle: string;
      escalationType: string;
      covered: boolean;
      evidenceStrength: number;
      reasoningPathId: string | null;
      notes: string | null;
      coverageSource: 'explicit';
      updatedAt: string;
    }>;
    reasoningPaths: Array<{
      id: string;
      status: string;
      reasoningGoal: string;
      escalationEvidenceNodeIds: string[];
    }>;
    cases: ReturnType<DiagnosisEditorialWorkspaceService['buildCases']>;
  }) {
    if (input.persistedAnnotations.length) {
      return input.persistedAnnotations.map((annotation) => ({
        ...annotation,
        status: annotation.covered ? 'explicitly_covered' : 'needs_review',
      }));
    }

    const activeEscalationPath = input.reasoningPaths.find(
      (path) =>
        path.status === 'ACTIVE' && path.escalationEvidenceNodeIds.length > 0,
    );
    if (!activeEscalationPath) {
      return [];
    }

    return input.cases.items
      .filter(
        (caseItem) =>
          this.isUsableCaseStatus(caseItem.editorialStatus) &&
          !caseItem.qualityProjection.blockers.length,
      )
      .map((caseItem) => ({
        caseId: caseItem.id,
        caseTitle: caseItem.title,
        escalationType: activeEscalationPath.reasoningGoal,
        covered: true,
        evidenceStrength: activeEscalationPath.escalationEvidenceNodeIds.length,
        reasoningPathId: activeEscalationPath.id,
        notes:
          'Inferred from active reasoning path until explicit case escalation annotations are added.',
        coverageSource: 'inferred' as const,
        updatedAt: caseItem.updatedAt,
        status: 'inferred_covered',
      }));
  }

  private buildMaturityGovernance(input: {
    registry: RegistryRow;
    summary: DiagnosisWorkspaceQualitySummary | null;
    cases: ReturnType<DiagnosisEditorialWorkspaceService['buildCases']>;
    coverageGaps: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageGaps']
    >;
    differentialCoverage: { totalDifferentials: number; resolvedLinks: number };
    evidenceCoverage: { coverageScore?: number } | null;
    lifecycleGovernance: { blockers: string[] } | null;
    escalationCoverage: ReturnType<
      DiagnosisEditorialWorkspaceService['buildEscalationCoverage']
    >;
    learningGoalCoverage: ReturnType<
      DiagnosisEditorialWorkspaceService['buildLearningGoalCoverage']
    >;
  }) {
    const weighting = {
      objectivesWeight: 0.15,
      evidenceWeight: 0.2,
      teachingWeight: 0.15,
      differentialWeight: 0.15,
      caseWeight: 0.15,
      escalationWeight: 0.1,
    };
    const objectives = input.registry.editorialBrief ? 1 : 0;
    const evidence = this.percentToUnit(
      input.evidenceCoverage?.coverageScore ??
        input.summary?.educationQuality.graphReadiness ??
        null,
    );
    const teaching = input.summary?.teachingCoverage.overall ?? 0;
    const differentialCoverage = input.differentialCoverage.totalDifferentials
      ? input.differentialCoverage.resolvedLinks /
        input.differentialCoverage.totalDifferentials
      : 0;
    const caseCoverage = input.cases.summary.total
      ? input.cases.summary.usable / input.cases.summary.total
      : 0;
    const escalationCoverage = input.escalationCoverage.coversEscalation
      ? 1
      : 0;
    const lifecyclePenalty =
      (input.lifecycleGovernance?.blockers.length ?? 0) * 0.08;
    const blockersPenalty =
      (input.summary?.blockers.length ?? 0) * 0.08 +
      input.coverageGaps.filter((gap) => gap.severity === 'blocker').length *
        0.05;
    const weighted =
      objectives * weighting.objectivesWeight +
      evidence * weighting.evidenceWeight +
      teaching * weighting.teachingWeight +
      differentialCoverage * weighting.differentialWeight +
      caseCoverage * weighting.caseWeight +
      escalationCoverage * weighting.escalationWeight;
    const overall = Math.max(
      0,
      Math.min(1, weighted - lifecyclePenalty - blockersPenalty),
    );

    return {
      weighting,
      breakdown: {
        objectives,
        evidence,
        teaching,
        differentialCoverage,
        caseCoverage,
        escalationCoverage,
        lifecyclePenalty,
        blockersPenalty,
        overall,
      },
      explanation: [
        objectives
          ? 'Objectives are present through an editorial brief.'
          : 'Objectives score reduced because no editorial brief is present.',
        `Evidence score is based on ${input.evidenceCoverage ? 'evidence coverage' : 'workspace graph readiness'}.`,
        `Teaching coverage uses ${input.coverageGaps.length} current coverage gaps.`,
        `Case coverage uses ${input.cases.summary.usable}/${input.cases.summary.total} usable cases.`,
        `Learning-goal coverage uses ${input.learningGoalCoverage.length} explicit editorial goals.`,
        input.escalationCoverage.coversEscalation
          ? 'Escalation coverage has active reasoning support.'
          : 'Escalation coverage is reduced because active escalation support is incomplete.',
        lifecyclePenalty
          ? `Lifecycle penalty applied for ${input.lifecycleGovernance?.blockers.length ?? 0} lifecycle blockers.`
          : 'No lifecycle blocker penalty applied.',
        blockersPenalty
          ? 'Blocker penalty applied for workspace or critical coverage blockers.'
          : 'No blocker penalty applied.',
      ],
    };
  }

  private asRecordArray(
    value: Prisma.JsonValue | null | undefined,
  ): Array<Record<string, Prisma.JsonValue>> {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter(
      (item): item is Record<string, Prisma.JsonValue> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item),
    );
  }

  private jsonRecord(
    value: Prisma.JsonValue | null | undefined,
  ): Record<string, Prisma.JsonValue> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, Prisma.JsonValue>;
    }
    return {};
  }

  private toInputJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
  }

  private stringArray(value: Prisma.JsonValue | null | undefined): string[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((item) => {
        if (typeof item === 'string') {
          return item.trim();
        }
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const record = item as Record<string, Prisma.JsonValue>;
          return (
            this.stringValue(record.id) ??
            this.stringValue(record.label) ??
            this.stringValue(record.title) ??
            this.stringValue(record.text)
          );
        }
        return null;
      })
      .filter((item): item is string => Boolean(item));
  }

  private stringValue(value: Prisma.JsonValue | null | undefined) {
    return typeof value === 'string' && value.trim().length
      ? value.trim()
      : null;
  }

  private numberValue(value: Prisma.JsonValue | null | undefined) {
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : undefined;
  }

  private sectionTypeFromArtifact(artifactType: string) {
    switch (artifactType) {
      case 'EDUCATION_SECTION':
        return 'education';
      case 'TEACHING_RULE':
        return 'teaching_rule';
      case 'REASONING_PATH':
        return 'differential_map';
      case 'CASE':
        return 'case';
      default:
        return artifactType.toLowerCase();
    }
  }

  private stableKey(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);
  }

  private percentToUnit(value: number | null | undefined) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return 0;
    }
    return this.clampUnit(value > 1 ? value / 100 : value);
  }

  private clampUnit(value: number) {
    return Math.max(0, Math.min(1, value));
  }

  private clampPercent(value: number) {
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  private buildCases(
    cases: CaseRow[],
    context: {
      diagnosisRegistryId: string;
      diagnosisName: string;
      governanceSnapshots: Map<string, PublicationReadiness | null>;
      linkedDifferentials: Array<{
        diagnosisRegistryId?: string | null;
        displayLabel?: string | null;
        canonicalName?: string | null;
        role?: string | null;
        confidence?: number | null;
        sourceText?: string | null;
      }>;
      teachingRelationships: Array<{
        targetDiagnosisRegistryId?: string | null;
        relationshipType?: string | null;
        teachingPurpose?: string | null;
        discriminatorSummary?: string | null;
        commonConfusionReason?: string | null;
        learnerPitfall?: string | null;
        strength?: number | null;
        status?: string | null;
        targetDiagnosisRegistry?: {
          displayLabel?: string | null;
          canonicalName?: string | null;
        } | null;
        supportingGraphFact?: { label?: string | null } | null;
        supportingTeachingRule?: { title?: string | null } | null;
      }>;
    },
  ) {
    const items = cases.map((caseRecord) => {
      const qualityProjection =
        this.caseQualityProjectionService.buildProjection(caseRecord);
      const clueProgression = this.clueProgressionService.fromPersisted(
        {
          caseId: caseRecord.id,
          diagnosisRegistryId: context.diagnosisRegistryId,
          diagnosisName: context.diagnosisName,
          title: caseRecord.title,
          clues: caseRecord.clues,
          differentials: caseRecord.differentials,
          explanation: caseRecord.explanation,
          differentialContext: {
            linkedDifferentials: context.linkedDifferentials,
            teachingRelationships: context.teachingRelationships,
          },
          clueDiscriminatorAnnotations:
            this.caseClueDiscriminatorAnnotationInputs(
              caseRecord.clueDiscriminatorAnnotations ?? [],
            ),
        },
        caseRecord.clueProgressionAnalyses?.[0] ?? null,
      );
      return {
        id: caseRecord.id,
        title: caseRecord.title,
        editorialStatus: caseRecord.editorialStatus,
        difficulty: caseRecord.difficulty,
        updatedAt: this.toIso(caseRecord.date),
        qualityProjection,
        revisionGovernance: this.caseRevisionGovernanceDto(
          caseRecord,
          context.governanceSnapshots.get(caseRecord.id) ?? null,
        ),
        clueProgression,
        clueDiscriminatorAnnotations: this.caseClueDiscriminatorAnnotationDtos(
          caseRecord.clueDiscriminatorAnnotations ?? [],
        ),
        clueRevisionDrafts: this.caseClueRevisionDraftDtos(
          caseRecord.clueRevisionDrafts ?? [],
          caseRecord.editorialStatus,
        ),
      };
    });
    const usableCases = cases.filter((caseRecord) =>
      this.isUsableCaseStatus(caseRecord.editorialStatus),
    );
    const latest = items[0] ?? null;
    const progressionSignals = this.summarizeClueProgression(items);

    return {
      summary: {
        total: cases.length,
        usable: usableCases.length,
        byStatus: this.countBy(
          cases.map((caseRecord) => caseRecord.editorialStatus),
        ),
        warningCount: items.reduce(
          (count, item) =>
            count +
            item.qualityProjection.warnings.length +
            this.warningProgressionSignalCount(item.clueProgression),
          0,
        ),
        blockerCount: items.reduce(
          (count, item) =>
            count +
            item.qualityProjection.blockers.length +
            this.blockingProgressionSignalCount(item.clueProgression),
          0,
        ),
        progressionSignals,
        latest: latest
          ? {
              id: latest.id,
              title: latest.title,
              editorialStatus: latest.editorialStatus,
              difficulty: latest.difficulty,
              updatedAt: latest.updatedAt,
            }
          : null,
      },
      items,
    };
  }

  private async getCaseGovernanceSnapshots(cases: CaseRow[]) {
    const snapshots = new Map<string, PublicationReadiness | null>();
    await Promise.all(
      cases.map(async (caseRecord) => {
        if (!caseRecord.currentRevisionId) {
          snapshots.set(caseRecord.id, null);
          return;
        }

        if (!this.casePublicationGovernanceService) {
          snapshots.set(caseRecord.id, null);
          return;
        }

        try {
          const readiness =
            await this.casePublicationGovernanceService.getRevisionPublicationReadiness(
              caseRecord.id,
              caseRecord.currentRevisionId,
            );
          snapshots.set(caseRecord.id, readiness);
        } catch {
          snapshots.set(caseRecord.id, null);
        }
      }),
    );
    return snapshots;
  }

  private caseRevisionGovernanceDto(
    caseRecord: CaseRow,
    publicationReadiness: PublicationReadiness | null,
  ) {
    const currentRevisionId = caseRecord.currentRevisionId;
    const governedApprovalDecisions =
      caseRecord.governedApprovalDecisions ?? [];
    const publicationDecisions = caseRecord.publicationDecisions ?? [];
    const reviews = caseRecord.reviews ?? [];
    const dailyCases = caseRecord.dailyCases ?? [];
    const currentRevisionApprovals = governedApprovalDecisions.filter(
      (decision) =>
        Boolean(currentRevisionId) &&
        decision.targetRevisionId === currentRevisionId,
    );
    const activeApproval =
      currentRevisionApprovals.find(
        (decision) =>
          decision.outcome === 'APPROVED' &&
          decision.effectiveAction === 'APPROVE_CASE_REVISION',
      ) ?? null;
    const openReview =
      reviews.find(
        (review) =>
          Boolean(currentRevisionId) &&
          review.revisionId === currentRevisionId &&
          review.decision === null,
      ) ?? null;
    const latestReview =
      reviews.find(
        (review) =>
          Boolean(currentRevisionId) && review.revisionId === currentRevisionId,
      ) ?? null;
    const currentRevisionPublications = publicationDecisions.filter(
      (decision) =>
        Boolean(currentRevisionId) &&
        decision.caseRevisionId === currentRevisionId,
    );
    const activePublication =
      currentRevisionPublications.find(
        (decision) => decision.standing === 'AUTHORIZED',
      ) ?? null;
    const dailyBindings = [
      ...dailyCases,
      ...currentRevisionPublications.flatMap((decision) => decision.dailyCases),
    ].filter(
      (dailyCase, index, collection) =>
        collection.findIndex((candidate) => candidate.id === dailyCase.id) ===
        index,
    );

    return {
      currentRevision: caseRecord.currentRevision
        ? {
            id: caseRecord.currentRevision.id,
            revisionNumber: caseRecord.currentRevision.revisionNumber,
            source: caseRecord.currentRevision.source,
            createdAt: this.toIso(caseRecord.currentRevision.createdAt),
          }
        : null,
      review: {
        activeReviewId: openReview?.id ?? null,
        latestReviewId: latestReview?.id ?? null,
        latestDecision: latestReview?.decision ?? null,
        materialContextHash:
          openReview?.materialContextHash ??
          latestReview?.materialContextHash ??
          null,
        reviewContextIdentity:
          openReview?.reviewContextIdentity ??
          latestReview?.reviewContextIdentity ??
          null,
        startedAt: openReview?.createdAt
          ? this.toIso(openReview.createdAt)
          : null,
        decidedAt: latestReview?.decidedAt
          ? this.toIso(latestReview.decidedAt)
          : null,
      },
      app006Approval: {
        approved: Boolean(activeApproval),
        decisionId: activeApproval?.id ?? null,
        reviewId: activeApproval?.reviewId ?? null,
        outcome: activeApproval?.outcome ?? null,
        effectiveAction: activeApproval?.effectiveAction ?? null,
        occurredAt: activeApproval?.occurredAt
          ? this.toIso(activeApproval.occurredAt)
          : null,
        history: currentRevisionApprovals.map((decision) => ({
          id: decision.id,
          reviewId: decision.reviewId,
          status: decision.status,
          outcome: decision.outcome,
          effectiveAction: decision.effectiveAction,
          occurredAt: this.toIso(decision.occurredAt),
        })),
      },
      publication: {
        readiness: publicationReadiness
          ? {
              result: publicationReadiness.result,
              blockers: publicationReadiness.blockers,
              warnings: publicationReadiness.warnings,
              publicationAuthorized: publicationReadiness.publicationAuthorized,
              currentPublicationStanding:
                publicationReadiness.currentPublicationStanding,
              activePublicationDecisionId:
                publicationReadiness.activePublicationDecisionId,
              materialContextHash: publicationReadiness.materialContextHash,
              validationRunId: publicationReadiness.validationRunId,
              approvalDecisionId: publicationReadiness.approvalDecisionId,
            }
          : null,
        authorized: Boolean(activePublication),
        activePublicationDecisionId: activePublication?.id ?? null,
        standing: activePublication?.standing ?? null,
        occurredAt: activePublication?.occurredAt
          ? this.toIso(activePublication.occurredAt)
          : null,
        history: currentRevisionPublications.map((decision) => ({
          id: decision.id,
          approvalDecisionId: decision.approvalDecisionId,
          materialContextHash: decision.materialContextHash,
          validationRunId: decision.validationRunId,
          standing: decision.standing,
          readinessResult: decision.readinessResult,
          outcome: decision.outcome,
          effectiveAction: decision.effectiveAction,
          occurredAt: this.toIso(decision.occurredAt),
          effectiveAt: this.toIso(decision.effectiveAt),
        })),
      },
      scheduling: {
        scheduled: dailyBindings.length > 0,
        dailyCases: dailyBindings.map((dailyCase) => ({
          id: dailyCase.id,
          date: this.toIso(dailyCase.date),
          track: dailyCase.track,
          sequenceIndex: dailyCase.sequenceIndex,
          caseRevisionId: dailyCase.caseRevisionId,
          publicationDecisionId: dailyCase.publicationDecisionId,
          exactBinding:
            Boolean(currentRevisionId) &&
            dailyCase.caseRevisionId === currentRevisionId &&
            Boolean(dailyCase.publicationDecisionId),
          createdAt: this.toIso(dailyCase.createdAt),
        })),
      },
    };
  }

  private buildClinicalCaseDraftInventory(
    drafts: ClinicalCaseDraftRow[],
    diagnosisName: string,
  ) {
    const items = (drafts ?? []).map((draft) =>
      this.clinicalCaseDraftDto(draft, diagnosisName),
    );
    return {
      summary: {
        total: items.length,
        pendingReview: items.filter(
          (item) => item.reviewStatus === 'PENDING_REVIEW',
        ).length,
        changesRequested: items.filter(
          (item) => item.reviewStatus === 'CHANGES_REQUESTED',
        ).length,
        accepted: items.filter((item) => item.reviewStatus === 'ACCEPTED')
          .length,
        awaitingApplication: items.filter(
          (item) => item.reviewStatus === 'ACCEPTED' && item.applicationAllowed,
        ).length,
        applied: items.filter((item) => item.reviewStatus === 'APPLIED').length,
        rejected: items.filter((item) => item.reviewStatus === 'REJECTED')
          .length,
        blockerCount: items.reduce(
          (count, item) => count + item.validation.blockerCount,
          0,
        ),
        warningCount: items.reduce(
          (count, item) => count + item.validation.warningCount,
          0,
        ),
        byStatus: this.countBy(items.map((item) => item.reviewStatus)),
      },
      items,
    };
  }

  private buildEducationCandidateInventory(
    candidates: DiagnosisEducationCandidateRow[],
    currentEducationVersion: number | null,
  ) {
    const items = (candidates ?? []).map((candidate) =>
      this.educationCandidateDto(candidate, currentEducationVersion),
    );
    const pendingReview = items.filter(
      (item) => item.reviewStatus === 'PENDING_REVIEW',
    ).length;
    const awaitingApplication = items.filter(
      (item) => item.reviewStatus === 'ACCEPTED' && item.applicationAllowed,
    ).length;
    const staleAccepted = items.filter(
      (item) =>
        item.reviewStatus === 'ACCEPTED' &&
        (!item.applicationAllowed || item.stale),
    ).length;
    return {
      summary: {
        total: items.length,
        pendingReview,
        needsChanges: items.filter(
          (item) => item.reviewStatus === 'NEEDS_CHANGES',
        ).length,
        accepted: items.filter((item) => item.reviewStatus === 'ACCEPTED')
          .length,
        awaitingApplication,
        staleAccepted,
        applied: items.filter((item) => item.reviewStatus === 'APPLIED').length,
        rejected: items.filter((item) => item.reviewStatus === 'REJECTED')
          .length,
        superseded: items.filter((item) => item.reviewStatus === 'SUPERSEDED')
          .length,
        actionable: pendingReview + awaitingApplication + staleAccepted,
        blockerCount: items.reduce(
          (count, item) => count + item.validation.blockerCount,
          0,
        ),
        warningCount: items.reduce(
          (count, item) => count + item.validation.warningCount,
          0,
        ),
        byStatus: this.countBy(items.map((item) => item.reviewStatus)),
      },
      groups: {
        pendingReview: items.filter(
          (item) => item.reviewStatus === 'PENDING_REVIEW',
        ),
        needsChanges: items.filter(
          (item) => item.reviewStatus === 'NEEDS_CHANGES',
        ),
        acceptedAwaitingApplication: items.filter(
          (item) => item.reviewStatus === 'ACCEPTED',
        ),
        applied: items.filter((item) => item.reviewStatus === 'APPLIED'),
        rejected: items.filter((item) => item.reviewStatus === 'REJECTED'),
      },
      items,
    };
  }

  private educationCandidateDto(
    candidate: DiagnosisEducationCandidateRow,
    currentEducationVersion: number | null,
  ) {
    const blockers = this.issueArray(candidate.validationBlockers);
    const warnings = this.issueArray(candidate.validationWarnings);
    const stale =
      candidate.baseEducationVersion !== null &&
      currentEducationVersion !== null &&
      candidate.baseEducationVersion !== currentEducationVersion;
    return {
      id: candidate.id,
      diagnosisRegistryId: candidate.diagnosisRegistryId,
      educationId: candidate.educationId,
      scope: candidate.scope,
      section: candidate.section,
      baseEducationVersion: candidate.baseEducationVersion,
      baseEducationRevisionId: candidate.baseEducationRevisionId,
      currentEducationVersion,
      stale,
      reviewStatus: candidate.reviewStatus,
      applicationStatus: candidate.applicationStatus,
      applicationAllowed:
        candidate.reviewStatus === DiagnosisEducationCandidateStatus.ACCEPTED &&
        candidate.applicationStatus !==
          DiagnosisEducationCandidateApplicationStatus.SUCCESS &&
        !stale,
      generatedAt: this.toIso(candidate.generatedAt),
      createdAt: this.toIso(candidate.createdAt),
      updatedAt: this.toIso(candidate.updatedAt),
      acceptedAt: candidate.acceptedAt
        ? this.toIso(candidate.acceptedAt)
        : null,
      appliedAt: candidate.appliedAt ? this.toIso(candidate.appliedAt) : null,
      resultingEducationId: candidate.resultingEducationId,
      resultingEducationVersion: candidate.resultingEducationVersion,
      resultingRevisionId: candidate.resultingRevisionId,
      applicationFailureReason: candidate.applicationFailureReason,
      proposedEducation: candidate.proposedEducation,
      proposedSection: candidate.proposedSection,
      proposedReferences: candidate.proposedReferences,
      originalSection: candidate.originalSection,
      validation: {
        status: candidate.validationStatus,
        summary: candidate.validationSummary,
        blockers,
        warnings,
        blockerCount: blockers.length,
        warningCount: warnings.length,
        metadata: candidate.validationMetadata,
        passed: candidate.validationStatus === ValidationOutcome.PASSED,
      },
      provenance: {
        generationProvider: candidate.generationProvider,
        generationModel: candidate.generationModel,
        generatorVersion: candidate.generatorVersion,
        promptVersion: candidate.promptVersion,
        generationPurpose: candidate.generationPurpose,
        inputContext: candidate.inputContext,
        contextHash: candidate.contextHash,
        sourceArtifactIds: candidate.sourceArtifactIds,
      },
      latestReviewDecision: candidate.latestReviewDecision
        ? {
            ...candidate.latestReviewDecision,
            decidedAt: this.toIso(candidate.latestReviewDecision.decidedAt),
          }
        : null,
      reviewDecisions: candidate.reviewDecisions.map((decision) => ({
        ...decision,
        decidedAt: this.toIso(decision.decidedAt),
      })),
      applicationCommands: candidate.applicationCommands.map((command) => ({
        ...command,
        createdAt: this.toIso(command.createdAt),
        completedAt: command.completedAt
          ? this.toIso(command.completedAt)
          : null,
      })),
    };
  }

  private buildEditorialBriefCandidateInventory(
    candidates: DiagnosisEditorialBriefCandidateRow[],
    currentBrief: RegistryRow['editorialBrief'],
  ) {
    const items = (candidates ?? []).map((candidate) =>
      this.editorialBriefCandidateDto(candidate, currentBrief),
    );
    const pendingReview = items.filter(
      (item) => item.reviewStatus === 'PENDING_REVIEW',
    );
    const acceptedAwaitingApplication = items.filter(
      (item) =>
        item.reviewStatus === 'ACCEPTED' &&
        item.applicationStatus !==
          DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
    );
    const acceptedApplied = items.filter(
      (item) =>
        item.reviewStatus === 'ACCEPTED' &&
        item.applicationStatus ===
          DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
    );
    const staleAccepted = acceptedAwaitingApplication.filter(
      (item) => item.stale || !item.applicationAllowed,
    );

    return {
      summary: {
        total: items.length,
        pendingReview: pendingReview.length,
        needsChanges: items.filter(
          (item) => item.reviewStatus === 'NEEDS_CHANGES',
        ).length,
        accepted: items.filter((item) => item.reviewStatus === 'ACCEPTED')
          .length,
        awaitingApplication: acceptedAwaitingApplication.filter(
          (item) => item.applicationAllowed,
        ).length,
        staleAccepted: staleAccepted.length,
        applied: acceptedApplied.length,
        rejected: items.filter((item) => item.reviewStatus === 'REJECTED')
          .length,
        superseded: items.filter((item) => item.reviewStatus === 'SUPERSEDED')
          .length,
        actionable:
          pendingReview.length +
          acceptedAwaitingApplication.filter((item) => item.applicationAllowed)
            .length +
          staleAccepted.length,
        blockerCount: items.reduce(
          (count, item) => count + item.validation.blockerCount,
          0,
        ),
        warningCount: items.reduce(
          (count, item) => count + item.validation.warningCount,
          0,
        ),
        byReviewStatus: this.countBy(items.map((item) => item.reviewStatus)),
        byApplicationStatus: this.countBy(
          items.map((item) => item.applicationStatus),
        ),
      },
      groups: {
        pendingReview,
        needsChanges: items.filter(
          (item) => item.reviewStatus === 'NEEDS_CHANGES',
        ),
        acceptedAwaitingApplication,
        applied: acceptedApplied,
        rejected: items.filter((item) => item.reviewStatus === 'REJECTED'),
      },
      items,
    };
  }

  private editorialBriefCandidateDto(
    candidate: DiagnosisEditorialBriefCandidateRow,
    currentBrief: RegistryRow['editorialBrief'],
  ) {
    const blockers = this.issueArray(candidate.validationBlockers);
    const warnings = this.issueArray(candidate.validationWarnings);
    const staleReason = this.editorialBriefCandidateStaleReason(
      candidate,
      currentBrief,
    );
    const applicationAllowed =
      candidate.reviewStatus ===
        DiagnosisEditorialBriefCandidateStatus.ACCEPTED &&
      candidate.applicationStatus !==
        DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS &&
      !candidate.supersededByCandidateId &&
      !staleReason;

    return {
      id: candidate.id,
      diagnosisRegistryId: candidate.diagnosisRegistryId,
      baseBriefId: candidate.baseBriefId,
      baseBriefVersion: candidate.baseBriefVersion,
      baseBriefMaterialHash: candidate.baseBriefMaterialHash,
      currentBriefId: currentBrief?.id ?? null,
      currentBriefVersion: currentBrief?.version ?? null,
      stale: Boolean(staleReason),
      staleReason,
      reviewStatus: candidate.reviewStatus,
      applicationStatus: candidate.applicationStatus,
      applicationAllowed,
      generatedAt: this.toIso(candidate.generatedAt),
      createdAt: this.toIso(candidate.createdAt),
      updatedAt: this.toIso(candidate.updatedAt),
      acceptedAt: candidate.acceptedAt
        ? this.toIso(candidate.acceptedAt)
        : null,
      acceptedByUserId: candidate.acceptedByUserId,
      appliedAt: candidate.appliedAt ? this.toIso(candidate.appliedAt) : null,
      appliedByUserId: candidate.appliedByUserId,
      supersededByCandidateId: candidate.supersededByCandidateId,
      resultingBriefId: candidate.resultingBriefId,
      resultingBriefVersion: candidate.resultingBriefVersion,
      applicationFailureReason: candidate.applicationFailureReason,
      proposedBrief: candidate.proposedBrief,
      resolvedMimics: candidate.resolvedMimics,
      unresolvedMimics: candidate.unresolvedMimics,
      validation: {
        status: candidate.validationStatus,
        summary: candidate.validationSummary,
        blockers,
        warnings,
        blockerCount: blockers.length,
        warningCount: warnings.length,
        metadata: candidate.validationMetadata,
        passed: candidate.validationStatus === ValidationOutcome.PASSED,
      },
      provenance: {
        generationProvider: candidate.generationProvider,
        generationModel: candidate.generationModel,
        generatorVersion: candidate.generatorVersion,
        promptVersion: candidate.promptVersion,
        generationPurpose: candidate.generationPurpose,
        inputContext: candidate.inputContext,
        contextHash: candidate.contextHash,
        sourceArtifactIds: candidate.sourceArtifactIds,
      },
      latestReviewDecision: candidate.latestReviewDecision
        ? {
            ...candidate.latestReviewDecision,
            decidedAt: this.toIso(candidate.latestReviewDecision.decidedAt),
          }
        : null,
      reviewDecisions: candidate.reviewDecisions.map((decision) => ({
        ...decision,
        decidedAt: this.toIso(decision.decidedAt),
      })),
      applicationCommands: candidate.applicationCommands.map((command) => ({
        ...command,
        createdAt: this.toIso(command.createdAt),
        completedAt: command.completedAt
          ? this.toIso(command.completedAt)
          : null,
      })),
      mimicResolutionDecisions: (candidate.mimicResolutionDecisions ?? []).map(
        (decision) => ({
          ...decision,
          decidedAt: this.toIso(decision.decidedAt),
          createdAt: this.toIso(decision.createdAt),
        }),
      ),
    };
  }

  private editorialBriefCandidateStaleReason(
    candidate: {
      baseBriefId: string | null;
      baseBriefVersion: number | null;
      baseBriefMaterialHash: string | null;
    },
    currentBrief: RegistryRow['editorialBrief'],
  ) {
    if (!candidate.baseBriefId) {
      return currentBrief
        ? `Generated with no governed Editorial Brief; current governed Brief is v${currentBrief.version}.`
        : null;
    }
    if (!currentBrief) {
      return `Generated from governed Editorial Brief v${candidate.baseBriefVersion ?? 'unknown'}; current governed Brief is missing.`;
    }
    if (currentBrief.id !== candidate.baseBriefId) {
      return `Generated from a different governed Editorial Brief identity.`;
    }
    if (currentBrief.version !== candidate.baseBriefVersion) {
      return `Generated from governed Editorial Brief v${candidate.baseBriefVersion ?? 'unknown'}; current governed Brief is v${currentBrief.version}.`;
    }
    if (
      candidate.baseBriefMaterialHash &&
      buildDiagnosisEditorialBriefMaterialHash(currentBrief) !==
        candidate.baseBriefMaterialHash
    ) {
      return 'Generated from an older governed Editorial Brief material state.';
    }
    return null;
  }

  private clinicalCaseDraftDto(
    draft: ClinicalCaseDraftRow,
    diagnosisName: string,
  ) {
    const generatedContent = this.jsonRecord(draft.generatedContent);
    const generatedCase = this.jsonRecord(generatedContent.generatedCase);
    const snapshot = this.jsonRecord(generatedContent.snapshot);
    const explanation = this.jsonRecord(
      generatedCase.explanation ?? snapshot.explanation,
    );
    const context = this.jsonRecord(draft.generationContext);
    const sourceIssue = this.jsonRecord(draft.sourceIssue);
    const discriminatorTarget = this.jsonRecord(
      sourceIssue.target ?? context.sourceIssue,
    );
    const blockingFindings = this.issueArray(draft.blockingFindings);
    const warningFindings = this.issueArray(draft.warningFindings);
    const clues = this.asRecordArray(
      (generatedCase.clues ?? snapshot.clues) as Prisma.JsonValue,
    );
    const differentials = this.stringArray(
      (generatedCase.differentials ??
        snapshot.differentials) as Prisma.JsonValue | null,
    );
    const finalDiagnosis =
      this.stringValue(generatedCase.answer) ??
      this.stringValue(explanation.diagnosis) ??
      diagnosisName;
    const purpose = this.clinicalCaseDraftPurposeLabel(
      draft.generationPurpose,
      discriminatorTarget,
    );

    return {
      id: draft.id,
      diagnosisRegistryId: draft.diagnosisRegistryId,
      diagnosisDisplayName: diagnosisName,
      generationPurpose: draft.generationPurpose,
      generationPurposeLabel: purpose,
      generationMethod: draft.generationMethod,
      selectionSource: draft.selectionSource,
      sourceIssue: draft.sourceIssue,
      sourceIssueSummary: this.clinicalCaseDraftSourceSummary(
        discriminatorTarget,
        sourceIssue,
      ),
      generatedCase: {
        title: this.stringValue(generatedCase.title) ?? finalDiagnosis,
        finalDiagnosis,
        difficulty:
          this.stringValue(generatedCase.difficulty) ??
          this.stringValue(snapshot.difficulty),
        clueCount: clues.length,
        clues,
        differentials,
        explanation,
        summary: this.stringValue(explanation.summary),
      },
      validation: {
        status: draft.validationStatus,
        summary: draft.validationSummary,
        findings: draft.validationFindings,
        blockers: blockingFindings,
        warnings: warningFindings,
        blockerCount: blockingFindings.length,
        warningCount: warningFindings.length,
        passed: draft.validationStatus === ValidationOutcome.PASSED,
      },
      provenance: {
        generationContext: draft.generationContext,
        generationContextHash: draft.generationContextHash,
        generatedContent: draft.generatedContent,
        generatorVersion: this.stringValue(context.generatorVersion),
        generatedAt:
          this.stringValue(context.generatedAt) ?? this.toIso(draft.createdAt),
        targetDifficulty:
          this.stringValue(context.difficulty) ??
          this.stringValue(generatedContent.difficulty),
      },
      reviewStatus: draft.reviewStatus,
      currentRequiredDecision: this.clinicalCaseDraftRequiredDecision(draft),
      applicationAllowed:
        draft.reviewStatus === ClinicalCaseDraftStatus.ACCEPTED &&
        draft.validationStatus === ValidationOutcome.PASSED &&
        !draft.resultingCaseId,
      resultingCaseId: draft.resultingCaseId,
      resultingCaseRevisionId: draft.resultingCaseRevisionId,
      latestReviewDecision: draft.latestReviewDecision
        ? {
            ...draft.latestReviewDecision,
            decidedAt: this.toIso(draft.latestReviewDecision.decidedAt),
          }
        : null,
      governanceHistory: this.clinicalCaseDraftHistory(draft),
      createdAt: this.toIso(draft.createdAt),
      updatedAt: this.toIso(draft.updatedAt),
    };
  }

  private clinicalCaseDraftPurposeLabel(
    purpose: string,
    discriminatorTarget: Record<string, Prisma.JsonValue>,
  ) {
    if (purpose === 'TARGETED_DISCRIMINATOR_CASE_DRAFT') {
      const mimic = this.stringValue(discriminatorTarget.mimicName);
      return mimic
        ? `Improve discrimination from ${mimic}`
        : 'Targeted discriminator case';
    }
    return 'AI clinical case generation';
  }

  private clinicalCaseDraftSourceSummary(
    discriminatorTarget: Record<string, Prisma.JsonValue>,
    sourceIssue: Record<string, Prisma.JsonValue>,
  ) {
    const discriminator = this.stringValue(discriminatorTarget.discriminator);
    const learnerRisk = this.stringValue(discriminatorTarget.learnerRisk);
    const editorialReason = this.stringValue(
      discriminatorTarget.editorialReason,
    );
    if (discriminator) return discriminator;
    if (learnerRisk) return learnerRisk;
    if (editorialReason) return editorialReason;
    return this.stringValue(sourceIssue.source) ?? null;
  }

  private clinicalCaseDraftRequiredDecision(draft: ClinicalCaseDraftRow) {
    if (draft.reviewStatus === ClinicalCaseDraftStatus.PENDING_REVIEW) {
      return 'Review generated case';
    }
    if (draft.reviewStatus === ClinicalCaseDraftStatus.ACCEPTED) {
      return draft.resultingCaseId
        ? 'Application complete'
        : 'Apply accepted draft';
    }
    if (draft.reviewStatus === ClinicalCaseDraftStatus.CHANGES_REQUESTED) {
      return 'Await revised generation';
    }
    if (draft.reviewStatus === ClinicalCaseDraftStatus.REJECTED) {
      return 'No further draft action';
    }
    if (draft.reviewStatus === ClinicalCaseDraftStatus.APPLIED) {
      return 'Review resulting CaseRevision';
    }
    return 'Review current state';
  }

  private clinicalCaseDraftHistory(draft: ClinicalCaseDraftRow) {
    const history = [
      {
        id: `${draft.id}:generated`,
        event: 'Generated',
        status: 'GENERATED',
        at: this.toIso(draft.createdAt),
        actorUserId: null,
        note: null,
      },
      {
        id: `${draft.id}:validated`,
        event: 'Validated',
        status: draft.validationStatus,
        at: this.toIso(draft.createdAt),
        actorUserId: null,
        note: 'Automated validation only; not human approval.',
      },
      ...draft.reviewDecisions.map((decision) => ({
        id: decision.id,
        event: this.reviewDecisionLabel(decision.decision),
        status: decision.decision,
        at: this.toIso(decision.decidedAt),
        actorUserId: decision.reviewerUserId,
        note: decision.rationale,
      })),
      ...draft.applicationCommands.map((command) => ({
        id: command.id,
        event:
          command.status === 'SUCCESS'
            ? 'Applied accepted draft'
            : 'Application command',
        status: command.status,
        at: this.toIso(command.completedAt ?? command.createdAt),
        actorUserId: command.actorUserId,
        note:
          command.conflictReason ??
          (command.resultCaseRevisionId
            ? `CaseRevision ${command.resultCaseRevisionId}`
            : null),
        resultingCaseId: command.resultCaseId,
        resultingCaseRevisionId: command.resultCaseRevisionId,
      })),
    ];

    return history.sort((left, right) => left.at.localeCompare(right.at));
  }

  private reviewDecisionLabel(decision: ClinicalCaseDraftReviewDecision) {
    if (decision === ClinicalCaseDraftReviewDecision.ACCEPT) return 'Accepted';
    if (decision === ClinicalCaseDraftReviewDecision.REJECT) return 'Rejected';
    return 'Changes requested';
  }

  private issueArray(value: Prisma.JsonValue | null | undefined) {
    const record = this.jsonRecord(value);
    if (Array.isArray(record.issues)) return record.issues;
    if (Array.isArray(value)) return value;
    return [];
  }

  private summarizeClueProgression(
    items: Array<{ clueProgression: ClueProgressionAnalysis }>,
  ) {
    const allSignals = items.flatMap(
      (item) => item.clueProgression.editorialSignals,
    );
    return {
      total: allSignals.length,
      bySignal: this.countBy(allSignals),
      prematureLockInCases: items.filter((item) =>
        item.clueProgression.editorialSignals.includes('premature_lock_in'),
      ).length,
      unresolvedAmbiguityCases: items.filter((item) =>
        item.clueProgression.editorialSignals.includes('unresolved_mimic'),
      ).length,
      abruptGiveawayCases: items.filter((item) =>
        item.clueProgression.editorialSignals.includes('abrupt_giveaway'),
      ).length,
      unresolvedMimicCount: items.reduce(
        (count, item) => count + item.clueProgression.unresolvedMimicCount,
        0,
      ),
      weakEliminationCount: items.reduce(
        (count, item) => count + item.clueProgression.weakEliminationCount,
        0,
      ),
      persistentConfusionCount: items.reduce(
        (count, item) => count + item.clueProgression.persistentConfusionCount,
        0,
      ),
      missingDiscriminatorCaseCount: items.filter((item) =>
        item.clueProgression.editorialSignals.includes(
          'missing_discriminator_case',
        ),
      ).length,
      explicitDiscriminatorAnnotationCount: items.reduce(
        (count, item) =>
          count + item.clueProgression.explicitDiscriminatorAnnotationCount,
        0,
      ),
      heuristicOnlyEliminationCount: items.reduce(
        (count, item) =>
          count + item.clueProgression.heuristicOnlyEliminationCount,
        0,
      ),
      missingEditorialAnnotationCount: items.reduce(
        (count, item) =>
          count + item.clueProgression.missingEditorialAnnotationCount,
        0,
      ),
      targetedGenerationOpportunityCount: items.reduce(
        (count, item) =>
          count + item.clueProgression.targetedGenerationOpportunities.length,
        0,
      ),
      byGenerationIntent: this.countBy(
        items.flatMap((item) =>
          item.clueProgression.targetedGenerationOpportunities.map(
            (opportunity) => opportunity.generationIntent,
          ),
        ),
      ),
    };
  }

  private warningProgressionSignalCount(analysis: ClueProgressionAnalysis) {
    return (
      analysis.editorialSignals.filter(
        (signal) => !['premature_lock_in', 'abrupt_giveaway'].includes(signal),
      ).length +
      analysis.unresolvedMimicCount +
      analysis.weakEliminationCount +
      analysis.heuristicOnlyEliminationCount +
      analysis.missingEditorialAnnotationCount +
      analysis.targetedGenerationOpportunities.length
    );
  }

  private blockingProgressionSignalCount(analysis: ClueProgressionAnalysis) {
    return (
      analysis.editorialSignals.filter((signal) =>
        ['premature_lock_in', 'abrupt_giveaway'].includes(signal),
      ).length + analysis.persistentConfusionCount
    );
  }

  private buildClueProgressionWarnings(
    items: Array<{
      title: string;
      clueProgression: ClueProgressionAnalysis;
    }>,
  ) {
    return items
      .filter((item) => item.clueProgression.editorialSignals.length > 0)
      .slice(0, 4)
      .map((item) => {
        const signal = item.clueProgression.editorialSignals[0];
        if (signal === 'premature_lock_in') {
          return `${item.title}: case becomes solvable before discriminator pacing is earned.`;
        }
        if (signal === 'unresolved_mimic') {
          return `${item.title}: mimics remain unresolved after the final clue.`;
        }
        if (signal === 'weak_transition') {
          return `${item.title}: one or more clues add little diagnostic movement.`;
        }
        if (signal === 'missing_discriminator_case') {
          return `${item.title}: a tracked mimic is not explicitly separated by the clue sequence.`;
        }
        if (signal === 'weak_elimination') {
          return `${item.title}: at least one mimic is eliminated only by weak evidence.`;
        }
        if (signal === 'weak_discriminator_case') {
          return `${item.title}: weak mimic separation is ready for a targeted discriminator case.`;
        }
        if (signal === 'unresolved_mimic_generation_needed') {
          return `${item.title}: unresolved mimic should drive draft case or clue-revision generation.`;
        }
        if (signal === 'weak_progression_generation_candidate') {
          return `${item.title}: weak clue transition can be repaired with a discriminator revision draft.`;
        }
        if (signal === 'persistent_confusion') {
          return `${item.title}: high-risk mimic confusion persists after final clue.`;
        }
        if (signal === 'heuristic_only_discrimination') {
          return `${item.title}: mimic separation is inferred but not editor-annotated.`;
        }
        if (signal === 'missing_editorial_discriminator') {
          return `${item.title}: important mimic separation needs editorial discriminator annotation.`;
        }
        if (signal === 'weak_editorial_discriminator') {
          return `${item.title}: editorial discriminator annotation is marked weak.`;
        }
        return `${item.title}: clue progression signal ${signal} requires editorial review.`;
      });
  }

  private withClueProgressionPrioritization<
    T extends {
      highestImpactFixes: Array<{
        id: string;
        label: string;
        reason: string;
        targetTab: TargetTab;
        severity: ReadinessSeverity;
      }>;
      triageReasons: string[];
      recommendedNextAction: string;
      targetTab: TargetTab;
    },
  >(
    prioritization: T,
    cases: {
      summary: {
        progressionSignals: {
          prematureLockInCases: number;
          unresolvedAmbiguityCases: number;
          abruptGiveawayCases: number;
          unresolvedMimicCount?: number;
          weakEliminationCount?: number;
          persistentConfusionCount?: number;
          missingDiscriminatorCaseCount?: number;
          heuristicOnlyEliminationCount?: number;
          missingEditorialAnnotationCount?: number;
          targetedGenerationOpportunityCount?: number;
          byGenerationIntent?: Record<string, number>;
        };
      };
    },
    discriminatorDraftReviews: Array<{
      reviewStatus: string;
      draftKind: DiscriminatorDraftKind;
    }> = [],
  ): T {
    const signals = cases.summary.progressionSignals;
    const pendingDiscriminatorDraftCount = discriminatorDraftReviews.filter(
      (draft) =>
        draft.reviewStatus === 'PENDING_REVIEW' ||
        draft.reviewStatus === 'REVIEW_REQUIRED' ||
        draft.reviewStatus === 'NEEDS_CHANGES',
    ).length;
    const severity: ReadinessSeverity =
      signals.prematureLockInCases ||
      signals.abruptGiveawayCases ||
      (signals.persistentConfusionCount ?? 0) > 0
        ? 'blocker'
        : 'warning';
    const count =
      signals.prematureLockInCases +
      signals.unresolvedAmbiguityCases +
      signals.abruptGiveawayCases +
      (signals.missingDiscriminatorCaseCount ?? 0) +
      (signals.weakEliminationCount ?? 0) +
      (signals.persistentConfusionCount ?? 0) +
      (signals.heuristicOnlyEliminationCount ?? 0) +
      (signals.missingEditorialAnnotationCount ?? 0) +
      (signals.targetedGenerationOpportunityCount ?? 0);
    if (count === 0) {
      return prioritization;
    }

    const hasMimicEliminationGap =
      (signals.persistentConfusionCount ?? 0) > 0 ||
      (signals.missingDiscriminatorCaseCount ?? 0) > 0 ||
      (signals.unresolvedMimicCount ?? 0) > 0;
    const needsEditorialAnnotation =
      (signals.heuristicOnlyEliminationCount ?? 0) > 0 ||
      (signals.missingEditorialAnnotationCount ?? 0) > 0;
    const hasGenerationOpportunity =
      (signals.targetedGenerationOpportunityCount ?? 0) > 0;
    const hasPendingDiscriminatorDraft = pendingDiscriminatorDraftCount > 0;
    const fix = {
      id: hasPendingDiscriminatorDraft
        ? 'review_discriminator_draft'
        : hasGenerationOpportunity
          ? 'generate_discriminator_draft'
          : needsEditorialAnnotation
            ? 'add_editorial_discriminator_annotation'
            : hasMimicEliminationGap
              ? 'differential_elimination_gap'
              : 'clue_progression_quality',
      label: hasPendingDiscriminatorDraft
        ? 'Review discriminator repair draft'
        : hasGenerationOpportunity
          ? 'Generate discriminator draft'
          : needsEditorialAnnotation
            ? 'Add editorial discriminator annotation'
            : hasMimicEliminationGap
              ? 'Add discriminator case support'
              : 'Repair clue progression',
      reason: hasPendingDiscriminatorDraft
        ? `${pendingDiscriminatorDraftCount} generated discriminator repair draft${pendingDiscriminatorDraftCount === 1 ? '' : 's'} await editor review.`
        : hasGenerationOpportunity
          ? 'At least one mimic gap can be repaired by a targeted discriminator case or clue-revision draft.'
          : needsEditorialAnnotation
            ? 'At least one mimic separation is heuristic-only or lacks editor-governed discriminator annotation.'
            : hasMimicEliminationGap
              ? 'At least one important mimic is not explicitly eliminated by case clues.'
              : signals.prematureLockInCases || signals.abruptGiveawayCases
                ? 'At least one case leaks the likely diagnosis too abruptly.'
                : 'At least one case leaves mimics unresolved through the final clue.',
      targetTab: (needsEditorialAnnotation
        ? 'cases'
        : hasPendingDiscriminatorDraft ||
            hasGenerationOpportunity ||
            hasMimicEliminationGap
          ? 'graph'
          : 'cases') as TargetTab,
      severity,
    };

    return {
      ...prioritization,
      highestImpactFixes: [fix, ...prioritization.highestImpactFixes],
      triageReasons: [fix.reason, ...prioritization.triageReasons],
      recommendedNextAction: fix.label,
      targetTab: fix.targetTab,
    };
  }

  private buildCoverageMatrix(input: {
    coverage: TeachingUnitCoverageMap | null;
    rules: Array<{
      id: string;
      stableKey: string;
      title: string;
      category: string;
      importance: string;
      status: string;
    }>;
  }) {
    const ruleByStableKey = new Map(
      input.rules.map((rule) => [rule.stableKey, rule]),
    );

    return (input.coverage?.teachingUnits ?? []).map((unit) => {
      const rule = ruleByStableKey.get(unit.id);
      return {
        teachingRuleId: rule?.id ?? null,
        stableKey: unit.id,
        title: rule?.title ?? unit.title,
        category: rule?.category ?? 'legacy_teaching_rule',
        importance: rule?.importance ?? 'supporting',
        ruleStatus:
          rule?.status ??
          (unit.source === 'legacy_teaching_rules' ? 'LEGACY' : 'UNKNOWN'),
        educationCoverage: unit.educationCoverage,
        caseCoverage: unit.caseCoverage.status,
        graphCoverage: unit.graphCoverage,
        fullCoverageStatus: unit.status,
        recommendedAction: unit.recommendedAction,
      };
    });
  }

  private buildCoverageGaps(
    matrix: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageMatrix']
    >,
  ) {
    return matrix
      .filter(
        (row) =>
          this.isGap(row.educationCoverage) ||
          this.isGap(row.caseCoverage) ||
          this.isGap(row.graphCoverage),
      )
      .map((row) => ({
        teachingRuleId: row.teachingRuleId,
        title: row.title,
        missingEducation: this.isGap(row.educationCoverage),
        missingCases: this.isGap(row.caseCoverage),
        missingGraph: this.isGap(row.graphCoverage),
        severity: (row.importance === 'critical' &&
        (this.isGap(row.educationCoverage) || this.isGap(row.caseCoverage))
          ? 'blocker'
          : 'warning') as ReadinessSeverity,
        recommendedAction: row.recommendedAction,
        targetTab: this.targetTabForCoverage(row),
      }));
  }

  private buildLifecycle(input: {
    rules: Array<{ status: string; importance: string }>;
    summary: DiagnosisWorkspaceQualitySummary | null;
    registry: RegistryRow;
    coverageGaps: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageGaps']
    >;
  }): Record<string, LifecycleState> {
    const activeRules = input.rules.filter((rule) =>
      ['ACTIVE', 'APPROVED'].includes(rule.status),
    );
    const pendingRules = input.rules.filter((rule) =>
      ['CANDIDATE', 'NEEDS_REVIEW'].includes(rule.status),
    );
    const briefStatus =
      input.summary?.editorialBrief.status ??
      input.registry.editorialBrief?.status ??
      null;
    const educationBlockers =
      input.summary?.educationQuality.blockerCount ??
      input.summary?.blockers.filter((blocker) =>
        blocker.startsWith('education:'),
      ).length ??
      0;
    const criticalCoverageBlockers = input.coverageGaps.some(
      (gap) => gap.severity === 'blocker',
    );

    const lifecycle: Record<string, LifecycleState> = {
      curriculum: activeRules.length
        ? pendingRules.length
          ? 'warning'
          : 'complete'
        : input.rules.length
          ? 'warning'
          : 'not_started',
      brief: !briefStatus
        ? 'not_started'
        : ['APPROVED', 'ACTIVE'].includes(briefStatus)
          ? 'complete'
          : 'warning',
      education: !input.registry.education
        ? 'not_started'
        : educationBlockers
          ? 'blocked'
          : input.summary?.educationQuality.status === 'published' &&
              !input.summary.educationQuality.warningCount
            ? 'complete'
            : 'warning',
      cases: input.summary
        ? this.lifecycleFromCaseStatus(input.summary.caseQuality.status)
        : input.registry.cases.length
          ? 'warning'
          : 'not_started',
      graph: input.summary
        ? this.lifecycleFromGraphStatus(input.summary.graphReadiness.status)
        : this.lifecycleFromGraphStatus(
            this.graphReadinessFromRegistry(input.registry),
          ),
      ready: 'warning',
    };

    lifecycle.ready =
      lifecycle.curriculum === 'complete' &&
      lifecycle.brief === 'complete' &&
      lifecycle.education === 'complete' &&
      lifecycle.cases === 'complete' &&
      lifecycle.graph === 'complete' &&
      !criticalCoverageBlockers &&
      !input.summary?.blockers.length
        ? 'complete'
        : input.summary?.blockers.length || criticalCoverageBlockers
          ? 'blocked'
          : 'warning';

    return lifecycle;
  }

  private buildReadinessBreakdown(input: {
    summary: DiagnosisWorkspaceQualitySummary | null;
    coverageGaps: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageGaps']
    >;
    compositionWarnings: string[];
    scaffoldReadiness: Awaited<
      ReturnType<
        DiagnosisRegistryLifecyclePolicyService['getScaffoldReadiness']
      >
    > | null;
  }) {
    return [
      ...(input.scaffoldReadiness
        ? [
            ...input.scaffoldReadiness.metadata.blockers.map((message) => ({
              severity: 'blocker' as const,
              source: 'scaffold',
              message,
              actionId: 'complete-diagnosis-metadata',
              targetTab: 'overview' as const,
            })),
            ...input.scaffoldReadiness.scaffold.blockers.map((message) => ({
              severity: 'blocker' as const,
              source: 'scaffold',
              message,
              actionId:
                input.scaffoldReadiness?.scaffold.nextAction ??
                'complete-educational-scaffold',
              targetTab: this.targetTabFromMessage(message),
            })),
          ]
        : []),
      ...(input.summary?.blockers.map((message) => ({
        severity: 'blocker' as const,
        source: 'workspace_quality',
        message,
        actionId: 'review-workspace-blocker',
        targetTab: this.targetTabFromMessage(message),
      })) ?? []),
      ...(input.summary?.warnings.map((message) => ({
        severity: 'warning' as const,
        source: 'workspace_quality',
        message,
        actionId: 'review-workspace-warning',
        targetTab: this.targetTabFromMessage(message),
      })) ?? []),
      ...input.coverageGaps.slice(0, 12).map((gap) => ({
        severity: gap.severity,
        source: 'coverage',
        message: `${gap.title}: ${gap.recommendedAction}`,
        actionId: 'resolve-coverage-gap',
        targetTab: gap.targetTab,
      })),
      ...input.compositionWarnings.map((message) => ({
        severity: 'warning' as const,
        source: 'workspace_read_model',
        message,
        actionId: 'retry-workspace-read',
        targetTab: 'overview' as const,
      })),
    ];
  }

  private buildRecommendedActions(input: {
    registry: RegistryRow;
    summary: DiagnosisWorkspaceQualitySummary | null;
    coverageGaps: ReturnType<
      DiagnosisEditorialWorkspaceService['buildCoverageGaps']
    >;
    graphCandidateCount: number;
    educationCandidates: ReturnType<
      DiagnosisEditorialWorkspaceService['buildEducationCandidateInventory']
    >;
    editorialBriefCandidates: ReturnType<
      DiagnosisEditorialWorkspaceService['buildEditorialBriefCandidateInventory']
    >;
    educationGovernance: Awaited<
      ReturnType<
        DiagnosisEditorialWorkspaceService['buildEducationGovernanceSummary']
      >
    >;
    scaffoldReadiness: Awaited<
      ReturnType<
        DiagnosisRegistryLifecyclePolicyService['getScaffoldReadiness']
      >
    > | null;
  }): ActionDescriptor[] {
    const endpointBase = `/api/admin/diagnosis-workspace/${input.registry.id}`;
    const actions: ActionDescriptor[] = [];
    const pendingEducationCandidate =
      input.educationCandidates.groups.pendingReview[0];
    const acceptedEducationCandidate =
      input.educationCandidates.groups.acceptedAwaitingApplication.find(
        (candidate) => candidate.applicationAllowed,
      );
    const staleAcceptedEducationCandidate =
      input.educationCandidates.groups.acceptedAwaitingApplication.find(
        (candidate) => !candidate.applicationAllowed || candidate.stale,
      );
    const pendingEditorialBriefCandidate =
      input.editorialBriefCandidates.groups.pendingReview[0];
    const acceptedEditorialBriefCandidate =
      input.editorialBriefCandidates.groups.acceptedAwaitingApplication.find(
        (candidate) => candidate.applicationAllowed,
      );
    const staleAcceptedEditorialBriefCandidate =
      input.editorialBriefCandidates.groups.acceptedAwaitingApplication.find(
        (candidate) => !candidate.applicationAllowed || candidate.stale,
      );

    if (pendingEducationCandidate) {
      actions.push({
        id: 'review-education-candidate',
        label: 'Review education candidate',
        source: 'education_candidate',
        severity: 'warning',
        targetTab: 'education',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `/api/admin/education/candidates/${pendingEducationCandidate.id}`,
      });
    } else if (acceptedEducationCandidate) {
      actions.push({
        id: 'apply-education-candidate',
        label: 'Apply accepted education candidate',
        source: 'education_candidate',
        severity: 'warning',
        targetTab: 'education',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `/api/admin/education/candidates/${acceptedEducationCandidate.id}/apply`,
      });
    } else if (staleAcceptedEducationCandidate) {
      actions.push({
        id: 'resolve-stale-education-candidate',
        label: 'Resolve stale education candidate',
        source: 'education_candidate',
        severity: 'warning',
        targetTab: 'education',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `/api/admin/education/candidates/${staleAcceptedEducationCandidate.id}`,
      });
    }

    if (input.educationGovernance?.reviewAction) {
      actions.push(input.educationGovernance.reviewAction);
    }
    if (input.educationGovernance?.publicationAction) {
      actions.push(input.educationGovernance.publicationAction);
    }

    if (pendingEditorialBriefCandidate) {
      actions.push({
        id: 'review-editorial-brief-candidate',
        label: 'Review Editorial Brief candidate',
        source: 'editorial_brief_candidate',
        sourceId: pendingEditorialBriefCandidate.id,
        severity: 'warning',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/editorial-brief/candidates/${pendingEditorialBriefCandidate.id}`,
      });
    } else if (acceptedEditorialBriefCandidate) {
      actions.push({
        id: 'apply-editorial-brief-candidate',
        label: 'Apply accepted Editorial Brief candidate',
        source: 'editorial_brief_candidate',
        sourceId: acceptedEditorialBriefCandidate.id,
        severity: 'warning',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/editorial-brief/candidates/${acceptedEditorialBriefCandidate.id}/apply`,
      });
    } else if (staleAcceptedEditorialBriefCandidate) {
      actions.push({
        id: 'resolve-stale-editorial-brief-candidate',
        label: 'Resolve stale Editorial Brief candidate',
        source: 'editorial_brief_candidate',
        sourceId: staleAcceptedEditorialBriefCandidate.id,
        severity: 'warning',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: staleAcceptedEditorialBriefCandidate.staleReason,
        targetEndpoint: `${endpointBase}/editorial-brief/candidates/${staleAcceptedEditorialBriefCandidate.id}`,
      });
    }

    if (
      input.scaffoldReadiness?.bootstrap.ready &&
      !input.registry.editorialBrief
    ) {
      actions.push({
        id: 'generate-editorial-brief',
        label: 'Generate Editorial Brief',
        source: 'scaffold',
        severity: 'warning',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/editorial-brief/generate`,
      });
    } else if (
      input.registry.editorialBrief &&
      !input.scaffoldReadiness?.scaffold.ready &&
      input.scaffoldReadiness?.scaffold.nextAction === 'Review Editorial Brief'
    ) {
      actions.push({
        id: 'review-editorial-brief',
        label: 'Review Editorial Brief',
        source: 'scaffold',
        severity: 'warning',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: null,
      });
    } else if (
      input.scaffoldReadiness?.scaffold.nextAction ===
      'Generate Teaching Rule Candidates'
    ) {
      actions.push({
        id: 'generate-teaching-rule-candidates',
        label: 'Generate Teaching Rule Candidates',
        source: 'scaffold',
        severity: 'warning',
        targetTab: 'teaching-rules',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/teaching-rules/generate`,
      });
    }

    if (
      !input.registry.education &&
      input.educationCandidates.summary.actionable === 0 &&
      (!input.scaffoldReadiness ||
        input.scaffoldReadiness.educationGeneration.ready)
    ) {
      actions.push({
        id: 'generate-education',
        label: 'Generate education draft',
        source: 'education',
        severity: 'warning',
        targetTab: 'education',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `/api/admin/education/diagnoses/${input.registry.id}/generate`,
      });
    }

    const caseGap = input.coverageGaps.find((gap) => gap.missingCases);
    if (
      caseGap &&
      (!input.scaffoldReadiness || input.scaffoldReadiness.caseGeneration.ready)
    ) {
      actions.push({
        id: 'generate-targeted-case',
        label: 'Generate aligned case',
        source: 'coverage',
        severity: caseGap.severity,
        targetTab: 'cases',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/generate-case`,
      });
    }

    if (
      input.summary?.graphReadiness.status === 'review_needed' ||
      input.graphCandidateCount > 0
    ) {
      actions.push({
        id: 'review-graph-candidates',
        label: 'Review graph candidates',
        source: 'graph',
        severity: 'warning',
        targetTab: 'graph',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `/api/admin/diagnosis-graph/candidates?diagnosisRegistryId=${input.registry.id}`,
      });
    }

    return this.uniqueActions([
      ...actions,
      ...(input.summary?.recommendedNextActions.map((label, index) => ({
        id: `workspace-next-${index + 1}`,
        label,
        source: 'workspace_quality',
        severity: 'warning' as const,
        targetTab: this.targetTabFromMessage(label),
        enabled: true,
        disabledReason: null,
      })) ?? []),
    ]).slice(0, 10);
  }

  private buildAvailableActions(input: {
    registry: RegistryRow;
    hasEducation: boolean;
    scaffoldReadiness: Awaited<
      ReturnType<
        DiagnosisRegistryLifecyclePolicyService['getScaffoldReadiness']
      >
    > | null;
  }): ActionDescriptor[] {
    const endpointBase = `/api/admin/diagnosis-workspace/${input.registry.id}`;
    const teachingReady =
      input.scaffoldReadiness?.metadata.ready === true &&
      !input.scaffoldReadiness.scaffold.missing.includes(
        'approved Editorial Brief',
      );
    const educationReady =
      input.scaffoldReadiness?.educationGeneration.ready ?? true;
    const caseReady = input.scaffoldReadiness?.caseGeneration.ready ?? true;
    return [
      {
        id: 'generate-teaching-rule-candidates',
        label: 'Generate teaching rule candidates',
        permission: 'editor',
        targetTab: 'teaching-rules',
        enabled: teachingReady,
        disabledReason: teachingReady
          ? null
          : 'Approve the Editorial Brief first.',
        targetEndpoint: `${endpointBase}/teaching-rules/generate`,
      },
      {
        id: 'seed-legacy-teaching-rules',
        label: 'Seed legacy teaching rules',
        permission: 'editor',
        targetTab: 'teaching-rules',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/teaching-rules/seed-legacy`,
      },
      {
        id: 'generate-editorial-brief',
        label: 'Generate editorial brief',
        permission: 'editor',
        targetTab: 'editorial-brief',
        enabled: true,
        disabledReason: null,
        targetEndpoint: `${endpointBase}/editorial-brief/generate`,
      },
      {
        id: 'generate-education',
        label: 'Generate education draft',
        permission: 'editor',
        targetTab: 'education',
        enabled: educationReady,
        disabledReason: educationReady
          ? null
          : 'Complete the educational scaffold first.',
        targetEndpoint: `/api/admin/education/diagnoses/${input.registry.id}/generate`,
      },
      {
        id: 'regenerate-education-section',
        label: 'Regenerate education section',
        permission: 'editor',
        targetTab: 'education',
        enabled: input.hasEducation,
        disabledReason: input.hasEducation
          ? null
          : 'Create an education draft before regenerating sections.',
        targetEndpoint: `/api/admin/education/diagnoses/${input.registry.id}/regenerate-section`,
      },
      {
        id: 'generate-targeted-case',
        label: 'Generate targeted case',
        permission: 'editor',
        targetTab: 'cases',
        enabled: caseReady,
        disabledReason: caseReady
          ? null
          : 'Complete and approve the educational scaffold first.',
        targetEndpoint: `${endpointBase}/generate-case`,
      },
    ];
  }

  private buildEditorialBrief(
    brief: {
      status: string;
      version: number;
      summary: string;
      learningGoals?: Prisma.JsonValue | null;
      requiredTeachingRuleIds?: Prisma.JsonValue | null;
      requiredMimicIds?: Prisma.JsonValue | null;
      requiredPitfalls?: Prisma.JsonValue | null;
      keyInvestigations?: Prisma.JsonValue | null;
      managementAnchors?: Prisma.JsonValue | null;
      difficultyGuidance?: Prisma.JsonValue | null;
      caseGenerationGuidance?: Prisma.JsonValue | null;
      educationGuidance?: Prisma.JsonValue | null;
      graphGuidance?: Prisma.JsonValue | null;
      updatedAt: Date | string;
    } | null,
  ) {
    return {
      status: brief?.status ?? null,
      version: brief?.version ?? null,
      activeForGeneration:
        brief?.status === 'APPROVED' || brief?.status === 'ACTIVE',
      summary: brief?.summary ?? null,
      learningGoals: brief?.learningGoals ?? [],
      requiredTeachingRuleIds: brief?.requiredTeachingRuleIds ?? [],
      requiredMimicIds: brief?.requiredMimicIds ?? [],
      requiredPitfalls: brief?.requiredPitfalls ?? [],
      keyInvestigations: brief?.keyInvestigations ?? [],
      managementAnchors: brief?.managementAnchors ?? [],
      difficultyGuidance: brief?.difficultyGuidance ?? [],
      caseGenerationGuidance: brief?.caseGenerationGuidance ?? [],
      educationGuidance: brief?.educationGuidance ?? [],
      graphGuidance: brief?.graphGuidance ?? [],
      updatedAt: brief ? this.toIso(brief.updatedAt) : null,
    };
  }

  private buildEducation(
    education: RegistryRow['education'],
    summary: DiagnosisWorkspaceQualitySummary | null,
    latestRevision: EducationRevisionAnalysis | null,
  ) {
    return {
      id: education?.id ?? null,
      status:
        summary?.educationQuality.status ??
        education?.editorialStatus ??
        'missing',
      version: summary?.educationQuality.version ?? education?.version ?? null,
      qualityScore: summary?.educationQuality.score ?? null,
      sectionHealth:
        summary?.sectionHealth ?? latestRevision?.quality.sectionHealth ?? [],
      blockers: latestRevision?.quality.blockers ?? [],
      warnings: latestRevision?.quality.warnings ?? [],
      acceptedRepairs: this.acceptedEducationRepairs(education),
      updatedAt: education ? this.toIso(education.updatedAt) : null,
    };
  }

  private async buildEducationGovernanceSummary(
    registry: RegistryRow,
    latestRevision: EducationRevisionAnalysis | null,
  ): Promise<{
    currentRevisionId: string | null;
    currentVersion: number | null;
    latestApprovedRevision: EducationGovernanceDecisionSummary | null;
    standingPublication: EducationGovernanceDecisionSummary | null;
    history: EducationGovernanceDecisionSummary[];
    publicationReadiness: EducationPublicationReadiness | null;
    reviewAction: ActionDescriptor | null;
    publicationAction: ActionDescriptor | null;
  } | null> {
    if (!registry.education || !latestRevision) {
      return null;
    }

    const currentRevisionId = latestRevision.id;
    let publicationReadiness: EducationPublicationReadiness | null = null;
    if (this.diagnosisEducationGovernanceService) {
      try {
        publicationReadiness =
          await this.diagnosisEducationGovernanceService.getPublicationReadiness(
            registry.education.id,
            currentRevisionId,
          );
      } catch {
        publicationReadiness = null;
      }
    }

    const [latestApprovedRevision, standingPublication, history] =
      await Promise.all([
        this.getLatestEducationApprovalSummary(registry.education.id),
        this.getStandingEducationPublicationSummary(registry.education.id),
        this.getEducationGovernanceHistory(registry.education.id),
      ]);

    const reviewAction =
      registry.education.editorialStatus ===
      DiagnosisEducationStatus.NEEDS_REVIEW
        ? {
            id: 'review-education-revision',
            label: 'Review Education revision',
            source: 'education_revision',
            severity: 'warning' as const,
            targetTab: 'education' as const,
            enabled: true,
            disabledReason: null,
            targetEndpoint: `/api/admin/education/${registry.education.id}/revisions/${currentRevisionId}/decision`,
          }
        : null;

    const publicationAction =
      publicationReadiness?.result === 'READY'
        ? {
            id: 'authorize-education-publication',
            label: 'Authorize Education publication',
            source: 'education_publication',
            severity: 'warning' as const,
            targetTab: 'education' as const,
            enabled: true,
            disabledReason: null,
            targetEndpoint: `/api/admin/education/${registry.education.id}/revisions/${currentRevisionId}/publication`,
          }
        : null;

    return {
      currentRevisionId,
      currentVersion: registry.education.version,
      latestApprovedRevision,
      standingPublication,
      history,
      publicationReadiness,
      reviewAction,
      publicationAction,
    };
  }

  private async getLatestEducationApprovalSummary(
    educationId: string,
  ): Promise<EducationGovernanceDecisionSummary | null> {
    const delegate = (this.prisma as any)
      .diagnosisEducationRevisionApprovalDecision;
    if (!delegate?.findFirst) {
      return null;
    }

    const decision = await delegate.findFirst({
      where: {
        educationId,
        outcome: 'APPROVED',
        standing: DiagnosisEducationRevisionApprovalStanding.STANDING,
      },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      select: educationApprovalDecisionSelect,
    });

    return decision ? this.mapEducationApprovalDecision(decision) : null;
  }

  private async getStandingEducationPublicationSummary(
    educationId: string,
  ): Promise<EducationGovernanceDecisionSummary | null> {
    const delegate = (this.prisma as any).diagnosisEducationPublicationDecision;
    if (!delegate?.findFirst) {
      return null;
    }

    const decision = await delegate.findFirst({
      where: {
        educationId,
        standing: DiagnosisEducationPublicationStanding.AUTHORIZED,
      },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      select: educationPublicationDecisionSelect,
    });

    return decision ? this.mapEducationPublicationDecision(decision) : null;
  }

  private async getEducationGovernanceHistory(
    educationId: string,
  ): Promise<EducationGovernanceDecisionSummary[]> {
    const approvalDelegate = (this.prisma as any)
      .diagnosisEducationRevisionApprovalDecision;
    const publicationDelegate = (this.prisma as any)
      .diagnosisEducationPublicationDecision;
    const [approvals, publications] = await Promise.all([
      approvalDelegate?.findMany
        ? approvalDelegate.findMany({
            where: { educationId },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: 8,
            select: educationApprovalDecisionSelect,
          })
        : [],
      publicationDelegate?.findMany
        ? publicationDelegate.findMany({
            where: { educationId },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: 8,
            select: educationPublicationDecisionSelect,
          })
        : [],
    ]);

    return [
      ...approvals.map((decision: unknown) =>
        this.mapEducationApprovalDecision(decision),
      ),
      ...publications.map((decision: unknown) =>
        this.mapEducationPublicationDecision(decision),
      ),
    ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  private mapEducationApprovalDecision(
    decision: any,
  ): EducationGovernanceDecisionSummary {
    return {
      id: decision.id,
      kind: 'approval',
      educationId: decision.educationId,
      diagnosisRegistryId: decision.diagnosisRegistryId,
      educationRevisionId: decision.educationRevisionId,
      version: decision.version,
      outcome: decision.outcome,
      standing: decision.standing,
      actorUserId: decision.actorUserId ?? null,
      authorityRationale: decision.authorityRationale ?? null,
      occurredAt: this.toIso(decision.occurredAt),
      supersedesDecisionId: decision.supersedesDecisionId ?? null,
    };
  }

  private mapEducationPublicationDecision(
    decision: any,
  ): EducationGovernanceDecisionSummary {
    return {
      id: decision.id,
      kind: 'publication',
      educationId: decision.educationId,
      diagnosisRegistryId: decision.diagnosisRegistryId,
      educationRevisionId: decision.educationRevisionId,
      version: decision.version,
      outcome: decision.readinessResult,
      standing: decision.standing,
      actorUserId: decision.actorUserId ?? null,
      authorityRationale: decision.authorityRationale ?? null,
      occurredAt: this.toIso(decision.occurredAt),
      effectiveAt: decision.effectiveAt
        ? this.toIso(decision.effectiveAt)
        : null,
      withdrawnAt: decision.withdrawnAt
        ? this.toIso(decision.withdrawnAt)
        : null,
      supersedesPublicationId: decision.supersedesPublicationId ?? null,
      approvalDecisionId: decision.approvalDecisionId ?? null,
    };
  }

  private acceptedEducationRepairs(education: RegistryRow['education']) {
    if (!education) return [];
    const sections = [
      'summary',
      'clinicalPattern',
      'keySymptoms',
      'keySigns',
      'examPearls',
      'scoringSystems',
      'investigations',
      'differentials',
      'management',
      'complications',
      'pitfalls',
      'recallPrompts',
      'references',
    ] as const;

    return sections.flatMap((section) =>
      this.extractClaimRepairs(section, education[section]),
    );
  }

  private extractClaimRepairs(section: string, value: Prisma.JsonValue | null) {
    const records = Array.isArray(value)
      ? this.asRecordArray(value)
      : value && typeof value === 'object'
        ? this.asRecordArray(
            (value as Record<string, Prisma.JsonValue>).claimRepairs,
          )
        : [];

    return records
      .filter((record) => this.stringValue(record.type) === 'CLAIM_REPAIR')
      .map((record) => ({
        section,
        originalClaim: this.stringValue(record.originalClaim) ?? '',
        acceptedClaim:
          this.stringValue(record.acceptedClaim) ??
          this.stringValue(record.proposedClaim) ??
          '',
        evidenceIds: this.stringArray(record.evidenceIds),
        acceptedAt: this.stringValue(record.acceptedAt),
        reviewerUserId: this.stringValue(record.reviewerUserId),
        sourceAuditId: this.stringValue(record.sourceAuditId),
      }))
      .filter((repair) => repair.acceptedClaim);
  }

  private teachingRuleSummary(
    rules: Array<{ status: string; importance: string }>,
  ) {
    return {
      total: rules.length,
      active: rules.filter((rule) => rule.status === 'ACTIVE').length,
      approved: rules.filter((rule) => rule.status === 'APPROVED').length,
      candidates: rules.filter((rule) => rule.status === 'CANDIDATE').length,
      needsReview: rules.filter((rule) => rule.status === 'NEEDS_REVIEW')
        .length,
      critical: rules.filter((rule) => rule.importance === 'critical').length,
    };
  }

  private graphFactsSummary(facts: GraphFactRow[]) {
    return {
      total: facts.length,
      byType: this.countBy(facts.map((fact) => fact.type)),
      recent: facts.slice(0, 10).map((fact) => ({
        id: fact.id,
        type: fact.type,
        label: fact.label,
        targetDiagnosisRegistryId: fact.targetDiagnosisRegistryId,
        updatedAt: this.toIso(fact.updatedAt),
      })),
    };
  }

  private recentLearningThemes(
    revisions: EducationRevisionAnalysis[],
  ): string[] {
    return this.unique(
      revisions
        .slice(0, 3)
        .flatMap((revision) => revision.changedSections ?? [])
        .map((section) => `Recent ${this.formatLabel(section)} edits`),
    );
  }

  private compositionWarnings(input: {
    summaryResult: PromiseSettledResult<unknown>;
    coverageResult: PromiseSettledResult<unknown>;
    rulesResult: PromiseSettledResult<unknown>;
    briefResult: PromiseSettledResult<unknown>;
    revisionsResult: PromiseSettledResult<unknown>;
    graphCandidatesResult: PromiseSettledResult<unknown>;
  }): string[] {
    return [
      this.warningFor('workspace summary', input.summaryResult),
      this.warningFor('teaching coverage', input.coverageResult),
      this.warningFor('teaching rules', input.rulesResult),
      this.warningFor('editorial brief', input.briefResult),
      this.warningFor('education revisions', input.revisionsResult),
      this.warningFor('graph candidates', input.graphCandidatesResult),
    ].filter((warning): warning is string => Boolean(warning));
  }

  private warningFor(
    label: string,
    result: PromiseSettledResult<unknown>,
  ): string | null {
    return result.status === 'rejected'
      ? `Unable to load ${label}: ${this.errorMessage(result.reason)}`
      : null;
  }

  private valueOrNull<T>(result: PromiseSettledResult<T>): T | null {
    return result.status === 'fulfilled' ? result.value : null;
  }

  private graphReadinessFromRegistry(registry: RegistryRow) {
    return registry.graphFacts.length ? 'fact_ready' : 'none';
  }

  private lifecycleFromCaseStatus(
    status: DiagnosisWorkspaceQualitySummary['caseQuality']['status'],
  ): LifecycleState {
    if (status === 'missing') return 'not_started';
    if (status === 'blocker') return 'blocked';
    if (status === 'good') return 'complete';
    return 'warning';
  }

  private lifecycleFromGraphStatus(status: string): LifecycleState {
    if (status === 'none') return 'not_started';
    if (status === 'fact_ready') return 'complete';
    return 'warning';
  }

  private targetTabForCoverage(row: {
    educationCoverage: CoverageStatus;
    caseCoverage: CoverageStatus;
    graphCoverage: CoverageStatus;
  }): TargetTab {
    if (this.isGap(row.educationCoverage)) return 'education';
    if (this.isGap(row.caseCoverage)) return 'cases';
    if (this.isGap(row.graphCoverage)) return 'graph';
    return 'overview';
  }

  private targetTabFromMessage(message: string): TargetTab {
    const normalized = message.toLowerCase();
    if (normalized.includes('case')) return 'cases';
    if (normalized.includes('graph')) return 'graph';
    if (normalized.includes('brief')) return 'editorial-brief';
    if (normalized.includes('rule') || normalized.includes('curriculum')) {
      return 'teaching-rules';
    }
    if (normalized.includes('education') || normalized.includes('regenerate')) {
      return 'education';
    }
    return 'overview';
  }

  private isGap(status: CoverageStatus): boolean {
    return status === 'missing' || status === 'partial';
  }

  private isUsableCaseStatus(status: CaseEditorialStatus | null): boolean {
    return (
      status === CaseEditorialStatus.APPROVED ||
      status === CaseEditorialStatus.READY_TO_PUBLISH ||
      status === CaseEditorialStatus.PUBLISHED
    );
  }

  private isReviewableCandidateStatus(status: string): boolean {
    return (
      status === DiagnosisGraphCandidateStatus.CANDIDATE ||
      status === DiagnosisGraphCandidateStatus.APPROVED
    );
  }

  private diagnosisName(registry: RegistryRow): string {
    return registry.displayLabel || registry.canonicalName;
  }

  private countBy(values: Array<string | null>): Record<string, number> {
    return values.reduce<Record<string, number>>((counts, value) => {
      const key = value ?? 'unknown';
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    }, {});
  }

  private unique(values: string[]): string[] {
    return [...new Set(values.filter(Boolean))];
  }

  private uniqueActions(actions: ActionDescriptor[]): ActionDescriptor[] {
    const seen = new Set<string>();
    return actions.filter((action) => {
      if (seen.has(action.id)) {
        return false;
      }
      seen.add(action.id);
      return true;
    });
  }

  private formatLabel(value: string): string {
    return value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .replace(/-/g, ' ')
      .toLowerCase();
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'unknown error';
  }

  private toIso(value: Date | string): string {
    return value instanceof Date ? value.toISOString() : value;
  }
}
