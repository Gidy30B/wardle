import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  DiagnosisEditorialWorkspace,
  DiagnosisScaffoldReadinessEvaluation,
  DiagnosisTeachingRule,
  WorkspaceCoverageGap,
  WorkspaceCoverageMatrixRow,
} from '../../../../api/admin.types.ts';
import { buildClinicianTeachingPlanViewModel } from './clinicianTeachingPlanViewModel.ts';

const OI_ID = 'cb48ad24-e2f8-4a1d-88a8-ee8581b37d2d';
const RICKETS_ID = '71e19421-85d3-4eca-a325-f1c53b3fcd5e';
const RICKETS_LABEL = 'Nutritional Vitamin D Deficiency Rickets';

describe('buildClinicianTeachingPlanViewModel', () => {
  it('projects an OI-like mature scaffold without curriculum contradiction', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        teachingRules: [
          rule({
            id: 'rule-diff',
            title:
              'Differentiating Nutritional Vitamin D Deficiency Rickets from OI',
            category: 'differential_concept',
            requiredDifferentialId: RICKETS_ID,
          }),
          rule({
            id: 'rule-genetics',
            title: 'Genetic testing for Osteogenesis Imperfecta',
            category: 'investigation_concept',
          }),
          rule({
            id: 'rule-dexa',
            title: 'Bone density assessment in Osteogenesis Imperfecta',
            category: 'investigation_concept',
          }),
        ],
        scaffoldReadiness: scaffold({
          ready: true,
          requiredIds: [RICKETS_ID],
          satisfiedIds: [RICKETS_ID],
          authoritativeRuleIds: ['rule-diff', 'rule-genetics', 'rule-dexa'],
          warnings: ['Difficulty band is not assigned'],
          caseReady: false,
          caseMissing: ['Case generation is not enabled for this diagnosis'],
        }),
        coverageMatrix: [
          coverageRow({
            teachingRuleId: 'rule-diff',
            educationCoverage: 'missing',
            caseCoverage: 'missing',
          }),
        ],
        coverageGaps: [
          gap({
            teachingRuleId: 'rule-diff',
            title: RICKETS_LABEL,
            missingEducation: true,
            missingCases: true,
          }),
        ],
        editorialBriefCandidates: candidateInventory(),
      }),
    );

    assert.equal(plan.summary.teachingPlan, 'ready');
    assert.equal(plan.summary.clinicalTeachingPoints, '3 authoritative');
    assert.equal(plan.requiredDistinctions.length, 1);
    assert.equal(plan.requiredDistinctions[0].label, RICKETS_LABEL);
    assert.equal(
      plan.requiredDistinctions[0].teachingStatusLabel,
      'Clinical distinction approved',
    );
    assert.deepEqual(plan.warnings, ['Difficulty band is not assigned']);
    assert.equal(plan.curriculumRealization.state, 'Gaps present');
    assert.equal(plan.authoring.cases.status, 'Unavailable');
  });

  it('renders a required mimic Registry UUID as a clinical diagnosis label', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        linkedDifferentials: [
          {
            id: 'rickets-link',
            diagnosisRegistryId: RICKETS_ID,
            displayLabel: RICKETS_LABEL,
            canonicalName: 'nutritional vitamin d deficiency rickets',
            role: 'mimic',
            confidence: 0.9,
            sourceText: 'Required mimic',
          },
        ],
        scaffoldReadiness: scaffold({
          requiredIds: [RICKETS_ID],
          unsatisfiedIds: [RICKETS_ID],
        }),
      }),
    );

    assert.equal(plan.requiredDistinctions[0].label, RICKETS_LABEL);
    assert.notEqual(plan.requiredDistinctions[0].label, RICKETS_ID);
    assert.equal(
      plan.requiredDistinctions[0].governanceDetails[0].value,
      RICKETS_ID,
    );
  });

  it('keeps unresolved proposed differentials outside required blockers', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({ ready: true, requiredIds: [] }),
        editorialBriefCandidates: candidateInventory(),
      }),
    );

    assert.deepEqual(
      plan.proposedDifferentials.map((item) => item.label),
      ['Non-accidental injury', 'Ehlers-Danlos syndrome'],
    );
    assert.ok(
      plan.proposedDifferentials.every(
        (item) => item.lifecycle === 'PROPOSED_DIFFERENTIAL',
      ),
    );
    assert.equal(plan.requiredDistinctions.length, 0);
    assert.equal(plan.summary.teachingPlan, 'ready');
  });

  it('marks a required differential with an authoritative rule as approved', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        teachingRules: [
          rule({
            id: 'rule-diff',
            requiredDifferentialId: RICKETS_ID,
          }),
        ],
        scaffoldReadiness: scaffold({
          ready: true,
          requiredIds: [RICKETS_ID],
          satisfiedIds: [RICKETS_ID],
          authoritativeRuleIds: ['rule-diff'],
        }),
      }),
    );

    assert.equal(plan.requiredDistinctions[0].teachingStatus, 'approved');
  });

  it('points missing required differential authority at teaching review', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({
          requiredIds: [RICKETS_ID],
          unsatisfiedIds: [RICKETS_ID],
          nextAction: 'Generate Teaching Rule Candidates',
        }),
        coverageGaps: [
          gap({
            title: RICKETS_LABEL,
            missingCases: true,
            recommendedAction: 'Create downstream case coverage.',
          }),
        ],
      }),
    );

    assert.equal(
      plan.requiredDistinctions[0].teachingStatusLabel,
      'Needs clinical teaching-point review',
    );
    assert.equal(plan.nextAction.kind, 'complete-clinical-teaching-point');
    assert.notEqual(plan.nextAction.label, 'Resolve curriculum coverage work');
  });

  it('keeps historical AI candidate material secondary to governed material', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({ ready: true }),
        editorialBriefCandidates: candidateInventory({
          reviewStatus: 'ACCEPTED',
          applicationStatus: 'SUCCESS',
          resultingBriefVersion: 3,
        }),
      }),
    );

    assert.equal(plan.learningPriorities.status, 'Approved');
    assert.equal(plan.history.candidateCount, 1);
    assert.equal(plan.history.latestCandidate?.status, 'ACCEPTED');
    assert.equal(plan.history.latestCandidate?.application, 'SUCCESS');
  });

  it('does not label empty curriculum as success when Teaching Plan is ready', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({ ready: true }),
        coverageMatrix: [],
        coverageGaps: [],
      }),
    );

    assert.equal(plan.summary.teachingPlan, 'ready');
    assert.equal(plan.curriculumRealization.state, 'Not yet realized');
    assert.equal(plan.curriculumRealization.tone, 'neutral');
  });

  it('keeps isGeneratable false separate from Teaching Plan readiness', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({
          ready: true,
          caseReady: false,
          caseMissing: ['Case generation is not enabled for this diagnosis'],
        }),
      }),
    );

    assert.equal(plan.summary.teachingPlan, 'ready');
    assert.equal(plan.authoring.cases.status, 'Unavailable');
    assert.equal(
      plan.authoring.cases.reason,
      'Case generation is not enabled for this diagnosis',
    );
  });

  it('counts authoritative APPROVED rules instead of literal ACTIVE rules', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        teachingRules: [
          rule({ id: 'rule-1', status: 'APPROVED' }),
          rule({ id: 'rule-2', status: 'APPROVED' }),
          rule({ id: 'rule-3', status: 'APPROVED' }),
        ],
        scaffoldReadiness: scaffold({
          ready: true,
          authoritativeRuleIds: ['rule-1', 'rule-2', 'rule-3'],
        }),
      }),
    );

    assert.equal(plan.summary.clinicalTeachingPoints, '3 authoritative');
    assert.equal(plan.clinicalTeachingPoints.length, 3);
  });

  it('uses one primary semantic next action', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        scaffoldReadiness: scaffold({
          ready: true,
          caseReady: false,
          caseMissing: ['Case generation unavailable'],
        }),
      }),
    );

    assert.equal(plan.nextAction.label, 'Begin Education authoring');
    assert.equal(plan.summary.nextAction, 'Begin Education authoring');
  });

  it('keeps authoritative teaching points out of concern-like warnings when coverage is missing', () => {
    const plan = buildClinicianTeachingPlanViewModel(
      workspace({
        teachingRules: [
          rule({
            id: 'rule-diff',
            title:
              'Differentiating Nutritional Vitamin D Deficiency Rickets from OI',
            requiredDifferentialId: RICKETS_ID,
          }),
        ],
        scaffoldReadiness: scaffold({
          ready: true,
          requiredIds: [RICKETS_ID],
          satisfiedIds: [RICKETS_ID],
          authoritativeRuleIds: ['rule-diff'],
          warnings: ['Difficulty band is not assigned'],
        }),
        coverageGaps: [
          gap({
            teachingRuleId: 'rule-diff',
            title: RICKETS_LABEL,
            missingCases: true,
          }),
        ],
      }),
    );

    assert.deepEqual(plan.warnings, ['Difficulty band is not assigned']);
    assert.equal(plan.clinicalTeachingPoints[0]?.tone, 'success');
    assert.equal(plan.curriculumRealization.cases, 'Not authored');
    assert.match(plan.curriculumRealization.detail, /Education not authored/);
    assert.doesNotMatch(plan.curriculumRealization.detail, /0 education gap/);
  });
});

type WorkspaceOverrides = Omit<
  Partial<DiagnosisEditorialWorkspace>,
  'teachingRules' | 'coverageMatrix' | 'coverageGaps'
> & {
  teachingRules?: DiagnosisTeachingRule[];
  coverageMatrix?: WorkspaceCoverageMatrixRow[];
  coverageGaps?: WorkspaceCoverageGap[];
};

function workspace(
  overrides: WorkspaceOverrides = {},
): DiagnosisEditorialWorkspace {
  const {
    teachingRules: overrideTeachingRules,
    coverageMatrix: overrideCoverageMatrix,
    coverageGaps: overrideCoverageGaps,
    linkedDifferentials: overrideLinkedDifferentials,
    graph: overrideGraph,
    ...workspaceOverrides
  } = overrides;
  const teachingRules = overrideTeachingRules ?? [];
  return {
    diagnosis: {
      id: OI_ID,
      displayLabel: 'Osteogenesis Imperfecta',
      canonicalName: 'osteogenesis imperfecta',
      aliases: [],
      specialty: 'Genetics',
      category: null,
      bodySystem: 'Musculoskeletal',
      difficultyBand: null,
    },
    scaffoldReadiness: overrides.scaffoldReadiness ?? scaffold(),
    editorialBrief: {
      status: 'APPROVED',
      version: 3,
      activeForGeneration: true,
      summary:
        'Teach fracture pattern recognition and required differential separation.',
      learningGoals: ['Recognize brittle bone presentations'],
      requiredTeachingRuleIds: [],
      requiredMimicIds: [
        {
          diagnosisRegistryId: RICKETS_ID,
          displayLabel: RICKETS_LABEL,
        },
      ],
      requiredPitfalls: ['Do not confuse recurrent fractures with neglect.'],
      keyInvestigations: ['Genetic testing', 'Bone density assessment'],
      managementAnchors: ['Fracture prevention and specialist referral'],
      difficultyGuidance: null,
      caseGenerationGuidance: null,
      educationGuidance: null,
      graphGuidance: null,
      updatedAt: '2026-01-01T00:00:00.000Z',
      ...overrides.editorialBrief,
    },
    teachingRules: {
      summary: {
        total: teachingRules.length,
        active: teachingRules.filter((item) => item.status === 'ACTIVE').length,
        approved: teachingRules.filter((item) => item.status === 'APPROVED')
          .length,
        candidates: teachingRules.filter((item) => item.status === 'CANDIDATE')
          .length,
        needsReview: teachingRules.filter(
          (item) => item.status === 'NEEDS_REVIEW',
        ).length,
        critical: teachingRules.filter((item) => item.importance === 'critical')
          .length,
      },
      items: teachingRules,
    },
    coverageMatrix: overrideCoverageMatrix ?? [],
    coverageGaps: overrideCoverageGaps ?? [],
    learningGoalCoverage: [],
    linkedDifferentials: overrideLinkedDifferentials ?? [],
    graph: {
      factCount: 0,
      readiness: 'review',
      reviewableCandidateCount: 0,
      teachingRelationships: [],
      ...overrideGraph,
    },
    education: {
      id: null,
      status: 'missing',
      version: null,
      qualityScore: null,
      sectionHealth: [],
      blockers: [],
      warnings: [],
      updatedAt: null,
    },
    cases: {
      summary: {
        total: 0,
        usable: 0,
        byStatus: {},
        warningCount: 0,
        blockerCount: 0,
      },
      items: [],
    },
    editorialBriefCandidates: overrides.editorialBriefCandidates,
    workspaceSummary: {
      status: 'needs_review',
      overallScore: null,
      graphReadiness: null,
      educationScore: null,
      caseQualitySummary: {
        status: 'missing',
        totalCases: 0,
        usableCases: 0,
        blockerCount: 0,
        warningCount: 0,
        strongestCaseId: null,
      },
      blockers: [],
      warnings: [],
      recommendedActions: [],
    },
    ...workspaceOverrides,
  } as unknown as DiagnosisEditorialWorkspace;
}

function rule(
  overrides: Partial<DiagnosisTeachingRule> & {
    requiredDifferentialId?: string;
  } = {},
): DiagnosisTeachingRule {
  const requiredDifferentialId = overrides.requiredDifferentialId;
  return {
    id: overrides.id ?? 'rule-1',
    diagnosisRegistryId: OI_ID,
    currentRevisionId: `${overrides.id ?? 'rule-1'}-revision`,
    currentRevisionNumber: 1,
    materialHash: `${overrides.id ?? 'rule-1'}-hash`,
    legacyUnrevisioned: false,
    stableKey: overrides.id ?? 'rule-1',
    title: overrides.title ?? 'Differentiating rickets from OI',
    category: overrides.category ?? 'differential_concept',
    importance: overrides.importance ?? 'critical',
    rationale:
      overrides.rationale ??
      'Rickets and OI can both present with fractures but require different teaching distinctions.',
    acceptableManifestations: null,
    requiredDifferentials: requiredDifferentialId
      ? [
          {
            diagnosisRegistryId: requiredDifferentialId,
            displayLabel: RICKETS_LABEL,
          },
        ]
      : null,
    expectedEvidence: null,
    difficultyHints: null,
    sourceConcepts: null,
    generationMetadata: null,
    reasoningQualityWarnings: [],
    avoidTooEarly: true,
    appliesToEducation: true,
    appliesToCaseGeneration: true,
    appliesToGraph: true,
    status: overrides.status ?? 'APPROVED',
    source: 'GENERATED',
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function scaffold(
  input: {
    ready?: boolean;
    requiredIds?: string[];
    satisfiedIds?: string[];
    unsatisfiedIds?: string[];
    authoritativeRuleIds?: string[];
    warnings?: string[];
    nextAction?: string | null;
    caseReady?: boolean;
    caseMissing?: string[];
  } = {},
): DiagnosisEditorialWorkspace['scaffoldReadiness'] {
  const requiredIds = input.requiredIds ?? [RICKETS_ID];
  const satisfiedIds = input.satisfiedIds ?? [];
  const unsatisfiedIds =
    input.unsatisfiedIds ??
    requiredIds.filter((id) => !satisfiedIds.includes(id));
  const obligation = (id: string, index: number) => ({
    key: `required-mimic-${index}`,
    source: 'editorial_brief.requiredMimicIds' as const,
    artifactType: 'DiagnosisRegistry' as const,
    artifactId: id,
    index,
    reason: 'Required mimic needs authoritative teaching rule.',
  });

  return {
    diagnosisRegistryId: OI_ID,
    metadata: readiness({ stage: 'METADATA_READY', ready: true }),
    bootstrap: readiness({ stage: 'BOOTSTRAP_READY', ready: true }),
    authority: {
      ready: input.ready ?? false,
      metadata: { ready: true, blockers: [] },
      brief: {
        present: true,
        authoritative: true,
        id: 'brief-1',
        version: 3,
        materialHash: 'brief-hash',
        approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
        blockers: [],
      },
      teachingRules: {
        requiredObligations: requiredIds.map(obligation),
        satisfiedObligations: satisfiedIds.map(obligation),
        unsatisfiedObligations: unsatisfiedIds.map(obligation),
        authoritativeRuleIds: input.authoritativeRuleIds ?? [],
        advisoryWarnings: [],
        blockers: [],
      },
      blockers: [],
      warnings: input.warnings ?? [],
    },
    scaffold: readiness({
      stage: input.ready ? 'SCAFFOLD_READY' : 'SCAFFOLD_IN_REVIEW',
      ready: input.ready ?? false,
      blockers:
        !input.ready && unsatisfiedIds.length
          ? ['Required mimic lacks authoritative differential teaching rule']
          : [],
      warnings: input.warnings ?? [],
      nextAction: input.nextAction ?? null,
    }),
    educationGeneration: readiness({
      stage: 'EDUCATION_GENERATION_READY',
      ready: input.ready ?? false,
    }),
    caseGeneration: readiness({
      stage: 'CASE_GENERATION_READY',
      ready: input.caseReady ?? input.ready ?? false,
      missing: input.caseMissing ?? [],
      summary:
        input.caseReady === false
          ? 'Case generation unavailable'
          : 'Case generation readiness',
    }),
  };
}

function readiness(
  input: Partial<DiagnosisScaffoldReadinessEvaluation> &
    Pick<DiagnosisScaffoldReadinessEvaluation, 'stage' | 'ready'>,
): DiagnosisScaffoldReadinessEvaluation {
  return {
    summary: `${input.stage} summary`,
    blockers: [],
    warnings: [],
    missing: [],
    nextAction: null,
    ...input,
  };
}

function coverageRow(
  overrides: Partial<WorkspaceCoverageMatrixRow> = {},
): WorkspaceCoverageMatrixRow {
  return {
    teachingRuleId: 'rule-diff',
    stableKey: 'rule-diff',
    title: RICKETS_LABEL,
    category: 'differential_concept',
    importance: 'critical',
    ruleStatus: 'APPROVED',
    educationCoverage: 'missing',
    caseCoverage: 'missing',
    graphCoverage: 'covered',
    fullCoverageStatus: 'partial',
    recommendedAction: 'Create downstream coverage.',
    ...overrides,
  };
}

function gap(
  overrides: Partial<WorkspaceCoverageGap> = {},
): WorkspaceCoverageGap {
  return {
    teachingRuleId: 'rule-diff',
    title: 'Coverage gap',
    missingEducation: false,
    missingCases: false,
    missingGraph: false,
    severity: 'warning',
    recommendedAction: 'Create downstream coverage.',
    targetTab: 'cases',
    ...overrides,
  };
}

function candidateInventory(
  overrides: Partial<
    NonNullable<
      DiagnosisEditorialWorkspace['editorialBriefCandidates']
    >['items'][number]
  > = {},
): DiagnosisEditorialWorkspace['editorialBriefCandidates'] {
  const candidate = {
    id: 'candidate-1',
    diagnosisRegistryId: OI_ID,
    baseBriefId: 'brief-1',
    baseBriefVersion: 1,
    baseBriefMaterialHash: 'brief-hash',
    generationPurpose: 'workspace_teaching_plan',
    generationProvider: 'openai',
    generationModel: 'test-model',
    generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
    promptVersion: 'v1',
    generatedAt: '2026-01-02T00:00:00.000Z',
    inputContext: {},
    contextHash: 'context-hash',
    sourceArtifactIds: null,
    proposedBrief: {
      generatedDraft: {
        importantMimics: [
          {
            proposedName: 'Non-accidental injury',
            whyConfused: 'Fractures can overlap clinically.',
          },
          {
            proposedName: 'Ehlers-Danlos syndrome',
            whyConfused: 'Connective tissue fragility can overlap.',
          },
        ],
      },
    },
    resolvedMimics: null,
    unresolvedMimics: null,
    validationStatus: 'PASSED',
    validationSummary: {},
    validationBlockers: [],
    validationWarnings: [],
    validationMetadata: null,
    reviewStatus: 'PENDING_REVIEW',
    applicationStatus: 'NOT_REQUESTED',
    applicationAllowed: false,
    resultingBriefId: null,
    resultingBriefVersion: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  } as NonNullable<
    DiagnosisEditorialWorkspace['editorialBriefCandidates']
  >['items'][number];

  return {
    summary: {
      total: 1,
      pendingReview: candidate.reviewStatus === 'PENDING_REVIEW' ? 1 : 0,
      needsChanges: 0,
      accepted: candidate.reviewStatus === 'ACCEPTED' ? 1 : 0,
      awaitingApplication: 0,
      staleAccepted: 0,
      applied: candidate.applicationStatus === 'SUCCESS' ? 1 : 0,
      rejected: 0,
      superseded: 0,
      actionable: 0,
      blockerCount: 0,
      warningCount: 0,
      byReviewStatus: {},
      byApplicationStatus: {},
    },
    groups: {
      pendingReview: [],
      needsChanges: [],
      acceptedAwaitingApplication: [],
      applied: [],
      rejected: [],
    },
    items: [candidate],
  };
}
