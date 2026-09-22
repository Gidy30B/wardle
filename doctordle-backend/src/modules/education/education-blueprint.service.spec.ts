import {
  EDUCATION_BLUEPRINT_ALLOCATION_VERSION,
  EducationBlueprintService,
  type EducationBlueprint,
} from './education-blueprint.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

const ricketsId = '71e19421-85d3-4eca-a325-f1c53b3fcd5e';

function buildContract(
  overrides: Partial<EducationGenerationContract> = {},
): EducationGenerationContract {
  const contract: EducationGenerationContract = {
    diagnosis: {
      diagnosisRegistryId: 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d',
      name: 'Osteogenesis Imperfecta',
      canonicalName: 'osteogenesis imperfecta',
    },
    authority: {
      editorialBrief: {
        id: 'brief-oi',
        version: 3,
        materialHash: 'brief-hash-v3',
        approvalDecisionId: 'brief-approval-v3',
      },
      teachingRules: [
        {
          ruleId: 'rule-bone-density',
          revisionId: 'rule-bone-density-rev-1',
          materialHash: 'hash-bone-density',
          approvalDecisionId: 'approval-bone-density',
          type: 'investigation_concept',
        },
        {
          ruleId: 'rule-rickets',
          revisionId: 'rule-rickets-rev-1',
          materialHash: 'hash-rickets',
          approvalDecisionId: 'approval-rickets',
          type: 'differential_concept',
        },
        {
          ruleId: 'rule-management',
          revisionId: 'rule-management-rev-1',
          materialHash: 'hash-management',
          approvalDecisionId: 'approval-management',
          type: 'management_concept',
        },
      ],
    },
    learningGoals: ['Distinguish OI from nutritional rickets.'],
    teachingPoints: [
      {
        ruleId: 'rule-bone-density',
        stableKey: 'bone-density',
        revisionId: 'rule-bone-density-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-bone-density',
        approvalDecisionId: 'approval-bone-density',
        type: 'investigation_concept',
        title: 'Bone Density Scan in OI',
        rationale: 'Bone density supports fragility assessment.',
        importance: 'high',
        acceptableManifestations: ['low bone density'],
        requiredDifferentials: [],
        expectedEvidence: null,
        difficultyHints: null,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
      {
        ruleId: 'rule-rickets',
        stableKey: 'rickets-distinction',
        revisionId: 'rule-rickets-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-rickets',
        approvalDecisionId: 'approval-rickets',
        type: 'differential_concept',
        title:
          'Differentiating Nutritional Vitamin D Deficiency Rickets from OI',
        rationale: 'This distinction is required by the governed Brief.',
        importance: 'critical',
        acceptableManifestations: [],
        requiredDifferentials: [
          {
            diagnosisRegistryId: ricketsId,
            diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
            sourceRuleId: 'rule-rickets',
            sourceRuleRevisionId: 'rule-rickets-rev-1',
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
        revisionId: 'rule-management-rev-1',
        revisionNumber: 1,
        materialHash: 'hash-management',
        approvalDecisionId: 'approval-management',
        type: 'management_concept',
        title: 'Fracture safety planning',
        rationale: 'Management should avoid preventable fracture risk.',
        importance: 'high',
        acceptableManifestations: ['fracture-prevention counseling'],
        requiredDifferentials: [],
        expectedEvidence: null,
        difficultyHints: {
          cautions: ['Avoid implying routine handling is harmless.'],
        },
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
    ],
    requiredDistinctions: [
      {
        diagnosisRegistryId: ricketsId,
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        sourceRuleId: 'rule-rickets',
        sourceRuleRevisionId: 'rule-rickets-rev-1',
      },
    ],
    constraints: {
      cautions: ['Preserve the governed rickets distinction.'],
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

function requirement(
  blueprint: EducationBlueprint,
  key: string,
) {
  const item = blueprint.requirements.find(
    (candidate) => candidate.requirementKey === key,
  );
  expect(item).toBeDefined();
  return item!;
}

describe('EducationBlueprintService', () => {
  const service = new EducationBlueprintService();

  it('allocates governed OI teaching contract requirements by canonical education section', () => {
    const blueprint = service.build(buildContract());

    expect(blueprint.sourceFingerprint).toBe('contract-fingerprint');
    expect(blueprint.allocationVersion).toBe(
      EDUCATION_BLUEPRINT_ALLOCATION_VERSION,
    );
    expect(blueprint.blueprintFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(blueprint.requirements.map((item) => item.requirementKey)).toEqual(
      expect.arrayContaining([
        'teaching-rule:rule-bone-density:rule-bone-density-rev-1',
        'teaching-rule:rule-rickets:rule-rickets-rev-1',
        'teaching-rule:rule-management:rule-management-rev-1',
        `required-distinction:${ricketsId}:rule-rickets:rule-rickets-rev-1`,
      ]),
    );
    expect(
      requirement(
        blueprint,
        'teaching-rule:rule-bone-density:rule-bone-density-rev-1',
      ).targetSections,
    ).toEqual(['investigations']);
    expect(
      requirement(
        blueprint,
        'teaching-rule:rule-management:rule-management-rev-1',
      ).targetSections,
    ).toEqual(['management', 'pitfalls']);
    expect(
      requirement(
        blueprint,
        'teaching-rule:rule-rickets:rule-rickets-rev-1',
      ).targetSections,
    ).toEqual(['differentials']);
  });

  it('preserves required distinction identity and maps it to differentials', () => {
    const blueprint = service.build(buildContract());
    const distinction = requirement(
      blueprint,
      `required-distinction:${ricketsId}:rule-rickets:rule-rickets-rev-1`,
    );

    expect(distinction).toEqual(
      expect.objectContaining({
        category: 'required_distinction',
        group: 'structured_teaching_object',
        relatedDiagnosisRegistryId: ricketsId,
        relatedDiagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
        targetSections: ['differentials'],
        linkedRequirementKeys: [
          'teaching-rule:rule-rickets:rule-rickets-rev-1',
        ],
      }),
    );
    expect(distinction.source).toEqual(
      expect.objectContaining({
        type: 'required_distinction',
        id: 'rule-rickets',
        revisionId: 'rule-rickets-rev-1',
        sourceFingerprint: 'contract-fingerprint',
      }),
    );
  });

  it('distinguishes core content, structured objects, and derived learning aids', () => {
    const contract = buildContract({
      teachingPoints: [
        ...buildContract().teachingPoints,
        {
          ruleId: 'rule-finding',
          stableKey: 'blue-sclerae',
          revisionId: 'rule-finding-rev-1',
          revisionNumber: 1,
          materialHash: 'hash-finding',
          approvalDecisionId: 'approval-finding',
          type: 'finding_concept',
          title: 'Blue sclerae pattern',
          rationale: 'Blue sclerae support the clinical pattern.',
          importance: 'high',
          acceptableManifestations: ['blue sclerae'],
          requiredDifferentials: [],
          expectedEvidence: null,
          difficultyHints: null,
          appliesToEducation: true,
          appliesToCaseGeneration: true,
        },
        {
          ruleId: 'rule-recall',
          stableKey: 'oi-recall',
          revisionId: 'rule-recall-rev-1',
          revisionNumber: 1,
          materialHash: 'hash-recall',
          approvalDecisionId: 'approval-recall',
          type: 'recall_concept',
          title: 'Recall why recurrent fractures matter',
          rationale: 'Learners should test the reasoning step.',
          importance: 'supporting',
          acceptableManifestations: [],
          requiredDifferentials: [],
          expectedEvidence: null,
          difficultyHints: null,
          appliesToEducation: true,
          appliesToCaseGeneration: true,
        },
      ],
      sourceFingerprint: 'contract-with-recall',
    });

    const blueprint = service.build(contract);

    expect(
      requirement(
        blueprint,
        'teaching-rule:rule-finding:rule-finding-rev-1',
      ),
    ).toEqual(
      expect.objectContaining({
        group: 'core_explanatory_content',
        targetSections: ['clinicalPattern'],
      }),
    );
    expect(
      requirement(blueprint, 'teaching-rule:rule-rickets:rule-rickets-rev-1'),
    ).toEqual(
      expect.objectContaining({
        group: 'structured_teaching_object',
      }),
    );
    expect(
      requirement(blueprint, 'teaching-rule:rule-recall:rule-recall-rev-1'),
    ).toEqual(
      expect.objectContaining({
        group: 'derived_learning_aid',
        targetSections: ['recallPrompts'],
        realizationMode: 'derived_from_substantive_content',
      }),
    );
  });

  it('keeps learning goals separate from teaching rules', () => {
    const blueprint = service.build(buildContract());
    const learningGoal = requirement(
      blueprint,
      'editorial-brief-learning-goal:0',
    );

    expect(learningGoal.source.type).toBe('editorial_brief_learning_goal');
    expect(learningGoal.category).toBe('learning_goal');
    expect(learningGoal.targetSections).toEqual([
      'summary',
      'clinicalPattern',
    ]);
    expect(
      blueprint.requirements.filter(
        (item) => item.source.type === 'teaching_rule',
      ),
    ).toHaveLength(3);
  });

  it('places unclassifiable governed requirements in unresolvedRequirements', () => {
    const contract = buildContract({
      teachingPoints: [
        {
          ...buildContract().teachingPoints[0],
          ruleId: 'rule-unknown',
          revisionId: 'rule-unknown-rev-1',
          type: 'unsupported_concept',
          title: 'Unknown governed concept',
        },
      ],
      requiredDistinctions: [],
      constraints: {
        cautions: [],
        requiredMimics: [],
      },
      sourceFingerprint: 'contract-with-unknown',
    });

    const blueprint = service.build(contract);
    const unknown = requirement(
      blueprint,
      'teaching-rule:rule-unknown:rule-unknown-rev-1',
    );

    expect(unknown.targetSections).toEqual([]);
    expect(unknown.realizationMode).toBe('review_required');
    expect(unknown.warnings).toContain('unsupported_teaching_rule_category');
    expect(blueprint.unresolvedRequirements).toEqual([unknown]);
    expect(blueprint.telemetry.unresolvedRequirementCount).toBe(1);
  });

  it('counts multi-section requirements once and reports section counts', () => {
    const blueprint = service.build(buildContract());

    expect(blueprint.telemetry.totalRequirementCount).toBe(
      blueprint.telemetry.allocatedRequirementCount +
        blueprint.telemetry.unresolvedRequirementCount,
    );
    expect(blueprint.telemetry.multiSectionRequirementCount).toBe(2);
    expect(blueprint.telemetry.sectionRequirementCounts.differentials).toBe(2);
    expect(blueprint.telemetry.sectionRequirementCounts.management).toBe(1);
    expect(blueprint.telemetry.sectionRequirementCounts.pitfalls).toBe(2);
  });

  it('changes blueprint fingerprint when source fingerprint changes', () => {
    const first = service.build(buildContract());
    const second = service.build(
      buildContract({ sourceFingerprint: 'changed-contract-fingerprint' }),
    );

    expect(second.sourceFingerprint).toBe('changed-contract-fingerprint');
    expect(second.blueprintFingerprint).not.toBe(first.blueprintFingerprint);
  });

  it('detects silently dropped required requirements in completeness checks', () => {
    const blueprint = service.build(buildContract());

    expect(() =>
      service.assertCompleteness({
        ...blueprint,
        telemetry: {
          ...blueprint.telemetry,
          totalRequirementCount: blueprint.telemetry.totalRequirementCount - 1,
        },
      }),
    ).toThrow('Education blueprint telemetry completeness mismatch');
  });
});
