import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { GeneratedTeachingRuleCandidates } from './diagnosis-teaching-rule-generation.service';
import { buildDiagnosisTeachingRuleMaterialHash } from './diagnosis-teaching-rule-material';
import { TeachingRulesAdminService } from './teaching-rules-admin.service';

const diagnosisRegistryId = '11111111-1111-4111-8111-111111111111';
const ruleId = '22222222-2222-4222-8222-222222222222';
const revisionId = '33333333-3333-4333-8333-333333333333';
const structuredDifferential = {
  diagnosis: 'Nutritional Vitamin D Deficiency Rickets',
  whyConfused: 'Both can cause fragility fractures.',
  keySeparator: 'Low vitamin D with metaphyseal radiographic change.',
  diagnosisRegistryId: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
};
const defaultMaterialHash = buildDiagnosisTeachingRuleMaterialHash({
  title: 'Potassium before insulin',
  category: 'management_concept',
  importance: 'critical',
  rationale: 'Insulin can worsen hypokalemia.',
  acceptableManifestations: ['check potassium before insulin'],
  requiredDifferentials: [],
  expectedEvidence: {},
  difficultyHints: {},
  sourceConcepts: [],
  avoidTooEarly: false,
  appliesToEducation: true,
  appliesToCaseGeneration: true,
  appliesToGraph: false,
  source: 'EDITOR_CREATED',
});

describe('TeachingRulesAdminService', () => {
  function buildRevision(overrides: Record<string, unknown> = {}) {
    return {
      id: revisionId,
      teachingRuleId: ruleId,
      revisionNumber: 1,
      baseRevisionId: null,
      title: 'Potassium before insulin',
      category: 'management_concept',
      importance: 'critical',
      rationale: 'Insulin can worsen hypokalemia.',
      acceptableManifestations: ['check potassium before insulin'],
      requiredDifferentials: [],
      expectedEvidence: {},
      difficultyHints: {},
      sourceConcepts: [],
      avoidTooEarly: false,
      appliesToEducation: true,
      appliesToCaseGeneration: true,
      appliesToGraph: false,
      source: 'EDITOR_CREATED',
      materialHash: defaultMaterialHash,
      provenance: {},
      captureReason: 'INITIAL_CREATE',
      createdByUserId: null,
      createdAt: new Date('2026-06-01T00:00:00.000Z'),
      ...overrides,
    };
  }

  function buildReviewDecision(overrides: Record<string, unknown> = {}) {
    return {
      id: '44444444-4444-4444-8444-444444444444',
      teachingRuleId: ruleId,
      teachingRuleRevisionId: revisionId,
      revisionNumber: 1,
      materialHashAtDecision: defaultMaterialHash,
      decision: 'APPROVE',
      actorUserId: 'senior-1',
      rationale: null,
      idempotencyKey: 'approve-r1',
      occurredAt: new Date('2026-06-01T00:00:00.000Z'),
      createdAt: new Date('2026-06-01T00:00:00.000Z'),
      ...overrides,
    };
  }

  function buildRule(overrides: Record<string, unknown> = {}) {
    const currentRevision = buildRevision();
    return {
      id: ruleId,
      diagnosisRegistryId,
      currentRevisionId: revisionId,
      stableKey: 'potassium_before_insulin',
      title: 'Potassium before insulin',
      category: 'management_concept',
      importance: 'critical',
      rationale: 'Insulin can worsen hypokalemia.',
      acceptableManifestations: ['check potassium before insulin'],
      requiredDifferentials: [],
      expectedEvidence: {},
      difficultyHints: {},
      sourceConcepts: [],
      avoidTooEarly: false,
      appliesToEducation: true,
      appliesToCaseGeneration: true,
      appliesToGraph: false,
      status: 'NEEDS_REVIEW',
      source: 'EDITOR_CREATED',
      version: 1,
      createdAt: new Date('2026-06-01T00:00:00.000Z'),
      updatedAt: new Date('2026-06-01T00:00:00.000Z'),
      currentRevision,
      revisions: [currentRevision],
      reviewDecisions: [],
      ...overrides,
    };
  }

  function buildService(
    generation: GeneratedTeachingRuleCandidates = generatedRules(),
    initialRule = buildRule(),
  ) {
    let lastRule = initialRule;
    const prisma = {
      diagnosisRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: diagnosisRegistryId,
          canonicalName: 'diabetic ketoacidosis',
          displayLabel: 'Diabetic Ketoacidosis',
          specialty: null,
          category: null,
          bodySystem: null,
          clinicalSetting: null,
          difficultyBand: null,
          aliases: [{ term: 'DKA' }],
        }),
      },
      diagnosisTeachingRule: {
        findMany: jest.fn().mockResolvedValue([initialRule]),
        findUnique: jest.fn().mockResolvedValue(initialRule),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) => {
            lastRule = buildRule({
              ...data,
              diagnosisRegistryId,
              currentRevisionId: null,
              currentRevision: null,
              revisions: [],
            });
            return Promise.resolve(lastRule);
          }),
        update: jest.fn().mockImplementation(({ data }) => {
          lastRule = buildRule({
            ...lastRule,
            ...data,
            currentRevision: data?.currentRevisionId
              ? buildRevision({ id: data.currentRevisionId })
              : lastRule.currentRevision,
          });
          return Promise.resolve(lastRule);
        }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(initialRule),
      },
      diagnosisTeachingRuleRevision: {
        upsert: jest
          .fn()
          .mockImplementation(({ create }) =>
            Promise.resolve(buildRevision(create)),
          ),
      },
      diagnosisTeachingRuleRevisionReviewDecision: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve(buildReviewDecision(data)),
          ),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };
    const curriculumProvider = {
      getRules: jest.fn().mockResolvedValue({
        teachingUnits: [{ id: 'potassium_before_insulin' }],
      }),
    };
    const seedService = {
      seedLegacyTeachingRulesForDiagnosis: jest
        .fn()
        .mockResolvedValue({ rulesUpserted: 1 }),
    };
    const briefService = {
      getApprovedBriefContext: jest.fn().mockResolvedValue({
        id: 'brief-1',
        status: 'APPROVED',
        version: 1,
        summary: 'DKA requires ketosis with metabolic acidosis.',
        learningGoals: ['Distinguish DKA from HHS.'],
        requiredTeachingRuleIds: [],
        requiredMimicIds: ['HHS'],
        requiredPitfalls: ['Potassium can fall after insulin'],
        keyInvestigations: ['beta-hydroxybutyrate'],
        managementAnchors: ['potassium check before insulin'],
        difficultyGuidance: [],
        caseGenerationGuidance: [],
        educationGuidance: [],
        graphGuidance: [],
      }),
    };
    const lifecyclePolicy = {
      assertTeachingRuleGenerationReady: jest.fn().mockResolvedValue({}),
    };
    const generationService = {
      generate: jest.fn().mockResolvedValue(generation),
      recordSuccessfulAudit: jest.fn().mockResolvedValue(undefined),
    };

    return {
      prisma,
      curriculumProvider,
      seedService,
      briefService,
      generationService,
      lifecyclePolicy,
      service: new TeachingRulesAdminService(
        prisma as never,
        curriculumProvider as never,
        seedService as never,
        undefined,
        undefined,
        briefService as never,
        generationService as never,
        lifecyclePolicy as never,
      ),
    };
  }

  it('lists rules for diagnosis', async () => {
    const { service } = buildService();

    const result = await service.listRules(diagnosisRegistryId);

    expect(result.rules).toHaveLength(1);
    expect(result.rules[0]).toEqual(
      expect.objectContaining({
        stableKey: 'potassium_before_insulin',
        createdAt: '2026-06-01T00:00:00.000Z',
      }),
    );
  });

  it('creates a manual rule', async () => {
    const { prisma, service } = buildService();

    await service.createRule(diagnosisRegistryId, {
      stableKey: 'dka_vs_hhs',
      title: 'DKA vs HHS',
      category: 'differential_concept',
      importance: 'critical',
      acceptableManifestations: ['HHS lacks prominent ketoacidosis'],
    });

    expect(prisma.diagnosisTeachingRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stableKey: 'dka_vs_hhs',
          status: 'NEEDS_REVIEW',
          source: 'EDITOR_CREATED',
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          revisionNumber: 1,
          title: 'DKA vs HHS',
          captureReason: 'INITIAL_CREATE',
        }),
        update: {},
      }),
    );
    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currentRevisionId: revisionId,
          version: 1,
        }),
      }),
    );
  });

  it('material edit creates a new current revision without changing revision 1', async () => {
    const { prisma, service } = buildService();

    await service.updateRule(ruleId, {
      title: 'Potassium safety before insulin',
      importance: 'high',
      expectedVersion: 1,
      expectedCurrentRevisionId: revisionId,
    });

    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ruleId },
        data: expect.objectContaining({
          title: 'Potassium safety before insulin',
          importance: 'high',
          status: 'NEEDS_REVIEW',
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          revisionNumber: 2,
          baseRevisionId: revisionId,
          title: 'Potassium safety before insulin',
          importance: 'high',
          captureReason: 'MATERIAL_CHANGE',
        }),
        update: {},
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.update).toBeUndefined();
    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currentRevisionId: revisionId,
          version: 2,
        }),
      }),
    );
  });

  it.each([
    ['rationale', { rationale: 'Use labs and x-ray pattern to separate rickets.' }],
    ['title', { title: 'Separate OI from vitamin D deficiency rickets' }],
  ])(
    'material edit of %s preserves omitted structured required differentials',
    async (_field, update) => {
      const ruleWithStructuredDifferential = buildRule({
        requiredDifferentials: [structuredDifferential],
        currentRevision: buildRevision({
          requiredDifferentials: [structuredDifferential],
        }),
      });
      const { prisma, service } = buildService(
        generatedRules(),
        ruleWithStructuredDifferential,
      );

      await service.updateRule(ruleId, {
        ...update,
        expectedVersion: 1,
        expectedCurrentRevisionId: revisionId,
      });

      expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: ruleId },
          data: expect.not.objectContaining({
            requiredDifferentials: expect.anything(),
          }),
        }),
      );
      expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            revisionNumber: 2,
            baseRevisionId: revisionId,
            requiredDifferentials: [structuredDifferential],
          }),
          update: {},
        }),
      );
    },
  );

  it('material edit can explicitly replace structured required differentials', async () => {
    const ruleWithStructuredDifferential = buildRule({
      requiredDifferentials: [structuredDifferential],
      currentRevision: buildRevision({
        requiredDifferentials: [structuredDifferential],
      }),
    });
    const replacement = [
      {
        diagnosisRegistryId: '99999999-9999-4999-8999-999999999999',
        diagnosis: 'Hypophosphatasia',
      },
    ];
    const { prisma, service } = buildService(
      generatedRules(),
      ruleWithStructuredDifferential,
    );

    await service.updateRule(ruleId, {
      requiredDifferentials: replacement,
      expectedVersion: 1,
      expectedCurrentRevisionId: revisionId,
    });

    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ruleId },
        data: expect.objectContaining({
          requiredDifferentials: replacement,
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          requiredDifferentials: replacement,
        }),
      }),
    );
  });

  it('material edit can explicitly clear structured required differentials without carrying prior approval', async () => {
    const ruleWithApproval = buildRule({
      status: 'APPROVED',
      requiredDifferentials: [structuredDifferential],
      currentRevision: buildRevision({
        requiredDifferentials: [structuredDifferential],
      }),
      reviewDecisions: [buildReviewDecision()],
    });
    const { prisma, service } = buildService(generatedRules(), ruleWithApproval);

    await service.updateRule(ruleId, {
      requiredDifferentials: [],
      expectedVersion: 1,
      expectedCurrentRevisionId: revisionId,
    });

    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ruleId },
        data: expect.objectContaining({
          requiredDifferentials: [],
          status: 'NEEDS_REVIEW',
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          revisionNumber: 2,
          baseRevisionId: revisionId,
          requiredDifferentials: [],
        }),
      }),
    );
    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects stale material edits by expected version', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.updateRule(ruleId, {
        title: 'Potassium safety before insulin',
        expectedVersion: 0,
        expectedCurrentRevisionId: revisionId,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.diagnosisTeachingRuleRevision.upsert).not.toHaveBeenCalled();
  });

  it('rejects stale material edits by current revision id', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.updateRule(ruleId, {
        title: 'Potassium safety before insulin',
        expectedVersion: 1,
        expectedCurrentRevisionId: '44444444-4444-4444-8444-444444444444',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.diagnosisTeachingRuleRevision.upsert).not.toHaveBeenCalled();
  });

  it('blocks material edit of legacy unrevisioned rules until capture', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisTeachingRule.findUnique.mockResolvedValueOnce(
      buildRule({
        currentRevisionId: null,
        currentRevision: null,
        revisions: [],
      }),
    );

    await expect(
      service.updateRule(ruleId, {
        title: 'Potassium safety before insulin',
        expectedVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.diagnosisTeachingRuleRevision.upsert).not.toHaveBeenCalled();
  });

  it('does not create a revision for non-material status update', async () => {
    const { prisma, service } = buildService();

    await service.updateRule(ruleId, {
      status: 'NEEDS_REVIEW',
    });

    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'NEEDS_REVIEW' },
        include: expect.any(Object),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).not.toHaveBeenCalled();
  });

  it('generic update cannot manufacture approval authority', async () => {
    const { service } = buildService();

    await expect(
      service.updateRule(ruleId, { status: 'APPROVED' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateRule(ruleId, { status: 'ACTIVE' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    ['approve', 'APPROVE', 'APPROVED', null],
    ['reject', 'REJECT', 'REJECTED', 'unsafe claim'],
    ['needs_review', 'REQUEST_CHANGES', 'NEEDS_REVIEW', 'needs repair'],
  ])('reviews a rule with %s', async (action, decision, status, rationale) => {
    const { prisma, service } = buildService();

    await service.reviewRule(
      ruleId,
      {
        action,
        expectedVersion: 1,
        expectedRevisionId: revisionId,
        idempotencyKey: `${action}-r1`,
        rationale,
      },
      'senior-1',
    );

    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        teachingRuleId: ruleId,
        teachingRuleRevisionId: revisionId,
        revisionNumber: 1,
        materialHashAtDecision: defaultMaterialHash,
        decision,
        actorUserId: 'senior-1',
        idempotencyKey: `${action}-r1`,
      }),
    });
    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith({
      where: { id: ruleId },
      data: { status },
      include: expect.any(Object),
    });
  });

  it('requires expected version for governed review', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.reviewRule(ruleId, {
        action: 'approve',
        expectedRevisionId: revisionId,
        idempotencyKey: 'approve-r1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).not.toHaveBeenCalled();
  });

  it('requires expected revision for governed review', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.reviewRule(ruleId, {
        action: 'approve',
        expectedVersion: 1,
        idempotencyKey: 'approve-r1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects stale review version and revision', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.reviewRule(ruleId, {
        action: 'approve',
        expectedVersion: 2,
        expectedRevisionId: revisionId,
        idempotencyKey: 'approve-r1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.reviewRule(ruleId, {
        action: 'approve',
        expectedVersion: 1,
        expectedRevisionId: '55555555-5555-4555-8555-555555555555',
        idempotencyKey: 'approve-r2',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).not.toHaveBeenCalled();
  });

  it('does not activate without exact current revision approval', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.reviewRule(ruleId, {
        action: 'activate',
        expectedVersion: 1,
        expectedRevisionId: revisionId,
        idempotencyKey: 'activate-r1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.diagnosisTeachingRule.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'ACTIVE' } }),
    );
  });

  it('allows activation only after exact current revision approval', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisTeachingRule.findUnique.mockResolvedValueOnce(
      buildRule({
        status: 'APPROVED',
        reviewDecisions: [buildReviewDecision()],
      }),
    );

    await service.reviewRule(
      ruleId,
      {
        action: 'activate',
        expectedVersion: 1,
        expectedRevisionId: revisionId,
        idempotencyKey: 'activate-r1',
      },
      'senior-1',
    );

    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'ACTIVE' },
      }),
    );
  });

  it('idempotent same approval reuses the existing decision', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisTeachingRuleRevisionReviewDecision.findUnique.mockResolvedValueOnce(
      buildReviewDecision(),
    );
    prisma.diagnosisTeachingRule.findUnique.mockResolvedValueOnce(
      buildRule({
        status: 'APPROVED',
        reviewDecisions: [buildReviewDecision()],
      }),
    );

    await service.reviewRule(ruleId, {
      action: 'approve',
      expectedVersion: 1,
      expectedRevisionId: revisionId,
      idempotencyKey: 'approve-r1',
    });

    expect(
      prisma.diagnosisTeachingRuleRevisionReviewDecision.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects conflicting idempotency reuse', async () => {
    const { service, prisma } = buildService();
    prisma.diagnosisTeachingRuleRevisionReviewDecision.findUnique.mockResolvedValueOnce(
      buildReviewDecision({ decision: 'REJECT' }),
    );

    await expect(
      service.reviewRule(ruleId, {
        action: 'approve',
        expectedVersion: 1,
        expectedRevisionId: revisionId,
        idempotencyKey: 'approve-r1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects duplicate stableKey', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisTeachingRule.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.createRule(diagnosisRegistryId, {
        stableKey: 'potassium_before_insulin',
        title: 'Potassium before insulin',
        category: 'management_concept',
        importance: 'critical',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('generated candidates do not become active', async () => {
    const { generationService, prisma, service } = buildService();

    const result = await service.generateCandidateRules(diagnosisRegistryId);

    expect(generationService.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId,
        approvedBrief: expect.objectContaining({
          id: 'brief-1',
          status: 'APPROVED',
          version: 1,
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CANDIDATE',
          source: 'GENERATED',
        }),
      }),
    );
    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          captureReason: 'AI_GENERATED_CANDIDATE',
          revisionNumber: 1,
        }),
      }),
    );
    expect(result.generatedCount).toBe(2);
    expect(result.rules.every((rule) => rule.status === 'CANDIDATE')).toBe(
      true,
    );
    expect(generationService.recordSuccessfulAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId,
        candidateIds: expect.arrayContaining([ruleId]),
      }),
    );
  });

  it('blocks generated candidates before Editorial Brief approval', async () => {
    const { generationService, lifecyclePolicy, prisma, service } =
      buildService();
    lifecyclePolicy.assertTeachingRuleGenerationReady.mockRejectedValueOnce(
      new BadRequestException('Approved Editorial Brief is required'),
    );

    await expect(
      service.generateCandidateRules(diagnosisRegistryId),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.diagnosisTeachingRule.create).not.toHaveBeenCalled();
    expect(generationService.generate).not.toHaveBeenCalled();
  });

  it.each(['DRAFT', 'NEEDS_REVIEW', 'DEPRECATED'])(
    'does not invoke provider for %s Editorial Brief',
    async () => {
      const { briefService, generationService, prisma, service } =
        buildService();
      briefService.getApprovedBriefContext.mockResolvedValue(null);

      await expect(
        service.generateCandidateRules(diagnosisRegistryId),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(generationService.generate).not.toHaveBeenCalled();
      expect(prisma.diagnosisTeachingRule.create).not.toHaveBeenCalled();
    },
  );

  it('allows ACTIVE Editorial Brief to invoke provider', async () => {
    const { briefService, generationService, service } = buildService();
    briefService.getApprovedBriefContext.mockResolvedValue({
      ...approvedBrief(),
      status: 'ACTIVE',
    });

    await service.generateCandidateRules(diagnosisRegistryId);

    expect(generationService.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        approvedBrief: expect.objectContaining({ status: 'ACTIVE' }),
      }),
    );
  });

  it('does not persist when the approved Brief changes during generation', async () => {
    const { briefService, generationService, prisma, service } = buildService();
    briefService.getApprovedBriefContext
      .mockResolvedValueOnce(approvedBrief())
      .mockResolvedValueOnce({ ...approvedBrief(), version: 2 });

    await expect(
      service.generateCandidateRules(diagnosisRegistryId),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(generationService.generate).toHaveBeenCalled();
    expect(prisma.diagnosisTeachingRule.create).not.toHaveBeenCalled();
  });

  it('skips duplicate generated rules without mutating existing rules', async () => {
    const { prisma, service } = buildService(
      generatedRules({
        candidates: [
          candidatePayload({
            stableKey: 'dif_granular_iga',
            title:
              'Dermatitis herpetiformis uses granular IgA on direct immunofluorescence as a confirmatory discriminator.',
          }),
          candidatePayload({
            stableKey: 'dif_granular_iga',
            title:
              'Dermatitis herpetiformis uses granular IgA on direct immunofluorescence as a confirmatory discriminator.',
          }),
        ],
      }),
    );

    const result = await service.generateCandidateRules(diagnosisRegistryId);

    expect(result.generatedCount).toBe(1);
    expect(result.duplicatesSkipped).toBe(1);
    expect(prisma.diagnosisTeachingRule.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.any(String),
        }),
      }),
    );
  });

  it('provider failure creates no fake generic rules', async () => {
    const { generationService, prisma, service } = buildService();
    generationService.generate.mockRejectedValue(
      new BadRequestException({ code: 'TEACHING_RULE_GENERATION_FAILED' }),
    );

    await expect(
      service.generateCandidateRules(diagnosisRegistryId),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.diagnosisTeachingRule.create).not.toHaveBeenCalled();
  });

  it('validates selected teaching unit ids against provider output', async () => {
    const { service } = buildService();

    await expect(
      service.validateTeachingUnitIds(diagnosisRegistryId, ['missing_unit']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('runs legacy seed for one diagnosis', async () => {
    const { seedService, service } = buildService();

    await service.seedLegacyRulesForDiagnosis(diagnosisRegistryId);

    expect(
      seedService.seedLegacyTeachingRulesForDiagnosis,
    ).toHaveBeenCalledWith(diagnosisRegistryId);
  });

  it('captures a legacy current-state revision without approval', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisTeachingRule.findUnique.mockResolvedValueOnce(
      buildRule({
        currentRevisionId: null,
        currentRevision: null,
        revisions: [],
        status: 'CANDIDATE',
      }),
    ).mockResolvedValueOnce(
      buildRule({
        currentRevisionId: null,
        currentRevision: null,
        revisions: [],
        status: 'CANDIDATE',
      }),
    );

    const result = await service.captureLegacyCurrentRevision(ruleId, 'user-1');

    expect(prisma.diagnosisTeachingRuleRevision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          revisionNumber: 1,
          captureReason: 'LEGACY_CURRENT_STATE_CAPTURE',
          createdByUserId: 'user-1',
        }),
        update: {},
      }),
    );
    expect(result.status).toBe('NEEDS_REVIEW');
    expect(prisma.diagnosisTeachingRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({
          status: 'APPROVED',
        }),
      }),
    );
  });

  it('legacy capture is idempotent when a current revision already exists', async () => {
    const { prisma, service } = buildService();

    await service.captureLegacyCurrentRevision(ruleId, 'user-1');

    expect(prisma.diagnosisTeachingRuleRevision.upsert).not.toHaveBeenCalled();
    expect(prisma.diagnosisTeachingRule.update).not.toHaveBeenCalled();
  });
});

function approvedBrief() {
  return {
    id: 'brief-1',
    status: 'APPROVED',
    version: 1,
    summary: 'DKA requires ketosis with metabolic acidosis.',
    learningGoals: ['Distinguish DKA from HHS.'],
    requiredTeachingRuleIds: [],
    requiredMimicIds: ['HHS'],
    requiredPitfalls: ['Potassium can fall after insulin'],
    keyInvestigations: ['beta-hydroxybutyrate'],
    managementAnchors: ['potassium check before insulin'],
    difficultyGuidance: [],
    caseGenerationGuidance: [],
    educationGuidance: [],
    graphGuidance: [],
  };
}

function candidatePayload(overrides: Record<string, unknown> = {}) {
  return {
    stableKey: 'dif_granular_iga',
    title:
      'Dermatitis herpetiformis uses granular IgA on direct immunofluorescence as a confirmatory discriminator.',
    category: 'investigation_concept',
    importance: 'critical',
    rationale:
      'This operationalizes the approved Brief investigation priority.',
    acceptableManifestations: [
      'Direct immunofluorescence has a confirmatory discriminator role.',
    ],
    requiredDifferentials: [],
    expectedEvidence: {
      evidenceExpected: true,
      evidenceVerified: false,
      reason: 'Confirmatory investigation claim requires evidence review.',
    },
    difficultyHints: {
      relevance: 'Use after morphology and distribution clues.',
      clueTiming: 'mid_to_late',
      revealConstraints: ['Do not reveal confirmatory test first.'],
    },
    avoidTooEarly: true,
    appliesToEducation: true,
    appliesToCaseGeneration: true,
    appliesToGraph: false,
    status: 'CANDIDATE',
    source: 'GENERATED',
    ...overrides,
  };
}

function generatedRules(
  overrides: Partial<GeneratedTeachingRuleCandidates> = {},
): GeneratedTeachingRuleCandidates {
  return {
    candidates: [
      candidatePayload(),
      candidatePayload({
        stableKey: 'bp_mimic_separator',
        title:
          'Dermatitis herpetiformis keeps bullous pemphigoid plausible until morphology, distribution and immunofluorescence separate them.',
        category: 'differential_concept',
        requiredDifferentials: [
          {
            diagnosisRegistryId: null,
            diagnosis: 'Bullous pemphigoid',
            whyConfused:
              'Both can cause pruritic blistering eruptions in adults.',
            keySeparator:
              'Grouped extensor papulovesicles with granular IgA favor dermatitis herpetiformis.',
          },
        ],
      }),
    ] as never,
    generatedDrafts: [],
    validation: {
      status: 'PASS',
      blockers: [],
      warnings: [],
      qualitySignals: [
        'model_generated',
        'brief_derived',
        'diagnosis_specific',
        'editor_review_required',
      ],
      ruleResults: [],
      coverage: {
        coveredLearningGoalIndexes: [0],
        coveredMimics: ['Bullous pemphigoid'],
        coveredInvestigations: ['Direct immunofluorescence'],
        coveredPitfalls: [],
        coveredManagementAnchors: [],
        coveredDifficultyGuidance: [],
        missingCriticalIntent: [],
      },
    },
    provenance: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      generatorVersion: 'DiagnosisTeachingRuleGenerationService.v1',
      promptVersion: 'diagnosis_teaching_rule_generation.v1',
      generatedAt: '2026-01-01T00:00:00.000Z',
      diagnosisRegistryId,
      editorialBriefId: 'brief-1',
      editorialBriefVersion: 1,
      editorialBriefStatus: 'APPROVED',
      contextHash: 'context-hash',
      resolvedBriefMimics: [],
      unresolvedBriefMimics: [],
    },
    ...overrides,
  };
}
