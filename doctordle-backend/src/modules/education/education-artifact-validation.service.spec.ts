import { BadRequestException } from '@nestjs/common';
import {
  EducationBlueprintService,
  type EducationBlueprint,
} from './education-blueprint.service';
import { EducationArtifactValidationService } from './education-artifact-validation.service';
import { EducationCoverageValidationService } from './education-coverage-validation.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

const ricketsId = 'rickets-registry-id';

function contract(): EducationGenerationContract {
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
          ruleId: 'rule-rickets',
          revisionId: 'rule-rickets-rev',
          materialHash: 'hash-rickets',
          approvalDecisionId: 'approval-rickets',
          type: 'differential_concept',
        },
      ],
    },
    learningGoals: [],
    teachingPoints: [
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
      authoritativeTeachingRuleCount: 1,
      requiredDistinctionCount: 1,
      governedTeachingRulesPresent: true,
      exactCurrentBriefPresent: true,
    },
    sourceFingerprint: 'contract-fingerprint',
  };
}

function blueprint(generationContract = contract()): EducationBlueprint {
  return {
    ...new EducationBlueprintService().build(generationContract),
    blueprintFingerprint: 'blueprint-fingerprint',
  };
}

function education(overrides: Record<string, unknown> = {}) {
  return {
    summary: {},
    clinicalPattern: [],
    keySymptoms: [],
    keySigns: [],
    examPearls: [],
    scoringSystems: [],
    investigations: [],
    differentials: [
      {
        id: 'rickets',
        type: 'HIGH_YIELD_DISCRIMINATOR',
        title: 'Nutritional Vitamin D Deficiency Rickets',
        content: 'Rickets can cause bone pain and deformity.',
        whyItMatters: 'It is a required mimic.',
        discriminator: 'Mineralization findings rather than collagen fragility.',
        managementImplication: null,
        escalationImplication: null,
        trapAvoided: null,
        diagnosisRegistryId: ricketsId,
        diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
      },
    ],
    management: [],
    complications: [],
    pitfalls: [],
    recallPrompts: [],
    references: [],
    ...overrides,
  };
}

function coverageReport(
  generationContract = contract(),
  educationArtifact = education(),
) {
  return new EducationCoverageValidationService().validate({
    generationContract,
    blueprint: blueprint(generationContract),
    assembledEducation: educationArtifact,
  });
}

describe('EducationArtifactValidationService', () => {
  const service = new EducationArtifactValidationService();

  it('consumes canonical Education with contract, blueprint, and coverage report', () => {
    const generationContract = contract();
    const educationArtifact = education();
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
    });

    expect(report.contractFingerprint).toBe('contract-fingerprint');
    expect(report.blueprintFingerprint).toBe('blueprint-fingerprint');
    expect(report.validationStatus).toBe('PASS');
  });

  it('blocks fingerprint mismatch before treating validation as successful', () => {
    const generationContract = contract();
    const educationArtifact = education();
    const staleCoverage = {
      ...coverageReport(generationContract, educationArtifact),
      contractFingerprint: 'stale',
    };

    expect(() =>
      service.validate({
        generationContract,
        blueprint: blueprint(generationContract),
        coverageReport: staleCoverage,
        education: educationArtifact,
      }),
    ).toThrow(BadRequestException);
  });

  it('produces deterministic duplicate findings without semantic guessing', () => {
    const duplicate = {
      id: 'item-1',
      type: 'MANAGEMENT',
      title: 'Safe handling',
      content: 'Use safe handling during transfers to reduce fracture risk.',
      whyItMatters: 'Fragile bones fracture with low-impact handling.',
      discriminator: null,
      managementImplication: 'Coordinate careful transfers.',
      escalationImplication: null,
      trapAvoided: null,
    };
    const educationArtifact = education({
      management: [duplicate, { ...duplicate, id: 'item-2' }],
    });
    const generationContract = contract();
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
    });

    expect(
      report.deterministicFindings.some(
        (finding) => finding.category === 'duplicate_structured_item',
      ),
    ).toBe(true);
  });

  it('blocks non-empty content in a section with zero Blueprint requirements', () => {
    const generationContract = contract();
    const educationArtifact = education({
      scoringSystems: [
        {
          id: 'alvarado-score',
          name: 'Alvarado score',
          use: 'Risk stratifies suspected appendicitis using MANTRELS.',
          components: ['Migration', 'Anorexia', 'Nausea'],
          caution: 'Not applicable to OI.',
        },
      ],
    });
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
    });

    expect(report.validationStatus).toBe('BLOCKED');
    expect(report.deterministicFindings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: 'UNALLOCATED_SECTION_CONTENT',
          severity: 'MAJOR',
          section: 'scoringSystems',
          repairable: true,
        }),
      ]),
    );
  });

  it('does not block canonical empty unallocated sections', () => {
    const generationContract = contract();
    const educationArtifact = education({ scoringSystems: [] });
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
    });

    expect(
      report.deterministicFindings.some(
        (finding) => finding.category === 'UNALLOCATED_SECTION_CONTENT',
      ),
    ).toBe(false);
  });
  it('parses valid structured critic findings', () => {
    const parsed = service.parseClinicalReviewResponse(
      JSON.stringify({
        findings: [
          {
            severity: 'CRITICAL',
            category: 'investigation_overstatement',
            section: 'investigations',
            relatedSections: ['pitfalls'],
            requirementKeys: ['teaching-rule:rule-dxa:rule-dxa-rev'],
            problem: 'Genetic testing is phrased as universally confirmatory.',
            whyItMatters: 'This overstates diagnostic certainty.',
            repairInstruction:
              'Qualify the investigation interpretation without changing the requirement.',
            evidence: ['genetic testing confirms all OI'],
            repairable: true,
          },
        ],
      }),
    );

    expect(parsed.findings).toEqual([
      expect.objectContaining({
        source: 'MODEL_REVIEW',
        severity: 'CRITICAL',
        section: 'investigations',
        repairable: true,
      }),
    ]);
  });

  it('rejects invalid critic output', () => {
    expect(() =>
      service.parseClinicalReviewResponse(
        JSON.stringify({ findings: [{ severity: 'CRITICAL' }] }),
      ),
    ).toThrow(BadRequestException);
  });

  it('does not create approval or publication authority from critic output', () => {
    const generationContract = contract();
    const educationArtifact = education();
    const clinicalReviewFindings =
      service.parseClinicalReviewResponse(
        JSON.stringify({
          findings: [
            {
              severity: 'INFO',
              category: 'editorial_note',
              section: 'summary',
              relatedSections: [],
              requirementKeys: [],
              problem: 'Looks clinically coherent.',
              whyItMatters: 'This is only a review signal.',
              repairInstruction: 'No repair needed.',
              evidence: [],
              repairable: false,
            },
          ],
        }),
      ).findings;
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
      clinicalReviewFindings,
    });

    expect(report.validationStatus).toBe('PASS_WITH_WARNINGS');
    expect(JSON.stringify(report)).not.toMatch(/APPROVED|PUBLISHED/);
  });

  it('flags recall prompts that introduce unsupported claims', () => {
    const generationContract = contract();
    const educationArtifact = education({
      recallPrompts: [
        {
          id: 'negative-genetics',
          type: 'WHY_IT_MATTERS',
          prompt: 'What does a negative genetic test mean?',
          answer: 'A negative genetic test excludes osteogenesis imperfecta.',
          explanation: 'This is not supported by the substantive content.',
          sourceSection: 'investigations',
          difficulty: 'medium',
        },
      ],
    });
    const report = service.validate({
      generationContract,
      blueprint: blueprint(generationContract),
      coverageReport: coverageReport(generationContract, educationArtifact),
      education: educationArtifact,
    });

    expect(
      report.deterministicFindings.some(
        (finding) =>
          finding.category === 'derived_learning_aid_unsupported_claim',
      ),
    ).toBe(true);
  });
});
