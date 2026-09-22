import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { stableStringify } from '../editorial-governance/governed-command';
import {
  type EducationGenerationContract,
  type EducationGenerationContractTeachingRule,
  type EducationGenerationRequiredDifferential,
} from './education-generation-contract.service';

export const EDUCATION_BLUEPRINT_ALLOCATION_VERSION =
  'education-blueprint-allocation.v1';

export const CANONICAL_EDUCATION_SECTIONS = [
  'summary',
  'clinicalPattern',
  'keySymptoms',
  'keySigns',
  'examPearls',
  'scoringSystems',
  'investigations',
  'differentials',
  'management',
  'complications',
  'pitfalls',
  'recallPrompts',
  'references',
] as const;

export type EducationSectionId = (typeof CANONICAL_EDUCATION_SECTIONS)[number];

export type EducationBlueprintRequirementGroup =
  | 'core_explanatory_content'
  | 'structured_teaching_object'
  | 'derived_learning_aid';

export type EducationBlueprintRequirementSourceType =
  | 'editorial_brief_learning_goal'
  | 'teaching_rule'
  | 'required_distinction'
  | 'rule_constraint';

export type EducationBlueprintRequirementRealizationMode =
  | 'single_section'
  | 'multi_section'
  | 'derived_from_substantive_content'
  | 'review_required';

export type EducationBlueprintRequirement = {
  requirementKey: string;
  source: {
    type: EducationBlueprintRequirementSourceType;
    id: string;
    revisionId: string | null;
    sourceFingerprint: string;
  };
  category: string;
  group: EducationBlueprintRequirementGroup;
  label: string;
  governedContent: unknown;
  targetSections: EducationSectionId[];
  primarySection: EducationSectionId | null;
  secondarySections: EducationSectionId[];
  required: boolean;
  realizationMode: EducationBlueprintRequirementRealizationMode;
  relatedDiagnosisRegistryId?: string;
  relatedDiagnosisName?: string;
  linkedRequirementKeys: string[];
  warnings: string[];
};

export type EducationBlueprintSection = {
  section: EducationSectionId;
  requirementKeys: string[];
  required: boolean;
};

export type EducationBlueprintTelemetry = {
  totalRequirementCount: number;
  allocatedRequirementCount: number;
  unresolvedRequirementCount: number;
  requiredDistinctionCount: number;
  multiSectionRequirementCount: number;
  sectionRequirementCounts: Record<EducationSectionId, number>;
};

export type EducationBlueprint = {
  diagnosis: EducationGenerationContract['diagnosis'];
  sourceFingerprint: string;
  allocationVersion: typeof EDUCATION_BLUEPRINT_ALLOCATION_VERSION;
  blueprintFingerprint: string;
  requirements: EducationBlueprintRequirement[];
  sections: EducationBlueprintSection[];
  unresolvedRequirements: EducationBlueprintRequirement[];
  telemetry: EducationBlueprintTelemetry;
};

@Injectable()
export class EducationBlueprintService {
  build(contract: EducationGenerationContract): EducationBlueprint {
    const requirements = this.buildRequirements(contract);
    const sections = this.buildSections(requirements);
    const unresolvedRequirements = requirements.filter(
      (requirement) => requirement.targetSections.length === 0,
    );
    const telemetry = this.buildTelemetry(
      requirements,
      unresolvedRequirements,
      sections,
      contract,
    );
    const blueprintWithoutFingerprint = {
      diagnosis: contract.diagnosis,
      sourceFingerprint: contract.sourceFingerprint,
      allocationVersion: EDUCATION_BLUEPRINT_ALLOCATION_VERSION,
      requirements,
      sections,
      unresolvedRequirements,
      telemetry,
    } satisfies Omit<EducationBlueprint, 'blueprintFingerprint'>;
    const blueprint: EducationBlueprint = {
      ...blueprintWithoutFingerprint,
      blueprintFingerprint: this.blueprintFingerprint(
        contract.sourceFingerprint,
        requirements,
        unresolvedRequirements,
      ),
    };

    this.assertCompleteness(blueprint);

    return blueprint;
  }

  assertCompleteness(blueprint: EducationBlueprint): void {
    const requirementKeys = new Set<string>();
    for (const requirement of blueprint.requirements) {
      if (requirementKeys.has(requirement.requirementKey)) {
        throw new Error(
          `Duplicate education blueprint requirement: ${requirement.requirementKey}`,
        );
      }
      requirementKeys.add(requirement.requirementKey);
    }

    const unresolvedKeys = new Set(
      blueprint.unresolvedRequirements.map(
        (requirement) => requirement.requirementKey,
      ),
    );
    for (const requirement of blueprint.requirements) {
      const allocated = requirement.targetSections.length > 0;
      const unresolved = unresolvedKeys.has(requirement.requirementKey);
      if (requirement.required && allocated === unresolved) {
        throw new Error(
          `Education blueprint requirement must be allocated exactly once or unresolved: ${requirement.requirementKey}`,
        );
      }
    }

    const allocatedCount = blueprint.requirements.filter(
      (requirement) => requirement.targetSections.length > 0,
    ).length;
    if (
      blueprint.telemetry.totalRequirementCount !==
      allocatedCount + blueprint.unresolvedRequirements.length
    ) {
      throw new Error('Education blueprint telemetry completeness mismatch');
    }
  }

  private buildRequirements(
    contract: EducationGenerationContract,
  ): EducationBlueprintRequirement[] {
    const requirements: EducationBlueprintRequirement[] = [
      ...contract.learningGoals.map((goal, index) =>
        this.learningGoalRequirement(contract, goal, index),
      ),
      ...contract.teachingPoints.map((point) =>
        this.teachingRuleRequirement(contract, point),
      ),
      ...contract.requiredDistinctions.map((distinction) =>
        this.requiredDistinctionRequirement(contract, distinction),
      ),
      ...contract.constraints.cautions.map((caution, index) =>
        this.cautionRequirement(contract, caution, index),
      ),
    ];

    return requirements.sort((left, right) =>
      left.requirementKey.localeCompare(right.requirementKey),
    );
  }

  private learningGoalRequirement(
    contract: EducationGenerationContract,
    goal: string,
    index: number,
  ): EducationBlueprintRequirement {
    return this.requirement({
      contract,
      requirementKey: `editorial-brief-learning-goal:${index}`,
      sourceType: 'editorial_brief_learning_goal',
      sourceId: contract.authority.editorialBrief?.id ?? 'editorial-brief',
      revisionId: contract.authority.editorialBrief
        ? String(contract.authority.editorialBrief.version)
        : null,
      category: 'learning_goal',
      group: 'core_explanatory_content',
      label: goal,
      governedContent: goal,
      targetSections: ['summary', 'clinicalPattern'],
      required: true,
    });
  }

  private teachingRuleRequirement(
    contract: EducationGenerationContract,
    point: EducationGenerationContractTeachingRule,
  ): EducationBlueprintRequirement {
    const allocation = this.allocateTeachingRule(point);

    return this.requirement({
      contract,
      requirementKey: this.teachingRuleKey(point),
      sourceType: 'teaching_rule',
      sourceId: point.ruleId,
      revisionId: point.revisionId,
      category: point.type,
      group: allocation.group,
      label: point.title,
      governedContent: {
        title: point.title,
        rationale: point.rationale,
        acceptableManifestations: point.acceptableManifestations,
        expectedEvidence: point.expectedEvidence,
        difficultyHints: point.difficultyHints,
      },
      targetSections: allocation.targetSections,
      required: true,
      realizationMode:
        allocation.group === 'derived_learning_aid'
          ? 'derived_from_substantive_content'
          : undefined,
      warnings: allocation.warnings,
    });
  }

  private requiredDistinctionRequirement(
    contract: EducationGenerationContract,
    distinction: EducationGenerationRequiredDifferential,
  ): EducationBlueprintRequirement {
    return this.requirement({
      contract,
      requirementKey: this.requiredDistinctionKey(distinction),
      sourceType: 'required_distinction',
      sourceId: distinction.sourceRuleId,
      revisionId: distinction.sourceRuleRevisionId,
      category: 'required_distinction',
      group: 'structured_teaching_object',
      label: distinction.diagnosisName,
      governedContent: distinction,
      targetSections: ['differentials'],
      required: true,
      relatedDiagnosisRegistryId: distinction.diagnosisRegistryId,
      relatedDiagnosisName: distinction.diagnosisName,
      linkedRequirementKeys: [
        `teaching-rule:${distinction.sourceRuleId}:${distinction.sourceRuleRevisionId}`,
      ],
    });
  }

  private cautionRequirement(
    contract: EducationGenerationContract,
    caution: string,
    index: number,
  ): EducationBlueprintRequirement {
    return this.requirement({
      contract,
      requirementKey: `rule-constraint:caution:${index}`,
      sourceType: 'rule_constraint',
      sourceId: contract.authority.editorialBrief?.id ?? 'editorial-brief',
      revisionId: contract.authority.editorialBrief
        ? String(contract.authority.editorialBrief.version)
        : null,
      category: 'caution',
      group: 'core_explanatory_content',
      label: caution,
      governedContent: caution,
      targetSections: ['pitfalls'],
      required: true,
    });
  }

  private requirement(input: {
    contract: EducationGenerationContract;
    requirementKey: string;
    sourceType: EducationBlueprintRequirementSourceType;
    sourceId: string;
    revisionId: string | null;
    category: string;
    group: EducationBlueprintRequirementGroup;
    label: string;
    governedContent: unknown;
    targetSections: EducationSectionId[];
    required: boolean;
    realizationMode?: EducationBlueprintRequirementRealizationMode;
    relatedDiagnosisRegistryId?: string;
    relatedDiagnosisName?: string;
    linkedRequirementKeys?: string[];
    warnings?: string[];
  }): EducationBlueprintRequirement {
    const targetSections = this.uniqueSections(input.targetSections);
    const primarySection = targetSections[0] ?? null;
    const realizationMode =
      input.realizationMode ??
      (targetSections.length === 0
        ? 'review_required'
        : targetSections.length > 1
          ? 'multi_section'
          : 'single_section');

    return {
      requirementKey: input.requirementKey,
      source: {
        type: input.sourceType,
        id: input.sourceId,
        revisionId: input.revisionId,
        sourceFingerprint: input.contract.sourceFingerprint,
      },
      category: input.category,
      group: input.group,
      label: input.label,
      governedContent: input.governedContent,
      targetSections,
      primarySection,
      secondarySections: targetSections.slice(1),
      required: input.required,
      realizationMode,
      ...(input.relatedDiagnosisRegistryId
        ? { relatedDiagnosisRegistryId: input.relatedDiagnosisRegistryId }
        : {}),
      ...(input.relatedDiagnosisName
        ? { relatedDiagnosisName: input.relatedDiagnosisName }
        : {}),
      linkedRequirementKeys: input.linkedRequirementKeys ?? [],
      warnings: input.warnings ?? [],
    };
  }

  private allocateTeachingRule(point: EducationGenerationContractTeachingRule): {
    group: EducationBlueprintRequirementGroup;
    targetSections: EducationSectionId[];
    warnings: string[];
  } {
    const text = this.ruleText(point);
    const structured = this.isStructuredTeachingObject(point, text);
    const group: EducationBlueprintRequirementGroup =
      point.type === 'recall_concept'
        ? 'derived_learning_aid'
        : structured
          ? 'structured_teaching_object'
          : 'core_explanatory_content';
    const targetSections: EducationSectionId[] = [];
    const warnings: string[] = [];

    if (structured && /\b(?:score|scoring|criteria|classification|staging|grading|algorithm|risk strat)\b/i.test(text)) {
      targetSections.push('scoringSystems');
    }

    switch (point.type) {
      case 'differential_concept':
        targetSections.push('differentials');
        break;
      case 'finding_concept':
        targetSections.push('clinicalPattern');
        break;
      case 'exam_mechanism':
        targetSections.push('examPearls');
        break;
      case 'investigation_concept':
        targetSections.push('investigations');
        break;
      case 'pitfall_concept':
        targetSections.push('pitfalls');
        break;
      case 'management_concept':
        targetSections.push('management');
        break;
      case 'recall_concept':
        targetSections.push('recallPrompts');
        break;
      default:
        warnings.push('unsupported_teaching_rule_category');
        break;
    }

    if (point.requiredDifferentials.length > 0) {
      targetSections.push('differentials');
    }
    if (/\b(?:pitfall|trap|avoid|caution|misconception|false reassurance|do not|don't)\b/i.test(text)) {
      targetSections.push('pitfalls');
    }

    return {
      group,
      targetSections: this.uniqueSections(targetSections),
      warnings,
    };
  }

  private isStructuredTeachingObject(
    point: EducationGenerationContractTeachingRule,
    text: string,
  ): boolean {
    return (
      point.requiredDifferentials.length > 0 ||
      this.hasMeaningfulJson(point.expectedEvidence) ||
      /\b(?:score|scoring|criteria|classification|staging|grading|algorithm|threshold|differentiating|distinguish|distinguishing|interpretation)\b/i.test(
        text,
      )
    );
  }

  private buildSections(
    requirements: EducationBlueprintRequirement[],
  ): EducationBlueprintSection[] {
    return CANONICAL_EDUCATION_SECTIONS.map((section) => {
      const requirementKeys = requirements
        .filter((requirement) => requirement.targetSections.includes(section))
        .map((requirement) => requirement.requirementKey);

      return {
        section,
        requirementKeys,
        required: requirementKeys.length > 0,
      };
    });
  }

  private buildTelemetry(
    requirements: EducationBlueprintRequirement[],
    unresolvedRequirements: EducationBlueprintRequirement[],
    sections: EducationBlueprintSection[],
    contract: EducationGenerationContract,
  ): EducationBlueprintTelemetry {
    return {
      totalRequirementCount: requirements.length,
      allocatedRequirementCount: requirements.filter(
        (requirement) => requirement.targetSections.length > 0,
      ).length,
      unresolvedRequirementCount: unresolvedRequirements.length,
      requiredDistinctionCount: contract.requiredDistinctions.length,
      multiSectionRequirementCount: requirements.filter(
        (requirement) => requirement.targetSections.length > 1,
      ).length,
      sectionRequirementCounts: Object.fromEntries(
        sections.map((section) => [
          section.section,
          section.requirementKeys.length,
        ]),
      ) as Record<EducationSectionId, number>,
    };
  }

  private blueprintFingerprint(
    sourceFingerprint: string,
    requirements: EducationBlueprintRequirement[],
    unresolvedRequirements: EducationBlueprintRequirement[],
  ): string {
    return createHash('sha256')
      .update(
        stableStringify({
          sourceFingerprint,
          allocationVersion: EDUCATION_BLUEPRINT_ALLOCATION_VERSION,
          requirements: requirements.map((requirement) => ({
            requirementKey: requirement.requirementKey,
            source: requirement.source,
            category: requirement.category,
            group: requirement.group,
            targetSections: requirement.targetSections,
            realizationMode: requirement.realizationMode,
            relatedDiagnosisRegistryId: requirement.relatedDiagnosisRegistryId,
            linkedRequirementKeys: requirement.linkedRequirementKeys,
            warnings: requirement.warnings,
          })),
          unresolvedRequirements: unresolvedRequirements.map(
            (requirement) => requirement.requirementKey,
          ),
        }),
      )
      .digest('hex');
  }

  private teachingRuleKey(
    point: EducationGenerationContractTeachingRule,
  ): string {
    return `teaching-rule:${point.ruleId}:${point.revisionId}`;
  }

  private requiredDistinctionKey(
    distinction: EducationGenerationRequiredDifferential,
  ): string {
    return [
      'required-distinction',
      distinction.diagnosisRegistryId,
      distinction.sourceRuleId,
      distinction.sourceRuleRevisionId,
    ].join(':');
  }

  private uniqueSections(values: EducationSectionId[]): EducationSectionId[] {
    const seen = new Set<EducationSectionId>();
    return values.filter((section) => {
      if (!CANONICAL_EDUCATION_SECTIONS.includes(section) || seen.has(section)) {
        return false;
      }
      seen.add(section);
      return true;
    });
  }

  private ruleText(point: EducationGenerationContractTeachingRule): string {
    return stableStringify({
      title: point.title,
      rationale: point.rationale,
      acceptableManifestations: point.acceptableManifestations,
      expectedEvidence: point.expectedEvidence,
      difficultyHints: point.difficultyHints,
    });
  }

  private hasMeaningfulJson(value: unknown): boolean {
    if (value === null || value === undefined) {
      return false;
    }
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    if (typeof value === 'object') {
      return Object.keys(value).length > 0;
    }
    return true;
  }
}
