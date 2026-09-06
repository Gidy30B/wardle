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
      diagnosisEditorialBriefCandidateMimicResolutionDecisionRecord: {
        create: jest.fn(),
      },
      diagnosisEditorialBriefCandidate: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      diagnosisEditorialBriefCandidateApplicationCommand: {
        create: jest.fn(),
        update: jest.fn(),
      },
      diagnosisEditorialBrief: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      diagnosisRegistry: {
        findUnique: jest.fn(),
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

  it('records reviewer mimic identity resolution without mutating candidate material or Brief authority', async () => {
    const { tx, service } = buildService();
    const candidate = candidateRow({
      proposedBrief: {
        proposedMimicResolutions: [
          {
            proposedName: 'Blue sclera mimic',
            resolution: { status: 'UNRESOLVED' },
          },
        ],
      },
      mimicResolutionDecisions: [],
    });
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);
    tx.diagnosisRegistry.findUnique.mockResolvedValue({
      id: 'mimic-2',
      active: true,
      status: 'ACTIVE',
    });
    tx.diagnosisEditorialBriefCandidate.findUniqueOrThrow.mockResolvedValue({
      ...candidate,
      mimicResolutionDecisions: [
        {
          id: 'resolution-1',
          proposedMimicIndex: 0,
          originalProposedDiagnosis: 'Blue sclera mimic',
          selectedDiagnosisRegistryId: 'mimic-2',
          reviewerUserId: 'reviewer-1',
          rationale: 'Existing active Registry identity.',
        },
      ],
    });

    const result = await service.resolveMimicIdentity({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      proposedMimicIndex: 0,
      selectedDiagnosisRegistryId: 'mimic-2',
      rationale: ' Existing active Registry identity. ',
      reviewerUserId: 'reviewer-1',
    });

    expect(
      tx.diagnosisEditorialBriefCandidateMimicResolutionDecisionRecord.create,
    ).toHaveBeenCalledWith({
      data: {
        candidateId: 'candidate-1',
        proposedMimicIndex: 0,
        originalProposedDiagnosis: 'Blue sclera mimic',
        selectedDiagnosisRegistryId: 'mimic-2',
        reviewerUserId: 'reviewer-1',
        rationale: 'Existing active Registry identity.',
      },
    });
    expect(tx.diagnosisEditorialBriefCandidate.update).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(result.mimicResolutionDecisions).toHaveLength(1);
  });

  it('rejects reviewer mimic resolution after candidate acceptance', async () => {
    const { tx, service } = buildService();
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      acceptedCandidate({
        proposedBrief: {
          proposedMimicResolutions: [
            {
              proposedName: 'Blue sclera mimic',
              resolution: { status: 'UNRESOLVED' },
            },
          ],
        },
        mimicResolutionDecisions: [],
      }),
    );

    await expect(
      service.resolveMimicIdentity({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
        proposedMimicIndex: 0,
        selectedDiagnosisRegistryId: 'mimic-2',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      tx.diagnosisEditorialBriefCandidateMimicResolutionDecisionRecord.create,
    ).not.toHaveBeenCalled();
  });

  it('requires an existing active Registry identity for reviewer mimic resolution', async () => {
    const { tx, service } = buildService();
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({
        proposedBrief: {
          proposedMimicResolutions: [
            {
              proposedName: 'Blue sclera mimic',
              resolution: { status: 'UNRESOLVED' },
            },
          ],
        },
        mimicResolutionDecisions: [],
      }),
    );
    tx.diagnosisRegistry.findUnique.mockResolvedValue({
      id: 'mimic-2',
      active: false,
      status: 'ACTIVE',
    });

    await expect(
      service.resolveMimicIdentity({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
        proposedMimicIndex: 0,
        selectedDiagnosisRegistryId: 'mimic-2',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      tx.diagnosisEditorialBriefCandidateMimicResolutionDecisionRecord.create,
    ).not.toHaveBeenCalled();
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

  it('rejects candidate review through a different diagnosis route', async () => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({ diagnosisRegistryId: 'registry-2' }),
    );

    await expect(
      service.reviewCandidate({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
        decision: DiagnosisEditorialBriefCandidateReviewDecision.ACCEPT,
        rationale: 'Looks ready.',
        reviewerUserId: 'reviewer-1',
      }),
    ).rejects.toThrow('Editorial Brief candidate not found');
    expect(
      tx.diagnosisEditorialBriefCandidateReviewDecisionRecord.create,
    ).not.toHaveBeenCalled();
  });

  it('applies an accepted no-base candidate as a NEEDS_REVIEW governed Brief', async () => {
    const { prisma, tx, service } = buildService();
    const candidate = acceptedCandidate({
      proposedBrief: proposedBriefPayload({
        requiredMimicIds: ['unsafe-from-payload'],
      }),
      resolvedMimics: [
        { diagnosisRegistryId: 'mimic-1' },
        { diagnosisRegistryId: 'mimic-1' },
        { status: 'AMBIGUOUS', proposedName: 'not safe' },
      ],
    });
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-1' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);
    tx.diagnosisEditorialBriefCandidate.updateMany.mockResolvedValue({ count: 1 });
    tx.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);
    tx.diagnosisEditorialBrief.create.mockResolvedValue(
      briefRow({ id: 'brief-created', version: 1, status: 'NEEDS_REVIEW' }),
    );
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({
        ...candidate,
        applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultingBriefId: 'brief-created',
        resultingBriefVersion: 1,
      }),
    );

    const result = await service.applyCandidate({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-1',
      actorUserId: 'editor-1',
    });

    expect(tx.diagnosisEditorialBrief.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        diagnosisRegistry: { connect: { id: 'registry-1' } },
        summary: 'Candidate summary.',
        requiredMimicIds: ['mimic-1'],
        status: 'NEEDS_REVIEW',
        version: 1,
      }),
    });
    expect(
      tx.diagnosisEditorialBriefCandidateApplicationCommand.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        candidateId: 'candidate-1',
        commandIdempotencyKey: 'apply-1',
        expectedBaseBriefId: null,
        expectedBaseBriefVersion: null,
        expectedBaseBriefMaterialHash: null,
        status: DiagnosisEditorialBriefCandidateApplicationStatus.PENDING,
      }),
    });
    expect(tx.diagnosisEditorialBriefCandidate.update).toHaveBeenCalledWith({
      where: { id: 'candidate-1' },
      data: expect.objectContaining({
        applicationStatus:
          DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultingBriefId: 'brief-created',
        resultingBriefVersion: 1,
      }),
    });
    expect(tx.diagnosisEditorialBriefCandidate.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reviewStatus: DiagnosisEditorialBriefCandidateStatus.APPLIED,
        }),
      }),
    );
    expect(result.resultingBriefId).toBe('brief-created');
  });

  it('applies reviewer-resolved mimic identities into governed material with dedupe', async () => {
    const { prisma, tx, service } = buildService();
    const candidate = acceptedCandidate({
      proposedBrief: proposedBriefPayload({
        requiredMimicIds: ['unsafe-from-payload'],
      }),
      resolvedMimics: [{ diagnosisRegistryId: 'mimic-1' }],
      mimicResolutionDecisions: [
        { selectedDiagnosisRegistryId: 'mimic-1' },
        { selectedDiagnosisRegistryId: 'mimic-2' },
      ],
    });
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-1' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);
    tx.diagnosisEditorialBriefCandidate.updateMany.mockResolvedValue({ count: 1 });
    tx.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);
    tx.diagnosisEditorialBrief.create.mockResolvedValue(
      briefRow({ id: 'brief-created', version: 1, status: 'NEEDS_REVIEW' }),
    );
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({
        ...candidate,
        applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultingBriefId: 'brief-created',
        resultingBriefVersion: 1,
      }),
    );

    await service.applyCandidate({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-1',
      actorUserId: 'editor-1',
    });

    expect(tx.diagnosisEditorialBrief.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requiredMimicIds: ['mimic-1', 'mimic-2'],
      }),
    });
  });

  it('does not apply candidates that have not been accepted', async () => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-1' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow(),
    );

    await expect(
      service.applyCandidate({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
        idempotencyKey: 'apply-1',
        actorUserId: 'editor-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(
      tx.diagnosisEditorialBriefCandidateApplicationCommand.update,
    ).toHaveBeenCalledWith({
      where: { id: 'command-1' },
      data: expect.objectContaining({
        status: DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT,
      }),
    });
  });

  it('records a stale-base conflict when a no-base candidate sees a current Brief', async () => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-1' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      acceptedCandidate(),
    );
    tx.diagnosisEditorialBriefCandidate.updateMany.mockResolvedValue({ count: 1 });
    tx.diagnosisEditorialBrief.findUnique.mockResolvedValue(briefRow());

    await expect(
      service.applyCandidate({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
        idempotencyKey: 'apply-1',
        actorUserId: 'editor-1',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'EDITORIAL_BRIEF_CANDIDATE_STALE_BASE',
      }),
    });
    expect(tx.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBriefCandidate.update).toHaveBeenCalledWith({
      where: { id: 'candidate-1' },
      data: expect.objectContaining({
        applicationStatus:
          DiagnosisEditorialBriefCandidateApplicationStatus.CONFLICT,
      }),
    });
  });

  it('updates an exact approved base into NEEDS_REVIEW with one version increment', async () => {
    const { prisma, tx, service } = buildService();
    const currentBrief = briefRow({ status: 'APPROVED', version: 3 });
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(currentBrief);
    const candidate = acceptedCandidate({
      baseBriefId: currentBrief.id,
      baseBriefVersion: currentBrief.version,
      baseBriefMaterialHash: materialHash,
    });
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-1' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);
    tx.diagnosisEditorialBriefCandidate.updateMany.mockResolvedValue({ count: 1 });
    tx.diagnosisEditorialBrief.findUnique.mockResolvedValue(currentBrief);
    tx.diagnosisEditorialBrief.update.mockResolvedValue(
      briefRow({ id: currentBrief.id, status: 'NEEDS_REVIEW', version: 4 }),
    );
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      candidateRow({
        ...candidate,
        applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultingBriefId: currentBrief.id,
        resultingBriefVersion: 4,
      }),
    );

    await service.applyCandidate({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-1',
      actorUserId: 'editor-1',
    });

    expect(tx.diagnosisEditorialBrief.update).toHaveBeenCalledWith({
      where: { id: 'brief-1' },
      data: expect.objectContaining({
        status: 'NEEDS_REVIEW',
        version: { increment: 1 },
      }),
    });
  });

  it('replays a successful application command without mutating the Brief again', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      {
        id: 'command-1',
        candidateId: 'candidate-1',
        commandFingerprint:
          '{"action":"APPLY_DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE","candidateId":"candidate-1"}',
        status: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
      },
    );
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(
      acceptedCandidate({
        applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultingBriefId: 'brief-1',
        resultingBriefVersion: 1,
      }),
    );

    const result = await service.applyCandidate({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-1',
      actorUserId: 'editor-1',
    });

    expect(result.resultingBriefId).toBe('brief-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
  });

  it('records a new command success for an already-applied candidate without duplicate mutation', async () => {
    const { prisma, tx, service } = buildService();
    const candidate = acceptedCandidate({
      applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
      resultingBriefId: 'brief-1',
      resultingBriefVersion: 2,
    });
    prisma.diagnosisEditorialBriefCandidateApplicationCommand.findUnique.mockResolvedValue(
      null,
    );
    tx.diagnosisEditorialBriefCandidateApplicationCommand.create.mockResolvedValue(
      { id: 'command-2' },
    );
    tx.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);
    prisma.diagnosisEditorialBriefCandidate.findUnique.mockResolvedValue(candidate);

    await service.applyCandidate({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      idempotencyKey: 'apply-2',
      actorUserId: 'editor-1',
    });

    expect(tx.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(tx.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(
      tx.diagnosisEditorialBriefCandidateApplicationCommand.update,
    ).toHaveBeenCalledWith({
      where: { id: 'command-2' },
      data: expect.objectContaining({
        status: DiagnosisEditorialBriefCandidateApplicationStatus.SUCCESS,
        resultBriefId: 'brief-1',
        resultBriefVersion: 2,
      }),
    });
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

function acceptedCandidate(overrides: Record<string, unknown> = {}) {
  return candidateRow({
    reviewStatus: DiagnosisEditorialBriefCandidateStatus.ACCEPTED,
    acceptedAt: new Date('2026-01-01T00:00:00.000Z'),
    acceptedByUserId: 'reviewer-1',
    proposedBrief: proposedBriefPayload(),
    ...overrides,
  });
}

function proposedBriefPayload(overrides: Record<string, unknown> = {}) {
  return {
    generatedDraft: {
      targetDiagnosis: 'Candidate diagnosis',
    },
    mappedBriefPayload: {
      summary: 'Candidate summary.',
      learningGoals: ['Goal one'],
      requiredTeachingRuleIds: ['rule-1'],
      requiredMimicIds: ['mimic-from-payload'],
      requiredPitfalls: ['pitfall-1'],
      keyInvestigations: ['investigation-1'],
      managementAnchors: ['management-1'],
      difficultyGuidance: ['difficulty-1'],
      caseGenerationGuidance: ['case-1'],
      educationGuidance: ['education-1'],
      graphGuidance: ['graph-1'],
      ...overrides,
    },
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
