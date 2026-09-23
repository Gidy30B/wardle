import { BadRequestException, Injectable } from '@nestjs/common';
import {
  CANONICAL_EDUCATION_SECTIONS,
  type EducationBlueprint,
  type EducationSectionId,
} from './education-blueprint.service';
import type { EducationCoverageReport } from './education-coverage-validation.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

export type EducationArtifactFindingSource = 'DETERMINISTIC' | 'MODEL_REVIEW';
export type EducationArtifactFindingSeverity =
  | 'CRITICAL'
  | 'MAJOR'
  | 'MINOR'
  | 'INFO';

export type EducationArtifactFinding = {
  findingId: string;
  source: EducationArtifactFindingSource;
  category: string;
  severity: EducationArtifactFindingSeverity;
  section: EducationSectionId | null;
  relatedSections: EducationSectionId[];
  requirementKeys: string[];
  description: string;
  evidence: string[];
  recommendedAction: string;
  repairable: boolean;
};

export type EducationArtifactValidationReport = {
  contractFingerprint: string;
  blueprintFingerprint: string;
  deterministicFindings: EducationArtifactFinding[];
  clinicalReviewFindings: EducationArtifactFinding[];
  summary: {
    critical: number;
    major: number;
    minor: number;
    informational: number;
    repairable: number;
    blocking: number;
  };
  affectedSections: EducationSectionId[];
  validationStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'BLOCKED';
  telemetry: {
    deterministicFindingCount: number;
    modelFindingCount: number;
    severityCounts: Record<EducationArtifactFindingSeverity, number>;
    sectionsAffected: EducationSectionId[];
    blockingFindingIds: string[];
    repairableFindingIds: string[];
    contractFingerprint: string;
    blueprintFingerprint: string;
    validationDurationMs: number;
  };
};

export type EducationArtifactValidationInput = {
  generationContract: EducationGenerationContract;
  blueprint: EducationBlueprint;
  coverageReport: EducationCoverageReport;
  education: Record<string, unknown>;
  clinicalReviewFindings?: EducationArtifactFinding[];
};

const SECTION_SET = new Set<EducationSectionId>(CANONICAL_EDUCATION_SECTIONS);
const SUBSTANTIVE_SECTIONS = CANONICAL_EDUCATION_SECTIONS.filter(
  (section) => section !== 'recallPrompts' && section !== 'references',
);

@Injectable()
export class EducationArtifactValidationService {
  validate(
    input: EducationArtifactValidationInput,
  ): EducationArtifactValidationReport {
    const startedAt = Date.now();
    this.assertFingerprintContinuity(input);
    const deterministicFindings = this.deterministicFindings(input);
    const clinicalReviewFindings = input.clinicalReviewFindings ?? [];

    return this.report({
      input,
      deterministicFindings,
      clinicalReviewFindings,
      validationDurationMs: Date.now() - startedAt,
    });
  }

  parseClinicalReviewResponse(content: string | null | undefined): {
    findings: EducationArtifactFinding[];
  } {
    if (!content) {
      throw new BadRequestException('AI returned an empty Education review');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new BadRequestException('AI returned invalid Education review JSON');
    }

    const record = this.record(parsed);
    const findings = Array.isArray(record?.findings) ? record.findings : null;
    if (!findings) {
      throw new BadRequestException('AI returned invalid Education review shape');
    }

    return {
      findings: findings.map((finding, index) =>
        this.modelFinding(finding, index),
      ),
    };
  }

  blockingFindings(
    report: EducationArtifactValidationReport,
  ): EducationArtifactFinding[] {
    return [...report.deterministicFindings, ...report.clinicalReviewFindings]
      .filter((finding) => this.isBlocking(finding));
  }

  repairableBlockingFindings(
    report: EducationArtifactValidationReport,
  ): EducationArtifactFinding[] {
    return this.blockingFindings(report).filter((finding) => finding.repairable);
  }

  reviewResponseSchema() {
    return {
      type: 'object',
      additionalProperties: false,
      required: ['findings'],
      properties: {
        findings: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: [
              'severity',
              'category',
              'section',
              'relatedSections',
              'requirementKeys',
              'problem',
              'whyItMatters',
              'repairInstruction',
              'evidence',
              'repairable',
            ],
            properties: {
              severity: {
                type: 'string',
                enum: ['CRITICAL', 'MAJOR', 'MINOR', 'INFO'],
              },
              category: { type: 'string' },
              section: {
                anyOf: [
                  { type: 'string', enum: CANONICAL_EDUCATION_SECTIONS },
                  { type: 'null' },
                ],
              },
              relatedSections: {
                type: 'array',
                items: { type: 'string', enum: CANONICAL_EDUCATION_SECTIONS },
              },
              requirementKeys: { type: 'array', items: { type: 'string' } },
              problem: { type: 'string' },
              whyItMatters: { type: 'string' },
              repairInstruction: { type: 'string' },
              evidence: { type: 'array', items: { type: 'string' } },
              repairable: { type: 'boolean' },
            },
          },
        },
      },
    };
  }

  private deterministicFindings(
    input: EducationArtifactValidationInput,
  ): EducationArtifactFinding[] {
    return [
      ...this.sectionIntegrityFindings(input),
      ...this.unallocatedSectionContentFindings(input),
      ...this.duplicateStructuredItemFindings(input.education),
      ...this.requiredDistinctionFindings(input),
      ...this.derivedLearningAidFindings(input.education),
      ...this.referencesFindings(input.education),
    ];
  }

  private unallocatedSectionContentFindings(
    input: EducationArtifactValidationInput,
  ): EducationArtifactFinding[] {
    const findings: EducationArtifactFinding[] = [];
    for (const section of SUBSTANTIVE_SECTIONS) {
      const plannedRequirementCount = input.blueprint.requirements.filter(
        (requirement) => requirement.targetSections.includes(section),
      ).length;
      if (
        plannedRequirementCount === 0 &&
        !this.isEmptySubstantiveContent(input.education[section])
      ) {
        findings.push(
          this.finding({
            id: `deterministic:unallocated-section-content:${section}`,
            category: 'UNALLOCATED_SECTION_CONTENT',
            severity: 'MAJOR',
            section,
            description: `${section} contains learner-facing content even though the Education Blueprint allocated no requirements to that section.`,
            evidence: [this.truncate(this.text(input.education[section]))],
            recommendedAction:
              'Clear the section to its canonical empty representation unless a governed Blueprint requirement is allocated to it.',
            repairable: true,
          }),
        );
      }
    }
    return findings;
  }
  private sectionIntegrityFindings(
    input: EducationArtifactValidationInput,
  ): EducationArtifactFinding[] {
    const findings: EducationArtifactFinding[] = [];
    const education = input.education;
    for (const section of CANONICAL_EDUCATION_SECTIONS) {
      if (!(section in education)) {
        findings.push(
          this.finding({
            id: `deterministic:missing-section:${section}`,
            category: 'canonical_section_integrity',
            severity: 'CRITICAL',
            section,
            description: `Canonical section ${section} is absent from the assembled Education artifact.`,
            evidence: [],
            recommendedAction: `Regenerate or repair ${section} within the canonical schema.`,
            repairable: true,
          }),
        );
      }
    }

    for (const section of SUBSTANTIVE_SECTIONS) {
      const plannedRequirementCount = input.blueprint.requirements.filter(
        (requirement) => requirement.targetSections.includes(section),
      ).length;
      if (
        plannedRequirementCount > 0 &&
        this.isEmptySubstantiveContent(education[section])
      ) {
        findings.push(
          this.finding({
            id: `deterministic:empty-substantive-section:${section}`,
            category: 'empty_substantive_content',
            severity: 'MAJOR',
            section,
            description: `${section} contains no substantive learner-facing content.`,
            evidence: [],
            recommendedAction: `Repair ${section} without changing unrelated sections.`,
            repairable: true,
          }),
        );
      }
    }

    return findings;
  }

  private duplicateStructuredItemFindings(
    education: Record<string, unknown>,
  ): EducationArtifactFinding[] {
    const findings: EducationArtifactFinding[] = [];
    for (const section of SUBSTANTIVE_SECTIONS) {
      const items = Array.isArray(education[section])
        ? (education[section] as unknown[])
        : [];
      const seen = new Map<string, number>();
      items.forEach((item, index) => {
        const fingerprint = this.duplicateFingerprint(item);
        if (!fingerprint || fingerprint.length < 30) {
          return;
        }
        const existing = seen.get(fingerprint);
        if (existing === undefined) {
          seen.set(fingerprint, index);
          return;
        }
        findings.push(
          this.finding({
            id: `deterministic:duplicate:${section}:${existing}:${index}`,
            category: 'duplicate_structured_item',
            severity: 'MINOR',
            section,
            description: `${section} contains duplicate or near-identical structured items.`,
            evidence: [
              this.truncate(this.text(items[existing])),
              this.truncate(this.text(item)),
            ],
            recommendedAction:
              'Consolidate the duplicate only if governed coverage is preserved.',
            repairable: true,
          }),
        );
      });
    }
    return findings;
  }

  private requiredDistinctionFindings(
    input: EducationArtifactValidationInput,
  ): EducationArtifactFinding[] {
    return input.generationContract.requiredDistinctions.flatMap((distinction) => {
      const distinctionResults = input.coverageReport.requirements.filter(
        (requirement) =>
          requirement.relatedDiagnosisRegistryId ===
            distinction.diagnosisRegistryId ||
          requirement.relatedDiagnosisName === distinction.diagnosisName,
      );
      const covered = distinctionResults.some(
        (requirement) => requirement.status === 'COVERED',
      );
      if (covered) {
        return [];
      }
      return [
        this.finding({
          id: `deterministic:required-distinction-continuity:${distinction.diagnosisRegistryId}`,
          category: 'required_distinction_identity_continuity',
          severity: 'CRITICAL',
          section: 'differentials',
          requirementKeys: distinctionResults.map(
            (requirement) => requirement.requirementKey,
          ),
          description: `Required distinction identity is not continuously covered: ${distinction.diagnosisName}.`,
          evidence: [distinction.diagnosisRegistryId],
          recommendedAction:
            'Repair differentials while preserving the exact required Registry identity.',
          repairable: true,
        }),
      ];
    });
  }

  private derivedLearningAidFindings(
    education: Record<string, unknown>,
  ): EducationArtifactFinding[] {
    const substantiveText = this.normalizedText(
      Object.fromEntries(
        SUBSTANTIVE_SECTIONS.map((section) => [section, education[section]]),
      ),
    );
    const prompts = Array.isArray(education.recallPrompts)
      ? education.recallPrompts
      : [];
    const findings: EducationArtifactFinding[] = [];
    prompts.forEach((prompt, index) => {
      const answer = this.normalizedText(this.record(prompt)?.answer);
      if (
        answer &&
        answer.length > 20 &&
        this.hasHighRiskDerivedClaim(answer) &&
        !substantiveText.includes(answer)
      ) {
        findings.push(
          this.finding({
            id: `deterministic:derived-claim:${index}`,
            category: 'derived_learning_aid_unsupported_claim',
            severity: 'MAJOR',
            section: 'recallPrompts',
            description:
              'Recall prompt answer introduces material not present in substantive Education sections.',
            evidence: [this.truncate(this.text(prompt))],
            recommendedAction:
              'Repair the recall prompt to derive only from substantive generated content.',
            repairable: true,
          }),
        );
      }
    });
    return findings;
  }

  private referencesFindings(
    education: Record<string, unknown>,
  ): EducationArtifactFinding[] {
    const references = education.references;
    if (!Array.isArray(references)) {
      return [
        this.finding({
          id: 'deterministic:malformed-references',
          category: 'reference_integrity',
          severity: 'MAJOR',
          section: 'references',
          description: 'References section is not an array.',
          evidence: [],
          recommendedAction:
            'Repair references to the canonical array shape without fabricating citations.',
          repairable: true,
        }),
      ];
    }
    return references
      .filter((reference) => {
        if (typeof reference === 'string') {
          return reference.trim().length === 0;
        }
        return !this.record(reference);
      })
      .map((reference, index) =>
        this.finding({
          id: `deterministic:malformed-reference:${index}`,
          category: 'reference_integrity',
          severity: 'MINOR',
          section: 'references',
          description: 'Reference entry is malformed.',
          evidence: [this.truncate(this.text(reference))],
          recommendedAction:
            'Remove malformed reference entries rather than inventing replacements.',
          repairable: true,
        }),
      );
  }

  private assertFingerprintContinuity(
    input: EducationArtifactValidationInput,
  ): void {
    if (
      input.generationContract.sourceFingerprint !== input.blueprint.sourceFingerprint
    ) {
      throw new BadRequestException(
        'Education artifact contract and blueprint fingerprints do not match',
      );
    }
    if (
      input.coverageReport.contractFingerprint !==
      input.generationContract.sourceFingerprint
    ) {
      throw new BadRequestException(
        'Education artifact coverage contract fingerprint is stale',
      );
    }
    if (
      input.coverageReport.blueprintFingerprint !== input.blueprint.blueprintFingerprint
    ) {
      throw new BadRequestException(
        'Education artifact coverage blueprint fingerprint is stale',
      );
    }
  }

  private modelFinding(value: unknown, index: number): EducationArtifactFinding {
    const record = this.record(value);
    if (!record) {
      throw new BadRequestException('AI returned invalid Education finding');
    }
    const severity = record.severity;
    const section = record.section;
    if (!this.isSeverity(severity)) {
      throw new BadRequestException('AI returned invalid finding severity');
    }
    if (section !== null && !this.isSection(section)) {
      throw new BadRequestException('AI returned invalid finding section');
    }

    const problem = this.nonEmptyString(record.problem, 'problem');
    const whyItMatters = this.nonEmptyString(record.whyItMatters, 'whyItMatters');
    const repairInstruction = this.nonEmptyString(
      record.repairInstruction,
      'repairInstruction',
    );
    if (typeof record.repairable !== 'boolean') {
      throw new BadRequestException('AI returned invalid repairable flag');
    }

    return {
      findingId: `model:${index}:${this.slug(record.category)}:${this.slug(problem)}`,
      source: 'MODEL_REVIEW',
      category: this.nonEmptyString(record.category, 'category'),
      severity,
      section,
      relatedSections: this.sections(record.relatedSections),
      requirementKeys: this.strings(record.requirementKeys),
      description: `${problem} ${whyItMatters}`.trim(),
      evidence: this.strings(record.evidence).map((item) =>
        this.truncate(item),
      ),
      recommendedAction: repairInstruction,
      repairable: record.repairable,
    };
  }

  private report(input: {
    input: EducationArtifactValidationInput;
    deterministicFindings: EducationArtifactFinding[];
    clinicalReviewFindings: EducationArtifactFinding[];
    validationDurationMs: number;
  }): EducationArtifactValidationReport {
    const findings = [
      ...input.deterministicFindings,
      ...input.clinicalReviewFindings,
    ];
    const severityCounts = {
      CRITICAL: findings.filter((finding) => finding.severity === 'CRITICAL').length,
      MAJOR: findings.filter((finding) => finding.severity === 'MAJOR').length,
      MINOR: findings.filter((finding) => finding.severity === 'MINOR').length,
      INFO: findings.filter((finding) => finding.severity === 'INFO').length,
    };
    const blockingFindings = findings.filter((finding) =>
      this.isBlocking(finding),
    );
    const repairableFindings = findings.filter((finding) => finding.repairable);
    const affectedSections = [
      ...new Set(
        findings.flatMap((finding) => [
          ...(finding.section ? [finding.section] : []),
          ...finding.relatedSections,
        ]),
      ),
    ];

    return {
      contractFingerprint: input.input.generationContract.sourceFingerprint,
      blueprintFingerprint: input.input.blueprint.blueprintFingerprint,
      deterministicFindings: input.deterministicFindings,
      clinicalReviewFindings: input.clinicalReviewFindings,
      summary: {
        critical: severityCounts.CRITICAL,
        major: severityCounts.MAJOR,
        minor: severityCounts.MINOR,
        informational: severityCounts.INFO,
        repairable: repairableFindings.length,
        blocking: blockingFindings.length,
      },
      affectedSections,
      validationStatus: blockingFindings.length
        ? 'BLOCKED'
        : findings.length
          ? 'PASS_WITH_WARNINGS'
          : 'PASS',
      telemetry: {
        deterministicFindingCount: input.deterministicFindings.length,
        modelFindingCount: input.clinicalReviewFindings.length,
        severityCounts,
        sectionsAffected: affectedSections,
        blockingFindingIds: blockingFindings.map((finding) => finding.findingId),
        repairableFindingIds: repairableFindings.map(
          (finding) => finding.findingId,
        ),
        contractFingerprint: input.input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.input.blueprint.blueprintFingerprint,
        validationDurationMs: input.validationDurationMs,
      },
    };
  }

  private isBlocking(finding: EducationArtifactFinding): boolean {
    return finding.severity === 'CRITICAL' || finding.severity === 'MAJOR';
  }

  private finding(input: {
    id: string;
    category: string;
    severity: EducationArtifactFindingSeverity;
    section: EducationSectionId | null;
    relatedSections?: EducationSectionId[];
    requirementKeys?: string[];
    description: string;
    evidence: string[];
    recommendedAction: string;
    repairable: boolean;
  }): EducationArtifactFinding {
    return {
      findingId: input.id,
      source: 'DETERMINISTIC',
      category: input.category,
      severity: input.severity,
      section: input.section,
      relatedSections: input.relatedSections ?? [],
      requirementKeys: input.requirementKeys ?? [],
      description: input.description,
      evidence: input.evidence,
      recommendedAction: input.recommendedAction,
      repairable: input.repairable,
    };
  }

  private isEmptySubstantiveContent(value: unknown): boolean {
    if (Array.isArray(value)) {
      return value.length === 0;
    }
    if (typeof value === 'string') {
      return value.trim().length === 0;
    }
    if (value && typeof value === 'object') {
      return this.text(value).trim().length === 0;
    }
    return value === null || value === undefined;
  }

  private sections(value: unknown): EducationSectionId[] {
    return this.strings(value).filter((item): item is EducationSectionId =>
      this.isSection(item),
    );
  }

  private strings(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }

  private isSection(value: unknown): value is EducationSectionId {
    return typeof value === 'string' && SECTION_SET.has(value as EducationSectionId);
  }

  private isSeverity(value: unknown): value is EducationArtifactFindingSeverity {
    return (
      value === 'CRITICAL' ||
      value === 'MAJOR' ||
      value === 'MINOR' ||
      value === 'INFO'
    );
  }

  private nonEmptyString(value: unknown, field: string): string {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    throw new BadRequestException(`AI returned invalid finding ${field}`);
  }

  private record(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private normalizedText(value: unknown): string {
    return this.text(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private duplicateFingerprint(value: unknown): string {
    const record = this.record(value);
    if (!record) {
      return this.normalizedText(value);
    }
    const { id, ...semanticRecord } = record;
    void id;
    return this.normalizedText(semanticRecord);
  }

  private hasHighRiskDerivedClaim(value: string): boolean {
    return /\b(?:excludes?|rules out|confirms?|diagnostic of|proves?|always|never|all cases)\b/.test(
      value,
    );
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
    return value.replace(/\s+/g, ' ').trim().slice(0, 220);
  }

  private slug(value: unknown): string {
    return String(value ?? 'unknown')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
  }
}
