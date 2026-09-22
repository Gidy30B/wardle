import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CaseEditorialStatus,
  DiagnosisEditorialOnboardingStatus,
  DiagnosisEducationStatus,
  DiagnosisGraphFactStatus,
  DiagnosisRegistryCandidateStatus,
  DiagnosisRegistryStatus,
  DifferentialResolutionStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import { buildDiagnosisTeachingRuleMaterialHash } from '../admin/diagnosis-teaching-rule-material';
import { buildDiagnosisEditorialBriefMaterialHash } from '../education/diagnosis-editorial-brief-material';

export type DiagnosisRegistryLifecycleAction =
  | 'activate'
  | 'activate_for_dictionary'
  | 'deactivate'
  | 'mark_playable'
  | 'unmark_playable'
  | 'mark_generatable'
  | 'unmark_generatable';

type RegistryLifecycleRow = {
  id: string;
  canonicalName: string;
  canonicalNormalized: string;
  displayLabel: string;
  status: DiagnosisRegistryStatus;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
  specialty: string | null;
  category: string | null;
  bodySystem: string | null;
  difficultyBand: string | null;
  isDescriptive: boolean;
  isCompositional: boolean;
  activationReviewedByUserId?: string | null;
  activationReviewedAt?: Date | null;
  education: {
    id: string;
    editorialStatus: DiagnosisEducationStatus;
    publishedAt: Date | null;
  } | null;
  editorialBrief: {
    id: string;
    status: string;
    version: number;
    summary: string;
    learningGoals: Prisma.JsonValue;
    requiredTeachingRuleIds: Prisma.JsonValue;
    requiredMimicIds: Prisma.JsonValue | null;
    requiredPitfalls: Prisma.JsonValue | null;
    keyInvestigations: Prisma.JsonValue | null;
    managementAnchors: Prisma.JsonValue | null;
    difficultyGuidance: Prisma.JsonValue | null;
    caseGenerationGuidance: Prisma.JsonValue | null;
    educationGuidance: Prisma.JsonValue | null;
    graphGuidance: Prisma.JsonValue | null;
    reviewDecisions: Array<{
      id?: string;
      decision: string;
      briefVersion: number;
      materialHashAtDecision: string;
    }>;
  } | null;
  teachingRules: Array<{
    id: string;
    stableKey?: string | null;
    status: string;
    category?: string | null;
    importance?: string | null;
    requiredDifferentials?: Prisma.JsonValue | null;
    sourceConcepts?: Prisma.JsonValue | null;
    currentRevisionId?: string | null;
    currentRevision?: {
      id: string;
      teachingRuleId: string;
      revisionNumber?: number | null;
      title: string;
      category: string;
      importance: string;
      rationale: string | null;
      acceptableManifestations: Prisma.JsonValue | null;
      requiredDifferentials: Prisma.JsonValue | null;
      expectedEvidence: Prisma.JsonValue | null;
      difficultyHints: Prisma.JsonValue | null;
      sourceConcepts: Prisma.JsonValue | null;
      avoidTooEarly: boolean;
      appliesToEducation: boolean;
      appliesToCaseGeneration: boolean;
      appliesToGraph: boolean;
      source: string;
      materialHash: string;
      reviewDecisions: Array<{
        id?: string;
        decision: string;
        materialHashAtDecision: string;
      }>;
    } | null;
    appliesToEducation?: boolean;
    appliesToCaseGeneration: boolean;
  }>;
  cases: Array<{
    id: string;
    editorialStatus: CaseEditorialStatus | null;
    publishedAt: Date | null;
    currentRevisionId: string | null;
  }>;
  graphFacts: Array<{
    id: string;
  }>;
};

type LifecycleCounts = {
  duplicateCanonicalCount: number;
  duplicateAliasCount: number;
  pendingDuplicateCandidateCount: number;
  unresolvedDifferentialCount: number;
};

type LifecycleStateSnapshot = {
  status: DiagnosisRegistryStatus;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
};

export type LifecycleEvaluation = {
  allowed: boolean;
  blockers: string[];
  warnings: string[];
  readinessScore: number;
};

export type DiagnosisRegistryLifecycleReport = {
  diagnosisRegistryId: string;
  lifecycle: {
    status: DiagnosisRegistryStatus;
    active: boolean;
    isPlayable: boolean;
    isGeneratable: boolean;
    onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
    activationReviewedByUserId: string | null;
    activationReviewedAt: string | null;
  };
  readiness: {
    activation: LifecycleEvaluation;
    dictionaryActivation: LifecycleEvaluation;
    playability: LifecycleEvaluation;
    generatability: LifecycleEvaluation;
    merge: LifecycleEvaluation;
  };
  blockers: string[];
  warnings: string[];
  visibility: {
    editorialVisible: boolean;
    dictionaryVisible: boolean;
    playable: boolean;
    generatable: boolean;
    mergeable: boolean;
  };
  duplicateRisk: {
    registryCanonicalMatches: number;
    registryAliasMatches: number;
    pendingCandidateConflicts: number;
  };
  recommendations: string[];
};

export type ScaffoldReadinessStage =
  | 'METADATA_READY'
  | 'BOOTSTRAP_READY'
  | 'SCAFFOLD_IN_REVIEW'
  | 'SCAFFOLD_READY'
  | 'EDUCATION_GENERATION_READY'
  | 'CASE_GENERATION_READY';

export type ScaffoldReadinessEvaluation = {
  stage: ScaffoldReadinessStage;
  ready: boolean;
  blockers: string[];
  blockerDetails?: ScaffoldAuthorityBlocker[];
  warnings: string[];
  missing: string[];
  nextAction: string | null;
  summary: string;
};

export type ScaffoldAuthorityBlocker = {
  code: string;
  artifactType:
    | 'DiagnosisRegistry'
    | 'DiagnosisEditorialBrief'
    | 'DiagnosisTeachingRule';
  artifactId: string | null;
  reason: string;
};

export type ScaffoldBriefAuthority = {
  present: boolean;
  authoritative: boolean;
  id: string | null;
  version: number | null;
  materialHash: string | null;
  approvalBasis:
    | 'EXACT_MATERIAL_APPROVE_DECISION'
    | 'MISSING'
    | 'STATUS_ONLY'
    | 'NOT_APPROVED_STATUS'
    | 'STALE_APPROVAL'
    | 'REVIEW_REQUIRED';
  blockers: ScaffoldAuthorityBlocker[];
};

export type ScaffoldTeachingRuleObligation = {
  key: string;
  source: 'editorial_brief.requiredMimicIds';
  artifactType: 'DiagnosisRegistry';
  artifactId: string;
  index: number;
  reason: string;
};

export type ScaffoldTeachingRuleAuthority = {
  requiredObligations: ScaffoldTeachingRuleObligation[];
  satisfiedObligations: ScaffoldTeachingRuleObligation[];
  unsatisfiedObligations: ScaffoldTeachingRuleObligation[];
  authoritativeRuleIds: string[];
  advisoryWarnings: string[];
  blockers: ScaffoldAuthorityBlocker[];
};

export type ScaffoldAuthorityContract = {
  ready: boolean;
  metadata: {
    ready: boolean;
    blockers: ScaffoldAuthorityBlocker[];
  };
  brief: ScaffoldBriefAuthority;
  teachingRules: ScaffoldTeachingRuleAuthority;
  blockers: ScaffoldAuthorityBlocker[];
  warnings: string[];
};

export type AuthoritativeScaffoldEditorialBrief = {
  id: string;
  version: number;
  materialHash: string;
  approvalDecisionId: string;
  summary: string;
  learningGoals: Prisma.JsonValue;
  requiredTeachingRuleIds: Prisma.JsonValue;
  requiredMimicIds: Prisma.JsonValue | null;
  requiredPitfalls: Prisma.JsonValue | null;
  keyInvestigations: Prisma.JsonValue | null;
  managementAnchors: Prisma.JsonValue | null;
  difficultyGuidance: Prisma.JsonValue | null;
  caseGenerationGuidance: Prisma.JsonValue | null;
  educationGuidance: Prisma.JsonValue | null;
  graphGuidance: Prisma.JsonValue | null;
};

export type AuthoritativeScaffoldTeachingRule = {
  ruleId: string;
  stableKey: string | null;
  revisionId: string;
  revisionNumber?: number | null;
  materialHash: string;
  approvalDecisionId: string;
  title: string;
  category: string;
  importance: string;
  rationale: string | null;
  acceptableManifestations: Prisma.JsonValue | null;
  requiredDifferentials: Prisma.JsonValue | null;
  expectedEvidence: Prisma.JsonValue | null;
  difficultyHints: Prisma.JsonValue | null;
  sourceConcepts: Prisma.JsonValue | null;
  avoidTooEarly: boolean;
  appliesToEducation: boolean;
  appliesToCaseGeneration: boolean;
  appliesToGraph: boolean;
  source: string;
};

export type AuthoritativeScaffoldContract = {
  diagnosis: {
    diagnosisRegistryId: string;
    displayLabel: string;
    canonicalName: string;
  };
  ready: boolean;
  readiness: ScaffoldReadinessReport;
  editorialBrief: AuthoritativeScaffoldEditorialBrief | null;
  teachingRules: AuthoritativeScaffoldTeachingRule[];
  requiredObligations: ScaffoldTeachingRuleObligation[];
  satisfiedObligations: ScaffoldTeachingRuleObligation[];
  unsatisfiedObligations: ScaffoldTeachingRuleObligation[];
};

export type ScaffoldReadinessReport = {
  diagnosisRegistryId: string;
  metadata: ScaffoldReadinessEvaluation;
  bootstrap: ScaffoldReadinessEvaluation;
  authority: ScaffoldAuthorityContract;
  scaffold: ScaffoldReadinessEvaluation;
  educationGeneration: ScaffoldReadinessEvaluation;
  caseGeneration: ScaffoldReadinessEvaluation;
};

const APPROVED_RULE_STATUSES = new Set(['APPROVED', 'PUBLISHED', 'ACTIVE']);
const APPROVED_BRIEF_STATUSES = new Set(['APPROVED', 'PUBLISHED', 'ACTIVE']);
const REVIEWABLE_BRIEF_STATUSES = new Set([
  'DRAFT',
  'NEEDS_REVIEW',
  'APPROVED',
  'ACTIVE',
]);
const SCAFFOLD_RULE_CATEGORIES = new Set([
  'differential_concept',
  'finding_concept',
  'exam_mechanism',
  'investigation_concept',
  'management_concept',
  'pitfall_concept',
  'recall_concept',
]);
const APPROVED_EDUCATION_STATUSES = new Set<DiagnosisEducationStatus>([
  DiagnosisEducationStatus.APPROVED,
  DiagnosisEducationStatus.PUBLISHED,
]);
const USABLE_CASE_STATUSES = new Set<CaseEditorialStatus>([
  CaseEditorialStatus.READY_TO_PUBLISH,
  CaseEditorialStatus.PUBLISHED,
]);
const PENDING_CANDIDATE_STATUSES = [
  DiagnosisRegistryCandidateStatus.CANDIDATE,
  DiagnosisRegistryCandidateStatus.NEEDS_REVIEW,
  DiagnosisRegistryCandidateStatus.APPROVED_PENDING_CREATE,
];
const UNRESOLVED_DIFFERENTIAL_STATUSES = [
  DifferentialResolutionStatus.UNRESOLVED,
  DifferentialResolutionStatus.AMBIGUOUS,
];

@Injectable()
export class DiagnosisRegistryLifecyclePolicyService {
  private readonly logger = new Logger(
    DiagnosisRegistryLifecyclePolicyService.name,
  );

  constructor(private readonly prisma: PrismaService) {}

  async getLifecycle(
    diagnosisRegistryId: string,
  ): Promise<DiagnosisRegistryLifecycleReport> {
    const registry = await this.loadRegistry(diagnosisRegistryId);
    const counts = await this.loadCounts(registry);
    return this.buildReport(registry, counts);
  }

  async getScaffoldReadiness(
    diagnosisRegistryId: string,
  ): Promise<ScaffoldReadinessReport> {
    const registry = await this.loadRegistry(diagnosisRegistryId);
    return this.buildScaffoldReadiness(registry);
  }

  async getAuthoritativeScaffoldContract(
    diagnosisRegistryId: string,
  ): Promise<AuthoritativeScaffoldContract> {
    const registry = await this.loadRegistry(diagnosisRegistryId);
    const readiness = this.buildScaffoldReadiness(registry);
    const editorialBrief = this.authoritativeBriefMaterial(registry);
    const authoritativeRuleIds = new Set(
      readiness.authority.teachingRules.authoritativeRuleIds,
    );
    const teachingRules = (registry.teachingRules ?? [])
      .filter((rule) => authoritativeRuleIds.has(rule.id))
      .map((rule) => this.authoritativeTeachingRuleMaterial(rule))
      .filter(
        (
          rule,
        ): rule is AuthoritativeScaffoldTeachingRule => rule !== null,
      );

    return {
      diagnosis: {
        diagnosisRegistryId: registry.id,
        displayLabel: registry.displayLabel,
        canonicalName: registry.canonicalName,
      },
      ready: readiness.authority.ready,
      readiness,
      editorialBrief,
      teachingRules,
      requiredObligations:
        readiness.authority.teachingRules.requiredObligations,
      satisfiedObligations:
        readiness.authority.teachingRules.satisfiedObligations,
      unsatisfiedObligations:
        readiness.authority.teachingRules.unsatisfiedObligations,
    };
  }

  async assertBootstrapReady(diagnosisRegistryId: string) {
    const readiness = await this.getScaffoldReadiness(diagnosisRegistryId);
    if (!readiness.bootstrap.ready) {
      throw new ConflictException(
        this.blockedMessage('Editorial Brief bootstrap', readiness.bootstrap),
      );
    }
    return readiness;
  }

  async assertTeachingRuleGenerationReady(diagnosisRegistryId: string) {
    const readiness = await this.getScaffoldReadiness(diagnosisRegistryId);
    const missingApprovedBrief = !readiness.authority.brief.authoritative;
    const blockers = [
      ...readiness.metadata.blockers,
      ...(missingApprovedBrief ? ['Approved Editorial Brief is required'] : []),
    ];
    if (blockers.length) {
      throw new ConflictException(
        this.blockedMessage('Teaching Rule generation', {
          ...readiness.scaffold,
          ready: false,
          blockers,
          missing: [
            ...readiness.metadata.missing,
            ...(missingApprovedBrief ? ['approved Editorial Brief'] : []),
          ],
          nextAction: readiness.scaffold.nextAction,
        }),
      );
    }
    return readiness;
  }

  async assertEducationGenerationReady(diagnosisRegistryId: string) {
    const readiness = await this.getScaffoldReadiness(diagnosisRegistryId);
    if (!readiness.educationGeneration.ready) {
      throw new ConflictException(
        this.blockedMessage(
          'Education generation',
          readiness.educationGeneration,
        ),
      );
    }
    return readiness;
  }

  async assertCaseGenerationReady(diagnosisRegistryId: string) {
    const readiness = await this.getScaffoldReadiness(diagnosisRegistryId);
    if (!readiness.caseGeneration.ready) {
      throw new ConflictException(
        this.blockedMessage(
          'Clinical Case generation',
          readiness.caseGeneration,
        ),
      );
    }
    return readiness;
  }

  async performAction(input: {
    diagnosisRegistryId: string;
    reviewerUserId: string;
    action: DiagnosisRegistryLifecycleAction;
    isGeneratable?: boolean;
  }) {
    const report = await this.getLifecycle(input.diagnosisRegistryId);
    const evaluation = this.getEvaluationForAction(report, input.action);

    if (!evaluation.allowed) {
      throw new BadRequestException({
        message: 'Lifecycle transition is blocked',
        blockers: evaluation.blockers,
        warnings: evaluation.warnings,
      });
    }

    const now = new Date();
    const data = this.getActionUpdate({
      action: input.action,
      reviewerUserId: input.reviewerUserId,
      now,
      isGeneratable: input.isGeneratable,
      onboardingStatus: report.lifecycle.onboardingStatus,
    });

    const registry = await this.prisma.diagnosisRegistry.update({
      where: { id: input.diagnosisRegistryId },
      data,
      select: {
        id: true,
        status: true,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        onboardingStatus: true,
        activationReviewedByUserId: true,
        activationReviewedAt: true,
        updatedAt: true,
      },
    });

    this.logger.log({
      event: this.getActionEvent(input.action),
      diagnosisRegistryId: input.diagnosisRegistryId,
      reviewerUserId: input.reviewerUserId,
    });

    return {
      registry,
      lifecycle: await this.getLifecycle(input.diagnosisRegistryId),
      activationTelemetry:
        input.action === 'activate_for_dictionary'
          ? {
              before: this.toLifecycleStateSnapshot(report.lifecycle),
              after: this.toLifecycleStateSnapshot(registry),
              dictionaryVisible:
                registry.status === DiagnosisRegistryStatus.ACTIVE &&
                registry.active &&
                registry.isPlayable,
              playable:
                registry.status === DiagnosisRegistryStatus.ACTIVE &&
                registry.active &&
                registry.isPlayable,
              generatable:
                registry.status === DiagnosisRegistryStatus.ACTIVE &&
                registry.active &&
                registry.isPlayable &&
                registry.isGeneratable,
              cacheInvalidated: true,
              cacheInvalidationReason:
                'Registry activation updates updatedAt; dictionary, snapshot, and autocomplete version projections are based on registry updatedAt.',
              activatedByUserId: input.reviewerUserId,
              activatedAt: registry.activationReviewedAt
                ? registry.activationReviewedAt.toISOString()
                : now.toISOString(),
              updatedAt: registry.updatedAt.toISOString(),
            }
          : null,
      cacheInvalidation: {
        dictionaryVersionBumped: true,
        reason: 'diagnosis_registry_updated_at_changed',
      },
    };
  }

  canActivate(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    return this.getActivationReadiness(registry, counts);
  }

  canActivateForDictionary(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    return this.getDictionaryActivationReadiness(registry, counts);
  }

  canMarkPlayable(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    return this.getPlayabilityReadiness(registry, counts);
  }

  canMarkGeneratable(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    return this.getGeneratabilityReadiness(registry, counts);
  }

  canMerge(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    const blockers: string[] = [];
    const warnings = [
      'Merge execution is deferred to Phase 13E-B/13E-C and is not available yet',
    ];

    if (counts.unresolvedDifferentialCount > 0) {
      blockers.push(
        'Unresolved differential mappings should be reviewed first',
      );
    }

    return this.evaluation(blockers, warnings, 0);
  }

  getActivationReadiness(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    if (registry.status === DiagnosisRegistryStatus.ACTIVE && registry.active) {
      warnings.push('Diagnosis is already active');
    }

    if (
      registry.onboardingStatus !== DiagnosisEditorialOnboardingStatus.COMPLETE
    ) {
      blockers.push('Editorial onboarding is not complete');
      score -= 20;
    }

    if (counts.duplicateCanonicalCount > 0 || counts.duplicateAliasCount > 0) {
      blockers.push('Duplicate registry risk is unresolved');
      score -= 20;
    }

    if (counts.pendingDuplicateCandidateCount > 0) {
      blockers.push('Pending registry candidate conflict is unresolved');
      score -= 15;
    }

    if (!this.hasApprovedEducation(registry)) {
      blockers.push('No approved or published education exists');
      score -= 15;
    }

    if (!this.hasApprovedBrief(registry)) {
      blockers.push('No approved editorial brief exists');
      score -= 10;
    }

    if (!this.hasApprovedTeachingRules(registry)) {
      blockers.push('No approved teaching rules exist');
      score -= 10;
    }

    if (counts.unresolvedDifferentialCount > 0) {
      blockers.push('Unresolved differential mappings remain');
      score -= 10;
    }

    if (!registry.specialty || !registry.category || !registry.bodySystem) {
      blockers.push('Specialty, category, and body system must be assigned');
      score -= 10;
    }

    if (!this.hasGraphReadiness(registry)) {
      warnings.push('No active graph facts are available yet');
      score -= 5;
    }

    if (!this.hasUsableCase(registry)) {
      warnings.push('No ready or published playable case exists yet');
      score -= 5;
    }

    return this.evaluation(blockers, warnings, score);
  }

  getDictionaryActivationReadiness(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    if (registry.status === DiagnosisRegistryStatus.ACTIVE && registry.active) {
      warnings.push('Diagnosis is already dictionary-active');
    }

    if (
      !registry.displayLabel ||
      !registry.canonicalName ||
      !registry.canonicalNormalized
    ) {
      blockers.push(
        'Display label, canonical name, and normalized canonical key are required',
      );
      score -= 25;
    }

    if (!registry.specialty) {
      blockers.push('Specialty must be assigned before dictionary activation');
      score -= 15;
    }

    if (!registry.category && !registry.bodySystem) {
      blockers.push(
        'Category or body system must be assigned before dictionary activation',
      );
      score -= 15;
    }

    if (counts.duplicateCanonicalCount > 0 || counts.duplicateAliasCount > 0) {
      blockers.push('Duplicate registry risk is unresolved');
      score -= 25;
    }

    if (counts.pendingDuplicateCandidateCount > 0) {
      blockers.push('Pending registry candidate conflict is unresolved');
      score -= 15;
    }

    if (registry.isDescriptive || registry.isCompositional) {
      blockers.push(
        'Descriptive or compositional entries require manual safety review before dictionary activation',
      );
      score -= 15;
    }

    if (!this.hasUsableCase(registry)) {
      warnings.push('No ready or published playable case exists yet');
      score -= 5;
    }

    if (!this.hasApprovedEducation(registry)) {
      warnings.push('Education is not approved or published yet');
      score -= 5;
    }

    return this.evaluation(blockers, warnings, score);
  }

  getPlayabilityReadiness(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    if (!this.isActive(registry)) {
      blockers.push('Diagnosis must be active before it can be playable');
      score -= 35;
    }

    if (!this.hasUsableCase(registry)) {
      blockers.push('At least one ready or published case is required');
      score -= 25;
    }

    if (!this.hasApprovedEducation(registry)) {
      warnings.push('Education is not approved or published');
      score -= 10;
    }

    if (counts.unresolvedDifferentialCount > 0) {
      warnings.push('Unresolved differentials remain');
      score -= 5;
    }

    return this.evaluation(blockers, warnings, score);
  }

  getGeneratabilityReadiness(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): LifecycleEvaluation {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    if (!this.isPlayable(registry)) {
      blockers.push('Diagnosis must be playable before generation is enabled');
      score -= 35;
    }

    if (!this.hasApprovedBrief(registry)) {
      blockers.push('Approved editorial brief is required for generation');
      score -= 20;
    }

    if (!this.hasCaseGenerationRules(registry)) {
      blockers.push('Approved case-generation teaching rules are required');
      score -= 20;
    }

    if (counts.duplicateCanonicalCount > 0 || counts.duplicateAliasCount > 0) {
      warnings.push(
        'Duplicate registry risk should be reviewed before generation',
      );
      score -= 10;
    }

    return this.evaluation(blockers, warnings, score);
  }

  isEditorialVisible(registry: { status: DiagnosisRegistryStatus }): boolean {
    return registry.status !== DiagnosisRegistryStatus.DEPRECATED;
  }

  isDictionaryVisible(registry: {
    status: DiagnosisRegistryStatus;
    active: boolean;
    isPlayable: boolean;
  }): boolean {
    return (
      registry.status === DiagnosisRegistryStatus.ACTIVE &&
      registry.active &&
      registry.isPlayable
    );
  }

  isPlayable(registry: {
    status: DiagnosisRegistryStatus;
    active: boolean;
    isPlayable: boolean;
  }): boolean {
    return this.isDictionaryVisible(registry) && registry.isPlayable;
  }

  isGeneratable(registry: {
    status: DiagnosisRegistryStatus;
    active: boolean;
    isPlayable: boolean;
    isGeneratable: boolean;
  }): boolean {
    return this.isPlayable(registry) && registry.isGeneratable;
  }

  getGeneratableRegistryWhere(): Prisma.DiagnosisRegistryWhereInput {
    return {
      active: true,
      status: DiagnosisRegistryStatus.ACTIVE,
      isPlayable: true,
      isGeneratable: true,
    };
  }

  async getCaseGenerationEligibleRegistryIds(
    diagnosisRegistryIds: string[],
  ): Promise<Set<string>> {
    if (!diagnosisRegistryIds.length) {
      return new Set();
    }
    const rows = await this.prisma.diagnosisRegistry.findMany({
      where: {
        id: { in: diagnosisRegistryIds },
      },
      select: {
        id: true,
        canonicalName: true,
        canonicalNormalized: true,
        displayLabel: true,
        status: true,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        onboardingStatus: true,
        specialty: true,
        category: true,
        bodySystem: true,
        difficultyBand: true,
        isDescriptive: true,
        isCompositional: true,
        education: {
          select: {
            id: true,
            editorialStatus: true,
            publishedAt: true,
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
            reviewDecisions: {
              select: {
                id: true,
                decision: true,
                briefVersion: true,
                materialHashAtDecision: true,
              },
            },
          },
        },
        teachingRules: {
          select: {
            id: true,
            stableKey: true,
            status: true,
            category: true,
            importance: true,
            requiredDifferentials: true,
            sourceConcepts: true,
            currentRevisionId: true,
            currentRevision: {
              select: {
                id: true,
                teachingRuleId: true,
                revisionNumber: true,
                title: true,
                category: true,
                importance: true,
                rationale: true,
                acceptableManifestations: true,
                requiredDifferentials: true,
                expectedEvidence: true,
                difficultyHints: true,
                sourceConcepts: true,
                avoidTooEarly: true,
                appliesToEducation: true,
                appliesToCaseGeneration: true,
                appliesToGraph: true,
                source: true,
                materialHash: true,
                reviewDecisions: {
                  select: {
                    id: true,
                    decision: true,
                    materialHashAtDecision: true,
                  },
                },
              },
            },
            appliesToEducation: true,
            appliesToCaseGeneration: true,
          },
        },
        cases: {
          select: {
            id: true,
            editorialStatus: true,
            publishedAt: true,
            currentRevisionId: true,
          },
        },
        graphFacts: {
          where: { status: DiagnosisGraphFactStatus.ACTIVE },
          select: { id: true },
        },
      },
    });
    return new Set(
      rows
        .filter(
          (row) =>
            this.buildScaffoldReadiness(row as RegistryLifecycleRow)
              .caseGeneration.ready,
        )
        .map((row) => row.id),
    );
  }

  getPlayableRegistryWhere(): Prisma.DiagnosisRegistryWhereInput {
    return {
      active: true,
      status: DiagnosisRegistryStatus.ACTIVE,
      isPlayable: true,
    };
  }

  getDictionaryVisibleRegistryWhere(): Prisma.DiagnosisRegistryWhereInput {
    return {
      active: true,
      status: DiagnosisRegistryStatus.ACTIVE,
      isPlayable: true,
    };
  }

  private async loadRegistry(
    diagnosisRegistryId: string,
  ): Promise<RegistryLifecycleRow> {
    const registry = await this.prisma.diagnosisRegistry.findUnique({
      where: { id: diagnosisRegistryId },
      select: {
        id: true,
        canonicalName: true,
        canonicalNormalized: true,
        displayLabel: true,
        status: true,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        onboardingStatus: true,
        specialty: true,
        category: true,
        bodySystem: true,
        difficultyBand: true,
        isDescriptive: true,
        isCompositional: true,
        activationReviewedByUserId: true,
        activationReviewedAt: true,
        education: {
          select: {
            id: true,
            editorialStatus: true,
            publishedAt: true,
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
            reviewDecisions: {
              select: {
                id: true,
                decision: true,
                briefVersion: true,
                materialHashAtDecision: true,
              },
            },
          },
        },
        teachingRules: {
          select: {
            id: true,
            stableKey: true,
            status: true,
            category: true,
            importance: true,
            requiredDifferentials: true,
            sourceConcepts: true,
            currentRevisionId: true,
            currentRevision: {
              select: {
                id: true,
                teachingRuleId: true,
                revisionNumber: true,
                title: true,
                category: true,
                importance: true,
                rationale: true,
                acceptableManifestations: true,
                requiredDifferentials: true,
                expectedEvidence: true,
                difficultyHints: true,
                sourceConcepts: true,
                avoidTooEarly: true,
                appliesToEducation: true,
                appliesToCaseGeneration: true,
                appliesToGraph: true,
                source: true,
                materialHash: true,
                reviewDecisions: {
                  select: {
                    id: true,
                    decision: true,
                    materialHashAtDecision: true,
                  },
                },
              },
            },
            appliesToEducation: true,
            appliesToCaseGeneration: true,
          },
        },
        cases: {
          select: {
            id: true,
            editorialStatus: true,
            publishedAt: true,
            currentRevisionId: true,
          },
        },
        graphFacts: {
          where: {
            status: DiagnosisGraphFactStatus.ACTIVE,
          },
          select: {
            id: true,
          },
        },
      },
    });

    if (!registry) {
      throw new NotFoundException('Diagnosis registry entry not found');
    }

    return registry as RegistryLifecycleRow;
  }

  private async loadCounts(
    registry: RegistryLifecycleRow,
  ): Promise<LifecycleCounts> {
    const [
      duplicateCanonicalCount,
      duplicateAliasCount,
      pendingDuplicateCandidateCount,
      unresolvedCaseDifferentialCount,
      unresolvedEducationDifferentialCount,
    ] = await Promise.all([
      this.prisma.diagnosisRegistry.count({
        where: {
          id: { not: registry.id },
          canonicalNormalized: registry.canonicalNormalized,
        },
      }),
      this.prisma.diagnosisAlias.count({
        where: {
          active: true,
          normalizedTerm: registry.canonicalNormalized,
          diagnosisRegistryId: { not: registry.id },
        },
      }),
      this.prisma.diagnosisRegistryCandidate.count({
        where: {
          proposedCanonicalNormalized: registry.canonicalNormalized,
          createdRegistryId: { not: registry.id },
          status: { in: PENDING_CANDIDATE_STATUSES },
        },
      }),
      this.prisma.caseDifferentialMapping.count({
        where: {
          status: { in: UNRESOLVED_DIFFERENTIAL_STATUSES },
          case: { diagnosisRegistryId: registry.id },
        },
      }),
      this.prisma.educationDifferentialMapping.count({
        where: {
          status: { in: UNRESOLVED_DIFFERENTIAL_STATUSES },
          diagnosisRegistryId: registry.id,
        },
      }),
    ]);

    return {
      duplicateCanonicalCount,
      duplicateAliasCount,
      pendingDuplicateCandidateCount,
      unresolvedDifferentialCount:
        unresolvedCaseDifferentialCount + unresolvedEducationDifferentialCount,
    };
  }

  private buildReport(
    registry: RegistryLifecycleRow,
    counts: LifecycleCounts,
  ): DiagnosisRegistryLifecycleReport {
    const activation = this.getActivationReadiness(registry, counts);
    const dictionaryActivation = this.getDictionaryActivationReadiness(
      registry,
      counts,
    );
    const playability = this.getPlayabilityReadiness(registry, counts);
    const generatability = this.getGeneratabilityReadiness(registry, counts);
    const merge = this.canMerge(registry, counts);
    const blockers = this.unique([
      ...activation.blockers,
      ...dictionaryActivation.blockers,
      ...playability.blockers,
      ...generatability.blockers,
    ]);
    const warnings = this.unique([
      ...activation.warnings,
      ...dictionaryActivation.warnings,
      ...playability.warnings,
      ...generatability.warnings,
      ...merge.warnings,
    ]);

    return {
      diagnosisRegistryId: registry.id,
      lifecycle: {
        status: registry.status,
        active: registry.active,
        isPlayable: registry.isPlayable,
        isGeneratable: registry.isGeneratable,
        onboardingStatus: registry.onboardingStatus,
        activationReviewedByUserId: registry.activationReviewedByUserId ?? null,
        activationReviewedAt: registry.activationReviewedAt
          ? registry.activationReviewedAt.toISOString()
          : null,
      },
      readiness: {
        activation,
        dictionaryActivation,
        playability,
        generatability,
        merge,
      },
      blockers,
      warnings,
      visibility: {
        editorialVisible: this.isEditorialVisible(registry),
        dictionaryVisible: this.isDictionaryVisible(registry),
        playable: this.isPlayable(registry),
        generatable: this.isGeneratable(registry),
        mergeable: merge.allowed,
      },
      duplicateRisk: {
        registryCanonicalMatches: counts.duplicateCanonicalCount,
        registryAliasMatches: counts.duplicateAliasCount,
        pendingCandidateConflicts: counts.pendingDuplicateCandidateCount,
      },
      recommendations: this.buildRecommendations({
        activation,
        dictionaryActivation,
        playability,
        generatability,
        registry,
      }),
    };
  }

  private getEvaluationForAction(
    report: DiagnosisRegistryLifecycleReport,
    action: DiagnosisRegistryLifecycleAction,
  ): LifecycleEvaluation {
    switch (action) {
      case 'activate':
        return report.readiness.activation;
      case 'activate_for_dictionary':
        return report.readiness.dictionaryActivation;
      case 'mark_playable':
        return report.readiness.playability;
      case 'mark_generatable':
        return report.readiness.generatability;
      default:
        return this.evaluation([], [], 100);
    }
  }

  private getActionUpdate(input: {
    action: DiagnosisRegistryLifecycleAction;
    reviewerUserId: string;
    now: Date;
    isGeneratable?: boolean;
    onboardingStatus?: DiagnosisEditorialOnboardingStatus | null;
  }): Prisma.DiagnosisRegistryUpdateInput {
    switch (input.action) {
      case 'activate':
        return {
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          activationReviewedByUser: { connect: { id: input.reviewerUserId } },
          activationReviewedAt: input.now,
        };
      case 'activate_for_dictionary':
        return {
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          isPlayable: true,
          isGeneratable: input.isGeneratable ?? false,
          onboardingStatus:
            input.onboardingStatus ===
            DiagnosisEditorialOnboardingStatus.COMPLETE
              ? DiagnosisEditorialOnboardingStatus.COMPLETE
              : DiagnosisEditorialOnboardingStatus.READY_FOR_REVIEW,
          activationReviewedByUser: { connect: { id: input.reviewerUserId } },
          activationReviewedAt: input.now,
        };
      case 'deactivate':
        return {
          status: DiagnosisRegistryStatus.HIDDEN,
          active: false,
          isPlayable: false,
          isGeneratable: false,
        };
      case 'mark_playable':
        return { isPlayable: true };
      case 'unmark_playable':
        return { isPlayable: false, isGeneratable: false };
      case 'mark_generatable':
        return { isGeneratable: true };
      case 'unmark_generatable':
        return { isGeneratable: false };
      default:
        throw new BadRequestException('Unsupported lifecycle action');
    }
  }

  private getActionEvent(action: DiagnosisRegistryLifecycleAction): string {
    switch (action) {
      case 'activate':
        return 'diagnosis.lifecycle.activated';
      case 'activate_for_dictionary':
        return 'diagnosis.lifecycle.dictionary_activated';
      case 'deactivate':
        return 'diagnosis.lifecycle.deactivated';
      case 'mark_playable':
        return 'diagnosis.lifecycle.playable_enabled';
      case 'unmark_playable':
        return 'diagnosis.lifecycle.playable_disabled';
      case 'mark_generatable':
        return 'diagnosis.lifecycle.generatable_enabled';
      case 'unmark_generatable':
        return 'diagnosis.lifecycle.generatable_disabled';
    }
  }

  private hasApprovedEducation(registry: RegistryLifecycleRow): boolean {
    return Boolean(
      registry.education &&
      APPROVED_EDUCATION_STATUSES.has(registry.education.editorialStatus),
    );
  }

  private hasApprovedBrief(registry: RegistryLifecycleRow): boolean {
    return Boolean(
      registry.editorialBrief &&
      APPROVED_BRIEF_STATUSES.has(registry.editorialBrief.status),
    );
  }

  private hasApprovedTeachingRules(registry: RegistryLifecycleRow): boolean {
    return (registry.teachingRules ?? []).some((rule) =>
      this.isGovernedApprovedTeachingRule(rule),
    );
  }

  private hasCaseGenerationRules(registry: RegistryLifecycleRow): boolean {
    return (registry.teachingRules ?? []).some(
      (rule) =>
        rule.appliesToCaseGeneration &&
        this.isGovernedApprovedTeachingRule(rule),
    );
  }

  private hasUsableCase(registry: RegistryLifecycleRow): boolean {
    return (registry.cases ?? []).some(
      (caseRecord) =>
        caseRecord.editorialStatus &&
        USABLE_CASE_STATUSES.has(caseRecord.editorialStatus) &&
        caseRecord.currentRevisionId,
    );
  }

  private hasGraphReadiness(registry: RegistryLifecycleRow): boolean {
    return (registry.graphFacts ?? []).length > 0;
  }

  private buildScaffoldReadiness(
    registry: RegistryLifecycleRow,
  ): ScaffoldReadinessReport {
    const metadata = this.metadataReadiness(registry);
    const bootstrap = this.bootstrapReadiness(registry, metadata);
    const authority = this.buildScaffoldAuthority(registry, metadata);
    const scaffold = this.scaffoldReadiness(registry, metadata, authority);
    const educationGeneration = this.downstreamGenerationReadiness({
      stage: 'EDUCATION_GENERATION_READY',
      registry,
      metadata,
      scaffold,
      requireGeneratableFlag: false,
    });
    const caseGeneration = this.downstreamGenerationReadiness({
      stage: 'CASE_GENERATION_READY',
      registry,
      metadata,
      scaffold,
      requireGeneratableFlag: true,
    });

    return {
      diagnosisRegistryId: registry.id,
      metadata,
      bootstrap,
      authority,
      scaffold,
      educationGeneration,
      caseGeneration,
    };
  }

  private metadataReadiness(
    registry: RegistryLifecycleRow,
  ): ScaffoldReadinessEvaluation {
    const blockers: string[] = [];
    const missing: string[] = [];

    if (!registry.canonicalName?.trim()) {
      blockers.push('Canonical diagnosis name is required');
      missing.push('canonicalName');
    }
    if (!registry.displayLabel?.trim()) {
      blockers.push('Display label is required');
      missing.push('displayLabel');
    }
    if (!registry.canonicalNormalized?.trim()) {
      blockers.push('Normalized canonical key is required');
      missing.push('canonicalNormalized');
    }
    if (!this.isActive(registry)) {
      blockers.push('Diagnosis must be active before scaffold generation');
      missing.push('active diagnosis');
    }
    if (!registry.specialty?.trim()) {
      blockers.push('Specialty is required before scaffold generation');
      missing.push('specialty');
    }
    if (!registry.category?.trim() && !registry.bodySystem?.trim()) {
      blockers.push(
        'Category or body system is required before scaffold generation',
      );
      missing.push('category or bodySystem');
    }

    return this.scaffoldEvaluation({
      stage: 'METADATA_READY',
      ready: blockers.length === 0,
      blockers,
      warnings: registry.difficultyBand
        ? []
        : ['Difficulty band is not assigned'],
      missing,
      nextAction: blockers.length ? 'Complete diagnosis metadata' : null,
      summary:
        blockers.length === 0
          ? 'Metadata is ready for scaffold bootstrap'
          : 'Metadata is incomplete for scaffold bootstrap',
    });
  }

  private bootstrapReadiness(
    registry: RegistryLifecycleRow,
    metadata: ScaffoldReadinessEvaluation,
  ): ScaffoldReadinessEvaluation {
    return this.scaffoldEvaluation({
      stage: 'BOOTSTRAP_READY',
      ready: metadata.ready,
      blockers: metadata.ready ? [] : [...metadata.blockers],
      warnings: [...metadata.warnings],
      missing: [...metadata.missing],
      nextAction: metadata.ready
        ? 'Generate Editorial Brief'
        : metadata.nextAction,
      summary: metadata.ready
        ? 'Editorial Brief bootstrap is available'
        : 'Editorial Brief bootstrap is blocked by metadata',
    });
  }

  private buildScaffoldAuthority(
    registry: RegistryLifecycleRow,
    metadata: ScaffoldReadinessEvaluation,
  ): ScaffoldAuthorityContract {
    const metadataAuthorityBlockers = metadata.blockers.map(
      (reason, index) => ({
        code: this.metadataBlockerCode(metadata.missing[index] ?? reason),
        artifactType: 'DiagnosisRegistry' as const,
        artifactId: registry.id,
        reason,
      }),
    );
    const brief = this.buildBriefAuthority(registry);
    const teachingRules = this.buildTeachingRuleAuthority(registry, brief);
    const blockers = this.uniqueBlockers([
      ...metadataAuthorityBlockers,
      ...brief.blockers,
      ...teachingRules.blockers,
    ]);

    return {
      ready: blockers.length === 0,
      metadata: {
        ready: metadata.ready,
        blockers: metadataAuthorityBlockers,
      },
      brief,
      teachingRules,
      blockers,
      warnings: [],
    };
  }

  private buildBriefAuthority(
    registry: RegistryLifecycleRow,
  ): ScaffoldBriefAuthority {
    const brief = registry.editorialBrief;
    if (!brief) {
      return {
        present: false,
        authoritative: false,
        id: null,
        version: null,
        materialHash: null,
        approvalBasis: 'MISSING',
        blockers: [
          {
            code: 'EDITORIAL_BRIEF_MISSING',
            artifactType: 'DiagnosisEditorialBrief',
            artifactId: null,
            reason: 'Editorial Brief is missing',
          },
        ],
      };
    }

    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);
    const reviewDecisions = brief.reviewDecisions ?? [];
    const exactApproval = this.exactBriefApprovalDecision(brief, materialHash);
    if (exactApproval) {
      return {
        present: true,
        authoritative: true,
        id: brief.id,
        version: brief.version,
        materialHash,
        approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
        blockers: [],
      };
    }

    const hasAnyApproval = reviewDecisions.some(
      (decision) => decision.decision === 'APPROVE',
    );
    const statusOnlyApproval = APPROVED_BRIEF_STATUSES.has(brief.status);
    const approvalBasis = hasAnyApproval
      ? 'STALE_APPROVAL'
      : statusOnlyApproval
        ? 'STATUS_ONLY'
        : REVIEWABLE_BRIEF_STATUSES.has(brief.status)
          ? 'REVIEW_REQUIRED'
          : 'NOT_APPROVED_STATUS';

    return {
      present: true,
      authoritative: false,
      id: brief.id,
      version: brief.version,
      materialHash,
      approvalBasis,
      blockers: [
        {
          code:
            approvalBasis === 'STALE_APPROVAL'
              ? 'EDITORIAL_BRIEF_APPROVAL_STALE'
              : 'EDITORIAL_BRIEF_EXACT_APPROVAL_MISSING',
          artifactType: 'DiagnosisEditorialBrief',
          artifactId: brief.id,
          reason:
            approvalBasis === 'STALE_APPROVAL'
              ? 'Editorial Brief approval does not match the current material'
              : 'Editorial Brief requires exact-material approval',
        },
      ],
    };
  }

  private buildTeachingRuleAuthority(
    registry: RegistryLifecycleRow,
    brief: ScaffoldBriefAuthority,
  ): ScaffoldTeachingRuleAuthority {
    const authoritativeRules = this.approvedScaffoldRules(registry);
    const requiredObligations =
      brief.authoritative && registry.editorialBrief
        ? this.requiredMimicObligations(registry)
        : [];
    const satisfiedObligations = requiredObligations.filter((obligation) =>
      authoritativeRules.some((rule) =>
        this.ruleCoversRequiredMimic(rule, obligation.artifactId),
      ),
    );
    const satisfiedKeys = new Set(
      satisfiedObligations.map((obligation) => obligation.key),
    );
    const unsatisfiedObligations = requiredObligations.filter(
      (obligation) => !satisfiedKeys.has(obligation.key),
    );
    const blockers: ScaffoldAuthorityBlocker[] = [];

    if (brief.authoritative && !authoritativeRules.length) {
      blockers.push({
        code: 'TEACHING_RULE_EXACT_APPROVAL_MISSING',
        artifactType: 'DiagnosisTeachingRule',
        artifactId: null,
        reason: 'Approved Teaching Rules are insufficient',
      });
    }

    for (const obligation of unsatisfiedObligations) {
      blockers.push({
        code: 'REQUIRED_MIMIC_TEACHING_RULE_MISSING',
        artifactType: 'DiagnosisRegistry',
        artifactId: obligation.artifactId,
        reason: obligation.reason,
      });
    }

    return {
      requiredObligations,
      satisfiedObligations,
      unsatisfiedObligations,
      authoritativeRuleIds: authoritativeRules.map((rule) => rule.id),
      advisoryWarnings: this.teachingRuleAdvisoryWarnings(authoritativeRules),
      blockers,
    };
  }

  private requiredMimicObligations(
    registry: RegistryLifecycleRow,
  ): ScaffoldTeachingRuleObligation[] {
    return this.stringArray(registry.editorialBrief?.requiredMimicIds).map(
      (mimicId, index) => ({
        key: `editorial_brief.requiredMimicIds.${index}:${mimicId}`,
        source: 'editorial_brief.requiredMimicIds',
        artifactType: 'DiagnosisRegistry',
        artifactId: mimicId,
        index,
        reason: `Required mimic ${mimicId} must be covered by an authoritative differential Teaching Rule`,
      }),
    );
  }

  private ruleCoversRequiredMimic(
    rule: RegistryLifecycleRow['teachingRules'][number],
    requiredMimicId: string,
  ): boolean {
    if (rule.currentRevision?.category !== 'differential_concept') {
      return false;
    }
    return this.objectArray(rule.currentRevision.requiredDifferentials).some(
      (differential) =>
        differential.registryId === requiredMimicId ||
        differential.diagnosisRegistryId === requiredMimicId ||
        differential.requiredMimicRegistryId === requiredMimicId,
    );
  }

  private teachingRuleAdvisoryWarnings(
    rules: RegistryLifecycleRow['teachingRules'],
  ): string[] {
    const categories = new Set(
      rules.map((rule) => rule.currentRevision?.category).filter(Boolean),
    );
    const warnings: string[] = [];
    if (
      rules.length > 0 &&
      !(
        categories.has('finding_concept') ||
        categories.has('exam_mechanism') ||
        categories.has('differential_concept')
      )
    ) {
      warnings.push(
        'Teaching Rules do not yet include diagnostic reasoning concepts',
      );
    }
    if (
      rules.length > 0 &&
      !(
        categories.has('investigation_concept') ||
        categories.has('management_concept') ||
        categories.has('pitfall_concept')
      )
    ) {
      warnings.push(
        'Teaching Rules do not yet include investigation, management, or pitfall anchors',
      );
    }
    if (
      rules.length > 0 &&
      !rules.some(
        (rule) =>
          rule.currentRevision?.importance === 'critical' ||
          rule.currentRevision?.importance === 'high',
      )
    ) {
      warnings.push('No high-importance Teaching Rule is present yet');
    }
    return warnings;
  }

  private scaffoldReadiness(
    registry: RegistryLifecycleRow,
    metadata: ScaffoldReadinessEvaluation,
    authority: ScaffoldAuthorityContract,
  ): ScaffoldReadinessEvaluation {
    const blockers = authority.blockers.map((blocker) => blocker.reason);
    const warnings = this.unique([
      ...metadata.warnings,
      ...authority.warnings,
      ...authority.teachingRules.advisoryWarnings,
    ]);
    const missing = [
      ...metadata.missing,
      ...authority.blockers.map((blocker) => blocker.code),
    ];
    const approvedBrief = authority.brief.authoritative;
    const reviewableBrief = Boolean(
      registry.editorialBrief &&
      REVIEWABLE_BRIEF_STATUSES.has(registry.editorialBrief.status),
    );

    if (reviewableBrief && !approvedBrief) {
      warnings.push('Editorial Brief is awaiting review');
    }
    if (
      !authority.teachingRules.authoritativeRuleIds.length &&
      approvedBrief
    ) {
      warnings.push('Teaching Rules are still being assembled');
    }

    const nextAction = this.nextScaffoldAction({
      registry,
      approvedBrief,
      rules: (registry.teachingRules ?? []).filter((rule) =>
        authority.teachingRules.authoritativeRuleIds.includes(rule.id),
      ),
      blockers,
    });
    return this.scaffoldEvaluation({
      stage: blockers.length ? 'SCAFFOLD_IN_REVIEW' : 'SCAFFOLD_READY',
      ready: blockers.length === 0,
      blockers,
      blockerDetails: authority.blockers,
      warnings,
      missing,
      nextAction,
      summary:
        blockers.length === 0
          ? 'Educational scaffold is ready'
          : 'Educational scaffold is incomplete',
    });
  }

  private downstreamGenerationReadiness(input: {
    stage: 'EDUCATION_GENERATION_READY' | 'CASE_GENERATION_READY';
    registry: RegistryLifecycleRow;
    metadata: ScaffoldReadinessEvaluation;
    scaffold: ScaffoldReadinessEvaluation;
    requireGeneratableFlag: boolean;
  }): ScaffoldReadinessEvaluation {
    const blockers = [...input.metadata.blockers, ...input.scaffold.blockers];
    const missing = [...input.metadata.missing, ...input.scaffold.missing];
    const warnings = [...input.metadata.warnings, ...input.scaffold.warnings];

    if (input.requireGeneratableFlag) {
      if (!this.isPlayable(input.registry)) {
        blockers.push('Diagnosis must be playable before Case generation');
        missing.push('playable diagnosis');
      }
      if (!input.registry.isGeneratable) {
        blockers.push(
          'Diagnosis must be marked generatable before Case generation',
        );
        missing.push('isGeneratable');
      }
    }

    return this.scaffoldEvaluation({
      stage: input.stage,
      ready: blockers.length === 0,
      blockers,
      warnings,
      missing,
      nextAction: blockers.length ? input.scaffold.nextAction : null,
      summary:
        blockers.length === 0
          ? input.stage === 'CASE_GENERATION_READY'
            ? 'Clinical Case generation is ready'
            : 'Education generation is ready'
          : input.stage === 'CASE_GENERATION_READY'
            ? 'Clinical Case generation is blocked until the educational scaffold is complete'
            : 'Education generation is blocked until the educational scaffold is complete',
    });
  }

  private approvedScaffoldRules(registry: RegistryLifecycleRow) {
    return (registry.teachingRules ?? []).filter(
      (rule) =>
        this.isGovernedApprovedTeachingRule(rule) &&
        (!rule.category || SCAFFOLD_RULE_CATEGORIES.has(rule.category)),
    );
  }

  private isGovernedApprovedTeachingRule(
    rule: RegistryLifecycleRow['teachingRules'][number],
  ): boolean {
    if (
      !APPROVED_RULE_STATUSES.has(rule.status) ||
      rule.status === 'DEPRECATED' ||
      rule.status === 'REJECTED' ||
      rule.status === 'NEEDS_REVIEW' ||
      !rule.currentRevisionId ||
      !rule.currentRevision ||
      rule.currentRevision.id !== rule.currentRevisionId ||
      rule.currentRevision.teachingRuleId !== rule.id
    ) {
      return false;
    }

    const computedHash = buildDiagnosisTeachingRuleMaterialHash(
      rule.currentRevision,
    );
    if (computedHash !== rule.currentRevision.materialHash) {
      return false;
    }

    return Boolean(this.exactTeachingRuleApprovalDecision(rule));
  }

  private authoritativeBriefMaterial(
    registry: RegistryLifecycleRow,
  ): AuthoritativeScaffoldEditorialBrief | null {
    const brief = registry.editorialBrief;
    if (!brief) {
      return null;
    }
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);
    const approvalDecision = this.exactBriefApprovalDecision(
      brief,
      materialHash,
    );
    if (!approvalDecision?.id) {
      return null;
    }
    return {
      id: brief.id,
      version: brief.version,
      materialHash,
      approvalDecisionId: approvalDecision.id,
      summary: brief.summary,
      learningGoals: brief.learningGoals,
      requiredTeachingRuleIds: brief.requiredTeachingRuleIds,
      requiredMimicIds: brief.requiredMimicIds,
      requiredPitfalls: brief.requiredPitfalls,
      keyInvestigations: brief.keyInvestigations,
      managementAnchors: brief.managementAnchors,
      difficultyGuidance: brief.difficultyGuidance,
      caseGenerationGuidance: brief.caseGenerationGuidance,
      educationGuidance: brief.educationGuidance,
      graphGuidance: brief.graphGuidance,
    };
  }

  private authoritativeTeachingRuleMaterial(
    rule: RegistryLifecycleRow['teachingRules'][number],
  ): AuthoritativeScaffoldTeachingRule | null {
    const currentRevision = rule.currentRevision;
    const approvalDecision = this.exactTeachingRuleApprovalDecision(rule);
    if (!currentRevision || !approvalDecision?.id) {
      return null;
    }

    return {
      ruleId: rule.id,
      stableKey: rule.stableKey ?? null,
      revisionId: currentRevision.id,
      revisionNumber: currentRevision.revisionNumber ?? null,
      materialHash: currentRevision.materialHash,
      approvalDecisionId: approvalDecision.id,
      title: currentRevision.title,
      category: currentRevision.category,
      importance: currentRevision.importance,
      rationale: currentRevision.rationale,
      acceptableManifestations: currentRevision.acceptableManifestations,
      requiredDifferentials: currentRevision.requiredDifferentials,
      expectedEvidence: currentRevision.expectedEvidence,
      difficultyHints: currentRevision.difficultyHints,
      sourceConcepts: currentRevision.sourceConcepts,
      avoidTooEarly: currentRevision.avoidTooEarly,
      appliesToEducation: currentRevision.appliesToEducation,
      appliesToCaseGeneration: currentRevision.appliesToCaseGeneration,
      appliesToGraph: currentRevision.appliesToGraph,
      source: currentRevision.source,
    };
  }

  private exactBriefApprovalDecision(
    brief: NonNullable<RegistryLifecycleRow['editorialBrief']>,
    materialHash: string,
  ) {
    return (brief.reviewDecisions ?? []).find(
      (decision) =>
        decision.decision === 'APPROVE' &&
        decision.briefVersion === brief.version &&
        decision.materialHashAtDecision === materialHash,
    );
  }

  private exactTeachingRuleApprovalDecision(
    rule: RegistryLifecycleRow['teachingRules'][number],
  ) {
    return rule.currentRevision?.reviewDecisions.find(
      (decision) =>
        decision.decision === 'APPROVE' &&
        decision.materialHashAtDecision === rule.currentRevision?.materialHash,
    );
  }

  private nextScaffoldAction(input: {
    registry: RegistryLifecycleRow;
    approvedBrief: boolean;
    rules: RegistryLifecycleRow['teachingRules'];
    blockers: string[];
  }): string | null {
    if (!input.blockers.length) {
      return null;
    }
    if (!input.registry.editorialBrief) {
      return 'Generate Editorial Brief';
    }
    if (!input.approvedBrief) {
      return 'Review Editorial Brief';
    }
    if (!input.rules.length) {
      return 'Generate Teaching Rule Candidates';
    }
    return 'Review Teaching Rules';
  }

  private scaffoldEvaluation(input: {
    stage: ScaffoldReadinessStage;
    ready: boolean;
    blockers: string[];
    blockerDetails?: ScaffoldAuthorityBlocker[];
    warnings: string[];
    missing: string[];
    nextAction: string | null;
    summary: string;
  }): ScaffoldReadinessEvaluation {
    return {
      stage: input.stage,
      ready: input.ready,
      blockers: this.unique(input.blockers),
      blockerDetails: input.blockerDetails,
      warnings: this.unique(input.warnings),
      missing: this.unique(input.missing),
      nextAction: input.nextAction,
      summary: input.summary,
    };
  }

  private blockedMessage(
    action: string,
    readiness: ScaffoldReadinessEvaluation,
  ) {
    return {
      code: readiness.stage,
      message: `${action} is blocked because the educational scaffold is incomplete.`,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      missing: readiness.missing,
      nextRecommendedAction: readiness.nextAction,
    };
  }

  private isActive(registry: {
    status: DiagnosisRegistryStatus;
    active: boolean;
  }): boolean {
    return (
      registry.status === DiagnosisRegistryStatus.ACTIVE && registry.active
    );
  }

  private evaluation(
    blockers: string[],
    warnings: string[],
    readinessScore: number,
  ): LifecycleEvaluation {
    return {
      allowed: blockers.length === 0,
      blockers: this.unique(blockers),
      warnings: this.unique(warnings),
      readinessScore: Math.max(0, Math.min(100, Math.round(readinessScore))),
    };
  }

  private buildRecommendations(input: {
    activation: LifecycleEvaluation;
    dictionaryActivation: LifecycleEvaluation;
    playability: LifecycleEvaluation;
    generatability: LifecycleEvaluation;
    registry: RegistryLifecycleRow;
  }): string[] {
    const recommendations: string[] = [];

    if (!input.activation.allowed) {
      recommendations.push(
        'Resolve activation blockers before enabling registry visibility',
      );
    }

    if (
      !input.dictionaryActivation.allowed &&
      !this.isDictionaryVisible(input.registry)
    ) {
      recommendations.push(
        'Complete dictionary activation metadata before gameplay visibility',
      );
    }

    if (!input.playability.allowed) {
      recommendations.push(
        'Prepare at least one usable case before marking playable',
      );
    }

    if (!input.generatability.allowed) {
      recommendations.push(
        'Approve generation brief and teaching rules before enabling generation',
      );
    }

    if (!input.registry.isPlayable && input.playability.allowed) {
      recommendations.push('This diagnosis is ready to be marked playable');
    }

    if (!input.registry.isGeneratable && input.generatability.allowed) {
      recommendations.push('This diagnosis is ready to be marked generatable');
    }

    return this.unique(recommendations);
  }

  private unique(values: string[]): string[] {
    return Array.from(new Set(values.filter((value) => value.trim())));
  }

  private uniqueBlockers(
    blockers: ScaffoldAuthorityBlocker[],
  ): ScaffoldAuthorityBlocker[] {
    const seen = new Set<string>();
    return blockers.filter((blocker) => {
      const key = `${blocker.code}:${blocker.artifactType}:${blocker.artifactId ?? ''}:${blocker.reason}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private metadataBlockerCode(value: string): string {
    switch (value) {
      case 'canonicalName':
        return 'METADATA_CANONICAL_NAME_MISSING';
      case 'displayLabel':
        return 'METADATA_DISPLAY_LABEL_MISSING';
      case 'canonicalNormalized':
        return 'METADATA_CANONICAL_NORMALIZED_MISSING';
      case 'active diagnosis':
        return 'METADATA_ACTIVE_DIAGNOSIS_REQUIRED';
      case 'specialty':
        return 'METADATA_SPECIALTY_MISSING';
      case 'category or bodySystem':
        return 'METADATA_CATEGORY_OR_BODY_SYSTEM_MISSING';
      default:
        return 'METADATA_INCOMPLETE';
    }
  }

  private stringArray(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }

  private objectArray(value: unknown): Array<Record<string, unknown>> {
    return Array.isArray(value)
      ? value.filter(
          (item): item is Record<string, unknown> =>
            typeof item === 'object' && item !== null && !Array.isArray(item),
        )
      : [];
  }

  private toLifecycleStateSnapshot(
    row: LifecycleStateSnapshot,
  ): LifecycleStateSnapshot {
    return {
      status: row.status,
      active: row.active,
      isPlayable: row.isPlayable,
      isGeneratable: row.isGeneratable,
      onboardingStatus: row.onboardingStatus,
    };
  }
}
