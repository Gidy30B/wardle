import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  ChatCompletion,
  ChatCompletionCreateParamsNonStreaming,
} from 'openai/resources/chat/completions';
import {
  CANONICAL_EDUCATION_SECTIONS,
  type EducationBlueprint,
  type EducationBlueprintRequirement,
  type EducationSectionId,
} from './education-blueprint.service';
import type { EducationGenerationContract } from './education-generation-contract.service';

export type EducationSectionGenerationProvenance = {
  section: EducationSectionId;
  requirementKeys: string[];
  contractFingerprint: string;
  blueprintFingerprint: string;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  generatedAt: string;
  durationMs: number;
  warnings: string[];
};

export type EducationSectionGenerationResult = {
  section: EducationSectionId;
  content: unknown;
  requirementKeys: string[];
  warnings: string[];
  provenance: EducationSectionGenerationProvenance;
};

export type EducationSectionGenerationTelemetry = {
  totalPlannedSectionCount: number;
  generatedSectionCount: number;
  modelGeneratedSectionCount: number;
  skippedUnallocatedSectionCount: number;
  skippedUnallocatedSections: EducationSectionId[];
  failedSection: EducationSectionId | null;
  sectionDurationsMs: Partial<Record<EducationSectionId, number>>;
  sectionRequirementCounts: Partial<Record<EducationSectionId, number>>;
  contractFingerprint: string;
  blueprintFingerprint: string;
  assembled: boolean;
};

type SectionRequirementPlan = {
  requirement: EducationBlueprintRequirement;
  realization: 'primary' | 'secondary';
};

type EducationSectionGenerationCompletion = (
  request: ChatCompletionCreateParamsNonStreaming,
  section: EducationSectionId,
) => Promise<ChatCompletion>;

export type EducationSectionGenerationInput = {
  diagnosisRegistryId: string;
  generationContract: EducationGenerationContract;
  blueprint: EducationBlueprint;
  compactGenerationContext: unknown;
  constrainedReasoningContext: unknown;
  exampleCases: unknown;
  schemaContract: unknown;
  editorialPatterns: unknown;
  diagnosis: unknown;
  wholeEducationSchema: {
    properties?: Record<string, unknown>;
  };
  model: string;
  promptVersion: string;
  createCompletion: EducationSectionGenerationCompletion;
};

export type EducationSectionGenerationOutput = {
  draft: Record<string, unknown>;
  sectionResults: EducationSectionGenerationResult[];
  telemetry: EducationSectionGenerationTelemetry;
};

@Injectable()
export class EducationSectionGenerationService {
  async generate(
    input: EducationSectionGenerationInput,
  ): Promise<EducationSectionGenerationOutput> {
    const plannedSections = [...CANONICAL_EDUCATION_SECTIONS];
    const substantiveSections = plannedSections.filter(
      (section) => section !== 'recallPrompts' && section !== 'references',
    );
    const draft: Record<string, unknown> = {};
    const sectionResults: EducationSectionGenerationResult[] = [];
    const sectionDurationsMs: Partial<Record<EducationSectionId, number>> = {};
    const sectionRequirementCounts: Partial<Record<EducationSectionId, number>> =
      {};
    const skippedUnallocatedSections: EducationSectionId[] = [];
    let modelGeneratedSectionCount = 0;
    let failedSection: EducationSectionId | null = null;

    for (const section of substantiveSections) {
      const sectionPlan = this.sectionPlan(input.blueprint, section);
      if (sectionPlan.length === 0) {
        const result = this.skippedUnallocatedSectionResult(input, section);
        draft[section] = result.content;
        sectionResults.push(result);
        sectionDurationsMs[section] = result.provenance.durationMs;
        sectionRequirementCounts[section] = result.requirementKeys.length;
        skippedUnallocatedSections.push(section);
        continue;
      }

      try {
        const result = await this.generateSection(input, section, draft);
        draft[section] = result.content;
        sectionResults.push(result);
        sectionDurationsMs[section] = result.provenance.durationMs;
        sectionRequirementCounts[section] = result.requirementKeys.length;
        modelGeneratedSectionCount += 1;
      } catch (error) {
        failedSection = section;
        throw error;
      }
    }

    try {
      const recallResult = await this.generateSection(
        input,
        'recallPrompts',
        draft,
      );
      draft.recallPrompts = recallResult.content;
      sectionResults.push(recallResult);
      sectionDurationsMs.recallPrompts = recallResult.provenance.durationMs;
      sectionRequirementCounts.recallPrompts =
        recallResult.requirementKeys.length;
      modelGeneratedSectionCount += 1;
    } catch (error) {
      failedSection = 'recallPrompts';
      throw error;
    }

    draft.references = [];
    sectionResults.push(
      this.staticReferencesResult(input, sectionRequirementCounts),
    );

    return {
      draft,
      sectionResults,
      telemetry: {
        totalPlannedSectionCount: plannedSections.length,
        generatedSectionCount: sectionResults.length,
        modelGeneratedSectionCount,
        skippedUnallocatedSectionCount: skippedUnallocatedSections.length,
        skippedUnallocatedSections,
        failedSection,
        sectionDurationsMs,
        sectionRequirementCounts,
        contractFingerprint: input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.blueprint.blueprintFingerprint,
        assembled: true,
      },
    };
  }

  buildRequest(
    input: Omit<EducationSectionGenerationInput, 'createCompletion'>,
    section: EducationSectionId,
    assembledSubstantiveContent: Record<string, unknown>,
  ): ChatCompletionCreateParamsNonStreaming {
    const sectionPlan = this.sectionPlan(input.blueprint, section);
    const requirements = sectionPlan.map((item) => item.requirement);

    return {
      model: input.model,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: `diagnosis_education_${section}`,
          strict: true,
          schema: this.sectionResponseSchema(input.wholeEducationSchema, section),
        },
      },
      messages: [
        {
          role: 'system',
          content: [
            'Generate one diagnosis education section for editorial review.',
            'Return JSON only with exactly the requested section key.',
            'Use the shared Teaching Plan and Education Blueprint as generation constraints, not independent governance authority.',
            'Use PRIMARY requirements for full realization and SECONDARY requirements only for the aspect relevant to this section.',
            'Do not introduce approval, publication, or section-level governance semantics.',
            section === 'recallPrompts'
              ? 'Recall prompts are derived learning aids; do not introduce new clinical claims.'
              : 'Do not ask what to teach; the section requirements already define that.',
          ].join(' '),
        },
        {
          role: 'user',
          content: JSON.stringify({
            task: `Generate only ${section}.`,
            outputOnly: section,
            sharedEducationPlan: {
              diagnosis: input.diagnosis,
              contractFingerprint: input.generationContract.sourceFingerprint,
              blueprintFingerprint: input.blueprint.blueprintFingerprint,
              learningGoals: input.generationContract.learningGoals,
              globalConstraints: input.generationContract.constraints,
              authoritativeTeachingPlan:
                this.compactAuthoritativeTeachingPlan(
                  input.generationContract,
                ),
              plannedSections: CANONICAL_EDUCATION_SECTIONS,
            },
            sectionPlan: {
              section,
              requirementCount: requirements.length,
              requirements: sectionPlan.map((item) => ({
                requirementKey: item.requirement.requirementKey,
                realization: item.realization,
                category: item.requirement.category,
                group: item.requirement.group,
                label: item.requirement.label,
                governedContent: item.requirement.governedContent,
                relatedDiagnosisRegistryId:
                  item.requirement.relatedDiagnosisRegistryId,
                relatedDiagnosisName: item.requirement.relatedDiagnosisName,
                source: item.requirement.source,
                warnings: item.requirement.warnings,
              })),
              requiredDistinctions: requirements
                .filter(
                  (requirement) =>
                    requirement.category === 'required_distinction',
                )
                .map((requirement) => ({
                  requirementKey: requirement.requirementKey,
                  diagnosisRegistryId: requirement.relatedDiagnosisRegistryId,
                  diagnosisName: requirement.relatedDiagnosisName,
                  sourceRuleId: requirement.source.id,
                  sourceRuleRevisionId: requirement.source.revisionId,
                  governedContent: requirement.governedContent,
                })),
            },
            compactGenerationContext: input.compactGenerationContext,
            constrainedReasoningContext: input.constrainedReasoningContext,
            exampleCases: input.exampleCases,
            schemaContract: input.schemaContract,
            editorialPatterns: input.editorialPatterns,
            assembledSubstantiveContent:
              section === 'recallPrompts' ? assembledSubstantiveContent : null,
            constraints: [
              'Return an object with exactly the requested section key.',
              'Do not return the whole Education JSON artifact.',
              'Do not repeat another section unless adding a section-specific layer.',
              'Do not invent discriminator claims absent from governed content or supplied context.',
              'Do not fabricate references or source identity.',
              section === 'investigations'
                ? 'Preserve role, indication, expected finding, interpretation, limitation, timing, and what the test does not establish only when supported by governed content or supplied context.'
                : null,
              section === 'recallPrompts'
                ? 'Base prompts only on the authoritative contract plus assembled substantive Education content.'
                : null,
            ].filter(Boolean),
          }),
        },
      ],
    };
  }

  private async generateSection(
    input: EducationSectionGenerationInput,
    section: EducationSectionId,
    assembledSubstantiveContent: Record<string, unknown>,
  ): Promise<EducationSectionGenerationResult> {
    const startedAt = Date.now();
    const request = this.buildRequest(input, section, assembledSubstantiveContent);
    const completion = await input.createCompletion(request, section);
    const content = completion.choices[0]?.message?.content;
    const parsed = this.parseSectionResponse(content, section);
    const sectionPlan = this.sectionPlan(input.blueprint, section);
    const requirementKeys = sectionPlan.map(
      (item) => item.requirement.requirementKey,
    );
    const warnings =
      sectionPlan.length === 0 ? ['no_blueprint_requirements_for_section'] : [];

    return {
      section,
      content: parsed[section],
      requirementKeys,
      warnings,
      provenance: {
        section,
        requirementKeys,
        contractFingerprint: input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.blueprint.blueprintFingerprint,
        model: input.model,
        promptVersion: input.promptVersion,
        schemaVersion: 'diagnosis_education_draft.section.v1',
        generatedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        warnings,
      },
    };
  }

  private skippedUnallocatedSectionResult(
    input: EducationSectionGenerationInput,
    section: EducationSectionId,
  ): EducationSectionGenerationResult {
    return {
      section,
      content: this.canonicalEmptySection(input.wholeEducationSchema, section),
      requirementKeys: [],
      warnings: ['no_blueprint_requirements_for_section'],
      provenance: {
        section,
        requirementKeys: [],
        contractFingerprint: input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.blueprint.blueprintFingerprint,
        model: input.model,
        promptVersion: input.promptVersion,
        schemaVersion: 'diagnosis_education_draft.section.v1',
        generatedAt: new Date().toISOString(),
        durationMs: 0,
        warnings: ['no_blueprint_requirements_for_section'],
      },
    };
  }

  private canonicalEmptySection(
    wholeSchema: EducationSectionGenerationInput['wholeEducationSchema'],
    section: EducationSectionId,
  ): unknown {
    const sectionSchema = wholeSchema.properties?.[section] as
      | { type?: unknown }
      | undefined;
    if (!sectionSchema) {
      throw new BadRequestException(
        `No canonical Education schema is available for ${section}`,
      );
    }
    return sectionSchema.type === 'object' ? {} : [];
  }
  private sectionPlan(
    blueprint: EducationBlueprint,
    section: EducationSectionId,
  ): SectionRequirementPlan[] {
    return blueprint.requirements
      .filter((requirement) => requirement.targetSections.includes(section))
      .map((requirement) => ({
        requirement,
        realization:
          requirement.primarySection === section ? 'primary' : 'secondary',
      }));
  }

  private sectionResponseSchema(
    wholeSchema: EducationSectionGenerationInput['wholeEducationSchema'],
    section: EducationSectionId,
  ) {
    const sectionSchema = wholeSchema.properties?.[section];
    if (!sectionSchema) {
      throw new BadRequestException(
        `No canonical Education schema is available for ${section}`,
      );
    }

    return {
      type: 'object',
      additionalProperties: false,
      required: [section],
      properties: {
        [section]: sectionSchema,
      },
    };
  }

  private parseSectionResponse(
    content: string | null | undefined,
    section: EducationSectionId,
  ): Record<string, unknown> {
    if (!content) {
      throw new BadRequestException(`AI returned an empty ${section} draft`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new BadRequestException(`AI returned invalid ${section} JSON`);
    }

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      !(section in parsed)
    ) {
      throw new BadRequestException(
        `AI returned invalid ${section} section shape`,
      );
    }

    const keys = Object.keys(parsed);
    if (keys.length !== 1 || keys[0] !== section) {
      throw new BadRequestException(
        `AI returned extra keys for ${section} section`,
      );
    }

    return parsed as Record<string, unknown>;
  }

  private compactAuthoritativeTeachingPlan(
    contract: EducationGenerationContract,
  ) {
    return {
      sourceFingerprint: contract.sourceFingerprint,
      teachingRuleCount: contract.telemetry.authoritativeTeachingRuleCount,
      requiredDistinctionCount: contract.telemetry.requiredDistinctionCount,
      teachingPoints: contract.teachingPoints.map((point) => ({
        ruleId: point.ruleId,
        revisionId: point.revisionId,
        type: point.type,
        title: point.title,
        rationale: point.rationale,
        requiredDifferentials: point.requiredDifferentials,
      })),
      requiredDistinctions: contract.requiredDistinctions,
    };
  }

  private staticReferencesResult(
    input: EducationSectionGenerationInput,
    counts: Partial<Record<EducationSectionId, number>>,
  ): EducationSectionGenerationResult {
    counts.references = 0;

    return {
      section: 'references',
      content: [],
      requirementKeys: [],
      warnings: ['references_preserved_empty_to_avoid_fabricated_sources'],
      provenance: {
        section: 'references',
        requirementKeys: [],
        contractFingerprint: input.generationContract.sourceFingerprint,
        blueprintFingerprint: input.blueprint.blueprintFingerprint,
        model: input.model,
        promptVersion: input.promptVersion,
        schemaVersion: 'diagnosis_education_draft.section.v1',
        generatedAt: new Date().toISOString(),
        durationMs: 0,
        warnings: ['references_preserved_empty_to_avoid_fabricated_sources'],
      },
    };
  }
}
