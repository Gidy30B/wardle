import { BadRequestException } from '@nestjs/common';
import {
  EducationBlueprintService,
  type EducationBlueprint,
  type EducationBlueprintRequirement,
} from './education-blueprint.service';
import {
  EducationCoverageValidationService,
  type EducationCoverageStatus,
} from './education-coverage-validation.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

const ricketsId = 'rickets-registry-id';

function buildContract(
  overrides: Partial<EducationGenerationContract> = {},
): EducationGenerationContract {
  const contract: EducationGenerationContract = {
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
    learningGoals: [],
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
          'DXA provides fracture-risk context but does not establish cause.',
        importance: 'high',
        acceptableManifestations: ['DXA'],
        requiredDifferentials: [],
        expectedEvidence: {
          role: 'fracture-risk context',
          limitation: 'does not establish cause',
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
        title: 'Distinguish rickets from OI',
        rationale: 'Required governed distinction.',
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
        difficultyHints: null,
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
      cautions: [],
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
  return { ...contract, ...overrides };
}

function buildBlueprint(contract = buildContract()): EducationBlueprint {
  return {
    ...new EducationBlueprintService().build(contract),
    blueprintFingerprint: 'blueprint-fingerprint',
  };
}

function coverageInput(
  education: Record<string, unknown>,
  overrides: {
    contract?: EducationGenerationContract;
    blueprint?: EducationBlueprint;
  } = {},
) {
  const generationContract = overrides.contract ?? buildContract();
  const blueprint = overrides.blueprint ?? buildBlueprint(generationContract);
  return { generationContract, blueprint, assembledEducation: education };
}

function education(overrides: Record<string, unknown> = {}) {
  return {
    summary: {},
    clinicalPattern: [],
    keySymptoms: [],
    keySigns: [],
    examPearls: [],
    scoringSystems: [],
    investigations: [
      {
        id: 'dxa',
        title: 'DXA',
        role: 'fracture-risk context',
        limitation: 'Does not establish cause or distinguish rickets alone.',
      },
    ],
    differentials: [
      {
        id: 'rickets',
        title: 'Distinguish rickets from OI',
        diagnosisRegistryId: ricketsId,
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        discriminator: 'Mineralization findings rather than inherited collagen fragility.',
      },
    ],
    management: [
      {
        id: 'safe-handling',
        title: 'Safe handling',
        content: 'Use safe handling to reduce fracture risk.',
      },
    ],
    complications: [],
    pitfalls: [],
    recallPrompts: [],
    references: [],
    ...overrides,
  };
}

function status(
  report: ReturnType<EducationCoverageValidationService['validate']>,
  key: string,
): EducationCoverageStatus {
  const item = report.requirements.find(
    (requirement) => requirement.requirementKey === key,
  );
  expect(item).toBeDefined();
  return item!.status;
}

function mutateRequirement(
  blueprint: EducationBlueprint,
  key: string,
  mutate: (requirement: EducationBlueprintRequirement) => EducationBlueprintRequirement,
): EducationBlueprint {
  return {
    ...blueprint,
    requirements: blueprint.requirements.map((requirement) =>
      requirement.requirementKey === key ? mutate(requirement) : requirement,
    ),
  };
}

describe('EducationCoverageValidationService', () => {
  const service = new EducationCoverageValidationService();
  const dxaKey = 'teaching-rule:rule-dxa:rule-dxa-rev';
  const ricketsKey = 'teaching-rule:rule-rickets:rule-rickets-rev';
  const distinctionKey = `required-distinction:${ricketsId}:rule-rickets:rule-rickets-rev`;

  it('reports every blueprint requirement exactly once and reconciles counts', () => {
    const blueprint = buildBlueprint();
    const report = service.validate(coverageInput(education(), { blueprint }));

    expect(report.requirements.map((item) => item.requirementKey).sort()).toEqual(
      blueprint.requirements.map((item) => item.requirementKey).sort(),
    );
    expect(report.summary.totalRequirementCount).toBe(
      blueprint.telemetry.totalRequirementCount,
    );
    expect(report.summary.totalRequirementCount).toBe(
      report.summary.coveredCount +
        report.summary.partialCount +
        report.summary.missingCount +
        report.summary.unverifiableCount,
    );
  });

  it('does not treat generated section existence alone as covered', () => {
    const report = service.validate(
      coverageInput(education({ investigations: [{}] })),
    );

    expect(status(report, dxaKey)).toBe('MISSING');
  });

  it('marks structured requirements covered when all governed components are present', () => {
    const report = service.validate(coverageInput(education()));

    expect(status(report, dxaKey)).toBe('COVERED');
  });

  it('marks structured requirements partial when a mandatory component is absent', () => {
    const report = service.validate(
      coverageInput(
        education({
          investigations: [
            {
              title: 'DXA',
              role: 'fracture-risk context',
            },
          ],
        }),
      ),
    );

    expect(status(report, dxaKey)).toBe('PARTIAL');
    expect(
      report.requirements.find((item) => item.requirementKey === dxaKey)
        ?.coveredComponents,
    ).toEqual(['role']);
  });

  it('marks absent realization as missing', () => {
    const report = service.validate(coverageInput(education({ management: [] })));

    expect(status(report, 'teaching-rule:rule-management:rule-management-rev')).toBe(
      'MISSING',
    );
  });

  it('marks prose-only ambiguous realization unverifiable', () => {
    const contract = buildContract({
      learningGoals: ['Teach learner why safe handling matters.'],
    });
    const blueprint = buildBlueprint(contract);
    const report = service.validate(
      coverageInput(
        education({ summary: 'Teach learner why safe handling matters.' }),
        { contract, blueprint },
      ),
    );

    expect(status(report, 'editorial-brief-learning-goal:0')).toBe(
      'UNVERIFIABLE',
    );
  });

  it('requires exact Registry identity for governed distinctions', () => {
    const covered = service.validate(coverageInput(education()));
    const wrong = service.validate(
      coverageInput(
        education({
          differentials: [
            {
              diagnosisRegistryId: 'different-id',
              diagnosisName: 'Renal Rickets Mimic',
            },
          ],
        }),
      ),
    );

    expect(status(covered, distinctionKey)).toBe('COVERED');
    expect(status(wrong, distinctionKey)).toBe('MISSING');
  });

  it('does not let recall prompts satisfy a required distinction', () => {
    const report = service.validate(
      coverageInput(
        education({
          differentials: [],
          recallPrompts: [
            {
              prompt:
                'How is Nutritional Vitamin D Deficiency Rickets different?',
            },
          ],
        }),
      ),
    );

    expect(status(report, distinctionKey)).toBe('MISSING');
    expect(
      report.requirements.find((item) => item.requirementKey === distinctionKey)
        ?.warnings,
    ).toContain('derived_learning_aid_cannot_satisfy_substantive_requirement');
  });

  it('does not mark a requirement covered from secondary-only realization', () => {
    const blueprint = mutateRequirement(buildBlueprint(), dxaKey, (requirement) => ({
      ...requirement,
      targetSections: ['investigations', 'differentials'],
      primarySection: 'investigations',
      secondarySections: ['differentials'],
    }));
    const report = service.validate(
      coverageInput(
        education({
          investigations: [],
          differentials: [{ title: 'DXA', role: 'fracture-risk context' }],
        }),
        { blueprint },
      ),
    );

    expect(status(report, dxaKey)).toBe('PARTIAL');
  });

  it('requires structured scoring objects for scoring requirements', () => {
    const contract = buildContract({
      teachingPoints: [
        {
          ...buildContract().teachingPoints[0],
          ruleId: 'rule-score',
          revisionId: 'rule-score-rev',
          title: 'Severity score',
          type: 'investigation_concept',
          acceptableManifestations: ['Severity score'],
          expectedEvidence: null,
        },
      ],
      requiredDistinctions: [],
    });
    const blueprint = buildBlueprint(contract);
    const report = service.validate(
      coverageInput(
        education({
          scoringSystems: ['Severity score'],
          investigations: [],
          differentials: [],
        }),
        { contract, blueprint },
      ),
    );

    expect(status(report, 'teaching-rule:rule-score:rule-score-rev')).toBe(
      'UNVERIFIABLE',
    );
  });

  it('rejects stale contract or blueprint fingerprints', () => {
    const contract = buildContract();
    const blueprint = buildBlueprint(contract);

    expect(() =>
      service.validate({
        ...coverageInput(education(), { contract, blueprint }),
        expectedContractFingerprint: 'stale',
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      service.validate({
        ...coverageInput(education(), { contract, blueprint }),
        expectedBlueprintFingerprint: 'stale',
      }),
    ).toThrow(BadRequestException);
  });

  it('reports truthful OI fixture telemetry including required distinction coverage', () => {
    const report = service.validate(coverageInput(education()));

    expect(report.telemetry).toEqual(
      expect.objectContaining({
        totalRequirementCount: 4,
        requiredDistinctionsTotal: 1,
        requiredDistinctionsCovered: 1,
        contractFingerprint: 'contract-fingerprint',
        blueprintFingerprint: 'blueprint-fingerprint',
        failingRequirementKeys: [],
      }),
    );
    expect(status(report, ricketsKey)).toBe('COVERED');
    expect(report.summary.coverageComplete).toBe(true);
  });
});
