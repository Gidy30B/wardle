/// <reference types="node" />

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEditorialWorkflowViewModel } from './editorialWorkflowViewModel.ts';
import type {
  DiagnosisEducationCandidate,
  EducationGovernanceDecisionSummary,
  DiagnosisEditorialWorkspace,
  DiagnosisTeachingRule,
  JsonValue,
} from '../../../../api/admin.types.ts';

describe('buildEditorialWorkflowViewModel', () => {
  it('maps a workspace into all seven workflow keys', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.deepEqual(Object.keys(viewModel.workflows), [
      'reviewQueue',
      'overview',
      'teaching',
      'reasoning',
      'cases',
      'content',
      'publish',
    ]);
    assert.equal(viewModel.reviewQueue.question, 'Editorial review queue');
    assert.equal(viewModel.overview.boards[0]?.id, 'diagnosisHealth');
    assert.deepEqual(
      viewModel.teaching.boards.map((board) => board.id),
      ['editorialBrief', 'teachingRules', 'curriculumCoverage'],
    );
    assert.equal(viewModel.reasoning.boards.length, 4);
    assert.equal(viewModel.reasoning.boards[0]?.id, 'diagnosticReasoning');
    assert.deepEqual(
      viewModel.cases.boards.map((board) => board.id),
      [
        'diagnosticCases',
        'clueProgression',
        'reasoningCoverage',
        'discriminatorCoverage',
      ],
    );
    assert.equal(viewModel.content.boards.length, 4);
  });

  it('consumes Knowledge and Diagnostic Reasoning layers for workflow summaries', () => {
    const workspace = baseWorkspace({
      workspaceSummary: {
        ...baseWorkspace().workspaceSummary,
        blockers: ['Needs senior review.'],
      },
      linkedDifferentials: [
        {
          id: 'mimic-link',
          diagnosisRegistryId: 'mimic-1',
          displayLabel: 'Migraine',
          canonicalName: 'migraine',
          role: 'PRIMARY_MIMIC',
          confidence: 0.8,
          sourceText: 'Common mimic',
        },
      ],
      graph: {
        ...baseWorkspace().graph,
        teachingRelationships: [
          {
            id: 'relationship-1',
            sourceDiagnosisRegistryId: 'dx-1',
            targetDiagnosisRegistryId: 'mimic-1',
            relationshipType: 'DIFFERENTIAL_DISCRIMINATOR',
            teachingPurpose: 'TEACH_DISCRIMINATOR',
            discriminatorSummary: 'Thunderclap onset beats migraine.',
            commonConfusionReason: 'Both can present with headache.',
            learnerPitfall: null,
            suggestedTeachingRuleStableKey: null,
            supportingGraphFactId: null,
            supportingDifferentialLinkId: null,
            supportingTeachingRuleId: null,
            strength: 0.9,
            status: 'ACTIVE',
            reviewedByUserId: null,
            reviewedAt: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
            sourceDiagnosisRegistry: {
              id: 'dx-1',
              displayLabel: 'Subarachnoid Hemorrhage',
              canonicalName: 'subarachnoid hemorrhage',
            },
            targetDiagnosisRegistry: {
              id: 'mimic-1',
              displayLabel: 'Migraine',
              canonicalName: 'migraine',
            },
          },
        ],
      },
    });

    const viewModel = buildEditorialWorkflowViewModel(workspace);

    assert.equal(viewModel.knowledge.blockers.length, 1);
    assert.equal(viewModel.diagnosticReasoning.diagnosticComparisons.length, 1);
    assert.match(viewModel.reasoning.verdict, /1 diagnostic comparison/);
    assert.equal(viewModel.publish.tone, 'danger');
  });

  it('keeps content section boards separate', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.deepEqual(
      viewModel.content.boards.map((board) => board.id),
      ['education', 'scoringSystems', 'mnemonics', 'recallPrompts'],
    );
  });

  it('populates Content workflow from education snapshots and reasoning layers', () => {
    const viewModel = buildEditorialWorkflowViewModel(contentWorkspace());

    assert.equal(viewModel.content.education.sections.length, 1);
    assert.equal(
      viewModel.content.scoringSystems.scoringSystems[0]?.name,
      'Wells',
    );
    assert.equal(viewModel.content.mnemonics.mnemonics[0]?.mnemonic, 'WELLS');
    assert.equal(viewModel.content.recallPrompts.recallPrompts.length, 2);
    assert.equal(viewModel.content.boards.length, 4);
  });

  it('prioritizes Content verdicts by teaching risk before content counts', () => {
    const withUnsupportedClaim = buildEditorialWorkflowViewModel(
      contentWorkspace({
        unsupportedClaimsBySection: [
          {
            sectionId: 'differentials',
            sectionType: 'differentials',
            claimId: 'claim-1',
            claimText: 'Unsupported education claim.',
            severity: 'blocker',
            artifactId: 'education-1',
            evidenceIds: [],
            repairTarget: 'differentials',
            sourceType: 'education',
            createdAt: '2026-01-01T00:00:00.000Z',
            repairableAutomatically: true,
            blocksPublication: true,
          },
        ],
      }),
    );
    const withMissingReasoning = buildEditorialWorkflowViewModel(
      contentWorkspace({
        revisions: {
          latest: contentRevision({
            scoringSystems: [],
            examPearls: [],
            recallPrompts: [],
            differentials: 'Generic education without the mimic discriminator.',
          }),
          items: [],
        },
      }),
    );

    assert.match(
      withUnsupportedClaim.content.verdict,
      /unsupported education claim/i,
    );
    assert.match(
      withMissingReasoning.content.verdict,
      /diagnostic reasoning coverage gap/i,
    );
  });

  it('feeds Content review items into the Review Queue', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      contentWorkspace({
        revisions: {
          latest: contentRevision({
            scoringSystems: [
              {
                name: 'Wells',
                explanation: 'Wells estimates PE probability.',
                criteria: ['DVT signs'],
              },
            ],
            examPearls: [],
            recallPrompts: [{ prompt: 'Define pulmonary embolism.' }],
          }),
          items: [],
        },
      }),
    );

    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) => item.targetWorkflow === 'content',
      ),
    );
    assert.ok(
      viewModel.reviewQueue.groups.some(
        (group) => group.id === 'contentCoverage',
      ),
    );
  });

  it('returns a safe empty Content model', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        availableActions: [
          {
            id: 'generate-education',
            label: 'Generate education draft',
            permission: 'editor',
            targetTab: 'education',
            enabled: true,
            disabledReason: null,
            targetEndpoint: '/api/admin/education/diagnoses/dx-1/generate',
          },
        ],
      }),
    );

    assert.equal(viewModel.content.education.sections.length, 1);
    assert.equal(viewModel.content.tone, 'warning');
    assert.match(viewModel.content.verdict, /not been authored/i);
    assert.equal(viewModel.content.education.tone, 'warning');
    assert.equal(
      viewModel.content.education.sections[0]?.status,
      'not_authored',
    );
    assert.equal(
      viewModel.content.education.generationAction?.actionId,
      'education.generate',
    );
    assert.equal(viewModel.content.scoringSystems.scoringSystems.length, 0);
    assert.equal(viewModel.content.mnemonics.mnemonics.length, 0);
    assert.equal(viewModel.content.recallPrompts.recallPrompts.length, 0);
  });

  it('groups Review Queue items with blockers before warnings', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        workspaceSummary: {
          ...baseWorkspace().workspaceSummary,
          blockers: ['Publication blocker'],
          warnings: ['Editorial warning'],
        },
        coverageGaps: [
          {
            teachingRuleId: 'rule-1',
            title: 'Missing discriminator coverage',
            missingEducation: false,
            missingCases: true,
            missingGraph: false,
            severity: 'warning',
            recommendedAction: 'Generate a discriminator case.',
            targetTab: 'cases',
          },
        ],
      }),
    );

    assert.equal(viewModel.reviewQueue.items[0]?.severity, 'blocker');
    assert.equal(viewModel.reviewQueue.items.at(-1)?.severity, 'warning');
    assert.deepEqual(
      viewModel.reviewQueue.groups.map((group) => group.id),
      ['publicationBlockers', 'coverageGaps', 'governance'],
    );
  });

  it('keeps Review Queue source attribution and deduplicates repeated signals', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      contentWorkspace({
        unsupportedClaimsBySection: [
          {
            sectionId: 'differentials',
            sectionType: 'differentials',
            claimId: 'claim-1',
            claimText: 'Unsupported education claim.',
            severity: 'blocker',
            artifactId: 'education-1',
            evidenceIds: [],
            repairTarget: 'differentials',
            sourceType: 'education',
            createdAt: '2026-01-01T00:00:00.000Z',
            repairableAutomatically: true,
            blocksPublication: true,
          },
        ],
      }),
    );
    const duplicatedClaimItems = viewModel.reviewQueue.items.filter(
      (item) =>
        item.kind === 'unsupported_claim' && item.sourceId === 'claim-1',
    );

    assert.equal(duplicatedClaimItems.length, 1);
    assert.ok(
      viewModel.reviewQueue.items.every((item) =>
        item.metadata.some((entry) => entry.startsWith('Workflow:')),
      ),
    );
  });

  it('retains actionable review metadata without changing blocker ordering', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        workspaceSummary: {
          ...baseWorkspace().workspaceSummary,
          blockers: ['Publication blocker'],
        },
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 0,
            candidates: 1,
            needsReview: 0,
            critical: 1,
          },
          items: [teachingRule('CANDIDATE')],
        },
      }),
    );
    const item = viewModel.reviewQueue.items.find(
      (candidate) => candidate.kind === 'teaching_rule',
    );

    assert.equal(viewModel.reviewQueue.items[0]?.severity, 'blocker');
    assert.equal(item?.sourceId, 'rule-review-1');
    assert.equal(item?.reviewStatus, 'CANDIDATE');
    assert.equal(item?.targetWorkflow, 'teaching');
    assert.equal(item?.targetBoard, 'teachingRules');
  });

  it('produces safe defaults for all seven workflows on an empty workspace', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.deepEqual(Object.keys(viewModel.workflows), [
      'reviewQueue',
      'overview',
      'teaching',
      'reasoning',
      'cases',
      'content',
      'publish',
    ]);
    Object.values(viewModel.workflows).forEach((workflow) => {
      assert.equal(typeof workflow.verdict, 'string');
      assert.equal(typeof workflow.detail, 'string');
      assert.ok(Array.isArray(workflow.reviewItems));
      assert.ok(Array.isArray(workflow.boards));
    });
  });

  it('includes diagnostic reasoning risks and knowledge blockers in Overview', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        workspaceSummary: {
          ...baseWorkspace().workspaceSummary,
          blockers: ['Needs senior review.'],
        },
        linkedDifferentials: [
          {
            id: 'mimic-link',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Migraine',
            canonicalName: 'migraine',
            role: 'PRIMARY_MIMIC',
            confidence: 0.8,
            sourceText: 'Common mimic',
          },
        ],
      }),
    );

    assert.match(viewModel.overview.clinicalVerdict, /Not ready|caution/i);
    assert.equal(viewModel.overview.concerns.length, 2);
    assert.ok(
      viewModel.overview.concerns.some((concern) =>
        concern.title.includes('Missing discriminator'),
      ),
    );
    assert.ok(
      viewModel.overview.concerns.some((concern) =>
        concern.detail.includes('Needs senior review'),
      ),
    );
  });

  it('includes diagnostic reasoning blockers in Publish', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        graph: {
          ...baseWorkspace().graph,
          teachingRelationships: [
            {
              id: 'relationship-1',
              sourceDiagnosisRegistryId: 'dx-1',
              targetDiagnosisRegistryId: 'mimic-1',
              relationshipType: 'DIFFERENTIAL_DISCRIMINATOR',
              teachingPurpose: 'TEACH_DISCRIMINATOR',
              discriminatorSummary: null,
              commonConfusionReason: 'Both can present with headache.',
              learnerPitfall: null,
              suggestedTeachingRuleStableKey: null,
              supportingGraphFactId: null,
              supportingDifferentialLinkId: null,
              supportingTeachingRuleId: null,
              strength: 0.9,
              status: 'ACTIVE',
              reviewedByUserId: null,
              reviewedAt: null,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
              sourceDiagnosisRegistry: {
                id: 'dx-1',
                displayLabel: 'Subarachnoid Hemorrhage',
                canonicalName: 'subarachnoid hemorrhage',
              },
              targetDiagnosisRegistry: {
                id: 'mimic-1',
                displayLabel: 'Migraine',
                canonicalName: 'migraine',
              },
            },
          ],
        },
      }),
    );

    const diagnosticReasoning = viewModel.publish.checklist.find(
      (item) => item.id === 'diagnostic-reasoning',
    );

    assert.equal(diagnosticReasoning?.status, 'blocked');
    assert.equal(
      viewModel.publish.blocked.includes(diagnosticReasoning!),
      true,
    );
  });

  it('includes already-passing publish checks and handles empty workspace safely', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.ok(viewModel.publish.passing.length > 0);
    assert.ok(
      viewModel.publish.checklist.some((item) => item.status === 'passing'),
    );
    assert.equal(viewModel.reviewQueue.items.length, 0);
    assert.equal(viewModel.overview.standing.length, 5);
  });

  it('exposes Teaching curriculum coverage and teaching rules', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        coverageMatrix: [
          {
            teachingRuleId: 'rule-1',
            stableKey: 'rule-1',
            title: 'Thunderclap headache discriminator',
            category: 'differential_concept',
            importance: 'critical',
            ruleStatus: 'ACTIVE',
            educationCoverage: 'covered',
            caseCoverage: 'missing',
            graphCoverage: 'covered',
            fullCoverageStatus: 'partial',
            recommendedAction: 'Add a case that teaches the discriminator.',
          },
        ],
        coverageGaps: [
          {
            teachingRuleId: 'rule-1',
            title: 'Thunderclap headache discriminator',
            missingEducation: false,
            missingCases: true,
            missingGraph: false,
            severity: 'warning',
            recommendedAction: 'Add a case that teaches the discriminator.',
            targetTab: 'cases',
          },
        ],
        teachingRules: {
          summary: {
            total: 1,
            active: 1,
            approved: 0,
            candidates: 0,
            needsReview: 0,
            critical: 1,
          },
          items: [
            {
              id: 'rule-1',
              diagnosisRegistryId: 'dx-1',
              currentRevisionId: 'rule-revision-1',
              currentRevisionNumber: 1,
              materialHash: 'rule-material-hash',
              legacyUnrevisioned: false,
              stableKey: 'rule-1',
              title: 'Thunderclap headache discriminator',
              category: 'differential_concept',
              importance: 'critical',
              rationale: 'Separates SAH from migraine.',
              acceptableManifestations: null,
              requiredDifferentials: null,
              expectedEvidence: null,
              difficultyHints: null,
              generationMetadata: null,
              reasoningQualityWarnings: [],
              avoidTooEarly: true,
              appliesToEducation: true,
              appliesToCaseGeneration: true,
              appliesToGraph: true,
              status: 'ACTIVE',
              source: 'EDITOR_CREATED',
              version: 1,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      }),
    );

    assert.equal(viewModel.teaching.curriculumCoverage.goals.length, 1);
    assert.equal(
      viewModel.teaching.curriculumCoverage.missingCaseSupportCount,
      1,
    );
    assert.equal(viewModel.teaching.teachingRules.activeRules.length, 1);
    assert.equal(
      viewModel.teaching.teachingRules.activeRules[0]?.currentRevisionId,
      'rule-revision-1',
    );
    assert.equal(viewModel.teaching.teachingRules.activeRules[0]?.version, 1);
    assert.equal(
      viewModel.teaching.teachingRules.activeRules[0]?.raw.currentRevisionId,
      'rule-revision-1',
    );
    assert.equal(
      viewModel.teaching.teachingRules.activeRules[0]
        ?.supportsDiagnosticDiscrimination,
      true,
    );
  });

  it('keeps Teaching Plan ready while downstream curriculum and case authoring remain scoped', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: true,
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
              requiredObligations: [],
              satisfiedObligations: [],
              unsatisfiedObligations: [],
              authoritativeRuleIds: ['rule-1'],
              advisoryWarnings: [],
              blockers: [],
            },
            warnings: ['Difficulty band is not assigned'],
          },
          scaffold: {
            ready: true,
            stage: 'SCAFFOLD_READY',
            warnings: ['Difficulty band is not assigned'],
            summary: 'Scaffold ready.',
          },
          educationGeneration: {
            ready: true,
            stage: 'EDUCATION_GENERATION_READY',
            summary: 'Education generation ready.',
          },
          caseGeneration: {
            ready: false,
            stage: 'CASE_GENERATION_READY',
            blockers: ['Diagnosis must be marked generatable'],
            summary: 'Case generation blocked.',
          },
        }),
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 1,
            candidates: 0,
            needsReview: 0,
            critical: 1,
          },
          items: [teachingRule('APPROVED')],
        },
        coverageGaps: [
          {
            teachingRuleId: 'rule-review-1',
            title: 'Required distinction lacks case coverage',
            missingEducation: false,
            missingCases: true,
            missingGraph: false,
            severity: 'warning',
            recommendedAction: 'Create a case exercising the distinction.',
            targetTab: 'cases',
          },
        ],
      }),
    );

    assert.match(viewModel.teaching.verdict, /Teaching Plan is ready/);
    assert.doesNotMatch(viewModel.teaching.verdict, /reviewable, but coverage/);
    assert.equal(viewModel.teaching.tone, 'success');
    assert.equal(viewModel.teaching.teachingPlan.summary.teachingPlan, 'ready');
    assert.equal(viewModel.teaching.teachingPlan.summary.caseAuthoring, 'Blocked');
    assert.equal(
      viewModel.teaching.teachingPlan.nextAction.label,
      'Begin Education authoring',
    );
  });

  it('deduplicates repeated coverage queue items without merging teaching rule review', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        coverageGaps: [
          {
            teachingRuleId: 'rule-review-1',
            title: 'Required distinction lacks case coverage',
            missingEducation: false,
            missingCases: true,
            missingGraph: false,
            severity: 'warning',
            recommendedAction: 'Create a case exercising the distinction.',
            targetTab: 'cases',
          },
          {
            teachingRuleId: 'rule-review-1',
            title: 'Required distinction lacks case coverage',
            missingEducation: false,
            missingCases: true,
            missingGraph: false,
            severity: 'warning',
            recommendedAction: 'Create a case exercising the distinction.',
            targetTab: 'cases',
          },
        ],
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 0,
            candidates: 0,
            needsReview: 1,
            critical: 1,
          },
          items: [teachingRule('NEEDS_REVIEW')],
        },
      }),
    );

    assert.equal(
      viewModel.reviewQueue.items.filter((item) => item.kind === 'coverage_gap')
        .length,
      1,
    );
    assert.equal(
      viewModel.reviewQueue.items.filter((item) => item.kind === 'teaching_rule')
        .length,
      1,
    );
  });

  it('exposes missing Editorial Brief as the first Teaching board with generation action', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            missing: ['Editorial Brief missing'],
            summary: 'Editorial Brief missing.',
            nextAction: 'Generate Editorial Brief',
          },
        }),
        availableActions: [
          {
            id: 'generate-editorial-brief',
            label: 'Generate Editorial Brief',
            targetTab: 'editorial-brief',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    assert.equal(viewModel.teaching.boards[0]?.id, 'editorialBrief');
    assert.equal(viewModel.teaching.editorialBrief.exists, false);
    assert.equal(
      viewModel.teaching.editorialBrief.generationAction?.actionId,
      'editorialBrief.generate',
    );
    assert.equal(
      viewModel.teaching.editorialBrief.generationAction?.label,
      'Generate learning priorities',
    );
    assert.equal(
      viewModel.teaching.editorialBrief.generationAction?.enabled,
      true,
    );
    assert.equal(
      viewModel.teaching.presentation.primaryAction.kind,
      'prepare-learning-priorities',
    );
    assert.equal(
      viewModel.teaching.presentation.primaryAction.label,
      'Prepare learning priorities',
    );
    assert.deepEqual(
      viewModel.teaching.editorialBrief.scaffoldReadiness.missing,
      ['Editorial Brief missing'],
    );
    assert.equal(
      viewModel.content.education.generationAction,
      null,
    );
  });

  it('keeps population Brief generation candidate-first and does not project readiness', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        diagnosis: {
          ...baseWorkspace().diagnosis,
          id: '042c4a0c-e767-438c-9ac6-0b399c11d058',
          displayLabel: 'Mesenteric adenitis',
          canonicalName: 'mesenteric adenitis',
        },
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            missing: ['Editorial Brief missing'],
            summary: 'Editorial Brief missing.',
            nextAction: 'Generate Editorial Brief',
          },
          educationGeneration: {
            ready: false,
            stage: 'EDUCATION_GENERATION_READY',
            blockers: ['Approved Editorial Brief is required'],
            summary: 'Education generation blocked.',
          },
          caseGeneration: {
            ready: false,
            stage: 'CASE_GENERATION_READY',
            blockers: ['Approved Editorial Brief is required'],
            summary: 'Case generation blocked.',
          },
        }),
        availableActions: [
          {
            id: 'generate-editorial-brief',
            label: 'Generate Editorial Brief',
            targetTab: 'editorial-brief',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    assert.equal(viewModel.teaching.presentation.mode, 'POPULATION');
    assert.equal(viewModel.teaching.presentation.population.title, 'Build Teaching Plan');
    assert.equal(viewModel.teaching.teachingPlan.learningPriorities.status, 'Not started');
    assert.equal(
      viewModel.teaching.editorialBrief.generationAction?.actionId,
      'editorialBrief.generate',
    );
    assert.equal(
      viewModel.teaching.editorialBrief.generationAction?.label,
      'Generate learning priorities',
    );
    assert.equal(viewModel.teaching.editorialBrief.scaffoldReadiness.ready, false);
    assert.equal(viewModel.teaching.teachingRules.generationAction, null);
    assert.equal(viewModel.content.education.generationAction, null);
    assert.equal(viewModel.teaching.teachingPlan.authoring.education.status, 'Blocked');
    assert.equal(viewModel.teaching.teachingPlan.authoring.cases.status, 'Blocked');
  });

  it('transitions Brief candidate presence to review instead of duplicate generation', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({ status: null, version: null }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            diagnosisRegistryId: '042c4a0c-e767-438c-9ac6-0b399c11d058',
            proposedBrief: editorialBriefCandidateProposal({
              targetDiagnosis: 'Mesenteric adenitis',
              educationalScope:
                'Recognize benign mesenteric adenitis without missing surgical abdomen.',
              coreClinicalPattern:
                'RLQ abdominal pain after viral prodrome with a well-appearing child.',
              learningGoals: [
                'Separate mesenteric adenitis from appendicitis using trajectory and exam.',
              ],
              importantMimics: mesentericAdenitisMimicProposals(),
            }),
          }),
        ]),
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            missing: ['Editorial Brief missing'],
            summary: 'Editorial Brief missing.',
          },
          educationGeneration: {
            ready: false,
            stage: 'EDUCATION_GENERATION_READY',
            blockers: ['Approved Editorial Brief is required'],
            summary: 'Education generation blocked.',
          },
          caseGeneration: {
            ready: false,
            stage: 'CASE_GENERATION_READY',
            blockers: ['Approved Editorial Brief is required'],
            summary: 'Case generation blocked.',
          },
        }),
        availableActions: [
          {
            id: 'generate-editorial-brief',
            label: 'Generate Editorial Brief',
            targetTab: 'editorial-brief',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    const candidate = viewModel.teaching.editorialBrief.candidates[0];

    assert.equal(
      viewModel.teaching.presentation.primaryAction.kind,
      'review-learning-priorities',
    );
    assert.equal(
      viewModel.teaching.presentation.primaryAction.label,
      'Review learning priorities',
    );
    assert.equal(
      viewModel.teaching.presentation.population.stages.find(
        (stage) => stage.id === 'clinicalReview',
      )?.detail,
      'Candidate learning priorities require clinical review.',
    );
    assert.equal(viewModel.teaching.editorialBrief.generationAction, null);
    assert.equal(viewModel.teaching.editorialBrief.exists, false);
    assert.equal(viewModel.teaching.editorialBrief.scaffoldReadiness.ready, false);
    assert.equal(viewModel.teaching.teachingRules.generationAction, null);
    assert.equal(viewModel.content.education.generationAction, null);
    assert.equal(viewModel.teaching.teachingPlan.authoring.education.status, 'Blocked');
    assert.equal(viewModel.teaching.teachingPlan.authoring.cases.status, 'Blocked');
    assert.equal(candidate?.proposal.educationalScope, 'Recognize benign mesenteric adenitis without missing surgical abdomen.');
    assert.equal(candidate?.proposal.coreClinicalPattern, 'RLQ abdominal pain after viral prodrome with a well-appearing child.');
    assert.deepEqual(candidate?.proposal.learningGoals, [
      'Separate mesenteric adenitis from appendicitis using trajectory and exam.',
    ]);
    assert.deepEqual(candidate?.proposal.importantMimics.map((mimic) => ({
      label: mimic.proposedName,
      status: mimic.identityStatus,
      source: mimic.resolutionSource,
      resolved: mimic.resolvedLabel,
    })), [
      {
        label: 'Appendicitis',
        status: 'RESOLVED',
        source: 'automatic',
        resolved: 'Appendicitis',
      },
      {
        label: 'Gastroenteritis',
        status: 'UNRESOLVED',
        source: 'unresolved',
        resolved: null,
      },
      {
        label: 'Intestinal obstruction',
        status: 'UNRESOLVED',
        source: 'unresolved',
        resolved: null,
      },
    ]);
    assert.equal(viewModel.teaching.teachingPlan.requiredDistinctions.length, 0);
    assert.deepEqual(candidate?.actionIds, [
      'editorialBriefCandidate.accept',
      'editorialBriefCandidate.requestChanges',
      'editorialBriefCandidate.reject',
    ]);
  });

  it('keeps candidate review, apply, and approval as separate population states', () => {
    const acceptedCandidate = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({ status: null, version: null }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationAllowed: true,
            acceptedAt: '2026-01-02T00:00:00.000Z',
          }),
        ]),
      }),
    );

    assert.equal(
      acceptedCandidate.teaching.presentation.primaryAction.kind,
      'apply-learning-priorities',
    );
    assert.equal(
      acceptedCandidate.teaching.presentation.primaryAction.label,
      'Apply learning priorities',
    );
    assert.deepEqual(
      acceptedCandidate.teaching.editorialBrief.candidates[0]?.actionIds,
      ['editorialBriefCandidate.apply'],
    );
    assert.equal(acceptedCandidate.teaching.editorialBrief.exists, false);

    const appliedUnapproved = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'NEEDS_REVIEW',
          version: 1,
          activeForGeneration: false,
        }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationStatus: 'SUCCESS',
            applicationAllowed: false,
            appliedAt: '2026-01-03T00:00:00.000Z',
            resultingBriefId: 'brief-1',
            resultingBriefVersion: 1,
          }),
        ]),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: false,
            brief: {
              present: true,
              authoritative: false,
              id: 'brief-1',
              version: 1,
              materialHash: 'brief-hash',
              approvalBasis: 'MISSING',
              blockers: [briefAuthorityBlocker()],
            },
            blockers: [briefAuthorityBlocker()],
          },
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            blockers: ['Editorial Brief is not exact-approved'],
          },
        }),
      }),
    );

    assert.equal(
      appliedUnapproved.teaching.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Awaiting approval',
    );
    assert.equal(
      appliedUnapproved.teaching.presentation.primaryAction.kind,
      'approve-learning-priorities',
    );
    assert.deepEqual(appliedUnapproved.teaching.editorialBrief.reviewActions, [
      'editorialBrief.reviewApprove',
      'editorialBrief.requestChanges',
      'editorialBrief.reviewReject',
    ]);
    assert.equal(appliedUnapproved.teaching.editorialBrief.scaffoldReadiness.ready, false);
    assert.equal(appliedUnapproved.teaching.teachingRules.generationAction, null);

    const approved = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 2,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            brief: {
              present: true,
              authoritative: true,
              id: 'brief-2',
              version: 2,
              materialHash: 'brief-hash-2',
              approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
              blockers: [],
            },
          },
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            nextAction: 'Generate Teaching Rule Candidates',
          },
        }),
        availableActions: [
          {
            id: 'generate-teaching-rule-candidates',
            label: 'Generate Teaching Rule Candidates',
            targetTab: 'teaching-rules',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    assert.equal(
      approved.teaching.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Approved',
    );
    assert.equal(
      approved.teaching.presentation.population.stages.find(
        (stage) => stage.id === 'clinicalTeachingPoints',
      )?.status,
      'Not prepared',
    );
    assert.equal(
      approved.teaching.presentation.primaryAction.kind,
      'prepare-clinical-teaching-points',
    );
    assert.equal(
      approved.teaching.teachingRules.generationAction?.actionId,
      'teachingRule.generateCandidates',
    );
  });

  it('suppresses Brief generation when an authoritative Brief exists', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: true,
            brief: {
              present: true,
              authoritative: true,
              id: 'brief-1',
              version: 3,
              materialHash: 'brief-hash',
              approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
              blockers: [],
            },
          },
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            nextAction: 'Generate Teaching Rule Candidates',
          },
        }),
        availableActions: [
          {
            id: 'generate-editorial-brief',
            label: 'Generate Editorial Brief',
            targetTab: 'editorial-brief',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    assert.equal(viewModel.teaching.editorialBrief.generationAction, null);
    assert.notEqual(
      viewModel.teaching.presentation.primaryAction.kind,
      'prepare-learning-priorities',
    );
  });

  it('queues NEEDS_REVIEW Editorial Brief and blocks Teaching Rule generation with exact reason', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'NEEDS_REVIEW',
          version: 2,
          summary:
            'Teach abrupt thunderclap onset and migraine mimic separation.',
          learningGoals: ['Separate SAH from migraine.'],
          requiredMimicIds: ['migraine'],
          requiredPitfalls: ['Do not anchor on benign headache.'],
          caseGenerationGuidance: ['Keep migraine plausible until late clues.'],
        }),
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            blockers: ['Editorial Brief not approved'],
            summary:
              'Editorial Brief must be approved before Teaching Rule generation.',
            nextAction: 'Review Editorial Brief',
          },
        }),
        availableActions: [
          {
            id: 'generate-teaching-rule-candidates',
            label: 'Generate teaching rule candidates',
            targetTab: 'teaching-rules',
            enabled: false,
            disabledReason: 'Editorial Brief must be approved first.',
          },
        ],
      }),
    );

    assert.equal(viewModel.teaching.editorialBrief.needsReview, true);
    assert.deepEqual(viewModel.teaching.editorialBrief.reviewActions, [
      'editorialBrief.reviewApprove',
      'editorialBrief.requestChanges',
      'editorialBrief.reviewReject',
    ]);
    assert.equal(
      viewModel.teaching.teachingRules.generationAction?.enabled,
      false,
    );
    assert.match(
      viewModel.teaching.teachingRules.generationBlockedReason ?? '',
      /approved before Teaching Rule generation/,
    );
    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) =>
          item.kind === 'editorial_brief' &&
          item.targetWorkflow === 'teaching' &&
          item.targetBoard === 'editorialBrief',
      ),
    );
  });

  it('represents active Editorial Brief and backend-enabled Teaching Rule generation', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
          summary: 'Use thunderclap onset and meningismus as anchors.',
          educationGuidance: [
            'Explain why normal early CT may not end workup.',
          ],
        }),
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            missing: ['Insufficient approved Teaching Rules'],
            summary:
              'Editorial Brief active; approved Teaching Rules are insufficient.',
            nextAction: 'Generate Teaching Rule Candidates',
          },
        }),
        availableActions: [
          {
            id: 'generate-teaching-rule-candidates',
            label: 'Generate teaching rule candidates',
            targetTab: 'teaching-rules',
            enabled: true,
            disabledReason: null,
          },
        ],
      }),
    );

    assert.equal(viewModel.teaching.editorialBrief.activeForGeneration, true);
    assert.equal(viewModel.teaching.editorialBrief.tone, 'success');
    assert.equal(
      viewModel.teaching.teachingRules.generationAction?.enabled,
      true,
    );
    assert.equal(
      viewModel.teaching.teachingRules.generationBlockedReason,
      null,
    );
  });

  it('presents registry-only diagnoses in Population mode with Teaching Plan first', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(viewModel.teaching.label, 'Build Teaching Plan');
    assert.equal(viewModel.presentation.navigation[0]?.id, 'teaching');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'identity',
      )?.status,
      'Established',
    );
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Not prepared',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Prepare learning priorities',
    );
    assert.equal(
      viewModel.presentation.population.downstream.find(
        (item) => item.id === 'curriculum',
      )?.status,
      'Not applicable yet',
    );
  });

  it('keeps candidate Editorial Brief material in Population review state', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({ reviewStatus: 'PENDING_REVIEW' }),
        ]),
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Prepared for review',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Review learning priorities',
    );
  });

  it('treats applied but non-authoritative Brief material as review work', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            brief: {
              present: true,
              authoritative: false,
              id: 'brief-1',
              version: 3,
              materialHash: 'brief-hash',
              approvalBasis: 'STATUS_ONLY',
              blockers: [],
            },
          },
        }),
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Needs clinical review',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Approve current learning priorities',
    );
  });

  it('does not let authoritative Brief alone unlock maintenance mode', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            brief: {
              present: true,
              authoritative: true,
              id: 'brief-1',
              version: 3,
              materialHash: 'brief-hash',
              approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
              blockers: [],
            },
          },
        }),
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'clinicalTeachingPoints',
      )?.status,
      'Not prepared',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Prepare clinical teaching points',
    );
  });

  it('surfaces candidate Teaching Rules as Population review work', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            brief: {
              present: true,
              authoritative: true,
              id: 'brief-1',
              version: 3,
              materialHash: 'brief-hash',
              approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
              blockers: [],
            },
          },
        }),
        teachingRules: {
          summary: {
            total: 2,
            active: 0,
            approved: 0,
            candidates: 2,
            needsReview: 0,
            critical: 2,
          },
          items: [teachingRule('CANDIDATE'), teachingRule('CANDIDATE')],
        },
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'clinicalTeachingPoints',
      )?.status,
      'Candidate teaching points prepared',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Review clinical teaching points',
    );
  });

  it('prioritizes unsatisfied required distinctions before downstream authoring', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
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
              requiredObligations: [
                {
                  key: 'mimic-migraine',
                  source: 'editorial_brief.requiredMimicIds',
                  artifactType: 'DiagnosisRegistry',
                  artifactId: 'mimic-1',
                  index: 0,
                  reason: 'No authoritative teaching rule covers Migraine.',
                },
              ],
              satisfiedObligations: [],
              unsatisfiedObligations: [
                {
                  key: 'mimic-migraine',
                  source: 'editorial_brief.requiredMimicIds',
                  artifactType: 'DiagnosisRegistry',
                  artifactId: 'mimic-1',
                  index: 0,
                  reason: 'No authoritative teaching rule covers Migraine.',
                },
              ],
              authoritativeRuleIds: ['rule-review-1'],
              advisoryWarnings: [],
              blockers: [
                {
                  code: 'REQUIRED_MIMIC_NOT_COVERED',
                  artifactType: 'DiagnosisRegistry',
                  artifactId: 'mimic-1',
                  reason: 'Required mimic Migraine is not covered.',
                },
              ],
            },
          },
        }),
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 1,
            candidates: 0,
            needsReview: 0,
            critical: 1,
          },
          items: [teachingRule('APPROVED')],
        },
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'clinicalReview',
      )?.status,
      'Blocking issue',
    );
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Add required clinical distinction',
    );
  });

  it('enters Maintenance mode only after scaffold readiness is established', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
          requiredMimicIds: [
            {
              diagnosisRegistryId: 'mimic-1',
              displayLabel: 'Migraine',
            },
          ],
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: true,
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
              requiredObligations: [],
              satisfiedObligations: [],
              unsatisfiedObligations: [],
              authoritativeRuleIds: ['rule-review-1'],
              advisoryWarnings: [],
              blockers: [],
            },
          },
          scaffold: {
            ready: true,
            stage: 'SCAFFOLD_READY',
            summary: 'Scaffold ready.',
          },
        }),
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 1,
            candidates: 0,
            needsReview: 0,
            critical: 1,
          },
          items: [teachingRule('APPROVED')],
        },
      }),
    );

    assert.equal(viewModel.presentation.mode, 'MAINTENANCE');
    assert.equal(viewModel.teaching.label, 'Teaching Plan');
    assert.equal(viewModel.presentation.navigation[0]?.label, 'Teaching Plan');
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'authoring',
      )?.status,
      'Authoring available',
    );
  });

  it('keeps mature revision candidates secondary to governed maintenance state', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            id: 'brief-candidate-revision',
            reviewStatus: 'PENDING_REVIEW',
            baseBriefVersion: 3,
            currentBriefVersion: 3,
          }),
        ]),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: true,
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
              requiredObligations: [],
              satisfiedObligations: [],
              unsatisfiedObligations: [],
              authoritativeRuleIds: ['rule-review-1'],
              advisoryWarnings: [],
              blockers: [],
            },
          },
          scaffold: {
            ready: true,
            stage: 'SCAFFOLD_READY',
            summary: 'Scaffold ready.',
          },
        }),
        teachingRules: {
          summary: {
            total: 1,
            active: 0,
            approved: 1,
            candidates: 0,
            needsReview: 0,
            critical: 1,
          },
          items: [teachingRule('APPROVED')],
        },
      }),
    );

    assert.equal(viewModel.presentation.mode, 'MAINTENANCE');
    assert.equal(viewModel.teaching.teachingPlan.history.candidateCount, 1);
    assert.equal(
      viewModel.presentation.population.stages.find(
        (stage) => stage.id === 'learningPriorities',
      )?.status,
      'Approved',
    );
  });

  it('does not classify candidate counts alone as maintenance authority', () => {
    const candidates = Array.from({ length: 5 }, () =>
      teachingRule('CANDIDATE'),
    );
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        teachingRules: {
          summary: {
            total: candidates.length,
            active: 0,
            approved: 0,
            candidates: candidates.length,
            needsReview: 0,
            critical: candidates.length,
          },
          items: candidates,
        },
      }),
    );

    assert.equal(viewModel.presentation.mode, 'POPULATION');
    assert.equal(
      viewModel.presentation.primaryAction.label,
      'Prepare learning priorities',
    );
  });

  it('exposes governed Brief review when APPROVED material lacks exact approval', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: false,
          summary: 'Osteogenesis Imperfecta scaffold brief.',
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: false,
            brief: {
              present: true,
              authoritative: false,
              id: 'brief-oi',
              version: 3,
              materialHash: 'brief-hash-v3',
              approvalBasis: 'STATUS_ONLY',
              blockers: [
                {
                  code: 'EDITORIAL_BRIEF_EXACT_APPROVAL_MISSING',
                  artifactType: 'DiagnosisEditorialBrief',
                  artifactId: 'brief-oi',
                  reason: 'Exact current Editorial Brief approval is missing.',
                },
              ],
            },
          },
          scaffold: {
            ready: false,
            stage: 'SCAFFOLD_IN_REVIEW',
            blockers: ['Exact current Editorial Brief approval is missing.'],
            summary: 'Current Editorial Brief needs exact governed approval.',
            nextAction: 'Review Editorial Brief',
          },
        }),
      }),
    );

    assert.equal(viewModel.teaching.editorialBrief.needsReview, true);
    assert.deepEqual(viewModel.teaching.editorialBrief.reviewActions, [
      'editorialBrief.reviewApprove',
      'editorialBrief.requestChanges',
      'editorialBrief.reviewReject',
    ]);
    const item = viewModel.reviewQueue.items.find(
      (entry) => entry.kind === 'editorial_brief',
    );
    assert.ok(item);
    assert.equal(item.reviewStatus, 'APPROVED');
    assert.deepEqual(item.raw, {
      diagnosisRegistryId: 'dx-1',
      expectedVersion: 3,
      version: 3,
      authoritative: false,
      authorityBlockers: [
        {
          code: 'EDITORIAL_BRIEF_EXACT_APPROVAL_MISSING',
          artifactType: 'DiagnosisEditorialBrief',
          artifactId: 'brief-oi',
          reason: 'Exact current Editorial Brief approval is missing.',
        },
      ],
    });
  });

  it('does not request another Brief review for already authoritative material', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 3,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          authority: {
            ready: true,
            brief: {
              present: true,
              authoritative: true,
              id: 'brief-oi',
              version: 3,
              materialHash: 'brief-hash-v3',
              approvalBasis: 'EXACT_MATERIAL_APPROVE_DECISION',
              blockers: [],
            },
          },
          scaffold: {
            ready: true,
            stage: 'SCAFFOLD_READY',
            summary: 'Scaffold is ready.',
            nextAction: null,
          },
        }),
      }),
    );

    assert.equal(viewModel.teaching.editorialBrief.needsReview, false);
    assert.deepEqual(viewModel.teaching.editorialBrief.reviewActions, []);
    assert.equal(
      viewModel.reviewQueue.items.some(
        (item) => item.kind === 'editorial_brief',
      ),
      false,
    );
  });

  it('surfaces SCAFFOLD_READY from backend readiness without inventing readiness', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 4,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          scaffold: {
            ready: true,
            stage: 'SCAFFOLD_READY',
            summary: 'Scaffold is ready for downstream generation.',
            nextAction: null,
          },
        }),
        teachingRules: {
          summary: {
            total: 2,
            active: 2,
            approved: 0,
            candidates: 0,
            needsReview: 0,
            critical: 2,
          },
          items: [teachingRule('ACTIVE'), teachingRule('ACTIVE')],
        },
      }),
    );

    assert.equal(
      viewModel.teaching.editorialBrief.scaffoldReadiness.ready,
      true,
    );
    assert.equal(
      viewModel.teaching.editorialBrief.scaffoldReadiness.status,
      'SCAFFOLD_READY',
    );
  });

  it('keeps Teaching safe when coverage is missing', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.equal(viewModel.teaching.curriculumCoverage.goals.length, 0);
    assert.match(
      viewModel.teaching.curriculumCoverage.verdict,
      /not been realized yet/,
    );
    assert.equal(viewModel.teaching.teachingRules.authoritativeCount, 0);
    assert.equal(viewModel.teaching.teachingRules.activeRules.length, 0);
  });

  it('exposes Reasoning diagnostic, evidence, differential, and path boards', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        linkedDifferentials: [
          {
            id: 'mimic-link',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Migraine',
            canonicalName: 'migraine',
            role: 'PRIMARY_MIMIC',
            confidence: 0.8,
            sourceText: 'Both can present with headache.',
          },
        ],
        reasoningPaths: [
          {
            id: 'path-1',
            diagnosisRegistryId: 'dx-1',
            diagnosisName: 'Subarachnoid Hemorrhage',
            normalizedKey: 'subarachnoid-hemorrhage-headache',
            title: 'Headache discriminator path',
            status: 'ACTIVE',
            reasoningGoal: 'DIFFERENTIAL_DISCRIMINATION',
            primaryDifferentialIds: ['mimic-1'],
            supportingTeachingRelationshipIds: [],
            supportingEvidenceRelationshipIds: [],
            discriminatorEvidenceNodeIds: [],
            escalationEvidenceNodeIds: [],
            contradictoryEvidenceNodeIds: [],
            requiredTeachingPoints: ['Thunderclap onset is the anchor.'],
            forbiddenEvidencePatterns: [],
            recommendedClueDistribution: {},
            generationPurpose: 'CASE_GENERATION',
            readinessScore: 0.8,
            readinessTier: 'ready',
            readinessReasons: [],
            reasoningQualityWarnings: [],
            reviewedByUser: null,
            reviewedAt: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'path-candidate',
            diagnosisRegistryId: 'dx-1',
            diagnosisName: 'Subarachnoid Hemorrhage',
            normalizedKey: 'candidate-headache-path',
            title: 'Candidate headache path',
            status: 'CANDIDATE',
            reasoningGoal: 'DIFFERENTIAL_DISCRIMINATION',
            primaryDifferentialIds: ['mimic-1'],
            supportingTeachingRelationshipIds: [],
            supportingEvidenceRelationshipIds: [],
            discriminatorEvidenceNodeIds: [],
            escalationEvidenceNodeIds: [],
            contradictoryEvidenceNodeIds: [],
            requiredTeachingPoints: ['Use onset to separate the mimic.'],
            forbiddenEvidencePatterns: [],
            recommendedClueDistribution: {},
            generationPurpose: 'CASE_GENERATION',
            readinessScore: 0.9,
            readinessTier: 'ready',
            readinessReasons: [],
            reasoningQualityWarnings: [],
            reviewedByUser: null,
            reviewedAt: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    );

    assert.equal(viewModel.reasoning.diagnosticReasoning.comparisons.length, 1);
    assert.equal(viewModel.reasoning.differentials.linkedMimics.length, 1);
    assert.equal(viewModel.reasoning.reasoningPaths.activePaths.length, 1);
    assert.equal(viewModel.reasoning.reasoningPaths.candidatePaths.length, 1);
    assert.equal(viewModel.reasoning.evidence.activeRelationships.length, 0);
  });

  it('lets Diagnostic Reasoning risks drive the Reasoning verdict before graph counts', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        linkedDifferentials: [
          {
            id: 'mimic-link',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Migraine',
            canonicalName: 'migraine',
            role: 'PRIMARY_MIMIC',
            confidence: 0.8,
            sourceText: 'Common mimic',
          },
        ],
      }),
    );

    assert.equal(viewModel.reasoning.tone, 'warning');
    assert.equal(viewModel.reasoning.differentials.weakComparisons.length, 1);
    assert.equal(viewModel.reasoning.evidence.itemCount, 0);
  });

  it('populates Cases workflow and prioritizes reasoning coverage gaps over inventory counts', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        cases: {
          summary: {
            total: 1,
            usable: 1,
            byStatus: {},
            warningCount: 0,
            blockerCount: 0,
            latest: null,
          },
          items: [
            {
              id: 'case-1',
              title: 'Generic headache case',
              editorialStatus: 'READY_TO_PUBLISH',
              difficulty: 'intermediate',
              updatedAt: '2026-01-01T00:00:00.000Z',
              qualityProjection: caseQualityProjection(),
            },
          ],
        },
        linkedDifferentials: [
          {
            id: 'mimic-link',
            diagnosisRegistryId: 'mimic-1',
            displayLabel: 'Migraine',
            canonicalName: 'migraine',
            role: 'PRIMARY_MIMIC',
            confidence: 0.8,
            sourceText: 'Common headache mimic',
          },
        ],
      }),
    );

    assert.match(viewModel.cases.verdict, /lack case support/);
    assert.equal(viewModel.cases.reasoningCoverage.gapCount, 1);
    assert.equal(viewModel.cases.diagnosticCases.cases.length, 1);
  });

  it('feeds Cases review items into the Review Queue', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        learningGoalCoverage: [
          {
            learningGoalId: 'goal-1',
            learningGoal: 'Separate SAH from migraine',
            coveredByCaseIds: [],
            uncoveredDiscriminators: ['thunderclap onset'],
            missingMimics: ['Migraine'],
            generationPriority: 'high',
            coveragePct: 0,
          },
        ],
      }),
    );

    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) =>
          item.targetWorkflow === 'cases' &&
          item.title === 'Learning goal lacks case coverage',
      ),
    );
    assert.ok(
      viewModel.reviewQueue.groups.some(
        (group) => group.id === 'caseReasoning',
      ),
    );
  });

  it('projects Clinical Case Draft packets into Cases and Review Queue', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        clinicalCaseDrafts: {
          summary: {
            total: 1,
            pendingReview: 1,
            changesRequested: 0,
            accepted: 0,
            awaitingApplication: 0,
            applied: 0,
            rejected: 0,
            blockerCount: 0,
            warningCount: 1,
            byStatus: { PENDING_REVIEW: 1 },
          },
          items: [clinicalCaseDraft()],
        },
      }),
    );

    assert.equal(viewModel.cases.diagnosticCases.cases.length, 0);
    assert.equal(
      viewModel.cases.diagnosticCases.clinicalCaseDraftPackets.length,
      1,
    );
    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) =>
          item.kind === 'clinical_case_draft' && item.sourceId === 'draft-1',
      ),
    );
    assert.ok(
      viewModel.reviewQueue.groups.some((group) => group.id === 'drafts'),
    );
  });

  it('projects Education work packets and exact governance items into Content and Publish', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        education: {
          id: 'education-1',
          status: 'review',
          version: 2,
          qualityScore: 0.8,
          sectionHealth: [],
          blockers: [],
          warnings: [],
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        educationGovernance: {
          currentRevisionId: 'education-revision-2',
          currentVersion: 2,
          publicationReadiness: {
            educationId: 'education-1',
            diagnosisRegistryId: 'dx-1',
            educationRevisionId: 'education-revision-2',
            version: 2,
            result: 'READY',
            blockers: [],
            warnings: [],
            approvalDecisionId: 'education-approval-1',
            activePublicationDecisionId: null,
            currentEducationVersion: 2,
            materialContextHash: 'hash-education',
          },
          reviewAction: {
            id: 'review-education-revision',
            label: 'Review Education revision',
            source: 'education_revision',
            severity: 'warning',
            targetTab: 'education',
            enabled: true,
            disabledReason: null,
          },
          publicationAction: {
            id: 'authorize-education-publication',
            label: 'Authorize Education publication',
            source: 'education_publication',
            severity: 'warning',
            targetTab: 'education',
            enabled: true,
            disabledReason: null,
          },
        },
        revisions: {
          latest: {
            id: 'education-revision-2',
            educationId: 'education-1',
            version: 2,
            editorialStatus: 'NEEDS_REVIEW',
            source: 'AI_ASSISTED',
            createdByUserId: 'editor-1',
            createdAt: '2026-01-01T00:00:00.000Z',
            changedSections: [],
            quality: {
              overallScore: 0.8,
              graphReadiness: 0.5,
              sectionScores: {},
              coverageScores: {},
              patternComplianceScores: {},
              warnings: [],
              blockers: [],
              sectionHealth: [],
              warningCount: 0,
              blockerCount: 0,
            },
          },
          items: [],
        },
        educationCandidates: {
          summary: {
            total: 1,
            pendingReview: 1,
            needsChanges: 0,
            accepted: 0,
            awaitingApplication: 0,
            applied: 0,
            rejected: 0,
            superseded: 0,
            actionable: 1,
            blockerCount: 0,
            warningCount: 0,
            byStatus: { PENDING_REVIEW: 1 },
          },
          groups: {
            pendingReview: [],
            needsChanges: [],
            acceptedAwaitingApplication: [],
            applied: [],
            rejected: [],
          },
          items: [
            {
              id: 'education-candidate-1',
              diagnosisRegistryId: 'dx-1',
              educationId: 'education-1',
              scope: 'WHOLE',
              section: null,
              baseEducationVersion: 2,
              baseEducationRevisionId: 'education-revision-2',
              currentEducationVersion: 2,
              stale: false,
              proposedEducation: { summary: { definition: 'Updated.' } },
              proposedSection: null,
              proposedReferences: null,
              originalSection: null,
              reviewStatus: 'PENDING_REVIEW',
              applicationStatus: 'NOT_REQUESTED',
              applicationAllowed: false,
              validationStatus: 'PASSED',
              validationSummary: {},
              validationBlockers: [],
              validationWarnings: [],
              validationMetadata: null,
              generationProvider: 'openai',
              generationModel: 'gpt-test',
              generatorVersion: 'generator-v1',
              promptVersion: 'prompt-v1',
              generatedAt: '2026-01-01T00:00:00.000Z',
              generationPurpose: 'AI_DIAGNOSIS_EDUCATION_WHOLE_GENERATION',
              inputContext: {},
              contextHash: 'hash-candidate',
              sourceArtifactIds: null,
              acceptedAt: null,
              appliedAt: null,
              resultingEducationId: null,
              resultingEducationVersion: null,
              resultingRevisionId: null,
              applicationFailureReason: null,
            },
          ],
        },
      }),
    );

    assert.equal(viewModel.content.education.candidatePackets.length, 1);
    assert.equal(
      viewModel.content.education.revisionPacket?.id,
      'education-revision-2',
    );
    assert.equal(
      viewModel.publish.educationPublicationPacket?.actionIds[0],
      'educationPublication.authorizeRevision',
    );
    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) =>
          item.kind === 'education_revision' &&
          item.sourceId === 'education-revision-2',
      ),
    );
    assert.ok(
      viewModel.reviewQueue.items.some(
        (item) =>
          item.kind === 'education_publication' &&
          item.sourceId === 'education-revision-2',
      ),
    );
  });

  it('keeps stale accepted Education candidates in the queue without Apply', () => {
    const candidate = educationCandidate({
      reviewStatus: 'ACCEPTED',
      applicationAllowed: false,
      stale: true,
      currentEducationVersion: 3,
    });
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        educationCandidates: {
          summary: educationCandidateSummary({ accepted: 1, staleAccepted: 1 }),
          groups: {
            pendingReview: [],
            needsChanges: [],
            acceptedAwaitingApplication: [candidate],
            applied: [],
            rejected: [],
          },
          items: [candidate],
        },
      }),
    );

    const item = viewModel.reviewQueue.items.find(
      (item) => item.id === 'education-candidate-stale:education-candidate-1',
    );

    assert.equal(item?.title, 'Resolve stale Education candidate');
    assert.equal(item?.reviewStatus, 'STALE_ACCEPTED');
    assert.equal(item?.severity, 'blocker');
  });

  it('does not create a false Education publication task for the standing published revision', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        education: {
          id: 'education-1',
          status: 'published',
          version: 2,
          qualityScore: 0.8,
          sectionHealth: [],
          blockers: [],
          warnings: [],
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        educationGovernance: {
          currentRevisionId: 'education-revision-2',
          currentVersion: 2,
          latestApprovedRevision: educationDecision({
            id: 'education-approval-1',
            kind: 'approval',
            educationRevisionId: 'education-revision-2',
          }),
          standingPublication: educationDecision({
            id: 'education-publication-1',
            kind: 'publication',
            educationRevisionId: 'education-revision-2',
          }),
          history: [],
          publicationReadiness: {
            educationId: 'education-1',
            diagnosisRegistryId: 'dx-1',
            educationRevisionId: 'education-revision-2',
            version: 2,
            result: 'READY',
            blockers: [],
            warnings: [],
            approvalDecisionId: 'education-approval-1',
            activePublicationDecisionId: 'education-publication-1',
            currentEducationVersion: 2,
            materialContextHash: 'hash-education',
          },
          reviewAction: null,
          publicationAction: null,
        },
        revisions: {
          latest: {
            id: 'education-revision-2',
            educationId: 'education-1',
            version: 2,
            editorialStatus: 'PUBLISHED',
            source: 'AI_ASSISTED',
            createdByUserId: 'editor-1',
            createdAt: '2026-01-01T00:00:00.000Z',
            changedSections: [],
            quality: {
              overallScore: 0.8,
              graphReadiness: 0.5,
              sectionScores: {},
              coverageScores: {},
              patternComplianceScores: {},
              warnings: [],
              blockers: [],
              sectionHealth: [],
              warningCount: 0,
              blockerCount: 0,
            },
          },
          items: [],
        },
      }),
    );

    assert.equal(
      viewModel.reviewQueue.items.some(
        (item) => item.kind === 'education_publication',
      ),
      false,
    );
    assert.deepEqual(viewModel.publish.educationPublicationPacket?.actionIds, [
      'educationPublication.withdraw',
    ]);
  });

  it('projects an Osteomalacia Editorial Brief candidate packet without authority leaks', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        diagnosis: {
          ...baseWorkspace().diagnosis,
          displayLabel: 'Osteomalacia',
          canonicalName: 'osteomalacia',
        },
        editorialBrief: editorialBrief({
          status: null,
          version: null,
          activeForGeneration: false,
          summary: null,
        }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            id: 'brief-candidate-osteo',
            proposedBrief: editorialBriefCandidateProposal({
              targetDiagnosis: 'Osteomalacia',
              educationalScope:
                'Adult mineralization failure with bone pain and proximal weakness.',
              coreClinicalPattern:
                'Bone pain, waddling gait, low vitamin D, and elevated alkaline phosphatase.',
              learningGoals: ['Understand this condition.'],
              importantMimics: [
                {
                  proposedIndex: 0,
                  proposedName: 'Osteoporosis',
                  whyConfused: 'Both can present with fragility fractures.',
                  keyDiscriminator:
                    'Osteomalacia causes mineralization pain and biochemical abnormalities.',
                  resolution: {
                    status: 'UNRESOLVED',
                    suggestions: [{ displayLabel: 'Osteoporosis' }],
                  },
                },
                {
                  proposedIndex: 1,
                  proposedName: 'Paget disease of bone',
                  whyConfused: 'Both may raise alkaline phosphatase.',
                  keyDiscriminator:
                    'Paget disease is focal remodeling; osteomalacia is diffuse mineralization failure.',
                  resolution: { status: 'AMBIGUOUS' },
                },
              ],
              keyInvestigations: [
                {
                  investigation:
                    'Calcium, phosphate, vitamin D, PTH, and alkaline phosphatase',
                  clinicalQuestion:
                    'Does the biochemical pattern support mineralization failure?',
                  role: 'SUPPORTIVE',
                  priority: 'INITIAL',
                  expectedInterpretation:
                    'Low vitamin D with phosphate and alkaline phosphatase context supports osteomalacia review.',
                  caution:
                    'Interpret biochemical context with governed evidence before promotion.',
                },
              ],
            }),
            validation: {
              status: 'PASSED',
              summary: { status: 'PASS_WITH_WARNINGS' },
              blockers: [],
              warnings: [
                {
                  code: 'generic_learning_goal_shell',
                  severity: 'warning',
                  domain: 'LEARNING_GOALS',
                  message: 'A learning goal appears generic.',
                  affectedPaths: ['learningGoals.0'],
                  remediation: 'Make the goal diagnosis-specific.',
                },
                {
                  code: 'possible_alp_contradiction',
                  severity: 'warning',
                  domain: 'INTERNAL_CONSISTENCY',
                  message:
                    'Alkaline phosphatase is described with opposing directional language.',
                  affectedPaths: ['highValueFindings.1'],
                  remediation:
                    'Review the conflicting statements before acceptance.',
                },
              ],
              blockerCount: 0,
              warningCount: 2,
              metadata: null,
              passed: true,
            },
          }),
        ]),
      }),
    );
    const board = viewModel.teaching.editorialBrief;
    const candidate = board.candidates[0];

    assert.equal(board.exists, false);
    assert.equal(candidate?.status.review, 'PENDING_REVIEW');
    assert.deepEqual(candidate?.actionIds, [
      'editorialBriefCandidate.accept',
      'editorialBriefCandidate.requestChanges',
      'editorialBriefCandidate.reject',
    ]);
    assert.equal(candidate?.mimicSummary.proposed, 2);
    assert.equal(candidate?.mimicSummary.unresolved, 2);
    assert.equal(candidate?.mimicSummary.ambiguous, 1);
    assert.match(candidate?.validation.findings[0]?.message ?? '', /generic/i);
    assert.match(candidate?.validation.findings[1]?.message ?? '', /alkaline/i);
    assert.equal(candidate?.status.automatedAssessment, 'PASS WITH WARNINGS');
    assert.equal(candidate?.validation.status, 'PASS WITH WARNINGS');
    assert.equal(candidate?.proposal.highValueFindings.length, 1);
    assert.match(candidate?.proposal.highValueFindings[0] ?? '', /Finding/);
    assert.match(candidate?.proposal.highValueFindings[0] ?? '', /Role:/);
    assert.match(
      candidate?.proposal.highValueFindings[0] ?? '',
      /Why it matters:/,
    );
    assert.match(candidate?.proposal.investigations[0] ?? '', /vitamin D/i);
    assert.match(candidate?.proposal.investigations[0] ?? '', /Question:/);
    assert.match(
      candidate?.proposal.investigations[0] ?? '',
      /Priority: INITIAL/,
    );
    assert.equal(candidate?.proposal.managementAnchors.length, 1);
    assert.match(candidate?.proposal.managementAnchors[0] ?? '', /Reason:/);
    assert.match(candidate?.proposal.managementAnchors[0] ?? '', /Scope:/);
    assert.equal(candidate?.proposal.pitfalls.length, 1);
    assert.match(candidate?.proposal.pitfalls[0] ?? '', /Correction:/);
    assert.equal(
      viewModel.reviewQueue.items.some(
        (item) => item.kind === 'editorial_brief_candidate',
      ),
      true,
    );
    assert.equal(
      candidate?.proposal.importantMimics.some(
        (mimic) => mimic.identityStatus === 'RESOLVED',
      ),
      false,
    );
  });

  it('keeps zero Editorial Brief candidate sections as truthful empty projections', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({ status: null, version: null }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            proposedBrief: editorialBriefCandidateProposal({
              highValueFindings: [],
              keyInvestigations: [],
              managementAnchors: [],
              pitfalls: [],
            }),
          }),
        ]),
      }),
    );
    const candidate = viewModel.teaching.editorialBrief.candidates[0];

    assert.deepEqual(candidate?.proposal.highValueFindings, []);
    assert.deepEqual(candidate?.proposal.investigations, []);
    assert.deepEqual(candidate?.proposal.managementAnchors, []);
    assert.deepEqual(candidate?.proposal.pitfalls, []);
  });

  it('preserves OI-like mimic proposal text without claiming graph authority', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        diagnosis: {
          ...baseWorkspace().diagnosis,
          displayLabel: 'Osteogenesis Imperfecta',
          canonicalName: 'osteogenesis imperfecta',
        },
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            proposedBrief: editorialBriefCandidateProposal({
              targetDiagnosis: 'Osteogenesis Imperfecta',
              importantMimics: [
                {
                  proposedName: 'Non-accidental injury',
                  whyConfused:
                    'Both can present with fractures in different stages of healing.',
                  keyDiscriminator:
                    'OI adds blue sclerae, family history, dentinogenesis imperfecta, or low-trauma fracture pattern.',
                  resolution: { status: 'UNRESOLVED' },
                },
                {
                  proposedName: 'Hypophosphatasia',
                  whyConfused: 'Both may cause recurrent fractures.',
                  keyDiscriminator:
                    'Hypophosphatasia has low alkaline phosphatase.',
                  resolution: {
                    status: 'RESOLVED',
                    diagnosisRegistryId: 'hypophosphatasia',
                    displayLabel: 'Hypophosphatasia',
                    matchType: 'display_label',
                    confidence: 0.98,
                  },
                },
              ],
            }),
          }),
        ]),
      }),
    );
    const candidate = viewModel.teaching.editorialBrief.candidates[0];

    assert.equal(candidate?.mimicSummary.proposed, 2);
    assert.equal(candidate?.mimicSummary.resolved, 1);
    assert.match(
      candidate?.proposal.importantMimics[0]?.whyConfused ?? '',
      /fractures/i,
    );
    assert.equal(
      candidate?.proposal.importantMimics[1]?.resolvedLabel,
      'Hypophosphatasia',
    );
    assert.equal(
      candidate?.proposal.importantMimics[1]?.identityStatus,
      'RESOLVED',
    );
    assert.notEqual(
      candidate?.proposal.importantMimics[1]?.identityStatus,
      'APPROVED' as never,
    );
  });

  it('projects unresolved, Registry Candidate, and resolved mimic presentation states without losing source reasoning', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            proposedBrief: editorialBriefCandidateProposal({
              importantMimics: [
                {
                  proposedName: 'Unresolved mimic',
                  whyConfused: 'Shares the presenting clinical pattern.',
                  keyDiscriminator: 'A discriminating laboratory result.',
                  resolution: { status: 'UNRESOLVED' },
                },
                {
                  proposedName: 'Candidate mimic',
                  whyConfused: 'Shares an early symptom cluster.',
                  keyDiscriminator: 'Has a distinct imaging pattern.',
                  registryCandidateId: 'registry-candidate-1',
                  resolution: { status: 'UNRESOLVED' },
                },
                {
                  proposedName: 'Resolved mimic',
                  whyConfused: 'Shares a diagnostic pitfall.',
                  keyDiscriminator: 'Has a different exposure history.',
                  registryCandidateId: 'registry-candidate-2',
                  resolution: {
                    status: 'RESOLVED',
                    diagnosisRegistryId: 'registry-resolved-1',
                    displayLabel: 'Resolved Registry Diagnosis',
                  },
                },
              ],
            }),
          }),
        ]),
      }),
    );
    const candidate = viewModel.teaching.editorialBrief.candidates[0];
    const [unresolved, registryCandidate, resolved] =
      candidate?.proposal.importantMimics ?? [];

    assert.equal(unresolved?.presentationState, 'UNRESOLVED');
    assert.equal(registryCandidate?.presentationState, 'REGISTRY_CANDIDATE');
    assert.equal(resolved?.presentationState, 'RESOLVED');
    assert.equal(candidate?.mimicSummary.registryCandidates, 1);
    assert.equal(candidate?.mimicSummary.resolved, 1);
    assert.equal(candidate?.mimicSummary.unresolved, 1);
    assert.equal(resolved?.resolvedLabel, 'Resolved Registry Diagnosis');
    for (const mimic of [unresolved, registryCandidate, resolved]) {
      assert.ok(mimic?.whyConfused);
      assert.ok(mimic?.keyDiscriminator);
      assert.ok(mimic?.proposedName);
    }
  });

  it('counts accepted applied reviewer-resolved mimics from effective resolution', () => {
    const viewModel = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationStatus: 'SUCCESS',
            applicationAllowed: false,
            resultingBriefId: 'brief-cp-1',
            resultingBriefVersion: 1,
            proposedBrief: editorialBriefCandidateProposal({
              importantMimics: [
                {
                  proposedName: 'Developmental Coordination Disorder',
                  whyConfused:
                    'Both can cause motor delay and gait difficulty.',
                  keyDiscriminator:
                    'Cerebral palsy has upper motor neuron signs and early brain injury context.',
                  resolution: { status: 'UNRESOLVED' },
                },
                {
                  proposedName: 'Muscular Dystrophy',
                  resolution: { status: 'UNRESOLVED' },
                },
                {
                  proposedName: 'Autism Spectrum Disorder',
                  resolution: { status: 'UNRESOLVED' },
                },
              ],
            }),
            mimicResolutionDecisions: [
              {
                id: 'resolution-1',
                proposedMimicIndex: 0,
                originalProposedDiagnosis:
                  'Developmental Coordination Disorder',
                selectedDiagnosisRegistryId: 'dcd-registry-id',
                decision: 'MANUALLY_RESOLVED',
                reviewerUserId: 'reviewer-1',
                rationale: 'Matched existing registry identity.',
                decidedAt: '2026-01-02T00:00:00.000Z',
                selectedDiagnosisRegistry: {
                  id: 'dcd-registry-id',
                  displayLabel: 'Developmental Coordination Disorder',
                  canonicalName: 'Developmental Coordination Disorder',
                },
              },
            ],
          }),
        ]),
      }),
    );
    const candidate = viewModel.teaching.editorialBrief.candidates[0];
    const reviewerResolved = candidate?.proposal.importantMimics[0];
    const unresolvedOne = candidate?.proposal.importantMimics[1];
    const unresolvedTwo = candidate?.proposal.importantMimics[2];

    assert.equal(candidate?.mimicSummary.proposed, 3);
    assert.equal(candidate?.mimicSummary.resolved, 1);
    assert.equal(candidate?.mimicSummary.unresolved, 2);
    assert.equal(reviewerResolved?.identityStatus, 'RESOLVED');
    assert.equal(reviewerResolved?.resolutionSource, 'reviewer');
    assert.equal(
      reviewerResolved?.resolvedLabel,
      'Developmental Coordination Disorder',
    );
    assert.equal(reviewerResolved?.canResolveIdentity, false);
    assert.equal(unresolvedOne?.identityStatus, 'UNRESOLVED');
    assert.equal(unresolvedOne?.canResolveIdentity, false);
    assert.equal(unresolvedTwo?.identityStatus, 'UNRESOLVED');
    assert.equal(unresolvedTwo?.canResolveIdentity, false);
    assert.deepEqual(candidate?.actionIds, []);
  });

  it('keeps candidate lifecycle states separate from governed Brief standing', () => {
    const pending = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({ status: null, version: null }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate(),
        ]),
      }),
    ).teaching.editorialBrief;
    const accepted = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({ status: null, version: null }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationAllowed: true,
          }),
        ]),
      }),
    ).teaching.editorialBrief;
    const applied = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'NEEDS_REVIEW',
          version: 2,
          activeForGeneration: false,
        }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationStatus: 'SUCCESS',
            resultingBriefVersion: 2,
            applicationAllowed: false,
          }),
        ]),
      }),
    ).teaching.editorialBrief;
    const approved = buildEditorialWorkflowViewModel(
      baseWorkspace({
        editorialBrief: editorialBrief({
          status: 'APPROVED',
          version: 2,
          activeForGeneration: true,
        }),
        scaffoldReadiness: scaffoldReadiness({
          scaffold: { stage: 'SCAFFOLD_READY', ready: true },
        }),
        editorialBriefCandidates: candidateInventory([
          editorialBriefCandidate({
            reviewStatus: 'ACCEPTED',
            applicationStatus: 'SUCCESS',
            resultingBriefVersion: 2,
            applicationAllowed: false,
          }),
        ]),
      }),
    ).teaching.editorialBrief;

    assert.deepEqual(pending.candidates[0]?.actionIds, [
      'editorialBriefCandidate.accept',
      'editorialBriefCandidate.requestChanges',
      'editorialBriefCandidate.reject',
    ]);
    assert.deepEqual(accepted.candidates[0]?.actionIds, [
      'editorialBriefCandidate.apply',
    ]);
    assert.equal(applied.candidates[0]?.status.application, 'SUCCESS');
    assert.equal(applied.status, 'NEEDS_REVIEW');
    assert.deepEqual(applied.reviewActions, [
      'editorialBrief.reviewApprove',
      'editorialBrief.requestChanges',
      'editorialBrief.reviewReject',
    ]);
    assert.equal(approved.status, 'APPROVED');
    assert.equal(approved.scaffoldReadiness.ready, true);
    assert.equal(approved.candidates[0]?.status.review, 'ACCEPTED');
  });

  it('returns a safe empty Cases model', () => {
    const viewModel = buildEditorialWorkflowViewModel(baseWorkspace());

    assert.equal(viewModel.cases.diagnosticCases.cases.length, 0);
    assert.equal(viewModel.cases.clueProgression.cases.length, 0);
    assert.equal(viewModel.cases.reasoningCoverage.rows.length, 0);
    assert.equal(viewModel.cases.discriminatorCoverage.rows.length, 0);
  });
});

function baseWorkspace(
  overrides: Partial<DiagnosisEditorialWorkspace> = {},
): DiagnosisEditorialWorkspace {
  return {
    diagnosis: {
      id: 'dx-1',
      canonicalName: 'subarachnoid hemorrhage',
      displayLabel: 'Subarachnoid Hemorrhage',
      specialty: 'Neurology',
      bodySystem: 'Nervous System',
      category: null,
      difficultyBand: null,
      aliases: [],
    },
    lifecycle: {
      curriculum: 'not_started',
      brief: 'not_started',
      education: 'not_started',
      cases: 'not_started',
      graph: 'not_started',
      ready: 'not_started',
    },
    workspaceSummary: {
      status: 'needs_review',
      overallScore: null,
      graphReadiness: null,
      educationScore: null,
      caseQualitySummary: {},
      blockers: [],
      warnings: [],
      recommendedActions: [],
    },
    readinessBreakdown: [],
    coverageMatrix: [],
    coverageGaps: [],
    teachingRules: {
      summary: {
        total: 0,
        active: 0,
        approved: 0,
        candidates: 0,
        needsReview: 0,
        critical: 0,
      },
      items: [],
    },
    editorialBrief: {
      status: null,
      version: null,
      activeForGeneration: false,
      summary: null,
      updatedAt: null,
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
      acceptedRepairs: [],
    },
    revisions: {
      latest: null,
      items: [],
    },
    cases: {
      summary: {
        total: 0,
        usable: 0,
        byStatus: {},
        warningCount: 0,
        blockerCount: 0,
        latest: null,
      },
      items: [],
    },
    graph: {
      readiness: 'none',
      factCount: 0,
      candidateCount: 0,
      reviewableCandidateCount: 0,
      candidates: [],
      teachingRelationships: [],
      factsSummary: {
        total: 0,
        byType: {},
        recent: [],
      },
    },
    evidenceGraph: {
      summary: {
        total: 0,
        active: 0,
        discriminatorEvidence: 0,
        weakEvidenceCoverage: 0,
        byType: {},
      },
      relationships: [],
    },
    evidenceCoverage: null,
    reasoningPaths: [],
    linkedDifferentials: [],
    editorialLearning: {
      available: false,
      candidateCounts: {
        teachingRuleCandidates: 0,
        graphFactCandidates: 0,
        patternImprovementCandidates: 0,
        diagnosisSpecificPearlCandidates: 0,
      },
      recentThemes: [],
    },
    recommendedActions: [],
    availableActions: [],
    ...overrides,
  } as DiagnosisEditorialWorkspace;
}

function editorialBrief(
  overrides: Partial<DiagnosisEditorialWorkspace['editorialBrief']> = {},
): DiagnosisEditorialWorkspace['editorialBrief'] {
  return {
    status: 'APPROVED',
    version: 1,
    activeForGeneration: false,
    summary: 'Brief summary.',
    learningGoals: [],
    requiredTeachingRuleIds: [],
    requiredMimicIds: [],
    requiredPitfalls: [],
    keyInvestigations: [],
    managementAnchors: [],
    difficultyGuidance: [],
    caseGenerationGuidance: [],
    educationGuidance: [],
    graphGuidance: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function candidateInventory(
  items: NonNullable<
    DiagnosisEditorialWorkspace['editorialBriefCandidates']
  >['items'],
): NonNullable<DiagnosisEditorialWorkspace['editorialBriefCandidates']> {
  return {
    summary: {
      total: items.length,
      pendingReview: items.filter(
        (item) => item.reviewStatus === 'PENDING_REVIEW',
      ).length,
      needsChanges: items.filter(
        (item) => item.reviewStatus === 'NEEDS_CHANGES',
      ).length,
      accepted: items.filter((item) => item.reviewStatus === 'ACCEPTED').length,
      awaitingApplication: items.filter((item) => item.applicationAllowed)
        .length,
      staleAccepted: items.filter((item) => item.stale).length,
      applied: items.filter((item) => item.applicationStatus === 'SUCCESS')
        .length,
      rejected: items.filter((item) => item.reviewStatus === 'REJECTED').length,
      superseded: items.filter((item) => item.reviewStatus === 'SUPERSEDED')
        .length,
      actionable: items.filter(
        (item) =>
          item.reviewStatus === 'PENDING_REVIEW' || item.applicationAllowed,
      ).length,
      blockerCount: items.reduce(
        (count, item) => count + (item.validation?.blockerCount ?? 0),
        0,
      ),
      warningCount: items.reduce(
        (count, item) => count + (item.validation?.warningCount ?? 0),
        0,
      ),
      byReviewStatus: {},
      byApplicationStatus: {},
    },
    groups: {
      pendingReview: items.filter(
        (item) => item.reviewStatus === 'PENDING_REVIEW',
      ),
      needsChanges: items.filter(
        (item) => item.reviewStatus === 'NEEDS_CHANGES',
      ),
      acceptedAwaitingApplication: items.filter(
        (item) =>
          item.reviewStatus === 'ACCEPTED' &&
          item.applicationStatus !== 'SUCCESS',
      ),
      applied: items.filter((item) => item.applicationStatus === 'SUCCESS'),
      rejected: items.filter((item) => item.reviewStatus === 'REJECTED'),
    },
    items,
  };
}

function editorialBriefCandidate(
  overrides: Partial<
    NonNullable<
      DiagnosisEditorialWorkspace['editorialBriefCandidates']
    >['items'][number]
  > = {},
): NonNullable<
  DiagnosisEditorialWorkspace['editorialBriefCandidates']
>['items'][number] {
  const validation = overrides.validation ?? {
    status: 'PASSED',
    summary: {},
    blockers: [],
    warnings: [],
    blockerCount: 0,
    warningCount: 0,
    metadata: null,
    passed: true,
  };
  return {
    id: 'brief-candidate-1',
    diagnosisRegistryId: 'dx-1',
    baseBriefId: null,
    baseBriefVersion: null,
    baseBriefMaterialHash: null,
    currentBriefId: null,
    currentBriefVersion: null,
    stale: false,
    staleReason: null,
    generationPurpose: 'AI_EDITORIAL_BRIEF_BOOTSTRAP',
    generationProvider: 'openai',
    generationModel: 'gpt-5-mini',
    generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
    promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
    generatedAt: '2026-01-01T00:00:00.000Z',
    inputContext: {},
    contextHash: 'context-hash',
    sourceArtifactIds: null,
    proposedBrief: editorialBriefCandidateProposal(),
    resolvedMimics: [],
    unresolvedMimics: [],
    validationStatus: validation.status as 'PASSED',
    validationSummary: validation.summary,
    validationBlockers: validation.blockers.map(validationFindingText),
    validationWarnings: validation.warnings.map(validationFindingText),
    validationMetadata: validation.metadata,
    validation,
    provenance: {
      generationProvider: 'openai',
      generationModel: 'gpt-5-mini',
      generatorVersion: 'DiagnosisEditorialBriefGenerationService.v2',
      promptVersion: 'diagnosis_editorial_brief_bootstrap.v2',
      generationPurpose: 'AI_EDITORIAL_BRIEF_BOOTSTRAP',
      inputContext: {},
      contextHash: 'context-hash',
      sourceArtifactIds: null,
    },
    reviewStatus: 'PENDING_REVIEW',
    applicationStatus: 'NOT_REQUESTED',
    applicationAllowed: false,
    acceptedAt: null,
    acceptedByUserId: null,
    appliedAt: null,
    appliedByUserId: null,
    supersededByCandidateId: null,
    resultingBriefId: null,
    resultingBriefVersion: null,
    applicationFailureReason: null,
    latestReviewDecision: null,
    reviewDecisions: [],
    applicationCommands: [],
    mimicResolutionDecisions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function validationFindingText(finding: unknown): string {
  if (typeof finding === 'string') {
    return finding;
  }
  if (finding && typeof finding === 'object') {
    const record = finding as { code?: unknown; message?: unknown };
    if (typeof record.message === 'string') {
      return record.message;
    }
    if (typeof record.code === 'string') {
      return record.code;
    }
  }
  return String(finding);
}

function editorialBriefCandidateProposal(
  overrides: {
    targetDiagnosis?: string;
    educationalScope?: string;
    coreClinicalPattern?: string;
    learningGoals?: string[];
    importantMimics?: JsonValue[];
    highValueFindings?: JsonValue[];
    keyInvestigations?: JsonValue[];
    managementAnchors?: JsonValue[];
    pitfalls?: JsonValue[];
  } = {},
): JsonValue {
  return {
    generatedDraft: {
      targetDiagnosis: overrides.targetDiagnosis ?? 'Osteomalacia',
      educationalScope:
        overrides.educationalScope ?? 'Recognize a specific disease pattern.',
      learningGoals: overrides.learningGoals ?? [
        'Distinguish diagnosis from mimics.',
      ],
      coreClinicalPattern:
        overrides.coreClinicalPattern ?? 'Specific clinical pattern.',
      importantMimics: overrides.importantMimics ?? [],
      highValueFindings: overrides.highValueFindings ?? [
        {
          finding: 'Finding that changes probability.',
          diagnosticRole: 'Supports the target diagnosis over a mimic.',
          whyItMatters:
            'It gives reviewers a concrete learner-facing reasoning anchor.',
        },
      ],
      keyInvestigations: overrides.keyInvestigations ?? [
        {
          investigation: 'First-line testing.',
          clinicalQuestion:
            'Does this test answer the next diagnostic reasoning question?',
          role: 'SUPPORTIVE',
          priority: 'INITIAL',
          expectedInterpretation:
            'The result supports the candidate only in the right context.',
          caution: 'Generated interpretation still requires editorial review.',
        },
      ],
      managementAnchors: overrides.managementAnchors ?? [
        {
          principle: 'Treat cause and complications.',
          reason: 'Management framing should teach priorities, not dosing.',
          scope: 'Educational intent pending review.',
        },
      ],
      pitfalls: overrides.pitfalls ?? [
        {
          mistakenReasoning: 'Do not equate screening with confirmation.',
          correctivePrinciple:
            'Keep uncertainty visible until discriminating evidence arrives.',
        },
      ],
      difficultyGuidance: ['Reveal discriminators progressively.'],
      caseGenerationGuidance: ['Keep mimic plausible until discriminator.'],
      educationGuidance: ['Teach why the discriminator matters.'],
      uncertainties: ['Identity proposals need review.'],
    },
    mappedBriefPayload: {
      summary: 'Compatibility payload summary.',
      learningGoals: [],
      requiredMimicIds: [],
      keyInvestigations: [],
    },
    proposedMimicResolutions: overrides.importantMimics ?? [],
    identityResolutionBoundary:
      'Resolved identity does not establish clinical relationship approval.',
  };
}

function mesentericAdenitisMimicProposals(): JsonValue[] {
  return [
    {
      proposedName: 'Appendicitis',
      whyConfused: 'Both can present with right lower quadrant abdominal pain.',
      keyDiscriminator:
        'Appendicitis progresses with focal peritoneal findings and worsening toxicity.',
      resolution: {
        status: 'RESOLVED',
        diagnosisRegistryId: 'appendicitis-registry-id',
        displayLabel: 'Appendicitis',
      },
    },
    {
      proposedName: 'Gastroenteritis',
      whyConfused: 'Abdominal pain may follow a viral syndrome.',
      keyDiscriminator:
        'Prominent vomiting or diarrhea supports gastroenteritis over isolated nodal inflammation.',
      resolution: {
        status: 'UNRESOLVED',
      },
    },
    {
      proposedName: 'Intestinal obstruction',
      whyConfused: 'Crampy abdominal pain can overlap early presentations.',
      keyDiscriminator:
        'Distension, obstipation, and air-fluid levels move away from mesenteric adenitis.',
      resolution: {
        status: 'UNRESOLVED',
      },
    },
  ];
}

function briefAuthorityBlocker() {
  return {
    code: 'BRIEF_NOT_EXACT_APPROVED',
    artifactType: 'DiagnosisEditorialBrief' as const,
    artifactId: 'brief-1',
    reason: 'Editorial Brief is not exact-approved',
  };
}

type ScaffoldReadinessFixture = Partial<
  Omit<
    NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']>,
    | 'metadata'
    | 'bootstrap'
    | 'authority'
    | 'scaffold'
    | 'educationGeneration'
    | 'caseGeneration'
  >
> & {
  metadata?: Partial<
    NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']>['metadata']
  >;
  bootstrap?: Partial<
    NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']>['bootstrap']
  >;
  authority?: Partial<
    NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']>['authority']
  >;
  scaffold?: Partial<
    NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']>['scaffold']
  >;
  educationGeneration?: Partial<
    NonNullable<
      DiagnosisEditorialWorkspace['scaffoldReadiness']
    >['educationGeneration']
  >;
  caseGeneration?: Partial<
    NonNullable<
      DiagnosisEditorialWorkspace['scaffoldReadiness']
    >['caseGeneration']
  >;
};

function scaffoldReadiness(
  overrides: ScaffoldReadinessFixture = {},
): NonNullable<DiagnosisEditorialWorkspace['scaffoldReadiness']> {
  const evaluation = {
    stage: 'SCAFFOLD_IN_REVIEW' as const,
    ready: false,
    blockers: [],
    warnings: [],
    missing: [],
    nextAction: null,
    summary: 'Not ready.',
  };

  return {
    diagnosisRegistryId: overrides.diagnosisRegistryId ?? 'dx-1',
    metadata: {
      ...evaluation,
      stage: 'METADATA_READY',
      ready: true,
      summary: 'Metadata ready.',
      ...overrides.metadata,
    },
    bootstrap: {
      ...evaluation,
      stage: 'BOOTSTRAP_READY',
      ready: true,
      summary: 'Bootstrap ready.',
      ...overrides.bootstrap,
    },
    authority: {
      ready: false,
      metadata: {
        ready: true,
        blockers: [],
      },
      brief: {
        present: false,
        authoritative: false,
        id: null,
        version: null,
        materialHash: null,
        approvalBasis: 'MISSING',
        blockers: [],
      },
      teachingRules: {
        requiredObligations: [],
        satisfiedObligations: [],
        unsatisfiedObligations: [],
        authoritativeRuleIds: [],
        advisoryWarnings: [],
        blockers: [],
      },
      blockers: [],
      warnings: [],
      ...overrides.authority,
    },
    scaffold: {
      ...evaluation,
      ...overrides.scaffold,
    },
    educationGeneration: {
      ...evaluation,
      ...overrides.educationGeneration,
    },
    caseGeneration: {
      ...evaluation,
      ...overrides.caseGeneration,
    },
  };
}

function contentWorkspace(
  overrides: Partial<DiagnosisEditorialWorkspace> = {},
): DiagnosisEditorialWorkspace {
  const base = baseWorkspace({
    diagnosis: {
      id: 'dx-1',
      canonicalName: 'pulmonary embolism',
      displayLabel: 'Pulmonary Embolism',
      specialty: 'Emergency Medicine',
      bodySystem: 'Respiratory',
      category: null,
      difficultyBand: null,
      aliases: [],
    },
    education: {
      id: 'education-1',
      status: 'review',
      version: 2,
      qualityScore: 0.8,
      sectionHealth: [
        {
          section: 'differentials',
          score: 0.8,
          coverageScore: 0.7,
          patternComplianceScore: 0.9,
          blockers: [],
          warnings: [],
          regenerationRecommended: false,
          reason: null,
        },
      ],
      blockers: [],
      warnings: [],
      updatedAt: '2026-01-01T00:00:00.000Z',
      acceptedRepairs: [],
    },
    revisions: {
      latest: contentRevision(),
      items: [],
    },
    linkedDifferentials: [
      {
        id: 'mimic-link',
        diagnosisRegistryId: 'mimic-1',
        displayLabel: 'Pneumonia',
        canonicalName: 'pneumonia',
        role: 'PRIMARY_MIMIC',
        confidence: 0.8,
        sourceText: 'Common chest pain mimic',
      },
    ],
    graph: {
      ...baseWorkspace().graph,
      teachingRelationships: [
        {
          id: 'relationship-1',
          sourceDiagnosisRegistryId: 'dx-1',
          targetDiagnosisRegistryId: 'mimic-1',
          relationshipType: 'DIFFERENTIAL_DISCRIMINATOR',
          teachingPurpose: 'TEACH_DISCRIMINATOR',
          discriminatorSummary:
            'Pleuritic chest pain with hypoxia separates PE from Pneumonia.',
          commonConfusionReason: 'Both can present with pleuritic pain.',
          learnerPitfall: null,
          suggestedTeachingRuleStableKey: null,
          supportingGraphFactId: null,
          supportingDifferentialLinkId: null,
          supportingTeachingRuleId: null,
          strength: 0.9,
          status: 'ACTIVE',
          reviewedByUserId: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          sourceDiagnosisRegistry: {
            id: 'dx-1',
            displayLabel: 'Pulmonary Embolism',
            canonicalName: 'pulmonary embolism',
          },
          targetDiagnosisRegistry: {
            id: 'mimic-1',
            displayLabel: 'Pneumonia',
            canonicalName: 'pneumonia',
          },
        },
      ],
    },
  });

  return {
    ...base,
    ...overrides,
  } as DiagnosisEditorialWorkspace;
}

function teachingRule(
  status: DiagnosisTeachingRule['status'],
): DiagnosisTeachingRule {
  return {
    id: 'rule-review-1',
    diagnosisRegistryId: 'dx-1',
    currentRevisionId: 'rule-review-revision-1',
    currentRevisionNumber: 1,
    materialHash: 'rule-review-material-hash',
    legacyUnrevisioned: false,
    stableKey: 'rule-review-1',
    title: 'Review the key discriminator',
    category: 'differential_concept',
    importance: 'critical',
    rationale: 'The target must be separated from its primary mimic.',
    acceptableManifestations: null,
    requiredDifferentials: null,
    expectedEvidence: null,
    difficultyHints: null,
    generationMetadata: null,
    reasoningQualityWarnings: [],
    avoidTooEarly: true,
    appliesToEducation: true,
    appliesToCaseGeneration: true,
    appliesToGraph: true,
    status,
    source: 'EDITOR_CREATED',
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function contentRevision(snapshot: Record<string, unknown> = {}) {
  return {
    id: 'revision-1',
    educationId: 'education-1',
    version: 2,
    editorialStatus: 'NEEDS_REVIEW' as const,
    source: 'AI_ASSISTED' as const,
    createdByUserId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    changedSections: [],
    quality: {
      overallScore: 0.8,
      graphReadiness: 0.8,
      sectionScores: {},
      coverageScores: {},
      patternComplianceScores: {},
      warnings: [],
      blockers: [],
      sectionHealth: [],
      warningCount: 0,
      blockerCount: 0,
    },
    snapshot: {
      differentials:
        'Pleuritic chest pain with hypoxia separates pulmonary embolism from Pneumonia.',
      scoringSystems: [
        {
          name: 'Wells',
          explanation: 'Wells estimates PE probability.',
          criteria: ['DVT signs', 'PE most likely'],
          mnemonic: 'WELLS',
        },
      ],
      examPearls: [
        {
          type: 'MNEMONIC',
          title: 'WELLS',
          content: 'Use WELLS to remember PE probability criteria.',
        },
      ],
      recallPrompts: [
        {
          prompt:
            'Why does pleuritic chest pain with hypoxia make PE beat Pneumonia?',
        },
        { prompt: 'Which Wells criterion changes pretest probability?' },
      ],
      ...snapshot,
    },
  };
}

function educationCandidate(
  overrides: Partial<DiagnosisEducationCandidate> = {},
): DiagnosisEducationCandidate {
  return {
    id: 'education-candidate-1',
    diagnosisRegistryId: 'dx-1',
    educationId: 'education-1',
    scope: 'WHOLE',
    section: null,
    baseEducationVersion: 2,
    baseEducationRevisionId: 'education-revision-2',
    currentEducationVersion: 2,
    stale: false,
    proposedEducation: { summary: { definition: 'Updated.' } },
    proposedSection: null,
    proposedReferences: null,
    originalSection: null,
    reviewStatus: 'PENDING_REVIEW',
    applicationStatus: 'NOT_REQUESTED',
    applicationAllowed: false,
    validationStatus: 'PASSED',
    validationSummary: {},
    validationBlockers: [],
    validationWarnings: [],
    validationMetadata: null,
    generationProvider: 'openai',
    generationModel: 'gpt-test',
    generatorVersion: 'generator-v1',
    promptVersion: 'prompt-v1',
    generatedAt: '2026-01-01T00:00:00.000Z',
    generationPurpose: 'AI_DIAGNOSIS_EDUCATION_WHOLE_GENERATION',
    inputContext: {},
    contextHash: 'hash-candidate',
    sourceArtifactIds: null,
    acceptedAt: null,
    appliedAt: null,
    resultingEducationId: null,
    resultingEducationVersion: null,
    resultingRevisionId: null,
    applicationFailureReason: null,
    ...overrides,
  };
}

function educationCandidateSummary(overrides: Record<string, unknown> = {}) {
  return {
    total: 1,
    pendingReview: 0,
    needsChanges: 0,
    accepted: 0,
    awaitingApplication: 0,
    staleAccepted: 0,
    applied: 0,
    rejected: 0,
    superseded: 0,
    actionable: 0,
    blockerCount: 0,
    warningCount: 0,
    byStatus: {},
    ...overrides,
  };
}

function educationDecision(
  overrides: Partial<EducationGovernanceDecisionSummary> = {},
): EducationGovernanceDecisionSummary {
  return {
    id: 'education-decision-1',
    kind: 'approval',
    educationId: 'education-1',
    diagnosisRegistryId: 'dx-1',
    educationRevisionId: 'education-revision-2',
    version: 2,
    outcome: 'APPROVED',
    standing: 'AUTHORIZED',
    actorUserId: 'editor-1',
    authorityRationale: 'Fixture rationale.',
    occurredAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function clinicalCaseDraft() {
  return {
    id: 'draft-1',
    diagnosisRegistryId: 'dx-1',
    diagnosisDisplayName: 'Subarachnoid Hemorrhage',
    generationPurpose: 'TARGETED_DISCRIMINATOR_CASE',
    generationPurposeLabel: 'Targeted discriminator case',
    generationMethod: 'AI_GENERATED',
    selectionSource: 'workspace',
    sourceIssue: null,
    sourceIssueSummary: 'Migraine discriminator needs case support.',
    generatedCase: {
      title: 'Late discriminator case',
      finalDiagnosis: 'Subarachnoid Hemorrhage',
      difficulty: 'intermediate',
      clueCount: 1,
      clues: [{ value: 'Opening clue keeps mimic plausible.' }],
      differentials: ['Migraine'],
      explanation: { summary: 'Thunderclap onset wins.' },
      summary: 'A generated case candidate.',
    },
    validation: {
      status: 'PASSED',
      summary: {},
      findings: {},
      blockers: [],
      warnings: ['Needs human review.'],
      blockerCount: 0,
      warningCount: 1,
      passed: true,
    },
    provenance: {
      generationContext: {},
      generationContextHash: 'hash-1',
      generatedContent: {},
      generatorVersion: 'test-v1',
      generatedAt: '2026-08-22T00:00:00.000Z',
      targetDifficulty: 'intermediate',
    },
    reviewStatus: 'PENDING_REVIEW' as const,
    currentRequiredDecision: 'Accept, reject, or request changes.',
    applicationAllowed: false,
    resultingCaseId: null,
    resultingCaseRevisionId: null,
    latestReviewDecision: null,
    governanceHistory: [],
    createdAt: '2026-08-22T00:00:00.000Z',
    updatedAt: '2026-08-22T00:00:00.000Z',
  };
}

function caseQualityProjection() {
  const dimension = {
    status: 'good' as const,
    score: 0.9,
    warnings: [],
    blockers: [],
    summary: 'No quality concerns.',
  };

  return {
    dimensions: {
      clinicalValidity: dimension,
      differentialPlausibility: dimension,
      teachingAlignment: dimension,
      revealTiming: dimension,
      mimicPersistence: dimension,
      playability: dimension,
      difficultyFit: dimension,
    },
    warnings: [],
    blockers: [],
    sourceSummary: {
      hasValidationRun: false,
      hasValidationFindings: false,
      hasGenerationQuality: false,
      hasTeachingAlignment: false,
    },
  };
}
