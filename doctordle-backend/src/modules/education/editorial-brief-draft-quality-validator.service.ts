import { Injectable } from '@nestjs/common';

export type EditorialBriefValidationStatus =
  | 'PASS'
  | 'PASS_WITH_WARNINGS'
  | 'BLOCKED';

export type EditorialBriefQualitySignal =
  | 'model_generated'
  | 'diagnosis_identity_present'
  | 'diagnosis_specific'
  | 'diagnostic_reasoning_present'
  | 'mimic_discriminators_present'
  | 'investigation_roles_present'
  | 'management_principles_present'
  | 'evidence_expected'
  | 'editor_review_required';

export type EditorialBriefValidationFinding = {
  code: string;
  severity: 'blocker' | 'warning' | 'info';
  domain:
    | 'IDENTITY'
    | 'LEARNING_GOALS'
    | 'CLINICAL_PATTERN'
    | 'DIFFERENTIAL_REASONING'
    | 'INTERNAL_CONSISTENCY'
    | 'INVESTIGATIONS'
    | 'MANAGEMENT'
    | 'RESOLUTION'
    | 'PROVENANCE';
  message: string;
  affectedPaths: string[];
  excerpts?: string[];
  remediation?: string;
  confidence?: 'high' | 'medium' | 'low';
};

export type EditorialBriefDraftValidationResult = {
  status: EditorialBriefValidationStatus;
  blockers: string[];
  warnings: string[];
  findings: EditorialBriefValidationFinding[];
  blockerFindings: EditorialBriefValidationFinding[];
  warningFindings: EditorialBriefValidationFinding[];
  infoFindings: EditorialBriefValidationFinding[];
  qualitySignals: EditorialBriefQualitySignal[];
};

export type EditorialBriefDraftForValidation = {
  targetDiagnosis: string | null;
  educationalScope: string | null;
  learningGoals: string[];
  coreClinicalPattern: string | null;
  importantMimics: Array<{
    diagnosis: string;
    whyConfused: string;
    keyDiscriminator: string;
  }>;
  highValueFindings: Array<{
    finding: string;
    diagnosticRole: string;
    whyItMatters: string;
  }>;
  keyInvestigations: Array<{
    investigation: string;
    clinicalQuestion?: string;
    role: string;
    priority?: string;
    expectedInterpretation: string;
    caution: string;
  }>;
  managementAnchors: Array<{
    principle: string;
    reason: string;
    scope: string;
  }>;
  pitfalls: Array<{
    mistakenReasoning: string;
    correctivePrinciple: string;
  }>;
  difficultyGuidance: string[];
  caseGenerationGuidance: string[];
  educationGuidance: string[];
  uncertainties: string[];
};

export type EditorialBriefValidationContext = {
  diagnosisName: string;
  canonicalName: string;
  aliases: string[];
};

export type EditorialBriefMimicResolutionContext = {
  resolvedMimics?: Array<{ name: string }>;
  unresolvedMimics?: string[];
  ambiguousMimics?: string[];
  proposedMimicResolutions?: Array<{
    proposedIndex: number;
    proposedName: string;
    whyConfused: string;
    keyDiscriminator: string;
    resolution: {
      status: 'RESOLVED' | 'AMBIGUOUS' | 'UNRESOLVED' | 'SELF';
      diagnosisRegistryId?: string;
      displayLabel?: string;
      canonicalName?: string;
      matchType?: string;
      confidence?: number;
      suggestions?: Array<{
        diagnosisRegistryId: string;
        displayLabel: string;
        canonicalName: string;
        matchType: string;
        confidence: number;
      }>;
    };
  }>;
};

const GENERIC_FILLER_PATTERNS = [
  /\brecognize common clinical features\b/i,
  /\bconsider relevant differentials\b/i,
  /\buse appropriate investigations\b/i,
  /\bmanage according to severity\b/i,
  /\bprovide supportive care\b/i,
  /\bavoid premature diagnosis\b/i,
  /\bclinical features and investigations\b/i,
];

const GENERIC_LEARNING_GOAL_SHELLS = [
  /\bidentify\s+(?:the\s+)?clinical features(?:\s+of\b)?/i,
  /\bdifferentiate\b.{0,80}\bfrom (?:its )?mimics\b/i,
  /\bunderstand\s+(?:the\s+)?investigations?\b/i,
  /\bapply\s+management principles\b/i,
  /\bknow\s+(?:the\s+)?presentation\b/i,
  /\blearn\s+about\b/i,
];

const WEAK_DISCRIMINATOR_PATTERNS = [
  /\bclinical features differ\b/i,
  /\bother signs are present\b/i,
  /\bhistory may differ\b/i,
  /\buse appropriate investigations\b/i,
  /\bconsider additional findings\b/i,
  /\bsigns of abuse\b/i,
  /\bpresence or absence of trauma\b/i,
  /\bappropriate tests\b/i,
  /\bfurther evaluation\b/i,
];

const VAGUE_INVESTIGATION_PATTERNS = [
  /\brelevant tests?\b/i,
  /\bappropriate investigations?\b/i,
  /\bblood tests?\b/i,
  /\bimaging\b/i,
  /\bbiopsy\b/i,
  /\blabs?\b/i,
];

const INVESTIGATION_ROLES = [
  'SCREENING',
  'SUPPORTIVE',
  'CONFIRMATORY',
  'EXCLUSION',
  'ETIOLOGIC',
  'SEVERITY_OR_STAGING',
  'MONITORING',
  'COMPLICATION_ASSESSMENT',
  'OTHER',
] as const;

const INVESTIGATION_PRIORITIES = [
  'INITIAL',
  'SECOND_LINE',
  'CONDITIONAL',
  'SPECIALIST',
] as const;

const OVERPRECISE_MEDICAL_PATTERN =
  /\b\d+(\.\d+)?\s?(?:mg|mcg|g|units?|iu|ml|days?|weeks?|months?|%|mmol\/l|mg\/dl)\b/i;

const POLARITY_TERMS = [
  { pattern: /\b(?:low|decreased|reduced|lower)\b/i, group: 'LOW' },
  { pattern: /\b(?:high|elevated|increased|raised)\b/i, group: 'HIGH' },
  { pattern: /\b(?:present|positive)\b/i, group: 'PRESENT' },
  { pattern: /\b(?:absent|negative)\b/i, group: 'ABSENT' },
  { pattern: /\b(?:supports?|favou?rs?|suggests?)\b/i, group: 'SUPPORT' },
  { pattern: /\b(?:argues?|weighs?) against\b|\bmakes less likely\b/i, group: 'OPPOSE' },
] as const;

const OPPOSING_GROUPS = new Set(['HIGH:LOW', 'ABSENT:PRESENT', 'OPPOSE:SUPPORT']);

@Injectable()
export class EditorialBriefDraftQualityValidator {
  validate(input: {
    draft: EditorialBriefDraftForValidation;
    context: EditorialBriefValidationContext;
    mimicResolution?: EditorialBriefMimicResolutionContext;
  }): EditorialBriefDraftValidationResult {
    const findings: EditorialBriefValidationFinding[] = [];
    const qualitySignals = new Set<EditorialBriefQualitySignal>([
      'model_generated',
      'editor_review_required',
    ]);
    const draft = input.draft;
    const diagnosisNames = [
      input.context.diagnosisName,
      input.context.canonicalName,
      ...input.context.aliases,
    ]
      .map((value) => this.normalize(value))
      .filter(Boolean);
    const target = this.normalize(draft.targetDiagnosis ?? '');
    const allText = this.normalize(this.allDraftText(draft));

    if (!target) {
      findings.push(
        this.finding({
          code: 'target_diagnosis_missing',
          severity: 'blocker',
          domain: 'IDENTITY',
          message: 'The draft does not identify the target diagnosis.',
          affectedPaths: ['targetDiagnosis'],
          remediation:
            'Regenerate with the registry diagnosis identity as the explicit target.',
        }),
      );
    } else if (
      !diagnosisNames.some((name) => this.sameClinicalName(name, target))
    ) {
      findings.push(
        this.finding({
          code: 'possible_cross_diagnosis_leakage',
          severity: 'blocker',
          domain: 'IDENTITY',
          message:
            'The draft target does not match the registry diagnosis identity.',
          affectedPaths: ['targetDiagnosis'],
          excerpts: [draft.targetDiagnosis ?? ''],
          remediation: 'Regenerate for the selected registry diagnosis.',
        }),
      );
    } else {
      qualitySignals.add('diagnosis_identity_present');
    }

    if (!diagnosisNames.some((name) => allText.includes(name))) {
      findings.push(
        this.finding({
          code: 'diagnosis_identity_absent_from_content',
          severity: 'blocker',
          domain: 'IDENTITY',
          message:
            'The draft body does not preserve the selected diagnosis identity.',
          affectedPaths: [
            'targetDiagnosis',
            'learningGoals',
            'coreClinicalPattern',
          ],
          remediation:
            'Anchor goals, pattern and reasoning to the selected diagnosis.',
        }),
      );
    }

    this.assessLearningGoals(draft, input.context, findings, qualitySignals);
    this.assessCorePattern(draft, findings, qualitySignals);
    this.assessMimics(draft, findings, qualitySignals);
    this.assessFindings(draft, findings);
    this.assessInvestigations(draft, findings, qualitySignals);
    this.assessManagement(draft, findings, qualitySignals);
    this.assessReasoningTraps(draft, findings);
    this.assessResolution(draft, input.mimicResolution, findings);
    this.assessInternalConsistency(draft, findings);

    if (draft.uncertainties.length > 0) {
      findings.push(
        this.finding({
          code: 'provider_uncertainty_present',
          severity: 'warning',
          domain: 'PROVENANCE',
          message:
            'The provider disclosed uncertainty that requires editor review.',
          affectedPaths: ['uncertainties'],
          excerpts: draft.uncertainties.slice(0, 3),
          confidence: 'high',
        }),
      );
    }

    const deduped = this.dedupeFindings(findings);
    const blockerFindings = deduped.filter(
      (finding) => finding.severity === 'blocker',
    );
    const warningFindings = deduped.filter(
      (finding) => finding.severity === 'warning',
    );
    const infoFindings = deduped.filter(
      (finding) => finding.severity === 'info',
    );

    return {
      status: blockerFindings.length
        ? 'BLOCKED'
        : warningFindings.length
          ? 'PASS_WITH_WARNINGS'
          : 'PASS',
      blockers: blockerFindings.map((finding) => finding.code),
      warnings: warningFindings.map((finding) => finding.code),
      findings: deduped,
      blockerFindings,
      warningFindings,
      infoFindings,
      qualitySignals: [...qualitySignals],
    };
  }

  private assessLearningGoals(
    draft: EditorialBriefDraftForValidation,
    context: EditorialBriefValidationContext,
    findings: EditorialBriefValidationFinding[],
    qualitySignals: Set<EditorialBriefQualitySignal>,
  ) {
    if (draft.learningGoals.length < 3) {
      findings.push(
        this.finding({
          code: 'generic_learning_goals',
          severity: 'blocker',
          domain: 'LEARNING_GOALS',
          message:
            'The draft has too few learning goals for a reviewable scaffold.',
          affectedPaths: ['learningGoals'],
          remediation:
            'Provide at least three diagnosis-specific reasoning goals.',
        }),
      );
    }

    const maskedGoals = draft.learningGoals.map((goal) =>
      this.maskDiagnosisNames(goal, context),
    );
    maskedGoals.forEach((goal, index) => {
      if (GENERIC_LEARNING_GOAL_SHELLS.some((pattern) => pattern.test(goal))) {
        findings.push(
          this.finding({
            code: 'generic_learning_goal_shell',
            severity: 'warning',
            domain: 'LEARNING_GOALS',
            message:
              'A learning goal appears to be a diagnosis-name-filled generic shell.',
            affectedPaths: [`learningGoals.${index}`],
            excerpts: [draft.learningGoals[index]],
            remediation:
              'Rewrite the goal around a concrete diagnostic reasoning move, discriminator, clue sequence or management boundary.',
          }),
        );
      }
    });

    if (
      draft.learningGoals.some((goal) => this.isGenericFiller(goal)) ||
      this.substantiveWordCount(draft.learningGoals.join(' ')) < 18
    ) {
      findings.push(
        this.finding({
          code: 'insufficient_diagnosis_specificity',
          severity: 'blocker',
          domain: 'LEARNING_GOALS',
          message:
            'The learning goals are structurally generic or too thin to review.',
          affectedPaths: ['learningGoals'],
          remediation: 'Regenerate with diagnosis-specific reasoning goals.',
        }),
      );
    } else {
      qualitySignals.add('diagnosis_specific');
    }
  }

  private assessCorePattern(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
    qualitySignals: Set<EditorialBriefQualitySignal>,
  ) {
    if (
      !draft.coreClinicalPattern ||
      this.isGenericFiller(draft.coreClinicalPattern)
    ) {
      findings.push(
        this.finding({
          code: 'missing_core_clinical_pattern',
          severity: 'blocker',
          domain: 'CLINICAL_PATTERN',
          message: 'The core clinical pattern is missing or generic.',
          affectedPaths: ['coreClinicalPattern'],
          remediation:
            'State the presentation pattern that should drive learner reasoning.',
        }),
      );
    } else {
      qualitySignals.add('diagnostic_reasoning_present');
    }
  }

  private assessMimics(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
    qualitySignals: Set<EditorialBriefQualitySignal>,
  ) {
    const usefulMimics = draft.importantMimics.filter((mimic, index) => {
      const weak =
        WEAK_DISCRIMINATOR_PATTERNS.some((pattern) =>
          pattern.test(mimic.keyDiscriminator),
        ) || this.isGenericFiller(mimic.keyDiscriminator);
      if (weak) {
        findings.push(
          this.finding({
            code: 'weak_mimic_discriminator',
            severity: 'warning',
            domain: 'DIFFERENTIAL_REASONING',
            message:
              'A mimic discriminator is too generic to explain how likelihood changes.',
            affectedPaths: [`importantMimics.${index}.keyDiscriminator`],
            excerpts: [mimic.keyDiscriminator],
            remediation:
              'Name a concrete feature, context, trajectory or test interpretation that separates the mimic.',
          }),
        );
      }
      return (
        this.substantiveWordCount(mimic.whyConfused) >= 4 &&
        this.substantiveWordCount(mimic.keyDiscriminator) >= 3 &&
        !this.isGenericFiller(mimic.whyConfused) &&
        !weak
      );
    });
    if (usefulMimics.length < 2) {
      findings.push(
        this.finding({
          code: 'missing_diagnostic_discriminators',
          severity: 'blocker',
          domain: 'DIFFERENTIAL_REASONING',
          message:
            'The draft does not provide enough usable mimic discriminators.',
          affectedPaths: ['importantMimics'],
          remediation:
            'Provide at least two genuine alternative diagnoses with specific discriminators.',
        }),
      );
    } else {
      qualitySignals.add('mimic_discriminators_present');
    }
  }

  private assessFindings(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
  ) {
    if (
      draft.highValueFindings.length < 2 ||
      draft.highValueFindings.some(
        (finding) =>
          !finding.diagnosticRole ||
          !finding.whyItMatters ||
          this.isGenericFiller(finding.diagnosticRole),
      )
    ) {
      findings.push(
        this.finding({
          code: 'weak_high_value_finding_roles',
          severity: 'warning',
          domain: 'CLINICAL_PATTERN',
          message:
            'High-value findings do not consistently explain diagnostic role.',
          affectedPaths: ['highValueFindings'],
          remediation:
            'Explain whether each finding supports, refutes, stages or redirects the diagnosis.',
        }),
      );
    }
  }

  private assessInvestigations(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
    qualitySignals: Set<EditorialBriefQualitySignal>,
  ) {
    const seenInvestigations = new Set<string>();
    const usefulInvestigations = draft.keyInvestigations.filter(
      (investigation, index) => {
        const paths: string[] = [];
        if (!investigation.investigation) paths.push('investigation');
        if (!investigation.clinicalQuestion) paths.push('clinicalQuestion');
        if (!INVESTIGATION_ROLES.includes(investigation.role as never)) {
          paths.push('role');
        }
        if (
          !INVESTIGATION_PRIORITIES.includes(investigation.priority as never)
        ) {
          paths.push('priority');
        }
        if (!investigation.expectedInterpretation) {
          paths.push('expectedInterpretation');
        }
        if (!investigation.caution) paths.push('caution');

        if (paths.length) {
          findings.push(
            this.finding({
              code: 'incomplete_investigation_contract',
              severity: 'warning',
              domain: 'INVESTIGATIONS',
              message:
                'An investigation lacks the Phase 3 clinical question, role, priority, interpretation or caution structure.',
              affectedPaths: paths.map(
                (path) => `keyInvestigations.${index}.${path}`,
              ),
              remediation:
                'Use the v2 investigation contract for each proposed investigation.',
            }),
          );
        }

        const normalizedName = this.normalize(investigation.investigation);
        if (normalizedName) {
          if (seenInvestigations.has(normalizedName)) {
            findings.push(
              this.finding({
                code: 'duplicate_investigation',
                severity: 'warning',
                domain: 'INVESTIGATIONS',
                message: 'The same investigation appears more than once.',
                affectedPaths: [`keyInvestigations.${index}.investigation`],
                excerpts: [investigation.investigation],
              }),
            );
          }
          seenInvestigations.add(normalizedName);
        }

        if (
          VAGUE_INVESTIGATION_PATTERNS.some((pattern) =>
            pattern.test(investigation.investigation),
          )
        ) {
          findings.push(
            this.finding({
              code: 'vague_investigation_name',
              severity: 'warning',
              domain: 'INVESTIGATIONS',
              message:
                'An investigation name is too vague for reviewable sequencing.',
              affectedPaths: [`keyInvestigations.${index}.investigation`],
              excerpts: [investigation.investigation],
              remediation:
                'Name the specific investigation or state uncertainty explicitly.',
            }),
          );
        }

        return (
          Boolean(investigation.investigation) &&
          Boolean(investigation.clinicalQuestion) &&
          INVESTIGATION_ROLES.includes(investigation.role as never) &&
          INVESTIGATION_PRIORITIES.includes(investigation.priority as never) &&
          Boolean(investigation.expectedInterpretation) &&
          Boolean(investigation.caution)
        );
      },
    );

    if (usefulInvestigations.length < 1) {
      findings.push(
        this.finding({
          code: 'generic_investigation_guidance',
          severity: 'blocker',
          domain: 'INVESTIGATIONS',
          message:
            'The draft does not include at least one structured usable investigation.',
          affectedPaths: ['keyInvestigations'],
          remediation:
            'Provide investigation name, clinical question, role, priority, expected interpretation and caution.',
        }),
      );
    } else {
      qualitySignals.add('investigation_roles_present');
      qualitySignals.add('evidence_expected');
    }

    if (
      usefulInvestigations.length > 0 &&
      usefulInvestigations.every((investigation) =>
        ['CONDITIONAL', 'SPECIALIST'].includes(investigation.priority ?? ''),
      )
    ) {
      findings.push(
        this.finding({
          code: 'investigation_sequence_specialist_only',
          severity: 'warning',
          domain: 'INVESTIGATIONS',
          message:
            'All usable investigations are conditional or specialist without an ordinary diagnostic pathway.',
          affectedPaths: ['keyInvestigations'],
          remediation:
            'Explain ordinary initial sequencing or disclose why specialist/invasive testing is the only proposal.',
        }),
      );
    }
  }

  private assessManagement(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
    qualitySignals: Set<EditorialBriefQualitySignal>,
  ) {
    const usefulManagementAnchors = draft.managementAnchors.filter(
      (anchor) =>
        anchor.principle &&
        anchor.reason &&
        !this.isGenericFiller(anchor.principle) &&
        !this.isGenericFiller(anchor.reason),
    );
    if (usefulManagementAnchors.length < 1) {
      findings.push(
        this.finding({
          code: 'weak_management_anchors',
          severity: 'warning',
          domain: 'MANAGEMENT',
          message: 'Management anchors are missing or generic.',
          affectedPaths: ['managementAnchors'],
          remediation:
            'State high-level management reasoning without unsupported dosing or guideline specifics.',
        }),
      );
    } else {
      qualitySignals.add('management_principles_present');
      qualitySignals.add('evidence_expected');
    }

    const preciseManagement = draft.managementAnchors.find((anchor) =>
      OVERPRECISE_MEDICAL_PATTERN.test(
        `${anchor.principle} ${anchor.reason} ${anchor.scope}`,
      ),
    );
    if (preciseManagement) {
      findings.push(
        this.finding({
          code: 'management_overprecision',
          severity: 'warning',
          domain: 'MANAGEMENT',
          message:
            'Management wording includes precise numeric clinical detail that needs evidence review.',
          affectedPaths: ['managementAnchors'],
          excerpts: [
            `${preciseManagement.principle} ${preciseManagement.reason} ${preciseManagement.scope}`,
          ],
          confidence: 'medium',
        }),
      );
      qualitySignals.add('evidence_expected');
    }
  }

  private assessReasoningTraps(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
  ) {
    if (draft.pitfalls.length < 1) {
      findings.push(
        this.finding({
          code: 'missing_reasoning_traps',
          severity: 'warning',
          domain: 'DIFFERENTIAL_REASONING',
          message:
            'The draft does not include a reasoning trap for editors to review.',
          affectedPaths: ['pitfalls'],
        }),
      );
    }
    if (this.hasDuplicates(draft.learningGoals)) {
      findings.push(
        this.finding({
          code: 'duplicate_learning_goals',
          severity: 'warning',
          domain: 'LEARNING_GOALS',
          message: 'The draft contains duplicate learning goals.',
          affectedPaths: ['learningGoals'],
        }),
      );
    }
  }

  private assessResolution(
    draft: EditorialBriefDraftForValidation,
    mimicResolution: EditorialBriefMimicResolutionContext | undefined,
    findings: EditorialBriefValidationFinding[],
  ) {
    const proposed = draft.importantMimics
      .map((mimic) => mimic.diagnosis)
      .filter(Boolean);
    const structured = mimicResolution?.proposedMimicResolutions ?? [];
    const unresolved =
      structured.length > 0
        ? structured
            .filter((item) => item.resolution.status === 'UNRESOLVED')
            .map((item) => item.proposedName)
        : (mimicResolution?.unresolvedMimics ?? []);
    const ambiguous =
      structured.length > 0
        ? structured
            .filter((item) => item.resolution.status === 'AMBIGUOUS')
            .map((item) => item.proposedName)
        : (mimicResolution?.ambiguousMimics ?? []);
    const resolved =
      structured.length > 0
        ? structured.filter((item) => item.resolution.status === 'RESOLVED')
        : (mimicResolution?.resolvedMimics ?? []);

    structured
      .filter((item) => item.resolution.status === 'SELF')
      .forEach((item) => {
        findings.push(
          this.finding({
            code: 'invalid_self_mimic_proposal',
            severity: 'blocker',
            domain: 'IDENTITY',
            message:
              'A proposed mimic resolves to the source diagnosis itself and cannot be treated as a mimic proposal.',
            affectedPaths: [`importantMimics.${item.proposedIndex}.diagnosis`],
            excerpts: [item.proposedName],
            remediation:
              'Remove the self-target proposal or replace it with a genuine alternative diagnosis.',
          }),
        );
      });

    unresolved.forEach((mimic) => {
      const structuredItem = structured.find(
        (item) => this.normalize(item.proposedName) === this.normalize(mimic),
      );
      const index =
        structuredItem?.proposedIndex ??
        proposed.findIndex(
          (proposedMimic) =>
            this.normalize(proposedMimic) === this.normalize(mimic),
        );
      findings.push(
        this.finding({
          code: 'unresolved_proposed_mimic',
          severity: 'info',
          domain: 'RESOLUTION',
          message:
            'A proposed mimic could not be resolved to a registry identity and needs reviewer attention.',
          affectedPaths:
            index >= 0 ? [`importantMimics.${index}.diagnosis`] : ['importantMimics'],
          excerpts: [mimic],
          remediation:
            'Review whether the proposal is a diagnosis identity, an alias, or another relationship type before promotion.',
        }),
      );
    });

    ambiguous.forEach((mimic) => {
      const structuredItem = structured.find(
        (item) => this.normalize(item.proposedName) === this.normalize(mimic),
      );
      const index =
        structuredItem?.proposedIndex ??
        proposed.findIndex(
          (proposedMimic) =>
            this.normalize(proposedMimic) === this.normalize(mimic),
        );
      findings.push(
        this.finding({
          code: 'ambiguous_proposed_mimic_identity',
          severity: 'info',
          domain: 'RESOLUTION',
          message:
            'A proposed mimic matched multiple plausible registry identities and needs reviewer selection.',
          affectedPaths:
            index >= 0 ? [`importantMimics.${index}.diagnosis`] : ['importantMimics'],
          excerpts: [mimic],
          remediation:
            'Choose the intended identity during review; do not infer a relationship from the match.',
        }),
      );
    });

    if (
      proposed.length > 0 &&
      (unresolved.length > 0 || ambiguous.length > 0) &&
      resolved.length > 0
    ) {
      findings.push(
        this.finding({
          code: 'partial_mimic_resolution',
          severity: 'info',
          domain: 'RESOLUTION',
          message: 'Only some proposed mimics resolved to registry identities.',
          affectedPaths: ['importantMimics'],
          excerpts: [...unresolved, ...ambiguous].slice(0, 5),
        }),
      );
    }

    if (
      proposed.length > 0 &&
      unresolved.length + ambiguous.length === proposed.length
    ) {
      findings.push(
        this.finding({
          code: 'all_proposed_mimics_unresolved',
          severity: 'info',
          domain: 'RESOLUTION',
          message: 'None of the proposed mimics resolved to registry identities.',
          affectedPaths: ['importantMimics'],
          excerpts: [...unresolved, ...ambiguous].slice(0, 5),
        }),
      );
    }
  }

  private assessInternalConsistency(
    draft: EditorialBriefDraftForValidation,
    findings: EditorialBriefValidationFinding[],
  ) {
    const statements = this.statementRecords(draft);
    for (let leftIndex = 0; leftIndex < statements.length; leftIndex += 1) {
      for (
        let rightIndex = leftIndex + 1;
        rightIndex < statements.length;
        rightIndex += 1
      ) {
        const left = statements[leftIndex];
        const right = statements[rightIndex];
        const leftPolarity = this.polarity(left.text);
        const rightPolarity = this.polarity(right.text);
        if (
          leftPolarity &&
          rightPolarity &&
          this.opposes(leftPolarity.group, rightPolarity.group) &&
          this.subjectOverlap(
            leftPolarity.subjectTokens,
            rightPolarity.subjectTokens,
          )
        ) {
          findings.push(
            this.finding({
              code: 'possible_internal_contradiction',
              severity: 'warning',
              domain: 'INTERNAL_CONSISTENCY',
              message:
                'Two draft statements may use opposing polarity for the same subject.',
              affectedPaths: [left.path, right.path],
              excerpts: [left.text, right.text],
              remediation:
                'Review whether the polarity difference is intended context or a draft contradiction.',
              confidence: 'medium',
            }),
          );
          return;
        }
      }
    }
  }

  private statementRecords(draft: EditorialBriefDraftForValidation) {
    const records: Array<{ path: string; text: string }> = [];
    const push = (path: string, text: string | null | undefined) => {
      if (text?.trim()) records.push({ path, text: text.trim() });
    };
    push('educationalScope', draft.educationalScope);
    push('coreClinicalPattern', draft.coreClinicalPattern);
    draft.learningGoals.forEach((goal, index) =>
      push(`learningGoals.${index}`, goal),
    );
    draft.highValueFindings.forEach((finding, index) => {
      push(`highValueFindings.${index}.finding`, finding.finding);
      push(`highValueFindings.${index}.diagnosticRole`, finding.diagnosticRole);
      push(`highValueFindings.${index}.whyItMatters`, finding.whyItMatters);
    });
    draft.keyInvestigations.forEach((investigation, index) => {
      push(
        `keyInvestigations.${index}.clinicalQuestion`,
        investigation.clinicalQuestion,
      );
      push(
        `keyInvestigations.${index}.expectedInterpretation`,
        investigation.expectedInterpretation,
      );
      push(`keyInvestigations.${index}.caution`, investigation.caution);
    });
    draft.importantMimics.forEach((mimic, index) => {
      push(`importantMimics.${index}.whyConfused`, mimic.whyConfused);
      push(`importantMimics.${index}.keyDiscriminator`, mimic.keyDiscriminator);
    });
    return records;
  }

  private polarity(text: string) {
    for (const term of POLARITY_TERMS) {
      const match = text.match(term.pattern);
      if (!match || match.index === undefined) continue;
      return {
        group: term.group,
        subjectTokens: this.subjectTokensAround(
          text,
          match.index,
          match[0].length,
        ),
      };
    }
    return null;
  }

  private subjectTokensAround(text: string, start: number, length: number) {
    const before = text.slice(0, start);
    const after = text.slice(start + length);
    return new Set([
      ...this.keySubjectTokens(before).slice(-4),
      ...this.keySubjectTokens(after).slice(0, 5),
    ]);
  }

  private keySubjectTokens(value: string) {
    return this.normalize(value)
      .split(' ')
      .filter(
        (word) =>
          word.length >= 3 &&
          ![
            'the',
            'and',
            'with',
            'from',
            'that',
            'this',
            'when',
            'than',
            'rather',
            'using',
            'into',
            'while',
            'often',
            'usually',
            'likely',
            'less',
            'more',
            'level',
            'levels',
          ].includes(word),
      );
  }

  private subjectOverlap(left: Set<string>, right: Set<string>) {
    if (!left.size || !right.size) return false;
    return [...left].filter((token) => right.has(token)).length >= 1;
  }

  private opposes(left: string, right: string) {
    return OPPOSING_GROUPS.has([left, right].sort().join(':'));
  }

  private allDraftText(draft: EditorialBriefDraftForValidation) {
    return [
      draft.targetDiagnosis,
      draft.educationalScope,
      draft.coreClinicalPattern,
      ...draft.learningGoals,
      ...draft.importantMimics.flatMap((mimic) => [
        mimic.diagnosis,
        mimic.whyConfused,
        mimic.keyDiscriminator,
      ]),
      ...draft.highValueFindings.flatMap((finding) => [
        finding.finding,
        finding.diagnosticRole,
        finding.whyItMatters,
      ]),
      ...draft.keyInvestigations.flatMap((investigation) => [
        investigation.investigation,
        investigation.clinicalQuestion,
        investigation.role,
        investigation.priority,
        investigation.expectedInterpretation,
        investigation.caution,
      ]),
      ...draft.managementAnchors.flatMap((anchor) => [
        anchor.principle,
        anchor.reason,
        anchor.scope,
      ]),
      ...draft.pitfalls.flatMap((pitfall) => [
        pitfall.mistakenReasoning,
        pitfall.correctivePrinciple,
      ]),
      ...draft.difficultyGuidance,
      ...draft.caseGenerationGuidance,
      ...draft.educationGuidance,
      ...draft.uncertainties,
    ].join(' ');
  }

  private finding(
    input: Omit<EditorialBriefValidationFinding, 'confidence'> & {
      confidence?: 'high' | 'medium' | 'low';
    },
  ): EditorialBriefValidationFinding {
    return {
      confidence: 'high',
      ...input,
      affectedPaths: input.affectedPaths.filter(Boolean),
      excerpts: input.excerpts?.filter(Boolean),
    };
  }

  private dedupeFindings(findings: EditorialBriefValidationFinding[]) {
    const seen = new Set<string>();
    return findings.filter((finding) => {
      const key = `${finding.code}:${finding.affectedPaths.join('|')}:${
        finding.excerpts?.join('|') ?? ''
      }`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private maskDiagnosisNames(
    value: string,
    context: EditorialBriefValidationContext,
  ) {
    return [
      context.diagnosisName,
      context.canonicalName,
      ...context.aliases,
    ].reduce((masked, name) => {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return masked.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '[diagnosis]');
    }, value);
  }

  private isGenericFiller(value: string) {
    return GENERIC_FILLER_PATTERNS.some((pattern) => pattern.test(value));
  }

  private substantiveWordCount(value: string) {
    return this.normalize(value)
      .split(' ')
      .filter((word) => word.length >= 4).length;
  }

  private hasDuplicates(values: string[]) {
    const normalized = values
      .map((value) => this.normalize(value))
      .filter(Boolean);
    return new Set(normalized).size !== normalized.length;
  }

  private sameClinicalName(left: string, right: string) {
    return left === right || left.includes(right) || right.includes(left);
  }

  private normalize(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[''`]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }
}
