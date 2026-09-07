import {
  TeachingRuleDraftQualityValidator,
  type TeachingRuleDraft,
} from './teaching-rule-draft-quality-validator.service';

describe('TeachingRuleDraftQualityValidator', () => {
  const validator = new TeachingRuleDraftQualityValidator();

  it('passes diagnosis-specific atomic operational rules with Brief coverage', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis uses grouped extensor papulovesicles as an early diagnostic pattern.',
          category: 'finding_concept',
          sourceBriefGoalIndexes: [0],
          sourceConcepts: ['grouped extensor papulovesicles'],
        }),
        rule({
          title:
            'Dermatitis herpetiformis keeps bullous pemphigoid plausible until granular IgA and grouped extensor morphology separate them.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
          ],
          sourceBriefGoalIndexes: [1],
        }),
        rule({
          title:
            'Dermatitis herpetiformis uses perilesional direct immunofluorescence as a confirmatory discriminator.',
          category: 'investigation_concept',
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'confirmatory investigation',
            reason:
              'Confirmatory investigation claim requires evidence review.',
          },
          sourceConcepts: ['perilesional direct immunofluorescence'],
        }),
        rule({
          title:
            'Dermatitis herpetiformis should not be excluded solely because gastrointestinal symptoms are absent.',
          category: 'pitfall_concept',
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'diagnostic pitfall',
            reason: 'Diagnostic exclusion logic requires evidence review.',
          },
          sourceConcepts: ['gastrointestinal symptoms absent'],
        }),
        rule({
          title:
            'Dermatitis herpetiformis management teaching separates rapid symptom control from long-term gluten-free disease control.',
          category: 'management_concept',
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'management principle',
            reason: 'Management principle requires evidence review.',
          },
          sourceConcepts: ['symptom control', 'gluten-free disease control'],
        }),
      ],
      context: context(),
    });

    expect(result.status).toBe('PASS');
    expect(result.blockers).toEqual([]);
    expect(result.qualitySignals).toEqual(
      expect.arrayContaining([
        'diagnosis_specific',
        'atomic',
        'operational',
        'evidence_expected',
      ]),
    );
  });

  it('blocks generic and workflow recommendations', () => {
    const result = validator.validate({
      rules: [
        rule({
          title: 'Recognize important clinical features.',
          acceptableManifestations: ['Use appropriate investigations.'],
        }),
        rule({
          title: 'Activate a reasoning path for Dermatitis herpetiformis.',
          acceptableManifestations: ['Improve discriminator coverage.'],
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        expect.stringContaining('generic_teaching_rule'),
        expect.stringContaining('workflow_recommendation_not_clinical_rule'),
      ]),
    );
  });

  it('blocks wrong diagnosis and weak differential separator', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Bullous pemphigoid uses tense bullae and linear staining as its discriminator.',
          category: 'differential_concept',
          acceptableManifestations: ['Tense bullae with linear staining.'],
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Eczema',
              whyConfused: 'Similar rash.',
              keySeparator: 'Tests.',
            },
          ],
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        expect.stringContaining('wrong_or_missing_target_diagnosis'),
        expect.stringContaining('differential_missing_meaningful_separator'),
      ]),
    );
  });

  it('blocks placeholder and arrow differential separators', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis separates from bullous pemphigoid using a real discriminator.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Bullous pemphigoid',
              whyConfused: 'Both conditions can cause pruritic blistering.',
              keySeparator: '->',
            },
          ],
        }),
        rule({
          title:
            'Dermatitis herpetiformis separates from eczema using a real discriminator.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Eczema',
              whyConfused: 'Both can create itchy inflammatory rashes.',
              keySeparator: 'different clinical features',
            },
          ],
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        expect.stringContaining('differential_missing_meaningful_separator'),
      ]),
    );
  });

  it('requires every governed mimic to be covered by differential rule material', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis mentions eczema in prose but only differentiates bullous pemphigoid.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
          ],
          sourceConcepts: ['eczema prose mention only'],
        }),
      ],
      context: context({
        brief: {
          ...emptyBrief(),
          requiredMimicNames: ['Bullous pemphigoid', 'Eczema'],
        },
      }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.coverage.coveredMimics).toEqual(['Bullous pemphigoid']);
    expect(result.blockers).toEqual(
      expect.arrayContaining(['brief_intent_missing:mimics']),
    );
  });

  it('passes required mimic coverage when every governed mimic has a meaningful differential separator', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis keeps bullous pemphigoid and eczema plausible until specific morphology and immunofluorescence separate them.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: null,
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
            {
              registryId: null,
              diagnosis: 'Eczema',
              whyConfused:
                'Both can cause intensely pruritic excoriated papules.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
          ],
        }),
      ],
      context: context({
        brief: {
          ...emptyBrief(),
          requiredMimicNames: ['Bullous pemphigoid', 'Eczema'],
        },
      }),
    });

    expect(result.status).toBe('PASS');
    expect(result.coverage.coveredMimics).toEqual([
      'Bullous pemphigoid',
      'Eczema',
    ]);
    expect(result.blockers).not.toContain('brief_intent_missing:mimics');
  });

  it('uses exact Registry identity when governed required mimics provide ids', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis separates from bullous pemphigoid using morphology and granular IgA.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: 'mimic-1',
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
          ],
        }),
      ],
      context: context({
        brief: {
          ...emptyBrief(),
          requiredMimics: [
            {
              diagnosisRegistryId: 'mimic-1',
              displayLabel: 'Bullous pemphigoid',
            },
          ],
          requiredMimicNames: ['Bullous pemphigoid'],
        },
      }),
    });

    expect(result.status).toBe('PASS');
    expect(result.coverage.coveredMimics).toEqual(['Bullous pemphigoid']);
  });

  it('does not let optional or duplicate mimic text substitute for a missing governed Registry identity', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis mentions eczema and repeats bullous pemphigoid in prose.',
          category: 'differential_concept',
          requiredDifferentials: [
            {
              registryId: 'mimic-1',
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
            {
              registryId: 'mimic-1',
              diagnosis: 'Bullous pemphigoid',
              whyConfused:
                'Both can produce pruritic blistering eruptions in adults.',
              keySeparator:
                'Dermatitis herpetiformis favors grouped extensor papulovesicles and granular IgA.',
            },
          ],
          sourceConcepts: ['eczema prose mention only'],
        }),
      ],
      context: context({
        brief: {
          ...emptyBrief(),
          requiredMimics: [
            {
              diagnosisRegistryId: 'mimic-1',
              displayLabel: 'Bullous pemphigoid',
            },
            {
              diagnosisRegistryId: 'mimic-2',
              displayLabel: 'Eczema',
            },
          ],
          requiredMimicNames: ['Bullous pemphigoid', 'Eczema'],
        },
      }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.coverage.coveredMimics).toEqual(['Bullous pemphigoid']);
    expect(result.blockers).toEqual(
      expect.arrayContaining(['brief_intent_missing:mimics']),
    );
  });

  it.each([
    [
      'confirmatory role',
      'Dermatitis herpetiformis uses direct immunofluorescence for its confirmatory role after compatible rash morphology.',
    ],
    [
      'used for confirmation',
      'Dermatitis herpetiformis uses direct immunofluorescence for confirmation when grouped extensor lesions are present.',
    ],
    [
      'screening',
      'Dermatitis herpetiformis uses celiac serology as screening context before confirmatory skin immunofluorescence.',
    ],
    [
      'used to exclude',
      'Dermatitis herpetiformis investigation teaching uses biopsy context to exclude competing blistering disorders.',
    ],
    [
      'severity/staging',
      'Dermatitis herpetiformis investigation teaching uses nutritional assessment for severity and staging context.',
    ],
    [
      'monitoring',
      'Dermatitis herpetiformis investigation teaching uses follow-up serology for monitoring diet response.',
    ],
  ])('accepts investigation diagnostic role language: %s', (_label, title) => {
    const result = validator.validate({
      rules: [
        investigationRule({
          title,
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'diagnostic role',
            reason: 'Investigation purpose is stated for review.',
          },
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('PASS');
    expect(result.blockers).not.toEqual(
      expect.arrayContaining([
        expect.stringContaining('investigation_missing_diagnostic_role'),
      ]),
    );
  });

  it('accepts structured confirmatory evidence class for compatible investigation material', () => {
    const result = validator.validate({
      rules: [
        investigationRule({
          title:
            'Dermatitis herpetiformis uses direct immunofluorescence after compatible grouped extensor lesions.',
          acceptableManifestations: [
            'Direct immunofluorescence is interpreted with Dermatitis herpetiformis morphology.',
          ],
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'CONFIRMATORY',
            reason: null,
          },
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('PASS');
    expect(result.qualitySignals).toEqual(
      expect.arrayContaining(['investigation_role_present']),
    );
  });

  it.each([
    'Dermatitis herpetiformis should order the test.',
    'Dermatitis herpetiformis should perform testing.',
    'Dermatitis herpetiformis direct immunofluorescence.',
    'Dermatitis herpetiformis laboratory test.',
    'Dermatitis herpetiformis investigation purpose is not stated.',
  ])('blocks investigation rules without a diagnostic purpose: %s', (title) => {
    const result = validator.validate({
      rules: [
        investigationRule({
          title,
          rationale: null,
          acceptableManifestations: [],
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: null,
            reason: null,
          },
          difficultyHints: {
            relevance: null,
            clueTiming: null,
            revealConstraints: [],
          },
          sourceConcepts: [],
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        expect.stringContaining('investigation_missing_diagnostic_role'),
      ]),
    );
  });

  it('accepts the Phase 7A.3 OI-shaped confirmatory genetic-testing rule', () => {
    const result = validator.validate({
      rules: [
        {
          ...investigationRule({
            title:
              'Confirmatory Role of Genetic Testing in Osteogenesis Imperfecta',
            rationale:
              'Genetic testing is essential for confirming the diagnosis of Osteogenesis imperfecta.',
            acceptableManifestations: [
              'Identification of COL1A1 or COL1A2 mutations',
            ],
            expectedEvidence: {
              evidenceExpected: true,
              evidenceClass: 'confirmatory',
              reason:
                'Identification of mutations confirms the diagnosis of Osteogenesis imperfecta.',
            },
            sourceConcepts: [
              'Osteogenesis imperfecta',
              'Genetic testing',
            ],
          }),
        },
      ],
      context: context({
        diagnosisName: 'Osteogenesis imperfecta',
        canonicalName: 'Osteogenesis imperfecta',
        aliases: ['OI'],
        brief: emptyBrief(),
      }),
    });

    expect(result.status).toBe('PASS');
    expect(result.blockers).not.toEqual(
      expect.arrayContaining([
        expect.stringContaining('investigation_missing_diagnostic_role'),
      ]),
    );
  });

  it('warns on overloaded and unsupported precise management claims', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis management combines rash recognition, direct immunofluorescence confirmation, mimic separation and dapsone 100 mg for 8 weeks.',
          category: 'management_concept',
          expectedEvidence: {
            evidenceExpected: true,
            evidenceClass: 'management principle',
            reason: 'High-risk treatment details require evidence review.',
          },
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('PASS_WITH_WARNINGS');
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('multi_concept_overloaded_rule'),
        expect.stringContaining('unsupported_treatment_precision_or_threshold'),
      ]),
    );
  });

  it('keeps missing management evidence expectation at warning level', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis management teaching separates rapid symptom control from long-term gluten-free disease control.',
          category: 'management_concept',
          expectedEvidence: {
            evidenceExpected: false,
            evidenceClass: null,
            reason: null,
          },
        }),
      ],
      context: context({ brief: emptyBrief() }),
    });

    expect(result.status).toBe('PASS_WITH_WARNINGS');
    expect(result.blockers).toEqual([]);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('high_risk_rule_missing_evidence_expectation'),
      ]),
    );
  });

  it('detects missing critical Brief intent', () => {
    const result = validator.validate({
      rules: [
        rule({
          title:
            'Dermatitis herpetiformis uses grouped extensor papulovesicles as an early diagnostic pattern.',
          category: 'finding_concept',
        }),
      ],
      context: context(),
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.coverage.missingCriticalIntent).toEqual(
      expect.arrayContaining([
        'mimics',
        'investigations',
        'pitfalls',
        'management_anchors',
      ]),
    );
  });
});

function rule(overrides: Partial<TeachingRuleDraft> = {}): TeachingRuleDraft {
  return {
    stableKeyHint: 'dh_rule',
    title:
      'Dermatitis herpetiformis uses grouped extensor papulovesicles as an early diagnostic pattern.',
    category: 'finding_concept',
    importance: 'high',
    rationale: 'Derived from approved Brief.',
    acceptableManifestations: [
      'Grouped extensor papulovesicles support Dermatitis herpetiformis reasoning.',
    ],
    requiredDifferentials: [],
    expectedEvidence: {
      evidenceExpected: false,
      evidenceClass: null,
      reason: null,
    },
    difficultyHints: {
      relevance: 'early pattern',
      clueTiming: 'early',
      revealConstraints: [],
    },
    avoidTooEarly: false,
    appliesToEducation: true,
    appliesToCaseGeneration: true,
    appliesToGraph: false,
    sourceBriefGoalIndexes: [],
    sourceConcepts: [],
    ...overrides,
  };
}

function investigationRule(
  overrides: Partial<TeachingRuleDraft> = {},
): TeachingRuleDraft {
  return rule({
    title:
      'Dermatitis herpetiformis uses direct immunofluorescence for diagnostic confirmation.',
    category: 'investigation_concept',
    rationale: 'Derived from approved Brief investigation guidance.',
    acceptableManifestations: [
      'Direct immunofluorescence is used for confirmation.',
    ],
    expectedEvidence: {
      evidenceExpected: true,
      evidenceClass: 'confirmatory investigation',
      reason: 'Investigation role requires evidence review.',
    },
    sourceConcepts: ['direct immunofluorescence'],
    ...overrides,
  });
}

function context(
  overrides: Partial<ReturnType<typeof baseContext>> = {},
): ReturnType<typeof baseContext> {
  return {
    ...baseContext(),
    ...overrides,
  };
}

function baseContext() {
  return {
    diagnosisName: 'Dermatitis herpetiformis',
    canonicalName: 'dermatitis herpetiformis',
    aliases: ['Duhring disease'],
    brief: {
      learningGoals: [
        'Recognize Dermatitis herpetiformis from intensely pruritic grouped extensor papulovesicles.',
        'Distinguish Dermatitis herpetiformis from bullous pemphigoid using morphology and granular IgA.',
      ],
      requiredMimicNames: ['Bullous pemphigoid'],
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
    },
  };
}

function emptyBrief() {
  return {
    learningGoals: [],
    requiredMimicNames: [],
    requiredPitfalls: [],
    keyInvestigations: [],
    managementAnchors: [],
    difficultyGuidance: [],
  };
}
