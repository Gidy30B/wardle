/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type {
  CurriculumPlannerDiagnosis,
  CurriculumPlannerOverview,
  EditorialInboxItem,
  DiagnosisRegistrySearchItem,
  EditorialInboxSummary,
} from '../../api/admin.types.ts';
import {
  buildDiagnosisSearchResults,
  buildEditorialHomeViewModel,
} from './editorialHomeViewModel.ts';

describe('editorialHomeViewModel', () => {
  it('represents diagnosis workspaces with human-readable states', () => {
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview({
        priorityDiagnoses: [
          plannerDiagnosis({
            diagnosisRegistryId: 'dx-sepsis',
            diagnosisName: 'Sepsis',
            specialty: 'infectious_disease',
            category: 'critical_care',
            missingAreas: ['missing_teaching_rules'],
            blockers: ['Brief review is blocking Teaching Plan.'],
            targetUrl: '/editorial/diagnoses/dx-sepsis?workflow=teaching',
          }),
        ],
      }),
      inboxSummary: inboxSummary(),
      inboxItems: [],
    });

    assert.equal(viewModel.hasDiagnosisRows, true);
    assert.equal(viewModel.diagnosisRows[0].diagnosisName, 'Sepsis');
    assert.equal(
      viewModel.diagnosisRows[0].targetUrl,
      '/editorial/diagnoses/dx-sepsis?workflow=teaching',
    );
    assert.equal(viewModel.diagnosisRows[0].currentArea, 'Teaching Plan');
    assert.equal(viewModel.diagnosisRows[0].standing, 'Blocked');
    assert.match(
      viewModel.diagnosisRows[0].specialtyContext,
      /Infectious Disease/,
    );
    assert.doesNotMatch(viewModel.diagnosisRows[0].standing, /_/);
  });

  it('uses existing diagnosis route when no deep link is supplied', () => {
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview({
        priorityDiagnoses: [
          plannerDiagnosis({
            diagnosisRegistryId: 'dx-dka',
            diagnosisName: 'DKA',
            targetUrl: '',
          }),
        ],
      }),
      inboxSummary: inboxSummary(),
      inboxItems: [],
    });

    assert.equal(
      viewModel.diagnosisRows[0].targetUrl,
      '/editorial/diagnoses/dx-dka',
    );
  });

  it('limits Review Inbox preview while preserving existing order and targets', () => {
    const items = [
      inboxItem({
        id: 'brief-1',
        severity: 'blocker',
        targetUrl: '/editorial/diagnoses/dx-1?workflow=teaching',
      }),
      inboxItem({
        id: 'education-1',
        type: 'education',
        severity: 'urgent',
        targetUrl: '/editorial/diagnoses/dx-2?workflow=content',
      }),
      inboxItem({
        id: 'case-1',
        type: 'cases',
        severity: 'normal',
        targetUrl: '/editorial/diagnoses/dx-3?workflow=cases',
      }),
    ];
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview(),
      inboxSummary: inboxSummary({ total: 3 }),
      inboxItems: items,
      reviewLimit: 2,
    });

    assert.deepEqual(
      viewModel.reviewPreview.map((item) => item.id),
      ['brief-1', 'education-1'],
    );
    assert.equal(
      viewModel.reviewPreview[1].targetUrl,
      '/editorial/diagnoses/dx-2?workflow=content',
    );
    assert.equal(viewModel.reviewPreview[0].workType, 'Editorial Brief');
    assert.equal(viewModel.reviewPreview[0].standing, 'Blocker');
  });

  it('does not duplicate global navigation cards in the Home model', () => {
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview(),
      inboxSummary: inboxSummary(),
      inboxItems: [],
    });
    const serialized = JSON.stringify(viewModel);

    assert.doesNotMatch(serialized, /Workspace Queue/);
    assert.doesNotMatch(serialized, /Coverage Dashboard/);
    assert.doesNotMatch(serialized, /Curriculum Planner/);
    assert.doesNotMatch(serialized, /Registry Queue/);
  });

  it('does not fabricate unsupported publication readiness metrics', () => {
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview(),
      inboxSummary: inboxSummary(),
      inboxItems: [],
    });

    assert.deepEqual(
      viewModel.metrics.map((metric) => metric.label),
      ['Diagnoses in progress', 'Review items', 'Blocked', 'High priority'],
    );
    assert.equal(
      viewModel.metrics.some((metric) => /publish/i.test(metric.label)),
      false,
    );
  });


  it('builds compact diagnosis search results with label fallback, context, and target URLs', () => {
    const rows = buildDiagnosisSearchResults([
      diagnosisSearchItem({
        id: 'dx-sepsis',
        canonicalName: 'Sepsis',
        displayLabel: 'Sepsis syndrome',
        specialty: 'infectious_disease',
        category: 'critical_care',
        bodySystem: 'immune_system',
      }),
      diagnosisSearchItem({
        id: 'dx-unknown',
        canonicalName: 'Rare fever',
        displayLabel: null,
        specialty: null,
        category: null,
        bodySystem: null,
      }),
    ]);

    assert.deepEqual(rows, [
      {
        id: 'dx-sepsis',
        label: 'Sepsis syndrome',
        context: 'Infectious Disease / Critical Care / Immune System',
        targetUrl: '/editorial/diagnoses/dx-sepsis',
      },
      {
        id: 'dx-unknown',
        label: 'Rare fever',
        context: '',
        targetUrl: '/editorial/diagnoses/dx-unknown',
      },
    ]);
  });

  it('renders clean empty states in the model', () => {
    const viewModel = buildEditorialHomeViewModel({
      planner: plannerOverview({ priorityDiagnoses: [] }),
      inboxSummary: inboxSummary({ total: 0, blockers: 0 }),
      inboxItems: [],
    });

    assert.equal(viewModel.hasDiagnosisRows, false);
    assert.equal(viewModel.hasReviewPreview, false);
    assert.deepEqual(viewModel.diagnosisRows, []);
    assert.deepEqual(viewModel.reviewPreview, []);
  });
});

function plannerOverview(
  overrides: Partial<CurriculumPlannerOverview> = {},
): CurriculumPlannerOverview {
  const priorityDiagnoses =
    overrides.priorityDiagnoses ?? [plannerDiagnosis()];
  return {
    generatedAt: '2026-01-01T00:00:00.000Z',
    filters: { priorityTier: '', track: '', playableOnly: false },
    summary: {
      diagnosisCount: priorityDiagnoses.length,
      highPriorityDiagnoses: priorityDiagnoses.filter(
        (diagnosis) => diagnosis.priorityTier === 'high',
      ).length,
      specialtyRiskCount: 0,
      inventoryExhaustionRisk: 0,
      onboardingBottlenecks: 0,
      unresolvedDifferentialBacklog: 0,
      ...overrides.summary,
    },
    priorityDiagnoses,
    tracks: [],
    dependencyClusters: [],
    inventoryPlanning: {
      overusedDiagnoses: [],
      noCaseDiagnoses: [],
      specialtiesAtRisk: [],
      projectedExhaustion: {
        scheduledDays: 0,
        assignableCases: 0,
        estimatedExhaustionDays: 0,
      },
    },
    recommendations: [],
    ...overrides,
  };
}

function plannerDiagnosis(
  overrides: Partial<CurriculumPlannerDiagnosis> = {},
): CurriculumPlannerDiagnosis {
  return {
    diagnosisRegistryId: 'dx-1',
    diagnosisName: 'Appendicitis',
    specialty: 'general_surgery',
    bodySystem: 'gastrointestinal',
    category: 'acute_abdomen',
    lifecycleReadiness: 'active',
    onboardingState: null,
    track: 'core',
    priorityScore: 0.85,
    priorityTier: 'high',
    priorityReasons: ['High priority editorial workspace.'],
    blockers: [],
    missingAreas: ['missing_education'],
    dependencies: [],
    recommendations: ['Draft Education.'],
    planningHooks: {
      suggestedTeachingRuleExpansion: false,
      suggestedDifferentialExpansion: false,
      suggestedGraphExpansion: false,
      suggestedTeachingRelationshipActivation: false,
      suggestedEvidenceGraphExpansion: false,
      suggestedEvidenceExpansion: false,
      suggestedDiscriminatorCoverage: false,
      suggestedReasoningPathCoverage: false,
      suggestedGenerationPrerequisites: [],
      suggestedCaseGeneration: false,
      suggestedReviewPriority: 'high',
    },
    evidenceCoverage: null,
    inventory: {
      caseCount: 0,
      playableCaseCount: 0,
      dailyInventoryCount: 0,
      overused: false,
      needsPlayableInventory: false,
    },
    targetUrl: '/editorial/diagnoses/dx-1',
    ...overrides,
  };
}

function inboxSummary(
  overrides: Partial<EditorialInboxSummary> = {},
): EditorialInboxSummary {
  return {
    total: 1,
    urgent: 0,
    needsReview: 1,
    blockers: 1,
    byType: {
      teachingRules: 0,
      briefs: 1,
      education: 0,
      cases: 0,
      graphCandidates: 0,
      differentials: 0,
      registryCandidates: 0,
      onboarding: 0,
      mergeRisks: 0,
    },
    ...overrides,
  };
}

function inboxItem(overrides: Partial<EditorialInboxItem> = {}): EditorialInboxItem {
  return {
    id: 'item-1',
    type: 'briefs',
    title: 'Sepsis - Editorial Brief',
    subtitle: 'Candidate requires clinical review before Teaching Rules proceed.',
    status: 'PENDING_REVIEW',
    severity: 'blocker',
    diagnosisRegistryId: 'dx-1',
    diagnosisLabel: 'Sepsis',
    specialty: 'Infectious Disease',
    sourceId: 'source-1',
    sourcePath: null,
    createdAt: null,
    updatedAt: null,
    targetUrl: '/editorial/diagnoses/dx-1?workflow=teaching',
    recommendedAction: 'Review Editorial Brief candidate.',
    blockerReason: undefined,
    ...overrides,
  };
}
function diagnosisSearchItem(
  overrides: Partial<DiagnosisRegistrySearchItem> = {},
): DiagnosisRegistrySearchItem {
  return {
    id: 'dx-1',
    canonicalName: 'Appendicitis',
    displayLabel: null,
    status: 'ACTIVE',
    category: 'acute_abdomen',
    specialty: 'general_surgery',
    subspecialty: null,
    bodySystem: 'gastrointestinal',
    organSystem: null,
    difficultyBand: null,
    rarityBand: null,
    clinicalSetting: null,
    ageGroup: null,
    urgencyLevel: null,
    isPlayable: true,
    isGeneratable: true,
    preferredClueTypes: [],
    excludedClueTypes: [],
    searchPriority: 100,
    aliasPreview: [],
    matchSource: 'canonical',
    ...overrides,
  };
}
