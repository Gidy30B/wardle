import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiDraftReviewStatus } from '@prisma/client';
import { resetEnvCacheForTests } from '../../core/config/env.validation';
import { DiagnosisTeachingRuleGenerationService } from './diagnosis-teaching-rule-generation.service';
import { TeachingRuleDraftQualityValidator } from './teaching-rule-draft-quality-validator.service';

const requiredEnv = {
  DATABASE_URL: 'postgres://example',
  REDIS_URL: 'redis://example',
  CLERK_JWT_ISSUER: 'https://example.com',
  CLERK_JWT_AUDIENCE: 'audience',
  NODE_ENV: 'test',
  LOG_LEVEL: 'debug',
  AI_PROVIDER: 'openai',
  OPENAI_EDITORIAL_BRIEF_MODEL: 'gpt-4o-gpt-5.6-sol',
  EMBEDDING_MODEL: 'text-embedding-3-small',
  SCORE_WEIGHT_EXACT: '1',
  SCORE_WEIGHT_SYNONYM: '1',
  SCORE_WEIGHT_FUZZY: '1',
  SCORE_WEIGHT_EMBEDDING: '1',
  SCORE_WEIGHT_ONTOLOGY: '1',
  EVALUATOR_VERSION: 'v2',
} as const;

describe('DiagnosisTeachingRuleGenerationService', () => {
  const originalOpenAiKey = process.env.OPENAI_API_KEY;

  afterEach(() => {
    Object.keys(requiredEnv).forEach((key) => delete process.env[key]);
    if (originalOpenAiKey) {
      process.env.OPENAI_API_KEY = originalOpenAiKey;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
    resetEnvCacheForTests();
  });

  function buildService(
    providerPayload: unknown = validProviderPayload(),
    registryRows = [
      {
        id: 'mimic-1',
        displayLabel: 'Bullous pemphigoid',
        canonicalName: 'bullous pemphigoid',
        aliases: [],
      },
    ],
    targetRegistry = registry(),
  ) {
    Object.assign(process.env, requiredEnv);
    process.env.OPENAI_API_KEY = 'test-key';
    resetEnvCacheForTests();
    const openAiCreate = jest.fn().mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(providerPayload) } }],
    });
    const prisma = {
      diagnosisRegistry: {
        findUnique: jest.fn().mockResolvedValue(targetRegistry),
        findMany: jest.fn().mockResolvedValue(registryRows),
      },
      aiDraftRevisionAudit: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };
    const service = new DiagnosisTeachingRuleGenerationService(
      prisma as never,
      new TeachingRuleDraftQualityValidator(),
    );
    Object.defineProperty(service, 'openaiClient', {
      value: {
        chat: {
          completions: {
            create: openAiCreate,
          },
        },
      },
    });
    return { prisma, service, openAiCreate };
  }

  it('sends approved provider payload and excludes Cases, unapproved Education, drafts, users and learners', async () => {
    const { service, openAiCreate } = buildService();

    await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: approvedBrief(),
      reasoningContext: approvedReasoningContext(),
    });

    const request = openAiCreate.mock.calls[0][0];
    const userMessage = request.messages.find(
      (message: { role: string }) => message.role === 'user',
    );
    const prompt = JSON.parse(userMessage.content);
    expect(prompt.context.registry).toEqual(
      expect.objectContaining({
        id: 'registry-1',
        canonicalName: 'dermatitis herpetiformis',
        displayLabel: 'Dermatitis herpetiformis',
        specialty: 'Dermatology',
        graphFacts: [expect.objectContaining({ id: 'fact-1' })],
        teachingRules: [
          expect.objectContaining({
            id: 'rule-active',
            title: 'Existing approved rule summary',
          }),
        ],
      }),
    );
    expect(prompt.context.editorialBrief).toEqual(
      expect.objectContaining({
        id: 'brief-1',
        version: 3,
        status: 'APPROVED',
        summary: expect.stringContaining('Dermatitis herpetiformis'),
        resolvedRequiredMimics: [
          expect.objectContaining({
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Bullous pemphigoid',
          }),
        ],
      }),
    );
    expect(prompt.ruleDesignRequirements).toEqual(
      expect.arrayContaining([
        'Required mimics are governed requirements. Every supplied required mimic must be represented in the generated Teaching Rule set.',
        'Cover each governed required mimic with at least one differential_concept rule requiredDifferentials item.',
      ]),
    );
    expect(prompt.governedRequiredMimicContract).toEqual(
      expect.objectContaining({
        source:
          'Editorial Brief requiredMimicIds resolved through Diagnosis Registry',
        requiredMimicDifferentialSlots: [
          {
            slotKey: 'mimic_0',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Bullous pemphigoid',
          },
        ],
        nonAuthoritativeProseRule:
          'Narrative/prose mimic mentions outside requiredMimicIds are context only and are not required mimic obligations.',
      }),
    );
    expect(prompt.expectedShape).toHaveProperty('requiredMimicDifferentials');
    expect(prompt.expectedShape).toHaveProperty('additionalRules');
    expect(request.response_format.json_schema.schema).toEqual(
      expect.objectContaining({
        required: ['requiredMimicDifferentials', 'additionalRules'],
      }),
    );
    expect(
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials.required,
    ).toEqual(['mimic_0']);
    expect(
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials.properties.mimic_0.properties
        .requiredMimicRegistryId,
    ).toEqual({ type: 'string', enum: ['mimic-1'] });
    expect(
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials.properties.mimic_0.properties.diagnosis,
    ).toEqual({ type: 'string', enum: ['Bullous pemphigoid'] });
    expect(JSON.stringify(prompt.governedRequiredMimicContract)).not.toContain(
      'Non-accidental injury',
    );
    expect(JSON.stringify(prompt.governedRequiredMimicContract)).not.toContain(
      'Ehlers-Danlos',
    );
    expect(prompt.context).toHaveProperty('approvedReasoningContext');
    expect(prompt.context.registry).not.toHaveProperty('education');
    expect(prompt.context.registry).not.toHaveProperty('cases');
    expect(prompt.context.registry).not.toHaveProperty('clinicalCaseDrafts');
    expect(prompt.context.registry).not.toHaveProperty('graphCandidates');
    expect(prompt.context.providerBoundary.excludedProviderEgress).toEqual(
      expect.arrayContaining([
        'patient data',
        'learner data',
        'user data',
        'game-session data',
        'Case content',
        'ClinicalCaseDraft content',
        'unapproved Education content',
        'Education candidates',
        'unapproved Graph Candidates',
      ]),
    );
  });

  it('maps valid provider rules to candidate payloads with evidence expectation but not verification', async () => {
    const { service } = buildService();

    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: approvedBrief(),
    });

    expect(result.validation.status).toBe('PASS');
    expect(result.provenance).toEqual(
      expect.objectContaining({
        editorialBriefId: 'brief-1',
        editorialBriefVersion: 3,
        editorialBriefStatus: 'APPROVED',
      }),
    );
    expect(result.candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: 'CANDIDATE',
          source: 'GENERATED',
          expectedEvidence: expect.objectContaining({
            evidenceExpected: true,
            evidenceVerified: false,
          }),
        }),
      ]),
    );
  });

  it('does not create Registry identities, Graph facts or Teaching relationships during generation', async () => {
    const { prisma, service } = buildService();
    Object.assign(prisma, {
      diagnosisGraphFact: { create: jest.fn() },
      diagnosisTeachingRelationship: { create: jest.fn() },
    });
    Object.assign(prisma.diagnosisRegistry, { create: jest.fn() });

    await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: approvedBrief(),
    });

    expect(prisma.diagnosisRegistry.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisGraphFact.create).not.toHaveBeenCalled();
    expect(prisma.diagnosisTeachingRelationship.create).not.toHaveBeenCalled();
  });

  it('blocks generic provider rules and records rejected generation audit', async () => {
    const { prisma, service } = buildService(genericProviderPayload());

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: approvedBrief(),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.aiDraftRevisionAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          affectedArtifactType: 'DIAGNOSIS_TEACHING_RULE_GENERATION',
          reviewStatus: AiDraftReviewStatus.REJECTED,
        }),
      }),
    );
  });

  it('blocks wrong-diagnosis rule output', async () => {
    const payload = validProviderPayload();
    payload.additionalRules[0].title =
      'Bullous pemphigoid uses tense bullae and linear basement membrane staining as its discriminator.';
    payload.additionalRules[0].acceptableManifestations = [
      'Bullous pemphigoid has tense bullae and linear staining.',
    ];
    payload.additionalRules[0].sourceConcepts = ['Bullous pemphigoid'];
    const { service } = buildService(payload);

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: approvedBrief(),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        blockers: expect.arrayContaining([
          expect.stringContaining('wrong_or_missing_target_diagnosis'),
        ]),
      }),
    });
  });

  it('blocks provider output that omits a governed required mimic differential', async () => {
    const payload = validProviderPayload();
    payload.requiredMimicDifferentials = {};
    const { service } = buildService(payload);

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: approvedBrief(),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        blockers: expect.arrayContaining([
          'brief_intent_missing:mimics',
        ]),
      }),
    });
  });

  it('surfaces useful partial coverage as warnings when safe', async () => {
    const payload = validProviderPayload();
    payload.additionalRules = payload.additionalRules.slice(0, 1);
    payload.additionalRules[0].title =
      'Dermatitis herpetiformis rash recognition, direct immunofluorescence confirmation and symptom-control management should be decomposed for review.';
    const { service } = buildService(payload);

    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: {
        ...approvedBrief(),
        requiredPitfalls: [],
        managementAnchors: [],
      },
    });

    expect(result.validation.status).toBe('PASS_WITH_WARNINGS');
    expect(result.validation.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('multi_concept_overloaded_rule'),
      ]),
    );
  });

  it('creates exact structural required-mimic slots for multiple governed identities', async () => {
    const { service, openAiCreate } = buildService(
      multiMimicProviderPayload(),
      [
        {
          id: 'mimic-1',
          displayLabel: 'Bullous pemphigoid',
          canonicalName: 'bullous pemphigoid',
          aliases: [],
        },
        {
          id: 'mimic-2',
          displayLabel: 'Linear IgA bullous dermatosis',
          canonicalName: 'linear iga bullous dermatosis',
          aliases: [],
        },
      ],
    );

    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: {
        ...approvedBrief(),
        requiredMimicIds: ['mimic-2', 'mimic-1'],
      },
    });

    const request = openAiCreate.mock.calls[0][0];
    const requiredMimicSchema =
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials;
    expect(requiredMimicSchema.required).toEqual(['mimic_0', 'mimic_1']);
    expect(
      requiredMimicSchema.properties.mimic_0.properties
        .requiredMimicRegistryId,
    ).toEqual({ type: 'string', enum: ['mimic-2'] });
    expect(
      requiredMimicSchema.properties.mimic_1.properties
        .requiredMimicRegistryId,
    ).toEqual({ type: 'string', enum: ['mimic-1'] });
    expect(result.generatedDrafts[0].requiredDifferentials[0]).toEqual(
      expect.objectContaining({
        registryId: 'mimic-2',
        diagnosis: 'Linear IgA bullous dermatosis',
      }),
    );
    expect(result.generatedDrafts[1].requiredDifferentials[0]).toEqual(
      expect.objectContaining({
        registryId: 'mimic-1',
        diagnosis: 'Bullous pemphigoid',
      }),
    );
  });

  it('deduplicates repeated governed Registry identities before creating structural slots', async () => {
    const { service, openAiCreate } = buildService();

    await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: {
        ...approvedBrief(),
        requiredMimicIds: ['mimic-1', 'mimic-1'],
      },
    });

    const request = openAiCreate.mock.calls[0][0];
    expect(
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials.required,
    ).toEqual(['mimic_0']);
  });

  it('does not fabricate governed mimic slots when the Brief has no required mimics', async () => {
    const { service, openAiCreate } = buildService(
      {
        requiredMimicDifferentials: {},
        additionalRules: validProviderPayload().additionalRules,
      },
      [],
    );

    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: {
        ...approvedBrief(),
        requiredMimicIds: [],
      },
    });

    const request = openAiCreate.mock.calls[0][0];
    expect(
      request.response_format.json_schema.schema.properties
        .requiredMimicDifferentials.required,
    ).toEqual([]);
    expect(result.generatedDrafts).toHaveLength(
      validProviderPayload().additionalRules.length,
    );
  });

  it('keeps OI prose mimics optional while making governed rickets mandatory', async () => {
    const { service, openAiCreate } = buildService(
      oiRegressionProviderPayload(),
      [
        {
          id: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
          displayLabel: 'Nutritional Vitamin D Deficiency Rickets',
          canonicalName: 'nutritional vitamin d deficiency rickets',
          aliases: [],
        },
      ],
      {
        ...registry(),
        canonicalName: 'osteogenesis imperfecta',
        canonicalNormalized: 'osteogenesis imperfecta',
        displayLabel: 'Osteogenesis imperfecta',
        aliases: [
          {
            term: 'OI',
            kind: 'ABBREVIATION',
            acceptedForMatch: true,
          },
        ],
      },
    );

    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: {
        ...approvedBrief(),
        summary:
          'Osteogenesis imperfecta. Non-accidental injury and Ehlers-Danlos syndrome appear in prose/context only.',
        learningGoals: [],
        requiredPitfalls: [],
        keyInvestigations: [],
        managementAnchors: [],
        difficultyGuidance: [],
        requiredMimicIds: [
          '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
        ],
      },
    });

    const userMessage = openAiCreate.mock.calls[0][0].messages.find(
      (message: { role: string }) => message.role === 'user',
    );
    const prompt = JSON.parse(userMessage.content);
    expect(prompt.governedRequiredMimicContract).toEqual(
      expect.objectContaining({
        requiredMimicDifferentialSlots: [
          {
            slotKey: 'mimic_0',
            diagnosisRegistryId:
              '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            displayLabel: 'Nutritional Vitamin D Deficiency Rickets',
          },
        ],
      }),
    );
    expect(JSON.stringify(prompt.governedRequiredMimicContract)).not.toContain(
      'Non-accidental injury',
    );
    expect(JSON.stringify(prompt.governedRequiredMimicContract)).not.toContain(
      'Ehlers-Danlos',
    );
    expect(result.generatedDrafts[0].requiredDifferentials[0]).toEqual(
      expect.objectContaining({
        registryId: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
        diagnosis: 'Nutritional Vitamin D Deficiency Rickets',
      }),
    );
  });

  it('provider failure is explicit and creates no fake success audit', async () => {
    const { openAiCreate, prisma, service } = buildService();
    openAiCreate.mockRejectedValue(new Error('provider unavailable'));

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: approvedBrief(),
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.aiDraftRevisionAudit.create).not.toHaveBeenCalled();
  });

  it('missing provider configuration fails before any fallback content is produced', async () => {
    Object.assign(process.env, requiredEnv);
    delete process.env.OPENAI_API_KEY;
    resetEnvCacheForTests();
    const prisma = {
      diagnosisRegistry: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      aiDraftRevisionAudit: {
        create: jest.fn(),
      },
    };
    const service = new DiagnosisTeachingRuleGenerationService(
      prisma as never,
      new TeachingRuleDraftQualityValidator(),
    );

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: approvedBrief(),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'TEACHING_RULE_GENERATION_FAILED',
      }),
    });
    expect(prisma.diagnosisRegistry.findUnique).not.toHaveBeenCalled();
  });

  it('rejects non-approved Brief status before provider invocation', async () => {
    const { openAiCreate, prisma, service } = buildService();

    await expect(
      service.generate({
        diagnosisRegistryId: 'registry-1',
        approvedBrief: {
          ...approvedBrief(),
          status: 'NEEDS_REVIEW',
        },
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'BRIEF_NOT_APPROVED',
      }),
    });
    expect(openAiCreate).not.toHaveBeenCalled();
    expect(prisma.diagnosisRegistry.findUnique).not.toHaveBeenCalled();
  });

  it('records successful provenance with exact Brief identity and candidate IDs', async () => {
    const { prisma, service } = buildService();
    const result = await service.generate({
      diagnosisRegistryId: 'registry-1',
      approvedBrief: approvedBrief(),
    });

    await service.recordSuccessfulAudit({
      diagnosisRegistryId: 'registry-1',
      candidateIds: ['rule-1', 'rule-2'],
      result,
    });

    expect(prisma.aiDraftRevisionAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          affectedArtifactType: 'DIAGNOSIS_TEACHING_RULE',
          affectedArtifactId: 'rule-1,rule-2',
          reviewStatus: AiDraftReviewStatus.PENDING_REVIEW,
          sourceIssue: expect.objectContaining({
            editorialBriefId: 'brief-1',
            editorialBriefVersion: 3,
            editorialBriefStatus: 'APPROVED',
          }),
        }),
      }),
    );
  });
});

function registry() {
  return {
    id: 'registry-1',
    canonicalName: 'dermatitis herpetiformis',
    canonicalNormalized: 'dermatitis herpetiformis',
    displayLabel: 'Dermatitis herpetiformis',
    specialty: 'Dermatology',
    subspecialty: null,
    category: 'Autoimmune blistering disease',
    bodySystem: 'Skin',
    organSystem: 'Integumentary',
    clinicalSetting: 'outpatient dermatology',
    ageGroup: 'adult',
    urgencyLevel: 'routine',
    difficultyBand: 'INTERMEDIATE',
    rarityBand: 'UNCOMMON',
    preferredClueTypes: ['rash_morphology'],
    excludedClueTypes: [],
    aliases: [
      {
        term: 'Duhring disease',
        kind: 'synonym',
        acceptedForMatch: true,
      },
    ],
    graphFacts: [
      {
        id: 'fact-1',
        type: 'MIMIC',
        label: 'Bullous pemphigoid is a mimic',
        targetDiagnosisRegistryId: 'mimic-1',
        targetDiagnosisRegistry: {
          displayLabel: 'Bullous pemphigoid',
          canonicalName: 'bullous pemphigoid',
        },
      },
    ],
    teachingRules: [
      {
        id: 'rule-active',
        stableKey: 'existing_rule',
        title: 'Existing approved rule summary',
        category: 'finding_concept',
        importance: 'high',
      },
    ],
  };
}

function approvedBrief() {
  return {
    id: 'brief-1',
    status: 'APPROVED',
    version: 3,
    summary:
      'Dermatitis herpetiformis should teach grouped extensor vesicles, gluten-sensitive enteropathy and direct immunofluorescence confirmation. Non-accidental injury and Ehlers-Danlos syndrome may appear in narrative context but are not governed required mimics unless listed by requiredMimicIds.',
    learningGoals: [
      'Recognize Dermatitis herpetiformis from intensely pruritic grouped extensor papulovesicles.',
      'Distinguish Dermatitis herpetiformis from bullous pemphigoid using morphology, distribution and granular IgA.',
    ],
    requiredTeachingRuleIds: [],
    requiredMimicIds: ['mimic-1'],
    requiredPitfalls: [
      'Absence of gastrointestinal symptoms does not exclude Dermatitis herpetiformis.',
    ],
    keyInvestigations: [
      'Perilesional direct immunofluorescence shows granular IgA.',
    ],
    managementAnchors: [
      'Separate rapid symptom control from long-term gluten-free disease control.',
    ],
    difficultyGuidance: [
      'Preserve rash morphology before revealing confirmatory testing.',
    ],
    caseGenerationGuidance: [
      'Keep bullous pemphigoid plausible until immunofluorescence separates it.',
    ],
    educationGuidance: [
      'Teach biopsy context, not just the investigation name.',
    ],
    graphGuidance: [],
  };
}

function approvedReasoningContext() {
  return {
    constrained: true,
    reasoningPathId: 'reasoning-1',
    confidence: 'high',
    hallucinationRisk: 'low',
    reasoningGoal: 'Separate mimic diagnoses',
    requiredTeachingPoints: [
      'Use granular IgA to separate Dermatitis herpetiformis from bullous pemphigoid.',
    ],
    discriminatorEvidenceUsed: ['granular IgA'],
    sourceTeachingRelationshipIds: [],
    sourceEvidenceRelationshipIds: [],
    coverageGapsAddressed: [],
    contradictoryDiagnosisIds: [],
    generationCoverageSnapshot: {},
    warnings: [],
    reasoningQualityWarnings: [],
  } as never;
}

function validProviderPayload() {
  return {
    requiredMimicDifferentials: {
      mimic_0: requiredMimicSlot({
        requiredMimicRegistryId: 'mimic-1',
        diagnosis: 'Bullous pemphigoid',
        stableKeyHint: 'dh_bp_separator',
        title:
          'Dermatitis herpetiformis keeps bullous pemphigoid plausible until morphology, distribution and granular IgA separate them.',
        rationale: 'The Brief requires explicit mimic separation.',
        acceptableManifestations: [
          'Bullous pemphigoid remains plausible until granular IgA and grouped extensor morphology favor Dermatitis herpetiformis.',
        ],
        whyConfused:
          'Both can cause pruritic blistering eruptions in adults.',
        keySeparator:
          'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
        sourceBriefGoalIndexes: [1],
        sourceConcepts: ['bullous pemphigoid', 'granular IgA'],
      }),
    },
    additionalRules: [
      {
        stableKeyHint: 'dh_extensor_grouped_eruption',
        title:
          'Dermatitis herpetiformis should present as intensely pruritic grouped extensor papulovesicles rather than nonspecific itch.',
        category: 'finding_concept',
        importance: 'critical',
        rationale:
          'This operationalizes the approved Brief core clinical pattern.',
        acceptableManifestations: [
          'Grouped extensor papulovesicles with excoriations raise suspicion for Dermatitis herpetiformis.',
        ],
        requiredDifferentials: [],
        expectedEvidence: {
          evidenceExpected: false,
          evidenceClass: null,
          reason: null,
        },
        difficultyHints: {
          relevance: 'Useful as an early pattern clue.',
          clueTiming: 'early',
          revealConstraints: ['Do not reveal immunofluorescence first.'],
        },
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        sourceBriefGoalIndexes: [0],
        sourceConcepts: ['grouped extensor papulovesicles'],
      },
      {
        stableKeyHint: 'dh_dif_role',
        title:
          'Dermatitis herpetiformis uses perilesional direct immunofluorescence as a confirmatory discriminator, not a generic screening test.',
        category: 'investigation_concept',
        importance: 'high',
        rationale:
          'The Brief prioritizes investigation role and biopsy context.',
        acceptableManifestations: [
          'Perilesional direct immunofluorescence has a confirmatory role for Dermatitis herpetiformis.',
        ],
        requiredDifferentials: [],
        expectedEvidence: {
          evidenceExpected: true,
          evidenceClass: 'confirmatory investigation',
          reason: 'Confirmatory investigation claims require evidence review.',
        },
        difficultyHints: {
          relevance: 'Useful after clinical pattern is established.',
          clueTiming: 'late',
          revealConstraints: [
            'Do not use direct immunofluorescence as clue one.',
          ],
        },
        avoidTooEarly: true,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        sourceBriefGoalIndexes: [1],
        sourceConcepts: ['direct immunofluorescence', 'granular IgA'],
      },
      {
        stableKeyHint: 'dh_gi_absence_pitfall',
        title:
          'Dermatitis herpetiformis should not be excluded solely because gastrointestinal symptoms are absent.',
        category: 'pitfall_concept',
        importance: 'high',
        rationale: 'The Brief names this as a reasoning trap.',
        acceptableManifestations: [
          'Absence of gastrointestinal symptoms does not exclude Dermatitis herpetiformis.',
        ],
        requiredDifferentials: [],
        expectedEvidence: {
          evidenceExpected: true,
          evidenceClass: 'diagnostic pitfall',
          reason: 'Potential exclusion logic requires evidence review.',
        },
        difficultyHints: {
          relevance: 'Can appear in intermediate cases.',
          clueTiming: 'mid',
          revealConstraints: ['Avoid using absent GI symptoms as a rule-out.'],
        },
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        sourceBriefGoalIndexes: [],
        sourceConcepts: ['absent gastrointestinal symptoms'],
      },
      {
        stableKeyHint: 'dh_symptom_vs_disease_control',
        title:
          'Dermatitis herpetiformis management teaching should separate rapid itch control from long-term gluten-free disease control.',
        category: 'management_concept',
        importance: 'supporting',
        rationale: 'The Brief includes a management anchor but not a regimen.',
        acceptableManifestations: [
          'Separate symptom control from long-term disease control in Dermatitis herpetiformis.',
        ],
        requiredDifferentials: [],
        expectedEvidence: {
          evidenceExpected: true,
          evidenceClass: 'management principle',
          reason: 'Management principles require evidence review.',
        },
        difficultyHints: {
          relevance: 'Useful in explanation rather than early clueing.',
          clueTiming: 'explanation',
          revealConstraints: [],
        },
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: false,
        appliesToGraph: false,
        sourceBriefGoalIndexes: [],
        sourceConcepts: [
          'rapid symptom control',
          'gluten-free disease control',
        ],
      },
    ],
  };
}

function multiMimicProviderPayload() {
  return {
    requiredMimicDifferentials: {
      mimic_0: requiredMimicSlot({
        requiredMimicRegistryId: 'mimic-2',
        diagnosis: 'Linear IgA bullous dermatosis',
        title:
          'Dermatitis herpetiformis separates from linear IgA bullous dermatosis using distribution and granular IgA pattern.',
        whyConfused:
          'Both diagnoses can produce blistering eruptions with immune-mediated skin findings.',
        keySeparator:
          'Dermatitis herpetiformis favors grouped extensor lesions and granular IgA at dermal papillae.',
      }),
      mimic_1: requiredMimicSlot({
        requiredMimicRegistryId: 'mimic-1',
        diagnosis: 'Bullous pemphigoid',
      }),
    },
    additionalRules: validProviderPayload().additionalRules,
  };
}

function oiRegressionProviderPayload() {
  return {
    requiredMimicDifferentials: {
      mimic_0: requiredMimicSlot({
        requiredMimicRegistryId:
          '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
        diagnosis: 'Nutritional Vitamin D Deficiency Rickets',
        title:
          'Osteogenesis imperfecta keeps nutritional vitamin D deficiency rickets plausible until fracture pattern and mineral findings separate them.',
        whyConfused:
          'Both can present with fragility, bone pain, deformity or fractures in children.',
        keySeparator:
          'Osteogenesis imperfecta favors blue sclera or family fracture history, while rickets favors low vitamin D and calcium abnormalities.',
        sourceConcepts: [
          'Osteogenesis imperfecta',
          'Nutritional Vitamin D Deficiency Rickets',
        ],
      }),
    },
    additionalRules: [
      {
        ...validProviderPayload().additionalRules[0],
        title:
          'Osteogenesis imperfecta should present with recurrent minimal-trauma fractures and blue sclera rather than nonspecific bone fragility.',
        sourceConcepts: ['Osteogenesis imperfecta', 'blue sclera'],
      },
    ],
  };
}

function requiredMimicSlot(
  overrides: Partial<{
    requiredMimicRegistryId: string | null;
    diagnosis: string;
    stableKeyHint: string | null;
    title: string;
    importance: string;
    rationale: string | null;
    acceptableManifestations: string[];
    whyConfused: string;
    keySeparator: string;
    sourceBriefGoalIndexes: number[];
    sourceConcepts: string[];
  }> = {},
) {
  return {
    requiredMimicRegistryId: 'mimic-1',
    diagnosis: 'Bullous pemphigoid',
    stableKeyHint: 'required_mimic_slot',
    title:
      'Dermatitis herpetiformis keeps bullous pemphigoid plausible until morphology, distribution and granular IgA separate them.',
    importance: 'critical',
    rationale: 'The Brief requires explicit governed mimic separation.',
    acceptableManifestations: [
      'Bullous pemphigoid remains plausible until granular IgA and grouped extensor morphology favor Dermatitis herpetiformis.',
    ],
    whyConfused:
      'Both can cause pruritic blistering eruptions in adults.',
    keySeparator:
      'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
    expectedEvidence: {
      evidenceExpected: true,
      evidenceClass: 'mimic discriminator',
      reason: 'Differential discriminator should be evidence reviewed.',
    },
    difficultyHints: {
      relevance: 'Maintain ambiguity through early clues.',
      clueTiming: 'mid',
      revealConstraints: [
        'Do not collapse the differential before morphology is described.',
      ],
    },
    avoidTooEarly: true,
    appliesToEducation: true,
    appliesToCaseGeneration: true,
    appliesToGraph: false,
    sourceBriefGoalIndexes: [1],
    sourceConcepts: ['bullous pemphigoid', 'granular IgA'],
    ...overrides,
  };
}

function genericProviderPayload() {
  return {
    rules: [
      {
        stableKeyHint: 'generic_features',
        title: 'Recognize important clinical features.',
        category: 'finding_concept',
        importance: 'critical',
        rationale: 'Teach important clinical features.',
        acceptableManifestations: ['Use appropriate investigations.'],
        requiredDifferentials: [],
        expectedEvidence: {
          evidenceExpected: false,
          evidenceClass: null,
          reason: null,
        },
        difficultyHints: {
          relevance: null,
          clueTiming: null,
          revealConstraints: [],
        },
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        sourceBriefGoalIndexes: [],
        sourceConcepts: [],
      },
    ],
  };
}
