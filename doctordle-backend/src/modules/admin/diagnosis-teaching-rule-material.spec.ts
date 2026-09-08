import {
  buildDiagnosisTeachingRuleMaterialHash,
  toDiagnosisTeachingRuleMaterialHashInput,
  type DiagnosisTeachingRuleMaterial,
} from './diagnosis-teaching-rule-material';

describe('DiagnosisTeachingRule material hash', () => {
  it('hashes canonical identical material deterministically', () => {
    const first = material({
      expectedEvidence: {
        reason: 'Evidence review required.',
        evidenceExpected: true,
      },
    });
    const second = material({
      expectedEvidence: {
        evidenceExpected: true,
        reason: 'Evidence review required.',
      },
    });

    expect(buildDiagnosisTeachingRuleMaterialHash(first)).toBe(
      buildDiagnosisTeachingRuleMaterialHash(second),
    );
  });

  it('changes when governed material changes', () => {
    const original = material();
    const changed = material({
      requiredDifferentials: [
        {
          diagnosisRegistryId: 'mimic-1',
          diagnosis: 'Hyperosmolar hyperglycemic state',
          keySeparator: 'Prominent ketoacidosis is absent.',
        },
      ],
    });

    expect(buildDiagnosisTeachingRuleMaterialHash(original)).not.toBe(
      buildDiagnosisTeachingRuleMaterialHash(changed),
    );
  });

  it('does not include volatile metadata in the material contract', () => {
    expect(toDiagnosisTeachingRuleMaterialHashInput(material())).not.toHaveProperty(
      'createdAt',
    );
  });
});

function material(
  overrides: Partial<DiagnosisTeachingRuleMaterial> = {},
): DiagnosisTeachingRuleMaterial {
  return {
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
    ...overrides,
  };
}
