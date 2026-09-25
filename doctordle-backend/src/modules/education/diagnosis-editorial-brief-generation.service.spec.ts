import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiDraftReviewStatus, DiagnosisAliasKind } from '@prisma/client';
import OpenAI from 'openai';
import {
  resetEnvCacheForTests,
  validateEnv,
} from '../../core/config/env.validation';
import { DiagnosisEditorialBriefGenerationService } from './diagnosis-editorial-brief-generation.service';
import { EditorialBriefDraftQualityValidator } from './editorial-brief-draft-quality-validator.service';

jest.mock('openai', () =>
  jest.fn().mockImplementation(() => ({
    chat: { completions: { create: jest.fn() } },
  })),
);

describe('DiagnosisEditorialBriefGenerationService', () => {
  const originalOpenAiKey = process.env.OPENAI_API_KEY;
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

  afterEach(() => {
    jest.clearAllMocks();
    if (originalOpenAiKey) {
      process.env.OPENAI_API_KEY = originalOpenAiKey;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
    resetEnvCacheForTests();
  });

  function buildService(
    providerPayload: unknown = validProviderPayload(),
    registry: ReturnType<typeof bootstrapRegistry> = bootstrapRegistry(),
    envOverrides: Record<string, string> = {},
  ) {
    Object.assign(process.env, requiredEnv, envOverrides);
    process.env.OPENAI_API_KEY = 'test-key';
    resetEnvCacheForTests();
    const openAiCreate = jest.fn().mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify(providerPayload),
          },
        },
      ],
    });
    const prisma = {
      diagnosisRegistry: {
        findUnique: jest.fn().mockResolvedValue(registry),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'mimic-1',
            displayLabel: 'Bullous pemphigoid',
            canonicalName: 'bullous pemphigoid',
            canonicalNormalized: 'bullous pemphigoid',
            aliases: [],
          },
        ]),
      },
      aiDraftRevisionAudit: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };
    const service = new DiagnosisEditorialBriefGenerationService(
      prisma as never,
      new EditorialBriefDraftQualityValidator(),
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

  it('configures the OpenAI client with a single bounded request window', () => {
    buildService();

    expect(OpenAI).toHaveBeenLastCalledWith({
      apiKey: 'test-key',
      timeout: 120_000,
      maxRetries: 0,
    });
  });

  it('sends only registry identity, taxonomy, aliases, notes and active graph facts to OpenAI', async () => {
    const { service, openAiCreate } = buildService();

    await service.generate('registry-1');

    const request = openAiCreate.mock.calls[0][0];
    expect(request.model).toBe('gpt-4o-gpt-5.6-sol');
    const userMessage = request.messages.find(
      (message: { role: string }) => message.role === 'user',
    );
    const parsedPrompt = JSON.parse(userMessage.content);
    expect(parsedPrompt.context.registry).toEqual(
      expect.objectContaining({
        id: 'registry-1',
        canonicalName: 'dermatitis herpetiformis',
        displayLabel: 'Dermatitis herpetiformis',
        specialty: 'Dermatology',
        aliases: [
          {
            term: 'Duhring disease',
            kind: 'synonym',
            acceptedForMatch: true,
          },
        ],
        graphFacts: [
          expect.objectContaining({
            id: 'fact-1',
            label: 'Bullous pemphigoid is a mimic',
          }),
        ],
      }),
    );
    expect(parsedPrompt.context.registry).not.toHaveProperty('education');
    expect(parsedPrompt.context.registry).not.toHaveProperty('cases');
    expect(parsedPrompt.context.registry).not.toHaveProperty('teachingRules');
    expect(parsedPrompt.context.registry).not.toHaveProperty('reasoningPaths');
    expect(
      parsedPrompt.context.bootstrapBoundary.excludedProviderEgress,
    ).toEqual(
      expect.arrayContaining(['patient data', 'learner data', 'user data']),
    );
    expect(parsedPrompt.qualityRequirements).toEqual(
      expect.arrayContaining([
        expect.stringContaining('genuine alternative diagnoses'),
        expect.stringContaining('Do not force etiologies, risk factors, complications, mechanisms, associations'),
        expect.stringContaining('diagnosis-specific reasoning goals'),
        expect.stringContaining('internal consistency'),
        expect.stringContaining('clinical question, role, context/priority'),
        expect.stringContaining('State uncertainty'),
      ]),
    );
    expect(parsedPrompt.expectedShape.keyInvestigations[0]).toEqual(
      expect.objectContaining({
        clinicalQuestion: 'string',
        role: expect.stringContaining('CONFIRMATORY'),
        priority: expect.stringContaining('INITIAL'),
      }),
    );
  });

  it('maps a diagnosis-specific provider response into a review-required Brief payload', async () => {
    const { service } = buildService();

    const result = await service.generate('registry-1');

    expect(result.validation.status).toBe('PASS');
    expect(result.payload.requiredTeachingRuleIds).toEqual([]);
    expect(result.payload.requiredMimicIds).toEqual(['mimic-1']);
    expect(result.payload.summary).toContain('Dermatitis herpetiformis');
    expect(result.provenance.resolvedMimics).toEqual([
      expect.objectContaining({
        name: 'Bullous pemphigoid',
        diagnosisRegistryId: 'mimic-1',
        displayLabel: 'Bullous pemphigoid',
        canonicalName: 'bullous pemphigoid',
        matchType: 'display_label',
        confidence: 1,
        proposedIndex: 0,
      }),
    ]);
    expect(result.provenance.proposedMimicResolutions).toEqual([
      expect.objectContaining({
        proposedIndex: 0,
        proposedName: 'Bullous pemphigoid',
        whyConfused: expect.stringContaining('pruritic blistering'),
        keyDiscriminator: expect.stringContaining(
          'grouped extensor papulovesicles',
        ),
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-1',
          matchType: 'display_label',
        }),
      }),
      expect.objectContaining({
        proposedIndex: 1,
        proposedName: 'Scabies',
        resolution: expect.objectContaining({
          status: 'UNRESOLVED',
          suggestions: [],
        }),
      }),
    ]);
    expect(result.provenance).toEqual(
      expect.objectContaining({
        provider: 'openai',
        model: 'gpt-4o-gpt-5.6-sol',
        diagnosisRegistryId: 'registry-1',
        promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
      }),
    );
  });

  it('uses the validated Editorial Brief model in the provider request, logs, and provenance', async () => {
    const { service, openAiCreate } = buildService();
    const logger = (service as unknown as {
      logger: { log: (message: string) => void };
    }).logger;
    const logSpy = jest
      .spyOn(logger, 'log')
      .mockImplementation(() => undefined);

    const result = await service.generate('registry-1');

    const request = openAiCreate.mock.calls[0][0];
    expect(request.model).toBe('gpt-4o-gpt-5.6-sol');
    expect(request).not.toHaveProperty('temperature');
    expect(result.provenance).toEqual(
      expect.objectContaining({
        provider: 'openai',
        model: 'gpt-4o-gpt-5.6-sol',
      }),
    );
    const structuredEvents = logSpy.mock.calls.map(([message]) =>
      JSON.parse(message),
    );
    expect(structuredEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          event: 'diagnosis_editorial_brief.generate.prompt_metrics',
          diagnosisRegistryId: 'registry-1',
          provider: 'openai',
          model: 'gpt-4o-gpt-5.6-sol',
          attempt: 1,
          timeoutMs: 120000,
          promptCharacterCount: expect.any(Number),
          approximatePromptTokenCount: expect.any(Number),
          systemMessageLength: expect.any(Number),
          userMessageLength: expect.any(Number),
        }),
        expect.objectContaining({
          event: 'diagnosis_editorial_brief.generate.openai_success',
          diagnosisRegistryId: 'registry-1',
          provider: 'openai',
          model: 'gpt-4o-gpt-5.6-sol',
          attempt: 1,
          timeoutMs: 120000,
          elapsedMs: expect.any(Number),
        }),
      ]),
    );
  });

  it('uses a changed Editorial Brief model from environment without source changes', async () => {
    const { service, openAiCreate } = buildService(
      validProviderPayload(),
      bootstrapRegistry(),
      { OPENAI_EDITORIAL_BRIEF_MODEL: 'gpt-4.1-mini' },
    );

    const result = await service.generate('registry-1');

    expect(openAiCreate.mock.calls[0][0].model).toBe('gpt-4.1-mini');
    expect(result.provenance.model).toBe('gpt-4.1-mini');
  });

  it('rejects unsupported AI provider configuration', () => {
    Object.assign(process.env, requiredEnv, {
      AI_PROVIDER: 'unsupported-provider',
      OPENAI_EDITORIAL_BRIEF_MODEL: 'gpt-4.1-mini',
    });
    resetEnvCacheForTests();

    expect(() => validateEnv()).toThrow(/AI_PROVIDER/);
  });

  it('resolves proposed mimics by accepted alias and normalized parenthetical identity without creating registry or graph artifacts', async () => {
    const { service, prisma } = buildService({
      ...validProviderPayload(),
      importantMimics: [
        {
          diagnosis: 'BP',
          whyConfused:
            'Both can present with pruritic blistering eruptions in adults.',
          keyDiscriminator:
            'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA context.',
        },
        {
          diagnosis: 'Scabies (infestation)',
          whyConfused:
            'Both can produce intense itch and excoriated papules.',
          keyDiscriminator:
            'Scabies is separated by burrows and household spread rather than extensor grouping.',
        },
      ],
    });
    prisma.diagnosisRegistry.findMany
      .mockResolvedValueOnce([
        {
          id: 'mimic-1',
          displayLabel: 'Bullous pemphigoid',
          canonicalName: 'bullous pemphigoid',
          canonicalNormalized: 'bullous pemphigoid',
          aliases: [
            {
              normalizedTerm: 'bp',
              kind: DiagnosisAliasKind.ACCEPTED,
              acceptedForMatch: true,
            },
          ],
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'mimic-2',
          displayLabel: 'Scabies',
          canonicalName: 'scabies infestation',
          canonicalNormalized: 'scabies infestation',
          aliases: [],
        },
      ]);

    const result = await service.generate('registry-1');

    expect(result.payload.requiredMimicIds).toEqual(['mimic-1', 'mimic-2']);
    expect(result.provenance.proposedMimicResolutions).toEqual([
      expect.objectContaining({
        proposedName: 'BP',
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-1',
          matchType: 'alias',
          confidence: 0.98,
        }),
      }),
      expect.objectContaining({
        proposedName: 'Scabies (infestation)',
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-2',
          matchType: 'canonical',
          confidence: 1,
        }),
      }),
    ]);
    expect(prisma).not.toHaveProperty('diagnosisGraphCandidate');
    expect(prisma).not.toHaveProperty('diagnosisGraphFact');
    expect(prisma).not.toHaveProperty('diagnosisAlias');
  });

  it('retains ambiguous proposed mimic suggestions without mapping them into requiredMimicIds', async () => {
    const { service, prisma } = buildService({
      ...validProviderPayload(),
      importantMimics: [
        {
          diagnosis: 'MI',
          whyConfused:
            'The abbreviation may refer to multiple registry identities.',
          keyDiscriminator:
            'Reviewer selection is required before identity-dependent promotion.',
        },
        validProviderPayload().importantMimics[1],
      ],
    });
    prisma.diagnosisRegistry.findMany
      .mockResolvedValueOnce([
        {
          id: 'mimic-1',
          displayLabel: 'Myocardial infarction',
          canonicalName: 'myocardial infarction',
          canonicalNormalized: 'myocardial infarction',
          aliases: [
            {
              normalizedTerm: 'mi',
              kind: DiagnosisAliasKind.ABBREVIATION,
              acceptedForMatch: true,
            },
          ],
        },
        {
          id: 'mimic-2',
          displayLabel: 'Mitral insufficiency',
          canonicalName: 'mitral insufficiency',
          canonicalNormalized: 'mitral insufficiency',
          aliases: [
            {
              normalizedTerm: 'mi',
              kind: DiagnosisAliasKind.ABBREVIATION,
              acceptedForMatch: true,
            },
          ],
        },
      ])
      .mockResolvedValueOnce([]);

    const result = await service.generate('registry-1');

    expect(result.payload.requiredMimicIds).toEqual([]);
    expect(result.payload.graphGuidance).toEqual(
      expect.arrayContaining([
        'Unresolved proposed mimic for review: MI.',
        'Unresolved proposed mimic for review: Scabies.',
      ]),
    );
    expect(result.provenance.ambiguousMimics).toEqual(['MI']);
    expect(result.provenance.proposedMimicResolutions[0]).toEqual(
      expect.objectContaining({
        proposedName: 'MI',
        resolution: expect.objectContaining({
          status: 'AMBIGUOUS',
          confidence: 0.98,
          suggestions: expect.arrayContaining([
            expect.objectContaining({ diagnosisRegistryId: 'mimic-1' }),
            expect.objectContaining({ diagnosisRegistryId: 'mimic-2' }),
          ]),
        }),
      }),
    );
    expect(result.validation.infoFindings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'ambiguous_proposed_mimic_identity',
          severity: 'info',
          domain: 'RESOLUTION',
          affectedPaths: ['importantMimics.0.diagnosis'],
        }),
      ]),
    );
  });

  it('blocks self-diagnosis mimic proposals without resolving them as relationships', async () => {
    const { service, prisma } = buildService({
      ...validProviderPayload(),
      importantMimics: [
        {
          diagnosis: 'Dermatitis herpetiformis',
          whyConfused:
            'The target diagnosis was repeated in the mimic list.',
          keyDiscriminator:
            'This is a self-target identity rather than an alternative diagnosis.',
        },
        validProviderPayload().importantMimics[1],
      ],
    });
    prisma.diagnosisRegistry.findMany.mockResolvedValue([]);

    await expect(service.generate('registry-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        blockers: expect.arrayContaining(['invalid_self_mimic_proposal']),
      }),
    });
    expect(prisma.diagnosisRegistry.findMany).toHaveBeenCalledTimes(1);
  });

  it('preserves Osteogenesis imperfecta proposed mimic identities when both resolve', async () => {
    const { service, prisma } = buildService(
      providerPayloadFor('Osteogenesis imperfecta', [
        {
          diagnosis: 'Non-accidental injury',
          whyConfused:
            'Both may be considered during recurrent fracture evaluation.',
          keyDiscriminator:
            'Connective-tissue clues and family context separate the generated proposal from injury-pattern review.',
        },
        {
          diagnosis: 'Hypophosphatasia',
          whyConfused:
            'Both may be discussed around bone fragility and skeletal symptoms.',
          keyDiscriminator:
            'The draft asks editors to compare biochemical framing and inherited bone pattern before promotion.',
        },
      ]),
      registryFor('registry-oi', 'Osteogenesis imperfecta'),
    );
    prisma.diagnosisRegistry.findMany
      .mockResolvedValueOnce([
        registryRow('mimic-nai', 'Non-accidental injury'),
      ])
      .mockResolvedValueOnce([
        registryRow('mimic-hpp', 'Hypophosphatasia'),
      ]);

    const result = await service.generate('registry-oi');

    expect(result.payload.requiredMimicIds).toEqual([
      'mimic-nai',
      'mimic-hpp',
    ]);
    expect(result.provenance.proposedMimicResolutions).toEqual([
      expect.objectContaining({
        proposedName: 'Non-accidental injury',
        whyConfused: expect.stringContaining('recurrent fracture'),
        keyDiscriminator: expect.stringContaining('Connective-tissue'),
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-nai',
        }),
      }),
      expect.objectContaining({
        proposedName: 'Hypophosphatasia',
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-hpp',
        }),
      }),
    ]);
  });

  it('retains unresolved Osteogenesis imperfecta proposals without creating registry or graph artifacts', async () => {
    const { service, prisma } = buildService(
      providerPayloadFor('Osteogenesis imperfecta', [
        {
          diagnosis: 'Non-accidental injury',
          whyConfused:
            'Both may be considered during recurrent fracture evaluation.',
          keyDiscriminator:
            'Review injury-pattern context separately from inherited connective-tissue clues.',
        },
        {
          diagnosis: 'Hypophosphatasia',
          whyConfused:
            'Both may be discussed around bone fragility and skeletal symptoms.',
          keyDiscriminator:
            'Review biochemical framing separately from inherited connective-tissue clues.',
        },
      ]),
      registryFor('registry-oi', 'Osteogenesis imperfecta'),
    );
    prisma.diagnosisRegistry.findMany.mockResolvedValue([]);

    const result = await service.generate('registry-oi');

    expect(result.payload.requiredMimicIds).toEqual([]);
    expect(result.provenance.unresolvedMimics).toEqual([
      'Non-accidental injury',
      'Hypophosphatasia',
    ]);
    expect(result.provenance.proposedMimicResolutions[0]).toEqual(
      expect.objectContaining({
        proposedName: 'Non-accidental injury',
        whyConfused: expect.stringContaining('recurrent fracture'),
        keyDiscriminator: expect.stringContaining('injury-pattern'),
        resolution: expect.objectContaining({ status: 'UNRESOLVED' }),
      }),
    );
    expect(prisma).not.toHaveProperty('diagnosisRegistryCandidate');
    expect(prisma).not.toHaveProperty('diagnosisGraphCandidate');
    expect(prisma).not.toHaveProperty('diagnosisGraphFact');
  });

  it('resolves Osteomalacia proposed identities without implying governed mimic authority', async () => {
    const { service, prisma } = buildService(
      providerPayloadFor('Osteomalacia', [
        {
          diagnosis: 'Osteoporosis',
          whyConfused:
            'Both may enter review around fractures and adult skeletal symptoms.',
          keyDiscriminator:
            'The generated proposal asks editors to compare mineralization clues against density framing.',
        },
        {
          diagnosis: 'Vitamin D deficiency',
          whyConfused:
            'Both may appear near mineral metabolism and skeletal symptom explanations.',
          keyDiscriminator:
            'The generated proposal leaves relationship semantics for human review before promotion.',
        },
      ]),
      registryFor('registry-osteo', 'Osteomalacia'),
    );
    prisma.diagnosisRegistry.findMany
      .mockResolvedValueOnce([registryRow('mimic-osteoporosis', 'Osteoporosis')])
      .mockResolvedValueOnce([
        registryRow('mimic-vitd', 'Vitamin D deficiency'),
      ]);

    const result = await service.generate('registry-osteo');

    expect(result.payload.requiredMimicIds).toEqual([
      'mimic-osteoporosis',
      'mimic-vitd',
    ]);
    expect(result.provenance.proposedMimicResolutions[1]).toEqual(
      expect.objectContaining({
        proposedName: 'Vitamin D deficiency',
        resolution: expect.objectContaining({
          status: 'RESOLVED',
          diagnosisRegistryId: 'mimic-vitd',
          matchType: 'display_label',
        }),
      }),
    );
    expect(result.provenance.proposedMimicResolutions[1]).not.toHaveProperty(
      'approvedMimic',
    );
    expect(result.provenance.proposedMimicResolutions[1]).not.toHaveProperty(
      'validMimic',
    );
    expect(prisma).not.toHaveProperty('diagnosisTeachingRelationship');
    expect(prisma).not.toHaveProperty('diagnosisEvidenceRelationship');
    expect(prisma).not.toHaveProperty('diagnosisGraphFact');
  });

  it('blocks generic-only output and records a rejected audit', async () => {
    const { service, prisma } = buildService(genericProviderPayload());

    await expect(service.generate('registry-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.aiDraftRevisionAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reviewStatus: AiDraftReviewStatus.REJECTED,
          affectedArtifactType: 'DIAGNOSIS_EDITORIAL_BRIEF_BOOTSTRAP',
        }),
      }),
    );
  });

  it('blocks output aimed at the wrong diagnosis', async () => {
    const { service } = buildService({
      ...validProviderPayload(),
      targetDiagnosis: 'Bullous pemphigoid',
    });

    await expect(service.generate('registry-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        blockers: expect.arrayContaining(['possible_cross_diagnosis_leakage']),
      }),
    });
  });

  it('surfaces partial high-quality output as warnings rather than approval', async () => {
    const { service } = buildService({
      ...validProviderPayload(),
      pitfalls: [],
      uncertainties: [
        'Management specifics require editorial evidence review.',
      ],
    });

    const result = await service.generate('registry-1');

    expect(result.validation.status).toBe('PASS_WITH_WARNINGS');
    expect(result.validation.warnings).toEqual(
      expect.arrayContaining([
        'missing_reasoning_traps',
        'provider_uncertainty_present',
      ]),
    );
  });

  it('provider failure is explicit and does not create audit success', async () => {
    const { service, prisma, openAiCreate } = buildService();
    openAiCreate.mockRejectedValue(new Error('provider unavailable'));

    await expect(service.generate('registry-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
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
    const service = new DiagnosisEditorialBriefGenerationService(
      prisma as never,
      new EditorialBriefDraftQualityValidator(),
    );

    await expect(service.generate('registry-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'BOOTSTRAP_GENERATION_FAILED',
      }),
    });
    expect(prisma.diagnosisRegistry.findUnique).not.toHaveBeenCalled();
  });

  it('records successful provenance against the generated Editorial Brief candidate', async () => {
    const { service, prisma } = buildService();
    const result = await service.generate('registry-1');

    await service.recordSuccessfulAudit({
      diagnosisRegistryId: 'registry-1',
      candidateId: 'candidate-1',
      result,
    });

    expect(prisma.aiDraftRevisionAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          affectedArtifactType: 'DIAGNOSIS_EDITORIAL_BRIEF_CANDIDATE',
          affectedArtifactId: 'candidate-1',
          reviewStatus: AiDraftReviewStatus.PENDING_REVIEW,
          generatedOutput: expect.objectContaining({
            mappedBriefPayload: result.payload,
            validation: result.validation,
            provenance: result.provenance,
          }),
        }),
      }),
    );
  });
});

function bootstrapRegistry() {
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
    notes: 'Non-patient registry note: emphasize extensor grouped vesicles.',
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
  };
}

function registryFor(id: string, diagnosisName: string) {
  return {
    ...bootstrapRegistry(),
    id,
    canonicalName: diagnosisName.toLowerCase(),
    canonicalNormalized: diagnosisName.toLowerCase(),
    displayLabel: diagnosisName,
    aliases: [],
    graphFacts: [],
  };
}

function registryRow(id: string, diagnosisName: string) {
  return {
    id,
    displayLabel: diagnosisName,
    canonicalName: diagnosisName.toLowerCase(),
    canonicalNormalized: diagnosisName.toLowerCase(),
    aliases: [],
  };
}

function providerPayloadFor(
  targetDiagnosis: string,
  importantMimics: ReturnType<typeof validProviderPayload>['importantMimics'],
) {
  return {
    ...validProviderPayload(),
    targetDiagnosis,
    educationalScope: `Teach ${targetDiagnosis} as a diagnosis-specific reasoning scaffold with proposed mimic identities preserved for review.`,
    learningGoals: [
      `Use ${targetDiagnosis} clue sequencing to update diagnostic likelihood during the case.`,
      `Separate ${targetDiagnosis} from proposed alternatives using concrete discriminator wording.`,
      `Explain which proposed ${targetDiagnosis} relationships need human review before promotion.`,
    ],
    coreClinicalPattern: `${targetDiagnosis} should be taught through a reviewable clinical pattern, staged uncertainty, and explicit discriminator logic.`,
    importantMimics,
    caseGenerationGuidance: [
      `Keep proposed alternatives plausible until ${targetDiagnosis} discriminators appear.`,
    ],
    educationGuidance: [
      `Teach ${targetDiagnosis} identity resolution as proposal metadata, not authority.`,
    ],
  };
}

function validProviderPayload() {
  return {
    targetDiagnosis: 'Dermatitis herpetiformis',
    educationalScope:
      'Teach Dermatitis herpetiformis as a pruritic grouped vesicular eruption that links skin morphology, gluten-sensitive enteropathy, and immunopathology.',
    learningGoals: [
      'Recognize Dermatitis herpetiformis from intensely pruritic grouped papulovesicles on extensor elbows, knees, buttocks, or scalp.',
      'Distinguish Dermatitis herpetiformis from bullous pemphigoid using grouped excoriated morphology, extensor distribution, and granular IgA on direct immunofluorescence.',
      'Explain why absent gastrointestinal symptoms do not exclude Dermatitis herpetiformis when the dermatologic and immunofluorescence pattern fits.',
    ],
    coreClinicalPattern:
      'Intensely itchy grouped papules and vesicles on extensor surfaces with excoriations, often with few gastrointestinal symptoms despite gluten-sensitive disease.',
    importantMimics: [
      {
        diagnosis: 'Bullous pemphigoid',
        whyConfused:
          'Both can present with pruritic blistering eruptions in adults.',
        keyDiscriminator:
          'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA in dermal papillae.',
      },
      {
        diagnosis: 'Scabies',
        whyConfused:
          'Both may cause intense itch with excoriated papules and sleep disruption.',
        keyDiscriminator:
          'Scabies favors burrows and household spread rather than extensor grouped vesicles with IgA deposition.',
      },
    ],
    highValueFindings: [
      {
        finding: 'Grouped extensor papulovesicles',
        diagnosticRole: 'Raises illness-script suspicion',
        whyItMatters:
          'The distribution and grouping separate it from many nonspecific itchy eruptions.',
      },
      {
        finding: 'Excoriations with few intact vesicles',
        diagnosticRole: 'Explains why morphology may be partly obscured',
        whyItMatters:
          'Severe itch can erase obvious vesicles and tempt premature eczema labeling.',
      },
    ],
    keyInvestigations: [
      {
        investigation: 'Perilesional direct immunofluorescence',
        clinicalQuestion:
          'Does immunopathology support Dermatitis herpetiformis rather than another blistering eruption?',
        role: 'CONFIRMATORY',
        priority: 'SECOND_LINE',
        expectedInterpretation:
          'Granular IgA deposition in dermal papillae supports the proposed diagnosis.',
        caution:
          'Biopsy site matters; routine lesional histology alone is not the core discriminator.',
      },
    ],
    managementAnchors: [
      {
        principle:
          'Separate rapid symptom control from long-term gluten-free disease modification',
        reason:
          'Symptom relief and prevention of ongoing disease activity are different teaching points.',
        scope:
          'Educational anchor only; exact regimen requires evidence review.',
      },
    ],
    pitfalls: [
      {
        mistakenReasoning:
          'Excluding the diagnosis because gastrointestinal symptoms are absent',
        correctivePrinciple:
          'Keep suspicion when the extensor grouped eruption and immunopathology fit.',
      },
    ],
    difficultyGuidance: [
      'Early clues should foreground itch and distribution before confirmatory immunofluorescence.',
    ],
    caseGenerationGuidance: [
      'Keep bullous pemphigoid plausible until morphology and immunofluorescence separate it.',
    ],
    educationGuidance: [
      'Teach investigation role and biopsy context rather than naming direct immunofluorescence alone.',
    ],
    uncertainties: [],
  };
}

function genericProviderPayload() {
  return {
    targetDiagnosis: 'Dermatitis herpetiformis',
    educationalScope: 'Recognize common clinical features.',
    learningGoals: [
      'Recognize common clinical features.',
      'Consider relevant differentials.',
      'Use appropriate investigations.',
    ],
    coreClinicalPattern: 'Clinical features and investigations.',
    importantMimics: [
      {
        diagnosis: 'Condition A',
        whyConfused: 'Similar symptoms.',
        keyDiscriminator: 'Appropriate tests.',
      },
    ],
    highValueFindings: [],
    keyInvestigations: [
      {
        investigation: 'Relevant test',
        clinicalQuestion: '',
        role: 'Use appropriate investigations.',
        priority: '',
        expectedInterpretation: 'Relevant result',
        caution: 'Interpret carefully.',
      },
    ],
    managementAnchors: [
      {
        principle: 'Manage according to severity.',
        reason: 'Provide supportive care.',
        scope: 'Clinical context.',
      },
    ],
    pitfalls: [
      {
        mistakenReasoning: 'Avoid premature diagnosis.',
        correctivePrinciple: 'Consider all data.',
      },
    ],
    difficultyGuidance: [],
    caseGenerationGuidance: [],
    educationGuidance: [],
    uncertainties: [],
  };
}
