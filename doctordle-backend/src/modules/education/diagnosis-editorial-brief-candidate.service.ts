import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DiagnosisEditorialBriefCandidateApplicationStatus,
  DiagnosisEditorialBriefCandidateReviewDecision,
  DiagnosisEditorialBriefCandidateStatus,
  Prisma,
  ValidationOutcome,
  type DiagnosisEditorialBrief,
} from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../core/db/prisma.service';
import { normalizeForMaterialHash } from '../case-validation/case-revision-material';
import { stableStringify } from '../editorial-governance/governed-command';
import { buildDiagnosisEditorialBriefMaterialHash } from './diagnosis-editorial-brief-material';

type ReviewableStatus =
  | typeof DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW
  | typeof DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES;

const REVIEWABLE_STATUSES: ReviewableStatus[] = [
  DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW,
  DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES,
];

@Injectable()
export class DiagnosisEditorialBriefCandidateService {
  constructor(private readonly prisma: PrismaService) {}

  listForDiagnosis(diagnosisRegistryId: string) {
    return this.prisma.diagnosisEditorialBriefCandidate.findMany({
      where: { diagnosisRegistryId },
      include: this.candidateInclude(),
      orderBy: [{ createdAt: 'desc' }],
      take: 50,
    });
  }

  async getCandidate(candidateId: string) {
    const candidate =
      await this.prisma.diagnosisEditorialBriefCandidate.findUnique({
        where: { id: candidateId },
        include: this.candidateInclude(),
      });
    if (!candidate) {
      throw new NotFoundException('Editorial Brief candidate not found');
    }
    return candidate;
  }

  async createCandidate(input: {
    diagnosisRegistryId: string;
    proposedBrief: unknown;
    inputContext: unknown;
    contextHash?: string;
    sourceArtifactIds?: unknown;
    resolvedMimics?: unknown;
    unresolvedMimics?: unknown;
    validation: {
      status?: ValidationOutcome;
      blockers?: unknown;
      warnings?: unknown;
      metadata?: unknown;
      summary?: unknown;
    };
    generationPurpose: string;
    generationProvider: string;
    generationModel: string;
    generatorVersion?: string | null;
    promptVersion?: string | null;
    generatedAt?: Date;
    createdByUserId?: string | null;
    baseBriefSnapshot?: {
      baseBriefId: string | null;
      baseBriefVersion: number | null;
      baseBriefMaterialHash: string | null;
    };
  }) {
    const capturedBase =
      input.baseBriefSnapshot ??
      this.buildBaseBriefSnapshot(
        await this.prisma.diagnosisEditorialBrief.findUnique({
          where: { diagnosisRegistryId: input.diagnosisRegistryId },
        }),
      );
    const blockerCount = this.arrayLength(input.validation.blockers);
    const warningCount = this.arrayLength(input.validation.warnings);

    return this.prisma.diagnosisEditorialBriefCandidate.create({
      data: {
        diagnosisRegistryId: input.diagnosisRegistryId,
        baseBriefId: capturedBase.baseBriefId,
        baseBriefVersion: capturedBase.baseBriefVersion,
        baseBriefMaterialHash: capturedBase.baseBriefMaterialHash,
        generationPurpose: input.generationPurpose,
        generationProvider: input.generationProvider,
        generationModel: input.generationModel,
        generatorVersion: input.generatorVersion ?? null,
        promptVersion: input.promptVersion ?? null,
        generatedAt: input.generatedAt ?? new Date(),
        inputContext: this.toJson(input.inputContext),
        contextHash: input.contextHash ?? this.hashJson(input.inputContext),
        sourceArtifactIds: this.optionalJson(input.sourceArtifactIds),
        proposedBrief: this.toJson(input.proposedBrief),
        resolvedMimics: this.optionalJson(input.resolvedMimics),
        unresolvedMimics: this.optionalJson(input.unresolvedMimics),
        validationStatus:
          input.validation.status ??
          (blockerCount ? ValidationOutcome.FAILED : ValidationOutcome.PASSED),
        validationSummary: this.toJson(
          input.validation.summary ?? {
            blockerCount,
            warningCount,
          },
        ),
        validationBlockers: this.optionalJson(input.validation.blockers),
        validationWarnings: this.optionalJson(input.validation.warnings),
        validationMetadata: this.optionalJson(input.validation.metadata),
        createdByUserId: input.createdByUserId ?? null,
      },
      include: this.candidateInclude(),
    });
  }

  async reviewCandidate(input: {
    candidateId: string;
    decision: DiagnosisEditorialBriefCandidateReviewDecision;
    rationale: string;
    reviewerUserId?: string | null;
  }) {
    const rationale = input.rationale.trim();
    if (!rationale) {
      throw new BadRequestException('Candidate review rationale is required');
    }

    const candidate = await this.getCandidate(input.candidateId);
    if (!REVIEWABLE_STATUSES.includes(candidate.reviewStatus as ReviewableStatus)) {
      throw new ConflictException('Editorial Brief candidate is not awaiting review');
    }

    return this.prisma.$transaction(async (tx) => {
      const decision =
        await tx.diagnosisEditorialBriefCandidateReviewDecisionRecord.create({
          data: {
            candidateId: input.candidateId,
            decision: input.decision,
            rationale,
            reviewerUserId: input.reviewerUserId ?? null,
          },
        });
      const nextStatus = this.statusFromDecision(input.decision);
      await tx.diagnosisEditorialBriefCandidate.update({
        where: { id: input.candidateId },
        data: {
          reviewStatus: nextStatus,
          latestReviewDecisionId: decision.id,
          acceptedAt:
            nextStatus === DiagnosisEditorialBriefCandidateStatus.ACCEPTED
              ? decision.decidedAt
              : null,
          acceptedByUserId:
            nextStatus === DiagnosisEditorialBriefCandidateStatus.ACCEPTED
              ? input.reviewerUserId ?? null
              : null,
        },
      });

      return tx.diagnosisEditorialBriefCandidate.findUniqueOrThrow({
        where: { id: input.candidateId },
        include: this.candidateInclude(),
      });
    });
  }

  async openApplicationCommand(input: {
    candidateId: string;
    idempotencyKey: string;
    actorUserId?: string | null;
  }) {
    const idempotencyKey = input.idempotencyKey.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Application idempotencyKey is required');
    }
    const commandFingerprint = this.buildApplicationFingerprint(input.candidateId);
    const existing =
      await this.prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique(
        { where: { commandIdempotencyKey: idempotencyKey } },
      );
    if (existing) {
      if (
        existing.candidateId !== input.candidateId ||
        existing.commandFingerprint !== commandFingerprint
      ) {
        throw new ConflictException(
          'Conflicting Editorial Brief candidate application idempotency key',
        );
      }
      return existing;
    }

    const candidate =
      await this.prisma.diagnosisEditorialBriefCandidate.findUnique({
        where: { id: input.candidateId },
      });
    if (!candidate) {
      throw new NotFoundException('Editorial Brief candidate not found');
    }

    try {
      return await this.prisma.diagnosisEditorialBriefCandidateApplicationCommand.create(
        {
          data: {
            candidateId: input.candidateId,
            commandAction: 'APPLY_DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE',
            commandIdempotencyKey: idempotencyKey,
            commandFingerprint,
            actorUserId: input.actorUserId ?? null,
            expectedBaseBriefId: candidate.baseBriefId,
            expectedBaseBriefVersion: candidate.baseBriefVersion,
            expectedBaseBriefMaterialHash: candidate.baseBriefMaterialHash,
            status: DiagnosisEditorialBriefCandidateApplicationStatus.PENDING,
          },
        },
      );
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        return this.resolveExistingApplicationCommand(
          input.candidateId,
          idempotencyKey,
          commandFingerprint,
        );
      }
      throw error;
    }
  }

  buildBaseBriefSnapshot(brief: DiagnosisEditorialBrief | null) {
    return {
      baseBriefId: brief?.id ?? null,
      baseBriefVersion: brief?.version ?? null,
      baseBriefMaterialHash: brief
        ? buildDiagnosisEditorialBriefMaterialHash(brief)
        : null,
    };
  }

  private async resolveExistingApplicationCommand(
    candidateId: string,
    idempotencyKey: string,
    commandFingerprint: string,
  ) {
    const existing =
      await this.prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique(
        { where: { commandIdempotencyKey: idempotencyKey } },
      );
    if (
      !existing ||
      existing.candidateId !== candidateId ||
      existing.commandFingerprint !== commandFingerprint
    ) {
      throw new ConflictException(
        'Conflicting Editorial Brief candidate application idempotency key',
      );
    }
    return existing;
  }

  private statusFromDecision(
    decision: DiagnosisEditorialBriefCandidateReviewDecision,
  ) {
    if (decision === DiagnosisEditorialBriefCandidateReviewDecision.ACCEPT) {
      return DiagnosisEditorialBriefCandidateStatus.ACCEPTED;
    }
    if (decision === DiagnosisEditorialBriefCandidateReviewDecision.REJECT) {
      return DiagnosisEditorialBriefCandidateStatus.REJECTED;
    }
    return DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES;
  }

  private candidateInclude() {
    return {
      latestReviewDecision: true,
      reviewDecisions: { orderBy: { decidedAt: 'desc' as const } },
      applicationCommands: { orderBy: { createdAt: 'desc' as const } },
    } satisfies Prisma.DiagnosisEditorialBriefCandidateInclude;
  }

  private buildApplicationFingerprint(candidateId: string) {
    return stableStringify(
      normalizeForMaterialHash({
        action: 'APPLY_DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE',
        candidateId,
      }),
    );
  }

  private hashJson(value: unknown) {
    return createHash('sha256')
      .update(stableStringify(normalizeForMaterialHash(value ?? null)))
      .digest('hex');
  }

  private arrayLength(value: unknown) {
    return Array.isArray(value) ? value.length : 0;
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
  }

  private optionalJson(value: unknown): Prisma.InputJsonValue | undefined {
    return value === undefined || value === null
      ? undefined
      : this.toJson(value);
  }

  private isUniqueConstraintError(error: unknown) {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002'
    );
  }
}
