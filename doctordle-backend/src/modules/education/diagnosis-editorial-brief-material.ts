import { createHash } from 'node:crypto';
import { Prisma, type DiagnosisEditorialBrief } from '@prisma/client';
import { normalizeForMaterialHash } from '../case-validation/case-revision-material';
import { stableStringify } from '../editorial-governance/governed-command';

export type DiagnosisEditorialBriefMaterial = Pick<
  DiagnosisEditorialBrief,
  | 'summary'
  | 'learningGoals'
  | 'requiredTeachingRuleIds'
  | 'requiredMimicIds'
  | 'requiredPitfalls'
  | 'keyInvestigations'
  | 'managementAnchors'
  | 'difficultyGuidance'
  | 'caseGenerationGuidance'
  | 'educationGuidance'
  | 'graphGuidance'
>;

export function buildDiagnosisEditorialBriefMaterialHash(
  brief: DiagnosisEditorialBriefMaterial,
): string {
  return createHash('sha256')
    .update(stableStringify(normalizeForMaterialHash(toMaterialHashInput(brief))))
    .digest('hex');
}

export function toDiagnosisEditorialBriefMaterialHashInput(
  brief: DiagnosisEditorialBriefMaterial,
): Record<string, Prisma.JsonValue | string | null> {
  return toMaterialHashInput(brief);
}

function toMaterialHashInput(
  brief: DiagnosisEditorialBriefMaterial,
): Record<string, Prisma.JsonValue | string | null> {
  return {
    summary: brief.summary,
    learningGoals: brief.learningGoals,
    requiredTeachingRuleIds: brief.requiredTeachingRuleIds,
    requiredMimicIds: brief.requiredMimicIds,
    requiredPitfalls: brief.requiredPitfalls,
    keyInvestigations: brief.keyInvestigations,
    managementAnchors: brief.managementAnchors,
    difficultyGuidance: brief.difficultyGuidance,
    caseGenerationGuidance: brief.caseGenerationGuidance,
    educationGuidance: brief.educationGuidance,
    graphGuidance: brief.graphGuidance,
  };
}
