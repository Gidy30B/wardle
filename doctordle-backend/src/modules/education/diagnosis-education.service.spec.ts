import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  DiagnosisEducationSource,
  DiagnosisEducationStatus,
} from '@prisma/client';
import { resetEnvCacheForTests } from '../../core/config/env.validation';
import { DiagnosisEducationService } from './diagnosis-education.service';
import { EducationSchemaContractService } from './education-schema-contract.service';

const requiredEnv = {
  DATABASE_URL: 'postgres://example',
  REDIS_URL: 'redis://example',
  CLERK_JWT_ISSUER: 'https://example.com',
  CLERK_JWT_AUDIENCE: 'audience',
  NODE_ENV: 'test',
  LOG_LEVEL: 'debug',
  AI_PROVIDER: 'openai',
  OPENAI_EDITORIAL_BRIEF_MODEL: 'gpt-4o-gpt-5.6-sol',
  EMBEDDING_MODEL: 'text-embedding-3-small',
  SCORE_WEIGHT_EXACT: '1',
  SCORE_WEIGHT_SYNONYM: '1',
  SCORE_WEIGHT_FUZZY: '1',
  SCORE_WEIGHT_EMBEDDING: '1',
  SCORE_WEIGHT_ONTOLOGY: '1',
  EVALUATOR_VERSION: 'v2',
} as const;

function buildEducation(
  overrides: Partial<{
    id: string;
    diagnosisRegistryId: string;
    title: string;
    summary: unknown;
    clinicalPattern: unknown;
    keySymptoms: unknown;
    keySigns: unknown;
    examPearls: unknown;
    scoringSystems: unknown;
    investigations: unknown;
    differentials: unknown;
    management: unknown;
    complications: unknown;
    pitfalls: unknown;
    recallPrompts: unknown;
    references: unknown;
    editorialStatus: DiagnosisEducationStatus;
    source: DiagnosisEducationSource;
    version: number;
    generatedAt: Date | null;
    reviewedAt: Date | null;
    reviewedByUserId: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }> = {},
) {
  return {
    id: 'education-1',
    diagnosisRegistryId: 'registry-1',
    title: 'Appendicitis',
    summary: {
      definition: 'Inflammation of the appendix.',
      highYieldTakeaway: 'Migration to RLQ pain is high-yield.',
    },
    clinicalPattern: ['Migratory abdominal pain'],
    keySymptoms: ['Anorexia'],
    keySigns: ['McBurney point tenderness'],
    examPearls: [
      { label: 'Rovsing sign', explanation: 'RLQ pain with LLQ palpation.' },
    ],
    scoringSystems: null,
    investigations: null,
    differentials: null,
    management: null,
    complications: null,
    pitfalls: ['Atypical presentations occur.'],
    recallPrompts: null,
    references: null,
    editorialStatus: DiagnosisEducationStatus.PUBLISHED,
    source: DiagnosisEducationSource.MANUAL,
    version: 1,
    generatedAt: null,
    reviewedAt: new Date('2026-05-01T00:00:00.000Z'),
    reviewedByUserId: 'admin-1',
    publishedAt: new Date('2026-05-01T00:00:00.000Z'),
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...overrides,
  };
}

function buildPublishableEducationSections() {
  return {
    examPearls: [
      {
        id: 'rovsing-sign',
        type: 'EXAM',
        title: 'Rovsing sign',
        content:
          'Left-sided palpation produces right-sided pain because inflamed peritoneum is irritated across the abdomen.',
        whyItMatters:
          'This favors appendicitis over gastroenteritis because diffuse mucosal illness should not cause focal contralateral peritoneal pain.',
        discriminator:
          'Focal contralateral peritoneal pain rather than diffuse cramps.',
      },
    ],
    investigations: [
      {
        id: 'cbc',
        type: 'INVESTIGATION',
        title: 'CBC',
        content:
          'CBC may show neutrophilic leukocytosis as supportive evidence of appendiceal inflammation.',
        whyItMatters:
          'Leukocytosis supports inflammation, but a normal early WBC does not exclude appendicitis.',
        managementImplication:
          'Interpret alongside evolving focal signs rather than using it as a standalone rule-out.',
      },
    ],
    differentials: [
      {
        id: 'gastroenteritis',
        type: 'HIGH_YIELD_DISCRIMINATOR',
        title: 'Gastroenteritis',
        content:
          'Both can cause early abdominal pain and vomiting, but progressive RLQ localization favors appendicitis whereas diffuse cramps with diarrhea favor gastroenteritis.',
        whyItMatters:
          'The separator changes urgency because missed appendicitis delays surgical evaluation.',
        discriminator:
          'RLQ peritonism rather than diffuse cramping with prominent diarrhea.',
        managementImplication:
          'Escalate toward surgical evaluation when focal peritoneal findings emerge.',
      },
    ],
    management: [
      {
        id: 'early-surgical-consult',
        type: 'MANAGEMENT',
        title: 'Early surgical consultation',
        content:
          'Request early surgical consultation when focal peritonism or high clinical suspicion suggests appendicitis.',
        whyItMatters:
          'Source control planning is needed because appendiceal inflammation can progress to perforation.',
        managementImplication:
          'Keep the patient NPO and align imaging, analgesia, and operative planning.',
        escalationImplication:
          'Delay increases perforation risk and broadens operative complexity.',
      },
    ],
    pitfalls: [
      {
        id: 'normal-early-wbc',
        type: 'PITFALL',
        title: 'Normal early WBC',
        content:
          'A normal early WBC can falsely reassure before appendiceal inflammation evolves.',
        whyItMatters:
          'Overweighting the lab lowers suspicion incorrectly and can delay reassessment.',
        trapAvoided:
          'Do not use a normal early WBC to rule out appendicitis when focal pain is evolving.',
      },
    ],
    recallPrompts: [
      {
        id: 'why-rovsing',
        type: 'WHY_IT_MATTERS',
        prompt: 'Why does Rovsing sign increase concern for appendicitis?',
        answer:
          'It reflects peritoneal irritation, which favors appendiceal inflammation.',
        explanation:
          'The prompt tests mechanism and probability shift rather than a definition.',
        linkedConcept: 'peritoneal irritation',
        sourceSection: 'examPearls',
        difficulty: 'INTERMEDIATE',
      },
    ],
  };
}

function buildRegistryForGeneration() {
  return {
    id: 'registry-1',
    displayLabel: 'Appendicitis',
    canonicalName: 'appendicitis',
    specialty: 'General Surgery',
    category: 'Inflammatory',
    bodySystem: 'Gastrointestinal',
    clinicalSetting: 'EMERGENCY',
    difficultyBand: 'BASIC',
    aliases: [{ term: 'Acute appendicitis', acceptedForMatch: true }],
    cases: [
      {
        title: 'Appendicitis',
        clues: [
          { type: 'history', value: 'Periumbilical pain migrated to RLQ' },
          { type: 'exam', value: 'Rovsing sign is present' },
          { type: 'lab', value: 'Mild leukocytosis' },
          { type: 'imaging', value: 'RAW_FOURTH_CLUE_SHOULD_NOT_BE_SENT' },
        ],
        explanation: {
          summary: 'Migratory right lower quadrant pain.',
          rawNarrative:
            'FULL_RAW_CASE_PAYLOAD_SHOULD_NOT_BE_SENT because it is too large.',
          differentialAnalysis: [
            {
              diagnosis: 'Gastroenteritis',
              whyPlausibleEarly:
                'Early abdominal pain and nausea overlap with gastroenteritis.',
              ruledOutByClues: [
                {
                  clueOrder: 2,
                  evidence: 'Rovsing sign is present',
                  reason:
                    'Peritoneal irritation favors appendicitis over gastroenteritis.',
                },
              ],
              finalReasonLessLikely:
                'Localized peritoneal signs argue against gastroenteritis.',
            },
          ],
        },
        differentials: ['Gastroenteritis'],
      },
    ],
  };
}

function buildValidGeneratedDraft(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    summary: {
      definition: 'Inflammation of the appendix.',
      highYieldTakeaway: 'Migratory right lower quadrant pain is high-yield.',
    },
    clinicalPattern: [
      {
        pattern: 'Periumbilical pain migrates to the right lower quadrant',
        whyItMatters:
          'Migration favors appendicitis because pain localizes as inflammation reaches the parietal peritoneum.',
        progression: 'Visceral periumbilical pain precedes localized RLQ pain.',
        commonTrap: 'Diffuse early pain can be mistaken for gastroenteritis.',
      },
      {
        pattern: 'Anorexia and nausea accompany progressive focal tenderness',
        whyItMatters:
          'This combination supports intra-abdominal inflammation over isolated indigestion.',
        progression: 'Systemic symptoms often follow pain onset.',
        commonTrap: 'Vomiting before pain should broaden the differential.',
      },
      {
        pattern: 'Atypical appendix position shifts the pain map',
        whyItMatters:
          'Retrocecal or pelvic location can lower suspicion if clinicians expect only classic McBurney pain.',
        progression: 'Tenderness may evolve outside the classic RLQ focus.',
        commonTrap: 'Urinary or flank symptoms can distract from appendicitis.',
      },
    ],
    keySymptoms: [
      {
        finding: 'Anorexia',
        whyItMatters:
          'Anorexia supports appendicitis when paired with migratory focal pain.',
        diagnosticImpact: 'Increases suspicion for appendiceal inflammation.',
        discriminator: 'Less typical of isolated renal colic.',
      },
      {
        finding: 'Nausea after pain onset',
        whyItMatters:
          'Pain preceding vomiting favors surgical abdominal pathology over primary gastroenteritis.',
        diagnosticImpact: 'Supports appendicitis pattern.',
        discriminator: 'Gastroenteritis often has early vomiting or diarrhea.',
      },
      {
        finding: 'Progressive focal pain',
        whyItMatters:
          'Progression toward localized tenderness argues against transient cramps.',
        diagnosticImpact: 'Raises suspicion for peritoneal irritation.',
        discriminator: 'Diffuse cramping favors gastroenteritis.',
      },
    ],
    keySigns: [
      {
        finding: 'McBurney point tenderness',
        whyItMatters:
          'Focal RLQ tenderness supports local appendiceal irritation.',
        diagnosticImpact: 'Raises suspicion for appendicitis.',
        discriminator: 'Diffuse tenderness is less specific.',
      },
      {
        finding: 'Rebound or guarding',
        whyItMatters:
          'Peritoneal signs suggest advanced inflammation or perforation risk.',
        diagnosticImpact: 'Increases urgency.',
        discriminator:
          'Simple gastroenteritis should not cause focal peritonism.',
      },
      {
        finding: 'Rovsing sign',
        whyItMatters:
          'Contralateral palpation causing RLQ pain supports peritoneal irritation.',
        diagnosticImpact: 'Supports appendicitis.',
        discriminator:
          'Functional pain is less likely to produce this pattern.',
      },
    ],
    examPearls: [
      {
        id: 'rovsing-sign',
        label: 'Rovsing sign',
        explanation:
          'Right lower quadrant pain with left lower quadrant palpation.',
        whyItMatters:
          'It supports peritoneal irritation and helps distinguish appendicitis from diffuse gastroenteritis.',
      },
    ],
    scoringSystems: [
      {
        id: 'alvarado-score',
        name: 'Alvarado score',
        use: 'Risk stratification for suspected appendicitis.',
        components: ['Migration', 'Anorexia', 'Nausea or vomiting'],
        caution: 'Use as an educational aid, not a standalone diagnosis.',
      },
    ],
    investigations: [
      {
        test: 'CBC',
        significance:
          'Leukocytosis supports inflammation but does not rule appendicitis in or out alone.',
        interpretation: 'A left shift increases suspicion when the story fits.',
        discriminator:
          'Normal WBC should not override progressive focal RLQ findings.',
      },
      {
        test: 'Ultrasound',
        significance:
          'Useful first-line imaging in children and pregnancy because it can show a noncompressible appendix without radiation.',
        interpretation:
          'Positive imaging supports appendicitis; nondiagnostic imaging may need escalation.',
        discriminator: 'Ovarian or urinary mimics may also be assessed.',
      },
      {
        test: 'CT abdomen/pelvis',
        significance:
          'High diagnostic yield in adults when diagnosis is uncertain or complications are suspected.',
        interpretation:
          'Appendiceal enlargement or periappendiceal inflammation supports diagnosis.',
        discriminator:
          'Can reveal diverticulitis, stone, abscess, or malignancy mimics.',
      },
    ],
    differentials: [
      {
        id: 'gastroenteritis',
        diagnosis: 'Gastroenteritis',
        whyConfused:
          'Both can cause abdominal pain, nausea, and low-grade fever.',
        distinguishingPoint:
          'Prominent diarrhea and diffuse crampy pain favor gastroenteritis, while progressive focal RLQ tenderness favors appendicitis.',
        keySeparator: 'Localization and peritoneal signs.',
        classicTrap:
          'Assuming early appendicitis is viral gastroenteritis before pain localizes.',
      },
    ],
    management: [
      {
        step: 'Early surgical assessment',
        rationale:
          'Definitive management planning matters because delayed recognition increases perforation risk.',
        urgency:
          'Urgent when peritoneal signs, sepsis, or perforation concern is present.',
      },
      {
        step: 'Supportive care while evaluating',
        rationale:
          'Fluids, analgesia, and antiemetics stabilize the learner-level management frame without replacing diagnosis.',
        urgency: 'Prompt in dehydrated or systemically unwell patients.',
      },
      {
        step: 'Imaging-directed confirmation when uncertain',
        rationale:
          'Imaging helps separate appendicitis from gynecologic, urinary, and bowel mimics.',
        urgency: 'Do not delay escalation when peritonitis is present.',
      },
    ],
    complications: ['Perforation', 'Abscess'],
    pitfalls: [
      {
        pitfall: 'Normal WBC false reassurance',
        whyItHappens:
          'Early appendicitis may not yet have strong lab abnormalities.',
        consequence: 'Delayed diagnosis can increase perforation risk.',
        saferHeuristic:
          'Prioritize progression and focal peritoneal findings over a single normal lab.',
      },
      {
        pitfall: 'Pelvic or retrocecal appendix anatomy',
        whyItHappens: 'Position changes the site of irritation.',
        consequence: 'Pain may appear suprapubic, flank, or back-predominant.',
        saferHeuristic:
          'Use psoas, obturator, and serial exams when localization is atypical.',
      },
      {
        pitfall: 'Transient pain improvement after perforation',
        whyItHappens: 'Pressure can briefly decompress after rupture.',
        consequence: 'False reassurance may delay treatment of peritonitis.',
        saferHeuristic:
          'Reassess vitals and peritoneal signs when symptoms change suddenly.',
      },
    ],
    recallPrompts: [
      {
        id: 'appendicitis-pattern',
        type: 'WHY_IT_MATTERS',
        prompt:
          'Why does periumbilical pain migrating to the RLQ increase suspicion for appendicitis?',
        answer:
          'It reflects progression from visceral to parietal peritoneal irritation, making appendicitis more likely than nonspecific gastroenteritis.',
        explanation:
          'The temporal pain shift is a diagnostic reasoning anchor, not just a symptom.',
        linkedConcept: 'migratory pain',
        sourceSection: 'clinicalPattern',
        difficulty: 'BASIC',
      },
      {
        id: 'appendicitis-vs-gastroenteritis',
        type: 'DISTINGUISH',
        prompt: 'What pattern favors appendicitis over gastroenteritis?',
        answer:
          'Progressive localized RLQ tenderness and peritoneal signs favor appendicitis over diffuse cramps with prominent diarrhea.',
        explanation: 'The key is localization and peritoneal irritation.',
        linkedConcept: 'appendicitis vs gastroenteritis',
        sourceSection: 'differentials',
        difficulty: 'BASIC',
      },
      {
        id: 'appendicitis-rovsing-recall',
        type: 'PEARL_RECALL',
        prompt: 'What does Rovsing sign suggest?',
        answer:
          'Right lower quadrant pain with left lower quadrant palpation suggests peritoneal irritation.',
        explanation: 'It is an exam-based clue toward appendicitis.',
        linkedConcept: 'Rovsing sign',
        sourceSection: 'examPearls',
        difficulty: 'BASIC',
      },
    ],
    references: ['Editorial review required before publication.'],
    ...overrides,
  };
}

function buildTypedPearl(overrides: Record<string, unknown> = {}) {
  return {
    id: 'dka-kussmaul-respirations',
    type: 'EXAM',
    title: 'Kussmaul respirations',
    content:
      'Deep, labored respirations support clinically significant metabolic acidosis rather than uncomplicated hyperglycemia.',
    whyItMatters:
      'This shifts concern toward advanced DKA physiology and need for close monitoring.',
    discriminator:
      'Favors ketoacidosis over isolated hyperglycemia or anxiety-related tachypnea.',
    managementImplication:
      'Prompts electrolyte-aware DKA management rather than simple glucose correction.',
    escalationImplication:
      'Raises concern for monitored care when paired with altered mentation or profound acidemia.',
    trapAvoided:
      'Avoids dismissing compensatory respiratory effort as nonspecific shortness of breath.',
    ...overrides,
  };
}

function assertStrictOpenAiSchema(schema: unknown, path = 'root') {
  if (!schema || typeof schema !== 'object') {
    return;
  }

  const record = schema as Record<string, unknown>;
  if (record.type === 'object' || record.properties) {
    const properties = (record.properties ?? {}) as Record<string, unknown>;
    const keys = Object.keys(properties);

    expect(record.additionalProperties).toBe(false);
    expect(Array.isArray(record.required)).toBe(true);

    for (const key of keys) {
      expect(record.required as string[]).toContain(key);
      assertStrictOpenAiSchema(properties[key], `${path}.${key}`);
    }
  }

  if (record.type === 'array' && record.items) {
    assertStrictOpenAiSchema(record.items, `${path}[]`);
  }

  for (const key of ['anyOf', 'oneOf', 'allOf']) {
    const children = record[key];
    if (Array.isArray(children)) {
      children.forEach((child, index) =>
        assertStrictOpenAiSchema(child, `${path}.${key}[${index}]`),
      );
    }
  }
}

function setMockOpenAiCreate(
  service: DiagnosisEducationService,
  create: jest.Mock,
) {
  const wrappedCreate = jest.fn().mockImplementation((request, options) => {
    const message = request.messages?.find(
      (item: { role: string }) => item.role === 'user',
    );
    const body =
      typeof message?.content === 'string'
        ? (JSON.parse(message.content) as Record<string, unknown>)
        : {};
    if (body.task === 'Review assembled Education as one learner-facing artifact.') {
      return Promise.resolve({
        choices: [{ message: { content: JSON.stringify({ findings: [] }) } }],
      });
    }
    return create(request, options);
  });
  Object.defineProperty(service, 'openaiClient', {
    value: {
      chat: {
        completions: {
          create: wrappedCreate,
        },
      },
    },
  });
}

function buildSectionOpenAiResponse(
  request: { messages?: Array<{ role: string; content: string }> },
  payload: Record<string, unknown>,
) {
  const message = request.messages?.find((item) => item.role === 'user');
  const body =
    typeof message?.content === 'string'
      ? (JSON.parse(message.content) as Record<string, unknown>)
      : {};
  const section = body.outputOnly;

  if (typeof section === 'string' && section in payload) {
    return {
      choices: [
        {
          message: {
            content: JSON.stringify({ [section]: payload[section] }),
          },
        },
      ],
    };
  }

  return {
    choices: [{ message: { content: JSON.stringify(payload) } }],
  };
}

function mockOpenAiDraft(service: DiagnosisEducationService, payload: string) {
  const parsedPayload = (() => {
    try {
      const parsed = JSON.parse(payload);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  })();
  const create = jest.fn().mockImplementation((request) => {
    if (!parsedPayload) {
      return Promise.resolve({
        choices: [{ message: { content: payload } }],
      });
    }
    return Promise.resolve(buildSectionOpenAiResponse(request, parsedPayload));
  });

  setMockOpenAiCreate(service, create);

  return create;
}

function mockOpenAiError(overrides: Record<string, unknown> = {}) {
  return Object.assign(new Error('Connection error'), {
    name: 'APIConnectionError',
    requestID: 'req_test_123',
    cause: Object.assign(new Error('other side closed'), {
      code: 'UND_ERR_SOCKET',
    }),
    ...overrides,
  });
}

function mockRetryDelay(service: DiagnosisEducationService) {
  return jest
    .spyOn(
      service as unknown as {
        waitForOpenAiRetry: (delayMs: number) => Promise<void>;
      },
      'waitForOpenAiRetry',
    )
    .mockResolvedValue(undefined);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, resolve, reject };
}

function buildGenerationContextForEducation() {
  const educationGenerationContract = {
    diagnosis: {
      diagnosisRegistryId: 'registry-1',
      name: 'Appendicitis',
      canonicalName: 'appendicitis',
    },
    authority: {
      editorialBrief: null,
      teachingRules: [],
    },
    learningGoals: [],
    teachingPoints: [],
    requiredDistinctions: [],
    constraints: {
      cautions: [],
      requiredMimics: [],
    },
    telemetry: {
      authoritativeTeachingRuleCount: 0,
      requiredDistinctionCount: 0,
      governedTeachingRulesPresent: false,
      exactCurrentBriefPresent: false,
    },
    sourceFingerprint: 'test-contract-fingerprint',
  };
  const plannedSectionRequirements = [
    ['summary', 'Inflammation'],
    ['clinicalPattern', 'appendicitis'],
    ['keySymptoms', 'Anorexia'],
    ['keySigns', 'Rovsing'],
    ['examPearls', 'Rovsing'],
    ['scoringSystems', 'Alvarado'],
    ['investigations', 'CBC'],
    ['differentials', 'gastroenteritis'],
    ['management', 'surgical assessment'],
    ['complications', 'perforation'],
    ['pitfalls', 'Normal WBC'],
  ] as const;
  const educationBlueprint = {
    diagnosis: educationGenerationContract.diagnosis,
    sourceFingerprint: 'test-contract-fingerprint',
    allocationVersion: 'education-blueprint-allocation.v1',
    blueprintFingerprint: 'test-blueprint-fingerprint',
    requirements: plannedSectionRequirements.map(([section, label]) => ({
      requirementKey: `test-requirement:${section}`,
      source: {
        type: 'editorial_brief_learning_goal',
        id: 'test-brief',
        revisionId: '1',
        sourceFingerprint: 'test-contract-fingerprint',
      },
      category: 'test_requirement',
      group: 'core_explanatory_content',
      label,
      governedContent: {
        acceptableManifestations:
          section === 'examPearls'
            ? ['Rovsing sign', 'Kussmaul respirations']
            : [label],
      },
      targetSections: [section],
      primarySection: section,
      secondarySections: [],
      required: true,
      realizationMode: 'single_section',
      linkedRequirementKeys: [],
      warnings: [],
    })),
    sections: plannedSectionRequirements.map(([section]) => ({
      section,
      requirementKeys: [`test-requirement:${section}`],
      required: true,
    })),
    unresolvedRequirements: [],
    telemetry: {
      totalRequirementCount: plannedSectionRequirements.length,
      allocatedRequirementCount: plannedSectionRequirements.length,
      unresolvedRequirementCount: 0,
      requiredDistinctionCount: 0,
      multiSectionRequirementCount: 0,
      sectionRequirementCounts: Object.fromEntries(
        plannedSectionRequirements.map(([section]) => [section, 1]),
      ),
    },
  };

  return {
    diagnosis: {
      id: 'registry-1',
      displayLabel: 'Appendicitis',
      canonicalName: 'appendicitis',
      specialty: 'General Surgery',
      category: 'Inflammatory',
      bodySystem: 'Gastrointestinal',
      clinicalSetting: 'EMERGENCY',
      difficultyBand: 'BASIC',
      aliases: ['Acute appendicitis'],
    },
    conciseClinicalContext: 'Appendicitis | General Surgery',
    learningGoals: [],
    mustInclude: ['McBurney point tenderness', 'Rovsing sign'],
    avoid: [],
    mimics: [{ diagnosis: 'gastroenteritis' }],
    discriminators: [
      {
        finding: 'Localized peritoneal signs argue against gastroenteritis.',
        discriminatesFrom: 'gastroenteritis',
        rationale:
          'Unlike gastroenteritis, appendicitis causes focal peritonism.',
      },
    ],
    pitfalls: ['Normal early WBC'],
    investigations: ['CT abdomen'],
    scoringSystems: ['Alvarado score'],
    managementAnchors: ['surgical consultation'],
    requiredTeachingUnits: [],
    educationGenerationContract,
    educationBlueprint,
    suggestedManifestations: [],
    editorialBrief: null,
    difficultyStrategy: {
      targetDifficulty: 'medium',
      avoidTooEarly: [],
      allowAlternativeManifestations: true,
    },
    difficultyGuidance: {
      baselineDifficulty: 'BASIC',
      targetDifficulty: null,
      targetSolveClue: null,
      forbiddenEarlyClues: [],
      keepAliveDifferentials: ['gastroenteritis'],
    },
    sourceSummary: {
      hasEducation: false,
      hasCases: true,
      hasRules: true,
      governedTeachingRulesPresent: false,
      legacyKnowledgeGuidancePresent: true,
      hasGraphFacts: false,
      hasEditorialBrief: false,
      authoritativeTeachingRuleCount: 0,
      requiredDistinctionCount: 0,
      educationBlueprintRequirementCount: plannedSectionRequirements.length,
      educationBlueprintUnresolvedRequirementCount: 0,
    },
  };
}

function buildService(overrides: { generationContextBuilder?: unknown } = {}) {
  const candidate = {
    id: 'candidate-1',
    diagnosisRegistryId: 'registry-1',
    educationId: null,
    reviewStatus: 'PENDING_REVIEW',
  };
  const candidateService = {
    createWholeCandidate: jest.fn().mockResolvedValue(candidate),
  };
  const lifecyclePolicy = {
    assertEducationGenerationReady: jest.fn().mockResolvedValue({}),
  };
  const tx = {
    diagnosisEducation: {
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn().mockResolvedValue(buildEducation({ version: 2 })),
      create: jest.fn(),
    },
    diagnosisEducationRevision: {
      findUnique: jest.fn().mockResolvedValue({ id: 'revision-existing' }),
      create: jest.fn().mockResolvedValue({ id: 'revision-1' }),
    },
  };
  const prisma = {
    diagnosisRegistry: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'registry-1',
        displayLabel: 'Appendicitis',
        canonicalName: 'appendicitis',
        specialty: 'General Surgery',
        category: 'Inflammatory',
        bodySystem: 'Gastrointestinal',
        clinicalSetting: 'EMERGENCY',
        difficultyBand: 'BASIC',
      }),
    },
    diagnosisEducation: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
      create: jest.fn(),
    },
    gameSession: {
      findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(
      async (handler: (transaction: typeof tx) => Promise<unknown>) =>
        handler(tx),
    ),
  };
  const generationContextBuilder =
    overrides.generationContextBuilder ?? {
      build: jest.fn().mockResolvedValue(buildGenerationContextForEducation()),
    };

  return {
    prisma,
    tx,
    service: new DiagnosisEducationService(
      prisma as never,
      undefined,
      undefined,
      undefined,
      undefined,
      generationContextBuilder as never,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      candidateService as never,
      undefined,
      lifecyclePolicy as never,
    ),
    candidateService,
    candidate,
    lifecyclePolicy,
    generationContextBuilder,
  };
}

describe('DiagnosisEducationService', () => {
  beforeEach(() => {
    Object.entries(requiredEnv).forEach(([key, value]) => {
      process.env[key] = value;
    });
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_EDUCATION_GENERATION_ENABLED;
    resetEnvCacheForTests();
  });

  afterEach(() => {
    Object.keys(requiredEnv).forEach((key) => {
      delete process.env[key];
    });
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_EDUCATION_GENERATION_ENABLED;
    resetEnvCacheForTests();
  });

  it('returns published player education when user completed a matching diagnosis', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findFirst.mockResolvedValue({
      ...buildEducation(),
      diagnosisRegistry: {
        id: 'registry-1',
        displayLabel: 'Appendicitis',
        canonicalName: 'appendicitis',
        specialty: 'General Surgery',
        category: 'Inflammatory',
        bodySystem: 'Gastrointestinal',
        clinicalSetting: 'EMERGENCY',
        difficultyBand: 'BASIC',
      },
    });

    const result = await service.getPublishedForUser({
      userId: 'user-1',
      diagnosisRegistryId: 'registry-1',
    });

    expect(prisma.gameSession.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        status: 'completed',
        completedAt: {
          not: null,
        },
        case: {
          diagnosisRegistryId: 'registry-1',
        },
      },
      select: { id: true },
    });

    expect(prisma.diagnosisEducation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          diagnosisRegistryId: 'registry-1',
          editorialStatus: DiagnosisEducationStatus.PUBLISHED,
        },
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        title: 'Appendicitis',
        version: 1,
      }),
    );
    expect(result).not.toHaveProperty('qualityWarnings');
  });

  it('returns admin-only quality warnings for review visibility', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        clinicalPattern: ['Patients may present with a variety of symptoms.'],
        differentials: ['Gastroenteritis may present with abdominal pain.'],
        recallPrompts: [
          {
            id: 'trivia',
            type: 'SHORT_ANSWER',
            prompt: 'What is appendicitis?',
            answer: 'Appendix inflammation.',
            sourceSection: 'summary',
            difficulty: 'BASIC',
          },
        ],
      }),
    );

    const result = await service.getAdminByDiagnosisRegistryId('registry-1');

    expect(result).toEqual(
      expect.objectContaining({
        education: expect.objectContaining({
          id: 'education-1',
        }) as unknown,
        qualityWarnings: expect.arrayContaining([
          'generic_filler_phrases_detected',
          'missing_structured_why_layer',
          'missing_comparative_differential_reasoning',
          'missing_why_it_matters_recall_prompt',
        ]) as unknown,
        publishBlockers: expect.any(Array) as unknown,
      }),
    );
  });

  it('returns 404 when published education exists but user has not completed matching diagnosis', async () => {
    const { prisma, service } = buildService();
    prisma.gameSession.findFirst.mockResolvedValue(null);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.diagnosisEducation.findFirst).not.toHaveBeenCalled();
  });

  it('returns 404 when user only has an incomplete session', async () => {
    const { prisma, service } = buildService();
    prisma.gameSession.findFirst.mockResolvedValue(null);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.gameSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'completed',
          completedAt: { not: null },
        }) as unknown,
      }),
    );
  });

  it('returns 404 when completed session is for a different diagnosis', async () => {
    const { prisma, service } = buildService();
    prisma.gameSession.findFirst.mockResolvedValue(null);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-2',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.gameSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          case: {
            diagnosisRegistryId: 'registry-2',
          },
        }) as unknown,
      }),
    );
  });

  it('hides missing or unpublished education from players', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findFirst.mockResolvedValue(null);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('blocks publication when high-risk content has no references', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        editorialStatus: DiagnosisEducationStatus.APPROVED,
        management: ['Surgical consultation and supportive care.'],
        references: null,
      }),
    );

    await expect(
      service.reviewEducation(
        'education-1',
        { status: DiagnosisEducationStatus.PUBLISHED, expectedVersion: 1 },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks publication when content contains dosing', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        editorialStatus: DiagnosisEducationStatus.APPROVED,
        management: ['Give 500 mg of medication.'],
        references: ['reviewed source'],
      }),
    );

    await expect(
      service.reviewEducation(
        'education-1',
        { status: DiagnosisEducationStatus.PUBLISHED, expectedVersion: 1 },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('invalidates published authority on manual material update', async () => {
    const { prisma, tx, service, candidateService } = buildService();
    const existing = buildEducation({
      editorialStatus: DiagnosisEducationStatus.PUBLISHED,
      publishedAt: new Date('2026-05-01T00:00:00.000Z'),
      version: 4,
    });
    prisma.diagnosisEducation.findUnique.mockResolvedValue(existing);
    tx.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        ...existing,
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        publishedAt: null,
        version: 5,
      }),
    );

    await service.updateByEducationId(
      'education-1',
      {
        title: 'Updated appendicitis education',
        expectedVersion: 4,
        summary: {
          definition: 'Updated definition.',
          highYieldTakeaway: 'Updated takeaway.',
        },
      },
      'admin-1',
    );

    expect(tx.diagnosisEducation.updateMany).toHaveBeenCalledWith({
      where: { id: 'education-1', version: 4 },
      data: expect.objectContaining({
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        publishedAt: null,
        version: 5,
      }),
    });
  });

  it('invalidates published authority on diagnosis-scoped upsert', async () => {
    const { prisma, tx, service, candidateService } = buildService();
    const existing = buildEducation({
      editorialStatus: DiagnosisEducationStatus.PUBLISHED,
      publishedAt: new Date('2026-05-01T00:00:00.000Z'),
      version: 6,
    });
    prisma.diagnosisEducation.findUnique.mockResolvedValue(existing);
    tx.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        ...existing,
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        publishedAt: null,
        version: 7,
      }),
    );

    await service.upsertForDiagnosisRegistry(
      'registry-1',
      {
        expectedVersion: 6,
        title: 'Updated education',
        summary: {
          definition: 'Updated definition.',
          highYieldTakeaway: 'Updated takeaway.',
        },
      },
      'admin-1',
    );

    expect(tx.diagnosisEducation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'education-1', version: 6 },
        data: expect.objectContaining({
          editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
          publishedAt: null,
          version: 7,
        }),
      }),
    );
  });

  it('invalidates approved authority on manual material update', async () => {
    const { prisma, tx, service } = buildService();
    const existing = buildEducation({
      editorialStatus: DiagnosisEducationStatus.APPROVED,
      publishedAt: null,
      version: 2,
    });
    prisma.diagnosisEducation.findUnique.mockResolvedValue(existing);
    tx.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({
        ...existing,
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        version: 3,
      }),
    );

    await service.updateByEducationId(
      'education-1',
      {
        expectedVersion: 2,
        summary: {
          definition: 'Updated definition.',
          highYieldTakeaway: 'Updated takeaway.',
        },
      },
      'admin-1',
    );

    expect(tx.diagnosisEducation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'education-1', version: 2 },
        data: expect.objectContaining({
          editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
          version: 3,
        }),
      }),
    );
  });

  it('rejects stale manual edits before mutation', async () => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({ version: 3 }),
    );

    await expect(
      service.updateByEducationId(
        'education-1',
        {
          expectedVersion: 2,
          summary: {
            definition: 'Stale definition.',
            highYieldTakeaway: 'Stale takeaway.',
          },
        },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.diagnosisEducation.updateMany).not.toHaveBeenCalled();
    expect(tx.diagnosisEducationRevision.create).not.toHaveBeenCalled();
  });

  it('rejects stale review decisions before mutation', async () => {
    const { prisma, tx, service } = buildService();
    prisma.diagnosisEducation.findUnique.mockResolvedValue(
      buildEducation({ version: 3 }),
    );

    await expect(
      service.reviewEducation(
        'education-1',
        {
          status: DiagnosisEducationStatus.APPROVED,
          expectedVersion: 2,
        },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.diagnosisEducation.updateMany).not.toHaveBeenCalled();
    expect(tx.diagnosisEducationRevision.create).not.toHaveBeenCalled();
  });

  it('makes published education visible to players immediately after review publish', async () => {
    const { prisma, tx, service } = buildService();
    let education = buildEducation({
      ...buildPublishableEducationSections(),
      editorialStatus: DiagnosisEducationStatus.APPROVED,
      publishedAt: null,
      references: ['reviewed source'],
    });
    prisma.diagnosisEducation.findUnique.mockImplementation(
      async () => education,
    );
    tx.diagnosisEducation.updateMany.mockImplementation(async ({ data }) => {
      education = {
        ...education,
        ...(data as Record<string, unknown>),
        version: education.version + 1,
      };
      return { count: 1 };
    });
    tx.diagnosisEducation.findUnique.mockImplementation(async () => education);
    prisma.diagnosisEducation.findFirst.mockImplementation(async () =>
      education.editorialStatus === DiagnosisEducationStatus.PUBLISHED
        ? {
            ...education,
            diagnosisRegistry: {
              id: 'registry-1',
              displayLabel: 'Appendicitis',
              canonicalName: 'appendicitis',
              specialty: 'General Surgery',
              category: 'Inflammatory',
              bodySystem: 'Gastrointestinal',
              clinicalSetting: 'EMERGENCY',
              difficultyBand: 'BASIC',
            },
          }
        : null,
    );

    await service.reviewEducation(
      'education-1',
      { status: DiagnosisEducationStatus.PUBLISHED, expectedVersion: 1 },
      'admin-1',
    );

    const result = await service.getPublishedForUser({
      userId: 'user-1',
      diagnosisRegistryId: 'registry-1',
    });

    expect(result).toEqual(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        title: 'Appendicitis',
      }),
    );
    expect(prisma.diagnosisEducation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
        where: {
          diagnosisRegistryId: 'registry-1',
          editorialStatus: DiagnosisEducationStatus.PUBLISHED,
        },
      }),
    );
  });

  it('logs structured diagnostics when public education is still unavailable', async () => {
    const { prisma, service } = buildService();
    prisma.gameSession.findFirst.mockResolvedValue(null);
    prisma.diagnosisEducation.findMany.mockResolvedValue([
      buildEducation({
        editorialStatus: DiagnosisEducationStatus.APPROVED,
        publishedAt: null,
      }),
    ]);
    prisma.gameSession.findMany.mockResolvedValue([
      {
        id: 'session-1',
        caseId: 'case-1',
        status: 'active',
        completedAt: null,
        startedAt: new Date('2026-05-01T00:00:00.000Z'),
      },
    ]);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.diagnosisEducation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { diagnosisRegistryId: 'registry-1' },
        select: expect.objectContaining({
          editorialStatus: true,
          publishedAt: true,
          reviewedAt: true,
        }) as unknown,
      }),
    );
    expect(prisma.gameSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          case: { diagnosisRegistryId: 'registry-1' },
        }) as unknown,
      }),
    );
  });

  it('keeps AI draft generation disabled unless explicitly enabled', async () => {
    const { service } = buildService();

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toThrow('AI education generation is disabled');
  });

  it('fails safely when AI returns malformed JSON', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(service, '{"summary":');

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toThrow('AI returned invalid summary JSON');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('fails safely when AI returns malformed section shapes', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(
      service,
      JSON.stringify(
        buildValidGeneratedDraft({
          examPearls: [{ id: 'rovsing-sign', label: 'Rovsing sign' }],
        }),
      ),
    );

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns conflict for concurrent same-diagnosis generation', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service } = buildService();
    const registryLookup =
      deferred<ReturnType<typeof buildRegistryForGeneration>>();
    prisma.diagnosisRegistry.findUnique.mockReturnValue(registryLookup.promise);
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(service, JSON.stringify(buildValidGeneratedDraft()));

    const firstGeneration = service.generateDraft('registry-1', 'admin-1');
    await expect(
      service.generateDraft('registry-1', 'admin-2'),
    ).rejects.toBeInstanceOf(ConflictException);

    registryLookup.resolve(buildRegistryForGeneration());
    await firstGeneration;
  });

  it('releases the same-diagnosis generation lock after success', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const create = mockOpenAiDraft(
      service,
      JSON.stringify(buildValidGeneratedDraft()),
    );

    await service.generateDraft('registry-1', 'admin-1');
    await service.generateDraft('registry-1', 'admin-1');

    expect(create).toHaveBeenCalledTimes(24);
  });

  it('releases the same-diagnosis generation lock after failure', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const validDraft = buildValidGeneratedDraft();
    const create = jest
      .fn()
      .mockResolvedValueOnce({
        choices: [{ message: { content: '{"summary":' } }],
      })
      .mockImplementation((request) =>
        Promise.resolve(buildSectionOpenAiResponse(request, validDraft)),
      );
    setMockOpenAiCreate(service, create);

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toThrow('AI returned invalid summary JSON');
    await service.generateDraft('registry-1', 'admin-1');

    expect(create).toHaveBeenCalledTimes(13);
  });

  it('retries connection-level AI generation failure then succeeds', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service, candidate } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const validDraft = buildValidGeneratedDraft();
    const create = jest
      .fn()
      .mockRejectedValueOnce(mockOpenAiError())
      .mockImplementation((request) =>
        Promise.resolve(buildSectionOpenAiResponse(request, validDraft)),
      );
    setMockOpenAiCreate(service, create);
    const retryDelay = mockRetryDelay(service);

    const result = await service.generateDraft('registry-1', 'admin-1');

    expect(result).toEqual(candidate);
    expect(create).toHaveBeenCalledTimes(13);
    expect(retryDelay).toHaveBeenCalledWith(500);
  });

  it('returns 503 after persistent connection-level AI generation failures', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const create = jest.fn().mockRejectedValue(mockOpenAiError());
    setMockOpenAiCreate(service, create);
    const retryDelay = mockRetryDelay(service);

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(create).toHaveBeenCalledTimes(2);
    expect(retryDelay).toHaveBeenNthCalledWith(1, 500);
    expect(retryDelay).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][1]).toEqual(
      expect.objectContaining({ maxRetries: 0, timeout: 45_000 }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not retry OpenAI invalid request errors', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const invalidRequestError = Object.assign(new Error('Invalid schema'), {
      name: 'BadRequestError',
      status: 400,
      requestID: 'req_bad_schema',
    });
    const create = jest.fn().mockRejectedValue(invalidRequestError);
    setMockOpenAiCreate(service, create);
    const retryDelay = mockRetryDelay(service);

    await expect(service.generateDraft('registry-1', 'admin-1')).rejects.toBe(
      invalidRequestError,
    );

    expect(create).toHaveBeenCalledTimes(1);
    expect(retryDelay).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates a validated AI draft candidate without mutating Education', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service, candidateService, candidate } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(service, JSON.stringify(buildValidGeneratedDraft()));

    const result = await service.generateDraft('registry-1', 'admin-1');

    expect(candidateService.createWholeCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        education: null,
        proposedEducation: expect.objectContaining({
          summary: expect.objectContaining({
            definition: 'Inflammation of the appendix.',
            highYieldTakeaway:
              'Migratory right lower quadrant pain is high-yield.',
          }),
          examPearls: expect.arrayContaining([
            expect.objectContaining({
              id: 'rovsing-sign',
              label: 'Rovsing sign',
              explanation:
                'Right lower quadrant pain with left lower quadrant palpation.',
              whyItMatters:
                'It supports peritoneal irritation and helps distinguish appendicitis from diffuse gastroenteritis.',
            }),
          ]),
        }),
        createdByUserId: 'admin-1',
      }),
    );
    expect(tx.diagnosisEducation.create).not.toHaveBeenCalled();
    expect(tx.diagnosisEducation.updateMany).not.toHaveBeenCalled();
    expect(tx.diagnosisEducationRevision.create).not.toHaveBeenCalled();
    expect(result).toEqual(candidate);
  });

  it('normalizes typed generated pearls with critique metadata', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service, candidateService } = buildService();
    const typedPearl = buildTypedPearl();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(
      service,
      JSON.stringify(
        buildValidGeneratedDraft({
          examPearls: [typedPearl],
        }),
      ),
    );

    await service.generateDraft('registry-1', 'admin-1');

    expect(candidateService.createWholeCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        proposedEducation: expect.objectContaining({
          examPearls: [
            expect.objectContaining({
              id: 'dka-kussmaul-respirations',
              type: 'EXAM',
              title: 'Kussmaul respirations',
              content:
                'Deep, labored respirations support clinically significant metabolic acidosis rather than uncomplicated hyperglycemia.',
              critique: expect.objectContaining({
                warnings: expect.any(Array),
                operationalReasoningScore: expect.any(Number),
              }) as unknown,
            }),
          ],
        }),
      }),
    );
    expect(tx.diagnosisEducation.create).not.toHaveBeenCalled();
  });

  it('does not persist an AI draft candidate when governed coverage is definitively missing', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const generationContext = buildGenerationContextForEducation();
    generationContext.educationGenerationContract.teachingPoints = [
      {
        ruleId: 'rule-dxa',
        stableKey: 'dxa-role',
        revisionId: 'rule-dxa-rev',
        revisionNumber: 1,
        materialHash: 'hash-dxa',
        approvalDecisionId: 'approval-dxa',
        type: 'investigation_concept',
        title: 'DXA role',
        rationale: 'DXA provides fracture-risk context.',
        importance: 'high',
        acceptableManifestations: ['DXA'],
        requiredDifferentials: [],
        expectedEvidence: { role: 'fracture-risk context' },
        difficultyHints: null,
        appliesToEducation: true,
        appliesToCaseGeneration: true,
      },
    ];
    generationContext.educationGenerationContract.telemetry.authoritativeTeachingRuleCount = 1;
    generationContext.educationGenerationContract.telemetry.governedTeachingRulesPresent = true;
    generationContext.educationBlueprint = {
      ...generationContext.educationBlueprint,
      requirements: [
        {
          requirementKey: 'test-requirement:summary',
          source: {
            type: 'editorial_brief_learning_goal',
            id: 'test-brief',
            revisionId: '1',
            sourceFingerprint:
              generationContext.educationGenerationContract.sourceFingerprint,
          },
          category: 'test_requirement',
          group: 'core_explanatory_content',
          label: 'Inflammation',
          governedContent: { acceptableManifestations: ['Inflammation'] },
          targetSections: ['summary'],
          primarySection: 'summary',
          secondarySections: [],
          required: true,
          realizationMode: 'single_section',
          linkedRequirementKeys: [],
          warnings: [],
        },
        {
          requirementKey: 'teaching-rule:rule-dxa:rule-dxa-rev',
          source: {
            type: 'teaching_rule',
            id: 'rule-dxa',
            revisionId: 'rule-dxa-rev',
            sourceFingerprint:
              generationContext.educationGenerationContract.sourceFingerprint,
          },
          category: 'investigation_concept',
          group: 'structured_teaching_object',
          label: 'DXA role',
          governedContent: {
            title: 'DXA role',
            acceptableManifestations: ['DXA'],
            expectedEvidence: { role: 'fracture-risk context' },
          },
          targetSections: ['investigations'],
          primarySection: 'investigations',
          secondarySections: [],
          required: true,
          realizationMode: 'single_section',
          linkedRequirementKeys: [],
          warnings: [],
        },
      ],
      sections: [
        {
          section: 'summary',
          requirementKeys: ['test-requirement:summary'],
          required: true,
        },
        {
          section: 'investigations',
          requirementKeys: ['teaching-rule:rule-dxa:rule-dxa-rev'],
          required: true,
        },
      ],
      telemetry: {
        ...generationContext.educationBlueprint.telemetry,
        totalRequirementCount: 2,
        allocatedRequirementCount: 2,
        sectionRequirementCounts: {
          ...generationContext.educationBlueprint.telemetry
            .sectionRequirementCounts,
          summary: 1,
          investigations: 1,
        },
      },
    };
    const generationContextBuilder = {
      build: jest.fn().mockResolvedValue(generationContext),
    };
    const { prisma, service, candidateService } = buildService({
      generationContextBuilder,
    });
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(service, JSON.stringify(buildValidGeneratedDraft()));

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toThrow(
      'Generated Education is missing governed curriculum requirements',
    );
    expect(candidateService.createWholeCandidate).not.toHaveBeenCalled();
  });

  it('requests the exact diagnosis education JSON schema from AI', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const create = mockOpenAiDraft(
      service,
      JSON.stringify(buildValidGeneratedDraft()),
    );

    await service.generateDraft('registry-1', 'admin-1');

    const request = create.mock.calls[0][0] as {
      response_format: {
        type: string;
        json_schema?: {
          strict?: boolean;
          schema?: {
            type?: string;
            properties?: Record<string, unknown>;
            required?: string[];
            additionalProperties?: boolean;
          };
        };
      };
      messages: Array<{ role: string; content: string }>;
    };
    expect(request.response_format.type).toBe('json_schema');
    expect(request.response_format.json_schema?.strict).toBe(true);
    expect(request.response_format.json_schema?.schema).toEqual(
      expect.objectContaining({
        type: 'object',
        required: ['summary'],
        additionalProperties: false,
        properties: expect.objectContaining({
          summary: expect.any(Object),
        }) as unknown,
      }),
    );
    expect(
      Object.keys(
        request.response_format.json_schema?.schema?.properties ?? {},
      ),
    ).toEqual(['summary']);
    expect(request.messages[0].content).toContain(
      'Generate one diagnosis education section',
    );
    expect(request.messages[0].content).toContain('Education Blueprint');
    expect(request.messages[1].content).toContain('"outputOnly":"summary"');
    expect(request.messages[1].content).toContain('educationBlueprint');
    expect(request.messages[1].content).toContain(
      'test-contract-fingerprint',
    );
    expect(request.messages[1].content).toContain(
      'test-blueprint-fingerprint',
    );
    expect(request.messages[1].content).toContain('authoritativeTeachingPlan');
    expect(request.messages[1].content).toContain('plannedSections');
    expect(request.messages[1].content).toContain('requirements');
    expect(request.messages[1].content).toContain('McBurney point tenderness');
    expect(request.messages[1].content).toContain(
      'Localized peritoneal signs argue against gastroenteritis.',
    );
    expect(request.messages[1].content).toContain(
      'Return an object with exactly the requested section key.',
    );
    expect(request.messages[1].content).not.toContain(
      'RAW_FOURTH_CLUE_SHOULD_NOT_BE_SENT',
    );
    expect(request.messages[1].content).not.toContain(
      'FULL_RAW_CASE_PAYLOAD_SHOULD_NOT_BE_SENT',
    );
    expect(create.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        timeout: 45_000,
        maxRetries: 0,
      }),
    );
  });

  it('generateDraft calls GenerationContextBuilder', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const context = buildGenerationContextForEducation();
    const generationContextBuilder = {
      build: jest.fn().mockResolvedValue({
        ...context,
        diagnosis: {
          id: 'registry-1',
          displayLabel: 'Appendicitis',
          canonicalName: 'appendicitis',
          specialty: 'General Surgery',
          category: 'Inflammatory',
          bodySystem: 'Gastrointestinal',
          clinicalSetting: 'EMERGENCY',
          difficultyBand: 'BASIC',
          aliases: ['Acute appendicitis'],
        },
        conciseClinicalContext: 'Appendicitis | General Surgery',
        learningGoals: ['Teach peritoneal irritation.'],
        mustInclude: ['McBurney point tenderness', 'Rovsing sign'],
        avoid: [],
        mimics: [{ diagnosis: 'gastroenteritis' }],
        discriminators: [
          {
            finding:
              'Localized peritoneal signs argue against gastroenteritis.',
            discriminatesFrom: 'gastroenteritis',
            rationale:
              'Unlike gastroenteritis, appendicitis causes focal peritonism.',
          },
        ],
        pitfalls: ['Normal early WBC'],
        investigations: ['CT abdomen'],
        scoringSystems: ['Alvarado score'],
        managementAnchors: ['surgical consultation'],
        difficultyGuidance: {
          baselineDifficulty: 'BASIC',
          targetDifficulty: null,
          targetSolveClue: null,
          forbiddenEarlyClues: [],
          keepAliveDifferentials: ['gastroenteritis'],
        },
        sourceSummary: {
          ...context.sourceSummary,
          hasEducation: false,
          hasCases: false,
          hasRules: true,
          hasGraphFacts: false,
        },
      }),
    };
    const { prisma, tx, service } = buildService({
      generationContextBuilder,
    });
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    const create = mockOpenAiDraft(
      service,
      JSON.stringify(buildValidGeneratedDraft()),
    );

    await service.generateDraft('registry-1', 'admin-1');

    expect(generationContextBuilder.build).toHaveBeenCalledWith({
      diagnosisRegistryId: 'registry-1',
      purpose: 'education',
    });
    const request = create.mock.calls[0][0] as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(request.messages[1].content).toContain('compactGenerationContext');
    expect(request.messages[1].content).toContain('McBurney point tenderness');
    expect(request.messages[1].content).toContain(
      'Localized peritoneal signs argue against gastroenteritis.',
    );
  });

  it('logs compact generation context metrics', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    mockOpenAiDraft(service, JSON.stringify(buildValidGeneratedDraft()));
    const log = jest
      .spyOn(
        (
          service as unknown as {
            logger: { log: (message: string) => void };
          }
        ).logger,
        'log',
      )
      .mockImplementation(() => undefined);

    await service.generateDraft('registry-1', 'admin-1');

    const contextPayload = log.mock.calls
      .map(([message]) => JSON.parse(message) as Record<string, unknown>)
      .find(
        (payload) =>
          payload.event === 'diagnosis_education.generate.context_built',
      );
    expect(contextPayload).toEqual(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        purpose: 'education',
        contextChars: expect.any(Number),
        learningGoalCount: expect.any(Number),
        mimicCount: expect.any(Number),
        discriminatorCount: expect.any(Number),
        sourceSummary: expect.objectContaining({
          hasRules: true,
        }) as unknown,
      }),
    );
  });

  it('sends an OpenAI strict-compatible structured output schema', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    tx.diagnosisEducation.create.mockResolvedValue(
      buildEducation({
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        source: DiagnosisEducationSource.AI_ASSISTED,
        reviewedAt: null,
        reviewedByUserId: null,
        publishedAt: null,
      }),
    );
    const create = mockOpenAiDraft(
      service,
      JSON.stringify(buildValidGeneratedDraft()),
    );

    await service.generateDraft('registry-1', 'admin-1');

    const request = create.mock.calls[0][0] as {
      response_format: {
        json_schema?: { schema?: unknown };
      };
    };

    assertStrictOpenAiSchema(request.response_format.json_schema?.schema);
  });

  it('logs prompt metrics before the OpenAI draft call', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    prisma.diagnosisEducation.findUnique.mockResolvedValue(null);
    tx.diagnosisEducation.create.mockResolvedValue(
      buildEducation({
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        source: DiagnosisEducationSource.AI_ASSISTED,
        reviewedAt: null,
        reviewedByUserId: null,
        publishedAt: null,
      }),
    );
    mockOpenAiDraft(service, JSON.stringify(buildValidGeneratedDraft()));
    const log = jest
      .spyOn(
        (
          service as unknown as {
            logger: { log: (message: string) => void };
          }
        ).logger,
        'log',
      )
      .mockImplementation(() => undefined);

    await service.generateDraft('registry-1', 'admin-1');

    const promptMetricPayload = log.mock.calls
      .map(([message]) => JSON.parse(message) as Record<string, unknown>)
      .find(
        (payload) =>
          payload.event === 'diagnosis_education.generate.prompt_metrics',
      );
    expect(promptMetricPayload).toEqual(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        model: 'gpt-4o-mini',
        timeoutMs: 45_000,
        promptCharacterCount: expect.any(Number),
        approximatePromptTokenCount: expect.any(Number),
        systemMessageLength: expect.any(Number),
        userMessageLength: expect.any(Number),
      }),
    );
    expect(Number(promptMetricPayload?.promptCharacterCount)).toBeLessThan(
      22_000,
    );
    expect(
      Number(promptMetricPayload?.approximatePromptTokenCount),
    ).toBeLessThan(5_500);
  });

  it('collects quality warnings for generic low-density education', () => {
    const { service } = buildService();
    const warnings = (
      service as unknown as {
        collectEducationQualityWarnings: (
          draft: Record<string, unknown>,
        ) => string[];
      }
    ).collectEducationQualityWarnings({
      ...buildValidGeneratedDraft({
        clinicalPattern: ['Patients may present with a variety of symptoms.'],
        differentials: ['Gastroenteritis may present with abdominal pain.'],
        recallPrompts: [
          {
            id: 'trivia',
            type: 'SHORT_ANSWER',
            prompt: 'What is appendicitis?',
            answer: 'Appendix inflammation.',
            sourceSection: 'summary',
            difficulty: 'BASIC',
          },
        ],
      }),
    });

    expect(warnings).toContain('generic_filler_phrases_detected');
    expect(warnings).toContain('missing_why_it_matters_recall_prompt');
  });

  it('flags generic exam pearl why-layer prose', () => {
    const { service } = buildService();
    const warnings = (
      service as unknown as {
        collectEducationQualityWarnings: (
          draft: Record<string, unknown>,
        ) => string[];
      }
    ).collectEducationQualityWarnings({
      ...buildValidGeneratedDraft({
        examPearls: [
          {
            id: 'mental-status',
            label: 'Mental status',
            explanation: 'Assess for confusion or lethargy.',
            whyItMatters:
              'Critical for preventing deterioration during the management process.',
          },
        ],
      }),
    });

    expect(warnings).toContain('generic_exam_pearl_why_layer');
  });

  it('allows operational exam pearl why-layer prose', () => {
    const { service } = buildService();
    const warnings = (
      service as unknown as {
        collectEducationQualityWarnings: (
          draft: Record<string, unknown>,
        ) => string[];
      }
    ).collectEducationQualityWarnings({
      ...buildValidGeneratedDraft({
        examPearls: [
          {
            id: 'potassium-risk',
            label: 'Potassium risk',
            explanation:
              'Check potassium before insulin when DKA is suspected.',
            whyItMatters:
              'Hypokalemia risk changes insulin timing because treatment can shift potassium intracellularly and worsen instability.',
          },
        ],
      }),
    });

    expect(warnings).not.toContain('generic_exam_pearl_why_layer');
  });

  it('collects typed pearl warning codes from critique metadata', () => {
    const { service } = buildService();
    const warnings = (
      service as unknown as {
        collectEducationQualityWarnings: (
          draft: Record<string, unknown>,
        ) => string[];
      }
    ).collectEducationQualityWarnings({
      ...buildValidGeneratedDraft({
        examPearls: [
          buildTypedPearl({
            content: 'Important finding.',
            whyItMatters: '',
            discriminator: '',
            managementImplication: '',
            escalationImplication: '',
            trapAvoided: '',
          }),
        ],
      }),
    });

    expect(warnings).toContain('typed_pearl_too_short');
    expect(warnings).toContain('typed_pearl_missing_why_layer');
  });

  it('normalizes safe legacy AI aliases before validation', async () => {
    const { service } = buildService();
    const legacyDraft = {
      ...buildValidGeneratedDraft({
        summary: 'Inflammation of the appendix.',
      }),
      recognitionPattern: [
        'Periumbilical pain migrates to the right lower quadrant',
      ],
      differentialDistinguishers: [
        {
          id: 'gastroenteritis',
          diagnosis: 'Gastroenteritis',
          distinguishingPoint: 'Usually has diffuse cramps and diarrhea.',
        },
      ],
    };
    delete legacyDraft.clinicalPattern;
    delete legacyDraft.differentials;
    const normalized = (
      service as unknown as {
        normalizeGeneratedDraft: (
          draft: Record<string, unknown>,
        ) => Record<string, unknown>;
      }
    ).normalizeGeneratedDraft(legacyDraft);

    expect(normalized).toEqual(
      expect.objectContaining({
        summary: {
          definition: 'Inflammation of the appendix.',
        },
        clinicalPattern: [
          'Periumbilical pain migrates to the right lower quadrant',
        ],
        differentials: [
          {
            id: 'gastroenteritis',
            diagnosis: 'Gastroenteritis',
            distinguishingPoint: 'Usually has diffuse cramps and diarrhea.',
          },
        ],
      }),
    );
  });

  it('blocks education generation before model invocation when scaffold is incomplete', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { candidateService, lifecyclePolicy, prisma, service } =
      buildService();
    lifecyclePolicy.assertEducationGenerationReady.mockRejectedValueOnce(
      new ConflictException('Education generation is blocked'),
    );
    const create = jest.fn();
    Object.defineProperty(service, 'openaiClient', {
      value: {
        chat: {
          completions: {
            create,
          },
        },
      },
    });

    await expect(
      service.generateDraft('registry-1', 'admin-1'),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(create).not.toHaveBeenCalled();
    expect(prisma.diagnosisRegistry.findUnique).not.toHaveBeenCalled();
    expect(candidateService.createWholeCandidate).not.toHaveBeenCalled();
  });

  it('does not expose generated needs-review content to players', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findFirst.mockResolvedValue(null);

    await expect(
      service.getPublishedForUser({
        userId: 'user-1',
        diagnosisRegistryId: 'registry-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.diagnosisEducation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          editorialStatus: DiagnosisEducationStatus.PUBLISHED,
        }) as unknown,
      }),
    );
  });

  it('serves the latest published revision while a regenerated draft is in review', async () => {
    const { prisma, service } = buildService();
    prisma.diagnosisEducation.findFirst.mockResolvedValue(null);
    prisma.diagnosisEducation.findUnique.mockResolvedValue({
      ...buildEducation({
        editorialStatus: DiagnosisEducationStatus.NEEDS_REVIEW,
        version: 4,
        title: 'Draft Appendicitis',
      }),
      diagnosisRegistry: {
        id: 'registry-1',
        displayLabel: 'Appendicitis',
        canonicalName: 'appendicitis',
        specialty: 'General Surgery',
        category: 'Inflammatory',
        bodySystem: 'Gastrointestinal',
        clinicalSetting: 'EMERGENCY',
        difficultyBand: 'BASIC',
      },
      revisions: [
        {
          id: 'revision-published',
          educationId: 'education-1',
          version: 3,
          editorialStatus: DiagnosisEducationStatus.PUBLISHED,
          source: DiagnosisEducationSource.MANUAL,
          createdByUserId: 'admin-1',
          createdAt: new Date('2026-05-01T00:00:00.000Z'),
          snapshot: {
            title: 'Published Appendicitis',
            summary: {
              definition: 'Published definition.',
            },
            clinicalPattern: ['Published pattern'],
            keySymptoms: ['Published symptom'],
            keySigns: ['Published sign'],
            examPearls: ['Published pearl'],
            investigations: ['Published investigation'],
            differentials: ['Published differential'],
            management: ['Published management'],
            complications: ['Published complication'],
            pitfalls: ['Published pitfall'],
            recallPrompts: ['Published recall'],
            reviewedAt: '2026-05-01T00:00:00.000Z',
          },
        },
      ],
    });

    const result = await service.getPublishedForUser({
      userId: 'user-1',
      diagnosisRegistryId: 'registry-1',
    });

    expect(result).toEqual(
      expect.objectContaining({
        title: 'Published Appendicitis',
        summary: { definition: 'Published definition.' },
        recognitionPattern: ['Published pattern'],
        version: 3,
      }),
    );
  });

  it('regenerates published education as a candidate against the current version', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.AI_EDUCATION_GENERATION_ENABLED = 'true';
    resetEnvCacheForTests();
    const { prisma, tx, service, candidateService, candidate } = buildService();
    prisma.diagnosisRegistry.findUnique.mockResolvedValue(
      buildRegistryForGeneration(),
    );
    const existing = buildEducation({
      editorialStatus: DiagnosisEducationStatus.PUBLISHED,
      version: 3,
    });
    prisma.diagnosisEducation.findUnique.mockResolvedValue(existing);
    const create = mockOpenAiDraft(
      service,
      JSON.stringify(buildValidGeneratedDraft()),
    );

    const result = await service.generateDraft('registry-1', 'admin-1', 3);

    expect(create).toHaveBeenCalled();
    expect(result).toEqual(candidate);
    expect(candidateService.createWholeCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosisRegistryId: 'registry-1',
        education: existing,
      }),
    );
    expect(tx.diagnosisEducation.updateMany).not.toHaveBeenCalled();
    expect(tx.diagnosisEducationRevision.create).not.toHaveBeenCalled();
  });
});

describe('EducationSchemaContractService generation prompt contract', () => {
  it('keeps authoritative Teaching Plan separate from optional generation context', () => {
    const service = new EducationSchemaContractService();

    const compact = service.compactGenerationContext({
      diagnosis: { displayLabel: 'Osteogenesis Imperfecta' },
      conciseClinicalContext: 'OI clinical context.',
      learningGoals: ['Distinguish OI from rickets.'],
      requiredTeachingUnits: [],
      mustInclude: [],
      scoringSystems: [],
      investigations: [],
      mimics: [],
      discriminators: [],
      pitfalls: [],
      managementAnchors: [],
      educationGenerationContract: {
        sourceFingerprint: 'fingerprint',
        learningGoals: ['Distinguish OI from rickets.'],
        teachingPoints: [
          {
            title:
              'Differentiating Nutritional Vitamin D Deficiency Rickets from OI',
            type: 'differential_concept',
            importance: 'critical',
            rationale: 'Required by exact-current approved Teaching Rule.',
            acceptableManifestations: [],
          },
        ],
        requiredDistinctions: [
          {
            diagnosisRegistryId: '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
          },
        ],
        constraints: {
          cautions: ['Do not invent unsupported discriminator detail.'],
        },
      },
      educationBlueprint: {
        sourceFingerprint: 'fingerprint',
        allocationVersion: 'education-blueprint-allocation.v1',
        blueprintFingerprint: 'blueprint-fingerprint',
        telemetry: {
          totalRequirementCount: 2,
          allocatedRequirementCount: 2,
          unresolvedRequirementCount: 0,
          requiredDistinctionCount: 1,
          multiSectionRequirementCount: 0,
          sectionRequirementCounts: {
            differentials: 1,
          },
        },
        sections: [
          {
            section: 'differentials',
            requirementKeys: [
              'required-distinction:71e19421-85d3-4eca-a325-f1c53b3fcd5e:rule-rickets:rule-rickets-rev-1',
            ],
          },
        ],
        requirements: [
          {
            requirementKey:
              'required-distinction:71e19421-85d3-4eca-a325-f1c53b3fcd5e:rule-rickets:rule-rickets-rev-1',
            category: 'required_distinction',
            group: 'structured_teaching_object',
            label: 'Nutritional Vitamin D Deficiency Rickets',
            source: {
              type: 'required_distinction',
              id: 'rule-rickets',
              revisionId: 'rule-rickets-rev-1',
              sourceFingerprint: 'fingerprint',
            },
            targetSections: ['differentials'],
            primarySection: 'differentials',
            relatedDiagnosisRegistryId:
              '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            relatedDiagnosisName:
              'Nutritional Vitamin D Deficiency Rickets',
            linkedRequirementKeys: [
              'teaching-rule:rule-rickets:rule-rickets-rev-1',
            ],
            warnings: [],
          },
        ],
        unresolvedRequirements: [],
      },
    });

    expect(compact.authoritativeTeachingPlan).toEqual(
      expect.objectContaining({
        sourceFingerprint: 'fingerprint',
        requiredDistinctions: [
          {
            diagnosisRegistryId:
              '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
            diagnosisName: 'Nutritional Vitamin D Deficiency Rickets',
          },
        ],
      }),
    );
    expect(
      compact.authoritativeTeachingPlan?.teachingPoints[0]?.title,
    ).toContain('Nutritional Vitamin D Deficiency Rickets');
    expect(compact.educationBlueprint).toEqual(
      expect.objectContaining({
        blueprintFingerprint: 'blueprint-fingerprint',
        requirements: [
          expect.objectContaining({
            category: 'required_distinction',
            primarySection: 'differentials',
            relatedDiagnosisRegistryId:
              '71e19421-85d3-4eca-a325-f1c53b3fcd5e',
          }),
        ],
      }),
    );
  });
});
