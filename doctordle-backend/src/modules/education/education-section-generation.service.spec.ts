import { BadRequestException } from '@nestjs/common';
import {
  CANONICAL_EDUCATION_SECTIONS,
  EducationBlueprintService,
  type EducationBlueprint,
  type EducationSectionId,
} from './education-blueprint.service';
import { EducationSectionGenerationService } from './education-section-generation.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

const ricketsId = 'rickets-id';

function buildContract(): EducationGenerationContract {
  return {
    diagnosis: {
      diagnosisRegistryId: 'oi-id',
      name: 'Osteogenesis Imperfecta',
      canonicalName: 'osteogenesis imperfecta',
    },
    authority: {
      editorialBrief: {
        id: 'brief-oi',
        version: 1,
        materialHash: 'brief-hash',
        approvalDecisionId: 'brief-approval',
      },
      teachingRules: [
        {
          ruleId: 'rule-dxa',
          revisionId: 'rule-dxa-rev',
          materialHash: 'hash-dxa',
          approvalDecisionId: 'approval-dxa',
          type: 'investigation_concept',
        },
        {
          ruleId: 'rule-rickets',
          revisionId: 'rule-rickets-rev',
          materialHash: 'hash-rickets',
          approvalDecisionId: 'approval-rickets',
          type: 'differential_concept',
        },
        {
          ruleId: 'rule-management',
          revisionId: 'rule-management-rev',
          materialHash: 'hash-management',
          approvalDecisionId: 'approval-management',
          type: 'management_concept',
        },
      ],
    },
    learningGoals: ['Distinguish OI from rickets.'],
    teachingPoints: [
      {
        ruleId: 'rule-dxa',
        stableKey: 'dxa-role',
        revisionId: 'rule-dxa-rev',
        revisionNumber: 1,
        materialHash: 'hash-dxa',
        approvalDecisionId: 'approval-dxa',
        type: 'investigation_concept',
        title: 'DXA role and limitation',
        rationale:
          'Teach DXA as fracture-risk context rather than a standalone diagnostic separator.',
        importance: 'high',
        acceptableManifestations: ['low bone density'],
        requiredDifferentials: [],
        expectedEvidence: {
          role: 'fracture-risk context',
          limitation: 'does not by itself distinguish rickets from OI',
        },
        difficultyHints: null,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
      {
        ruleId: 'rule-rickets',
        stableKey: 'rickets-distinction',
        revisionId: 'rule-rickets-rev',
        revisionNumber: 1,
        materialHash: 'hash-rickets',
        approvalDecisionId: 'approval-rickets',
        type: 'differential_concept',
        title: 'Distinguish nutritional rickets from OI',
        rationale: 'Required distinction from governed Teaching Plan.',
        importance: 'critical',
        acceptableManifestations: [],
        requiredDifferentials: [
          {
            diagnosisRegistryId: ricketsId,
            diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
            sourceRuleId: 'rule-rickets',
            sourceRuleRevisionId: 'rule-rickets-rev',
          },
        ],
        expectedEvidence: null,
        difficultyHints: null,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
      {
        ruleId: 'rule-management',
        stableKey: 'fracture-safety',
        revisionId: 'rule-management-rev',
        revisionNumber: 1,
        materialHash: 'hash-management',
        approvalDecisionId: 'approval-management',
        type: 'management_concept',
        title: 'Fracture safety planning',
        rationale: 'Avoid unsafe handling assumptions.',
        importance: 'high',
        acceptableManifestations: ['safe handling'],
        requiredDifferentials: [],
        expectedEvidence: null,
        difficultyHints: { cautions: ['Avoid false reassurance.'] },
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
    ],
    requiredDistinctions: [
      {
        diagnosisRegistryId: ricketsId,
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        sourceRuleId: 'rule-rickets',
        sourceRuleRevisionId: 'rule-rickets-rev',
      },
    ],
    constraints: {
      cautions: ['Do not overstate DXA specificity.'],
      requiredMimics: [
        {
          diagnosisRegistryId: ricketsId,
          diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
          source: 'editorial_brief.requiredMimicIds',
          teachingRuleSatisfied: true,
        },
      ],
    },
    telemetry: {
      authoritativeTeachingRuleCount: 3,
      requiredDistinctionCount: 1,
      governedTeachingRulesPresent: true,
      exactCurrentBriefPresent: true,
    },
    sourceFingerprint: 'contract-fingerprint',
  };
}

function buildBlueprint(contract = buildContract()): EducationBlueprint {
  const blueprint = new EducationBlueprintService().build(contract);
  return {
    ...blueprint,
    blueprintFingerprint: 'blueprint-fingerprint',
    requirements: blueprint.requirements.map((requirement) =>
      requirement.requirementKey ===
      'teaching-rule:rule-rickets:rule-rickets-rev'
        ? {
            ...requirement,
            targetSections: ['differentials', 'investigations'],
            primarySection: 'differentials',
            secondarySections: ['investigations'],
          }
        : requirement,
    ),
  };
}

const sectionPayloads: Record<EducationSectionId, unknown> = {
  summary: {
    definition: 'Osteogenesis imperfecta is inherited bone fragility.',
    highYieldTakeaway:
      'Recurrent low-trauma fractures require distinction from rickets.',
  },
  clinicalPattern: [{ id: 'pattern', type: 'PATTERN_RECOGNITION' }],
  keySymptoms: [{ finding: 'Bone pain', whyItMatters: 'Changes suspicion.' }],
  keySigns: [{ finding: 'Blue sclerae', whyItMatters: 'Supports OI.' }],
  examPearls: [{ id: 'blue-sclerae', type: 'EXAM' }],
  scoringSystems: [
    {
      id: 'severity-framework',
      name: 'Severity framework',
      use: 'Classify phenotype.',
      components: ['fracture burden'],
      caution: 'Not diagnostic alone.',
    },
  ],
  investigations: [{ id: 'dxa', type: 'INVESTIGATION' }],
  differentials: [{ id: 'rickets', type: 'HIGH_YIELD_DISCRIMINATOR' }],
  management: [{ id: 'fracture-safety', type: 'MANAGEMENT' }],
  complications: ['Recurrent fractures'],
  pitfalls: [{ id: 'dxa-specificity', type: 'PITFALL' }],
  recallPrompts: [
    {
      id: 'why-dxa-limited',
      type: 'WHY_IT_MATTERS',
      prompt: 'Why does DXA not settle OI versus rickets?',
      answer: 'It gives bone density context but not the cause.',
      explanation: 'The distinction needs the broader governed pattern.',
      linkedConcept: 'DXA limitation',
      sourceSection: 'investigations',
      difficulty: 'INTERMEDIATE',
    },
  ],
  references: [],
};

function wholeSchema() {
  return {
    properties: Object.fromEntries(
      CANONICAL_EDUCATION_SECTIONS.map((section) => [
        section,
        { type: section === 'summary' ? 'object' : 'array' },
      ]),
    ),
  };
}

function input(overrides: Partial<Parameters<EducationSectionGenerationService['generate']>[0]> = {}) {
  const contract = buildContract();
  const blueprint = buildBlueprint(contract);
  return {
    diagnosisRegistryId: 'oi-id',
    generationContract: contract,
    blueprint,
    compactGenerationContext: {},
    constrainedReasoningContext: {
      constrained: false,
      warnings: ['No reasoning path service was available.'],
    },
    exampleCases: [],
    schemaContract: {},
    editorialPatterns: {},
    diagnosis: contract.diagnosis,
    wholeEducationSchema: wholeSchema(),
    model: 'gpt-4o-mini',
    promptVersion: 'test-section-generation.v1',
    createCompletion: jest.fn(async (_request, section) => ({
      choices: [
        {
          message: {
            content: JSON.stringify({ [section]: sectionPayloads[section] }),
          },
        },
      ],
    })),
    ...overrides,
  };
}

describe('EducationSectionGenerationService', () => {
  it('generates planned sections from blueprint allocation and assembles one draft', async () => {
    const service = new EducationSectionGenerationService();
    const createCompletion = jest.fn(async (_request, section) => ({
      choices: [
        {
          message: {
            content: JSON.stringify({ [section]: sectionPayloads[section] }),
          },
        },
      ],
    }));

    const result = await service.generate(input({ createCompletion }));

    expect(result.draft).toEqual(
      expect.objectContaining({
        summary: sectionPayloads.summary,
        investigations: sectionPayloads.investigations,
        differentials: sectionPayloads.differentials,
        recallPrompts: sectionPayloads.recallPrompts,
        references: [],
      }),
    );
    expect(createCompletion).toHaveBeenCalledTimes(7);
    expect(result.sectionResults.map((item) => item.section)).toContain(
      'references',
    );
    expect(result.telemetry).toEqual(
      expect.objectContaining({
        totalPlannedSectionCount: 13,
        generatedSectionCount: 13,
        failedSection: null,
        contractFingerprint: 'contract-fingerprint',
        blueprintFingerprint: 'blueprint-fingerprint',
        assembled: true,
      }),
    );
  });

  it('emits canonical empty content and skips OpenAI for unallocated substantive sections', async () => {
    const service = new EducationSectionGenerationService();
    const generatedSections: EducationSectionId[] = [];
    const createCompletion = jest.fn(async (_request, section) => {
      generatedSections.push(section);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({ [section]: sectionPayloads[section] }),
            },
          },
        ],
      };
    });

    const result = await service.generate(input({ createCompletion }));

    expect(result.draft.scoringSystems).toEqual([]);
    expect(result.draft.keySymptoms).toEqual([]);
    expect(result.draft.keySigns).toEqual([]);
    expect(result.draft.examPearls).toEqual([]);
    expect(generatedSections).not.toContain('scoringSystems');
    expect(JSON.stringify(result.draft.scoringSystems)).not.toMatch(
      /Alvarado|MANTRELS|appendicitis/i,
    );
    expect(
      result.sectionResults.find((item) => item.section === 'scoringSystems'),
    ).toEqual(
      expect.objectContaining({
        requirementKeys: [],
        warnings: ['no_blueprint_requirements_for_section'],
        content: [],
      }),
    );
  });
  it('passes shared contract and blueprint fingerprints to every generated section', async () => {
    const service = new EducationSectionGenerationService();
    const createCompletion = jest.fn(async (request, section) => {
      const body = JSON.parse(request.messages[1].content as string);
      expect(body.sharedEducationPlan.contractFingerprint).toBe(
        'contract-fingerprint',
      );
      expect(body.sharedEducationPlan.blueprintFingerprint).toBe(
        'blueprint-fingerprint',
      );
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({ [section]: sectionPayloads[section] }),
            },
          },
        ],
      };
    });

    await service.generate(input({ createCompletion }));

    expect(createCompletion).toHaveBeenCalledTimes(7);
  });

  it('sends only section-allocated requirements and marks primary versus secondary realization', async () => {
    const service = new EducationSectionGenerationService();
    const seen: Record<string, unknown> = {};
    const createCompletion = jest.fn(async (request, section) => {
      seen[section] = JSON.parse(request.messages[1].content as string);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({ [section]: sectionPayloads[section] }),
            },
          },
        ],
      };
    });

    await service.generate(input({ createCompletion }));

    const differentials = seen.differentials as {
      sectionPlan: { requirements: Array<Record<string, unknown>> };
    };
    const investigations = seen.investigations as {
      sectionPlan: { requirements: Array<Record<string, unknown>> };
    };
    expect(differentials.sectionPlan.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requirementKey: 'teaching-rule:rule-rickets:rule-rickets-rev',
          realization: 'primary',
        }),
        expect.objectContaining({
          category: 'required_distinction',
          realization: 'primary',
        }),
      ]),
    );
    expect(investigations.sectionPlan.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requirementKey: 'teaching-rule:rule-dxa:rule-dxa-rev',
          realization: 'primary',
        }),
        expect.objectContaining({
          requirementKey: 'teaching-rule:rule-rickets:rule-rickets-rev',
          realization: 'secondary',
        }),
      ]),
    );
    expect(
      investigations.sectionPlan.requirements.map(
        (requirement) => requirement.requirementKey,
      ),
    ).not.toContain('teaching-rule:rule-management:rule-management-rev');
  });

  it('includes required distinctions only in allocated sections', async () => {
    const service = new EducationSectionGenerationService();
    const seen: Record<string, unknown> = {};
    const createCompletion = jest.fn(async (request, section) => {
      seen[section] = JSON.parse(request.messages[1].content as string);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({ [section]: sectionPayloads[section] }),
            },
          },
        ],
      };
    });

    await service.generate(input({ createCompletion }));

    expect(
      (seen.differentials as { sectionPlan: { requiredDistinctions: unknown[] } })
        .sectionPlan.requiredDistinctions,
    ).toEqual([
      expect.objectContaining({
        diagnosisRegistryId: ricketsId,
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        sourceRuleId: 'rule-rickets',
        sourceRuleRevisionId: 'rule-rickets-rev',
      }),
    ]);
    expect(
      (seen.investigations as {
        sectionPlan: { requiredDistinctions: unknown[] };
      }).sectionPlan.requiredDistinctions,
    ).toHaveLength(0);
  });

  it('generates derived learning aids after substantive content and prohibits new clinical claims', async () => {
    const service = new EducationSectionGenerationService();
    let recallPrompt: Record<string, unknown> | null = null;
    const createCompletion = jest.fn(async (request, section) => {
      if (section === 'recallPrompts') {
        recallPrompt = JSON.parse(request.messages[1].content as string);
        expect(request.messages[0].content).toContain(
          'do not introduce new clinical claims',
        );
      }
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({ [section]: sectionPayloads[section] }),
            },
          },
        ],
      };
    });

    await service.generate(input({ createCompletion }));

    expect(recallPrompt?.assembledSubstantiveContent).toEqual(
      expect.objectContaining({
        summary: sectionPayloads.summary,
        investigations: sectionPayloads.investigations,
      }),
    );
  });

  it('fails invalid section JSON before assembly', async () => {
    const service = new EducationSectionGenerationService();

    await expect(
      service.generate(
        input({
          createCompletion: jest.fn(async () => ({
            choices: [{ message: { content: '{"summary":' } }],
          })),
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses a section-only schema derived from the canonical whole schema', () => {
    const service = new EducationSectionGenerationService();

    const request = service.buildRequest(
      input(),
      'investigations',
      {},
    );

    expect(request.response_format?.json_schema?.schema).toEqual({
      type: 'object',
      additionalProperties: false,
      required: ['investigations'],
      properties: {
        investigations: { type: 'array' },
      },
    });
  });
});
