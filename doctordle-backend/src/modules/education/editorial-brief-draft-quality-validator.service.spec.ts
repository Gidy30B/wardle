import {
  EditorialBriefDraftForValidation,
  EditorialBriefDraftQualityValidator,
  EditorialBriefValidationContext,
} from './editorial-brief-draft-quality-validator.service';

describe('EditorialBriefDraftQualityValidator', () => {
  const validator = new EditorialBriefDraftQualityValidator();

  it('passes strong diagnosis-specific controls without generic-shell or contradiction findings', () => {
    const controls = [
      strongDermatitisHerpetiformisDraft(),
      strongAppendicitisDraft(),
      strongDiabeticKetoacidosisDraft(),
    ];

    for (const { draft, context } of controls) {
      const result = validator.validate({ draft, context });

      expect(result.status).toBe('PASS');
      expect(result.findings).toEqual([]);
      expect(result.blockers).toEqual([]);
      expect(result.warnings).toEqual([]);
    }
  });

  it('surfaces Osteomalacia generic goals, possible ALP contradiction, and unresolved proposed mimics as review signals', () => {
    const draft: EditorialBriefDraftForValidation = {
      ...baseDraft('Osteomalacia'),
      educationalScope:
        'Osteomalacia should be reviewed as a mineralization disorder where bone pain, gait difficulty and biochemical interpretation drive the teaching scaffold.',
      learningGoals: [
        'Identify clinical features of Osteomalacia in progressive skeletal pain presentations.',
        'Differentiate Osteomalacia from its mimics during early diagnostic uncertainty.',
        'Understand investigations for Osteomalacia when biochemical context is introduced.',
        'Apply management principles in Osteomalacia after diagnosis is considered.',
      ],
      coreClinicalPattern:
        'Osteomalacia pattern review centers on bone pain, proximal weakness, waddling gait and low ALP when the generated draft frames biochemistry.',
      importantMimics: [
        {
          diagnosis: 'Osteoporosis',
          whyConfused:
            'Both can be discussed around fracture risk and skeletal symptoms in adults.',
          keyDiscriminator:
            'Osteomalacia teaching should separate pain and mineralization clues from silent low bone density framing.',
        },
        {
          diagnosis: 'Vitamin D deficiency',
          whyConfused:
            'Both may be proposed near mineral metabolism and skeletal symptom explanations.',
          keyDiscriminator:
            'Reviewers should decide whether this is a genuine alternative diagnosis or another relationship type before promotion.',
        },
      ],
      keyInvestigations: [
        {
          investigation: '25-OH vitamin D',
          clinicalQuestion:
            'Does the biochemical context support a mineralization-focused explanation?',
          role: 'ETIOLOGIC',
          priority: 'INITIAL',
          expectedInterpretation:
            'The draft also says elevated ALP supports Osteomalacia, creating a polarity review point.',
          caution:
            'Interpretation belongs to evidence-backed review and is not established by the generated draft.',
        },
        {
          investigation: 'Bone biopsy',
          clinicalQuestion:
            'Is specialist invasive confirmation being proposed only after ordinary evaluation is insufficient?',
          role: 'CONFIRMATORY',
          priority: 'SPECIALIST',
          expectedInterpretation:
            'May support mineralization abnormality when used in the right context.',
          caution:
            'Specialist/invasive sequencing must be reviewed before any governed promotion.',
        },
      ],
    };

    const result = validator.validate({
      draft,
      context: diagnosisContext('Osteomalacia'),
      mimicResolution: {
        resolvedMimics: [],
        unresolvedMimics: ['Osteoporosis', 'Vitamin D deficiency'],
      },
    });

    expect(result.status).toBe('PASS_WITH_WARNINGS');
    expect(result.blockers).toEqual([]);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        'generic_learning_goal_shell',
        'possible_internal_contradiction',
      ]),
    );
    expect(result.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'generic_learning_goal_shell',
          severity: 'warning',
          domain: 'LEARNING_GOALS',
          affectedPaths: ['learningGoals.0'],
        }),
        expect.objectContaining({
          code: 'possible_internal_contradiction',
          severity: 'warning',
          domain: 'INTERNAL_CONSISTENCY',
          affectedPaths: expect.arrayContaining([
            'coreClinicalPattern',
            'keyInvestigations.0.expectedInterpretation',
          ]),
        }),
        expect.objectContaining({
          code: 'unresolved_proposed_mimic',
          severity: 'info',
          domain: 'RESOLUTION',
          affectedPaths: ['importantMimics.1.diagnosis'],
        }),
        expect.objectContaining({
          code: 'all_proposed_mimics_unresolved',
          severity: 'info',
          domain: 'RESOLUTION',
          affectedPaths: ['importantMimics'],
        }),
      ]),
    );
    expect(result.findings.map((finding) => finding.code)).not.toContain(
      'invalid_mimic',
    );
  });

  it('surfaces Osteogenesis imperfecta weak discriminator shells and unresolved identities without diagnosis-specific truth rules', () => {
    const draft: EditorialBriefDraftForValidation = {
      ...baseDraft('Osteogenesis imperfecta'),
      educationalScope:
        'Osteogenesis imperfecta should be reviewed around recurrent fractures, family pattern and connective-tissue clue sequencing.',
      learningGoals: [
        'Identify clinical features of Osteogenesis imperfecta.',
        'Differentiate Osteogenesis imperfecta from its mimics.',
        'Use fracture pattern and connective-tissue clues to decide what evidence would change likelihood.',
      ],
      coreClinicalPattern:
        'Recurrent low-impact fractures plus connective-tissue clues and family context should drive the scaffold.',
      importantMimics: [
        {
          diagnosis: 'Non-accidental injury',
          whyConfused:
            'Both may be discussed when a child presents with recurrent fractures.',
          keyDiscriminator: 'Signs of abuse.',
        },
        {
          diagnosis: 'Hypophosphatasia',
          whyConfused:
            'Both may be proposed around fragile bones and recurrent skeletal presentations.',
          keyDiscriminator: 'Use appropriate investigations.',
        },
      ],
      keyInvestigations: [
        {
          investigation: 'Targeted skeletal evaluation',
          clinicalQuestion:
            'What fracture pattern and associated clues need specialist interpretation?',
          role: 'SUPPORTIVE',
          priority: 'INITIAL',
          expectedInterpretation:
            'Interpretation should be framed as supportive rather than definitive in the draft.',
          caution:
            'Do not make autonomous safeguarding or genetic conclusions from generated wording.',
        },
      ],
    };

    const result = validator.validate({
      draft,
      context: diagnosisContext('Osteogenesis imperfecta'),
      mimicResolution: {
        resolvedMimics: [],
        unresolvedMimics: ['Non-accidental injury', 'Hypophosphatasia'],
      },
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'generic_learning_goal_shell',
          severity: 'warning',
          domain: 'LEARNING_GOALS',
          affectedPaths: ['learningGoals.0'],
        }),
        expect.objectContaining({
          code: 'weak_mimic_discriminator',
          severity: 'warning',
          domain: 'DIFFERENTIAL_REASONING',
          affectedPaths: ['importantMimics.0.keyDiscriminator'],
        }),
        expect.objectContaining({
          code: 'missing_diagnostic_discriminators',
          severity: 'blocker',
          domain: 'DIFFERENTIAL_REASONING',
          affectedPaths: ['importantMimics'],
        }),
        expect.objectContaining({
          code: 'unresolved_proposed_mimic',
          severity: 'info',
          domain: 'RESOLUTION',
        }),
      ]),
    );
  });

  it('detects incomplete, duplicate, specialist-only and vague investigation structure', () => {
    const draft: EditorialBriefDraftForValidation = {
      ...strongDermatitisHerpetiformisDraft().draft,
      keyInvestigations: [
        {
          investigation: 'Biopsy',
          role: 'CONFIRMATORY',
          priority: 'SPECIALIST',
          expectedInterpretation: 'May support the proposal in context.',
          caution: 'Needs specialist sequencing.',
        },
        {
          investigation: 'Biopsy',
          clinicalQuestion: 'Is invasive testing justified at this point?',
          role: 'CONFIRMATORY',
          priority: 'SPECIALIST',
          expectedInterpretation: 'May support the proposal in context.',
          caution: 'Needs specialist sequencing.',
        },
      ],
    };

    const result = validator.validate({
      draft,
      context: strongDermatitisHerpetiformisDraft().context,
    });

    expect(result.status).toBe('PASS_WITH_WARNINGS');
    expect(result.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'incomplete_investigation_contract',
          severity: 'warning',
          domain: 'INVESTIGATIONS',
          affectedPaths: ['keyInvestigations.0.clinicalQuestion'],
        }),
        expect.objectContaining({
          code: 'duplicate_investigation',
          severity: 'warning',
          domain: 'INVESTIGATIONS',
        }),
        expect.objectContaining({
          code: 'vague_investigation_name',
          severity: 'warning',
          domain: 'INVESTIGATIONS',
        }),
        expect.objectContaining({
          code: 'investigation_sequence_specialist_only',
          severity: 'warning',
          domain: 'INVESTIGATIONS',
        }),
      ]),
    );
  });

  it('surfaces ambiguous and self proposed mimic identity findings without clinical-validity wording', () => {
    const draft: EditorialBriefDraftForValidation = {
      ...strongDermatitisHerpetiformisDraft().draft,
      importantMimics: [
        {
          diagnosis: 'MI',
          whyConfused:
            'The abbreviation may point at multiple registry identities.',
          keyDiscriminator:
            'Reviewer identity selection is required before promotion.',
        },
        {
          diagnosis: 'Dermatitis herpetiformis',
          whyConfused:
            'The target diagnosis was repeated as a proposed mimic.',
          keyDiscriminator:
            'This is the same identity rather than a separate alternative.',
        },
      ],
    };

    const result = validator.validate({
      draft,
      context: strongDermatitisHerpetiformisDraft().context,
      mimicResolution: {
        proposedMimicResolutions: [
          {
            proposedIndex: 0,
            proposedName: 'MI',
            whyConfused:
              'The abbreviation may point at multiple registry identities.',
            keyDiscriminator:
              'Reviewer identity selection is required before promotion.',
            resolution: {
              status: 'AMBIGUOUS',
              confidence: 0.98,
              suggestions: [
                {
                  diagnosisRegistryId: 'registry-mi-1',
                  displayLabel: 'Myocardial infarction',
                  canonicalName: 'myocardial infarction',
                  matchType: 'alias',
                  confidence: 0.98,
                },
                {
                  diagnosisRegistryId: 'registry-mi-2',
                  displayLabel: 'Mitral insufficiency',
                  canonicalName: 'mitral insufficiency',
                  matchType: 'alias',
                  confidence: 0.98,
                },
              ],
            },
          },
          {
            proposedIndex: 1,
            proposedName: 'Dermatitis herpetiformis',
            whyConfused:
              'The target diagnosis was repeated as a proposed mimic.',
            keyDiscriminator:
              'This is the same identity rather than a separate alternative.',
            resolution: {
              status: 'SELF',
              confidence: 1,
              suggestions: [],
            },
          },
        ],
      },
    });

    expect(result.status).toBe('BLOCKED');
    expect(result.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'ambiguous_proposed_mimic_identity',
          severity: 'info',
          domain: 'RESOLUTION',
          affectedPaths: ['importantMimics.0.diagnosis'],
        }),
        expect.objectContaining({
          code: 'invalid_self_mimic_proposal',
          severity: 'blocker',
          domain: 'IDENTITY',
          affectedPaths: ['importantMimics.1.diagnosis'],
        }),
      ]),
    );
    expect(result.findings.map((finding) => finding.code)).not.toContain(
      'invalid_clinical_mimic',
    );
  });
});

function strongDermatitisHerpetiformisDraft() {
  return {
    draft: {
      ...baseDraft('Dermatitis herpetiformis'),
      educationalScope:
        'Teach Dermatitis herpetiformis through grouped extensor vesicles, itch-driven excoriation and immunopathology sequencing.',
      learningGoals: [
        'Recognize Dermatitis herpetiformis by linking grouped extensor papulovesicles with severe itch and excoriation.',
        'Separate Dermatitis herpetiformis from bullous pemphigoid using morphology, distribution and immunofluorescence context.',
        'Explain why absent gastrointestinal symptoms do not remove Dermatitis herpetiformis from the learner differential.',
      ],
      coreClinicalPattern:
        'Intensely itchy grouped papules and vesicles on extensor surfaces with excoriations and few gastrointestinal symptoms.',
      importantMimics: [
        {
          diagnosis: 'Bullous pemphigoid',
          whyConfused:
            'Both may cause pruritic blistering eruptions in adults.',
          keyDiscriminator:
            'Dermatitis herpetiformis is separated by grouped extensor papulovesicles and granular IgA context.',
        },
        {
          diagnosis: 'Scabies',
          whyConfused:
            'Both can create intense itch with excoriated papules.',
          keyDiscriminator:
            'Scabies is separated by burrows and household spread rather than extensor grouped vesicles.',
        },
      ],
      keyInvestigations: [
        {
          investigation: 'Perilesional direct immunofluorescence',
          clinicalQuestion:
            'Does immunopathology support Dermatitis herpetiformis over another blistering eruption?',
          role: 'CONFIRMATORY',
          priority: 'SECOND_LINE',
          expectedInterpretation:
            'Granular IgA context supports the proposed diagnosis when biopsy site is appropriate.',
          caution:
            'Biopsy site and evidence review matter before governed promotion.',
        },
      ],
    } satisfies EditorialBriefDraftForValidation,
    context: diagnosisContext('Dermatitis herpetiformis', ['Duhring disease']),
  };
}

function strongAppendicitisDraft() {
  return {
    draft: {
      ...baseDraft('Appendicitis'),
      educationalScope:
        'Teach Appendicitis through evolving abdominal pain, peritoneal irritation and staged uncertainty.',
      learningGoals: [
        'Track Appendicitis probability as pain migrates and localized tenderness evolves.',
        'Separate Appendicitis from gastroenteritis using focal progression and peritoneal examination context.',
        'Use imaging and observation decisions to handle indeterminate abdominal presentations.',
      ],
      coreClinicalPattern:
        'Progressive abdominal pain with localized right lower quadrant tenderness and evolving peritoneal features.',
      importantMimics: [
        {
          diagnosis: 'Gastroenteritis',
          whyConfused:
            'Both may begin with abdominal pain, nausea and systemic discomfort.',
          keyDiscriminator:
            'Appendicitis becomes more likely with focal progression and peritoneal localization.',
        },
        {
          diagnosis: 'Ovarian torsion',
          whyConfused:
            'Both may present with acute lower abdominal pain.',
          keyDiscriminator:
            'Pelvic pain context and adnexal evaluation redirect the pathway toward torsion review.',
        },
      ],
      keyInvestigations: [
        {
          investigation: 'Focused abdominal ultrasound or CT pathway',
          clinicalQuestion:
            'Does imaging clarify an indeterminate right lower quadrant presentation?',
          role: 'SUPPORTIVE',
          priority: 'INITIAL',
          expectedInterpretation:
            'Imaging may support the working diagnosis when clinical uncertainty remains.',
          caution:
            'Modality choice and thresholds require local evidence and patient-context review.',
        },
      ],
    } satisfies EditorialBriefDraftForValidation,
    context: diagnosisContext('Appendicitis'),
  };
}

function strongDiabeticKetoacidosisDraft() {
  return {
    draft: {
      ...baseDraft('Diabetic ketoacidosis'),
      educationalScope:
        'Teach Diabetic ketoacidosis through dehydration, acid-base pattern and precipitant review.',
      learningGoals: [
        'Connect Diabetic ketoacidosis symptoms with dehydration and acid-base deterioration.',
        'Separate Diabetic ketoacidosis from hyperosmolar hyperglycemic state using ketone and acidosis framing.',
        'Use monitoring priorities to explain why early stabilization and cause review proceed together.',
      ],
      coreClinicalPattern:
        'Hyperglycemic illness with dehydration, ketosis framing, acid-base disturbance and precipitant search.',
      importantMimics: [
        {
          diagnosis: 'Hyperosmolar hyperglycemic state',
          whyConfused:
            'Both may present with severe hyperglycemia, dehydration and altered clinical state.',
          keyDiscriminator:
            'Diabetic ketoacidosis is separated by ketosis and acidosis framing rather than hyperosmolarity alone.',
        },
        {
          diagnosis: 'Sepsis',
          whyConfused:
            'Both may produce tachycardia, dehydration concern and systemic illness.',
          keyDiscriminator:
            'Sepsis review prioritizes infection source and perfusion pattern while metabolic testing clarifies ketoacidosis.',
        },
      ],
      keyInvestigations: [
        {
          investigation: 'Blood gas with ketone assessment',
          clinicalQuestion:
            'Does the metabolic pattern support ketoacidosis and guide stabilization monitoring?',
          role: 'SUPPORTIVE',
          priority: 'INITIAL',
          expectedInterpretation:
            'Acid-base and ketone context support the proposed metabolic emergency framing.',
          caution:
            'Exact thresholds and treatment protocols require governed evidence review.',
        },
      ],
    } satisfies EditorialBriefDraftForValidation,
    context: diagnosisContext('Diabetic ketoacidosis', ['DKA']),
  };
}

function baseDraft(targetDiagnosis: string): EditorialBriefDraftForValidation {
  return {
    targetDiagnosis,
    educationalScope: `${targetDiagnosis} diagnostic reasoning scaffold.`,
    learningGoals: [
      `Use specific clue sequencing for ${targetDiagnosis}.`,
      `Separate ${targetDiagnosis} from plausible mimics using discriminators.`,
      `Explain management boundaries for ${targetDiagnosis}.`,
    ],
    coreClinicalPattern: `${targetDiagnosis} has a reviewable clinical pattern.`,
    importantMimics: [
      {
        diagnosis: 'Mimic one',
        whyConfused: 'Both may share an overlapping presentation in practice.',
        keyDiscriminator:
          'The target becomes more likely when the specific scaffold clue appears.',
      },
      {
        diagnosis: 'Mimic two',
        whyConfused: 'Both can be initially plausible from early clues.',
        keyDiscriminator:
          'The alternative becomes less likely after the specific pathway is clarified.',
      },
    ],
    highValueFindings: [
      {
        finding: 'Specific anchor finding',
        diagnosticRole: 'Raises or redirects diagnostic likelihood',
        whyItMatters:
          'It changes the learner pathway rather than decorating the case.',
      },
      {
        finding: 'Contextual pattern feature',
        diagnosticRole: 'Supports sequencing of the differential',
        whyItMatters:
          'It helps decide which clue should appear before confirmatory evidence.',
      },
    ],
    keyInvestigations: [
      {
        investigation: 'Specific initial investigation',
        clinicalQuestion:
          'What question should this investigation answer in the reasoning path?',
        role: 'SUPPORTIVE',
        priority: 'INITIAL',
        expectedInterpretation:
          'The interpretation supports the draft only when clinical context fits.',
        caution:
          'Generated interpretation is not governed evidence or approval.',
      },
    ],
    managementAnchors: [
      {
        principle: 'Separate stabilization, confirmation and longer-term planning',
        reason:
          'These are different teaching moments with different evidence needs.',
        scope: 'Educational intent only pending editorial review.',
      },
    ],
    pitfalls: [
      {
        mistakenReasoning: 'Treating a single clue as definitive',
        correctivePrinciple:
          'Keep competing explanations live until discriminator evidence appears.',
      },
    ],
    difficultyGuidance: ['Reveal early pattern before definitive evidence.'],
    caseGenerationGuidance: ['Keep plausible mimics active during early clues.'],
    educationGuidance: ['Teach why a clue changes likelihood.'],
    uncertainties: [],
  };
}

function diagnosisContext(
  diagnosisName: string,
  aliases: string[] = [],
): EditorialBriefValidationContext {
  return {
    diagnosisName,
    canonicalName: diagnosisName.toLowerCase(),
    aliases,
  };
}
