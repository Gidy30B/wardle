import { EducationGenerationContractService } from './education-generation-contract.service';

function buildLifecycleContract(overrides: Record<string, unknown> = {}) {
  const ricketsId = '71e19421-85d3-4eca-a325-f1c53b3fcd5e';
  return {
    diagnosis: {
      diagnosisRegistryId: 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
      displayLabel: 'Osteogenesis Imperfecta',
      canonicalName: 'osteogenesis imperfecta',
    },
    ready: true,
    readiness: {
      authority: { ready: true },
    },
    editorialBrief: {
      id: 'brief-oi',
      version: 3,
      materialHash: 'brief-hash-v3',
      approvalDecisionId: 'brief-approval-v3',
      summary: 'Teach OI with rickets distinction.',
      learningGoals: ['Distinguish OI from nutritional rickets.'],
      requiredTeachingRuleIds: [],
      requiredMimicIds: [ricketsId],
      requiredPitfalls: [],
      keyInvestigations: [],
      managementAnchors: [],
      difficultyGuidance: ['Do not overstate fracture specificity.'],
      caseGenerationGuidance: [],
      educationGuidance: ['Preserve the governed rickets distinction.'],
      graphGuidance: [],
    },
    teachingRules: [
      {
        ruleId: 'rule-bone-density',
        stableKey: 'bone-density',
        revisionId: 'rule-bone-density-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-bone-density',
        approvalDecisionId: 'approval-bone-density',
        title: 'Bone Density Scan in OI',
        category: 'investigation_concept',
        importance: 'high',
        rationale: 'Bone density supports fragility assessment.',
        acceptableManifestations: ['low bone density'],
        requiredDifferentials: [],
        expectedEvidence: {},
        difficultyHints: {},
        sourceConcepts: [],
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        source: 'EDITOR_CREATED',
      },
      {
        ruleId: 'rule-rickets',
        stableKey: 'rickets-distinction',
        revisionId: 'rule-rickets-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-rickets',
        approvalDecisionId: 'approval-rickets',
        title:
          'Differentiating Nutritional Vitamin D Deficiency Rickets from OI',
        category: 'differential_concept',
        importance: 'critical',
        rationale: 'This distinction is required by the governed Brief.',
        acceptableManifestations: [],
        requiredDifferentials: [{ diagnosisRegistryId: ricketsId }],
        expectedEvidence: {},
        difficultyHints: {},
        sourceConcepts: [],
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        source: 'EDITOR_CREATED',
      },
      {
        ruleId: 'rule-genetics',
        stableKey: 'genetic-testing',
        revisionId: 'rule-genetics-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-genetics',
        approvalDecisionId: 'approval-genetics',
        title: 'Genetic Testing for OI',
        category: 'investigation_concept',
        importance: 'high',
        rationale: 'Genetic testing supports OI confirmation.',
        acceptableManifestations: ['pathogenic collagen variant'],
        requiredDifferentials: [],
        expectedEvidence: {},
        difficultyHints: {},
        sourceConcepts: [],
        avoidTooEarly: false,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
        appliesToGraph: false,
        source: 'EDITOR_CREATED',
      },
    ],
    requiredObligations: [
      {
        key: `editorial_brief.requiredMimicIds.0:${ricketsId}`,
        source: 'editorial_brief.requiredMimicIds',
        artifactType: 'DiagnosisRegistry',
        artifactId: ricketsId,
        index: 0,
        reason: 'Required mimic must be covered.',
      },
    ],
    satisfiedObligations: [
      {
        key: `editorial_brief.requiredMimicIds.0:${ricketsId}`,
        source: 'editorial_brief.requiredMimicIds',
        artifactType: 'DiagnosisRegistry',
        artifactId: ricketsId,
        index: 0,
        reason: 'Required mimic must be covered.',
      },
    ],
    unsatisfiedObligations: [],
    ...overrides,
  };
}

describe('EducationGenerationContractService', () => {
  it('compiles exact-current Teaching Plan authority into a generation contract', async () => {
    const lifecyclePolicy = {
      getAuthoritativeScaffoldContract: jest
        .fn()
        .mockResolvedValue(buildLifecycleContract()),
    };
    const prisma = {
      diagnosisRegistry: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            displayLabel: 'Nutritional Vitamin D Deficiency Rickets',
            canonicalName: 'nutritional vitamin d deficiency rickets',
          },
        ]),
      },
    };
    const service = new EducationGenerationContractService(
      prisma as never,
      lifecyclePolicy as never,
    );

    const contract = await service.compile(
      'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
    );

    expect(contract.authority.editorialBrief).toEqual(
      expect.objectContaining({
        version: 3,
        materialHash: 'brief-hash-v3',
        approvalDecisionId: 'brief-approval-v3',
      }),
    );
    expect(contract.telemetry.authoritativeTeachingRuleCount).toBe(3);
    expect(contract.telemetry.requiredDistinctionCount).toBe(1);
    expect(contract.requiredDistinctions).toEqual([
      {
        diagnosisRegistryId: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        sourceRuleId: 'rule-rickets',
        sourceRuleRevisionId: 'rule-rickets-rev-1',
      },
    ]);
    expect(contract.constraints.requiredMimics).toEqual([
      expect.objectContaining({
        diagnosisRegistryId: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        teachingRuleSatisfied: true,
      }),
    ]);
    expect(contract.sourceFingerprint).toMatch(/^[a-f0-9]{64}$/);
  });

  it('does not need reasoning paths, graph facts, existing education, or cases to preserve governed distinctions', async () => {
    const lifecyclePolicy = {
      getAuthoritativeScaffoldContract: jest
        .fn()
        .mockResolvedValue(buildLifecycleContract()),
    };
    const prisma = {
      diagnosisRegistry: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            displayLabel: 'Nutritional Vitamin D Deficiency Rickets',
            canonicalName: 'nutritional vitamin d deficiency rickets',
          },
        ]),
      },
    };
    const service = new EducationGenerationContractService(
      prisma as never,
      lifecyclePolicy as never,
    );

    const contract = await service.compile('registry-without-enrichment');

    expect(contract.telemetry.governedTeachingRulesPresent).toBe(true);
    expect(contract.requiredDistinctions[0]?.diagnosisName).toBe(
      'Nutritional Vitamin D Deficiency Rickets',
    );
  });
});
