import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  CaseEditorialStatus,
  DiagnosisEditorialOnboardingStatus,
  DiagnosisEducationStatus,
  DiagnosisGraphFactStatus,
  DiagnosisRegistryStatus,
} from '@prisma/client';
import { buildDiagnosisTeachingRuleMaterialHash } from '../admin/diagnosis-teaching-rule-material';
import { buildDiagnosisEditorialBriefMaterialHash } from '../education/diagnosis-editorial-brief-material';
import { DiagnosisRegistryLifecyclePolicyService } from './diagnosis-registry-lifecycle-policy.service';

const defaultBriefMaterial = {
  summary: 'Asthma causes reversible obstructive airway symptoms.',
  learningGoals: ['Recognize episodic wheeze and bronchodilator response.'],
  requiredTeachingRuleIds: [],
  requiredMimicIds: [],
  requiredPitfalls: [],
  keyInvestigations: [],
  managementAnchors: [],
  difficultyGuidance: [],
  caseGenerationGuidance: [],
  educationGuidance: [],
  graphGuidance: [],
};
const defaultBriefMaterialHash =
  buildDiagnosisEditorialBriefMaterialHash(defaultBriefMaterial);
const defaultRuleMaterial = {
  title: 'Asthma pattern',
  category: 'finding_concept',
  importance: 'critical',
  rationale: 'Episodic wheeze with variable airflow obstruction is central.',
  acceptableManifestations: ['episodic wheeze'],
  requiredDifferentials: [],
  expectedEvidence: {},
  difficultyHints: {},
  sourceConcepts: [],
  avoidTooEarly: false,
  appliesToEducation: true,
  appliesToCaseGeneration: true,
  appliesToGraph: false,
  source: 'EDITOR_CREATED',
};
const defaultRuleMaterialHash =
  buildDiagnosisTeachingRuleMaterialHash(defaultRuleMaterial);

function buildRegistry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'registry-1',
    canonicalName: 'Asthma',
    canonicalNormalized: 'asthma',
    displayLabel: 'Asthma',
    status: DiagnosisRegistryStatus.DRAFT,
    active: false,
    isPlayable: false,
    isGeneratable: false,
    onboardingStatus: DiagnosisEditorialOnboardingStatus.COMPLETE,
    specialty: 'Pulmonology',
    category: 'Obstructive',
    bodySystem: 'Respiratory',
    difficultyBand: 'BASIC',
    isDescriptive: false,
    isCompositional: false,
    activationReviewedByUserId: null,
    activationReviewedAt: null,
    education: {
      id: 'education-1',
      editorialStatus: DiagnosisEducationStatus.PUBLISHED,
      publishedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    editorialBrief: {
      id: 'brief-1',
      status: 'APPROVED',
      version: 1,
      ...defaultBriefMaterial,
      reviewDecisions: [
        {
          id: 'brief-approval-1',
          decision: 'APPROVE',
          briefVersion: 1,
          materialHashAtDecision: defaultBriefMaterialHash,
        },
      ],
    },
    teachingRules: [
      {
        id: 'rule-1',
        status: 'APPROVED',
        stableKey: 'asthma_pattern',
        category: 'finding_concept',
        importance: 'critical',
        requiredDifferentials: [],
        sourceConcepts: [],
        currentRevisionId: 'rule-1-revision-1',
        currentRevision: {
          id: 'rule-1-revision-1',
          teachingRuleId: 'rule-1',
          revisionNumber: 1,
          ...defaultRuleMaterial,
          materialHash: defaultRuleMaterialHash,
          reviewDecisions: [
            {
              id: 'rule-approval-1',
              decision: 'APPROVE',
              materialHashAtDecision: defaultRuleMaterialHash,
            },
          ],
        },
        appliesToCaseGeneration: true,
      },
    ],
    cases: [
      {
        id: 'case-1',
        editorialStatus: CaseEditorialStatus.READY_TO_PUBLISH,
        publishedAt: null,
        currentRevisionId: 'revision-1',
      },
    ],
    graphFacts: [{ id: 'fact-1' }],
    ...overrides,
  };
}

function buildPrisma(
  registry = buildRegistry(),
  counts: number[] = [0, 0, 0, 0, 0],
) {
  return {
    diagnosisRegistry: {
      findUnique: jest.fn().mockResolvedValue(registry),
      findMany: jest.fn().mockResolvedValue([registry]),
      update: jest.fn().mockResolvedValue({
        id: 'registry-1',
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        onboardingStatus: DiagnosisEditorialOnboardingStatus.COMPLETE,
        activationReviewedByUserId: 'senior-1',
        activationReviewedAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      }),
      count: jest.fn().mockResolvedValue(counts[0]),
    },
    diagnosisAlias: {
      count: jest.fn().mockResolvedValue(counts[1]),
    },
    diagnosisRegistryCandidate: {
      count: jest.fn().mockResolvedValue(counts[2]),
    },
    caseDifferentialMapping: {
      count: jest.fn().mockResolvedValue(counts[3]),
    },
    educationDifferentialMapping: {
      count: jest.fn().mockResolvedValue(counts[4]),
    },
  };
}

function governedRule(overrides: Record<string, unknown> = {}) {
  const id = String(overrides.id ?? 'rule-1');
  const revisionId = String(
    overrides.currentRevisionId ?? `${id}-revision-1`,
  );
  const status = String(overrides.status ?? 'APPROVED');
  const decision = String(overrides.decision ?? 'APPROVE');
  const material = {
    ...defaultRuleMaterial,
    title: String(overrides.title ?? defaultRuleMaterial.title),
    category: String(overrides.category ?? defaultRuleMaterial.category),
    importance: String(overrides.importance ?? defaultRuleMaterial.importance),
    requiredDifferentials:
      (overrides.requiredDifferentials as never) ??
      defaultRuleMaterial.requiredDifferentials,
    appliesToEducation:
      typeof overrides.appliesToEducation === 'boolean'
        ? overrides.appliesToEducation
        : defaultRuleMaterial.appliesToEducation,
    appliesToCaseGeneration:
      typeof overrides.appliesToCaseGeneration === 'boolean'
        ? overrides.appliesToCaseGeneration
        : defaultRuleMaterial.appliesToCaseGeneration,
  };
  const materialHash = buildDiagnosisTeachingRuleMaterialHash(material);
  return {
    id,
    status,
    stableKey: String(overrides.stableKey ?? id),
    category: material.category,
    importance: material.importance,
    requiredDifferentials: material.requiredDifferentials,
    sourceConcepts: material.sourceConcepts,
    currentRevisionId: revisionId,
    currentRevision: {
      id: revisionId,
      teachingRuleId: id,
      revisionNumber: Number(overrides.revisionNumber ?? 1),
      ...material,
      materialHash: String(overrides.materialHash ?? materialHash),
      reviewDecisions: [
        {
          id: String(overrides.approvalDecisionId ?? `${id}-approval-1`),
          decision,
          materialHashAtDecision: String(
            overrides.materialHashAtDecision ?? materialHash,
          ),
        },
      ],
    },
    appliesToEducation: material.appliesToEducation,
    appliesToCaseGeneration: material.appliesToCaseGeneration,
  };
}

describe('DiagnosisRegistryLifecyclePolicyService', () => {
  it('allows activation when governance assets are ready', async () => {
    const prisma = buildPrisma();
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const result = await service.getLifecycle('registry-1');

    expect(result.readiness.activation.allowed).toBe(true);
    expect(result.readiness.dictionaryActivation.allowed).toBe(true);
    expect(result.readiness.playability.allowed).toBe(false);
    expect(result.visibility.dictionaryVisible).toBe(false);
    expect(prisma.diagnosisRegistry.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'registry-1' },
      }),
    );
  });

  it('returns blockers for incomplete onboarding and duplicate risk', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        onboardingStatus: DiagnosisEditorialOnboardingStatus.BRIEF_STARTED,
        education: null,
      }),
      [1, 1, 1, 0, 0],
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const result = await service.getLifecycle('registry-1');

    expect(result.readiness.activation.allowed).toBe(false);
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'Editorial onboarding is not complete',
        'Duplicate registry risk is unresolved',
        'Pending registry candidate conflict is unresolved',
        'No approved or published education exists',
      ]),
    );
    expect(result.duplicateRisk).toEqual({
      registryCanonicalMatches: 1,
      registryAliasMatches: 1,
      pendingCandidateConflicts: 1,
    });
  });

  it('marks active playable registry entries as generatable-ready', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const result = await service.getLifecycle('registry-1');

    expect(result.readiness.generatability.allowed).toBe(true);
    expect(result.visibility.playable).toBe(true);
    expect(result.visibility.generatable).toBe(false);
  });

  it('blocks lifecycle actions when readiness has blockers', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        onboardingStatus: DiagnosisEditorialOnboardingStatus.NEW,
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    await expect(
      service.performAction({
        diagnosisRegistryId: 'registry-1',
        reviewerUserId: 'senior-1',
        action: 'activate',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.diagnosisRegistry.update).not.toHaveBeenCalled();
  });

  it('updates activation metadata when activation is allowed', async () => {
    const prisma = buildPrisma();
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    await service.performAction({
      diagnosisRegistryId: 'registry-1',
      reviewerUserId: 'senior-1',
      action: 'activate',
    });

    expect(prisma.diagnosisRegistry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'registry-1' },
        data: expect.objectContaining({
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          activationReviewedByUser: { connect: { id: 'senior-1' } },
          activationReviewedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('activates a metadata-ready draft for dictionary visibility without full governance readiness', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        onboardingStatus: DiagnosisEditorialOnboardingStatus.NEW,
        education: null,
        editorialBrief: null,
        teachingRules: [],
        cases: [],
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const result = await service.performAction({
      diagnosisRegistryId: 'registry-1',
      reviewerUserId: 'senior-1',
      action: 'activate_for_dictionary',
      isGeneratable: true,
    });

    expect(prisma.diagnosisRegistry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          isPlayable: true,
          isGeneratable: true,
          onboardingStatus: DiagnosisEditorialOnboardingStatus.READY_FOR_REVIEW,
          activationReviewedByUser: { connect: { id: 'senior-1' } },
          activationReviewedAt: expect.any(Date),
        }),
      }),
    );
    expect(result.activationTelemetry).toMatchObject({
      before: {
        status: DiagnosisRegistryStatus.DRAFT,
        active: false,
        isPlayable: false,
        isGeneratable: false,
      },
      after: {
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
      },
      dictionaryVisible: true,
      playable: true,
      cacheInvalidated: true,
      activatedByUserId: 'senior-1',
      activatedAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
  });

  it('blocks dictionary activation when required metadata is missing', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        specialty: null,
        category: null,
        bodySystem: null,
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    await expect(
      service.performAction({
        diagnosisRegistryId: 'registry-1',
        reviewerUserId: 'senior-1',
        action: 'activate_for_dictionary',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.diagnosisRegistry.update).not.toHaveBeenCalled();
  });

  it('blocks dictionary activation for descriptive or compositional rows', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        isCompositional: true,
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const result = await service.getLifecycle('registry-1');

    expect(result.readiness.dictionaryActivation.allowed).toBe(false);
    expect(result.readiness.dictionaryActivation.blockers).toContain(
      'Descriptive or compositional entries require manual safety review before dictionary activation',
    );
  });

  it('uses centralized playable and generatable helpers', () => {
    const service = new DiagnosisRegistryLifecyclePolicyService({} as never);

    expect(
      service.isPlayable({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
      }),
    ).toBe(true);
    expect(
      service.isGeneratable({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
        isGeneratable: true,
      }),
    ).toBe(true);
    expect(
      service.isDictionaryVisible({
        status: DiagnosisRegistryStatus.DRAFT,
        active: true,
        isPlayable: true,
      }),
    ).toBe(false);
    expect(
      service.isDictionaryVisible({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: false,
      }),
    ).toBe(false);
    expect(service.getDictionaryVisibleRegistryWhere()).toEqual({
      active: true,
      status: DiagnosisRegistryStatus.ACTIVE,
      isPlayable: true,
    });
    expect(DiagnosisGraphFactStatus.ACTIVE).toBe('ACTIVE');
  });

  it('blocks teaching rules, education, and cases for active empty diagnoses without scaffold', async () => {
    const prisma = buildPrisma(
      buildRegistry({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        education: null,
        editorialBrief: null,
        teachingRules: [],
        cases: [],
        graphFacts: [],
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const readiness = await service.getScaffoldReadiness('registry-1');

    expect(readiness.metadata.ready).toBe(true);
    expect(readiness.bootstrap.ready).toBe(true);
    expect(readiness.scaffold.ready).toBe(false);
    expect(readiness.scaffold.missing).toContain('EDITORIAL_BRIEF_MISSING');
    expect(readiness.educationGeneration.ready).toBe(false);
    expect(readiness.caseGeneration.ready).toBe(false);
    await expect(
      service.assertTeachingRuleGenerationReady('registry-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.assertEducationGenerationReady('registry-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.assertCaseGenerationReady('registry-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows downstream generation only when approved scaffold rules cover education and cases', async () => {
    const scaffoldRules = [
      governedRule({
        id: 'rule-1',
        status: 'APPROVED',
        category: 'differential_concept',
        importance: 'critical',
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      }),
      governedRule({
        id: 'rule-2',
        status: 'ACTIVE',
        category: 'investigation_concept',
        importance: 'high',
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      }),
      governedRule({
        id: 'rule-3',
        status: 'APPROVED',
        category: 'management_concept',
        importance: 'supporting',
        appliesToEducation: true,
        appliesToCaseGeneration: false,
      }),
    ];
    const prisma = buildPrisma(
      buildRegistry({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
        isGeneratable: true,
        teachingRules: scaffoldRules,
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const readiness = await service.getScaffoldReadiness('registry-1');
    const eligibleIds = await service.getCaseGenerationEligibleRegistryIds([
      'registry-1',
    ]);

    expect(readiness.scaffold.ready).toBe(true);
    expect(readiness.educationGeneration.ready).toBe(true);
    expect(readiness.caseGeneration.ready).toBe(true);
    expect(eligibleIds.has('registry-1')).toBe(true);
  });

  it.each(['APPROVED', 'ACTIVE'])(
    'does not qualify %s status-only rules as governed authority',
    async (status) => {
      const prisma = buildPrisma(
        buildRegistry({
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          isPlayable: true,
          teachingRules: [
            {
              ...governedRule({
                id: 'rule-1',
                status,
                category: 'differential_concept',
                importance: 'critical',
              }),
              currentRevisionId: undefined,
              currentRevision: undefined,
            },
          ],
        }),
      );
      const service = new DiagnosisRegistryLifecyclePolicyService(
        prisma as never,
      );

      const readiness = await service.getScaffoldReadiness('registry-1');

      expect(readiness.scaffold.ready).toBe(false);
      expect(readiness.scaffold.blockers).toContain(
        'Approved Teaching Rules are insufficient',
      );
    },
  );

  it.each([
    ['CANDIDATE', 'APPROVE', false],
    ['APPROVED', 'REQUEST_CHANGES', false],
    ['REJECTED', 'REJECT', false],
    ['DEPRECATED', 'APPROVE', false],
  ])(
    'does not qualify %s rule with %s decision',
    async (status, decision, expectedReady) => {
      const prisma = buildPrisma(
        buildRegistry({
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          isPlayable: true,
          teachingRules: [
            governedRule({
              id: 'rule-1',
              status,
              category: 'differential_concept',
              importance: 'critical',
              decision,
            }),
          ],
        }),
      );
      const service = new DiagnosisRegistryLifecyclePolicyService(
        prisma as never,
      );

      const readiness = await service.getScaffoldReadiness('registry-1');

      expect(readiness.scaffold.ready).toBe(expectedReady);
    },
  );

  it('requires exact Editorial Brief material approval for scaffold authority', async () => {
    const staleBrief = buildRegistry().editorialBrief;
    const prisma = buildPrisma(
      buildRegistry({
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        editorialBrief: {
          ...staleBrief,
          summary: 'Edited material after approval.',
          reviewDecisions: [
            {
              decision: 'APPROVE',
              briefVersion: 1,
              materialHashAtDecision: defaultBriefMaterialHash,
            },
          ],
        },
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const readiness = await service.getScaffoldReadiness('registry-1');

    expect(readiness.authority.brief.authoritative).toBe(false);
    expect(readiness.authority.brief.approvalBasis).toBe('STALE_APPROVAL');
    expect(readiness.scaffold.blockerDetails).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'EDITORIAL_BRIEF_APPROVAL_STALE',
        }),
      ]),
    );
  });

  it('treats OI scaffold as ready when required rickets mimic has authoritative differential coverage and no downstream artifacts', async () => {
    const mimicId = 'nutritional-vitamin-d-deficiency-rickets';
    const briefMaterial = {
      ...defaultBriefMaterial,
      summary: 'OI requires discrimination from nutritional rickets.',
      requiredMimicIds: [mimicId],
    };
    const prisma = buildPrisma(
      buildRegistry({
        id: 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
        canonicalName: 'Osteogenesis Imperfecta',
        canonicalNormalized: 'osteogenesis_imperfecta',
        displayLabel: 'Osteogenesis Imperfecta',
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        isPlayable: true,
        isGeneratable: false,
        education: null,
        cases: [],
        graphFacts: [],
        editorialBrief: {
          id: 'brief-oi',
          status: 'APPROVED',
          version: 1,
          ...briefMaterial,
          reviewDecisions: [
            {
              decision: 'APPROVE',
              briefVersion: 1,
              materialHashAtDecision:
                buildDiagnosisEditorialBriefMaterialHash(briefMaterial),
            },
          ],
        },
        teachingRules: [
          governedRule({
            id: 'rule-oi-rickets',
            category: 'differential_concept',
            importance: 'critical',
            requiredDifferentials: [
              {
                registryId: mimicId,
                diagnosis: 'Nutritional Vitamin D Deficiency Rickets',
                whyConfused:
                  'Both may present with fractures, skeletal deformity, or bone fragility in children.',
                keySeparator:
                  'Blue sclerae and dentinogenesis imperfecta favor OI; low vitamin D and metaphyseal changes favor rickets.',
              },
            ],
          }),
        ],
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const readiness = await service.getScaffoldReadiness(
      'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
    );

    expect(readiness.authority.ready).toBe(true);
    expect(readiness.authority.teachingRules.satisfiedObligations).toHaveLength(
      1,
    );
    expect(readiness.scaffold.ready).toBe(true);
    expect(readiness.educationGeneration.ready).toBe(true);
    expect(readiness.caseGeneration.ready).toBe(false);
    expect(readiness.caseGeneration.missing).toContain('isGeneratable');
  });

  it('exposes only exact-current scaffold authority with provenance for education generation', async () => {
    const mimicId = 'nutritional-vitamin-d-deficiency-rickets';
    const briefMaterial = {
      ...defaultBriefMaterial,
      summary: 'OI requires discrimination from nutritional rickets.',
      requiredMimicIds: [mimicId],
    };
    const exactRule = governedRule({
      id: 'rule-oi-rickets',
      category: 'differential_concept',
      importance: 'critical',
      requiredDifferentials: [{ diagnosisRegistryId: mimicId }],
      approvalDecisionId: 'rule-oi-rickets-approval',
    });
    const statusOnlyRule = {
      ...governedRule({ id: 'rule-status-only', status: 'APPROVED' }),
      currentRevisionId: undefined,
      currentRevision: undefined,
    };
    const staleRule = governedRule({
      id: 'rule-stale',
      materialHashAtDecision: 'old-material-hash',
    });
    const prisma = buildPrisma(
      buildRegistry({
        id: 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
        canonicalName: 'Osteogenesis Imperfecta',
        canonicalNormalized: 'osteogenesis_imperfecta',
        displayLabel: 'Osteogenesis Imperfecta',
        status: DiagnosisRegistryStatus.ACTIVE,
        active: true,
        editorialBrief: {
          id: 'brief-oi',
          status: 'APPROVED',
          version: 3,
          ...briefMaterial,
          reviewDecisions: [
            {
              id: 'brief-oi-approval',
              decision: 'APPROVE',
              briefVersion: 3,
              materialHashAtDecision:
                buildDiagnosisEditorialBriefMaterialHash(briefMaterial),
            },
          ],
        },
        teachingRules: [exactRule, statusOnlyRule, staleRule],
      }),
    );
    const service = new DiagnosisRegistryLifecyclePolicyService(
      prisma as never,
    );

    const contract = await service.getAuthoritativeScaffoldContract(
      'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
    );

    expect(contract.editorialBrief).toEqual(
      expect.objectContaining({
        id: 'brief-oi',
        version: 3,
        approvalDecisionId: 'brief-oi-approval',
      }),
    );
    expect(contract.teachingRules).toHaveLength(1);
    expect(contract.teachingRules[0]).toEqual(
      expect.objectContaining({
        ruleId: 'rule-oi-rickets',
        revisionId: 'rule-oi-rickets-revision-1',
        approvalDecisionId: 'rule-oi-rickets-approval',
        requiredDifferentials: [{ diagnosisRegistryId: mimicId }],
      }),
    );
    expect(contract.satisfiedObligations).toHaveLength(1);
    expect(contract.unsatisfiedObligations).toHaveLength(0);
  });

  it.each([
    ['missing coverage', [], 'REQUIRED_MIMIC_TEACHING_RULE_MISSING'],
    [
      'NEEDS_REVIEW coverage',
      [governedRule({ status: 'NEEDS_REVIEW' })],
      'REQUIRED_MIMIC_TEACHING_RULE_MISSING',
    ],
    [
      'stale old-revision approval',
      [governedRule({ materialHashAtDecision: 'old-material-hash' })],
      'REQUIRED_MIMIC_TEACHING_RULE_MISSING',
    ],
    [
      'unrelated numeric-rule pile',
      [
        governedRule({ id: 'rule-1', category: 'finding_concept' }),
        governedRule({ id: 'rule-2', category: 'exam_mechanism' }),
        governedRule({ id: 'rule-3', category: 'investigation_concept' }),
        governedRule({ id: 'rule-4', category: 'management_concept' }),
        governedRule({ id: 'rule-5', category: 'pitfall_concept' }),
      ],
      'REQUIRED_MIMIC_TEACHING_RULE_MISSING',
    ],
  ])(
    'blocks OI readiness when required rickets mimic has %s',
    async (_label, rules, blockerCode) => {
      const mimicId = 'nutritional-vitamin-d-deficiency-rickets';
      const briefMaterial = {
        ...defaultBriefMaterial,
        summary: 'OI requires discrimination from nutritional rickets.',
        requiredMimicIds: [mimicId],
      };
      const prisma = buildPrisma(
        buildRegistry({
          id: 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
          canonicalName: 'Osteogenesis Imperfecta',
          canonicalNormalized: 'osteogenesis_imperfecta',
          displayLabel: 'Osteogenesis Imperfecta',
          status: DiagnosisRegistryStatus.ACTIVE,
          active: true,
          isPlayable: true,
          isGeneratable: true,
          editorialBrief: {
            id: 'brief-oi',
            status: 'APPROVED',
            version: 1,
            ...briefMaterial,
            reviewDecisions: [
              {
                decision: 'APPROVE',
                briefVersion: 1,
                materialHashAtDecision:
                  buildDiagnosisEditorialBriefMaterialHash(briefMaterial),
              },
            ],
          },
          teachingRules: rules,
        }),
      );
      const service = new DiagnosisRegistryLifecyclePolicyService(
        prisma as never,
      );

      const readiness = await service.getScaffoldReadiness(
        'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
      );

      expect(readiness.scaffold.ready).toBe(false);
      expect(readiness.scaffold.blockerDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: blockerCode }),
        ]),
      );
    },
  );
});
