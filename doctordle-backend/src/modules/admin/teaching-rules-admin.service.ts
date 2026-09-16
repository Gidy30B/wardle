import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  GenerationPurpose,
  Prisma,
  type DiagnosisTeachingRule,
  type DiagnosisTeachingRuleRevision,
  type DiagnosisTeachingRuleRevisionReviewDecision,
} from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import { DiagnosisCurriculumProviderService } from '../education/diagnosis-curriculum-provider.service';
import { DiagnosisTeachingRuleSeedService } from '../education/diagnosis-teaching-rule-seed.service';
import {
  DiagnosisEditorialBriefService,
  type EditorialBriefContext,
} from '../education/diagnosis-editorial-brief.service';
import { buildDiagnosisEditorialBriefMaterialHash } from '../education/diagnosis-editorial-brief-material';
import { DiagnosisRegistryLifecyclePolicyService } from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';
import {
  ReasoningPathService,
  type EducationalReasoningGenerationContext,
} from './reasoning-path.service';
import { ReasoningDraftValidationService } from './reasoning-draft-validation.service';
import { DiagnosisTeachingRuleGenerationService } from './diagnosis-teaching-rule-generation.service';
import {
  buildDiagnosisTeachingRuleMaterialHash,
  type DiagnosisTeachingRuleMaterial,
} from './diagnosis-teaching-rule-material';

const VALID_CATEGORIES = [
  'differential_concept',
  'finding_concept',
  'exam_mechanism',
  'investigation_concept',
  'pitfall_concept',
  'management_concept',
  'recall_concept',
] as const;

const VALID_IMPORTANCE = ['critical', 'high', 'supporting'] as const;
const VALID_STATUSES = [
  'CANDIDATE',
  'NEEDS_REVIEW',
  'APPROVED',
  'ACTIVE',
  'DEPRECATED',
  'REJECTED',
] as const;
const VALID_SOURCES = [
  'LEGACY_SEED',
  'EDITOR_CREATED',
  'LEARNED_FROM_REVISION',
  'GENERATED',
  'GRAPH_DERIVED',
] as const;
const REVIEW_ACTION_TO_DECISION = {
  approve: 'APPROVE',
  reject: 'REJECT',
  needs_review: 'REQUEST_CHANGES',
  request_changes: 'REQUEST_CHANGES',
} as const;

const REVIEW_DECISION_TO_STATUS = {
  APPROVE: 'APPROVED',
  REJECT: 'REJECTED',
  REQUEST_CHANGES: 'NEEDS_REVIEW',
} as const;

type TeachingRuleWritePayload = {
  stableKey?: unknown;
  title?: unknown;
  category?: unknown;
  importance?: unknown;
  rationale?: unknown;
  acceptableManifestations?: unknown;
  requiredDifferentials?: unknown;
  expectedEvidence?: unknown;
  difficultyHints?: unknown;
  sourceConcepts?: unknown;
  avoidTooEarly?: unknown;
  appliesToEducation?: unknown;
  appliesToCaseGeneration?: unknown;
  appliesToGraph?: unknown;
  status?: unknown;
  source?: unknown;
  expectedVersion?: unknown;
  expectedCurrentRevisionId?: unknown;
  currentRevisionId?: unknown;
};

type TeachingRuleWithRevision = DiagnosisTeachingRule & {
  currentRevision?: DiagnosisTeachingRuleRevision | null;
  revisions?: DiagnosisTeachingRuleRevision[];
  reviewDecisions?: DiagnosisTeachingRuleRevisionReviewDecision[];
};

type TeachingRuleReviewPayload = {
  action?: unknown;
  expectedVersion?: unknown;
  expectedRevisionId?: unknown;
  idempotencyKey?: unknown;
  rationale?: unknown;
  comment?: unknown;
};

const MATERIAL_FIELDS = new Set<keyof TeachingRuleWritePayload>([
  'title',
  'category',
  'importance',
  'rationale',
  'acceptableManifestations',
  'requiredDifferentials',
  'expectedEvidence',
  'difficultyHints',
  'sourceConcepts',
  'avoidTooEarly',
  'appliesToEducation',
  'appliesToCaseGeneration',
  'appliesToGraph',
  'source',
]);

const REVISION_INCLUDE = {
  currentRevision: true,
  revisions: { orderBy: { revisionNumber: 'asc' as const } },
  reviewDecisions: { orderBy: { occurredAt: 'desc' as const } },
} satisfies Prisma.DiagnosisTeachingRuleInclude;

@Injectable()
export class TeachingRulesAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly curriculumProvider: DiagnosisCurriculumProviderService,
    private readonly teachingRuleSeedService: DiagnosisTeachingRuleSeedService,
    private readonly reasoningPathService?: ReasoningPathService,
    private readonly reasoningDraftValidationService?: ReasoningDraftValidationService,
    private readonly diagnosisEditorialBriefService?: DiagnosisEditorialBriefService,
    private readonly teachingRuleGenerationService?: DiagnosisTeachingRuleGenerationService,
    private readonly lifecyclePolicy: DiagnosisRegistryLifecyclePolicyService = new DiagnosisRegistryLifecyclePolicyService(
      prisma,
    ),
  ) {}

  async listRules(diagnosisRegistryId: string) {
    const diagnosis = await this.requireDiagnosis(diagnosisRegistryId);
    const rules = await this.prisma.diagnosisTeachingRule.findMany({
      where: { diagnosisRegistryId },
      orderBy: [{ status: 'asc' }, { category: 'asc' }, { stableKey: 'asc' }],
      include: REVISION_INCLUDE,
    });

    return {
      diagnosisRegistryId,
      diagnosisName: diagnosis.displayLabel || diagnosis.canonicalName,
      rules: rules.map((rule) => this.toDto(rule)),
    };
  }

  async createRule(
    diagnosisRegistryId: string,
    payload: TeachingRuleWritePayload,
    createdByUserId?: string,
  ) {
    await this.requireDiagnosis(diagnosisRegistryId);
    const data = this.toCreateInput(diagnosisRegistryId, payload);

    try {
      const rule = await this.prisma.$transaction(async (tx) => {
        const created = await tx.diagnosisTeachingRule.create({ data });
        return this.createRevisionedProjection(tx, created, {
          captureReason: 'INITIAL_CREATE',
          createdByUserId,
        });
      });
      return this.toDto(rule);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException(
          'A teaching rule with this stableKey already exists for this diagnosis',
        );
      }
      throw error;
    }
  }

  async updateRule(
    ruleId: string,
    payload: TeachingRuleWritePayload,
    createdByUserId?: string,
  ) {
    const currentRule = await this.requireRule(ruleId);
    const data = this.toUpdateInput(payload);
    if (!Object.keys(data).length) {
      throw new BadRequestException(
        'No supported teaching rule fields provided',
      );
    }
    const hasMaterialChange = this.hasMaterialChange(payload);

    try {
      const rule = hasMaterialChange
        ? await this.updateMaterialRevision(
            ruleId,
            currentRule,
            data,
            payload,
            createdByUserId,
          )
        : await this.prisma.diagnosisTeachingRule.update({
            where: { id: ruleId },
            data,
            include: REVISION_INCLUDE,
          });
      return this.toDto(rule);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException(
          'A teaching rule with this stableKey already exists for this diagnosis',
        );
      }
      throw error;
    }
  }

  async reviewRule(
    ruleId: string,
    payload: TeachingRuleReviewPayload,
    actorUserId?: string,
  ) {
    const action = payload?.action;
    if (action === 'activate') {
      return this.activateRule(ruleId, payload, actorUserId);
    }
    if (
      typeof action !== 'string' ||
      !(action in REVIEW_ACTION_TO_DECISION)
    ) {
      throw new BadRequestException('Invalid teaching rule review action');
    }
    const decision =
      REVIEW_ACTION_TO_DECISION[
        action as keyof typeof REVIEW_ACTION_TO_DECISION
      ];
    const idempotencyKey = this.requiredString(
      payload?.idempotencyKey,
      'idempotencyKey',
    );
    const rationale =
      this.optionalString(payload?.rationale) ??
      this.optionalString(payload?.comment);
    if (decision !== 'APPROVE' && !rationale) {
      throw new BadRequestException(
        'rationale is required when requesting changes or rejecting a Teaching Rule revision',
      );
    }

    const existing =
      await this.prisma.diagnosisTeachingRuleRevisionReviewDecision.findUnique({
        where: { idempotencyKey },
      });
    if (existing) {
      return this.handleReviewIdempotency({
        existing,
        ruleId,
        payload,
        decision,
        rationale,
      });
    }

    const rule = await this.requireRule(ruleId);
    this.assertReviewSourceState(rule);
    const currentRevision = this.assertReviewExpectedState(rule, payload);
    const materialHash = buildDiagnosisTeachingRuleMaterialHash(
      this.toMaterial(currentRevision),
    );
    if (currentRevision.materialHash !== materialHash) {
      throw new ConflictException({
        code: 'TEACHING_RULE_REVISION_HASH_MISMATCH',
        message:
          'The Teaching Rule revision material hash no longer matches its governed material.',
      });
    }

    try {
      const reviewed = await this.prisma.$transaction(async (tx) => {
        await tx.diagnosisTeachingRuleRevisionReviewDecision.create({
          data: {
            teachingRuleId: rule.id,
            teachingRuleRevisionId: currentRevision.id,
            revisionNumber: currentRevision.revisionNumber,
            materialHashAtDecision: currentRevision.materialHash,
            decision,
            actorUserId: actorUserId ?? null,
            rationale: rationale ?? null,
            idempotencyKey,
          },
        });
        return tx.diagnosisTeachingRule.update({
          where: { id: ruleId },
          data: { status: REVIEW_DECISION_TO_STATUS[decision] },
          include: REVISION_INCLUDE,
        });
      });
      return this.toDto(reviewed);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'TEACHING_RULE_REVISION_ALREADY_REVIEWED',
          message:
            'This Teaching Rule revision already has a governed review decision.',
        });
      }
      throw error;
    }
  }

  async activateRule(
    ruleId: string,
    payload: TeachingRuleReviewPayload,
    actorUserId?: string,
  ) {
    const rule = await this.requireRule(ruleId);
    const currentRevision = this.assertReviewExpectedState(rule, payload);
    const approval = this.currentApprovalDecision(rule, currentRevision.id);
    if (!approval) {
      throw new ConflictException({
        code: 'TEACHING_RULE_ACTIVATION_REQUIRES_CURRENT_REVISION_APPROVAL',
        message:
          'A Teaching Rule can only be activated after its exact current revision has governed approval.',
      });
    }
    if (approval.actorUserId === actorUserId) {
      // The actor is intentionally not authority here; activation is an
      // operational projection after exact revision approval.
    }
    const updated = await this.prisma.diagnosisTeachingRule.update({
      where: { id: ruleId },
      data: { status: 'ACTIVE' },
      include: REVISION_INCLUDE,
    });
    return this.toDto(updated);
  }

  async captureLegacyCurrentRevision(ruleId: string, createdByUserId?: string) {
    const rule = await this.requireRule(ruleId);
    if (rule.currentRevisionId) {
      return this.toDto(rule);
    }

    const captured = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.diagnosisTeachingRule.findUnique({
        where: { id: ruleId },
      });
      if (!locked) {
        throw new NotFoundException('Teaching rule not found');
      }
      if (locked.currentRevisionId) {
        return tx.diagnosisTeachingRule.findUniqueOrThrow({
          where: { id: ruleId },
          include: REVISION_INCLUDE,
        });
      }

      return this.createRevisionedProjection(tx, locked, {
        revisionNumber: this.initialLegacyRevisionNumber(locked.version),
        captureReason: 'LEGACY_CURRENT_STATE_CAPTURE',
        createdByUserId,
      });
    });

    return this.toDto(captured);
  }

  async generateCandidateRules(diagnosisRegistryId: string) {
    await this.lifecyclePolicy.assertTeachingRuleGenerationReady(
      diagnosisRegistryId,
    );
    const approvedBrief =
      await this.getApprovedBriefContext(diagnosisRegistryId);
    if (!approvedBrief) {
      throw new BadRequestException({
        code: 'BRIEF_NOT_APPROVED',
        message:
          'Teaching Rule generation is blocked until the Editorial Brief is approved or active.',
        missing: ['approved Editorial Brief'],
        nextRecommendedAction: 'Review Editorial Brief',
      });
    }

    const reasoningContext =
      await this.reasoningPathService?.buildEducationalGenerationContext({
        diagnosisRegistryId,
        purpose: GenerationPurpose.TEACHING_RULE_GENERATION,
      });
    const generator =
      this.teachingRuleGenerationService ??
      new DiagnosisTeachingRuleGenerationService(this.prisma);
    const generation = await generator.generate({
      diagnosisRegistryId,
      approvedBrief,
      reasoningContext: reasoningContext?.constrained
        ? reasoningContext
        : undefined,
    });
    await this.assertBriefStillCurrent(diagnosisRegistryId, approvedBrief);
    const created: DiagnosisTeachingRule[] = [];
    const seenInBatch = new Set<string>();
    let duplicatesSkipped = 0;

    for (const candidate of generation.candidates) {
      const dedupeKey = this.candidateDedupeKey(candidate);
      if (seenInBatch.has(dedupeKey)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenInBatch.add(dedupeKey);
      const duplicate = await this.prisma.diagnosisTeachingRule.findFirst({
        where: {
          diagnosisRegistryId,
          OR: [
            { stableKey: candidate.stableKey },
            {
              title: {
                equals: candidate.title,
                mode: 'insensitive',
              },
            },
            {
              AND: [
                { category: candidate.category },
                {
                  title: {
                    equals: candidate.title,
                    mode: 'insensitive',
                  },
                },
              ],
            },
          ],
        },
      });
      if (duplicate) {
        duplicatesSkipped += 1;
        continue;
      }

      const revisioned = await this.prisma.$transaction(async (tx) => {
        const rule = await tx.diagnosisTeachingRule.create({
          data: {
            diagnosisRegistry: { connect: { id: diagnosisRegistryId } },
            ...candidate,
          },
        });
        return this.createRevisionedProjection(tx, rule, {
          captureReason: 'AI_GENERATED_CANDIDATE',
        });
      });
      created.push(revisioned);
      await this.reasoningDraftValidationService?.runAfterGeneration({
        artifactType: 'TEACHING_RULE',
        artifactId: revisioned.id,
      });
    }

    await generator.recordSuccessfulAudit({
      diagnosisRegistryId,
      candidateIds: created.map((rule) => rule.id),
      result: generation,
    });

    return {
      diagnosisRegistryId,
      generatedCount: created.length,
      duplicatesSkipped,
      validation: generation.validation,
      provenance: generation.provenance,
      generationMetadata: {
        generatedBecause: {
          provider: generation.provenance.provider,
          model: generation.provenance.model,
          contextHash: generation.provenance.contextHash,
          editorialBriefId: generation.provenance.editorialBriefId,
          editorialBriefVersion: generation.provenance.editorialBriefVersion,
          validationStatus: generation.validation.status,
          warnings: generation.validation.warnings,
          coverage: generation.validation.coverage,
        },
      },
      rules: created.map((rule) => this.toDto(rule)),
    };
  }

  async seedLegacyRulesForDiagnosis(diagnosisRegistryId: string) {
    return this.teachingRuleSeedService.seedLegacyTeachingRulesForDiagnosis(
      diagnosisRegistryId,
    );
  }

  async validateTeachingUnitIds(
    diagnosisRegistryId: string,
    teachingUnitIds: string[],
  ) {
    if (!teachingUnitIds.length) {
      return;
    }

    const registry = await this.requireDiagnosis(diagnosisRegistryId);
    const rules = await this.curriculumProvider.getRules({
      id: registry.id,
      canonicalName: registry.canonicalName,
      displayLabel: registry.displayLabel,
      aliases: registry.aliases,
      specialty: registry.specialty,
      category: registry.category,
      bodySystem: registry.bodySystem,
      clinicalSetting: registry.clinicalSetting,
      difficultyBand: registry.difficultyBand,
    });
    const allowed = new Set(rules?.teachingUnits.map((unit) => unit.id) ?? []);
    const invalid = teachingUnitIds.filter((id) => !allowed.has(id));
    if (invalid.length) {
      throw new BadRequestException(
        `Invalid teachingUnitIds for diagnosis: ${invalid.join(', ')}`,
      );
    }
  }

  private async requireDiagnosis(diagnosisRegistryId: string) {
    const diagnosis = await this.prisma.diagnosisRegistry.findUnique({
      where: { id: diagnosisRegistryId },
      select: {
        id: true,
        canonicalName: true,
        displayLabel: true,
        specialty: true,
        category: true,
        bodySystem: true,
        clinicalSetting: true,
        difficultyBand: true,
        aliases: {
          where: { active: true },
          select: { term: true },
        },
      },
    });

    if (!diagnosis) {
      throw new NotFoundException('Diagnosis registry entry not found');
    }

    return diagnosis;
  }

  private async requireRule(ruleId: string) {
    const rule = await this.prisma.diagnosisTeachingRule.findUnique({
      where: { id: ruleId },
      include: REVISION_INCLUDE,
    });
    if (!rule) {
      throw new NotFoundException('Teaching rule not found');
    }
    return rule;
  }

  private toCreateInput(
    diagnosisRegistryId: string,
    payload: TeachingRuleWritePayload,
  ): Prisma.DiagnosisTeachingRuleCreateInput {
    return {
      diagnosisRegistry: { connect: { id: diagnosisRegistryId } },
      stableKey: this.stableKey(payload.stableKey),
      title: this.requiredString(payload.title, 'title'),
      category: this.enumValue(payload.category, VALID_CATEGORIES, 'category'),
      importance: this.enumValue(
        payload.importance,
        VALID_IMPORTANCE,
        'importance',
      ),
      rationale: this.optionalString(payload.rationale),
      acceptableManifestations: this.jsonArray(
        payload.acceptableManifestations,
      ),
      requiredDifferentials: this.jsonArray(payload.requiredDifferentials),
      expectedEvidence: this.jsonObject(payload.expectedEvidence),
      difficultyHints: this.jsonObject(payload.difficultyHints),
      sourceConcepts: this.jsonArray(payload.sourceConcepts),
      avoidTooEarly: this.optionalBoolean(payload.avoidTooEarly, false),
      appliesToEducation: this.optionalBoolean(
        payload.appliesToEducation,
        true,
      ),
      appliesToCaseGeneration: this.optionalBoolean(
        payload.appliesToCaseGeneration,
        true,
      ),
      appliesToGraph: this.optionalBoolean(payload.appliesToGraph, false),
      status: payload.status
        ? this.nonApprovalStatus(payload.status, 'status')
        : 'NEEDS_REVIEW',
      source: payload.source
        ? this.enumValue(payload.source, VALID_SOURCES, 'source')
        : 'EDITOR_CREATED',
    };
  }

  private toUpdateInput(
    payload: TeachingRuleWritePayload,
  ): Prisma.DiagnosisTeachingRuleUpdateInput {
    const data: Prisma.DiagnosisTeachingRuleUpdateInput = {};
    if (payload.stableKey !== undefined)
      data.stableKey = this.stableKey(payload.stableKey);
    if (payload.title !== undefined)
      data.title = this.requiredString(payload.title, 'title');
    if (payload.category !== undefined)
      data.category = this.enumValue(
        payload.category,
        VALID_CATEGORIES,
        'category',
      );
    if (payload.importance !== undefined)
      data.importance = this.enumValue(
        payload.importance,
        VALID_IMPORTANCE,
        'importance',
      );
    if (payload.rationale !== undefined)
      data.rationale = this.optionalString(payload.rationale);
    if (payload.acceptableManifestations !== undefined)
      data.acceptableManifestations = this.jsonArray(
        payload.acceptableManifestations,
      );
    if (payload.requiredDifferentials !== undefined)
      data.requiredDifferentials = this.jsonArray(
        payload.requiredDifferentials,
      );
    if (payload.expectedEvidence !== undefined)
      data.expectedEvidence = this.jsonObject(payload.expectedEvidence);
    if (payload.difficultyHints !== undefined)
      data.difficultyHints = this.jsonObject(payload.difficultyHints);
    if (payload.sourceConcepts !== undefined)
      data.sourceConcepts = this.jsonArray(payload.sourceConcepts);
    if (payload.avoidTooEarly !== undefined)
      data.avoidTooEarly = this.optionalBoolean(payload.avoidTooEarly, false);
    if (payload.appliesToEducation !== undefined)
      data.appliesToEducation = this.optionalBoolean(
        payload.appliesToEducation,
        true,
      );
    if (payload.appliesToCaseGeneration !== undefined)
      data.appliesToCaseGeneration = this.optionalBoolean(
        payload.appliesToCaseGeneration,
        true,
      );
    if (payload.appliesToGraph !== undefined)
      data.appliesToGraph = this.optionalBoolean(payload.appliesToGraph, false);
    if (payload.status !== undefined)
      data.status = this.nonApprovalStatus(payload.status, 'status');
    if (payload.source !== undefined)
      data.source = this.enumValue(payload.source, VALID_SOURCES, 'source');
    return data;
  }

  private async updateMaterialRevision(
    ruleId: string,
    currentRule: TeachingRuleWithRevision,
    data: Prisma.DiagnosisTeachingRuleUpdateInput,
    payload: TeachingRuleWritePayload,
    createdByUserId?: string,
  ) {
    this.assertExpectedRevisionState(currentRule, payload);
    const nextRevisionNumber = currentRule.version + 1;

    return this.prisma.$transaction(async (tx) => {
      const materialProjection = await tx.diagnosisTeachingRule.update({
        where: { id: ruleId },
        data: {
          ...data,
          status: 'NEEDS_REVIEW',
          version: nextRevisionNumber,
        },
      });

      return this.createRevisionedProjection(tx, materialProjection, {
        revisionNumber: nextRevisionNumber,
        baseRevisionId: currentRule.currentRevisionId,
        captureReason: 'MATERIAL_CHANGE',
        createdByUserId,
      });
    });
  }

  private async createRevisionedProjection(
    tx: Prisma.TransactionClient,
    rule: DiagnosisTeachingRule,
    input: {
      revisionNumber?: number;
      baseRevisionId?: string | null;
      captureReason: string;
      createdByUserId?: string | null;
    },
  ): Promise<TeachingRuleWithRevision> {
    const revisionNumber = input.revisionNumber ?? rule.version;
    const revision = await tx.diagnosisTeachingRuleRevision.upsert({
      where: {
        teachingRuleId_revisionNumber: {
          teachingRuleId: rule.id,
          revisionNumber,
        },
      },
      create: {
        teachingRuleId: rule.id,
        revisionNumber,
        baseRevisionId: input.baseRevisionId ?? null,
        ...this.toRevisionMaterialCreateInput(rule),
        materialHash: buildDiagnosisTeachingRuleMaterialHash(
          this.toMaterial(rule),
        ),
        provenance: this.toRevisionProvenance(rule),
        captureReason: input.captureReason,
        createdByUserId: input.createdByUserId ?? null,
      },
      update: {},
    });

    return tx.diagnosisTeachingRule.update({
      where: { id: rule.id },
      data: {
        currentRevisionId: revision.id,
        version: revision.revisionNumber,
      },
      include: REVISION_INCLUDE,
    });
  }

  private assertExpectedRevisionState(
    currentRule: TeachingRuleWithRevision,
    payload: TeachingRuleWritePayload,
  ) {
    if (!currentRule.currentRevisionId) {
      throw new ConflictException({
        code: 'LEGACY_TEACHING_RULE_REQUIRES_REVISION_CAPTURE',
        message:
          'Capture the current legacy Teaching Rule material as a revision before editing governed content.',
      });
    }

    const expectedVersion = this.optionalInteger(payload.expectedVersion);
    if (expectedVersion !== currentRule.version) {
      throw new ConflictException({
        code: 'STALE_TEACHING_RULE_VERSION',
        message: `Stale Teaching Rule update: expected version ${expectedVersion ?? 'missing'}, current version ${currentRule.version}`,
      });
    }

    const expectedRevisionId =
      this.optionalString(payload.expectedCurrentRevisionId) ??
      this.optionalString(payload.currentRevisionId);
    if (expectedRevisionId !== currentRule.currentRevisionId) {
      throw new ConflictException({
        code: 'STALE_TEACHING_RULE_REVISION',
        message:
          'Teaching Rule revision changed since this view was loaded. Refresh before continuing.',
      });
    }
  }

  private assertReviewSourceState(currentRule: TeachingRuleWithRevision) {
    if (!['CANDIDATE', 'NEEDS_REVIEW'].includes(currentRule.status)) {
      throw new ConflictException({
        code: 'TEACHING_RULE_REVIEW_STATE_NOT_ALLOWED',
        message:
          'Teaching Rule review is only allowed for candidate or review-needed current material.',
      });
    }
  }

  private assertReviewExpectedState(
    currentRule: TeachingRuleWithRevision,
    payload: TeachingRuleReviewPayload,
  ): DiagnosisTeachingRuleRevision {
    if (!currentRule.currentRevisionId || !currentRule.currentRevision) {
      throw new ConflictException({
        code: 'TEACHING_RULE_REVIEW_REQUIRES_CURRENT_REVISION',
        message:
          'Teaching Rule review requires an immutable current revision.',
      });
    }

    const expectedVersion = this.optionalInteger(payload.expectedVersion);
    if (expectedVersion !== currentRule.version) {
      throw new ConflictException({
        code: 'STALE_TEACHING_RULE_VERSION',
        message: `Stale Teaching Rule review: expected version ${expectedVersion ?? 'missing'}, current version ${currentRule.version}`,
      });
    }

    const expectedRevisionId = this.optionalString(payload.expectedRevisionId);
    if (expectedRevisionId !== currentRule.currentRevisionId) {
      throw new ConflictException({
        code: 'STALE_TEACHING_RULE_REVISION',
        message:
          'Teaching Rule revision changed since this view was loaded. Refresh before reviewing.',
      });
    }

    if (currentRule.currentRevision.teachingRuleId !== currentRule.id) {
      throw new ConflictException({
        code: 'TEACHING_RULE_REVISION_OWNERSHIP_MISMATCH',
        message:
          'Current Teaching Rule revision does not belong to the Teaching Rule being reviewed.',
      });
    }

    return currentRule.currentRevision;
  }

  private async handleReviewIdempotency(input: {
    existing: DiagnosisTeachingRuleRevisionReviewDecision;
    ruleId: string;
    payload: TeachingRuleReviewPayload;
    decision: DiagnosisTeachingRuleRevisionReviewDecision['decision'];
    rationale?: string | null;
  }) {
    const expectedVersion = this.optionalInteger(input.payload.expectedVersion);
    const expectedRevisionId = this.optionalString(
      input.payload.expectedRevisionId,
    );
    const sameCommand =
      input.existing.teachingRuleId === input.ruleId &&
      input.existing.teachingRuleRevisionId === expectedRevisionId &&
      input.existing.decision === input.decision &&
      (input.existing.rationale ?? null) === (input.rationale ?? null);
    if (!sameCommand) {
      throw new ConflictException({
        code: 'TEACHING_RULE_REVIEW_IDEMPOTENCY_CONFLICT',
        message:
          'The supplied idempotencyKey was already used for a different Teaching Rule review command.',
      });
    }

    const rule = await this.requireRule(input.ruleId);
    if (
      rule.version !== expectedVersion ||
      rule.currentRevisionId !== expectedRevisionId
    ) {
      throw new ConflictException({
        code: 'STALE_TEACHING_RULE_REVIEW_IDEMPOTENCY_STATE',
        message:
          'The idempotent Teaching Rule review command no longer matches the current rule state.',
      });
    }
    return this.toDto(rule);
  }

  private currentApprovalDecision(
    rule: TeachingRuleWithRevision,
    currentRevisionId: string,
  ) {
    const currentRevision = rule.currentRevision;
    if (!currentRevision) {
      return null;
    }
    const computedHash = buildDiagnosisTeachingRuleMaterialHash(
      this.toMaterial(currentRevision),
    );
    return (
      rule.reviewDecisions?.find(
        (decision) =>
          decision.teachingRuleId === rule.id &&
          decision.teachingRuleRevisionId === currentRevisionId &&
          decision.decision === 'APPROVE' &&
          decision.materialHashAtDecision === currentRevision.materialHash &&
          currentRevision.materialHash === computedHash,
      ) ?? null
    );
  }

  private hasMaterialChange(payload: TeachingRuleWritePayload): boolean {
    return Object.keys(payload).some((key) =>
      MATERIAL_FIELDS.has(key as keyof TeachingRuleWritePayload),
    );
  }

  private toRevisionMaterialCreateInput(
    rule: DiagnosisTeachingRule,
  ): Pick<
    Prisma.DiagnosisTeachingRuleRevisionCreateInput,
    | 'title'
    | 'category'
    | 'importance'
    | 'rationale'
    | 'acceptableManifestations'
    | 'requiredDifferentials'
    | 'expectedEvidence'
    | 'difficultyHints'
    | 'sourceConcepts'
    | 'avoidTooEarly'
    | 'appliesToEducation'
    | 'appliesToCaseGeneration'
    | 'appliesToGraph'
    | 'source'
  > {
    return {
      title: rule.title,
      category: rule.category,
      importance: rule.importance,
      rationale: rule.rationale,
      acceptableManifestations: this.toNullableJsonInput(
        rule.acceptableManifestations,
      ),
      requiredDifferentials: this.toNullableJsonInput(
        rule.requiredDifferentials,
      ),
      expectedEvidence: this.toNullableJsonInput(rule.expectedEvidence),
      difficultyHints: this.toNullableJsonInput(rule.difficultyHints),
      sourceConcepts: this.toNullableJsonInput(rule.sourceConcepts),
      avoidTooEarly: rule.avoidTooEarly,
      appliesToEducation: rule.appliesToEducation,
      appliesToCaseGeneration: rule.appliesToCaseGeneration,
      appliesToGraph: rule.appliesToGraph,
      source: rule.source,
    };
  }

  private toMaterial(
    rule: Pick<
      DiagnosisTeachingRule | DiagnosisTeachingRuleRevision,
      | 'title'
      | 'category'
      | 'importance'
      | 'rationale'
      | 'acceptableManifestations'
      | 'requiredDifferentials'
      | 'expectedEvidence'
      | 'difficultyHints'
      | 'sourceConcepts'
      | 'avoidTooEarly'
      | 'appliesToEducation'
      | 'appliesToCaseGeneration'
      | 'appliesToGraph'
      | 'source'
    >,
  ): DiagnosisTeachingRuleMaterial {
    return {
      title: rule.title,
      category: rule.category,
      importance: rule.importance,
      rationale: rule.rationale,
      acceptableManifestations: rule.acceptableManifestations,
      requiredDifferentials: rule.requiredDifferentials,
      expectedEvidence: rule.expectedEvidence,
      difficultyHints: rule.difficultyHints,
      sourceConcepts: rule.sourceConcepts,
      avoidTooEarly: rule.avoidTooEarly,
      appliesToEducation: rule.appliesToEducation,
      appliesToCaseGeneration: rule.appliesToCaseGeneration,
      appliesToGraph: rule.appliesToGraph,
      source: rule.source,
    };
  }

  private toRevisionProvenance(
    rule: DiagnosisTeachingRule,
  ): Prisma.InputJsonObject {
    return {
      source: rule.source,
      generationMetadata:
        this.asObject(rule.difficultyHints)?.generationMetadata ??
        this.asObject(rule.difficultyHints)?.generatedBecause ??
        null,
    };
  }

  private initialLegacyRevisionNumber(version: number): number {
    return Number.isInteger(version) && version > 0 ? version : 1;
  }

  private nonApprovalStatus(value: unknown, field: string): string {
    const status = this.enumValue(value, VALID_STATUSES, field);
    if (status === 'APPROVED' || status === 'ACTIVE') {
      throw new BadRequestException(
        'APPROVED and ACTIVE Teaching Rule status changes must use governed review or activation paths',
      );
    }
    return status;
  }

  private async getApprovedBriefContext(diagnosisRegistryId: string) {
    if (this.diagnosisEditorialBriefService) {
      return this.diagnosisEditorialBriefService.getApprovedBriefContext(
        diagnosisRegistryId,
      );
    }
    const brief = await this.prisma.diagnosisEditorialBrief.findFirst({
      where: {
        diagnosisRegistryId,
        status: { in: ['APPROVED', 'ACTIVE'] },
      },
      include: {
        reviewDecisions: { orderBy: { occurredAt: 'desc' } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
    if (!brief) {
      return null;
    }
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);
    const exactApproval = brief.reviewDecisions.some(
      (decision) =>
        decision.decision === 'APPROVE' &&
        decision.briefVersion === brief.version &&
        decision.materialHashAtDecision === materialHash,
    );
    if (!exactApproval) {
      return null;
    }
    return {
      id: brief.id,
      status: brief.status,
      version: brief.version,
      summary: brief.summary,
      learningGoals: this.stringArray(brief.learningGoals) ?? [],
      requiredTeachingRuleIds:
        this.stringArray(brief.requiredTeachingRuleIds) ?? [],
      requiredMimicIds: this.stringArray(brief.requiredMimicIds) ?? [],
      requiredPitfalls: this.stringArray(brief.requiredPitfalls) ?? [],
      keyInvestigations: this.stringArray(brief.keyInvestigations) ?? [],
      managementAnchors: this.stringArray(brief.managementAnchors) ?? [],
      difficultyGuidance: this.stringArray(brief.difficultyGuidance) ?? [],
      caseGenerationGuidance:
        this.stringArray(brief.caseGenerationGuidance) ?? [],
      educationGuidance: this.stringArray(brief.educationGuidance) ?? [],
      graphGuidance: this.stringArray(brief.graphGuidance) ?? [],
    } satisfies EditorialBriefContext;
  }

  private async assertBriefStillCurrent(
    diagnosisRegistryId: string,
    brief: EditorialBriefContext,
  ) {
    const current = await this.getApprovedBriefContext(diagnosisRegistryId);
    if (
      !current ||
      current.id !== brief.id ||
      current.version !== brief.version ||
      current.status !== brief.status
    ) {
      throw new ConflictException({
        code: 'EDITORIAL_BRIEF_CHANGED_DURING_GENERATION',
        message:
          'Teaching Rule candidates were not persisted because the Editorial Brief changed during generation.',
        expected: {
          id: brief.id,
          version: brief.version,
          status: brief.status,
        },
        current: current
          ? {
              id: current.id,
              version: current.version,
              status: current.status,
            }
          : null,
      });
    }
  }

  private candidateDedupeKey(
    candidate: Omit<
      Prisma.DiagnosisTeachingRuleCreateInput,
      'diagnosisRegistry'
    >,
  ) {
    return [
      candidate.stableKey,
      candidate.category,
      this.normalizeKey(candidate.title),
    ].join(':');
  }

  private toDto(rule: TeachingRuleWithRevision) {
    const currentRevision = rule.currentRevision ?? null;
    const revisionHistory = rule.revisions ?? [];
    const currentReviewDecision =
      currentRevision && rule.reviewDecisions
        ? (rule.reviewDecisions.find(
            (decision) =>
              decision.teachingRuleRevisionId === currentRevision.id,
          ) ?? null)
        : null;
    return {
      id: rule.id,
      diagnosisRegistryId: rule.diagnosisRegistryId,
      currentRevisionId: rule.currentRevisionId ?? null,
      currentRevisionNumber: currentRevision?.revisionNumber ?? null,
      materialHash: currentRevision?.materialHash ?? null,
      legacyUnrevisioned: !rule.currentRevisionId,
      currentReviewDecision: currentReviewDecision
        ? {
            id: currentReviewDecision.id,
            decision: currentReviewDecision.decision,
            reviewedRevisionId:
              currentReviewDecision.teachingRuleRevisionId,
            revisionNumber: currentReviewDecision.revisionNumber,
            materialHash: currentReviewDecision.materialHashAtDecision,
            actorUserId: currentReviewDecision.actorUserId,
            occurredAt: currentReviewDecision.occurredAt.toISOString(),
            rationale: currentReviewDecision.rationale,
          }
        : null,
      revisionHistory: revisionHistory.map((revision) => ({
        id: revision.id,
        revisionNumber: revision.revisionNumber,
        baseRevisionId: revision.baseRevisionId,
        materialHash: revision.materialHash,
        captureReason: revision.captureReason,
        createdByUserId: revision.createdByUserId,
        createdAt: revision.createdAt.toISOString(),
        reviewDecision: rule.reviewDecisions
          ?.filter((decision) => decision.teachingRuleRevisionId === revision.id)
          .map((decision) => ({
            id: decision.id,
            decision: decision.decision,
            materialHash: decision.materialHashAtDecision,
            actorUserId: decision.actorUserId,
            occurredAt: decision.occurredAt.toISOString(),
            rationale: decision.rationale,
          }))[0] ?? null,
      })),
      stableKey: rule.stableKey,
      title: rule.title,
      category: rule.category,
      importance: rule.importance,
      rationale: rule.rationale,
      acceptableManifestations: rule.acceptableManifestations,
      requiredDifferentials: rule.requiredDifferentials,
      expectedEvidence: rule.expectedEvidence,
      difficultyHints: rule.difficultyHints,
      sourceConcepts: rule.sourceConcepts,
      generationMetadata:
        this.asObject(rule.difficultyHints)?.generatedBecause ?? null,
      reasoningQualityWarnings: this.stringArray(
        this.asObject(this.asObject(rule.difficultyHints)?.generatedBecause)
          ?.reasoningQualityWarnings,
      ),
      avoidTooEarly: rule.avoidTooEarly,
      appliesToEducation: rule.appliesToEducation,
      appliesToCaseGeneration: rule.appliesToCaseGeneration,
      appliesToGraph: rule.appliesToGraph,
      status: rule.status,
      source: rule.source,
      version: rule.version,
      createdAt: rule.createdAt.toISOString(),
      updatedAt: rule.updatedAt.toISOString(),
    };
  }

  private stableKey(value: unknown): string {
    const key = this.requiredString(value, 'stableKey');
    if (!/^[a-z0-9][a-z0-9_:-]{1,80}$/i.test(key)) {
      throw new BadRequestException(
        'stableKey must be 2-80 characters using letters, numbers, underscore, colon, or hyphen',
      );
    }
    return key;
  }

  private requiredString(value: unknown, field: string): string {
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException(`${field} is required`);
    }
    return value.trim();
  }

  private optionalString(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string')
      throw new BadRequestException('Expected string');
    return value.trim() || null;
  }

  private enumValue<T extends readonly string[]>(
    value: unknown,
    allowed: T,
    field: string,
  ): T[number] {
    if (typeof value !== 'string' || !allowed.includes(value)) {
      throw new BadRequestException(`Invalid ${field}`);
    }
    return value;
  }

  private jsonArray(value: unknown): Prisma.InputJsonValue {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value))
      throw new BadRequestException('Expected array JSON');
    return value as Prisma.InputJsonValue;
  }

  private jsonObject(value: unknown): Prisma.InputJsonValue {
    if (value === undefined || value === null) return {};
    if (typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException('Expected object JSON');
    }
    return value as Prisma.InputJsonValue;
  }

  private optionalBoolean(value: unknown, fallback: boolean): boolean {
    if (value === undefined || value === null) return fallback;
    if (typeof value !== 'boolean')
      throw new BadRequestException('Expected boolean');
    return value;
  }

  private asObject(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private stringArray(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }

  private normalizeKey(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80);
  }

  private optionalInteger(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    if (!Number.isInteger(value)) {
      throw new BadRequestException('Expected integer');
    }
    return value as number;
  }

  private toNullableJsonInput(
    value: Prisma.JsonValue | null,
  ): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue {
    return value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
  }
}
