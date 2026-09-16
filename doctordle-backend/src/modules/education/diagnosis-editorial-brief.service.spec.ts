import { BadRequestException } from '@nestjs/common';
import { DiagnosisEditorialBriefCandidateStatus } from '@prisma/client';
import { DiagnosisEditorialBriefService } from './diagnosis-editorial-brief.service';
import { buildDiagnosisEditorialBriefMaterialHash } from './diagnosis-editorial-brief-material';
import type { GeneratedEditorialBriefBootstrap } from './diagnosis-editorial-brief-generation.service';

describe('DiagnosisEditorialBriefService', () => {
  function buildService(
    generation: GeneratedEditorialBriefBootstrap = generatedBrief(),
  ) {
    const prisma = {
      diagnosisRegistry: {
        findUnique: jest.fn(),
      },
      diagnosisEditorialBrief: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      diagnosisEditorialBriefReviewDecision: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve(briefReviewDecision(data)),
          ),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };
    const lifecyclePolicy = {
      assertBootstrapReady: jest.fn().mockResolvedValue(undefined),
    };
    const briefGenerationService = {
      generate: jest.fn().mockResolvedValue(generation),
      recordSuccessfulAudit: jest.fn().mockResolvedValue(undefined),
    };
    const briefCandidateService = {
      buildBaseBriefSnapshot: jest.fn((brief) => ({
        baseBriefId: brief?.id ?? null,
        baseBriefVersion: brief?.version ?? null,
        baseBriefMaterialHash: brief
          ? buildDiagnosisEditorialBriefMaterialHash(brief)
          : null,
      })),
      createCandidate: jest.fn().mockImplementation((input) =>
        Promise.resolve(
          candidateRow({
            baseBriefId: input.baseBriefSnapshot.baseBriefId,
            baseBriefVersion: input.baseBriefSnapshot.baseBriefVersion,
            baseBriefMaterialHash: input.baseBriefSnapshot.baseBriefMaterialHash,
            proposedBrief: input.proposedBrief,
            resolvedMimics: input.resolvedMimics,
            unresolvedMimics: input.unresolvedMimics,
            validationStatus: input.validation.status,
            validationSummary: input.validation.summary,
            validationBlockers: input.validation.blockers,
            validationWarnings: input.validation.warnings,
            validationMetadata: input.validation.metadata,
            generationProvider: input.generationProvider,
            generationModel: input.generationModel,
            generatorVersion: input.generatorVersion,
            promptVersion: input.promptVersion,
            generatedAt: input.generatedAt,
          }),
        ),
      ),
    };
    return {
      prisma,
      lifecyclePolicy,
      briefGenerationService,
      briefCandidateService,
      service: new DiagnosisEditorialBriefService(
        prisma as never,
        lifecyclePolicy as never,
        briefGenerationService as never,
        briefCandidateService as never,
      ),
    };
  }

  it('generates a provider-backed brief candidate without creating a governed Brief', async () => {
    const {
      prisma,
      service,
      lifecyclePolicy,
      briefGenerationService,
      briefCandidateService,
    } = buildService();
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);

    const result = await service.generateBrief('registry-1');

    expect(lifecyclePolicy.assertBootstrapReady).toHaveBeenCalledWith(
      'registry-1',
    );
    expect(briefGenerationService.generate).toHaveBeenCalledWith('registry-1');
    expect(prisma.diagnosisRegistry.findUnique).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(briefCandidateService.createCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        baseBriefSnapshot: {
          baseBriefId: null,
          baseBriefVersion: null,
          baseBriefMaterialHash: null,
        },
        proposedBrief: {
          generatedDraft: expect.objectContaining({
            targetDiagnosis: 'Dermatitis herpetiformis',
          }),
          mappedBriefPayload: expect.objectContaining({
            requiredTeachingRuleIds: [],
            learningGoals: expect.arrayContaining([
              expect.stringContaining('Dermatitis herpetiformis'),
            ]),
          }),
          proposedMimicResolutions: expect.arrayContaining([
            expect.objectContaining({
              proposedName: 'Bullous pemphigoid',
              resolution: expect.objectContaining({
                status: 'RESOLVED',
                diagnosisRegistryId: 'mimic-1',
              }),
            }),
          ]),
          identityResolutionBoundary: expect.stringContaining(
            'not clinical relationship approval',
          ),
        },
      }),
    );
    expect(briefGenerationService.recordSuccessfulAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        candidateId: 'candidate-1',
      }),
    );
    expect(result.reviewStatus).toBe(
      DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW,
    );
    expect(result.proposedBrief).toEqual(
      expect.objectContaining({
        generatedDraft: expect.objectContaining({
          targetDiagnosis: 'Dermatitis herpetiformis',
        }),
      }),
    );
  });

  it.each(['NEEDS_REVIEW', 'APPROVED', 'ACTIVE'] as const)(
    'generates a candidate without mutating an existing %s governed Brief',
    async (status) => {
      const { prisma, service, briefCandidateService } = buildService();
      const existingBrief = briefRow({ status, version: 4 });
      const materialHash =
        buildDiagnosisEditorialBriefMaterialHash(existingBrief);
      prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(existingBrief);

      const result = await service.generateBrief('registry-1');

      expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
      expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
      expect(briefCandidateService.createCandidate).toHaveBeenCalledWith(
        expect.objectContaining({
          baseBriefSnapshot: {
            baseBriefId: 'brief-1',
            baseBriefVersion: 4,
            baseBriefMaterialHash: materialHash,
          },
        }),
      );
      expect(result.baseBriefId).toBe('brief-1');
      expect(result.baseBriefVersion).toBe(4);
      expect(result.baseBriefMaterialHash).toBe(materialHash);
      expect(existingBrief.status).toBe(status);
      expect(existingBrief.version).toBe(4);
      expect(buildDiagnosisEditorialBriefMaterialHash(existingBrief)).toBe(
        materialHash,
      );
    },
  );

  it('captures base Brief identity before provider generation', async () => {
    const { prisma, service, briefGenerationService } = buildService();
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(
      briefRow({ version: 7 }),
    );

    await service.generateBrief('registry-1');

    const baseReadOrder =
      prisma.diagnosisEditorialBrief.findUnique.mock.invocationCallOrder[0];
    const generationOrder =
      briefGenerationService.generate.mock.invocationCallOrder[0];
    expect(baseReadOrder).toBeLessThan(generationOrder);
  });

  it('persists structured quality findings on generated candidates', async () => {
    const warningFinding = {
      code: 'generic_learning_goal_shell',
      severity: 'warning' as const,
      domain: 'LEARNING_GOALS' as const,
      message: 'A learning goal appears generic.',
      affectedPaths: ['learningGoals.0'],
      confidence: 'high' as const,
    };
    const generation = generatedBrief({
      validation: {
        status: 'PASS_WITH_WARNINGS',
        blockers: [],
        warnings: ['generic_learning_goal_shell'],
        findings: [warningFinding],
        blockerFindings: [],
        warningFindings: [warningFinding],
        infoFindings: [],
        qualitySignals: ['model_generated', 'editor_review_required'],
      },
    });
    const { prisma, service, briefCandidateService } = buildService(generation);
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);

    await service.generateBrief('registry-1');

    expect(briefCandidateService.createCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        validation: expect.objectContaining({
          blockers: [],
          warnings: [warningFinding],
          metadata: expect.objectContaining({
            findings: [warningFinding],
            warningCodes: ['generic_learning_goal_shell'],
            proposedMimicResolutions:
              generation.provenance.proposedMimicResolutions,
            identityResolutionBoundary: expect.stringContaining(
              'does not establish clinical relationship approval',
            ),
          }),
          summary: expect.objectContaining({
            status: 'PASS_WITH_WARNINGS',
            blockerCount: 0,
            warningCount: 1,
            infoCount: 0,
          }),
        }),
      }),
    );
  });

  it('provider failure does not fall back to generic successful content', async () => {
    const { prisma, service, briefGenerationService, briefCandidateService } =
      buildService();
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(null);
    briefGenerationService.generate.mockRejectedValue(
      new BadRequestException({
        code: 'BOOTSTRAP_GENERATION_FAILED',
      }),
    );

    await expect(service.generateBrief('registry-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.diagnosisEditorialBrief.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisEditorialBrief.update).not.toHaveBeenCalled();
    expect(briefCandidateService.createCandidate).not.toHaveBeenCalled();
  });

  it('approved active brief is returned for generation context', async () => {
    const { prisma, service } = buildService();
    const row = briefRow({
        status: 'APPROVED',
        learningGoals: ['Use discriminator reasoning.'],
        requiredTeachingRuleIds: ['rule-1'],
      });
    prisma.diagnosisEditorialBrief.findFirst.mockResolvedValue(
      briefWithExactApproval(row),
    );

    const context = await service.getApprovedBriefContext('registry-1');

    expect(prisma.diagnosisEditorialBrief.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        diagnosisRegistryId: 'registry-1',
        status: { in: ['APPROVED', 'ACTIVE'] },
      },
    }));
    expect(context?.learningGoals).toEqual(['Use discriminator reasoning.']);
    expect(context?.requiredTeachingRuleIds).toEqual(['rule-1']);
  });

  it('inactive brief is excluded from generation context', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBrief.findFirst.mockResolvedValue(null);

    await expect(
      service.getApprovedBriefContext('registry-1'),
    ).resolves.toBeNull();
  });

  it('candidate application into NEEDS_REVIEW remains excluded from generation context', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBrief.findFirst.mockResolvedValue(null);

    const context = await service.getApprovedBriefContext('registry-1');

    expect(prisma.diagnosisEditorialBrief.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        diagnosisRegistryId: 'registry-1',
        status: { in: ['APPROVED', 'ACTIVE'] },
      },
    }));
    expect(context).toBeNull();
  });

  it('excludes status-approved briefs without exact material approval', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEditorialBrief.findFirst.mockResolvedValue(
      briefRow({ status: 'APPROVED' }),
    );

    await expect(
      service.getApprovedBriefContext('registry-1'),
    ).resolves.toBeNull();
  });

  it('material edit invalidates old exact approval', async () => {
    const { prisma, service } = buildService();
    const approved = briefWithExactApproval(
      briefRow({
        status: 'APPROVED',
        version: 1,
        summary: 'Original material.',
      }),
    );
    prisma.diagnosisRegistry.findUnique.mockResolvedValue({
      id: 'registry-1',
      canonicalName: 'DKA',
      displayLabel: 'DKA',
    });
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(approved);
    prisma.diagnosisEditorialBrief.update.mockResolvedValue(
      briefRow({
        ...approved,
        summary: 'Changed material.',
        status: 'NEEDS_REVIEW',
        version: 2,
      }),
    );

    const result = await service.updateBrief('registry-1', {
      summary: 'Changed material.',
    });

    expect(prisma.diagnosisEditorialBrief.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          summary: 'Changed material.',
          status: 'NEEDS_REVIEW',
          version: { increment: 1 },
        }),
      }),
    );
    expect(result.status).toBe('NEEDS_REVIEW');
  });

  it('records exact-material approval decisions', async () => {
    const { prisma, service } = buildService();
    const brief = briefRow({ status: 'NEEDS_REVIEW', version: 3 });
    const materialHash = buildDiagnosisEditorialBriefMaterialHash(brief);
    prisma.diagnosisRegistry.findUnique.mockResolvedValue({
      id: 'registry-1',
      canonicalName: 'DKA',
      displayLabel: 'DKA',
    });
    prisma.diagnosisEditorialBrief.findUnique.mockResolvedValue(brief);
    prisma.diagnosisEditorialBrief.update.mockResolvedValue(
      briefRow({ ...brief, status: 'APPROVED' }),
    );

    await service.reviewBrief(
      'registry-1',
      {
        action: 'approve',
        expectedVersion: 3,
        idempotencyKey: 'brief-approve-v3',
      },
      'senior-1',
    );

    expect(
      prisma.diagnosisEditorialBriefReviewDecision.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        editorialBriefId: 'brief-1',
        diagnosisRegistryId: 'registry-1',
        briefVersion: 3,
        materialHashAtDecision: materialHash,
        decision: 'APPROVE',
        actorUserId: 'senior-1',
        idempotencyKey: 'brief-approve-v3',
      }),
    });
  });

  it('create validates required fields', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue({
      id: 'registry-1',
      canonicalName: 'appendicitis',
      displayLabel: 'Appendicitis',
    });

    await expect(
      service.createBrief('registry-1', {
        summary: '',
        learningGoals: [],
        requiredTeachingRuleIds: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

function generatedBrief(
  overrides: Partial<GeneratedEditorialBriefBootstrap> = {},
): GeneratedEditorialBriefBootstrap {
  return {
    payload: {
      summary:
        'Dermatitis herpetiformis should be taught through pruritic grouped extensor vesicles, gluten-sensitive enteropathy association, and direct immunofluorescence confirmation.',
      learningGoals: [
        'Recognize Dermatitis herpetiformis from intensely pruritic grouped papulovesicles on extensor surfaces.',
        'Distinguish Dermatitis herpetiformis from bullous pemphigoid using morphology, distribution, and immunofluorescence pattern.',
        'Connect Dermatitis herpetiformis management to gluten-sensitive disease while separating symptom control from disease modification.',
      ],
      requiredTeachingRuleIds: [],
      requiredMimicIds: ['mimic-1'],
      requiredPitfalls: [
        'Treating absent gastrointestinal symptoms as exclusion -> Maintain suspicion when the skin pattern and immunofluorescence fit.',
      ],
      keyInvestigations: [
        'Perilesional direct immunofluorescence: confirmatory role: granular IgA in dermal papillae.',
      ],
      managementAnchors: [
        'Separate rapid itch control from gluten-free diet: symptom relief is not the same as disease modification.',
      ],
      difficultyGuidance: ['Preserve morphology before revealing serology.'],
      caseGenerationGuidance: [
        'Keep bullous pemphigoid plausible until immunofluorescence pattern is available.',
      ],
      educationGuidance: [
        'Teach biopsy site and immunofluorescence role, not just test names.',
      ],
      graphGuidance: [],
      version: 1,
    },
    generatedDraft: {
      targetDiagnosis: 'Dermatitis herpetiformis',
      educationalScope: 'Diagnostic reasoning for grouped extensor vesicles.',
      learningGoals: [],
      coreClinicalPattern: 'Pruritic grouped papulovesicles.',
      importantMimics: [],
      highValueFindings: [],
      keyInvestigations: [],
      managementAnchors: [],
      pitfalls: [],
      difficultyGuidance: [],
      caseGenerationGuidance: [],
      educationGuidance: [],
      uncertainties: [],
    },
    validation: {
      status: 'PASS',
      blockers: [],
      warnings: [],
      findings: [],
      blockerFindings: [],
      warningFindings: [],
      infoFindings: [],
      qualitySignals: [
        'model_generated',
        'diagnosis_identity_present',
        'diagnosis_specific',
        'editor_review_required',
      ],
    },
    provenance: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
      promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
      generatedAt: '2026-01-01T00:00:00.000Z',
      diagnosisRegistryId: 'registry-1',
      contextHash: 'context-hash',
      resolvedMimics: [
        {
          name: 'Bullous pemphigoid',
          diagnosisRegistryId: 'mimic-1',
          displayLabel: 'Bullous pemphigoid',
          canonicalName: 'bullous pemphigoid',
          matchType: 'display_label',
          confidence: 1,
          proposedIndex: 0,
        },
      ],
      unresolvedMimics: [],
      ambiguousMimics: [],
      proposedMimicResolutions: [
        {
          proposedIndex: 0,
          proposedName: 'Bullous pemphigoid',
          whyConfused:
            'Both may present with pruritic blistering eruptions in adults.',
          keyDiscriminator:
            'Dermatitis herpetiformis favors grouped extensor papulovesicles.',
          resolution: {
            status: 'RESOLVED',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Bullous pemphigoid',
            canonicalName: 'bullous pemphigoid',
            matchType: 'display_label',
            confidence: 1,
            suggestions: [
              {
                diagnosisRegistryId: 'mimic-1',
                displayLabel: 'Bullous pemphigoid',
                canonicalName: 'bullous pemphigoid',
                matchType: 'display_label',
                confidence: 1,
              },
            ],
          },
        },
      ],
    },
    ...overrides,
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
    validationStatus: 'PASSED',
    validationSummary: {},
    validationBlockers: [],
    validationWarnings: [],
    validationMetadata: null,
    reviewStatus: DiagnosisEditorialBriefCandidateStatus.PENDING_REVIEW,
    latestReviewDecisionId: null,
    acceptedAt: null,
    acceptedByUserId: null,
    supersededByCandidateId: null,
    applicationStatus: 'NOT_REQUESTED',
    appliedAt: null,
    appliedByUserId: null,
    resultingBriefId: null,
    resultingBriefVersion: null,
    applicationFailureReason: null,
    createdByUserId: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function briefRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'brief-1',
    diagnosisRegistryId: 'registry-1',
    summary: 'Teach DKA as a staged metabolic emergency.',
    learningGoals: [],
    requiredTeachingRuleIds: [],
    requiredMimicIds: [],
    requiredPitfalls: [],
    keyInvestigations: [],
    managementAnchors: [],
    difficultyGuidance: [],
    caseGenerationGuidance: [],
    educationGuidance: [],
    graphGuidance: [],
    status: 'NEEDS_REVIEW',
    version: 1,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function briefReviewDecision(overrides: Record<string, unknown> = {}) {
  return {
    id: 'decision-1',
    editorialBriefId: 'brief-1',
    diagnosisRegistryId: 'registry-1',
    briefVersion: 1,
    materialHashAtDecision: 'hash',
    decision: 'APPROVE',
    actorUserId: 'senior-1',
    rationale: null,
    idempotencyKey: 'brief-approve-1',
    occurredAt: new Date('2026-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function briefWithExactApproval(row: ReturnType<typeof briefRow>) {
  return {
    ...row,
    reviewDecisions: [
      briefReviewDecision({
        editorialBriefId: row.id,
        diagnosisRegistryId: row.diagnosisRegistryId,
        briefVersion: row.version,
        materialHashAtDecision: buildDiagnosisEditorialBriefMaterialHash(row),
      }),
    ],
  };
}
