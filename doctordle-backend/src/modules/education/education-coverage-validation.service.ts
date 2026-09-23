import { BadRequestException, Injectable } from '@nestjs/common';
import {
  type EducationBlueprint,
  type EducationBlueprintRequirement,
  type EducationSectionId,
} from './education-blueprint.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

export type EducationCoverageStatus =
  | 'COVERED'
  | 'PARTIAL'
  | 'MISSING'
  | 'UNVERIFIABLE';

export type EducationCoverageEvidence = {
  section: EducationSectionId;
  itemIndex: number | null;
  field: string | null;
  evidenceType:
    | 'structured_field'
    | 'exact_registry_identity'
    | 'structured_object'
    | 'conservative_text'
    | 'secondary_mention';
  excerpt: string;
};

export type EducationRequirementCoverageResult = {
  requirementKey: string;
  status: EducationCoverageStatus;
  expectedSections: EducationSectionId[];
  observedSections: EducationSectionId[];
  evidence: EducationCoverageEvidence[];
  warnings: string[];
  requiredComponents: string[];
  coveredComponents: string[];
  relatedDiagnosisRegistryId?: string;
  relatedDiagnosisName?: string;
};

export type EducationCoverageReport = {
  contractFingerprint: string;
  blueprintFingerprint: string;
  requirements: EducationRequirementCoverageResult[];
  summary: {
    totalRequirementCount: number;
    coveredCount: number;
    partialCount: number;
    missingCount: number;
    unverifiableCount: number;
    requiredDistinctionCoverage: {
      covered: number;
      total: number;
    };
    structuredTeachingObjectCoverage: {
      covered: number;
      total: number;
    };
    coverageComplete: boolean;
  };
  telemetry: {
    totalRequirementCount: number;
    coveredCount: number;
    partialCount: number;
    missingCount: number;
    unverifiableCount: number;
    requiredDistinctionsCovered: number;
    requiredDistinctionsTotal: number;
    structuredTeachingObjectsCovered: number;
    structuredTeachingObjectsTotal: number;
    failingRequirementKeys: string[];
    contractFingerprint: string;
    blueprintFingerprint: string;
    validationDurationMs: number;
  };
};

type EducationCoverageValidationInput = {
  generationContract: EducationGenerationContract;
  blueprint: EducationBlueprint;
  assembledEducation: Record<string, unknown>;
  expectedContractFingerprint?: string | null;
  expectedBlueprintFingerprint?: string | null;
};

type SectionObservation = {
  section: EducationSectionId;
  item: unknown;
  itemIndex: number | null;
  text: string;
  record: Record<string, unknown> | null;
};

const SUBSTANTIVE_SECTIONS = new Set<EducationSectionId>([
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
]);

const STRUCTURED_COMPONENT_ALIASES: Record<string, string[]> = {
  role: ['role', 'use', 'purpose', 'content', 'whyItMatters'],
  indication: ['indication', 'when', 'content', 'managementImplication'],
  expectedFinding: ['expectedFinding', 'finding', 'content', 'interpretation'],
  expected_finding: ['expectedFinding', 'finding', 'content', 'interpretation'],
  interpretation: ['interpretation', 'whyItMatters', 'content'],
  limitation: ['limitation', 'limitations', 'doesNotEstablish', 'trapAvoided', 'managementImplication'],
  timing: ['timing', 'when', 'content', 'managementImplication'],
  doesNotEstablish: ['doesNotEstablish', 'limitation', 'limitations', 'trapAvoided'],
  whatItDoesNotEstablish: ['doesNotEstablish', 'limitation', 'limitations', 'trapAvoided'],
};

@Injectable()
export class EducationCoverageValidationService {
  validate(input: EducationCoverageValidationInput): EducationCoverageReport {
    const startedAt = Date.now();
    this.assertFingerprints(input);

    const requirements = input.blueprint.requirements.map((requirement) =>
      this.validateRequirement(requirement, input.assembledEducation),
    );
    this.assertCompleteness(input.blueprint, requirements);
    const summary = this.summary(requirements);
    const failingRequirementKeys = requirements
      .filter((requirement) => requirement.status === 'MISSING')
      .map((requirement) => requirement.requirementKey);

    return {
      contractFingerprint: input.generationContract.sourceFingerprint,
      blueprintFingerprint: input.blueprint.blueprintFingerprint,
      requirements,
      summary,
      telemetry: {
        totalRequirementCount: summary.totalRequirementCount,
        coveredCount: summary.coveredCount,
        partialCount: summary.partialCount,
        missingCount: summary.missingCount,
        unverifiableCount: summary.unverifiableCount,
        requiredDistinctionsCovered:
          summary.requiredDistinctionCoverage.covered,
        requiredDistinctionsTotal: summary.requiredDistinctionCoverage.total,
        structuredTeachingObjectsCovered:
          summary.structuredTeachingObjectCoverage.covered,
        structuredTeachingObjectsTotal:
          summary.structuredTeachingObjectCoverage.total,
        failingRequirementKeys,
        contractFingerprint: input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.blueprint.blueprintFingerprint,
        validationDurationMs: Date.now() - startedAt,
      },
    };
  }

  blockingRequirementKeys(report: EducationCoverageReport): string[] {
    return report.requirements
      .filter((requirement) => requirement.status === 'MISSING')
      .map((requirement) => requirement.requirementKey);
  }

  private validateRequirement(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): EducationRequirementCoverageResult {
    if (requirement.targetSections.length === 0) {
      return this.result(requirement, 'UNVERIFIABLE', [], [], [
        'requirement_has_no_allocated_section',
      ]);
    }

    if (requirement.category === 'required_distinction') {
      return this.validateRequiredDistinction(requirement, education);
    }

    if (requirement.group === 'derived_learning_aid') {
      return this.validateDerivedLearningAid(requirement, education);
    }

    if (requirement.group === 'structured_teaching_object') {
      return this.validateStructuredTeachingObject(requirement, education);
    }

    return this.validateCoreContent(requirement, education);
  }

  private validateRequiredDistinction(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): EducationRequirementCoverageResult {
    const observations = this.observations(requirement, education, {
      includeDerived: false,
    });
    const exact = observations.filter((observation) =>
      this.matchesRequiredDistinction(requirement, observation),
    );
    if (exact.some((observation) => observation.section === requirement.primarySection)) {
      return this.result(
        requirement,
        'COVERED',
        exact,
        this.evidence(exact, 'exact_registry_identity', 'diagnosis identity'),
        [],
      );
    }
    if (exact.length) {
      return this.result(
        requirement,
        'PARTIAL',
        exact,
        this.evidence(exact, 'secondary_mention', 'diagnosis identity'),
        ['primary_realization_missing'],
      );
    }

    const derived = this.observations(requirement, education, {
      sections: ['recallPrompts'],
      includeDerived: true,
    }).filter((observation) =>
      this.containsExactLabel(observation.text, requirement.relatedDiagnosisName),
    );
    const warnings = derived.length
      ? ['derived_learning_aid_cannot_satisfy_substantive_requirement']
      : [];
    return this.result(requirement, 'MISSING', [], [], warnings);
  }

  private validateDerivedLearningAid(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): EducationRequirementCoverageResult {
    const observations = this.matchingObservations(requirement, education, {
      includeDerived: true,
    });
    if (!observations.length) {
      return this.result(requirement, 'MISSING', [], [], []);
    }
    return this.result(
      requirement,
      observations.some((item) => item.section === requirement.primarySection)
        ? 'COVERED'
        : 'PARTIAL',
      observations,
      this.evidence(observations, 'structured_object', 'derived aid'),
      [],
    );
  }

  private validateStructuredTeachingObject(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): EducationRequirementCoverageResult {
    const observations = this.matchingObservations(requirement, education, {
      includeDerived: false,
    });
    const requiredComponents = this.requiredComponents(requirement);
    const primary = observations.filter(
      (observation) => observation.section === requirement.primarySection,
    );
    const matched = primary.length ? primary : observations;
    const { coveredComponents, evidence } = this.componentCoverage(
      requiredComponents,
      matched,
    );

    if (requiredComponents.length) {
      if (coveredComponents.length === requiredComponents.length && primary.length) {
        return this.result(
          requirement,
          'COVERED',
          matched,
          evidence,
          [],
          requiredComponents,
          coveredComponents,
        );
      }
      if (coveredComponents.length > 0 || observations.length > 0) {
        return this.result(
          requirement,
          'PARTIAL',
          matched,
          evidence,
          primary.length ? [] : ['primary_realization_missing'],
          requiredComponents,
          coveredComponents,
        );
      }
      return this.result(
        requirement,
        'MISSING',
        [],
        [],
        [],
        requiredComponents,
        coveredComponents,
      );
    }

    if (primary.some((observation) => observation.record)) {
      return this.result(
        requirement,
        'COVERED',
        primary,
        this.evidence(primary, 'structured_object', 'structured object'),
      );
    }
    if (observations.some((observation) => observation.record)) {
      return this.result(
        requirement,
        'PARTIAL',
        observations,
        this.evidence(observations, 'secondary_mention', 'structured object'),
        ['primary_realization_missing'],
      );
    }
    if (this.hasAmbiguousProse(requirement, education)) {
      return this.result(requirement, 'UNVERIFIABLE', [], [], [
        'prose_only_realization_requires_semantic_review',
      ]);
    }
    return this.result(requirement, 'MISSING', [], [], []);
  }

  private validateCoreContent(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): EducationRequirementCoverageResult {
    const observations = this.matchingObservations(requirement, education, {
      includeDerived: false,
    });
    const primary = observations.filter(
      (observation) => observation.section === requirement.primarySection,
    );
    const structuredPrimary = primary.filter((observation) => observation.record);

    if (structuredPrimary.length) {
      return this.result(
        requirement,
        'COVERED',
        structuredPrimary,
        this.evidence(structuredPrimary, 'structured_object', 'core content'),
      );
    }
    if (observations.some((observation) => observation.record)) {
      return this.result(
        requirement,
        'PARTIAL',
        observations,
        this.evidence(observations, 'secondary_mention', 'core content'),
        ['primary_realization_missing'],
      );
    }
    if (this.hasAmbiguousProse(requirement, education)) {
      return this.result(requirement, 'UNVERIFIABLE', [], [], [
        'prose_only_realization_requires_semantic_review',
      ]);
    }
    return this.result(requirement, 'MISSING', [], [], []);
  }

  private matchingObservations(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
    options: { includeDerived: boolean },
  ): SectionObservation[] {
    return this.observations(requirement, education, options).filter(
      (observation) => this.matchesRequirement(requirement, observation),
    );
  }

  private observations(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
    options: {
      includeDerived: boolean;
      sections?: EducationSectionId[];
    },
  ): SectionObservation[] {
    const sections = options.sections ?? requirement.targetSections;
    const allowedSections = options.includeDerived
      ? sections
      : sections.filter((section) => SUBSTANTIVE_SECTIONS.has(section));
    return allowedSections.flatMap((section) =>
      this.sectionObservations(section, education[section]),
    );
  }

  private sectionObservations(
    section: EducationSectionId,
    value: unknown,
  ): SectionObservation[] {
    if (Array.isArray(value)) {
      return value.map((item, index) => this.observation(section, item, index));
    }
    if (value === null || value === undefined) {
      return [];
    }
    return [this.observation(section, value, null)];
  }

  private observation(
    section: EducationSectionId,
    item: unknown,
    itemIndex: number | null,
  ): SectionObservation {
    const record = this.record(item);
    return {
      section,
      item,
      itemIndex,
      text: this.text(item),
      record,
    };
  }

  private matchesRequirement(
    requirement: EducationBlueprintRequirement,
    observation: SectionObservation,
  ): boolean {
    const anchors = this.anchors(requirement);
    if (!anchors.length) {
      return Boolean(observation.record && observation.text.trim());
    }
    return anchors.some((anchor) => this.containsExactLabel(observation.text, anchor));
  }

  private matchesRequiredDistinction(
    requirement: EducationBlueprintRequirement,
    observation: SectionObservation,
  ): boolean {
    const record = observation.record;
    const expectedId = requirement.relatedDiagnosisRegistryId;
    const expectedName = requirement.relatedDiagnosisName;
    if (!record) {
      return false;
    }
    const ids = [
      record.diagnosisRegistryId,
      record.registryId,
      record.relatedDiagnosisRegistryId,
      record.targetDiagnosisRegistryId,
    ].filter((value): value is string => typeof value === 'string');
    if (expectedId && ids.includes(expectedId)) {
      return true;
    }
    const names = [
      record.diagnosisName,
      record.diagnosis,
      record.title,
      record.label,
      record.name,
    ].filter((value): value is string => typeof value === 'string');
    return Boolean(
      expectedName &&
        names.some(
          (name) => this.normalize(name) === this.normalize(expectedName),
        ),
    );
  }

  private requiredComponents(
    requirement: EducationBlueprintRequirement,
  ): string[] {
    const governed = this.record(requirement.governedContent);
    const expected = this.record(governed?.expectedEvidence);
    if (!expected) {
      return [];
    }
    return Object.keys(expected).filter((key) => this.hasValue(expected[key]));
  }

  private componentCoverage(
    components: string[],
    observations: SectionObservation[],
  ): {
    coveredComponents: string[];
    evidence: EducationCoverageEvidence[];
  } {
    const coveredComponents: string[] = [];
    const evidence: EducationCoverageEvidence[] = [];
    for (const component of components) {
      const matched = observations.find((observation) =>
        this.hasComponent(observation, component),
      );
      if (matched) {
        coveredComponents.push(component);
        evidence.push({
          section: matched.section,
          itemIndex: matched.itemIndex,
          field: component,
          evidenceType: 'structured_field',
          excerpt: this.truncate(this.text(matched.record?.[component] ?? matched.item)),
        });
      }
    }
    return { coveredComponents, evidence };
  }

  private hasComponent(
    observation: SectionObservation,
    component: string,
  ): boolean {
    const record = observation.record;
    if (!record) {
      return false;
    }
    const aliases = STRUCTURED_COMPONENT_ALIASES[component] ?? [component];
    return aliases.some((alias) => this.hasValue(record[alias]));
  }

  private hasAmbiguousProse(
    requirement: EducationBlueprintRequirement,
    education: Record<string, unknown>,
  ): boolean {
    return this.observations(requirement, education, {
      includeDerived: false,
    }).some(
      (observation) =>
        !observation.record && this.matchesRequirement(requirement, observation),
    );
  }

  private anchors(requirement: EducationBlueprintRequirement): string[] {
    const governed = this.record(requirement.governedContent);
    const values = [
      requirement.label,
      requirement.relatedDiagnosisName,
      ...(Array.isArray(governed?.acceptableManifestations)
        ? governed.acceptableManifestations
        : []),
    ];
    return values
      .filter((value): value is string => typeof value === 'string')
      .filter((value) => this.normalize(value).length > 2);
  }

  private evidence(
    observations: SectionObservation[],
    evidenceType: EducationCoverageEvidence['evidenceType'],
    field: string,
  ): EducationCoverageEvidence[] {
    return observations.map((observation) => ({
      section: observation.section,
      itemIndex: observation.itemIndex,
      field,
      evidenceType,
      excerpt: this.truncate(observation.text),
    }));
  }

  private result(
    requirement: EducationBlueprintRequirement,
    status: EducationCoverageStatus,
    observations: SectionObservation[],
    evidence: EducationCoverageEvidence[],
    warnings: string[] = [],
    requiredComponents: string[] = [],
    coveredComponents: string[] = [],
  ): EducationRequirementCoverageResult {
    return {
      requirementKey: requirement.requirementKey,
      status,
      expectedSections: requirement.targetSections,
      observedSections: [...new Set(observations.map((item) => item.section))],
      evidence,
      warnings: [...new Set([...requirement.warnings, ...warnings])],
      requiredComponents,
      coveredComponents,
      ...(requirement.relatedDiagnosisRegistryId
        ? { relatedDiagnosisRegistryId: requirement.relatedDiagnosisRegistryId }
        : {}),
      ...(requirement.relatedDiagnosisName
        ? { relatedDiagnosisName: requirement.relatedDiagnosisName }
        : {}),
    };
  }

  private summary(requirements: EducationRequirementCoverageResult[]) {
    const coveredCount = this.count(requirements, 'COVERED');
    const partialCount = this.count(requirements, 'PARTIAL');
    const missingCount = this.count(requirements, 'MISSING');
    const unverifiableCount = this.count(requirements, 'UNVERIFIABLE');
    const requiredDistinctions = requirements.filter((requirement) =>
      requirement.requirementKey.startsWith('required-distinction:'),
    );
    const structuredTeachingObjects = requirements.filter(
      (requirement) => requirement.requiredComponents.length > 0,
    );
    const totalRequirementCount = requirements.length;
    if (
      totalRequirementCount !==
      coveredCount + partialCount + missingCount + unverifiableCount
    ) {
      throw new BadRequestException(
        'Education coverage status counts do not reconcile',
      );
    }
    return {
      totalRequirementCount,
      coveredCount,
      partialCount,
      missingCount,
      unverifiableCount,
      requiredDistinctionCoverage: {
        covered: requiredDistinctions.filter(
          (requirement) => requirement.status === 'COVERED',
        ).length,
        total: requiredDistinctions.length,
      },
      structuredTeachingObjectCoverage: {
        covered: structuredTeachingObjects.filter(
          (requirement) => requirement.status === 'COVERED',
        ).length,
        total: structuredTeachingObjects.length,
      },
      coverageComplete:
        missingCount === 0 && partialCount === 0 && unverifiableCount === 0,
    };
  }

  private count(
    requirements: EducationRequirementCoverageResult[],
    status: EducationCoverageStatus,
  ): number {
    return requirements.filter((requirement) => requirement.status === status)
      .length;
  }

  private assertCompleteness(
    blueprint: EducationBlueprint,
    requirements: EducationRequirementCoverageResult[],
  ): void {
    const expected = blueprint.requirements.map(
      (requirement) => requirement.requirementKey,
    );
    const actual = requirements.map((requirement) => requirement.requirementKey);
    if (
      expected.length !== actual.length ||
      new Set(actual).size !== actual.length ||
      expected.some((key) => !actual.includes(key))
    ) {
      throw new BadRequestException(
        'Education coverage requirement inventory mismatch',
      );
    }
    if (blueprint.telemetry.totalRequirementCount !== actual.length) {
      throw new BadRequestException(
        'Education coverage telemetry completeness mismatch',
      );
    }
  }

  private assertFingerprints(input: EducationCoverageValidationInput): void {
    if (
      input.generationContract.sourceFingerprint !== input.blueprint.sourceFingerprint
    ) {
      throw new BadRequestException(
        'Education coverage contract and blueprint fingerprints do not match',
      );
    }
    if (
      input.expectedContractFingerprint &&
      input.expectedContractFingerprint !== input.generationContract.sourceFingerprint
    ) {
      throw new BadRequestException(
        'Education coverage contract fingerprint is stale',
      );
    }
    if (
      input.expectedBlueprintFingerprint &&
      input.expectedBlueprintFingerprint !== input.blueprint.blueprintFingerprint
    ) {
      throw new BadRequestException(
        'Education coverage blueprint fingerprint is stale',
      );
    }
  }

  private containsExactLabel(text: string, label: string | undefined): boolean {
    if (!label) {
      return false;
    }
    const normalizedText = ` ${this.normalize(text)} `;
    const normalizedLabel = this.normalize(label);
    return normalizedLabel.length > 2 && normalizedText.includes(` ${normalizedLabel} `);
  }

  private hasValue(value: unknown): boolean {
    if (typeof value === 'string') {
      return value.trim().length > 0;
    }
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    if (value && typeof value === 'object') {
      return Object.keys(value).length > 0;
    }
    return value !== null && value !== undefined;
  }

  private record(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private text(value: unknown): string {
    if (typeof value === 'string') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.text(item)).join(' ');
    }
    if (value && typeof value === 'object') {
      return Object.values(value)
        .map((item) => this.text(item))
        .join(' ');
    }
    return value === null || value === undefined ? '' : String(value);
  }

  private truncate(value: string): string {
    return value.replace(/\s+/g, ' ').trim().slice(0, 180);
  }

  private normalize(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
