import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  DiagnosisEditorialBriefCandidateApplicationStatus,
  DiagnosisEditorialBriefCandidateReviewDecision,
  DiagnosisEditorialBriefCandidateStatus,
  ValidationOutcome,
} from '@prisma/client';
import { DiagnosisEditorialBriefCandidateService } from './diagnosis-editorial-brief-candidate.service';
import { buildDiagnosisEditorialBriefMaterialHash } from './diagnosis-editorial-brief-material';

describe('DiagnosisEditorialBriefCandidateService', () => {
  function buildService() {
    const tx = {
      diagnosisEditorialBriefCandidateReviewDecisionRecord: {
        create: jest.fn(),
      },
      diagnosisEditorialBriefCandidate: {
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
    };
    const prisma = {
      diagnosisEditorialBrief: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      diagnosisEditorialBriefCandidate: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      diagnosisEditorialBriefCandidateApplicationCommand: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    return {
      prisma,
      tx,
      service: new DiagnosisEditorialBriefCandidateService(prisma as never),
    };
  }

  it('creates a candidate when no governed Brief exists', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);
    prisma.diagnosisEditorialBriefCandidate.create.mockImplementation(
      ({ data }) => Promise.resolve(candidateRow(data)),
    );

    const result = await service.createCandidate(candidateInput());

    expect(prisma.diagnosisEditorialBrief.findUnique).toHaveBeenCalledWith({
      where: { diagnosisRegistryId: 'registry-1' },
    });
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBriefCandidate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          baseBriefId: null,
          baseBriefVersion: null,
          baseBriefMaterialHash: null,
          proposedBrief: expect.objectContaining({
            learningGoals: expect.arrayContaining(['Use discriminators.']),
          }),
        }),
      }),
    );
    expect(result.baseBriefId).toBeNull();
  });

  it('creates a candidate against an exact base governed Brief', async () => {
    const { prisma, service } = buildService();
    const brief = briefRow({ version: 3 });
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(brief);
    prisma.diagnosisEditorialBriefCandidate.create.mockImplementation(
      ({ data }) =>
        Promise.resolve(
          candidateRow({
            ...data,
            baseBriefId: brief.id,
            baseBriefVersion: data.baseBriefVersion,
            baseBriefMaterialHash: data.baseBriefMaterialHash,
          }),
        ),
    );

    const result = await service.createCandidate(candidateInput());

    expect(result.baseBriefId).toBe('brief-1');
    expect(result.baseBriefVersion).toBe(3);
    expect(result.baseBriefMaterialHash).toBe(
      buildDiagnosisEditorialBriefMaterialHash(brief),
    );
    expect(result.baseBriefMaterialHash).toHaveLength(64);
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
  });

  it('uses a captured base snapshot without rereading the current Brief', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBriefCandidate.create.mockImplementation(
      ({ data }) => Promise.resolve(candidateRow(data)),
    );

    const result = await service.createCandidate({
      ...candidateInput(),
      baseBriefSnapshot: {
        baseBriefId: 'brief-before-provider',
        baseBriefVersion: 3,
        baseBriefMaterialHash: 'hash-before-provider',
      },
    });

    expect(prisma.diagnosisEditorialBrief.findUnique).not.toHaveBeenCalled();
    expect(result.baseBriefId).toBe('brief-before-provider');
    expect(result.baseBriefVersion).toBe(3);
    expect(result.baseBriefMaterialHash).toBe('hash-before-provider');
  });

  it.each([
    [
      DiagnosisEditorialBriefCandidateReviewDecision.ACCEPT,
      DiagnosisEditorialBriefCandidateStatus.ACCEPTED,
    ],
    [
      DiagnosisEditorialBriefCandidateReviewDecision.REQUEST_CHANGES,
      DiagnosisEditorialBriefCandidateStatus.NEEDS_CHANGES,
    ],
    [
      DiagnosisEditorialBriefCandidateReviewDecision.REJECT,
      DiagnosisEditorialBriefCandidateStatus.REJECTED,
    ],
  ])('records %s as an append-only decision without mutating Brief', async (
    decision,
    nextStatus,
  ) => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow(),
    );
    tx.diagnosisEditorialBriefCandidateReviewDecisionRecord.create.mockResolvedValue(
      {
        id: 'decision-1',
        decidedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    );
    tx.diagnosisEditorialBriefCandidate.findUniqueOrThrow.mockResolvedValue(
      candidateRow({ reviewStatus: nextStatus }),
    );

    const result = await service.reviewCandidate({
      candidateId: 'candidate-1',
      decision,
      rationale: 'Reviewer rationale.',
      reviewerUserId: 'reviewer-1',
    });

    expect(
      tx.diagnosisEditorialBriefCandidateReviewDecisionRecord.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        candidateId: 'candidate-1',
        decision,
        rationale: 'Reviewer rationale.',
        reviewerUserId: 'reviewer-1',
      }),
    });
    expect(tx.diagnosisEditorialBriefCandidate.update).toHaveBeenCalledWith({
      where: { id: 'candidate-1' },
      data: expect.objectContaining({
        reviewStatus: nextStatus,
        latestReviewDecisionId: 'decision-1',
      }),
    });
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(result.reviewStatus).toBe(nextStatus);
  });

  it('rejects empty review rationale', async () => {
    const { service } = buildService();

    await expect(
      service.reviewCandidate({
        candidateId: 'candidate-1',
        decision: DiagnosisEditorialBriefCandidateReviewDecision.ACCEPT,
        rationale: ' ',
        reviewerUserId: 'reviewer-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates an idempotent application command without applying material', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({
        baseBriefId: 'brief-1',
        baseBriefVersion: 2,
        baseBriefMaterialHash: 'hash-1',
      }),
    );
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.create.mockImplementation(
      ({ data }) => Promise.resolve({ id: 'command-1', ...data }),
    );

    const result = await service.openApplicationCommand({
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-1',
      actorUserId: 'actor-1',
    });

    expect(result).toEqual(
      expect.objectContaining({
        candidateId: 'candidate-1',
        commandIdempotencyKey: 'apply-1',
        expectedBaseBriefId: 'brief-1',
        expectedBaseBriefVersion: 2,
        expectedBaseBriefMaterialHash: 'hash-1',
        status: DiagnosisEditorialBriefCandidateApplicationStatus.PENDING,
      }),
    );
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
  });

  it('replays an existing application command with the same fingerprint', async () => {
    const { prisma, service } = buildService();
    const existingCommand = {
      id: 'command-1',
      candidateId: 'candidate-1',
      commandIdempotencyKey: 'apply-1',
      commandFingerprint:
        '{"action":"APPLY_DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE","candidateId":"candidate-1"}',
    };
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      existingCommand,
    );

    await expect(
      service.openApplicationCommand({
        candidateId: 'candidate-1',
        idempotencyKey: 'apply-1',
        actorUserId: 'actor-1',
      }),
    ).resolves.toBe(existingCommand);
    expect(
      prisma.diagnosisEditorialBriefCandidateApplicationCommand.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects an idempotency key reused for a different candidate', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      {
        id: 'command-1',
        candidateId: 'candidate-2',
        commandFingerprint:
          '{"action":"APPLY_DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE","candidateId":"candidate-2"}',
      },
    );

    await expect(
      service.openApplicationCommand({
        candidateId: 'candidate-1',
        idempotencyKey: 'apply-1',
        actorUserId: 'actor-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

function candidateInput() {
  return {
    diagnosisRegistryId: 'registry-1',
    proposedBrief: {
      summary: 'Draft educational intent.',
      learningGoals: ['Use discriminators.'],
    },
    inputContext: {
      diagnosisRegistryId: 'registry-1',
      source: 'test',
    },
    resolvedMimics: [
      {
        name: 'Resolved mimic',
        diagnosisRegistryId: 'mimic-1',
      },
    ],
    unresolvedMimics: ['Unresolved mimic'],
    validation: {
      status: ValidationOutcome.PASSED,
      blockers: [],
      warnings: [],
      summary: {
        status: 'PASS',
      },
    },
    generationPurpose: 'AI_EDITORIAL_BRIEF_BOOTSTRAP',
    generationProvider: 'openai',
    generationModel: 'gpt-4o-mini',
    generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
    promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
    generatedAt: new Date('2026-01-01T00:00:00.000Z'),
    createdByUserId: 'user-1',
  };
}

function candidateRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'candidate-1',
    diagnosisRegistryId: 'registry-1',
    baseBriefId: null,
    baseBriefVersion: null,
    baseBriefMaterialHash: null,
    generationPurpose: 'AI_EDITORIAL_BRIEF_BOOTSTRAP',
    generationProvider: 'openai',
    generationModel: 'gpt-4o-mini',
    generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
    promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
    generatedAt: new Date('2026-01-01T00:00:00.000Z'),
    inputContext: {},
    contextHash: 'context-hash',
    sourceArtifactIds: null,
    proposedBrief: {},
    resolvedMimics: [],
    unresolvedMimics: [],
    validationStatus: ValidationOutcome.PASSED,
    validationSummary: {},
    validationBlockers: [],
    validationWarnings: [],
    validationMetadata: null,
    reviewStatus: DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW,
    latestReviewDecisionId: null,
    acceptedAt: null,
    acceptedByUserId: null,
    supersededByCandidateId: null,
    applicationStatus:
      DiagnosisEditorialBriefCandidateApplicationStatus.NOT_REQUESTED,
    appliedAt: null,
    appliedByUserId: null,
    resultingBriefId: null,
    resultingBriefVersion: null,
    applicationFailureReason: null,
    createdByUserId: 'user-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function briefRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'brief-1',
    diagnosisRegistryId: 'registry-1',
    summary: 'Teach a specific diagnostic pattern.',
    learningGoals: ['Goal one', 'Goal two'],
    requiredTeachingRuleIds: ['rule-1'],
    requiredMimicIds: ['mimic-1'],
    requiredPitfalls: ['pitfall-1'],
    keyInvestigations: ['investigation-1'],
    managementAnchors: ['management-1'],
    difficultyGuidance: ['difficulty-1'],
    caseGenerationGuidance: ['case-1'],
    educationGuidance: ['education-1'],
    graphGuidance: ['graph-1'],
    status: 'APPROVED',
    version: 1,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}
