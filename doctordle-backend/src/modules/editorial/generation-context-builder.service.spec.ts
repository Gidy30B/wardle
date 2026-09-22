import { GenerationContextBuilder } from './generation-context-builder.service';
import type { EditorialIntentProjection } from './editorial-intent-projection.service';
import { EducationTeachingRulesService } from '../education/education-teaching-rules.service';

function buildProjection(
  overrides: Partial<EditorialIntentProjection> = {},
): EditorialIntentProjection {
  return {
    diagnosis: {
      id: 'registry-1',
      displayLabel: 'Appendicitis',
      canonicalName: 'appendicitis',
      specialty: 'General Surgery',
      category: 'Inflammatory',
      bodySystem: 'Gastrointestinal',
      clinicalSetting: 'EMERGENCY',
      difficultyBand: 'BASIC',
      aliases: ['Acute appendicitis'],
    },
    learningGoals: ['Teach migratory pain and peritoneal irritation.'],
    requiredFindings: [
      'Periumbilical pain migrated to RLQ',
      'Mild leukocytosis',
    ],
    requiredSigns: ['McBurney point tenderness', 'Rovsing sign', 'psoas sign'],
    requiredSymptoms: ['Anorexia'],
    requiredInvestigations: ['CT abdomen', 'CBC leukocytosis'],
    requiredScoringSystems: ['Alvarado score', 'AIR score'],
    requiredMimics: ['gastroenteritis', 'renal colic'],
    keyDiscriminators: [
      {
        finding:
          'Localized peritoneal signs argue against gastroenteritis.',
        targetDiagnosis: 'gastroenteritis',
        rationale:
          'Unlike gastroenteritis, focal peritonism favors appendicitis.',
        source: 'case:case-1',
      },
    ],
    pitfallsToTeach: ['Normal early WBC', 'Do not reveal CT too early'],
    managementAnchors: ['surgical consultation', 'NPO'],
    editorPearls: ['Use atomic findings.'],
    difficultyGuidance: {
      baselineDifficulty: 'BASIC',
      targetDifficulty: 'medium',
      targetSolveClue: null,
      forbiddenEarlyClues: ['RAW_FULL_CASE_PAYLOAD_SHOULD_NOT_APPEAR'],
      keepAliveDifferentials: ['gastroenteritis'],
    },
    provenance: [],
    completeness: {
      hasRules: true,
      hasEducation: true,
      hasCases: true,
      hasGraphFacts: false,
      missing: ['graph_facts'],
    },
    ...overrides,
  };
}

function buildService(
  projection = buildProjection(),
  educationGenerationContract: unknown = null,
  educationBlueprint: unknown = null,
) {
  const projectionService = {
    build: jest.fn().mockResolvedValue(projection),
  };
  const editorialBriefService = {
    getApprovedBriefContext: jest.fn().mockResolvedValue(null),
  };
  const educationGenerationContractService = {
    compile: jest.fn().mockResolvedValue(educationGenerationContract),
  };
  const educationBlueprintService = {
    build: jest.fn().mockReturnValue(educationBlueprint),
  };
  return {
    projectionService,
    editorialBriefService,
    educationGenerationContractService,
    educationBlueprintService,
    service: new GenerationContextBuilder(
      projectionService as never,
      undefined,
      editorialBriefService as never,
      educationGenerationContractService as never,
      educationBlueprintService as never,
    ),
  };
}

describe('GenerationContextBuilder', () => {
  it('builds compact education context', async () => {
    const { service } = buildService();

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.diagnosis.displayLabel).toBe('Appendicitis');
    expect(context.conciseClinicalContext).toContain('Appendicitis');
    expect(context.mustInclude).toEqual(
      expect.arrayContaining([
        'McBurney point tenderness',
        'Rovsing sign',
        'Periumbilical pain migrated to RLQ',
      ]),
    );
    expect(context.mimics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          diagnosis: 'gastroenteritis',
          keySeparator:
            'Localized peritoneal signs argue against gastroenteritis.',
        }),
      ]),
    );
  });

  it('does not include full raw case payloads', async () => {
    const { service } = buildService();

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(JSON.stringify(context)).not.toContain('FULL_RAW_CASE_PAYLOAD');
  });

  it('includes required rule pack guidance', async () => {
    const { service } = buildService();
    const legacyRules = new EducationTeachingRulesService().getRules({
      canonicalName: 'appendicitis',
    });

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.scoringSystems).toContain('Alvarado score');
    expect(context.investigations).toContain('CT abdomen');
    expect(context.pitfalls).toContain('Normal early WBC');
    expect(context.managementAnchors).toContain('surgical consultation');
    expect(context.requiredTeachingUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'peritoneal_irritation',
          label: 'Peritoneal irritation',
        }),
      ]),
    );
    expect(context.suggestedManifestations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          teachingUnitId: 'peritoneal_irritation',
          manifestation: 'Rovsing sign',
        }),
      ]),
    );
    expect(context.requiredTeachingUnits.map((unit) => unit.id)).toEqual(
      legacyRules?.teachingUnits.map((unit) => unit.id),
    );
  });

  it('includes published education concepts when present', async () => {
    const { service } = buildService(
      buildProjection({
        learningGoals: ['Education-derived learning goal'],
      }),
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.learningGoals).toContain('Education-derived learning goal');
    expect(context.sourceSummary.hasEducation).toBe(true);
  });

  it('includes approved editorial brief context when present', async () => {
    const { service, editorialBriefService } = buildService();
    editorialBriefService.getApprovedBriefContext.mockResolvedValueOnce({
      id: 'brief-1',
      status: 'APPROVED',
      version: 2,
      summary: 'Teach appendicitis with staged mimic persistence.',
      learningGoals: ['Use staged RLQ reasoning.'],
      requiredTeachingRuleIds: ['rule-1'],
      requiredMimicIds: ['mimic-1'],
      requiredPitfalls: ['Do not overtrust normal WBC.'],
      keyInvestigations: ['CT interpretation'],
      managementAnchors: ['early surgical consult'],
      difficultyGuidance: ['Avoid early CT reveal.'],
      caseGenerationGuidance: ['Preserve gastroenteritis early.'],
      educationGuidance: ['Emphasize discriminators.'],
      graphGuidance: ['Promote mechanism facts.'],
    });

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'case',
    });

    expect(context.editorialBrief?.id).toBe('brief-1');
    expect(context.learningGoals).toContain('Use staged RLQ reasoning.');
    expect(context.difficultyGuidance.forbiddenEarlyClues).toContain(
      'Avoid early CT reveal.',
    );
    expect(context.sourceSummary.hasEditorialBrief).toBe(true);
  });

  it('excludes inactive editorial brief context', async () => {
    const { service, editorialBriefService } = buildService();
    editorialBriefService.getApprovedBriefContext.mockResolvedValueOnce(null);

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.editorialBrief).toBeNull();
    expect(context.sourceSummary.hasEditorialBrief).toBe(false);
  });

  it('includes case-derived mimics and discriminators when present', async () => {
    const { service } = buildService();

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'case',
    });

    expect(context.mimics.map((item) => item.diagnosis)).toContain(
      'gastroenteritis',
    );
    expect(context.discriminators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          discriminatesFrom: 'gastroenteritis',
        }),
      ]),
    );
  });

  it('returns stable output for same inputs', async () => {
    const { service } = buildService();

    const first = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'graph',
    });
    const second = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'graph',
    });

    expect(second).toEqual(first);
  });

  it('includes DKA concept-guided generation units and manifestations', async () => {
    const { service } = buildService(
      buildProjection({
        diagnosis: {
          ...buildProjection().diagnosis,
          displayLabel: 'Diabetic ketoacidosis',
          canonicalName: 'diabetic ketoacidosis',
          aliases: ['DKA'],
        },
      }),
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.requiredTeachingUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'potassium_before_insulin',
          importance: 'critical',
        }),
        expect.objectContaining({
          id: 'metabolic_acidosis_compensation',
        }),
      ]),
    );
    expect(context.suggestedManifestations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          manifestation: 'deep labored breathing',
        }),
      ]),
    );
  });

  it('uses governed education contract rules and distinctions even without optional enrichment', async () => {
    const educationGenerationContract = {
      authority: {
        editorialBrief: {
          id: 'brief-oi',
          version: 3,
          materialHash: 'brief-hash-v3',
          approvalDecisionId: 'brief-approval-v3',
        },
        teachingRules: [
          {
            ruleId: 'rule-rickets',
            revisionId: 'rule-rickets-rev-1',
            materialHash: 'rule-hash',
            approvalDecisionId: 'rule-approval',
            type: 'differential_concept',
          },
        ],
      },
      learningGoals: ['Distinguish OI from rickets.'],
      teachingPoints: [
        {
          ruleId: 'rule-rickets',
          stableKey: 'rickets-distinction',
          revisionId: 'rule-rickets-rev-1',
          revisionNumber: 1,
          materialHash: 'rule-hash',
          approvalDecisionId: 'rule-approval',
          type: 'differential_concept',
          title: 'Differentiate rickets from OI',
          rationale: 'Required by exact-current Teaching Plan.',
          importance: 'critical',
          acceptableManifestations: [],
          requiredDifferentials: [
            {
              diagnosisRegistryId: 'rickets-id',
              diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
              sourceRuleId: 'rule-rickets',
              sourceRuleRevisionId: 'rule-rickets-rev-1',
            },
          ],
          expectedEvidence: {},
          difficultyHints: {},
          appliesToEducation: true,
          appliesToCaseGeneration: true,
        },
      ],
      requiredDistinctions: [
        {
          diagnosisRegistryId: 'rickets-id',
          diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
          sourceRuleId: 'rule-rickets',
          sourceRuleRevisionId: 'rule-rickets-rev-1',
        },
      ],
      constraints: {
        cautions: [],
        requiredMimics: [
          {
            diagnosisRegistryId: 'rickets-id',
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
      sourceFingerprint: 'fingerprint',
    };
    const educationBlueprint = {
      telemetry: {
        totalRequirementCount: 2,
        unresolvedRequirementCount: 0,
      },
    };
    const { service, educationBlueprintService } = buildService(
      buildProjection({
        requiredMimics: [],
        keyDiscriminators: [],
        completeness: {
          hasRules: false,
          hasEducation: false,
          hasCases: false,
          hasGraphFacts: false,
          missing: ['rules', 'published_education', 'approved_or_published_cases', 'graph_facts'],
        },
      }),
      educationGenerationContract,
      educationBlueprint,
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });

    expect(context.sourceSummary.hasRules).toBe(true);
    expect(educationBlueprintService.build).toHaveBeenCalledWith(
      educationGenerationContract,
    );
    expect(context.educationBlueprint).toBe(educationBlueprint);
    expect(context.sourceSummary.educationBlueprintRequirementCount).toBe(2);
    expect(
      context.sourceSummary.educationBlueprintUnresolvedRequirementCount,
    ).toBe(0);
    expect(context.sourceSummary.governedTeachingRulesPresent).toBe(true);
    expect(context.sourceSummary.legacyKnowledgeGuidancePresent).toBe(false);
    expect(context.sourceSummary.authoritativeTeachingRuleCount).toBe(1);
    expect(context.sourceSummary.requiredDistinctionCount).toBe(1);
    expect(context.mimics.map((mimic) => mimic.diagnosis)).toContain(
      'Nutritional Vitamin D Deficiency Rickets',
    );
    expect(context.discriminators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          discriminatesFrom: 'Nutritional Vitamin D Deficiency Rickets',
        }),
      ]),
    );
    expect(context.requiredTeachingUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'rickets-distinction',
          source: 'governed_teaching_plan',
        }),
      ]),
    );
  });

  it('does not leak myocardial infarction teaching units into unrelated diagnoses', async () => {
    const { service } = buildService(
      buildProjection({
        diagnosis: {
          ...buildProjection().diagnosis,
          displayLabel: 'Dermatitis Herpetiformis',
          canonicalName: 'dermatitis herpetiformis',
          specialty: 'Dermatology',
          category: 'Autoimmune blistering disease',
          bodySystem: 'Skin',
          aliases: ['Duhring disease'],
        },
        learningGoals: ['Teach extensor grouped vesicles and IgA pattern.'],
        requiredInvestigations: ['direct immunofluorescence'],
        requiredMimics: ['bullous pemphigoid'],
        keyDiscriminators: [
          {
            finding: 'Granular IgA in dermal papillae',
            targetDiagnosis: 'bullous pemphigoid',
            rationale:
              'Granular IgA supports dermatitis herpetiformis rather than pemphigoid.',
            source: 'brief:brief-1',
          },
        ],
      }),
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-dermatology',
      purpose: 'education',
    });

    expect(context.requiredTeachingUnits).toEqual([]);
    expect(context.suggestedManifestations).toEqual([]);
    expect(JSON.stringify(context)).not.toContain('Troponin dynamics');
    expect(JSON.stringify(context)).not.toContain('Dissection and PE mimics');
  });

  it('resolves ischemic stroke context to stroke teaching units rather than MI alias substrings', async () => {
    const { service } = buildService(
      buildProjection({
        diagnosis: {
          ...buildProjection().diagnosis,
          displayLabel: 'Ischemic Stroke',
          canonicalName: 'ischemic stroke',
          specialty: 'Neurology',
          category: 'Vascular',
          bodySystem: 'Neurologic',
          aliases: ['CVA'],
        },
      }),
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-stroke',
      purpose: 'case',
    });

    expect(context.requiredTeachingUnits.map((unit) => unit.label)).toEqual(
      expect.arrayContaining([
        'Focal neurologic deficit',
        'Last-known-well time',
      ]),
    );
    expect(context.requiredTeachingUnits.map((unit) => unit.label)).not.toEqual(
      expect.arrayContaining([
        'Troponin dynamics',
        'Dissection and PE mimics',
      ]),
    );
  });

  it('uses hard difficulty to delay giveaway manifestations in case context', async () => {
    const { service } = buildService(
      buildProjection({
        diagnosis: {
          ...buildProjection().diagnosis,
          displayLabel: 'Diabetic ketoacidosis',
          canonicalName: 'diabetic ketoacidosis',
          difficultyBand: 'ADVANCED',
          aliases: ['DKA'],
        },
        difficultyGuidance: {
          baselineDifficulty: 'ADVANCED',
          targetDifficulty: 'hard',
          targetSolveClue: null,
          forbiddenEarlyClues: ['ketones and acidosis together'],
          keepAliveDifferentials: ['sepsis', 'gastroenteritis'],
        },
      }),
    );

    const context = await service.build({
      diagnosisRegistryId: 'registry-1',
      purpose: 'case',
    });

    expect(context.difficultyStrategy.targetDifficulty).toBe('hard');
    expect(context.difficultyStrategy.revealCoreUnitByClue).toBe(4);
    expect(context.difficultyStrategy.avoidTooEarly).toEqual(
      expect.arrayContaining([
        'diabetic ketoacidosis',
        'DKA',
        'ketones and acidosis together',
      ]),
    );
  });
});
