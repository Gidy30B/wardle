import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ValidationOutcome,
  type DiagnosisEditorialBrief,
  type DiagnosisEditorialBriefReviewDecision,
} from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import { DiagnosisRegistryLifecyclePolicyService } from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';
import { DiagnosisEditorialBriefCandidateService } from './diagnosis-editorial-brief-candidate.service';
import { DiagnosisEditorialBriefGenerationService } from './diagnosis-editorial-brief-generation.service';
import { buildDiagnosisEditorialBriefMaterialHash } from './diagnosis-editorial-brief-material';
import type { EditorialBriefDraftValidationResult } from './editorial-brief-draft-quality-validator.service';

const VALID_STATUSES = [
  'DRAFT',
  'NEEDS_REVIEW',
  'APPROVED',
  'ACTIVE',
  'DEPRECATED',
] as const;

const REVIEW_ACTION_TO_STATUS = {
  activate: 'ACTIVE',
  deprecate: 'DEPRECATED',
  draft: 'DRAFT',
} as const;
const REVIEW_ACTION_TO_DECISION = {
  approve: 'APPROVE',
  reject: 'REJECT',
  needs_review: 'REQUEST_CHANGES',
  request_changes: 'REQUEST_CHANGES',
} as const;

type EditorialBriefWritePayload = {
  summary?: unknown;
  learningGoals?: unknown;
  requiredTeachingRuleIds?: unknown;
  requiredMimicIds?: unknown;
  requiredPitfalls?: unknown;
  keyInvestigations?: unknown;
  managementAnchors?: unknown;
  difficultyGuidance?: unknown;
  caseGenerationGuidance?: unknown;
  educationGuidance?: unknown;
  graphGuidance?: unknown;
  status?: unknown;
};

type EditorialBriefReviewPayload = {
  action?: unknown;
  expectedVersion?: unknown;
  idempotencyKey?: unknown;
  rationale?: unknown;
  comment?: unknown;
};

type EditorialBriefWithReviewDecisions = DiagnosisEditorialBrief & {
  reviewDecisions?: DiagnosisEditorialBriefReviewDecision[];
};

export type EditorialBriefContext = {
  id: string;
  status: string;
  version: number;
  summary: string;
  learningGoals: string[];
  requiredTeachingRuleIds: string[];
  requiredMimicIds: string[];
  requiredPitfalls: string[];
  keyInvestigations: string[];
  managementAnchors: string[];
  difficultyGuidance: string[];
  caseGenerationGuidance: string[];
  educationGuidance: string[];
  graphGuidance: string[];
};

@Injectable()
export class DiagnosisEditorialBriefService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecyclePolicy: DiagnosisRegistryLifecyclePolicyService = new DiagnosisRegistryLifecyclePolicyService(
      prisma,
    ),
    private readonly briefGenerationService: DiagnosisEditorialBriefGenerationService = new DiagnosisEditorialBriefGenerationService(
      prisma,
    ),
    private readonly briefCandidateService: DiagnosisEditorialBriefCandidateService = new DiagnosisEditorialBriefCandidateService(
      prisma,
    ),
  ) {}

  async getBrief(diagnosisRegistryId: string) {
    const diagnosis = await this.requireDiagnosis(diagnosisRegistryId);
    const brief = await this.prisma.diagnosisEditorialBrief.findUnique({
      where: { diagnosisRegistryId },
    });

    return {
      diagnosisRegistryId,
      diagnosisName: diagnosis.displayLabel || diagnosis.canonicalName,
      brief: brief ? this.toDto(brief) : null,
    };
  }

  async getApprovedBriefContext(
    diagnosisRegistryId: string,
  ): Promise<EditorialBriefContext | null> {
    const brief = await this.prisma.diagnosisEditorialBrief.findFirst({
      where: {
        diagnosisRegistryId,
        status: { in: ['APPROVED', 'ACTIVE'] },
      },
      include: {
        reviewDecisions: { orderBy: { occurredAt: 'desc' } },
      },
    });

    return brief && this.hasExactApproval(brief) ? this.toContext(brief) : null;
  }

  async createBrief(
    diagnosisRegistryId: string,
    payload: EditorialBriefWritePayload,
  ) {
    await this.requireDiagnosis(diagnosisRegistryId);
    const data = this.toCreateInput(diagnosisRegistryId, payload);

    try {
      const brief = await this.prisma.diagnosisEditorialBrief.create({ data });
      return this.toDto(brief);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException(
          'An editorial brief already exists for this diagnosis',
        );
      }
      throw error;
    }
  }

  async updateBrief(
    diagnosisRegistryId: string,
    payload: EditorialBriefWritePayload,
  ) {
    await this.requireDiagnosis(diagnosisRegistryId);
    await this.requireBrief(diagnosisRegistryId);
    const data = this.toUpdateInput(payload);
    if (!Object.keys(data).length) {
      throw new BadRequestException(
        'No supported editorial brief fields provided',
      );
    }

    const brief = await this.prisma.diagnosisEditorialBrief.update({
      where: { diagnosisRegistryId },
      data: {
        ...data,
        status: 'NEEDS_REVIEW',
        version: { increment: 1 },
      },
    });
    return this.toDto(brief);
  }

  async reviewBrief(
    diagnosisRegistryId: string,
    payloadOrAction: EditorialBriefReviewPayload | unknown,
    actorUserId?: string,
  ) {
    await this.requireDiagnosis(diagnosisRegistryId);
    const payload =
      typeof payloadOrAction === 'object' && payloadOrAction !== null
        ? (payloadOrAction as EditorialBriefReviewPayload)
        : { action: payloadOrAction };
    const action = payload.action;

    if (action === 'activate') {
      return this.activateBrief(diagnosisRegistryId, payload);
    }
    if (action === 'deprecate' || action === 'draft') {
      const brief = await this.prisma.diagnosisEditorialBrief.update({
        where: { diagnosisRegistryId },
        data: {
          status: REVIEW_ACTION_TO_STATUS[action],
          version: { increment: 1 },
        },
      });
      return this.toDto(brief);
    }
    if (
      typeof action !== 'string' ||
      !(action in REVIEW_ACTION_TO_DECISION)
    ) {
      throw new BadRequestException('Invalid editorial brief review action');
    }

    const decision =
      REVIEW_ACTION_TO_DECISION[
        action as keyof typeof REVIEW_ACTION_TO_DECISION
      ];
    const idempotencyKey = this.requiredString(
      payload.idempotencyKey,
      'idempotencyKey',
    );
    const rationale =
      this.optionalString(payload.rationale) ??
      this.optionalString(payload.comment);
    if (decision !== 'APPROVE' && !rationale) {
      throw new BadRequestException(
        'rationale is required when requesting changes or rejecting an Editorial Brief',
      );
    }

    const existing =
      await this.prisma.diagnosisEditorialBriefReviewDecision.findUnique({
        where: { idempotencyKey },
      });
    if (existing) {
      return this.handleReviewIdempotency({
        existing,
        diagnosisRegistryId,
        payload,
        decision,
        rationale,
      });
    }

    const brief = await this.requireBrief(diagnosisRegistryId);
    const expectedVersion = this.optionalInteger(payload.expectedVersion);
    if (expectedVersion !== brief.version) {
      throw new ConflictException({
        code: 'STALE_EDITORIAL_BRIEF_VERSION',
        message: `Stale Editorial Brief review: expected version ${expectedVersion ?? 'missing'}, current version ${brief.version}`,
      });
    }
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);

    try {
      const reviewed = await this.prisma.$transaction(async (tx) => {
        await tx.diagnosisEditorialBriefReviewDecision.create({
          data: {
            editorialBriefId: brief.id,
            diagnosisRegistryId: brief.diagnosisRegistryId,
            briefVersion: brief.version,
            materialHashAtDecision: materialHash,
            decision,
            actorUserId: actorUserId ?? null,
            rationale: rationale ?? null,
            idempotencyKey,
          },
        });
        return tx.diagnosisEditorialBrief.update({
          where: { diagnosisRegistryId },
          data: {
            status:
              decision === 'APPROVE'
                ? 'APPROVED'
                : decision === 'REJECT'
                  ? 'DEPRECATED'
                  : 'NEEDS_REVIEW',
          },
        });
      });
      return this.toDto(reviewed);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'EDITORIAL_BRIEF_REVIEW_IDEMPOTENCY_CONFLICT',
          message:
            'The supplied idempotencyKey was already used for an Editorial Brief review command.',
        });
      }
      throw error;
    }
  }

  async generateBrief(diagnosisRegistryId: string) {
    await this.lifecyclePolicy.assertBootstrapReady(diagnosisRegistryId);
    const baseBrief = await this.prisma.diagnosisEditorialBrief.findUnique({
      where: { diagnosisRegistryId },
    });
    const baseBriefSnapshot =
      this.briefCandidateService.buildBaseBriefSnapshot(baseBrief);
    const generation =
      await this.briefGenerationService.generate(diagnosisRegistryId);
    const candidate = await this.briefCandidateService.createCandidate({
      diagnosisRegistryId,
      proposedBrief: {
        generatedDraft: generation.generatedDraft,
        mappedBriefPayload: generation.payload,
        proposedMimicResolutions:
          generation.provenance.proposedMimicResolutions,
        identityResolutionBoundary:
          'Resolved identity matches are not clinical relationship approval, Graph authority, Brief authority, or apply authorization.',
      },
      inputContext: {
        contextHash: generation.provenance.contextHash,
        promptVersion: generation.provenance.promptVersion,
        generatorVersion: generation.provenance.generatorVersion,
      },
      contextHash: generation.provenance.contextHash,
      resolvedMimics: generation.provenance.resolvedMimics,
      unresolvedMimics: [
        ...generation.provenance.unresolvedMimics,
        ...generation.provenance.ambiguousMimics,
        ...generation.provenance.proposedMimicResolutions
          .filter((item) => item.resolution.status === 'SELF')
          .map((item) => item.proposedName),
      ],
      validation: {
        status: this.toValidationOutcome(generation.validation.status),
        blockers: generation.validation.blockerFindings,
        warnings: generation.validation.warningFindings,
        metadata: {
          qualitySignals: generation.validation.qualitySignals,
          findings: generation.validation.findings,
          blockerCodes: generation.validation.blockers,
          warningCodes: generation.validation.warnings,
          infoFindings: generation.validation.infoFindings,
          proposedMimicResolutions:
            generation.provenance.proposedMimicResolutions,
          identityResolutionBoundary:
            'Identity resolution does not establish clinical relationship approval.',
        },
        summary: {
          status: generation.validation.status,
          blockerCount: generation.validation.blockerFindings.length,
          warningCount: generation.validation.warningFindings.length,
          infoCount: generation.validation.infoFindings.length,
          qualitySignals: generation.validation.qualitySignals,
        },
      },
      generationPurpose: 'AI_EDITORIAL_BRIEF_BOOTSTRAP',
      generationProvider: generation.provenance.provider,
      generationModel: generation.provenance.model,
      generatorVersion: generation.provenance.generatorVersion,
      promptVersion: generation.provenance.promptVersion,
      generatedAt: new Date(generation.provenance.generatedAt),
      baseBriefSnapshot,
    });

    await this.briefGenerationService.recordSuccessfulAudit({
      diagnosisRegistryId,
      candidateId: candidate.id,
      result: generation,
    });

    return candidate;
  }

  private toValidationOutcome(status: EditorialBriefDraftValidationResult['status']) {
    return status === 'BLOCKED'
      ? ValidationOutcome.FAILED
      : ValidationOutcome.PASSED;
  }

  private async requireDiagnosis(diagnosisRegistryId: string) {
    const diagnosis = await this.prisma.diagnosisRegistry.findUnique({
      where: { id: diagnosisRegistryId },
      select: {
        id: true,
        canonicalName: true,
        displayLabel: true,
      },
    });

    if (!diagnosis) {
      throw new NotFoundException('Diagnosis registry entry not found');
    }

    return diagnosis;
  }

  private async requireBrief(diagnosisRegistryId: string) {
    const brief = await this.prisma.diagnosisEditorialBrief.findUnique({
      where: { diagnosisRegistryId },
    });
    if (!brief) {
      throw new NotFoundException('Editorial brief not found');
    }
    return brief;
  }

  private async requireBriefWithReviewDecisions(diagnosisRegistryId: string) {
    const brief = await this.prisma.diagnosisEditorialBrief.findUnique({
      where: { diagnosisRegistryId },
      include: {
        reviewDecisions: { orderBy: { occurredAt: 'desc' } },
      },
    });
    if (!brief) {
      throw new NotFoundException('Editorial brief not found');
    }
    return brief;
  }

  private async activateBrief(
    diagnosisRegistryId: string,
    payload: EditorialBriefReviewPayload,
  ) {
    const brief = await this.requireBriefWithReviewDecisions(
      diagnosisRegistryId,
    );
    const expectedVersion = this.optionalInteger(payload.expectedVersion);
    if (expectedVersion !== brief.version) {
      throw new ConflictException({
        code: 'STALE_EDITORIAL_BRIEF_VERSION',
        message: `Stale Editorial Brief activation: expected version ${expectedVersion ?? 'missing'}, current version ${brief.version}`,
      });
    }
    if (!this.hasExactApproval(brief)) {
      throw new ConflictException({
        code: 'EDITORIAL_BRIEF_ACTIVATION_REQUIRES_EXACT_APPROVAL',
        message:
          'An Editorial Brief can only be activated after its exact current material has governed approval.',
      });
    }
    const updated = await this.prisma.diagnosisEditorialBrief.update({
      where: { diagnosisRegistryId },
      data: { status: 'ACTIVE' },
    });
    return this.toDto(updated);
  }

  private async handleReviewIdempotency(input: {
    existing: DiagnosisEditorialBriefReviewDecision;
    diagnosisRegistryId: string;
    payload: EditorialBriefReviewPayload;
    decision: DiagnosisEditorialBriefReviewDecision['decision'];
    rationale?: string | null;
  }) {
    const expectedVersion = this.optionalInteger(input.payload.expectedVersion);
    const sameCommand =
      input.existing.diagnosisRegistryId === input.diagnosisRegistryId &&
      input.existing.briefVersion === expectedVersion &&
      input.existing.decision === input.decision &&
      (input.existing.rationale ?? null) === (input.rationale ?? null);
    if (!sameCommand) {
      throw new ConflictException({
        code: 'EDITORIAL_BRIEF_REVIEW_IDEMPOTENCY_CONFLICT',
        message:
          'The supplied idempotencyKey was already used for a different Editorial Brief review command.',
      });
    }

    const brief = await this.requireBrief(input.diagnosisRegistryId);
    if (brief.version !== expectedVersion) {
      throw new ConflictException({
        code: 'STALE_EDITORIAL_BRIEF_REVIEW_IDEMPOTENCY_STATE',
        message:
          'The idempotent Editorial Brief review command no longer matches the current Brief state.',
      });
    }
    return this.toDto(brief);
  }

  private toCreateInput(
    diagnosisRegistryId: string,
    payload: EditorialBriefWritePayload,
  ): Prisma.DiagnosisEditorialBriefCreateInput {
    return {
      diagnosisRegistry: { connect: { id: diagnosisRegistryId } },
      summary: this.requiredString(payload.summary, 'summary'),
      learningGoals: this.jsonArray(payload.learningGoals, 'learningGoals'),
      requiredTeachingRuleIds: this.jsonArray(
        payload.requiredTeachingRuleIds,
        'requiredTeachingRuleIds',
      ),
      requiredMimicIds: this.optionalJsonArray(payload.requiredMimicIds),
      requiredPitfalls: this.optionalJsonArray(payload.requiredPitfalls),
      keyInvestigations: this.optionalJsonArray(payload.keyInvestigations),
      managementAnchors: this.optionalJsonArray(payload.managementAnchors),
      difficultyGuidance: this.optionalJsonArray(payload.difficultyGuidance),
      caseGenerationGuidance: this.optionalJsonArray(
        payload.caseGenerationGuidance,
      ),
      educationGuidance: this.optionalJsonArray(payload.educationGuidance),
      graphGuidance: this.optionalJsonArray(payload.graphGuidance),
      status: payload.status
        ? this.nonApprovalStatus(payload.status, 'status')
        : 'DRAFT',
    };
  }

  private toUpdateInput(
    payload: EditorialBriefWritePayload,
  ): Prisma.DiagnosisEditorialBriefUpdateInput {
    const data: Prisma.DiagnosisEditorialBriefUpdateInput = {};
    if (payload.summary !== undefined) {
      data.summary = this.requiredString(payload.summary, 'summary');
    }
    if (payload.learningGoals !== undefined) {
      data.learningGoals = this.jsonArray(
        payload.learningGoals,
        'learningGoals',
      );
    }
    if (payload.requiredTeachingRuleIds !== undefined) {
      data.requiredTeachingRuleIds = this.jsonArray(
        payload.requiredTeachingRuleIds,
        'requiredTeachingRuleIds',
      );
    }
    if (payload.requiredMimicIds !== undefined) {
      data.requiredMimicIds = this.optionalJsonArray(payload.requiredMimicIds);
    }
    if (payload.requiredPitfalls !== undefined) {
      data.requiredPitfalls = this.optionalJsonArray(payload.requiredPitfalls);
    }
    if (payload.keyInvestigations !== undefined) {
      data.keyInvestigations = this.optionalJsonArray(
        payload.keyInvestigations,
      );
    }
    if (payload.managementAnchors !== undefined) {
      data.managementAnchors = this.optionalJsonArray(
        payload.managementAnchors,
      );
    }
    if (payload.difficultyGuidance !== undefined) {
      data.difficultyGuidance = this.optionalJsonArray(
        payload.difficultyGuidance,
      );
    }
    if (payload.caseGenerationGuidance !== undefined) {
      data.caseGenerationGuidance = this.optionalJsonArray(
        payload.caseGenerationGuidance,
      );
    }
    if (payload.educationGuidance !== undefined) {
      data.educationGuidance = this.optionalJsonArray(
        payload.educationGuidance,
      );
    }
    if (payload.graphGuidance !== undefined) {
      data.graphGuidance = this.optionalJsonArray(payload.graphGuidance);
    }
    if (payload.status !== undefined) {
      data.status = this.nonApprovalStatus(payload.status, 'status');
    }
    return data;
  }

  private hasExactApproval(brief: EditorialBriefWithReviewDecisions): boolean {
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);
    return Boolean(
      brief.reviewDecisions?.some(
        (decision) =>
          decision.decision === 'APPROVE' &&
          decision.briefVersion === brief.version &&
          decision.materialHashAtDecision === materialHash,
      ),
    );
  }

  private toDto(brief: DiagnosisEditorialBrief) {
    return {
      id: brief.id,
      diagnosisRegistryId: brief.diagnosisRegistryId,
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
      status: brief.status,
      version: brief.version,
      createdAt: brief.createdAt.toISOString(),
      updatedAt: brief.updatedAt.toISOString(),
    };
  }

  private toContext(brief: DiagnosisEditorialBrief): EditorialBriefContext {
    return {
      id: brief.id,
      status: brief.status,
      version: brief.version,
      summary: brief.summary,
      learningGoals: this.jsonStrings(brief.learningGoals),
      requiredTeachingRuleIds: this.jsonStrings(brief.requiredTeachingRuleIds),
      requiredMimicIds: this.jsonStrings(brief.requiredMimicIds),
      requiredPitfalls: this.jsonStrings(brief.requiredPitfalls),
      keyInvestigations: this.jsonStrings(brief.keyInvestigations),
      managementAnchors: this.jsonStrings(brief.managementAnchors),
      difficultyGuidance: this.jsonStrings(brief.difficultyGuidance),
      caseGenerationGuidance: this.jsonStrings(brief.caseGenerationGuidance),
      educationGuidance: this.jsonStrings(brief.educationGuidance),
      graphGuidance: this.jsonStrings(brief.graphGuidance),
    };
  }

  private requiredString(value: unknown, field: string): string {
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException(`${field} is required`);
    }
    return value.trim();
  }

  private jsonArray(value: unknown, field: string): Prisma.InputJsonValue {
    if (!Array.isArray(value)) {
      throw new BadRequestException(`${field} must be an array`);
    }
    return value as Prisma.InputJsonValue;
  }

  private optionalJsonArray(
    value: unknown,
  ): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
    if (value === undefined) return undefined;
    if (value === null) return Prisma.JsonNull;
    if (!Array.isArray(value)) {
      throw new BadRequestException('Expected array JSON');
    }
    return value as Prisma.InputJsonValue;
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

  private nonApprovalStatus(value: unknown, field: string): string {
    const status = this.enumValue(value, VALID_STATUSES, field);
    if (status === 'APPROVED' || status === 'ACTIVE') {
      throw new BadRequestException(
        'APPROVED and ACTIVE Editorial Brief status changes must use governed review or activation paths',
      );
    }
    return status;
  }

  private optionalString(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') {
      throw new BadRequestException('Expected string');
    }
    return value.trim() || null;
  }

  private optionalInteger(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    if (!Number.isInteger(value)) {
      throw new BadRequestException('Expected integer');
    }
    return value as number;
  }

  private jsonStrings(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>;
          return this.firstString(
            record.title,
            record.label,
            record.content,
            record.name,
            record.diagnosis,
          );
        }
        return null;
      })
      .filter((item): item is string => Boolean(item?.trim()));
  }

  private firstString(...values: unknown[]) {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }
    return null;
  }
}
