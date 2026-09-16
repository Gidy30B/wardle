import assert from 'node:assert/strict';
import test from 'node:test';
import type { DiagnosisTeachingRule } from '../../../../api/admin.ts';
import {
  canEditTeachingRule,
  getTeachingRuleEditDisabledReason,
  toTeachingRuleEditForm,
  toTeachingRuleEditPayload,
} from './teachingRuleRevisionEditor.ts';

const baseRule: DiagnosisTeachingRule = {
  id: 'rule-oi-1',
  diagnosisRegistryId: 'oi',
  currentRevisionId: 'rev-current-1',
  currentRevisionNumber: 2,
  materialHash: 'hash-current',
  legacyUnrevisioned: false,
  stableKey: 'oi-required-mimic',
  title: 'Separate osteogenesis imperfecta from nutritional rickets',
  category: 'differential_concept',
  importance: 'critical',
  rationale:
    'Fragility fractures with blue sclerae support osteogenesis imperfecta, while vitamin D deficiency rickets centers on impaired mineralization.',
  acceptableManifestations: ['blue sclerae', 'recurrent low-trauma fractures'],
  requiredDifferentials: [
    'Nutritional Vitamin D Deficiency Rickets',
    {
      diagnosis: 'Nonaccidental trauma',
      diagnosisRegistryId: 'mimic-nat',
      keySeparator: 'Injury history and radiographic pattern',
    },
  ],
  expectedEvidence: null,
  difficultyHints: null,
  sourceConcepts: null,
  generationMetadata: null,
  reasoningQualityWarnings: [],
  avoidTooEarly: false,
  appliesToEducation: true,
  appliesToCaseGeneration: true,
  appliesToGraph: false,
  status: 'NEEDS_REVIEW',
  source: 'GENERATED',
  version: 7,
  createdAt: '2026-09-08T12:00:00.000Z',
  updatedAt: '2026-09-08T12:00:00.000Z',
};

test('live teaching rule edit is available when current revision metadata exists', () => {
  assert.equal(canEditTeachingRule(baseRule), true);
  assert.equal(getTeachingRuleEditDisabledReason(baseRule), null);
});

test('live teaching rule edit is blocked when current revision metadata is missing', () => {
  const rule = { ...baseRule, currentRevisionId: null };

  assert.equal(canEditTeachingRule(rule), false);
  assert.equal(
    getTeachingRuleEditDisabledReason(rule),
    'Current revision unavailable',
  );
});

test('live teaching rule edit is blocked outside editable lifecycle states', () => {
  const rule = { ...baseRule, status: 'ACTIVE' as const };

  assert.equal(canEditTeachingRule(rule), false);
  assert.equal(
    getTeachingRuleEditDisabledReason(rule),
    'Editing is not available for this rule state',
  );
});

test('live teaching rule editor exposes current substantive material', () => {
  const form = toTeachingRuleEditForm(baseRule);

  assert.equal(form.title, baseRule.title);
  assert.equal(form.rationale, baseRule.rationale);
  assert.equal(
    form.acceptableManifestationsText,
    'blue sclerae\nrecurrent low-trauma fractures',
  );
  assert.equal(
    form.requiredDifferentialsText,
    'Nutritional Vitamin D Deficiency Rickets\n{"diagnosis":"Nonaccidental trauma","diagnosisRegistryId":"mimic-nat","keySeparator":"Injury history and radiographic pattern"}',
  );
});

test('live teaching rule save builds canonical guarded PATCH payload and preserves structured differentials', () => {
  const form = toTeachingRuleEditForm(baseRule);
  const payload = toTeachingRuleEditPayload(baseRule, {
    ...form,
    title: 'Revised OI distinction',
  });

  assert.deepEqual(payload, {
    title: 'Revised OI distinction',
    rationale: baseRule.rationale,
    acceptableManifestations: ['blue sclerae', 'recurrent low-trauma fractures'],
    requiredDifferentials: [
      'Nutritional Vitamin D Deficiency Rickets',
      {
        diagnosis: 'Nonaccidental trauma',
        diagnosisRegistryId: 'mimic-nat',
        keySeparator: 'Injury history and radiographic pattern',
      },
    ],
    expectedVersion: 7,
    expectedCurrentRevisionId: 'rev-current-1',
  });
  assert.equal(Object.hasOwn(payload ?? {}, 'status'), false);
  assert.equal(Object.hasOwn(payload ?? {}, 'currentRevisionId'), false);
});

test('live teaching rule save supports explicit differential update and explicit clear', () => {
  const updated = toTeachingRuleEditPayload(baseRule, {
    ...toTeachingRuleEditForm(baseRule),
    requiredDifferentialsText:
      '{"diagnosisRegistryId":"mimic-rickets","diagnosis":"Nutritional Vitamin D Deficiency Rickets"}\nPlain mimic',
  });
  const cleared = toTeachingRuleEditPayload(baseRule, {
    ...toTeachingRuleEditForm(baseRule),
    requiredDifferentialsText: '',
  });

  assert.deepEqual(updated?.requiredDifferentials, [
    {
      diagnosisRegistryId: 'mimic-rickets',
      diagnosis: 'Nutritional Vitamin D Deficiency Rickets',
    },
    'Plain mimic',
  ]);
  assert.deepEqual(cleared?.requiredDifferentials, []);
});

test('live teaching rule save refuses status-only or stale-authority mutation shapes', () => {
  const missingTitle = toTeachingRuleEditPayload(baseRule, {
    title: ' ',
    rationale: '',
    acceptableManifestationsText: '',
    requiredDifferentialsText: '',
  });
  const missingRevision = toTeachingRuleEditPayload(
    { ...baseRule, currentRevisionId: null },
    toTeachingRuleEditForm(baseRule),
  );

  assert.equal(missingTitle, null);
  assert.equal(missingRevision, null);
});
