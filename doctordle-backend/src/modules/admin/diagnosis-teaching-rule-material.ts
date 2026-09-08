import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { normalizeForMaterialHash } from '../case-validation/case-revision-material';
import { stableStringify } from '../editorial-governance/governed-command';

export type DiagnosisTeachingRuleMaterial = {
  title: string;
  category: string;
  importance: string;
  rationale: string | null;
  acceptableManifestations: Prisma.JsonValue | null;
  requiredDifferentials: Prisma.JsonValue | null;
  expectedEvidence: Prisma.JsonValue | null;
  difficultyHints: Prisma.JsonValue | null;
  sourceConcepts: Prisma.JsonValue | null;
  avoidTooEarly: boolean;
  appliesToEducation: boolean;
  appliesToCaseGeneration: boolean;
  appliesToGraph: boolean;
  source: string;
};

export function buildDiagnosisTeachingRuleMaterialHash(
  rule: DiagnosisTeachingRuleMaterial,
): string {
  return createHash('sha256')
    .update(
      stableStringify(normalizeForMaterialHash(toMaterialHashInput(rule))),
    )
    .digest('hex');
}

export function toDiagnosisTeachingRuleMaterialHashInput(
  rule: DiagnosisTeachingRuleMaterial,
): Record<string, Prisma.JsonValue | string | boolean | null> {
  return toMaterialHashInput(rule);
}

function toMaterialHashInput(
  rule: DiagnosisTeachingRuleMaterial,
): Record<string, Prisma.JsonValue | string | boolean | null> {
  return {
    title: rule.title,
    category: rule.category,
    importance: rule.importance,
    rationale: rule.rationale,
    acceptableManifestations: rule.acceptableManifestations,
    requiredDifferentials: rule.requiredDifferentials,
    expectedEvidence: rule.expectedEvidence,
    difficultyHints: rule.difficultyHints,
    sourceConcepts: rule.sourceConcepts,
    avoidTooEarly: rule.avoidTooEarly,
    appliesToEducation: rule.appliesToEducation,
    appliesToCaseGeneration: rule.appliesToCaseGeneration,
    appliesToGraph: rule.appliesToGraph,
    source: rule.source,
  };
}
