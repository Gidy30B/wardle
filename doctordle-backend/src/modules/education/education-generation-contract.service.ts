import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import {
  DiagnosisRegistryLifecyclePolicyService,
  type AuthoritativeScaffoldTeachingRule,
} from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';
import { stableStringify } from '../editorial-governance/governed-command';

export type EducationGenerationContractTeachingRule = {
  ruleId: string;
  stableKey: string | null;
  revisionId: string;
  revisionNumber: number | null;
  materialHash: string;
  approvalDecisionId: string;
  type: string;
  title: string;
  rationale: string | null;
  importance: string;
  acceptableManifestations: string[];
  requiredDifferentials: EducationGenerationRequiredDifferential[];
  expectedEvidence: Prisma.JsonValue | null;
  difficultyHints: Prisma.JsonValue | null;
  appliesToEducation: boolean;
  appliesToCaseGeneration: boolean;
};

export type EducationGenerationRequiredDifferential = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  sourceRuleId: string;
  sourceRuleRevisionId: string;
};

export type EducationGenerationContract = {
  diagnosis: {
    diagnosisRegistryId: string;
    name: string;
    canonicalName: string;
  };
  authority: {
    editorialBrief: {
      id: string;
      version: number;
      materialHash: string;
      approvalDecisionId: string;
    } | null;
    teachingRules: Array<{
      ruleId: string;
      revisionId: string;
      materialHash: string;
      approvalDecisionId: string;
      type: string;
    }>;
  };
  learningGoals: string[];
  teachingPoints: EducationGenerationContractTeachingRule[];
  requiredDistinctions: EducationGenerationRequiredDifferential[];
  constraints: {
    cautions: string[];
    requiredMimics: Array<{
      diagnosisRegistryId: string;
      diagnosisName: string;
      source: 'editorial_brief.requiredMimicIds';
      teachingRuleSatisfied: boolean;
    }>;
  };
  telemetry: {
    authoritativeTeachingRuleCount: number;
    requiredDistinctionCount: number;
    governedTeachingRulesPresent: boolean;
    exactCurrentBriefPresent: boolean;
  };
  sourceFingerprint: string;
};

@Injectable()
export class EducationGenerationContractService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecyclePolicy: DiagnosisRegistryLifecyclePolicyService,
  ) {}

  async compile(
    diagnosisRegistryId: string,
  ): Promise<EducationGenerationContract> {
    const scaffold =
      await this.lifecyclePolicy.getAuthoritativeScaffoldContract(
        diagnosisRegistryId,
      );
    const requiredMimicIds = scaffold.requiredObligations.map(
      (obligation) => obligation.artifactId,
    );
    const ruleDifferentialIds = scaffold.teachingRules.flatMap((rule) =>
      this.requiredDifferentialIds(rule.requiredDifferentials),
    );
    const labelById = await this.registryLabels([
      ...requiredMimicIds,
      ...ruleDifferentialIds,
    ]);

    const teachingPoints = scaffold.teachingRules.map((rule) =>
      this.toTeachingPoint(rule, labelById),
    );
    const requiredDistinctions = this.uniqueDistinctions(
      teachingPoints.flatMap((point) => point.requiredDifferentials),
    );
    const satisfiedRequiredMimicIds = new Set(
      scaffold.satisfiedObligations.map((obligation) => obligation.artifactId),
    );
    const learningGoals = this.stringArray(
      scaffold.editorialBrief?.learningGoals,
    );
    const cautions = [
      ...this.stringArray(scaffold.editorialBrief?.educationGuidance),
      ...this.stringArray(scaffold.editorialBrief?.difficultyGuidance),
    ];

    const contract: EducationGenerationContract = {
      diagnosis: {
        diagnosisRegistryId: scaffold.diagnosis.diagnosisRegistryId,
        name:
          scaffold.diagnosis.displayLabel || scaffold.diagnosis.canonicalName,
        canonicalName: scaffold.diagnosis.canonicalName,
      },
      authority: {
        editorialBrief: scaffold.editorialBrief
          ? {
              id: scaffold.editorialBrief.id,
              version: scaffold.editorialBrief.version,
              materialHash: scaffold.editorialBrief.materialHash,
              approvalDecisionId: scaffold.editorialBrief.approvalDecisionId,
            }
          : null,
        teachingRules: teachingPoints.map((point) => ({
          ruleId: point.ruleId,
          revisionId: point.revisionId,
          materialHash: point.materialHash,
          approvalDecisionId: point.approvalDecisionId,
          type: point.type,
        })),
      },
      learningGoals,
      teachingPoints,
      requiredDistinctions,
      constraints: {
        cautions,
        requiredMimics: requiredMimicIds.map((id) => ({
          diagnosisRegistryId: id,
          diagnosisName: labelById.get(id) ?? id,
          source: 'editorial_brief.requiredMimicIds',
          teachingRuleSatisfied: satisfiedRequiredMimicIds.has(id),
        })),
      },
      telemetry: {
        authoritativeTeachingRuleCount: teachingPoints.length,
        requiredDistinctionCount: requiredDistinctions.length,
        governedTeachingRulesPresent: teachingPoints.length > 0,
        exactCurrentBriefPresent: Boolean(scaffold.editorialBrief),
      },
      sourceFingerprint: '',
    };

    return {
      ...contract,
      sourceFingerprint: this.sourceFingerprint(contract),
    };
  }

  private toTeachingPoint(
    rule: AuthoritativeScaffoldTeachingRule,
    labelById: Map<string, string>,
  ): EducationGenerationContractTeachingRule {
    return {
      ruleId: rule.ruleId,
      stableKey: rule.stableKey,
      revisionId: rule.revisionId,
      revisionNumber: rule.revisionNumber ?? null,
      materialHash: rule.materialHash,
      approvalDecisionId: rule.approvalDecisionId,
      type: rule.category,
      title: rule.title,
      rationale: rule.rationale,
      importance: rule.importance,
      acceptableManifestations: this.stringArray(rule.acceptableManifestations),
      requiredDifferentials: this.requiredDifferentialIds(
        rule.requiredDifferentials,
      ).map((diagnosisRegistryId) => ({
        diagnosisRegistryId,
        diagnosisName: labelById.get(diagnosisRegistryId) ?? diagnosisRegistryId,
        sourceRuleId: rule.ruleId,
        sourceRuleRevisionId: rule.revisionId,
      })),
      expectedEvidence: rule.expectedEvidence,
      difficultyHints: rule.difficultyHints,
      appliesToEducation: rule.appliesToEducation,
      appliesToCaseGeneration: rule.appliesToCaseGeneration,
    };
  }

  private async registryLabels(ids: string[]): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    if (!uniqueIds.length) {
      return new Map();
    }

    const rows = await this.prisma.diagnosisRegistry.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, displayLabel: true, canonicalName: true },
    });

    return new Map(
      rows.map((row) => [
        row.id,
        row.displayLabel || row.canonicalName || row.id,
      ]),
    );
  }

  private requiredDifferentialIds(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .map((item) => {
        if (!item || typeof item !== 'object') {
          return null;
        }
        const record = item as Record<string, unknown>;
        const id =
          record.diagnosisRegistryId ??
          record.registryId ??
          record.requiredMimicRegistryId;
        return typeof id === 'string' && id.trim() ? id.trim() : null;
      })
      .filter((item): item is string => Boolean(item));
  }

  private uniqueDistinctions(
    values: EducationGenerationRequiredDifferential[],
  ): EducationGenerationRequiredDifferential[] {
    const seen = new Set<string>();
    return values.filter((value) => {
      const key = [
        value.diagnosisRegistryId,
        value.sourceRuleId,
        value.sourceRuleRevisionId,
      ].join(':');
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private stringArray(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }

  private sourceFingerprint(contract: EducationGenerationContract): string {
    return createHash('sha256')
      .update(
        stableStringify({
          editorialBrief: contract.authority.editorialBrief
            ? {
                version: contract.authority.editorialBrief.version,
                materialHash: contract.authority.editorialBrief.materialHash,
              }
            : null,
          teachingRules: contract.authority.teachingRules.map((rule) => ({
            revisionId: rule.revisionId,
            materialHash: rule.materialHash,
          })),
          requiredDistinctions: contract.requiredDistinctions.map(
            (distinction) => distinction.diagnosisRegistryId,
          ),
        }),
      )
      .digest('hex');
  }
}
