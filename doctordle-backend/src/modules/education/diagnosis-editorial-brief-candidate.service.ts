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

const EDITORIAL_BRIEF_CANDIDATE_STALE_CODE =
  'EDITORIAL_BRIEF_CANDIDATE_STALE_BASE';
const EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE =
  'Editorial Brief candidate base state is stale. Refresh before applying.';

type ReviewableStatus =
  | typeof DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW
  | typeof DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES;

const REVIEWABLE_STATUSES: ReviewableStatus[] = [
  DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW,
  DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES,
];

type CandidateMimicResolutionDecision = {
  selectedDiagnosisRegistryId: string;
};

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

  async getCandidateForDiagnosis(
    diagnosisRegistryId: string,
    candidateId: string,
  ) {
    const candidate = await this.getCandidate(candidateId);
    if (candidate.diagnosisRegistryId !== diagnosisRegistryId) {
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
    diagnosisRegistryId?: string;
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
    if (
      input.diagnosisRegistryId &&
      candidate.diagnosisRegistryId !== input.diagnosisRegistryId
    ) {
      throw new NotFoundException('Editorial Brief candidate not found');
    }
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

  async resolveMimicIdentity(input: {
    diagnosisRegistryId: string;
    candidateId: string;
    proposedMimicIndex: number;
    selectedDiagnosisRegistryId: string;
    rationale?: string | null;
    reviewerUserId?: string | null;
  }) {
    if (!Number.isInteger(input.proposedMimicIndex) || input.proposedMimicIndex < 0) {
      throw new BadRequestException('Valid mimic proposal index is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const candidate =
        await tx.diagnosisEditorialBriefCandidate.findUnique({
          where: { id: input.candidateId },
          include: {
            mimicResolutionDecisions: true,
          },
        });
      if (
        !candidate ||
        candidate.diagnosisRegistryId !== input.diagnosisRegistryId
      ) {
        throw new NotFoundException('Editorial Brief candidate not found');
      }
      if (!REVIEWABLE_STATUSES.includes(candidate.reviewStatus as ReviewableStatus)) {
        throw new ConflictException(
          'Mimic identity resolution is only available before candidate acceptance',
        );
      }
      if (
        candidate.applicationStatus !==
        DiagnosisEditorialBriefCandidateApplicationStatus.NOT_REQUESTED
      ) {
        throw new ConflictException(
          'Mimic identity resolution is not available after candidate application has started',
        );
      }

      const proposal = this.mimicProposalAt(
        candidate.proposedBrief,
        input.proposedMimicIndex,
      );
      if (!proposal) {
        throw new NotFoundException('Mimic proposal not found');
      }

      const automaticResolution = this.asRecord(proposal.resolution);
      const automaticStatus = this.stringValue(automaticResolution.status);
      if (automaticStatus === 'RESOLVED') {
        throw new ConflictException('Mimic proposal already has an automatic identity resolution');
      }
      if (automaticStatus === 'SELF') {
        throw new ConflictException('Self mimic proposals cannot be manually resolved');
      }

      const target = await tx.diagnosisRegistry.findUnique({
        where: { id: input.selectedDiagnosisRegistryId },
        select: {
          id: true,
          active: true,
          status: true,
        },
      });
      if (!target || !target.active || target.status !== 'ACTIVE') {
        throw new BadRequestException(
          'Selected Diagnosis Registry identity must exist and be active',
        );
      }
      if (target.id === candidate.diagnosisRegistryId) {
        throw new ConflictException('Self mimic identity resolution is not allowed');
      }

      const existing = candidate.mimicResolutionDecisions.find(
        (decision) => decision.proposedMimicIndex === input.proposedMimicIndex,
      );
      if (existing) {
        throw new ConflictException('Mimic proposal already has a reviewer identity resolution');
      }

      try {
        await tx.diagnosisEditorialBriefCandidateMimicResolutionDecisionRecord.create(
          {
            data: {
              candidateId: candidate.id,
              proposedMimicIndex: input.proposedMimicIndex,
              originalProposedDiagnosis:
                this.mimicProposalName(proposal) ??
                `Mimic proposal ${input.proposedMimicIndex + 1}`,
              selectedDiagnosisRegistryId: target.id,
              reviewerUserId: input.reviewerUserId ?? null,
              rationale: input.rationale?.trim() || null,
            },
          },
        );
      } catch (error) {
        if (this.isUniqueConstraintError(error)) {
          throw new ConflictException(
            'Mimic proposal already has a reviewer identity resolution',
          );
        }
        throw error;
      }

      return tx.diagnosisEditorialBriefCandidate.findUniqueOrThrow({
        where: { id: candidate.id },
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

  async applyCandidate(input: {
    diagnosisRegistryId: string;
    candidateId: string;
    idempotencyKey: string;
    actorUserId?: string | null;
  }) {
    const idempotencyKey = input.idempotencyKey.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Application idempotencyKey is required');
    }
    const commandFingerprint = this.buildApplicationFingerprint(
      input.candidateId,
    );

    const existingCommand =
      await this.prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique(
        { where: { commandIdempotencyKey: idempotencyKey } },
      );
    if (existingCommand) {
      if (
        existingCommand.candidateId !== input.candidateId ||
        existingCommand.commandFingerprint !== commandFingerprint
      ) {
        throw new ConflictException(
          'Conflicting Editorial Brief candidate application idempotency key',
        );
      }
      if (
        existingCommand.status ===
        DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS
      ) {
        return this.getCandidateForDiagnosis(
          input.diagnosisRegistryId,
          input.candidateId,
        );
      }
      if (
        existingCommand.status ===
        DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT
      ) {
        throw this.applicationConflict(existingCommand.conflictReason);
      }
      throw new ConflictException(
        'Editorial Brief candidate application is already in progress',
      );
    }

    let result: { candidateId: string; conflict: string | null };
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const candidate =
          await tx.diagnosisEditorialBriefCandidate.findUnique({
            where: { id: input.candidateId },
            include: {
              mimicResolutionDecisions: true,
            },
          });
        if (
          !candidate ||
          candidate.diagnosisRegistryId !== input.diagnosisRegistryId
        ) {
          throw new NotFoundException('Editorial Brief candidate not found');
        }

        const command =
          await tx.diagnosisEditorialBriefCandidateApplicationCommand.create({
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
          });

        if (
          candidate.applicationStatus ===
            DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS &&
          candidate.resultingBriefId &&
          candidate.resultingBriefVersion
        ) {
          await this.markCommandSuccess(tx, command.id, candidate);
          return { candidateId: candidate.id, conflict: null };
        }

        if (
          candidate.reviewStatus !==
            DiagnosisEditorialBriefCandidateStatus.ACCEPTED ||
          candidate.supersededByCandidateId ||
          candidate.applicationStatus ===
            DiagnosisEditorialBriefCandidateApplicationStatus.PENDING
        ) {
          const conflict =
            'Only accepted, non-superseded Editorial Brief candidates can be applied';
          await this.markCommandConflict(tx, command.id, candidate.id, conflict);
          return { candidateId: candidate.id, conflict };
        }

        const claimed =
          await tx.diagnosisEditorialBriefCandidate.updateMany({
            where: {
              id: candidate.id,
              reviewStatus: DiagnosisEditorialBriefCandidateStatus.ACCEPTED,
              applicationStatus: {
                in: [
                  DiagnosisEditorialBriefCandidateApplicationStatus.NOT_REQUESTED,
                  DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT,
                ],
              },
              resultingBriefId: null,
            },
            data: {
              applicationStatus:
                DiagnosisEditorialBriefCandidateApplicationStatus.PENDING,
            },
          });
        if (claimed.count !== 1) {
          const current = await tx.diagnosisEditorialBriefCandidate.findUnique({
            where: { id: candidate.id },
          });
          if (
            current?.applicationStatus ===
              DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS &&
            current.resultingBriefId &&
            current.resultingBriefVersion
          ) {
            await this.markCommandSuccess(tx, command.id, current);
            return { candidateId: candidate.id, conflict: null };
          }
          const conflict =
            'Editorial Brief candidate application is already in progress';
          await this.markCommandConflict(tx, command.id, candidate.id, conflict);
          return { candidateId: candidate.id, conflict };
        }

        const currentBrief = await tx.diagnosisEditorialBrief.findUnique({
          where: { diagnosisRegistryId: candidate.diagnosisRegistryId },
        });
        const staleConflict = this.staleApplicationReason(
          candidate,
          currentBrief,
        );
        if (staleConflict) {
          await this.markCommandConflict(
            tx,
            command.id,
            candidate.id,
            staleConflict,
          );
          return { candidateId: candidate.id, conflict: staleConflict };
        }

        const saved = await this.applyMaterial(tx, candidate, currentBrief);
        await tx.diagnosisEditorialBriefCandidate.update({
          where: { id: candidate.id },
          data: {
            applicationStatus:
              DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
            appliedAt: new Date(),
            appliedByUserId: input.actorUserId ?? null,
            resultingBriefId: saved.id,
            resultingBriefVersion: saved.version,
            applicationFailureReason: null,
          },
        });
        await tx.diagnosisEditorialBriefCandidateApplicationCommand.update({
          where: { id: command.id },
          data: {
            status: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
            resultBriefId: saved.id,
            resultBriefVersion: saved.version,
            completedAt: new Date(),
          },
        });

        return { candidateId: candidate.id, conflict: null };
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        return this.resolveExistingSuccessfulApplication(
          input.diagnosisRegistryId,
          input.candidateId,
          idempotencyKey,
          commandFingerprint,
        );
      }
      throw error;
    }

    if (result.conflict) throw this.applicationConflict(result.conflict);

    return this.getCandidateForDiagnosis(
      input.diagnosisRegistryId,
      result.candidateId,
    );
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

  private async resolveExistingSuccessfulApplication(
    diagnosisRegistryId: string,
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
    if (
      existing.status === DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS
    ) {
      return this.getCandidateForDiagnosis(diagnosisRegistryId, candidateId);
    }
    if (
      existing.status === DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT
    ) {
      throw this.applicationConflict(existing.conflictReason);
    }
    throw new ConflictException(
      'Editorial Brief candidate application is already in progress',
    );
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
      mimicResolutionDecisions: {
        orderBy: { decidedAt: 'desc' as const },
        include: {
          selectedDiagnosisRegistry: {
            select: {
              id: true,
              displayLabel: true,
              canonicalName: true,
            },
          },
        },
      },
    } satisfies Prisma.DiagnosisEditorialBriefCandidateInclude;
  }

  private staleApplicationReason(
    candidate: {
      baseBriefId: string | null;
      baseBriefVersion: number | null;
      baseBriefMaterialHash: string | null;
    },
    currentBrief: DiagnosisEditorialBrief | null,
  ) {
    if (!candidate.baseBriefId) {
      return currentBrief
        ? `${EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE} Expected no base Brief, found current Brief ${currentBrief.id} version ${currentBrief.version}.`
        : null;
    }
    if (!currentBrief) {
      return `${EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE} Expected base Brief ${candidate.baseBriefId}, found no current Brief.`;
    }
    if (currentBrief.id !== candidate.baseBriefId) {
      return `${EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE} Expected base Brief ${candidate.baseBriefId}, found ${currentBrief.id}.`;
    }
    if (currentBrief.version !== candidate.baseBriefVersion) {
      return `${EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE} Expected version ${candidate.baseBriefVersion}, found version ${currentBrief.version}.`;
    }
    const currentHash = buildDiagnosisEditorialBriefMaterialHash(currentBrief);
    if (currentHash !== candidate.baseBriefMaterialHash) {
      return `${EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE} Base material hash changed.`;
    }
    return null;
  }

  private async applyMaterial(
    tx: Prisma.TransactionClient,
    candidate: {
      diagnosisRegistryId: string;
      proposedBrief: Prisma.JsonValue;
      resolvedMimics: Prisma.JsonValue | null;
      mimicResolutionDecisions?: CandidateMimicResolutionDecision[];
    },
    currentBrief: DiagnosisEditorialBrief | null,
  ) {
    const material = this.materialFromCandidate(candidate);
    if (!currentBrief) {
      return tx.diagnosisEditorialBrief.create({
        data: {
          diagnosisRegistry: {
            connect: { id: candidate.diagnosisRegistryId },
          },
          ...material,
          status: 'NEEDS_REVIEW',
          version: 1,
        },
      });
    }

    return tx.diagnosisEditorialBrief.update({
      where: { id: currentBrief.id },
      data: {
        ...material,
        status: 'NEEDS_REVIEW',
        version: { increment: 1 },
      },
    });
  }

  private materialFromCandidate(candidate: {
    proposedBrief: Prisma.JsonValue;
    resolvedMimics: Prisma.JsonValue | null;
    mimicResolutionDecisions?: CandidateMimicResolutionDecision[];
  }): Omit<
    Prisma.DiagnosisEditorialBriefCreateInput,
    'diagnosisRegistry' | 'status'
  > {
    const proposed = this.asRecord(candidate.proposedBrief);
    const payload = this.asRecord(proposed.mappedBriefPayload);
    const safeResolvedMimicIds = this.safeResolvedMimicIds(
      candidate.resolvedMimics,
      candidate.mimicResolutionDecisions ?? [],
    );
    const summary = this.stringValue(payload.summary);
    if (!summary) {
      throw new ConflictException('Editorial Brief candidate proposal is missing summary');
    }
    return {
      summary,
      learningGoals: this.arrayValue(payload.learningGoals),
      requiredTeachingRuleIds: this.arrayValue(payload.requiredTeachingRuleIds),
      requiredMimicIds: safeResolvedMimicIds,
      requiredPitfalls: this.arrayValue(payload.requiredPitfalls),
      keyInvestigations: this.arrayValue(payload.keyInvestigations),
      managementAnchors: this.arrayValue(payload.managementAnchors),
      difficultyGuidance: this.arrayValue(payload.difficultyGuidance),
      caseGenerationGuidance: this.arrayValue(payload.caseGenerationGuidance),
      educationGuidance: this.arrayValue(payload.educationGuidance),
      graphGuidance: this.arrayValue(payload.graphGuidance),
      version: 1,
    };
  }

  private safeResolvedMimicIds(
    value: Prisma.JsonValue | null,
    reviewerResolutions: CandidateMimicResolutionDecision[] = [],
  ) {
    const automatic = !Array.isArray(value)
      ? []
      : value
          .map((item) => {
            const record = this.asRecord(item);
            return this.stringValue(record.diagnosisRegistryId);
          })
          .filter((item): item is string => Boolean(item));
    return [
      ...new Set(
        [
          ...automatic,
          ...reviewerResolutions
            .map((resolution) => resolution.selectedDiagnosisRegistryId)
            .filter(Boolean),
        ],
      ),
    ];
  }

  private mimicProposalAt(
    proposedBrief: Prisma.JsonValue,
    index: number,
  ): Record<string, unknown> | null {
    return this.mimicProposalRows(proposedBrief)[index] ?? null;
  }

  private mimicProposalRows(
    proposedBrief: Prisma.JsonValue,
  ): Array<Record<string, unknown>> {
    const proposed = this.asRecord(proposedBrief);
    const generatedDraft = this.asRecord(proposed.generatedDraft);
    const provenance = this.asRecord(proposed.provenance);
    const rows = [
      ...this.recordArray(proposed.proposedMimicResolutions),
      ...this.recordArray(provenance.proposedMimicResolutions),
    ];
    return rows.length ? rows : this.recordArray(generatedDraft.importantMimics);
  }

  private mimicProposalName(proposal: Record<string, unknown>) {
    return (
      this.stringValue(proposal.proposedName) ??
      this.stringValue(proposal.name) ??
      this.stringValue(proposal.diagnosis)
    );
  }

  private recordArray(value: unknown): Array<Record<string, unknown>> {
    return Array.isArray(value)
      ? value
          .map((item) => this.asRecord(item))
          .filter((item) => Object.keys(item).length)
      : [];
  }

  private async markCommandSuccess(
    tx: Prisma.TransactionClient,
    commandId: string,
    candidate: {
      resultingBriefId: string | null;
      resultingBriefVersion: number | null;
    },
  ) {
    await tx.diagnosisEditorialBriefCandidateApplicationCommand.update({
      where: { id: commandId },
      data: {
        status: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultBriefId: candidate.resultingBriefId,
        resultBriefVersion: candidate.resultingBriefVersion,
        completedAt: new Date(),
      },
    });
  }

  private async markCommandConflict(
    tx: Prisma.TransactionClient,
    commandId: string,
    candidateId: string,
    conflict: string,
  ) {
    await tx.diagnosisEditorialBriefCandidate.update({
      where: { id: candidateId },
      data: {
        applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT,
        applicationFailureReason: conflict,
      },
    });
    await tx.diagnosisEditorialBriefCandidateApplicationCommand.update({
      where: { id: commandId },
      data: {
        status: DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT,
        conflictReason: conflict,
        completedAt: new Date(),
      },
    });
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

  private asRecord(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return {};
    }
    return value as Record<string, unknown>;
  }

  private stringValue(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private arrayValue(value: unknown): Prisma.InputJsonValue {
    return (Array.isArray(value) ? value : []) as Prisma.InputJsonValue;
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

  private staleConflict(reason?: string | null) {
    return new ConflictException({
      code: EDITORIAL_BRIEF_CANDIDATE_STALE_CODE,
      message: reason ?? EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE,
    });
  }

  private applicationConflict(reason?: string | null) {
    if (reason?.startsWith(EDITORIAL_BRIEF_CANDIDATE_STALE_MESSAGE)) {
      return this.staleConflict(reason);
    }
    return new ConflictException(
      reason ?? 'Editorial Brief candidate application cannot be completed',
    );
  }
}
