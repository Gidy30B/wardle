/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
  DiagnosisEditorialWorkspace,
  DiagnosisScaffoldReadinessEvaluation,
  DiagnosisTeachingRule,
  WorkspaceCoverageGap,
} from '../../../../api/admin.types.ts';
import { buildWorkspaceSemanticState } from './workspaceSemanticState.ts';

type SemanticWorkspaceOverrides = Omit<
  Partial<DiagnosisEditorialWorkspace>,
  'teachingRules' | 'coverageMatrix' | 'workspaceSummary' | 'editorialBrief'
> & {
  teachingRules?: DiagnosisTeachingRule[];
  coverageMatrix?: Array<
    Partial<DiagnosisEditorialWorkspace['coverageMatrix'][number]>
  >;
  workspaceSummary?: { blockers?: string[]; warnings?: string[] };
  editorialBrief?: Partial<DiagnosisEditorialWorkspace['editorialBrief']>;
};

describe('buildWorkspaceSemanticState', () => {
  it('keeps an OI-like scaffold ready while retaining warnings and empty curriculum work', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          scaffoldWarnings: ['Difficulty band is not assigned'],
          authoritativeRuleIds: ['rule-1', 'rule-2', 'rule-3'],
          caseReady: false,
          caseBlockers: ['Case generation is not enabled for this diagnosis'],
          caseMissing: ['isGeneratable'],
        }),
        teachingRules: rules(['APPROVED', 'APPROVED', 'APPROVED']),
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'READY');
    assert.deepEqual(
      semantic.teachingPlan.warnings.map((finding) => finding.message),
      ['Difficulty band is not assigned'],
    );
    assert.equal(semantic.clinicalTeachingPoints.authoritativeCount, 3);
    assert.equal(semantic.curriculum.state, 'NOT_AUTHORED');
    assert.equal(semantic.authoring.cases.state, 'BLOCKED');
    assert.match(semantic.authoring.cases.reason ?? '', /not enabled/i);
  });

  it('blocks Teaching Plan readiness when exact Brief approval is missing', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        editorialBrief: {
          status: 'NEEDS_REVIEW',
          activeForGeneration: false,
        },
        scaffoldReadiness: scaffold({
          scaffoldReady: false,
          briefAuthoritative: false,
          scaffoldBlockers: ['Approved Editorial Brief is required'],
          nextAction: 'Review Editorial Brief',
        }),
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'BLOCKED');
    assert.equal(semantic.learningPriorities.needsReview, true);
    assert.equal(semantic.nextAction.kind, 'review-learning-priorities');
  });

  it('blocks Teaching Plan readiness when a required mimic teaching point is missing', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: false,
          scaffoldBlockers: [
            'Required mimic lacks authoritative differential teaching rule',
          ],
          unsatisfiedObligationCount: 1,
          nextAction: 'Generate Teaching Rule Candidates',
        }),
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'BLOCKED');
    assert.equal(semantic.nextAction.kind, 'complete-clinical-teaching-point');
    assert.notEqual(semantic.nextAction.kind, 'generate-targeted-case');
  });

  it('counts APPROVED exact-current teaching rules as authoritative when scaffold authority names them', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1', 'rule-2', 'rule-3'],
        }),
        teachingRules: rules(['APPROVED', 'APPROVED', 'APPROVED']),
      }),
    );

    assert.equal(semantic.clinicalTeachingPoints.authoritativeCount, 3);
    assert.equal(semantic.clinicalTeachingPoints.state, 'READY');
  });

  it('does not treat zero Teaching Rules as success', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        teachingRules: [],
        scaffoldReadiness: scaffold({
          scaffoldReady: false,
          authoritativeRuleIds: [],
        }),
      }),
    );

    assert.equal(semantic.clinicalTeachingPoints.authoritativeCount, 0);
    assert.equal(semantic.clinicalTeachingPoints.state, 'NOT_STARTED');
  });

  it('does not treat zero curriculum coverage as success', () => {
    const semantic = buildWorkspaceSemanticState(workspace());

    assert.equal(semantic.curriculum.state, 'NOT_AUTHORED');
    assert.notEqual(semantic.curriculum.state, 'ADEQUATE');
  });

  it('keeps Teaching Plan ready when case authoring is unavailable', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
          caseReady: false,
          caseBlockers: ['Case generation is not enabled for this diagnosis'],
          caseMissing: ['isGeneratable'],
        }),
        teachingRules: rules(['APPROVED']),
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'READY');
    assert.equal(semantic.authoring.cases.state, 'BLOCKED');
    assert.match(semantic.authoring.cases.reason ?? '', /not enabled/i);
  });

  it('represents downstream coverage gaps as curriculum work items, not scaffold blockers', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
        }),
        teachingRules: rules(['APPROVED']),
        coverageMatrix: [{ stableKey: 'goal-1' }],
        coverageGaps: [
          gap({
            title: 'Learning objective has no supporting case',
            missingCases: true,
          }),
        ],
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'READY');
    assert.equal(semantic.curriculum.state, 'GAPS_PRESENT');
    assert.equal(semantic.findings.blockers.length, 0);
    assert.equal(semantic.findings.workItems.length, 1);
    assert.equal(semantic.scopedCounts.teachingPlanBlockers, 0);
    assert.equal(semantic.scopedCounts.curriculumWorkItems, 1);
  });

  it('deduplicates repeated structured coverage work items', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
        }),
        teachingRules: rules(['APPROVED']),
        coverageMatrix: [{ stableKey: 'goal-1', teachingRuleId: 'rule-1' }],
        coverageGaps: [
          gap({
            title: 'Required distinction lacks case coverage',
            teachingRuleId: 'rule-1',
            missingCases: true,
          }),
          gap({
            title: 'Required distinction lacks case coverage',
            teachingRuleId: 'rule-1',
            missingCases: true,
          }),
        ],
      }),
    );

    assert.equal(semantic.findings.workItems.length, 1);
    assert.equal(semantic.displayWorkItems.length, 1);
    assert.equal(semantic.scopedCounts.curriculumWorkItems, 1);
  });

  it('keeps teaching rule review and downstream case coverage as distinct lifecycle items', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
        }),
        teachingRules: rules(['NEEDS_REVIEW']),
        coverageMatrix: [{ stableKey: 'goal-1', teachingRuleId: 'rule-1' }],
        coverageGaps: [
          gap({
            title: 'Approved rickets differential has no case exercising it',
            teachingRuleId: 'rule-1',
            missingCases: true,
          }),
        ],
      }),
    );

    assert.equal(semantic.clinicalTeachingPoints.needsReviewCount, 1);
    assert.equal(semantic.scopedCounts.reviewItems, 1);
    assert.equal(semantic.scopedCounts.curriculumWorkItems, 1);
  });

  it('scopes case authoring blockers away from Teaching Plan blockers', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
          caseReady: false,
          caseBlockers: ['Diagnosis must be marked generatable'],
        }),
        teachingRules: rules(['APPROVED']),
      }),
    );

    assert.equal(semantic.teachingPlan.state, 'READY');
    assert.equal(semantic.scopedCounts.teachingPlanBlockers, 0);
    assert.equal(semantic.scopedCounts.authoringBlockers, 1);
    assert.equal(semantic.displayWorkItems[0]?.layer, 'CASE_AUTHORING');
  });

  it('uses Education authoring as the OI primary next action when cases are blocked', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: true,
          authoritativeRuleIds: ['rule-1'],
          caseReady: false,
          caseBlockers: ['Diagnosis must be marked generatable'],
        }),
        teachingRules: rules(['APPROVED']),
      }),
    );

    assert.equal(semantic.nextAction.label, 'Begin Education authoring');
  });

  it('keeps candidate-only teaching points visible without granting authority', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: false,
          authoritativeRuleIds: [],
        }),
        teachingRules: rules(['CANDIDATE', 'CANDIDATE']),
      }),
    );

    assert.equal(semantic.clinicalTeachingPoints.candidateCount, 2);
    assert.equal(semantic.clinicalTeachingPoints.authoritativeCount, 0);
    assert.equal(semantic.clinicalTeachingPoints.state, 'NEEDS_REVIEW');
  });

  it('does not infer success from no findings without backend readiness', () => {
    const semantic = buildWorkspaceSemanticState(
      workspace({
        scaffoldReadiness: scaffold({
          scaffoldReady: false,
          authoritativeRuleIds: [],
          scaffoldBlockers: [],
          scaffoldWarnings: [],
        }),
        workspaceSummary: {
          blockers: [],
          warnings: [],
        },
      }),
    );

    assert.notEqual(semantic.teachingPlan.state, 'READY');
    assert.equal(semantic.teachingPlan.state, 'NOT_STARTED');
  });
});

function workspace(
  overrides: SemanticWorkspaceOverrides = {},
): DiagnosisEditorialWorkspace {
  const {
    teachingRules = [],
    coverageMatrix = [],
    workspaceSummary,
    ...workspaceOverrides
  } = overrides;
  return {
    diagnosis: {
      id: 'dx-1',
      canonicalName: 'osteogenesis imperfecta',
      displayLabel: 'Osteogenesis Imperfecta',
      specialty: 'Genetics',
      bodySystem: 'Musculoskeletal',
      category: null,
      aliases: [],
      difficultyBand: null,
    },
    scaffoldReadiness: workspaceOverrides.scaffoldReadiness ?? scaffold(),
    editorialBrief: {
      status: 'APPROVED',
      version: 1,
      activeForGeneration: true,
      summary: 'Approved brief',
      updatedAt: '2026-01-01T00:00:00.000Z',
      ...overrides.editorialBrief,
    },
    teachingRules: {
      summary: {
        total: teachingRules.length,
        active: 0,
        approved: teachingRules.filter((rule) => rule.status === 'APPROVED')
          .length,
        candidates: teachingRules.filter((rule) => rule.status === 'CANDIDATE')
          .length,
        needsReview: teachingRules.filter(
          (rule) => rule.status === 'NEEDS_REVIEW',
        ).length,
        critical: 0,
      },
      items: teachingRules,
    },
    coverageMatrix:
      coverageMatrix as DiagnosisEditorialWorkspace['coverageMatrix'],
    coverageGaps: workspaceOverrides.coverageGaps ?? [],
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
      blockers: workspaceSummary?.blockers ?? [],
      warnings: workspaceSummary?.warnings ?? [],
      recommendedActions: [],
    },
    ...workspaceOverrides,
  } as unknown as DiagnosisEditorialWorkspace;
}

function rules(statuses: string[]): DiagnosisTeachingRule[] {
  return statuses.map(
    (status, index) =>
      ({
        id: `rule-${index + 1}`,
        status,
      }) as DiagnosisTeachingRule,
  );
}

function gap(
  overrides: Partial<WorkspaceCoverageGap> = {},
): WorkspaceCoverageGap {
  return {
    teachingRuleId: 'rule-1',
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

function scaffold(
  input: {
    scaffoldReady?: boolean;
    scaffoldWarnings?: string[];
    scaffoldBlockers?: string[];
    authoritativeRuleIds?: string[];
    briefAuthoritative?: boolean;
    unsatisfiedObligationCount?: number;
    nextAction?: string | null;
    educationReady?: boolean;
    caseReady?: boolean;
    caseBlockers?: string[];
    caseMissing?: string[];
  } = {},
): DiagnosisEditorialWorkspace['scaffoldReadiness'] {
  const scaffoldReady = input.scaffoldReady ?? false;
  const authoritativeRuleIds = input.authoritativeRuleIds ?? [];
  const scaffoldBlockers = input.scaffoldBlockers ?? [];
  const unsatisfiedObligations = Array.from({
    length: input.unsatisfiedObligationCount ?? 0,
  }).map((_, index) => ({
    key: `mimic-${index + 1}`,
    source: 'editorial_brief.requiredMimicIds' as const,
    artifactType: 'DiagnosisRegistry' as const,
    artifactId: `mimic-${index + 1}`,
    index,
    reason: 'Required mimic needs authoritative teaching rule.',
  }));

  return {
    diagnosisRegistryId: 'dx-1',
    metadata: readiness({
      stage: 'METADATA_READY',
      ready: true,
      summary: 'Metadata ready',
    }),
    bootstrap: readiness({
      stage: 'BOOTSTRAP_READY',
      ready: true,
      summary: 'Bootstrap ready',
    }),
    authority: {
      ready: scaffoldReady,
      metadata: {
        ready: true,
        blockers: [],
      },
      brief: {
        present: true,
        authoritative: input.briefAuthoritative ?? true,
        id: 'brief-1',
        version: 1,
        materialHash: 'hash',
        approvalBasis:
          input.briefAuthoritative === false
            ? 'REVIEW_REQUIRED'
            : 'EXACT_MATERIAL_APPROVE_DECISION',
        blockers: [],
      },
      teachingRules: {
        requiredObligations: [],
        satisfiedObligations: [],
        unsatisfiedObligations,
        authoritativeRuleIds,
        advisoryWarnings: [],
        blockers: [],
      },
      blockers: [],
      warnings: input.scaffoldWarnings ?? [],
    },
    scaffold: readiness({
      stage: scaffoldReady ? 'SCAFFOLD_READY' : 'SCAFFOLD_IN_REVIEW',
      ready: scaffoldReady,
      blockers: scaffoldBlockers,
      warnings: input.scaffoldWarnings ?? [],
      nextAction: input.nextAction ?? null,
      summary: scaffoldReady
        ? 'Educational scaffold is ready'
        : 'Educational scaffold is incomplete',
    }),
    educationGeneration: readiness({
      stage: 'EDUCATION_GENERATION_READY',
      ready: input.educationReady ?? scaffoldReady,
      summary: 'Education generation readiness',
    }),
    caseGeneration: readiness({
      stage: 'CASE_GENERATION_READY',
      ready: input.caseReady ?? scaffoldReady,
      blockers: input.caseBlockers ?? [],
      missing: input.caseMissing ?? [],
      summary:
        input.caseReady === false
          ? 'Clinical Case generation is unavailable'
          : 'Clinical Case generation readiness',
    }),
  };
}

function readiness(
  input: Partial<DiagnosisScaffoldReadinessEvaluation> &
    Pick<DiagnosisScaffoldReadinessEvaluation, 'stage' | 'ready' | 'summary'>,
): DiagnosisScaffoldReadinessEvaluation {
  return {
    blockers: [],
    warnings: [],
    missing: [],
    nextAction: null,
    ...input,
  };
}
