export type ApiEnvelope<T> = {
  data: T;
  meta: {
    generatedAt: number;
    count: number;
  };
};

export type AttemptsPoint = {
  time: string;
  attempts: number;
};

export type AccuracyPoint = {
  caseId: string;
  accuracy: number;
  attempts: number;
};

export type WrongGuessPoint = {
  guess: string;
  count: number;
};

export type SignalPoint = {
  embeddingAvg: number;
  fuzzyAvg: number;
  ontologyAvg: number;
};

export type DashboardPayload = {
  topWrong: ApiEnvelope<WrongGuessPoint[]>;
  accuracy: ApiEnvelope<AccuracyPoint[]>;
  signals: ApiEnvelope<SignalPoint[]>;
  fallback: ApiEnvelope<Array<{ fallbackRate: number }>>;
  attemptsOverTime: ApiEnvelope<AttemptsPoint[]>;
};

export type AttemptsOverTimePayload = ApiEnvelope<AttemptsPoint[]>;

export type AdminViewer = {
  clerkId: string;
  email?: string;
  role: string;
  userId: string;
};

export type GenerateCasesPayload = {
  count: number;
  track?: string;
  bodySystem?: string;
  difficulty?: string;
  diagnosisRegistryIds?: string[];
};

export type GenerationMode = "registry_balanced" | "diagnosis_targeted";

export type GenerationResultTab =
  | "all"
  | "created"
  | "skipped"
  | "failed"
  | "planner";

export type GenerateCaseSkipReason =
  | "duplicate_answer"
  | "duplicate_scenario"
  | "low_quality"
  | "specialty_cluster"
  | "difficulty_balance";

export type PlannedGenerationDiagnosis = {
  diagnosisRegistryId: string;
  legacyDiagnosisId: string | null;
  displayLabel: string;
  canonicalName: string;
  acceptedAliases: string[];
  specialty: string | null;
  category: string | null;
  bodySystem: string | null;
  difficultyBand: string | null;
  existingCaseCount: number;
  lastGeneratedAt: string | null;
  recentUsePenaltyApplied: boolean;
};

export type PlannerDiagnosisComparison = {
  aiAnswer: string | null;
  normalizedAiAnswer: string | null;
  normalizedPlannerDiagnosis: string;
  matchesPlanner: boolean | null;
};

export type PlannerSelectionDiagnostics = {
  candidateCount: number;
  unusedCandidateCount: number;
  repeatedCandidateCount: number;
  selectedUnusedCount: number;
  selectedRepeatCount: number;
  repeatReason: string | null;
  existingCaseCountByDiagnosis: Record<string, number>;
  recentUsePenaltyApplied: boolean;
};

export type PlannedGenerationSlot = {
  batchId: string;
  index: number;
  diagnosis: PlannedGenerationDiagnosis | null;
  duplicatePrevented: boolean;
  selectionStatus: "selected" | "unavailable";
  repeatReason: string | null;
  existingCaseCount: number | null;
  recentUsePenaltyApplied: boolean;
  diagnostics: PlannerSelectionDiagnostics;
  comparison?: PlannerDiagnosisComparison;
};

export type GenerateCaseResultItem =
  | {
      index: number;
      status: "draft_created";
      draftId: string;
      diagnosisRegistryId: string;
      answer: string;
      reviewStatus: string;
      validationStatus: string;
    }
  | {
      index: number;
      status: "skipped";
      reason: GenerateCaseSkipReason;
      answer: string;
    }
  | {
      index: number;
      status: "failed";
      error: string;
    };

export type GenerateCasesResult = {
  batchId: string;
  requested: number;
  generated: number;
  accepted: number;
  rejected: number;
  created: number;
  draftCreated: number;
  skipped: number;
  failed: number;
  averageQualityScore: number | null;
  plannerDiagnostics: PlannedGenerationSlot[];
  results: GenerateCaseResultItem[];
};

export type ClinicalCaseDraftReviewDecision =
  | "ACCEPT"
  | "REJECT"
  | "REQUEST_CHANGES";

export type ClinicalCaseDraftReviewStatus =
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "ACCEPTED"
  | "REJECTED"
  | "SUPERSEDED"
  | "APPLIED";

export type ClinicalCaseDraft = {
  id: string;
  diagnosisRegistryId: string;
  diagnosis?: {
    id: string;
    displayLabel: string;
    canonicalName: string;
    specialty?: string | null;
    bodySystem?: string | null;
    category?: string | null;
  } | null;
  generationPurpose: string;
  generationMethod: string;
  selectionSource?: string | null;
  sourceIssue?: unknown;
  generatedContent: unknown;
  generationContext: unknown;
  generationContextHash: string;
  validation: {
    status: string;
    summary: string | null;
    findings: unknown;
    blockingFindings: unknown;
    warningFindings: unknown;
  };
  reviewStatus: ClinicalCaseDraftReviewStatus;
  latestReviewDecision?: unknown;
  reviewDecisions?: unknown[];
  applicationAllowed: boolean;
  resultingCaseId?: string | null;
  resultingCaseRevisionId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceClinicalCaseDraft = {
  id: string;
  diagnosisRegistryId: string;
  diagnosisDisplayName: string;
  generationPurpose: string;
  generationPurposeLabel: string;
  generationMethod: string;
  selectionSource?: string | null;
  sourceIssue?: unknown;
  sourceIssueSummary?: string | null;
  generatedCase: {
    title: string;
    finalDiagnosis: string;
    difficulty?: string | null;
    clueCount: number;
    clues: Array<Record<string, unknown>>;
    differentials: string[];
    explanation: Record<string, unknown>;
    summary?: string | null;
  };
  validation: {
    status: string;
    summary: unknown;
    findings: unknown;
    blockers: unknown[];
    warnings: unknown[];
    blockerCount: number;
    warningCount: number;
    passed: boolean;
  };
  provenance: {
    generationContext: unknown;
    generationContextHash: string;
    generatedContent: unknown;
    generatorVersion?: string | null;
    generatedAt: string;
    targetDifficulty?: string | null;
  };
  reviewStatus: ClinicalCaseDraftReviewStatus;
  currentRequiredDecision: string;
  applicationAllowed: boolean;
  resultingCaseId?: string | null;
  resultingCaseRevisionId?: string | null;
  latestReviewDecision?: unknown;
  governanceHistory: Array<{
    id: string;
    event: string;
    status: string;
    at: string;
    actorUserId?: string | null;
    note?: string | null;
    resultingCaseId?: string | null;
    resultingCaseRevisionId?: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceClinicalCaseDraftInventory = {
  summary: {
    total: number;
    pendingReview: number;
    changesRequested: number;
    accepted: number;
    awaitingApplication: number;
    applied: number;
    rejected: number;
    blockerCount: number;
    warningCount: number;
    byStatus: Record<string, number>;
  };
  items: WorkspaceClinicalCaseDraft[];
};

export type ReviewClinicalCaseDraftPayload = {
  decision: ClinicalCaseDraftReviewDecision;
  rationale?: string | null;
};

export type ClinicalCaseDraftApplicationResult = {
  status: "applied";
  draftId: string;
  caseId: string;
  caseRevisionId: string;
  idempotencyKey?: string;
};

export type WorkspaceCaseRevisionGovernance = {
  currentRevision: {
    id: string;
    revisionNumber: number;
    source: CaseSource | null;
    createdAt: string;
  } | null;
  review: {
    activeReviewId: string | null;
    latestReviewId: string | null;
    latestDecision: ReviewDecision | string | null;
    materialContextHash: string | null;
    reviewContextIdentity: string | null;
    startedAt: string | null;
    decidedAt: string | null;
  };
  app006Approval: {
    approved: boolean;
    decisionId: string | null;
    reviewId: string | null;
    outcome: string | null;
    effectiveAction: string | null;
    occurredAt: string | null;
    history: Array<{
      id: string;
      reviewId: string;
      status: string;
      outcome: string;
      effectiveAction: string;
      occurredAt: string;
    }>;
  };
  publication: {
    readiness: {
      result: "READY" | "BLOCKED" | string;
      blockers: Array<{ code: string; type: string; message: string }>;
      warnings: Array<{ code: string; type: string; message: string }>;
      publicationAuthorized: boolean;
      currentPublicationStanding: string | null;
      activePublicationDecisionId: string | null;
      materialContextHash: string | null;
      validationRunId: string | null;
      approvalDecisionId: string | null;
    } | null;
    authorized: boolean;
    activePublicationDecisionId: string | null;
    standing: string | null;
    occurredAt: string | null;
    history: Array<{
      id: string;
      approvalDecisionId: string;
      materialContextHash: string;
      validationRunId: string | null;
      standing: string;
      readinessResult: string;
      outcome: string;
      effectiveAction: string;
      occurredAt: string;
      effectiveAt: string;
    }>;
  };
  scheduling: {
    scheduled: boolean;
    dailyCases: Array<{
      id: string;
      date: string;
      track: PublishTrack | string;
      sequenceIndex: number;
      caseRevisionId: string | null;
      publicationDecisionId: string | null;
      exactBinding: boolean;
      createdAt: string;
    }>;
  };
};

export type AuthorizeCaseRevisionPublicationPayload = {
  expectedRevisionId: string;
  expectedApprovalDecisionId: string;
  expectedMaterialContextHash: string;
  expectedValidationRunId?: string;
  expectedActivePublicationDecisionId?: string | null;
  commandIdempotencyKey: string;
  authorityAssignmentReferences?: string[];
  rationale?: string;
};

export type CaseRevisionPublicationDecision = {
  id: string;
  caseId: string;
  caseRevisionId: string;
  expectedRevisionId: string;
  approvalDecisionId: string;
  expectedApprovalDecisionId: string;
  materialContextHash: string;
  expectedMaterialContextHash: string;
  validationRunId: string | null;
  expectedValidationRunId: string | null;
  standing: string;
  readinessResult: string;
  outcome: string;
  effectiveAction: string;
  rationale: string;
  occurredAt: string;
  effectiveAt: string;
  createdAt: string;
};

export type TargetedCaseDifficulty = "EASY" | "MEDIUM" | "HARD";

export type ClueRevealStrategy =
  | "classic"
  | "early_anchor"
  | "late_discriminator"
  | "progressive_narrowing";

export type GenerateTargetedCasePayload = {
  difficulty: TargetedCaseDifficulty;
  teachingUnitIds: string[];
  mimicDiagnosisIds?: string[];
  reasoningPathId?: string;
  clueRevealStrategy?: ClueRevealStrategy;
  discriminatorTarget?: TargetedDiscriminatorGenerationRequest;
};

export type DiscriminatorGenerationIntent =
  | "missing_discriminator_case"
  | "weak_discriminator_case"
  | "persistent_confusion_case"
  | "must_not_miss_separation"
  | "late_lock_in_repair"
  | "weak_clue_transition"
  | "heuristic_only_repair";

export type TargetedDiscriminatorGenerationRequest = {
  caseId?: string;
  diagnosisRegistryId: string;
  mimicDiagnosisId?: string;
  mimicName: string;
  discriminator: string;
  sourceAnnotationId?: string;
  sourceClueOrder?: number;
  sourceClueIndex?: number;
  generationIntent: DiscriminatorGenerationIntent | string;
  learnerRisk?: string;
  editorialReason?: string;
};

export type GenerateTargetedDiscriminatorCasePayload = {
  target: TargetedDiscriminatorGenerationRequest;
  difficulty?: TargetedCaseDifficulty;
  teachingUnitIds?: string[];
  reasoningPathId?: string;
  clueRevealStrategy?: ClueRevealStrategy;
};

export type GenerateClueRevisionProposalPayload = {
  target: TargetedDiscriminatorGenerationRequest;
  existingClue?: string;
  desiredClueOrder?: number;
};

export type CaseEditorialStatus =
  | "DRAFT"
  | "VALIDATING"
  | "VALIDATED"
  | "REVIEW"
  | "NEEDS_EDIT"
  | "APPROVED"
  | "READY_TO_PUBLISH"
  | "PUBLISHED"
  | "REJECTED";

export type ValidationOutcome = "PASSED" | "FAILED" | "ERROR";

export type ReviewDecision = "APPROVED" | "REJECTED" | "NEEDS_EDIT";

export type CaseSource = "GENERATED" | "MANUAL" | "ADMIN_EDIT" | "RESTORED";

export type PublishTrack = "DAILY" | "PREMIUM" | "PRACTICE";

export type EditorialQueueFilter = "all" | "review" | "publish";

export type DiagnosisRegistryStatus =
  | "ACTIVE"
  | "HIDDEN"
  | "DEPRECATED"
  | "DRAFT";

export type DiagnosisDifficultyBand = "BASIC" | "INTERMEDIATE" | "ADVANCED";

export type DiagnosisEducationStatus =
  | "DRAFT"
  | "GENERATED"
  | "NEEDS_REVIEW"
  | "NEEDS_EDIT"
  | "APPROVED"
  | "PUBLISHED"
  | "REJECTED"
  | "ARCHIVED";

export type DiagnosisEducationSource =
  | "MANUAL"
  | "AI_ASSISTED"
  | "IMPORTED"
  | "HYBRID";

export type DiagnosisGraphCandidateType =
  | "FINDING"
  | "INVESTIGATION"
  | "MIMIC"
  | "PITFALL"
  | "MANAGEMENT"
  | "COMPLICATION"
  | "RECALL_PROMPT"
  | "CASE_REASONING";

export type DiagnosisGraphSourceType = "CASE" | "DIAGNOSIS_EDUCATION";

export type DiagnosisGraphCandidateStatus =
  | "CANDIDATE"
  | "APPROVED"
  | "REJECTED"
  | "MERGED";

export type DiagnosisGraphFactStatus = "ACTIVE" | "ARCHIVED";

export type DiagnosisTeachingRelationshipType =
  | "DIFFERENTIAL_DISCRIMINATOR"
  | "MIMIC_CONFUSION"
  | "SHARED_PRESENTATION"
  | "ESCALATION_CONTRAST"
  | "MANAGEMENT_CONTRAST"
  | "INVESTIGATION_CONTRAST"
  | "COMPLICATION_RELATIONSHIP";

export type DiagnosisTeachingRelationshipPurpose =
  | "TEACH_DISCRIMINATOR"
  | "PREVENT_COMMON_ERROR"
  | "BUILD_DDX_CLUSTER"
  | "SUPPORT_CASE_GENERATION"
  | "SUPPORT_EDUCATION"
  | "SUPPORT_RECALL";

export type DiagnosisTeachingRelationshipStatus =
  | "CANDIDATE"
  | "NEEDS_REVIEW"
  | "ACTIVE"
  | "REJECTED"
  | "DEPRECATED";

export type EvidenceType =
  | "SYMPTOM"
  | "EXAM"
  | "LAB"
  | "IMAGING"
  | "RISK_FACTOR"
  | "HISTORY"
  | "MANAGEMENT"
  | "COMPLICATION"
  | "EPIDEMIOLOGY";

export type ClinicalCategory =
  | "PAIN"
  | "BLEEDING"
  | "INFECTION"
  | "NEUROLOGIC"
  | "RESPIRATORY"
  | "CARDIOVASCULAR"
  | "GI"
  | "ENDOCRINE"
  | "RENAL"
  | "TRAUMA"
  | "OTHER";

export type EvidenceNodeStatus =
  | "CANDIDATE"
  | "ACTIVE"
  | "REJECTED"
  | "DEPRECATED";

export type DiagnosisEvidenceRelationshipType =
  | "SUPPORTS"
  | "DISCRIMINATES"
  | "ESCALATES"
  | "RULES_OUT"
  | "COMPLICATION_SIGNAL"
  | "MANAGEMENT_SIGNAL";

export type DiagnosisEvidenceRelationshipStatus =
  | "CANDIDATE"
  | "ACTIVE"
  | "REJECTED"
  | "DEPRECATED";

export type DifferentialResolutionStatus =
  | "RESOLVED"
  | "AMBIGUOUS"
  | "UNRESOLVED"
  | "REJECTED";

export type DifferentialLinkRole =
  | "PRIMARY_MIMIC"
  | "DIFFERENTIAL"
  | "IMPORTANT_EXCLUSION"
  | "TEACHING_DIFFERENTIAL";

export type StructuredDifferentialLink = {
  id?: string;
  diagnosisRegistryId: string;
  displayLabel: string;
  canonicalName?: string;
  role: DifferentialLinkRole | string;
  confidence: number | null;
  sourceText: string;
};

export type DifferentialCoverageSummary = {
  totalDifferentials: number;
  resolvedLinks: number;
  unresolvedMappings: number;
};

export type DifferentialMappingSourceType =
  | "case"
  | "case_revision"
  | "education"
  | "education_revision";

export type DifferentialMappingSuggestion = {
  diagnosisRegistryId: string;
  displayLabel: string;
  canonicalName: string;
  matchType: string;
  confidence: number;
};

export type DifferentialMappingReviewItem = {
  id: string;
  sourceType: DifferentialMappingSourceType;
  sourceId: string;
  sourceTitle: string;
  sourcePath: string | null;
  revisionNumber: number | null;
  rawText: string;
  normalizedText: string;
  status: DifferentialResolutionStatus;
  matchType: string | null;
  confidence: number | null;
  suggestions: DifferentialMappingSuggestion[] | JsonValue | null;
  resolvedDiagnosisRegistryId: string | null;
  resolvedDiagnosisRegistry: {
    id: string;
    displayLabel: string;
    canonicalName: string;
  } | null;
  contextDiagnosis: {
    id: string;
    displayLabel: string;
  } | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DifferentialMappingFilters = {
  sourceType?: "case" | "education";
  diagnosisRegistryId?: string;
  status?: DifferentialResolutionStatus;
};

export type ResolveDifferentialMappingPayload =
  | {
      action: "link_existing";
      targetDiagnosisRegistryId: string;
      reason?: string;
    }
  | {
      action: "add_alias_to_existing";
      targetDiagnosisRegistryId: string;
      aliasText: string;
      reason?: string;
    }
  | {
      action: "reject";
      reason?: string;
    };

export type DiagnosisRegistryCandidateStatus =
  | "CANDIDATE"
  | "NEEDS_REVIEW"
  | "REJECTED"
  | "MERGED"
  | "APPROVED_PENDING_CREATE"
  | "CREATED";

export type DiagnosisRegistryDuplicateSummary = {
  id: string;
  canonicalName: string;
  displayLabel: string;
  status: string;
  active?: boolean;
  dictionaryVisible?: boolean;
  isPlayable?: boolean;
  isGeneratable?: boolean;
  specialty?: string | null;
  bodySystem?: string | null;
  aliasCount?: number;
  metadataComplete?: boolean;
  missingMetadataFields?: string[];
  linkedMappingCount?: number;
  createdAt?: string | null;
};

export type DiagnosisRegistryCandidateDuplicateSuggestions = {
  registryCanonicalMatches?: DiagnosisRegistryDuplicateSummary[];
  registryAliasMatches?: Array<{
    aliasId: string;
    aliasTerm: string;
    aliasKind: string;
    registry: DiagnosisRegistryDuplicateSummary;
  }>;
  candidateMatches?: Array<{
    id: string;
    proposedCanonicalName: string;
    proposedDisplayLabel: string;
    status: DiagnosisRegistryCandidateStatus;
  }>;
};

export type DiagnosisRegistryCandidate = {
  id: string;
  proposedCanonicalName: string;
  proposedCanonicalNormalized: string;
  proposedDisplayLabel: string;
  proposedAliases: string[] | JsonValue | null;
  sourceType: DifferentialMappingSourceType | string;
  sourceId: string;
  sourceMappingId: string | null;
  sourceRawText: string;
  contextDiagnosisRegistryId: string | null;
  contextDiagnosisRegistry: {
    id: string;
    displayLabel: string;
    canonicalName: string;
  } | null;
  duplicateSuggestions:
    | DiagnosisRegistryCandidateDuplicateSuggestions
    | JsonValue
    | null;
  status: DiagnosisRegistryCandidateStatus;
  reviewerUserId: string | null;
  reviewerUser: {
    id: string;
    email: string | null;
    username: string | null;
  } | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdRegistryId: string | null;
  createdRegistry: {
    id: string;
    displayLabel: string;
    canonicalName: string;
  } | null;
  registryQueueState: RegistryQueueActivationReadiness | null;
  approvedByUserId: string | null;
  approvedByUser: {
    id: string;
    email: string | null;
    username: string | null;
  } | null;
  approvedAt: string | null;
  mergeTargetCandidateId: string | null;
  mergeTargetCandidate: {
    id: string;
    proposedDisplayLabel: string;
    status: DiagnosisRegistryCandidateStatus;
  } | null;
  creationSnapshot: JsonValue | null;
  sourceMapping?: JsonValue | null;
  createdAt: string;
  updatedAt: string;
};

export type RegistryQueueActivationReadiness = {
  status: DiagnosisRegistryStatus;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
  dictionaryVisible: boolean;
  activationBlocked: boolean;
  blockerReasons: string[];
  missingMetadataFields: string[];
  duplicateRisk: {
    registryCanonicalMatches: number;
    registryAliasMatches: number;
  };
  aliasCount: number;
  suggestedMetadataAvailable: boolean;
};

export type CreateRegistryFromCandidateResult = {
  candidate: DiagnosisRegistryCandidate;
  registry: {
    id: string;
    canonicalName: string;
    canonicalNormalized: string;
    displayLabel: string;
    status: DiagnosisRegistryStatus;
    active: boolean;
    onboardingStatus?: DiagnosisEditorialOnboardingStatus | null;
    onboardingStartedAt?: string | null;
    isPlayable: boolean;
    isGeneratable: boolean;
  };
  createdAliases: Array<{
    aliasId: string;
    term: string;
    normalizedTerm: string;
  }>;
  rejectedAliases: Array<{
    term: string;
    reason: string;
  }>;
  mappingsResolvedCount: number;
  structuredLinksUpdatedCount: number;
};

export type RegistryCandidateFilters = {
  status?: DiagnosisRegistryCandidateStatus;
  limit?: number;
  showResolved?: boolean;
};

export type DiagnosisRegistryCandidateQueueSummary = {
  registryCandidateCount: number;
  unresolvedDifferentialCount: number;
  pendingRegistryCandidateCount: number;
};

export type DiagnosisEditorialOnboardingStatus =
  | "NEW"
  | "RULES_STARTED"
  | "BRIEF_STARTED"
  | "EDUCATION_STARTED"
  | "CASE_STARTED"
  | "READY_FOR_REVIEW"
  | "COMPLETE";

export type DiagnosisEditorialOnboardingAction =
  | "mark_ready_for_review"
  | "mark_complete"
  | "reopen";

export type DiagnosisEditorialOnboardingSummary = {
  newlyCreatedDiagnoses: number;
  diagnosesMissingRules: number;
  diagnosesMissingEducation: number;
  readyForReviewDiagnoses: number;
};

export type CreateRegistryCandidatePayload = {
  proposedCanonicalName?: string;
  proposedDisplayLabel?: string;
  proposedAliases?: string[];
};

export type ReviewRegistryCandidatePayload =
  | {
      action: "mark_needs_review";
      note?: string;
    }
  | {
      action: "reject";
      note?: string;
    }
  | {
      action: "merge_duplicate_candidate";
      duplicateCandidateId: string;
      note?: string;
    };

export type DiagnosisGraphCandidate = {
  id: string;
  diagnosisRegistryId: string;
  type: DiagnosisGraphCandidateType;
  status: DiagnosisGraphCandidateStatus;
  sourceType: DiagnosisGraphSourceType;
  sourceId: string;
  sourceVersion: number | null;
  sourcePath: string;
  rawText: string;
  normalizedText: string;
  dedupeKey: string;
  payload: JsonValue | null;
  targetDiagnosisRegistryId: string | null;
  unresolvedTargetText: string | null;
  confidence: number | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  mergedIntoId: string | null;
  promotedFactId: string | null;
  createdAt: string;
  updatedAt: string;
  diagnosisRegistry?: {
    id: string;
    displayLabel: string;
  };
  targetDiagnosisRegistry?: {
    id: string;
    displayLabel: string;
  } | null;
  promotedFact?: {
    id: string;
    status: DiagnosisGraphFactStatus;
  } | null;
};

export type DiagnosisGraphResolutionSuggestion = {
  diagnosisRegistryId: string;
  displayLabel: string;
  canonicalName: string;
  matchType: string;
  confidence: number;
};

export type UnresolvedMimicCandidate = {
  id: string;
  rawText: string;
  normalizedText: string;
  contextDiagnosis: {
    id: string;
    displayLabel: string;
    canonicalName?: string;
  } | null;
  diagnosisRegistryId: string;
  sourceType: DiagnosisGraphSourceType;
  sourceId: string;
  sourcePath: string;
  payload: JsonValue | null;
  suggestions: DiagnosisGraphResolutionSuggestion[];
  createdAt: string;
  status: DiagnosisGraphCandidateStatus;
};

export type DiagnosisGraphCandidateFilters = {
  diagnosisRegistryId?: string;
  type?: DiagnosisGraphCandidateType;
  status?: DiagnosisGraphCandidateStatus;
  sourceType?: DiagnosisGraphSourceType;
};

export type DiagnosisTeachingRelationship = {
  id: string;
  sourceDiagnosisRegistryId: string;
  targetDiagnosisRegistryId: string;
  relationshipType: DiagnosisTeachingRelationshipType;
  teachingPurpose: DiagnosisTeachingRelationshipPurpose;
  discriminatorSummary: string | null;
  commonConfusionReason: string | null;
  learnerPitfall: string | null;
  suggestedTeachingRuleStableKey: string | null;
  supportingGraphFactId: string | null;
  supportingDifferentialLinkId: string | null;
  supportingTeachingRuleId: string | null;
  strength: number;
  status: DiagnosisTeachingRelationshipStatus;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  sourceDiagnosisRegistry: {
    id: string;
    displayLabel: string;
    canonicalName: string;
  };
  targetDiagnosisRegistry: {
    id: string;
    displayLabel: string;
    canonicalName: string;
  };
  supportingGraphFact?: {
    id: string;
    type: DiagnosisGraphCandidateType;
    label: string;
    status: DiagnosisGraphFactStatus;
  } | null;
  supportingTeachingRule?: {
    id: string;
    stableKey: string;
    title: string;
    status: string;
  } | null;
  readiness?: {
    ready: boolean;
    reasons: string[];
  };
};

export type DiagnosisTeachingRelationshipReviewAction =
  | "activate"
  | "reject"
  | "deprecate"
  | "needs_review";

export type DiagnosisTeachingRelationshipGenerateResult = {
  createdCount: number;
  existingCount: number;
  skippedCount: number;
  relationships: DiagnosisTeachingRelationship[];
};

export type ReasoningGoal =
  | "DIFFERENTIAL_DISCRIMINATION"
  | "ESCALATION_RECOGNITION"
  | "MANAGEMENT_CONTRAST"
  | "COMPLICATION_RECOGNITION"
  | "EARLY_PRESENTATION_RECOGNITION"
  | "RESOURCE_LIMITED_REASONING";

export type GenerationPurpose =
  | "CASE_GENERATION"
  | "TEACHING_RULE_GENERATION"
  | "EDUCATION_GENERATION"
  | "RECALL_GENERATION";

export type ReasoningPathStatus =
  | "CANDIDATE"
  | "ACTIVE"
  | "REJECTED"
  | "DEPRECATED";

export type ReasoningPath = {
  id: string;
  diagnosisRegistryId: string;
  diagnosisName: string;
  normalizedKey: string;
  title: string;
  reasoningGoal: ReasoningGoal;
  primaryDifferentialIds: string[];
  supportingTeachingRelationshipIds: string[];
  supportingEvidenceRelationshipIds: string[];
  discriminatorEvidenceNodeIds: string[];
  escalationEvidenceNodeIds: string[];
  contradictoryEvidenceNodeIds: string[];
  requiredTeachingPoints: string[];
  forbiddenEvidencePatterns: string[];
  recommendedClueDistribution: Record<string, number>;
  generationPurpose: GenerationPurpose;
  readinessScore: number;
  readinessTier: "ready" | "partial" | "weak" | string;
  readinessReasons: string[];
  reasoningQualityWarnings: string[];
  status: ReasoningPathStatus;
  reviewedByUser: {
    id: string;
    email: string | null;
    username: string | null;
  } | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReasoningPathReviewAction =
  | "activate"
  | "reject"
  | "deprecate"
  | "needs_review";

export type ReasoningPathGenerateResult = {
  createdCount: number;
  updatedCount: number;
  existingCount: number;
  skippedCount: number;
  paths: ReasoningPath[];
};

export type ReasoningPathGenerationContext = {
  reasoningPath: ReasoningPath;
  constraints: {
    reasoningGoal: ReasoningGoal;
    generationPurpose: GenerationPurpose;
    requiredTeachingPoints: string[];
    forbiddenEvidencePatterns: string[];
    recommendedClueDistribution: Record<string, number>;
    primaryDifferentialIds: string[];
  };
  dependencyWarnings: string[];
  evidenceNodes: Array<{
    id: string;
    displayLabel: string;
    evidenceType: EvidenceType;
    clinicalCategory: ClinicalCategory;
  }>;
  evidenceRelationships: Array<{
    id: string;
    relationshipType: DiagnosisEvidenceRelationshipType;
    strength: number;
    discriminatorWeight: number;
    reasoningSummary: string | null;
    evidenceNode: {
      id: string;
      displayLabel: string;
      evidenceType: EvidenceType;
    };
  }>;
  teachingRelationships: Array<{
    id: string;
    relationshipType: DiagnosisTeachingRelationshipType;
    teachingPurpose: DiagnosisTeachingRelationshipPurpose;
    discriminatorSummary: string | null;
    commonConfusionReason: string | null;
    learnerPitfall: string | null;
    targetDiagnosis: {
      id: string;
      displayLabel: string;
    } | null;
  }>;
};

export type EvidenceNode = {
  id: string;
  normalizedKey: string;
  displayLabel: string;
  evidenceType: EvidenceType;
  clinicalCategory: ClinicalCategory;
  synonyms: JsonValue | null;
  status: EvidenceNodeStatus;
  createdAt: string;
  updatedAt: string;
};

export type DiagnosisEvidenceRelationship = {
  id: string;
  diagnosisRegistryId: string;
  evidenceNodeId: string;
  relationshipType: DiagnosisEvidenceRelationshipType;
  strength: number;
  discriminatorWeight: number;
  reasoningSummary: string | null;
  contradictoryDiagnosisIds: JsonValue | null;
  supportingTeachingRelationshipId: string | null;
  supportingTeachingRuleId: string | null;
  supportingCaseId: string | null;
  status: DiagnosisEvidenceRelationshipStatus;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  evidenceNode: EvidenceNode;
  supportingTeachingRelationship?: {
    id: string;
    relationshipType: DiagnosisTeachingRelationshipType;
    teachingPurpose: DiagnosisTeachingRelationshipPurpose;
    status: DiagnosisTeachingRelationshipStatus;
    targetDiagnosisRegistry?: {
      id: string;
      displayLabel: string;
      canonicalName: string;
    };
  } | null;
  supportingTeachingRule?: {
    id: string;
    stableKey: string;
    title: string;
    status: string;
  } | null;
  supportingCase?: {
    id: string;
    title: string;
    editorialStatus: CaseEditorialStatus | string | null;
  } | null;
  readiness?: {
    ready: boolean;
    reasons: string[];
  };
};

export type EvidenceGraphReviewAction = "activate" | "reject" | "deprecate";

export type EvidenceGraphGenerateResult = {
  createdCount: number;
  existingCount: number;
  skippedCount: number;
  relationships: DiagnosisEvidenceRelationship[];
};

export type RejectDiagnosisGraphCandidatePayload = {
  note?: string;
};

export type MergeDiagnosisGraphCandidatePayload = {
  targetCandidateId?: string;
  targetFactId?: string;
  note?: string;
};

export type ResolveMimicCandidatePayload = {
  action: "link_existing" | "add_alias_to_existing" | "reject";
  targetDiagnosisRegistryId?: string;
  aliasText?: string;
  reason?: string;
};

export type DiagnosisMappingStatus =
  | "MATCHED"
  | "REVIEW_REQUIRED"
  | "UNRESOLVED"
  | "NEW_REGISTRY_ENTRY_NEEDED";

export type DiagnosisMappingMethod =
  | "EXACT_ALIAS"
  | "NORMALIZED_ALIAS"
  | "EDITOR_SELECTED"
  | "MANUAL_CREATED"
  | "LEGACY_BACKFILL"
  | "NONE";

export type DiagnosisPublishReadinessReason =
  | "missing_registry_link"
  | "mapping_not_publish_ready"
  | "registry_not_publishable";

export type JsonPrimitive = string | number | boolean | null;

export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export type JsonArray = JsonValue[];

export type LooseRecord = Record<string, unknown>;

export type ValidationSummaryBlob = LooseRecord & {
  outcome?: ValidationOutcome | string;
  validatorVersion?: string;
  counts?: Record<string, number>;
  validators?: LooseRecord[];
};

export type ValidationFindingsBlob = LooseRecord & {
  issues?: unknown[];
  validators?: LooseRecord[];
};

export type ExplanationBlob = LooseRecord | JsonArray;

export type CluesBlob = LooseRecord | JsonArray;

export type LabsBlob = LooseRecord | JsonArray;

export type EditorialDiagnosis = {
  id: string;
  name: string;
  system: string | null;
};

export type EditorialDiagnosisRegistrySummary = {
  id: string;
  displayLabel: string;
  canonicalName: string;
  status: DiagnosisRegistryStatus;
  category: string | null;
  specialty: string | null;
  subspecialty?: string | null;
  bodySystem?: string | null;
  organSystem?: string | null;
  difficultyBand?: DiagnosisDifficultyBand | null;
  rarityBand?: string | null;
  clinicalSetting?: string | null;
  ageGroup?: string | null;
  urgencyLevel?: string | null;
  isPlayable?: boolean;
  isGeneratable?: boolean;
  searchPriority?: number;
  isDescriptive?: boolean;
  isCompositional?: boolean;
  notes?: string | null;
  aliasPreview?: string[];
};

export type DiagnosisEducationSummary = {
  definition?: string;
  highYieldTakeaway?: string;
};

export type PearlType =
  | "PATTERN_RECOGNITION"
  | "HIGH_YIELD_DISCRIMINATOR"
  | "PITFALL"
  | "ESCALATION_RED_FLAG"
  | "MANAGEMENT"
  | "MNEMONIC"
  | "EXAM"
  | "INVESTIGATION";

export type PearlCritique = {
  genericityScore?: number;
  discriminatorStrength?: number;
  operationalReasoningScore?: number;
  memorabilityScore?: number;
  managementImpactScore?: number;
  warnings: string[];
};

export type TypedEducationPearl = {
  id: string;
  type: PearlType;
  title?: string;
  content: string;
  whyItMatters?: string;
  discriminator?: string;
  managementImplication?: string;
  escalationImplication?: string;
  trapAvoided?: string;
  critique?: PearlCritique;
};

export type DiagnosisEducationPearl = {
  id?: string;
  type?: PearlType;
  title?: string;
  content?: string;
  label: string;
  explanation: string;
  whyItMatters?: string;
  discriminator?: string;
  managementImplication?: string;
  escalationImplication?: string;
  trapAvoided?: string;
  critique?: PearlCritique;
};

export type DiagnosisEducationDifferential = {
  diagnosis: string;
  whyConfused?: string;
  distinguishingPoint: string;
  keySeparator?: string;
  classicTrap?: string;
};

export type DiagnosisEducationRecord = {
  id: string;
  diagnosisRegistryId: string;
  title: string;
  summary: JsonValue;
  clinicalPattern: JsonValue | null;
  keySymptoms: JsonValue | null;
  keySigns: JsonValue | null;
  examPearls: JsonValue | null;
  scoringSystems: JsonValue | null;
  investigations: JsonValue | null;
  differentials: JsonValue | null;
  management: JsonValue | null;
  complications: JsonValue | null;
  pitfalls: JsonValue | null;
  recallPrompts: JsonValue | null;
  references: JsonValue | null;
  editorialStatus: DiagnosisEducationStatus;
  source: DiagnosisEducationSource;
  version: number;
  generatedAt: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  revisions?: DiagnosisEducationRevision[];
  linkedDifferentials?: StructuredDifferentialLink[];
};

export type DiagnosisEducationRevision = {
  id: string;
  educationId: string;
  version: number;
  snapshot: JsonValue;
  editorialStatus: DiagnosisEducationStatus;
  source: DiagnosisEducationSource;
  createdByUserId: string | null;
  createdAt: string;
};

export type DiagnosisEducationRevisionApprovalOutcome =
  | "APPROVED"
  | "REJECTED"
  | "CHANGES_REQUIRED";

export type DecideDiagnosisEducationRevisionPayload = {
  outcome: DiagnosisEducationRevisionApprovalOutcome;
  expectedVersion: number;
  idempotencyKey: string;
  rationale: string;
  authorityReferences?: string[];
};

export type EducationPublicationReadiness = {
  educationId: string;
  diagnosisRegistryId: string;
  educationRevisionId: string;
  version: number;
  result: "READY" | "BLOCKED" | "STALE";
  blockers: Array<{ code: string; message: string }>;
  warnings: Array<{ code: string; message: string }>;
  approvalDecisionId: string | null;
  activePublicationDecisionId: string | null;
  currentEducationVersion: number;
  materialContextHash: string;
};

export type EducationGovernanceDecisionSummary = {
  id: string;
  kind: "approval" | "publication";
  educationId: string;
  diagnosisRegistryId: string;
  educationRevisionId: string;
  version: number;
  outcome?: string | null;
  standing: string;
  actorUserId: string | null;
  authorityRationale: string | null;
  occurredAt: string;
  effectiveAt?: string | null;
  withdrawnAt?: string | null;
  supersedesDecisionId?: string | null;
  supersedesPublicationId?: string | null;
  approvalDecisionId?: string | null;
};

export type AuthorizeDiagnosisEducationPublicationPayload = {
  expectedVersion: number;
  expectedApprovalDecisionId: string;
  expectedActivePublicationDecisionId?: string | null;
  idempotencyKey: string;
  rationale: string;
  authorityReferences?: string[];
};

export type WithdrawDiagnosisEducationPublicationPayload = {
  rationale: string;
};

export type AdminDiagnosisEducationResponse = {
  diagnosisRegistry: EditorialDiagnosisRegistrySummary;
  education: DiagnosisEducationRecord | null;
  qualityWarnings?: string[];
  publishBlockers?: string[];
};

export type WorkspaceReadiness = {
  generationReady: boolean;
  educationReadyForReview: boolean;
  publishReady: boolean;
  graphReady: boolean;
  missing: string[];
  nextActions: string[];
};

export type WorkspaceCoverageWarning = {
  code: string;
  item?: string;
  section?: string;
  severity?: "warning" | "blocker" | string;
};

export type WorkspaceSectionScores = Record<string, number>;

export type WorkspaceCoverageScores = Record<string, number>;

export type WorkspaceQualityReport = {
  scores?: Record<string, number>;
  sectionScores?: WorkspaceSectionScores;
  coverageScores?: WorkspaceCoverageScores;
  patternComplianceScores?: Record<string, number>;
  coverageWarnings?: WorkspaceCoverageWarning[];
  sectionFailureSummary?: WorkspaceSectionFailureSummary[];
  warnings: string[];
  blockers: string[];
};

export type EducationRegenerableSection =
  | "differentials"
  | "investigations"
  | "examPearls"
  | "management";

export type WorkspaceSectionFailureSummary = {
  section:
    | EducationRegenerableSection
    | "pitfalls"
    | "recallPrompts"
    | "findings";
  score: number | null;
  coverageScore: number | null;
  patternComplianceScore: number | null;
  blockers: string[];
  warnings: string[];
  regenerationRecommended: boolean;
  reason: string | null;
};

export type RegenerateEducationSectionPayload = {
  section: EducationRegenerableSection;
  expectedVersion: number;
};

export type DiagnosisEducationCandidateScope = "WHOLE" | "SECTION";

export type DiagnosisEducationCandidateStatus =
  | "PENDING_REVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "NEEDS_CHANGES"
  | "SUPERSEDED"
  | "APPLIED";

export type DiagnosisEducationCandidateReviewDecision =
  | "ACCEPT"
  | "REJECT"
  | "REQUEST_CHANGES";

export type DiagnosisEducationCandidateApplicationStatus =
  | "NOT_REQUESTED"
  | "PENDING"
  | "SUCCESS"
  | "CONFLICT";

export type DiagnosisEducationCandidate = {
  id: string;
  diagnosisRegistryId: string;
  educationId: string | null;
  scope: DiagnosisEducationCandidateScope;
  section: EducationRegenerableSection | null;
  baseEducationVersion: number | null;
  baseEducationRevisionId: string | null;
  currentEducationVersion?: number | null;
  stale?: boolean;
  proposedEducation: JsonValue | null;
  proposedSection: JsonValue | null;
  proposedReferences: JsonValue | null;
  originalSection: JsonValue | null;
  reviewStatus: DiagnosisEducationCandidateStatus;
  applicationStatus: DiagnosisEducationCandidateApplicationStatus;
  applicationAllowed?: boolean;
  validationStatus: string;
  validationSummary: JsonValue;
  validationBlockers: string[] | null;
  validationWarnings: string[] | null;
  validationMetadata: JsonValue | null;
  generationProvider: string;
  generationModel: string;
  generatorVersion: string | null;
  promptVersion: string | null;
  generatedAt: string;
  generationPurpose: string;
  inputContext: JsonValue;
  contextHash: string;
  sourceArtifactIds: JsonValue | null;
  acceptedAt: string | null;
  appliedAt: string | null;
  resultingEducationId: string | null;
  resultingEducationVersion: number | null;
  resultingRevisionId: string | null;
  applicationFailureReason: string | null;
  latestReviewDecision?: {
    id: string;
    decision: DiagnosisEducationCandidateReviewDecision;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: string;
  } | null;
  reviewDecisions?: Array<{
    id: string;
    decision: DiagnosisEducationCandidateReviewDecision;
    rationale: string;
    reviewerUserId: string | null;
    decidedAt: string;
  }>;
  applicationCommands?: Array<{
    id: string;
    status: DiagnosisEducationCandidateApplicationStatus;
    commandAction: string;
    actorUserId: string | null;
    resultEducationId: string | null;
    resultEducationVersion: number | null;
    resultRevisionId: string | null;
    conflictReason: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
  validation?: {
    status: string;
    summary: JsonValue;
    blockers: unknown[];
    warnings: unknown[];
    blockerCount: number;
    warningCount: number;
    metadata: JsonValue | null;
    passed: boolean;
  };
  provenance?: {
    generationProvider: string;
    generationModel: string;
    generatorVersion: string | null;
    promptVersion: string | null;
    generationPurpose: string;
    inputContext: JsonValue;
    contextHash: string;
    sourceArtifactIds: JsonValue | null;
  };
};

export type WorkspaceDiagnosisEducationCandidateInventory = {
  summary: {
    total: number;
    pendingReview: number;
    needsChanges: number;
    accepted: number;
    awaitingApplication: number;
    staleAccepted?: number;
    applied: number;
    rejected: number;
    superseded: number;
    actionable: number;
    blockerCount: number;
    warningCount: number;
    byStatus: Record<string, number>;
  };
  groups: {
    pendingReview: DiagnosisEducationCandidate[];
    needsChanges: DiagnosisEducationCandidate[];
    acceptedAwaitingApplication: DiagnosisEducationCandidate[];
    applied: DiagnosisEducationCandidate[];
    rejected: DiagnosisEducationCandidate[];
  };
  items: DiagnosisEducationCandidate[];
};

export type ReviewDiagnosisEducationCandidatePayload = {
  decision: DiagnosisEducationCandidateReviewDecision;
  rationale: string;
};

export type ApplyDiagnosisEducationCandidatePayload = {
  idempotencyKey: string;
  rationale: string;
  authorityReferences?: string[];
};

export type WorkspaceGraphSummary = {
  candidates: {
    total: number;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
  };
  facts: {
    total: number;
    byType: Record<string, number>;
  };
  readiness: "none" | "candidate_only" | "review_needed" | "fact_ready";
};

export type WorkspaceCaseSummary = {
  total: number;
  byStatus: Record<string, number>;
  latest?: {
    id: string;
    title: string;
    editorialStatus?: string | null;
    difficulty?: string | null;
    updatedAt?: string;
  };
};

export type DiagnosisWorkspaceProjection = {
  diagnosis: {
    id: string;
    displayLabel: string;
    canonicalName?: string | null;
    aliases: string[];
    specialty?: string | null;
    difficultyBand?: string | null;
  };
  sourceSummary: {
    hasEducation: boolean;
    hasPublishedEducation: boolean;
    caseCount: number;
    approvedCaseCount: number;
    publishedCaseCount: number;
    graphCandidateCount: number;
    promotedGraphFactCount: number;
  };
  education: {
    status: "missing" | "draft" | "review" | "published" | "archived";
    id?: string;
    version?: number;
    editorialStatus?: string;
    updatedAt?: string;
    qualityReport?: WorkspaceQualityReport;
  };
  cases: WorkspaceCaseSummary;
  graph: WorkspaceGraphSummary;
  readiness: WorkspaceReadiness;
};

export type EducationRevisionSectionHealth = WorkspaceSectionFailureSummary;

export type EducationRevisionQualitySummary = {
  overallScore: number;
  graphReadiness: number;
  sectionScores: Record<string, number>;
  coverageScores: Record<string, number>;
  patternComplianceScores: Record<string, number>;
  warnings: string[];
  blockers: string[];
  coverageWarnings?: WorkspaceCoverageWarning[];
  sectionHealth: EducationRevisionSectionHealth[];
  warningCount: number;
  blockerCount: number;
};

export type DiagnosisEducationRevisionAnalysis = {
  id: string;
  educationId: string;
  version: number;
  editorialStatus: DiagnosisEducationStatus;
  source: DiagnosisEducationSource | string;
  createdByUserId: string | null;
  createdAt: string;
  changedSections?: string[];
  quality: EducationRevisionQualitySummary;
};

export type DiagnosisEducationRevisionListResponse = {
  diagnosisRegistryId: string;
  revisions: DiagnosisEducationRevisionAnalysis[];
};

export type DiagnosisEducationRevisionCompareResult = {
  fromVersion: number;
  toVersion: number;
  blockerChanges: {
    added: string[];
    removed: string[];
    unchanged: string[];
  };
  warningChanges: {
    added: string[];
    removed: string[];
    unchanged: string[];
  };
  sectionChanges: Array<{
    section: string;
    fromScore: number | null;
    toScore: number | null;
    delta: number | null;
    direction: "improved" | "regressed" | "unchanged";
  }>;
  changedSections: string[];
  overallDelta: number;
  graphReadinessDelta: number;
  summary: {
    improvements: string[];
    regressions: string[];
  };
};

export type DiagnosisWorkspaceOverallStatus =
  | "ready"
  | "needs_review"
  | "blocked"
  | "insufficient_data";

export type DiagnosisWorkspaceQualitySummary = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  overallWorkspaceStatus: DiagnosisWorkspaceOverallStatus;
  educationQuality: {
    status: "missing" | "draft" | "review" | "published" | "archived";
    version: number | null;
    score: number | null;
    graphReadiness: number | null;
    blockerCount: number;
    warningCount: number;
  };
  caseQuality: {
    status: "missing" | "good" | "warning" | "blocker" | "unknown";
    totalCases: number;
    usableCases: number;
    blockerCount: number;
    warningCount: number;
    strongestCaseId: string | null;
  };
  teachingCoverage: {
    overall: number | null;
    scores: Record<string, number>;
    missingItems: WorkspaceCoverageWarning[];
  };
  graphReadiness: {
    status: "none" | "candidate_only" | "review_needed" | "fact_ready";
    candidateCount: number;
    factCount: number;
    reviewableCandidateCount: number;
  };
  editorialBrief?: {
    status: DiagnosisEditorialBriefStatus | null;
    version: number | null;
    activeForGeneration: boolean;
  };
  revisionTrend: {
    latestVersion: number | null;
    previousVersion: number | null;
    overallDelta: number | null;
    graphReadinessDelta: number | null;
    direction: "improved" | "regressed" | "unchanged" | "unknown";
  };
  sectionHealth: WorkspaceSectionFailureSummary[];
  blockers: string[];
  warnings: string[];
  recommendedNextActions: string[];
};

export type WorkspaceLifecycleState =
  | "complete"
  | "warning"
  | "blocked"
  | "not_started";

export type WorkspaceLifecycle = {
  curriculum: WorkspaceLifecycleState;
  brief: WorkspaceLifecycleState;
  education: WorkspaceLifecycleState;
  cases: WorkspaceLifecycleState;
  graph: WorkspaceLifecycleState;
  ready: WorkspaceLifecycleState;
};

export type WorkspaceReadinessSeverity = "info" | "warning" | "blocker";

export type WorkspaceTargetTab =
  | "overview"
  | "teaching-rules"
  | "editorial-brief"
  | "education"
  | "cases"
  | "graph";

export type WorkspaceReadinessItem = {
  severity: WorkspaceReadinessSeverity;
  source: string;
  message: string;
  actionId: string;
  targetTab: WorkspaceTargetTab;
  targetEndpoint?: string;
};

export type WorkspaceCoverageMatrixRow = {
  teachingRuleId: string | null;
  stableKey: string;
  title: string;
  category: DiagnosisTeachingRuleCategory | "legacy_teaching_rule" | string;
  importance: DiagnosisTeachingRuleImportance | string;
  ruleStatus: DiagnosisTeachingRuleStatus | "LEGACY" | "UNKNOWN" | string;
  educationCoverage: TeachingUnitCoverageStatus;
  caseCoverage: TeachingUnitCoverageStatus;
  graphCoverage: TeachingUnitCoverageStatus;
  fullCoverageStatus: TeachingUnitCoverageStatus;
  recommendedAction: string;
};

export type WorkspaceCoverageGap = {
  teachingRuleId: string | null;
  title: string;
  missingEducation: boolean;
  missingCases: boolean;
  missingGraph: boolean;
  severity: WorkspaceReadinessSeverity;
  recommendedAction: string;
  targetTab: WorkspaceTargetTab;
};

export type WorkspaceRecommendedAction = {
  id: string;
  label: string;
  source?: string;
  severity?: WorkspaceReadinessSeverity;
  targetTab: WorkspaceTargetTab;
  enabled: boolean;
  disabledReason: string | null;
  targetEndpoint?: string;
};

export type DiagnosisEditorialOnboarding = {
  diagnosis: {
    id: string;
    canonicalName: string;
    displayLabel: string;
    status: DiagnosisRegistryStatus | string;
    active: boolean;
    isPlayable: boolean;
    isGeneratable: boolean;
  };
  onboardingStatus: DiagnosisEditorialOnboardingStatus;
  onboardingStartedAt: string | null;
  onboardingCompletedAt: string | null;
  readiness: "in_progress" | "ready_for_review" | "complete" | string;
  progress: {
    completedComponents: number;
    totalComponents: number;
    percent: number;
  };
  missingComponents: string[];
  recommendedActions: Array<{
    id: string;
    label: string;
    targetTab: WorkspaceTargetTab;
    reason: string;
  }>;
  existingAssets: {
    teachingRules: number;
    editorialBrief: number;
    education: number;
    cases: number;
    graphFacts: number;
    graphCandidates: number;
    unresolvedDifferentials: number;
  };
};

export type WorkspaceAvailableAction = {
  id: string;
  label: string;
  permission?: string;
  targetTab: WorkspaceTargetTab;
  enabled: boolean;
  disabledReason: string | null;
  targetEndpoint?: string;
};

export type UnsupportedClaimBySection = {
  sectionId: string;
  sectionType: string;
  claimId: string;
  claimText: string;
  severity: "info" | "warning" | "blocker";
  artifactId: string;
  evidenceIds: string[];
  repairTarget: string;
  sourceType: string;
  createdAt: string;
  repairableAutomatically: boolean;
  blocksPublication: boolean;
};

export type LearningGoalCoverageRow = {
  learningGoalId: string;
  learningGoal: string;
  coveredByCaseIds: string[];
  uncoveredDiscriminators: string[];
  missingMimics: string[];
  generationPriority: "low" | "medium" | "high" | string;
  coveragePct: number;
};

export type CaseLearningGoalCoverageRow = {
  id?: string;
  caseId: string;
  caseTitle: string;
  learningGoalId: string;
  learningGoal: string;
  coverageStrength: number;
  coveredDiscriminators: string[];
  missingDiscriminators: string[];
  coveredMimics: string[];
  missingMimics: string[];
  evidenceSource: string;
  updatedAt: string;
};

export type EscalationCoverage = {
  coversEscalation: boolean;
  escalationType: string | null;
  escalationReasoningPathId: string | null;
  escalationCaseIds: string[];
  missingEscalationTeaching: boolean;
  weakEscalationEvidence: boolean;
  noPlayableEscalationCase: boolean;
};

export type CaseEscalationCoverageRow = {
  id?: string;
  caseId: string;
  caseTitle?: string;
  escalationType: string;
  covered: boolean;
  evidenceStrength: number;
  reasoningPathId: string | null;
  notes: string | null;
  coverageSource?: "explicit" | "inferred" | string;
  status?: "explicitly_covered" | "inferred_covered" | "needs_review" | string;
  updatedAt?: string;
};

export type AiDraftRevisionAudit = {
  id: string;
  caseId?: string | null;
  actionType: string;
  sourceIssue: unknown;
  inputContext?: unknown;
  generatedOutput: unknown;
  editorDecision: string | null;
  affectedArtifactType: string;
  affectedArtifactId: string;
  reviewStatus:
    | "DRAFT"
    | "REVIEW_REQUIRED"
    | "PENDING_REVIEW"
    | "ACCEPTED"
    | "REJECTED"
    | "NEEDS_CHANGES"
    | "SUPERSEDED"
    | string;
  createdByUserId: string | null;
  reviewerUserId?: string | null;
  decisionAt?: string | null;
  reviewNote?: string | null;
  createdAt: string;
  draftKind?: DiscriminatorDraftKind;
  generationIntent?: DiscriminatorGenerationIntent | string;
  mimicName?: string;
  discriminator?: string;
  sourceClueOrder?: number | null;
  sourceClueIndex?: number | null;
  targetTab?: "cases" | "differential-map" | string;
  discriminatorDraftReview?: DiscriminatorDraftReviewPayload;
};

export type DiscriminatorDraftKind =
  | "targeted_discriminator_case"
  | "clue_revision_proposal";

export type DiscriminatorDraftReviewPayload = {
  draftKind: DiscriminatorDraftKind;
  generationIntent: DiscriminatorGenerationIntent | string;
  diagnosisRegistryId: string;
  caseId?: string;
  sourceClueOrder?: number;
  sourceClueIndex?: number;
  mimicDiagnosisId?: string;
  mimicName: string;
  discriminator: string;
  learnerRisk?: string;
  editorialReason?: string;
  proposedOutput: {
    title?: string;
    caseDraft?: unknown;
    clueRevision?: {
      originalClue?: string;
      revisedClue?: string;
      addedClue?: string;
      rationale?: string;
      expectedEffect?: string;
    };
    clueProgressionRationale?: string;
    expectedMimicElimination?: string;
    expectedLearnerTakeaway?: string;
  };
  reviewGuidance: {
    primaryQuestion: string;
    acceptEffect: string;
    rejectEffect: string;
    requestChangesHint: string;
    safetyNotes: string[];
  };
};

export type DiscriminatorDraftReview = {
  auditId: string;
  actionType: string;
  affectedArtifactType: string;
  affectedArtifactId: string;
  reviewStatus: AiDraftRevisionAudit["reviewStatus"];
  createdAt: string;
  targetTab: "cases" | "differential-map" | string;
  draftKind: DiscriminatorDraftKind;
  generationIntent: DiscriminatorGenerationIntent | string;
  mimicName: string;
  discriminator: string;
  caseId?: string | null;
  sourceClueOrder?: number | null;
  sourceClueIndex?: number | null;
  acceptedMaterializationStatus?:
    | "not_applicable"
    | "materialized"
    | "approved"
    | "applied"
    | "rejected"
    | "superseded"
    | "accepted_audit_only"
    | "blocked_case_not_editable"
    | "pending";
  revisionDraftId?: string;
  discriminatorDraftReview: DiscriminatorDraftReviewPayload;
};

export type CaseClueRevisionDraft = {
  id: string;
  caseId: string;
  sourceAuditId: string;
  clueOrder: number | null;
  clueIndex: number | null;
  originalClue: string | null;
  revisedClue: string | null;
  addedClue: string | null;
  rationale: string | null;
  expectedEffect: string | null;
  status: string;
  reviewerUserId: string | null;
  decisionAt: string | null;
  decisionByUserId: string | null;
  decisionNote: string | null;
  appliedAt: string | null;
  appliedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
  canEdit?: boolean;
  canApprove?: boolean;
  canApply?: boolean;
  blockedReason?: string | null;
};

export type CaseClueRevisionDraftPayload = {
  revisedClue?: string | null;
  addedClue?: string | null;
  rationale?: string | null;
  expectedEffect?: string | null;
  decisionNote?: string | null;
};

export type ApplyCaseClueRevisionDraftResult = CaseClueRevisionDraft & {
  applied?: boolean;
  reason?: string;
};

export type AiDraftDecisionAction =
  | "accept"
  | "reject"
  | "request-changes"
  | "supersede";

export type CaseLearningGoalCoveragePayload = {
  caseId: string;
  learningGoalId: string;
  learningGoal: string;
  coverageStrength?: number;
  coveredDiscriminators?: string[];
  missingDiscriminators?: string[];
  coveredMimics?: string[];
  missingMimics?: string[];
  evidenceSource?: string;
};

export type CaseEscalationAnnotationPayload = {
  caseId: string;
  escalationType: string;
  covered?: boolean;
  evidenceStrength?: number;
  reasoningPathId?: string | null;
  notes?: string | null;
};

export type ClaimRepairResult = {
  repairId: string;
  auditId?: string;
  claimId: string;
  targetClaimId?: string;
  targetSectionId?: string;
  targetTab?: WorkspaceTargetTab | string;
  originalClaim: string;
  proposedClaim: string;
  evidenceIds: string[];
  confidence: number;
  reviewStatus: string;
  revisionId: string;
};

export type MaturityWeighting = {
  objectivesWeight: number;
  evidenceWeight: number;
  teachingWeight: number;
  differentialWeight: number;
  caseWeight: number;
  escalationWeight: number;
};

export type MaturityBreakdown = {
  objectives: number;
  evidence: number;
  teaching: number;
  differentialCoverage: number;
  caseCoverage: number;
  escalationCoverage: number;
  lifecyclePenalty: number;
  blockersPenalty: number;
  overall: number;
};

export type EditorialRiskTier = "low" | "medium" | "high" | "critical" | string;
export type EditorialWorkflowQueueId =
  | "needs_review"
  | "high_publication_risk"
  | "weak_discriminator_coverage"
  | "unsupported_claims"
  | "sparse_diagnosis"
  | "draft_heavy"
  | "escalation_coverage_gaps"
  | string;

export type EditorialPrioritization = {
  editorialPriority: {
    score: number;
    tier: EditorialRiskTier;
    reasons: string[];
  };
  publicationRisk: {
    score: number;
    tier: EditorialRiskTier;
  };
  learnerRisk: {
    score: number;
    tier: EditorialRiskTier;
  };
  reasoningRisk: {
    score: number;
    tier: EditorialRiskTier;
  };
  highestImpactFixes: Array<{
    id: string;
    label: string;
    reason: string;
    targetTab: WorkspaceTargetTab | string;
    severity: WorkspaceReadinessSeverity | string;
  }>;
  workflowQueues?: Array<{
    id: EditorialWorkflowQueueId;
    label: string;
    count: number;
    severity: WorkspaceReadinessSeverity | string;
  }>;
  queues: Array<{
    id: EditorialWorkflowQueueId;
    label: string;
    count: number;
    severity: WorkspaceReadinessSeverity | string;
  }>;
  triageReasons?: string[];
  recommendedNextAction?: string;
  targetTab?: WorkspaceTargetTab | string;
};

export type ClueProgressionSignal =
  | "premature_lock_in"
  | "insufficient_discrimination"
  | "abrupt_giveaway"
  | "stagnant_progression"
  | "unresolved_mimic"
  | "escalation_missing"
  | "weak_transition"
  | string;

export type CaseClueProgressionState = {
  clueIndex: number;
  clue: string;
  clueType: string;
  leadingDifferentials: string[];
  confidenceEstimate: number;
  confidenceShift: number;
  remainingMimics: string[];
  collapsedMimics: string[];
  discriminatorSignals: string[];
  ambiguityScore: number;
  prematureLeakFlag: boolean;
  unresolvedAmbiguityFlag: boolean;
  learnerConfusionRisk: "low" | "medium" | "high" | string;
  editorialConcern: string | null;
  progressionQuality: "strong" | "watch" | "weak" | string;
};

export type CaseMimicCollapse = {
  clueIndex: number;
  mimic: string;
  evidence: string;
  confidenceShift: number;
};

export type CaseDiscriminatorEmergence = {
  clueIndex: number;
  signal: string;
  evidence: string;
  strength: "low" | "medium" | "high" | string;
};

export type CaseDifferentialElimination = {
  mimicDiagnosisId?: string;
  mimicName: string;
  relationshipType?: string;
  initialPlausibility: "low" | "medium" | "high" | string;
  finalStatus:
    | "eliminated"
    | "persistent"
    | "unresolved"
    | "not_applicable"
    | string;
  eliminatedAtClueIndex?: number;
  eliminatedAtClueOrder?: number;
  eliminatedBy?: string;
  discriminatorUsed?: string;
  eliminationStrength: "weak" | "moderate" | "strong" | string;
  educationalValue: "low" | "medium" | "high" | string;
  prematureCollapseRisk: boolean;
  remainingConfusionRisk: boolean;
  annotationSource?: "editorial" | "heuristic" | string;
  annotationId?: string;
  editorialConfidence?: "low" | "medium" | "high" | string;
  notes?: string;
};

export type CaseClueDiscriminatorAnnotation = {
  id: string;
  caseId: string;
  clueOrder: number;
  clueIndex: number | null;
  eliminatedDiagnosisId: string | null;
  eliminatedDiagnosisName: string;
  discriminator: string;
  reasoning: string | null;
  eliminationStrength: "weak" | "moderate" | "strong" | string;
  educationalValue: "low" | "medium" | "high" | string;
  reviewerUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateCaseClueDiscriminatorAnnotationPayload = {
  clueOrder: number;
  clueIndex?: number | null;
  eliminatedDiagnosisId?: string | null;
  eliminatedDiagnosisName: string;
  discriminator: string;
  reasoning?: string | null;
  eliminationStrength: "weak" | "moderate" | "strong";
  educationalValue: "low" | "medium" | "high";
};

export type UpdateCaseClueDiscriminatorAnnotationPayload =
  Partial<CreateCaseClueDiscriminatorAnnotationPayload>;

export type CaseClueProgressionAnalysis = {
  caseId: string;
  diagnosisRegistryId: string | null;
  analysisVersion: string;
  diagnosticStates: CaseClueProgressionState[];
  mimicCollapses: CaseMimicCollapse[];
  discriminatorEmergences: CaseDiscriminatorEmergence[];
  differentialElimination: CaseDifferentialElimination[];
  targetedGenerationOpportunities: TargetedDiscriminatorGenerationRequest[];
  leadingDifferentials: string[];
  remainingMimics: string[];
  discriminatorSignals: string[];
  editorialSignals: ClueProgressionSignal[];
  likelyLockInClue: number | null;
  confidenceEstimate: number | null;
  ambiguityScore: number;
  prematureLeakFlag: boolean;
  unresolvedAmbiguityFlag: boolean;
  totalMimicsTracked: number;
  eliminatedMimicCount: number;
  unresolvedMimicCount: number;
  persistentConfusionCount: number;
  weakEliminationCount: number;
  explicitDiscriminatorAnnotationCount: number;
  heuristicOnlyEliminationCount: number;
  missingEditorialAnnotationCount: number;
  editorialNotes: string | null;
  generatedAt: string;
};

export type DiagnosisEditorialWorkspace = {
  diagnosis: {
    id: string;
    displayLabel: string;
    canonicalName: string;
    aliases: string[];
    specialty: string | null;
    category: string | null;
    bodySystem: string | null;
    difficultyBand: string | null;
    onboardingStatus?: DiagnosisEditorialOnboardingStatus | null;
    onboardingStartedAt?: string | null;
    onboardingCompletedAt?: string | null;
  };
  onboarding?: DiagnosisEditorialOnboarding | null;
  onboardingStatus?: DiagnosisEditorialOnboardingStatus | null;
  onboardingProgress?: DiagnosisEditorialOnboarding["progress"] | null;
  onboardingRecommendations?: DiagnosisEditorialOnboarding["recommendedActions"];
  lifecycle: WorkspaceLifecycle;
  lifecycleGovernance?: DiagnosisRegistryLifecycleReport | null;
  scaffoldReadiness?: DiagnosisScaffoldReadinessReport | null;
  unsupportedClaimsBySection?: UnsupportedClaimBySection[];
  learningGoalCoverage?: LearningGoalCoverageRow[];
  caseLearningGoalCoverage?: CaseLearningGoalCoverageRow[];
  caseEscalationCoverage?: CaseEscalationCoverageRow[];
  escalationCoverage?: EscalationCoverage;
  maturityBreakdown?: MaturityBreakdown;
  maturityWeighting?: MaturityWeighting;
  maturityExplanation?: string[];
  editorialPrioritization?: EditorialPrioritization;
  aiDraftAuditTrail?: AiDraftRevisionAudit[];
  discriminatorDraftReviews?: DiscriminatorDraftReview[];
  materializedClueRevisionDrafts?: CaseClueRevisionDraft[];
  clinicalCaseDrafts?: WorkspaceClinicalCaseDraftInventory;
  educationCandidates?: WorkspaceDiagnosisEducationCandidateInventory;
  editorialBriefCandidates?: WorkspaceDiagnosisEditorialBriefCandidateInventory;
  workspaceSummary: {
    status: DiagnosisWorkspaceOverallStatus | "ready" | "needs_review" | string;
    overallScore: number | null;
    graphReadiness: number | string | null;
    educationScore: number | null;
    caseQualitySummary:
      | DiagnosisWorkspaceQualitySummary["caseQuality"]
      | WorkspaceCaseSummary;
    blockers: string[];
    warnings: string[];
    recommendedActions: string[];
    unresolvedDifferentialCount?: number;
    registryCandidateCount?: number;
    pendingRegistryCandidateCount?: number;
    differentialResolutionSummary?: {
      resolved: number;
      ambiguous: number;
      unresolved: number;
      rejected: number;
    };
    differentialCoverage?: DifferentialCoverageSummary;
  };
  readinessBreakdown: WorkspaceReadinessItem[];
  coverageMatrix: WorkspaceCoverageMatrixRow[];
  coverageGaps: WorkspaceCoverageGap[];
  teachingRules: {
    summary: {
      total: number;
      active: number;
      approved: number;
      candidates: number;
      needsReview: number;
      critical: number;
    };
    items: DiagnosisTeachingRule[];
  };
  editorialBrief: {
    status: DiagnosisEditorialBriefStatus | string | null;
    version: number | null;
    activeForGeneration: boolean;
    summary: string | null;
    learningGoals?: JsonValue | null;
    requiredTeachingRuleIds?: JsonValue | null;
    requiredMimicIds?: JsonValue | null;
    requiredPitfalls?: JsonValue | null;
    keyInvestigations?: JsonValue | null;
    managementAnchors?: JsonValue | null;
    difficultyGuidance?: JsonValue | null;
    caseGenerationGuidance?: JsonValue | null;
    educationGuidance?: JsonValue | null;
    graphGuidance?: JsonValue | null;
    updatedAt: string | null;
  };
  education: {
    id: string | null;
    status:
      | DiagnosisWorkspaceQualitySummary["educationQuality"]["status"]
      | string;
    version: number | null;
    qualityScore: number | null;
    sectionHealth: WorkspaceSectionFailureSummary[];
    acceptedRepairs?: Array<{
      section: string;
      originalClaim: string;
      acceptedClaim: string;
      evidenceIds: string[];
      acceptedAt: string | null;
      reviewerUserId: string | null;
      sourceAuditId: string | null;
    }>;
    blockers: string[];
    warnings: string[];
    updatedAt: string | null;
  };
  educationGovernance?: {
    currentRevisionId: string | null;
    currentVersion: number | null;
    latestApprovedRevision?: EducationGovernanceDecisionSummary | null;
    standingPublication?: EducationGovernanceDecisionSummary | null;
    history?: EducationGovernanceDecisionSummary[];
    publicationReadiness: EducationPublicationReadiness | null;
    reviewAction: WorkspaceRecommendedAction | null;
    publicationAction: WorkspaceRecommendedAction | null;
  } | null;
  revisions: {
    latest: DiagnosisEducationRevisionAnalysis | null;
    items: DiagnosisEducationRevisionAnalysis[];
  };
  cases: {
    summary: {
      total: number;
      usable: number;
      byStatus: Record<string, number>;
      warningCount: number;
      blockerCount: number;
      progressionSignals?: {
        total: number;
        bySignal: Record<string, number>;
        prematureLockInCases: number;
        unresolvedAmbiguityCases: number;
        abruptGiveawayCases: number;
        unresolvedMimicCount?: number;
        weakEliminationCount?: number;
        persistentConfusionCount?: number;
        missingDiscriminatorCaseCount?: number;
        explicitDiscriminatorAnnotationCount?: number;
        heuristicOnlyEliminationCount?: number;
        missingEditorialAnnotationCount?: number;
        targetedGenerationOpportunityCount?: number;
        byGenerationIntent?: Record<string, number>;
      };
      latest: WorkspaceCaseSummary["latest"] | null;
    };
    items: Array<{
      id: string;
      title: string;
      editorialStatus: CaseEditorialStatus | null;
      difficulty: string;
      updatedAt: string;
      qualityProjection: AdminCaseQualityProjection;
      revisionGovernance?: WorkspaceCaseRevisionGovernance;
      clueProgression?: CaseClueProgressionAnalysis;
      clueDiscriminatorAnnotations?: CaseClueDiscriminatorAnnotation[];
      clueRevisionDrafts?: CaseClueRevisionDraft[];
    }>;
  };
  graph: {
    readiness:
      | "none"
      | "candidate_only"
      | "review_needed"
      | "fact_ready"
      | string;
    factCount: number;
    candidateCount: number;
    reviewableCandidateCount: number;
    candidates: DiagnosisGraphCandidate[];
    teachingRelationships: DiagnosisTeachingRelationship[];
    factsSummary: {
      total: number;
      byType: Record<string, number>;
      recent: Array<{
        id: string;
        type: DiagnosisGraphCandidateType;
        label: string;
        targetDiagnosisRegistryId: string | null;
        updatedAt: string;
      }>;
    };
  };
  evidenceGraph: {
    summary: {
      total: number;
      active: number;
      discriminatorEvidence: number;
      weakEvidenceCoverage: number;
      byType: Record<string, number>;
    };
    relationships: DiagnosisEvidenceRelationship[];
  };
  evidenceCoverage: EvidenceCoverageDiagnosis | null;
  reasoningPaths: ReasoningPath[];
  linkedDifferentials?: StructuredDifferentialLink[];
  editorialLearning: {
    available: boolean;
    candidateCounts: {
      teachingRuleCandidates: number;
      graphFactCandidates: number;
      patternImprovementCandidates: number;
      diagnosisSpecificPearlCandidates: number;
    };
    recentThemes: string[];
  };
  recommendedActions: WorkspaceRecommendedAction[];
  availableActions: WorkspaceAvailableAction[];
};

export type DiagnosisRegistryLifecycleAction =
  | "activate"
  | "activate_for_dictionary"
  | "deactivate"
  | "mark_playable"
  | "unmark_playable"
  | "mark_generatable"
  | "unmark_generatable";

export type DiagnosisRegistryLifecycleEvaluation = {
  allowed: boolean;
  blockers: string[];
  warnings: string[];
  readinessScore: number;
};

export type DiagnosisScaffoldReadinessStage =
  | "METADATA_READY"
  | "BOOTSTRAP_READY"
  | "SCAFFOLD_IN_REVIEW"
  | "SCAFFOLD_READY"
  | "EDUCATION_GENERATION_READY"
  | "CASE_GENERATION_READY";

export type DiagnosisScaffoldReadinessEvaluation = {
  stage: DiagnosisScaffoldReadinessStage;
  ready: boolean;
  blockers: string[];
  blockerDetails?: DiagnosisScaffoldAuthorityBlocker[];
  warnings: string[];
  missing: string[];
  nextAction: string | null;
  summary: string;
};

export type DiagnosisScaffoldAuthorityBlocker = {
  code: string;
  artifactType:
    | "DiagnosisRegistry"
    | "DiagnosisEditorialBrief"
    | "DiagnosisTeachingRule";
  artifactId: string | null;
  reason: string;
};

export type DiagnosisScaffoldBriefAuthority = {
  present: boolean;
  authoritative: boolean;
  id: string | null;
  version: number | null;
  materialHash: string | null;
  approvalBasis:
    | "EXACT_MATERIAL_APPROVE_DECISION"
    | "MISSING"
    | "STATUS_ONLY"
    | "NOT_APPROVED_STATUS"
    | "STALE_APPROVAL"
    | "REVIEW_REQUIRED";
  blockers: DiagnosisScaffoldAuthorityBlocker[];
};

export type DiagnosisScaffoldTeachingRuleObligation = {
  key: string;
  source: "editorial_brief.requiredMimicIds";
  artifactType: "DiagnosisRegistry";
  artifactId: string;
  index: number;
  reason: string;
};

export type DiagnosisScaffoldTeachingRuleAuthority = {
  requiredObligations: DiagnosisScaffoldTeachingRuleObligation[];
  satisfiedObligations: DiagnosisScaffoldTeachingRuleObligation[];
  unsatisfiedObligations: DiagnosisScaffoldTeachingRuleObligation[];
  authoritativeRuleIds: string[];
  advisoryWarnings: string[];
  blockers: DiagnosisScaffoldAuthorityBlocker[];
};

export type DiagnosisScaffoldAuthorityContract = {
  ready: boolean;
  metadata: {
    ready: boolean;
    blockers: DiagnosisScaffoldAuthorityBlocker[];
  };
  brief: DiagnosisScaffoldBriefAuthority;
  teachingRules: DiagnosisScaffoldTeachingRuleAuthority;
  blockers: DiagnosisScaffoldAuthorityBlocker[];
  warnings: string[];
};

export type DiagnosisScaffoldReadinessReport = {
  diagnosisRegistryId: string;
  metadata: DiagnosisScaffoldReadinessEvaluation;
  bootstrap: DiagnosisScaffoldReadinessEvaluation;
  authority: DiagnosisScaffoldAuthorityContract;
  scaffold: DiagnosisScaffoldReadinessEvaluation;
  educationGeneration: DiagnosisScaffoldReadinessEvaluation;
  caseGeneration: DiagnosisScaffoldReadinessEvaluation;
};

export type DiagnosisRegistryLifecycleReport = {
  diagnosisRegistryId: string;
  lifecycle: {
    status: string;
    active: boolean;
    isPlayable: boolean;
    isGeneratable: boolean;
    onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
    activationReviewedByUserId: string | null;
    activationReviewedAt: string | null;
  };
  readiness: {
    activation: DiagnosisRegistryLifecycleEvaluation;
    dictionaryActivation: DiagnosisRegistryLifecycleEvaluation;
    playability: DiagnosisRegistryLifecycleEvaluation;
    generatability: DiagnosisRegistryLifecycleEvaluation;
    merge: DiagnosisRegistryLifecycleEvaluation;
  };
  blockers: string[];
  warnings: string[];
  visibility: {
    editorialVisible: boolean;
    dictionaryVisible: boolean;
    playable: boolean;
    generatable: boolean;
    mergeable: boolean;
  };
  duplicateRisk: {
    registryCanonicalMatches: number;
    registryAliasMatches: number;
    pendingCandidateConflicts: number;
  };
  recommendations: string[];
};

export type DiagnosisRegistryLifecycleActionResult = {
  registry: {
    id: string;
    status: string;
    active: boolean;
    isPlayable: boolean;
    isGeneratable: boolean;
    activationReviewedByUserId: string | null;
    activationReviewedAt: string | null;
  };
  lifecycle: DiagnosisRegistryLifecycleReport;
  activationTelemetry?: {
    before: RegistryLifecycleStateSnapshot;
    after: RegistryLifecycleStateSnapshot;
    dictionaryVisible: boolean;
    playable: boolean;
    generatable: boolean;
    cacheInvalidated: boolean;
    cacheInvalidationReason: string;
    activatedByUserId: string;
    activatedAt: string;
    updatedAt: string;
  } | null;
  cacheInvalidation?: {
    dictionaryVersionBumped: boolean;
    reason: string;
  };
};

export type RegistryLifecycleStateSnapshot = {
  status: DiagnosisRegistryStatus;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
};

export type RegistryLifecycleRowSummary = {
  id: string;
  displayLabel: string;
  canonicalName: string;
  canonicalNormalized: string;
  status: DiagnosisRegistryStatus;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
  specialty: string | null;
  bodySystem: string | null;
  category: string | null;
  createdAt: string;
  updatedAt: string;
  notes: string | null;
};

export type RegistryLifecycleTelemetry = {
  summary: {
    totalRegistryRows: number;
    draftRows: number;
    activeRows: number;
    dictionaryVisibleRows: number;
    playableRows: number;
    generatableRows: number;
    candidateCreatedDraftRows: number;
    driftCount: number;
    activationBlockedCount: number;
    missingMetadataCount: number;
    duplicateRiskCount: number;
    descriptiveOrCompositionalCount: number;
  };
  drift: {
    draftButActive: RegistryLifecycleRowSummary[];
    draftButPlayable: RegistryLifecycleRowSummary[];
    draftButGeneratable: RegistryLifecycleRowSummary[];
    activeButInactive: RegistryLifecycleRowSummary[];
    generatableButNotPlayable: RegistryLifecycleRowSummary[];
    playableButNotDictionaryVisible: RegistryLifecycleRowSummary[];
  };
  blockers: {
    missingMetadata: RegistryLifecycleRowSummary[];
    duplicateRisk: RegistryLifecycleRowSummary[];
    descriptiveOrCompositional: RegistryLifecycleRowSummary[];
    activationBlocked: RegistryLifecycleRowSummary[];
  };
};

export type RegistryLifecycleNormalizeResult = {
  repaired: RegistryLifecycleRowSummary[];
  skipped: RegistryLifecycleRowSummary[];
  blockers: RegistryLifecycleRowSummary[];
};

export type RegistryMergeSeverity = "LOW" | "MEDIUM" | "HIGH" | "BLOCKED";

export type RegistryMergeAnalysisPayload = {
  sourceDiagnosisRegistryId: string;
  targetDiagnosisRegistryId: string;
};

export type RegistryMergeExecutePayload = RegistryMergeAnalysisPayload & {
  reason?: string;
  expectedAnalysisHash?: string;
};

export type RegistryMergeRegistrySummary = {
  id: string;
  canonicalName: string;
  canonicalNormalized: string;
  displayLabel: string;
  status: string;
  active: boolean;
  isPlayable: boolean;
  isGeneratable: boolean;
  onboardingStatus: string | null;
  aliases: Array<{
    id: string;
    term: string;
    normalizedTerm: string;
    active: boolean;
    acceptedForMatch: boolean;
  }>;
};

export type RegistryMergeAnalysis = {
  analysisHash: string;
  allowed: boolean;
  severity: RegistryMergeSeverity;
  blockers: string[];
  warnings: string[];
  readiness: {
    score: number;
    label: "ready" | "needs_review" | "blocked";
  };
  impact: Record<string, number>;
  conflicts: {
    aliases: string[];
    teachingRules: string[];
    graph: string[];
    lifecycle: string[];
    duplicateCases: string[];
  };
  recommendations: string[];
  mergePreview: {
    resultingCanonical: string;
    resultingAliases: string[];
    resultingStatus: string;
    resultingVisibility: {
      editorialVisible: boolean;
      dictionaryVisible: boolean;
      playable: boolean;
      generatable: boolean;
    };
  };
  source: RegistryMergeRegistrySummary;
  target: RegistryMergeRegistrySummary;
};

export type RegistryMergeExecutionResult = {
  mergeLogId: string;
  analysisHash: string;
  sourceDiagnosisRegistryId: string;
  targetDiagnosisRegistryId: string;
  sourceStatus: string;
  reassignmentSummary: {
    aliasesMoved: number;
    aliasesSkipped: Array<{
      aliasId?: string;
      term: string;
      reason: string;
    }>;
    aliasesCreated: number;
    referencesReassigned: Record<string, number>;
    referencesSkipped: Record<string, number>;
  };
};

export type CompleteDuplicateKeeperPayload = {
  keeperRegistryId: string;
  sourceDraftRegistryId: string;
  metadata: UpdateDiagnosisRegistryMetadataPayload;
  aliases?: Array<{
    term: string;
    acceptedForMatch?: boolean;
    kind?: "CANONICAL" | "ACCEPTED" | "ABBREVIATION" | "SEARCH_ONLY";
  }>;
  reason?: string;
};

export type CompleteDuplicateKeeperResult = RegistryMergeExecutionResult & {
  action: "COMPLETE_DUPLICATE_KEEPER";
  keeperRegistryId: string;
  lifecycle: DiagnosisRegistryLifecycleReport;
};

export type EditorialInboxItemType =
  | "teachingRules"
  | "briefs"
  | "education"
  | "cases"
  | "graphCandidates"
  | "differentials"
  | "registryCandidates"
  | "onboarding"
  | "mergeRisks";

export type EditorialInboxSeverity = "blocker" | "urgent" | "normal" | "low";

export type EditorialInboxQuery = {
  type?: EditorialInboxItemType | "";
  severity?: EditorialInboxSeverity | "";
  status?: string;
  specialty?: string;
  limit?: number;
  page?: number;
};

export type EditorialInboxItem = {
  id: string;
  type: EditorialInboxItemType;
  title: string;
  subtitle: string;
  status: string;
  severity: EditorialInboxSeverity;
  diagnosisRegistryId: string | null;
  diagnosisLabel: string | null;
  specialty: string | null;
  sourceId: string;
  sourcePath: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  targetUrl: string;
  recommendedAction: string;
  blockerReason?: string;
};

export type EditorialInboxSummary = {
  total: number;
  urgent: number;
  needsReview: number;
  blockers: number;
  byType: Record<EditorialInboxItemType, number>;
};

export type EditorialInboxResponse = {
  summary: EditorialInboxSummary;
  items: EditorialInboxItem[];
};

export type EditorialCoverageWeakness =
  | "missing_teaching_rules"
  | "weak_teaching_rules"
  | "missing_required_differentials"
  | "weak_differential_breadth"
  | "unresolved_differentials"
  | "missing_playable_cases"
  | "missing_graph_coverage"
  | "stalled_onboarding"
  | "duplicate_risk"
  | "merge_risk";

export type EvidenceReadinessTier = "ready" | "partial" | "weak";

export type EvidenceCoverageWeakness =
  | "missing_evidence_graph"
  | "missing_discriminator_evidence"
  | "weak_evidence_diversity"
  | "missing_case_evidence"
  | "missing_education_evidence"
  | "missing_rule_evidence"
  | "missing_teaching_relationship_evidence"
  | "overused_evidence_pattern"
  | "missing_imaging_discriminator"
  | "missing_lab_discriminator"
  | "weak_escalation_evidence"
  | "weak_complication_evidence"
  | "missing_management_contrast"
  | "missing_reasoning_path_coverage"
  | "weak_reasoning_diversity"
  | "missing_constrained_teaching_rule_generation"
  | "missing_constrained_education_generation"
  | "unconstrained_educational_draft"
  | "low_trust_generated_draft"
  | "blocked_generated_draft"
  | "hallucination_risk_generated_draft";

export type ReasoningDraftArtifactType =
  | "CASE"
  | "TEACHING_RULE"
  | "EDUCATION"
  | "EDUCATION_SECTION";

export type ReasoningDraftTrustTier =
  | "HIGH_TRUST"
  | "REVIEW_REQUIRED"
  | "LOW_TRUST"
  | "BLOCKED";

export type ReasoningDraftValidationStatus =
  | "PASSED"
  | "NEEDS_REVIEW"
  | "FAILED";

export type ReasoningDraftValidationRun = {
  id: string;
  artifactType: ReasoningDraftArtifactType;
  artifactId: string;
  diagnosisRegistryId: string;
  reasoningPathId: string | null;
  trustScore: number;
  trustTier: ReasoningDraftTrustTier;
  validationStatus: ReasoningDraftValidationStatus;
  blockers: JsonValue;
  warnings: JsonValue;
  strengths: JsonValue;
  hallucinationRiskSignals: JsonValue;
  reasoningCoverage: JsonValue;
  evidenceCoverage: JsonValue;
  discriminatorCoverage: JsonValue;
  unsupportedClaimSignals: JsonValue;
  recommendations: JsonValue;
  validatorVersion: string;
  createdAt: string;
};

export type ReasoningDraftValidationFilters = {
  artifactType?: ReasoningDraftArtifactType | "";
  diagnosisRegistryId?: string;
  trustTier?: ReasoningDraftTrustTier | "";
  validationStatus?: ReasoningDraftValidationStatus | "";
  limit?: number;
};

export type EvidenceCoverageFilters = {
  specialty?: string;
  evidenceWeakness?: EvidenceCoverageWeakness | "";
  readinessTier?: EvidenceReadinessTier | "";
  playableOnly?: boolean;
  onboardingStatus?: DiagnosisEditorialOnboardingStatus | "";
};

export type EvidenceCoverageReadinessItem = {
  score: number;
  tier: EvidenceReadinessTier;
  reasons: string[];
};

export type EvidenceCoverageDiagnosis = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  canonicalName: string;
  specialty: string | null;
  bodySystem: string | null;
  category: string | null;
  onboardingStatus: DiagnosisEditorialOnboardingStatus | null;
  lifecycle: {
    active: boolean;
    playable: boolean;
    generatable: boolean;
    status: DiagnosisRegistryStatus;
  };
  coverageScore: number;
  coverageBreakdown: {
    evidenceNodeCount: number;
    activeReasoningPathCount: number;
    reasoningPathGoalDiversity: number;
    constrainedTeachingRuleCount: number;
    constrainedEducationGenerationCount: number;
    unconstrainedEducationGenerationCount: number;
    lowTrustDraftCount: number;
    blockedDraftCount: number;
    hallucinationRiskDraftCount: number;
    discriminatorEvidenceCount: number;
    evidenceDiversityCount: number;
    teachingRelationshipEvidenceCoverage: number;
    caseEvidenceCoverage: number;
    educationEvidenceCoverage: number;
    ruleEvidenceCoverage: number;
  };
  coverageWeaknesses: EvidenceCoverageWeakness[];
  evidenceByType: Record<string, number>;
  missingEvidence: Array<{ type: EvidenceCoverageWeakness; label: string }>;
  redundancy: {
    overusedEvidence: Array<{
      evidenceKey: string;
      count: number;
      reason: string;
    }>;
    lowDiversity: boolean;
    repeatedDiscriminators: Array<{ evidenceKey: string; count: number }>;
    shallowReasoningPatterns: string[];
  };
  generationReadiness: {
    caseGeneration: EvidenceCoverageReadinessItem;
    teachingRuleGeneration: EvidenceCoverageReadinessItem;
    discriminatorGeneration: EvidenceCoverageReadinessItem;
    differentialGeneration: EvidenceCoverageReadinessItem;
  };
  generationReadinessScore: number;
  generationReadinessTier: EvidenceReadinessTier;
  generationReadinessReasons: string[];
  generationHooks: {
    suggestedEvidenceExpansion: boolean;
    suggestedDiscriminatorCoverage: boolean;
    suggestedReasoningPathCoverage: boolean;
    suggestedEducationalConstraintCoverage: boolean;
    suggestedDraftValidationReview: boolean;
    suggestedGenerationPrerequisites: string[];
  };
  targetUrl: string;
};

export type EvidenceCoverageOverview = {
  generatedAt: string;
  filters: EvidenceCoverageFilters;
  summary: {
    diagnosisCount: number;
    averageCoverageScore: number;
    averageGenerationReadinessScore: number;
    readyDiagnoses: number;
    partialDiagnoses: number;
    weakDiagnoses: number;
    diagnosesLackingDiscriminatorEvidence: number;
    diagnosesWithWeakEvidenceDiversity: number;
    overusedEvidencePatterns: number;
    missingEvidenceGaps: number;
  };
  evidenceTypeDistribution: Record<string, number>;
  weakDiagnoses: EvidenceCoverageDiagnosis[];
  generationReadiness: {
    caseGenerationReady: number;
    teachingRuleGenerationReady: number;
    discriminatorGenerationReady: number;
    differentialGenerationReady: number;
  };
};

export type EditorialCoverageFilters = {
  specialty?: string;
  lifecycleState?: DiagnosisRegistryStatus | "";
  onboardingState?: DiagnosisEditorialOnboardingStatus | "";
  coverageWeakness?: EditorialCoverageWeakness | "";
  playableOnly?: boolean;
};

export type EditorialCoverageDiagnosis = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  canonicalName: string;
  specialty: string | null;
  bodySystem: string | null;
  category: string | null;
  lifecycleState: DiagnosisRegistryStatus;
  onboardingState: DiagnosisEditorialOnboardingStatus | null;
  lifecycle: {
    active: boolean;
    playable: boolean;
    generatable: boolean;
    readiness: string;
  };
  teaching: {
    ruleCount: number;
    activeRuleCount: number;
    requiredDifferentialCount: number;
    rulesWithoutRequiredDifferentials: number;
    discriminatorRuleCount: number;
  };
  differentials: {
    requiredDifferentialCoverage: number;
    linkedDifferentialCount: number;
    unresolvedMappings: number;
    weakBreadth: boolean;
    oneWayRelationships: number;
  };
  education: {
    status: DiagnosisEducationStatus | null;
    completeness: "missing" | "weak" | "partial" | "complete";
    version: number | null;
  };
  inventory: {
    caseCount: number;
    playableCaseCount: number;
    dailyInventoryCount: number;
  };
  graph: {
    relationshipCount: number;
    activeTeachingRelationshipCount: number;
    mimicRelationshipCount: number;
    pendingCandidateCount: number;
  };
  evidenceGraph: {
    activeRelationshipCount: number;
    discriminatorEvidenceCount: number;
    evidenceDiversityCount: number;
    weakDiversity: boolean;
  };
  evidenceCoverage: EvidenceCoverageDiagnosis | null;
  unsupportedClaims?: {
    unsupportedClaimCount: number;
    blockingUnsupportedClaimCount: number;
    unsupportedClaimSeveritySummary: {
      blocker: number;
      warning: number;
    };
    unsupportedClaimSectionTypes: string[];
    unsupportedClaimSignalsPreview: Array<{
      claimId?: string;
      sectionId?: string;
      sectionType: string;
      claimText: string;
      targetTab?: WorkspaceTargetTab | "clinical-picture" | string;
      repairable?: boolean;
      severity: WorkspaceReadinessSeverity | "blocker" | "warning" | string;
      blocksPublication?: boolean;
      createdAt: string;
    }>;
  };
  editorialTriage?: EditorialPrioritization;
  editorialPrioritization?: EditorialPrioritization;
  risk: {
    duplicateRisk: number;
    mergeRisk: number;
    reviewBacklog: number;
  };
  weaknesses: EditorialCoverageWeakness[];
  recommendations: {
    recommendedTeachingRuleGeneration: boolean;
    recommendedDifferentialExpansion: boolean;
    recommendedGraphExpansion: boolean;
    recommendedTeachingRelationshipActivation: boolean;
    recommendedEvidenceGraphExpansion: boolean;
    recommendedCaseGeneration: boolean;
  };
  targetUrl: string;
};

export type EditorialCoverageSpecialty = {
  specialty: string;
  diagnosisCount: number;
  playableDiagnosisCount: number;
  caseCount: number;
  dailyInventoryCount: number;
  educationCoveragePercent: number;
  graphCoveragePercent: number;
  unresolvedDifferentialCount: number;
  weakDiagnosisCount: number;
};

export type EditorialCoverageOverview = {
  generatedAt: string;
  filters: EditorialCoverageFilters;
  globalSummary: {
    diagnosisCount: number;
    playableDiagnoses: number;
    playableCases: number;
    unresolvedDifferentials: number;
    onboardingBacklog: number;
    graphBacklog: number;
    teachingRelationshipGaps: number;
    evidenceCoverageGaps: number;
    inventoryDaysRemaining: number;
  };
  inventory: {
    approvedCases: number;
    readyToPublishCases: number;
    playableCases: number;
    assignableCases: number;
    scheduledDaysRemaining: number;
    inventoryExhaustionForecast: {
      scheduledDays: number;
      assignableCases: number;
      estimatedExhaustionDays: number;
    };
    diagnosesWithNoPlayableCases: number;
  };
  differentialCoverage: {
    unresolvedDifferentials: number;
    ambiguousMappings: number;
    diagnosesWithWeakDifferentialBreadth: number;
    orphanedDifferentialLinks: number;
    oneWayDifferentialRelationships: number;
  };
  teachingCoverage: {
    diagnosesMissingTeachingRules: number;
    weakTeachingRuleDensity: number;
    rulesWithoutRequiredDifferentials: number;
    diagnosesLackingDiscriminatorTeaching: number;
  };
  graphCoverage: {
    diagnosesWithoutGraphFacts: number;
    weakMimicRelationships: number;
    graphCandidatesPendingReview: number;
    graphRelationshipDensity: number;
    activeTeachingRelationships: number;
    graphFactsWithoutTeachingRelationships: number;
    differentialLinksWithoutTeachingRelationships: number;
    diagnosesWithWeakTeachingGraphCoverage: number;
  };
  evidenceGraphCoverage: {
    evidenceNodeCount: number;
    activeEvidenceRelationships: number;
    diagnosesLackingDiscriminatorEvidence: number;
    weakEvidenceDiversity: number;
    overusedEvidencePatterns: number;
    evidenceCoverageGaps: number;
  };
  evidenceCoverageReadiness: EvidenceCoverageOverview["summary"];
  reviewCoverage: {
    inbox: EditorialInboxSummary;
    stalledOnboarding: number;
    reviewBacklogByType: EditorialInboxSummary["byType"];
  };
  weakDiagnoses: EditorialCoverageDiagnosis[];
  specialties: EditorialCoverageSpecialty[];
  recommendations: {
    recommendedTeachingRuleGeneration: number;
    recommendedDifferentialExpansion: number;
    recommendedGraphExpansion: number;
    recommendedTeachingRelationshipActivation: number;
    recommendedEvidenceGraphExpansion: number;
    recommendedCaseGeneration: number;
  };
};

export type CurriculumPriorityTier = "high" | "medium" | "low";

export type CurriculumPlannerFilters = {
  specialty?: string;
  onboardingStatus?: DiagnosisEditorialOnboardingStatus | "";
  onboardingState?: DiagnosisEditorialOnboardingStatus | "";
  lifecycleState?: DiagnosisRegistryStatus | "";
  lifecycleReadiness?: string;
  priorityTier?: CurriculumPriorityTier | "";
  track?: string;
  playableOnly?: boolean;
};

export type CurriculumDependency = {
  type:
    | "shared_differential"
    | "mimic"
    | "specialty"
    | "teaching_rule"
    | "graph";
  diagnosisRegistryId: string;
  diagnosisName: string;
  strength: number;
  reason: string;
};

export type CurriculumPlannerDiagnosis = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  specialty: string | null;
  bodySystem: string | null;
  category: string | null;
  lifecycleReadiness: string;
  onboardingState: DiagnosisEditorialOnboardingStatus | null;
  track: string;
  priorityScore: number;
  priorityTier: CurriculumPriorityTier;
  priorityReasons: string[];
  blockers: string[];
  missingAreas: string[];
  dependencies: CurriculumDependency[];
  recommendations: string[];
  planningHooks: {
    suggestedTeachingRuleExpansion: boolean;
    suggestedDifferentialExpansion: boolean;
    suggestedGraphExpansion: boolean;
    suggestedTeachingRelationshipActivation: boolean;
    suggestedEvidenceGraphExpansion: boolean;
    suggestedEvidenceExpansion: boolean;
    suggestedDiscriminatorCoverage: boolean;
    suggestedReasoningPathCoverage: boolean;
    suggestedGenerationPrerequisites: string[];
    suggestedCaseGeneration: boolean;
    suggestedReviewPriority: CurriculumPriorityTier;
  };
  evidenceCoverage: {
    coverageScore: number;
    generationReadinessScore: number;
    generationReadinessTier: string;
    weaknessCount: number;
  } | null;
  inventory: {
    caseCount: number;
    playableCaseCount: number;
    dailyInventoryCount: number;
    overused: boolean;
    needsPlayableInventory: boolean;
  };
  targetUrl: string;
};

export type CurriculumTrack = {
  track: string;
  label: string;
  diagnosisCount: number;
  highPriorityCount: number;
  averagePriorityScore: number;
  specialties: string[];
  missingAreas: string[];
  diagnoses: Array<{
    diagnosisRegistryId: string;
    diagnosisName: string;
    priorityScore: number;
    targetUrl: string;
  }>;
};

export type CurriculumDependencyCluster = {
  type: CurriculumDependency["type"];
  label: string;
  diagnosisIds: string[];
  diagnosisNames: string[];
  strength: number;
  reason: string;
};

export type CurriculumPlannerOverview = {
  generatedAt: string;
  filters: CurriculumPlannerFilters;
  summary: {
    diagnosisCount: number;
    highPriorityDiagnoses: number;
    specialtyRiskCount: number;
    inventoryExhaustionRisk: number;
    onboardingBottlenecks: number;
    unresolvedDifferentialBacklog: number;
  };
  priorityDiagnoses: CurriculumPlannerDiagnosis[];
  tracks: CurriculumTrack[];
  dependencyClusters: CurriculumDependencyCluster[];
  inventoryPlanning: {
    overusedDiagnoses: CurriculumPlannerDiagnosis[];
    noCaseDiagnoses: CurriculumPlannerDiagnosis[];
    specialtiesAtRisk: Array<{
      specialty: string;
      diagnosisCount: number;
      caseCount: number;
      dailyInventoryCount: number;
      weakDiagnosisCount: number;
      riskScore: number;
    }>;
    projectedExhaustion: {
      scheduledDays: number;
      assignableCases: number;
      estimatedExhaustionDays: number;
    };
  };
  recommendations: Array<{
    diagnosisRegistryId: string;
    diagnosisName: string;
    priorityScore: number;
    recommendations: string[];
    targetUrl: string;
  }>;
};

export type RegistryMergeRelated = {
  diagnosisRegistryId: string;
  potentialDuplicateSuggestions: Array<{
    id: string;
    canonicalName: string;
    displayLabel: string;
    status: string;
    reason: string;
  }>;
  aliasSimilarityMatches: Array<{
    diagnosisRegistryId: string;
    displayLabel: string;
    alias: string;
    reason: string;
  }>;
  candidateConflicts: Array<{
    id: string;
    proposedCanonicalName: string;
    status: DiagnosisRegistryCandidateStatus;
    sourceRawText: string;
  }>;
};

export type TeachingUnitCoverageStatus =
  | "covered"
  | "partial"
  | "missing"
  | "unknown";

export type TeachingUnitCoverageMap = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  teachingUnits: Array<{
    id: string;
    title: string;
    source: string;
    status: TeachingUnitCoverageStatus;
    educationCoverage: TeachingUnitCoverageStatus;
    caseCoverage: {
      count: number;
      status: TeachingUnitCoverageStatus;
    };
    graphCoverage: TeachingUnitCoverageStatus;
    relatedSections: string[];
    relatedCaseIds: string[];
    relatedGraphFactIds: string[];
    warnings: string[];
    recommendedAction: string;
  }>;
};

export type DiagnosisTeachingRuleCategory =
  | "differential_concept"
  | "finding_concept"
  | "exam_mechanism"
  | "investigation_concept"
  | "pitfall_concept"
  | "management_concept"
  | "recall_concept";

export type DiagnosisTeachingRuleImportance =
  | "critical"
  | "high"
  | "supporting";

export type DiagnosisTeachingRuleStatus =
  | "CANDIDATE"
  | "NEEDS_REVIEW"
  | "APPROVED"
  | "ACTIVE"
  | "DEPRECATED"
  | "REJECTED";

export type DiagnosisTeachingRuleSource =
  | "LEGACY_SEED"
  | "EDITOR_CREATED"
  | "LEARNED_FROM_REVISION"
  | "GENERATED"
  | "GRAPH_DERIVED";

export type DiagnosisTeachingRuleReviewAction =
  | "approve"
  | "activate"
  | "reject"
  | "request_changes"
  | "needs_review";

export type DiagnosisTeachingRuleRevisionReviewDecisionType =
  | "APPROVE"
  | "REJECT"
  | "REQUEST_CHANGES";

export type DiagnosisTeachingRuleReviewPayload = {
  action: DiagnosisTeachingRuleReviewAction;
  expectedVersion: number;
  expectedRevisionId: string;
  idempotencyKey: string;
  rationale?: string | null;
  comment?: string | null;
};

export type DiagnosisTeachingRule = {
  id: string;
  diagnosisRegistryId: string;
  currentRevisionId: string | null;
  currentRevisionNumber: number | null;
  materialHash: string | null;
  legacyUnrevisioned: boolean;
  currentReviewDecision?: {
    id: string;
    decision: DiagnosisTeachingRuleRevisionReviewDecisionType;
    reviewedRevisionId: string;
    revisionNumber: number;
    materialHash: string;
    actorUserId: string | null;
    occurredAt: string;
    rationale: string | null;
  } | null;
  revisionHistory?: Array<{
    id: string;
    revisionNumber: number;
    baseRevisionId: string | null;
    materialHash: string;
    captureReason: string;
    createdByUserId: string | null;
    createdAt: string;
    reviewDecision?: {
      id: string;
      decision: DiagnosisTeachingRuleRevisionReviewDecisionType;
      materialHash: string;
      actorUserId: string | null;
      occurredAt: string;
      rationale: string | null;
    } | null;
  }>;
  stableKey: string;
  title: string;
  category: DiagnosisTeachingRuleCategory;
  importance: DiagnosisTeachingRuleImportance;
  rationale: string | null;
  acceptableManifestations: JsonValue | null;
  requiredDifferentials: JsonValue | null;
  expectedEvidence: JsonValue | null;
  difficultyHints: JsonValue | null;
  sourceConcepts?: JsonValue | null;
  generationMetadata?: JsonValue | null;
  reasoningQualityWarnings?: string[];
  avoidTooEarly: boolean;
  appliesToEducation: boolean;
  appliesToCaseGeneration: boolean;
  appliesToGraph: boolean;
  status: DiagnosisTeachingRuleStatus;
  source: DiagnosisTeachingRuleSource;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type DiagnosisTeachingRulesResponse = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  rules: DiagnosisTeachingRule[];
};

export type DiagnosisTeachingRuleWritePayload = {
  stableKey?: string;
  title?: string;
  category?: DiagnosisTeachingRuleCategory;
  importance?: DiagnosisTeachingRuleImportance;
  rationale?: string | null;
  acceptableManifestations?: JsonValue[];
  requiredDifferentials?: JsonValue[];
  expectedEvidence?: JsonValue;
  difficultyHints?: JsonValue;
  sourceConcepts?: JsonValue[];
  avoidTooEarly?: boolean;
  appliesToEducation?: boolean;
  appliesToCaseGeneration?: boolean;
  appliesToGraph?: boolean;
  status?: DiagnosisTeachingRuleStatus;
  source?: DiagnosisTeachingRuleSource;
  expectedVersion?: number;
  expectedCurrentRevisionId?: string;
  currentRevisionId?: string;
};

export type DiagnosisTeachingRuleGenerateResult = {
  diagnosisRegistryId: string;
  generatedCount: number;
  generationMetadata?: JsonValue | null;
  rules: DiagnosisTeachingRule[];
};

export type DiagnosisTeachingRuleSeedResult = {
  diagnosesMatched: number;
  diagnosesSkipped: number;
  rulesUpserted: number;
  skippedDiagnosisKeys: string[];
};

export type DiagnosisEditorialBriefStatus =
  | "DRAFT"
  | "NEEDS_REVIEW"
  | "APPROVED"
  | "ACTIVE"
  | "DEPRECATED";

export type DiagnosisEditorialBriefReviewAction =
  | "approve"
  | "activate"
  | "deprecate"
  | "needs_review"
  | "reject"
  | "request_changes"
  | "draft";

export type ReviewDiagnosisEditorialBriefPayload = {
  action: DiagnosisEditorialBriefReviewAction;
  expectedVersion?: number;
  idempotencyKey?: string;
  rationale?: string | null;
  comment?: string | null;
};

export type DiagnosisEditorialBrief = {
  id: string;
  diagnosisRegistryId: string;
  summary: string;
  learningGoals: JsonValue;
  requiredTeachingRuleIds: JsonValue;
  requiredMimicIds: JsonValue | null;
  requiredPitfalls: JsonValue | null;
  keyInvestigations: JsonValue | null;
  managementAnchors: JsonValue | null;
  difficultyGuidance: JsonValue | null;
  caseGenerationGuidance: JsonValue | null;
  educationGuidance: JsonValue | null;
  graphGuidance: JsonValue | null;
  status: DiagnosisEditorialBriefStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type DiagnosisEditorialBriefResponse = {
  diagnosisRegistryId: string;
  diagnosisName: string;
  brief: DiagnosisEditorialBrief | null;
};

export type DiagnosisEditorialBriefCandidateReviewStatus =
  | "PENDING_REVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "NEEDS_CHANGES"
  | "SUPERSEDED"
  | "APPLIED";

export type DiagnosisEditorialBriefCandidateApplicationStatus =
  | "NOT_REQUESTED"
  | "PENDING"
  | "SUCCESS"
  | "CONFLICT";

export type DiagnosisEditorialBriefCandidateReviewDecision =
  | "ACCEPT"
  | "REJECT"
  | "REQUEST_CHANGES";

export type EditorialBriefCandidateReviewDecisionRecord = {
  id: string;
  decision: DiagnosisEditorialBriefCandidateReviewDecision | string;
  rationale: string | null;
  reviewerUserId: string | null;
  decidedAt: string;
};

export type EditorialBriefCandidateApplicationCommand = {
  id: string;
  status: DiagnosisEditorialBriefCandidateApplicationStatus | string;
  commandAction: string;
  actorUserId: string | null;
  resultBriefId: string | null;
  resultBriefVersion: number | null;
  conflictReason: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type EditorialBriefCandidateMimicResolutionDecisionRecord = {
  id: string;
  proposedMimicIndex: number;
  originalProposedDiagnosis: string;
  selectedDiagnosisRegistryId: string;
  decision: "MANUALLY_RESOLVED" | string;
  reviewerUserId: string | null;
  rationale: string | null;
  decidedAt: string;
  selectedDiagnosisRegistry?: {
    id: string;
    displayLabel: string | null;
    canonicalName: string;
  } | null;
};

export type DiagnosisEditorialBriefCandidate = {
  id: string;
  diagnosisRegistryId: string;
  baseBriefId: string | null;
  baseBriefVersion: number | null;
  baseBriefMaterialHash: string | null;
  currentBriefId?: string | null;
  currentBriefVersion?: number | null;
  stale?: boolean;
  staleReason?: string | null;
  generationPurpose: string;
  generationProvider: string;
  generationModel: string;
  generatorVersion: string | null;
  promptVersion: string | null;
  generatedAt: string;
  inputContext: JsonValue;
  contextHash: string;
  sourceArtifactIds: JsonValue | null;
  proposedBrief: JsonValue;
  resolvedMimics: JsonValue | null;
  unresolvedMimics: JsonValue | null;
  validationStatus: "PASSED" | "FAILED" | "ERROR";
  validationSummary: JsonValue;
  validationBlockers: string[] | null;
  validationWarnings: string[] | null;
  validationMetadata: JsonValue | null;
  validation?: {
    status: "PASSED" | "FAILED" | "ERROR" | string;
    summary: JsonValue;
    blockers: JsonValue[];
    warnings: JsonValue[];
    blockerCount: number;
    warningCount: number;
    metadata: JsonValue | null;
    passed: boolean;
  };
  provenance?: {
    generationProvider: string;
    generationModel: string;
    generatorVersion: string | null;
    promptVersion: string | null;
    generationPurpose: string;
    inputContext: JsonValue;
    contextHash: string;
    sourceArtifactIds: JsonValue | null;
  };
  reviewStatus: DiagnosisEditorialBriefCandidateReviewStatus;
  applicationStatus: DiagnosisEditorialBriefCandidateApplicationStatus;
  applicationAllowed?: boolean;
  acceptedAt?: string | null;
  acceptedByUserId?: string | null;
  appliedAt?: string | null;
  appliedByUserId?: string | null;
  supersededByCandidateId?: string | null;
  resultingBriefId: string | null;
  resultingBriefVersion: number | null;
  applicationFailureReason?: string | null;
  latestReviewDecision?: EditorialBriefCandidateReviewDecisionRecord | null;
  reviewDecisions?: EditorialBriefCandidateReviewDecisionRecord[];
  applicationCommands?: EditorialBriefCandidateApplicationCommand[];
  mimicResolutionDecisions?: EditorialBriefCandidateMimicResolutionDecisionRecord[];
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceDiagnosisEditorialBriefCandidateInventory = {
  summary: {
    total: number;
    pendingReview: number;
    needsChanges: number;
    accepted: number;
    awaitingApplication: number;
    staleAccepted: number;
    applied: number;
    rejected: number;
    superseded: number;
    actionable: number;
    blockerCount: number;
    warningCount: number;
    byReviewStatus: Record<string, number>;
    byApplicationStatus: Record<string, number>;
  };
  groups: {
    pendingReview: DiagnosisEditorialBriefCandidate[];
    needsChanges: DiagnosisEditorialBriefCandidate[];
    acceptedAwaitingApplication: DiagnosisEditorialBriefCandidate[];
    applied: DiagnosisEditorialBriefCandidate[];
    rejected: DiagnosisEditorialBriefCandidate[];
  };
  items: DiagnosisEditorialBriefCandidate[];
};

export type ReviewDiagnosisEditorialBriefCandidatePayload = {
  action: "accept" | "request_changes" | "reject";
  rationale: string;
};

export type ApplyDiagnosisEditorialBriefCandidatePayload = {
  idempotencyKey: string;
};

export type ResolveDiagnosisEditorialBriefCandidateMimicPayload = {
  selectedDiagnosisRegistryId: string;
  rationale?: string | null;
};

export type DiagnosisEditorialBriefWritePayload = {
  summary?: string;
  learningGoals?: JsonValue[];
  requiredTeachingRuleIds?: JsonValue[];
  requiredMimicIds?: JsonValue[] | null;
  requiredPitfalls?: JsonValue[] | null;
  keyInvestigations?: JsonValue[] | null;
  managementAnchors?: JsonValue[] | null;
  difficultyGuidance?: JsonValue[] | null;
  caseGenerationGuidance?: JsonValue[] | null;
  educationGuidance?: JsonValue[] | null;
  graphGuidance?: JsonValue[] | null;
  status?: DiagnosisEditorialBriefStatus;
};

export type UpsertDiagnosisEducationPayload = {
  expectedVersion?: number;
  title?: string;
  summary?: DiagnosisEducationSummary;
  clinicalPattern?: JsonValue;
  keySymptoms?: JsonValue;
  keySigns?: JsonValue;
  examPearls?: JsonValue;
  scoringSystems?: JsonValue;
  investigations?: JsonValue;
  differentials?: JsonValue;
  management?: JsonValue;
  complications?: JsonValue;
  pitfalls?: JsonValue;
  recallPrompts?: JsonValue;
  references?: JsonValue;
};

export type ReviewDiagnosisEducationPayload = {
  status: DiagnosisEducationStatus;
  expectedVersion: number;
};

export type EditorialDiagnosisPublishReadiness = {
  ready: boolean;
  reason?: DiagnosisPublishReadinessReason;
};

export type EditorialCaseValidationRun = {
  id: string;
  revisionId: string | null;
  source: CaseSource | null;
  publishTrack?: PublishTrack | null;
  outcome: ValidationOutcome | null;
  validatorVersion: string | null;
  summary: ValidationSummaryBlob | null;
  findings?: ValidationFindingsBlob | null;
  triggeredByUserId?: string | null;
  startedAt: string;
  completedAt: string | null;
};

export type EditorialCaseReview = {
  id: string;
  revisionId: string | null;
  reviewerUserId: string | null;
  decision: ReviewDecision | null;
  notes: string | null;
  source?: CaseSource | null;
  publishTrack?: PublishTrack | null;
  createdAt: string;
  decidedAt: string | null;
};

export type CaseQualityStatus = "good" | "warning" | "blocker" | "unknown";

export type CaseQualityDimension = {
  status: CaseQualityStatus;
  score: number | null;
  warnings: string[];
  blockers: string[];
  summary: string;
};

export type AdminCaseQualityProjection = {
  dimensions: {
    clinicalValidity: CaseQualityDimension;
    differentialPlausibility: CaseQualityDimension;
    teachingAlignment: CaseQualityDimension;
    revealTiming: CaseQualityDimension;
    mimicPersistence: CaseQualityDimension;
    playability: CaseQualityDimension;
    difficultyFit: CaseQualityDimension;
  };
  warnings: string[];
  blockers: string[];
  sourceSummary: {
    hasValidationRun: boolean;
    hasValidationFindings: boolean;
    hasGenerationQuality: boolean;
    hasTeachingAlignment: boolean;
  };
};

export type EditorialCurrentRevision = {
  id: string;
  revisionNumber: number;
  source: CaseSource | null;
  createdAt: string;
  createdByUserId?: string | null;
  title?: string;
  date?: string;
  difficulty?: string;
  history?: string;
  symptoms?: string[];
  labs?: LabsBlob | null;
  clues?: CluesBlob | null;
  explanation?: ExplanationBlob | null;
  differentials?: string[];
  diagnosisId?: string;
  diagnosisRegistryId?: string | null;
  proposedDiagnosisText?: string;
  diagnosisMappingStatus?: DiagnosisMappingStatus;
  diagnosisMappingMethod?: DiagnosisMappingMethod;
  diagnosisMappingConfidence?: number | null;
  diagnosisEditorialNote?: string | null;
};

export type EditorialCaseListItem = {
  id: string;
  title: string;
  date: string;
  difficulty: string;
  editorialStatus: CaseEditorialStatus | null;
  approvedAt: string | null;
  approvedByUserId: string | null;
  currentRevisionId: string | null;
  diagnosisRegistryId: string | null;
  proposedDiagnosisText: string;
  diagnosisMappingStatus: DiagnosisMappingStatus;
  diagnosisMappingMethod: DiagnosisMappingMethod;
  diagnosisMappingConfidence: number | null;
  diagnosisEditorialNote: string | null;
  diagnosisRegistrySummary: EditorialDiagnosisRegistrySummary | null;
  diagnosisPublishReadiness: EditorialDiagnosisPublishReadiness;
  diagnosis: EditorialDiagnosis | null;
  currentRevision: EditorialCurrentRevision | null;
  validationRuns: EditorialCaseValidationRun[];
  reviews: EditorialCaseReview[];
};

export type EditorialCasesQuery = {
  status?: CaseEditorialStatus;
  queue?: EditorialQueueFilter;
  page?: number;
  pageSize?: number;
};

export type EditorialCasesResponse = {
  items: EditorialCaseListItem[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  filters: {
    status: CaseEditorialStatus | null;
    queue: EditorialQueueFilter;
  };
};

export type EditorialCaseDetail = {
  id: string;
  title: string;
  date: string;
  difficulty: string;
  history: string;
  symptoms: string[];
  labs: LabsBlob | null;
  clues: CluesBlob | null;
  explanation: ExplanationBlob | null;
  differentials: string[];
  linkedDifferentials?: StructuredDifferentialLink[];
  diagnosisId: string;
  diagnosisRegistryId: string | null;
  proposedDiagnosisText: string;
  diagnosisMappingStatus: DiagnosisMappingStatus;
  diagnosisMappingMethod: DiagnosisMappingMethod;
  diagnosisMappingConfidence: number | null;
  diagnosisEditorialNote: string | null;
  diagnosisRegistrySummary: EditorialDiagnosisRegistrySummary | null;
  diagnosisPublishReadiness: EditorialDiagnosisPublishReadiness;
  editorialStatus: CaseEditorialStatus | null;
  approvedAt: string | null;
  approvedByUserId: string | null;
  currentRevisionId: string | null;
  diagnosis: EditorialDiagnosis | null;
  currentRevision: EditorialCurrentRevision | null;
  validationRuns: EditorialCaseValidationRun[];
  reviews: EditorialCaseReview[];
  qualityProjection?: AdminCaseQualityProjection;
};

export type GenerateTargetedCaseResult = {
  result: GenerateCasesResult;
  generatedDraft?: ClinicalCaseDraft | null;
  generatedCase: EditorialCaseDetail | null;
  validation: EditorialCaseDetail["validationRuns"][number] | null;
  qualityProjection: AdminCaseQualityProjection | null;
};

export type EditorialCaseRevision = {
  id: string;
  revisionNumber: number;
  source: CaseSource | null;
  publishTrack: PublishTrack | null;
  title: string;
  date: string;
  difficulty: string;
  history: string;
  symptoms: string[];
  labs: LabsBlob | null;
  clues: CluesBlob | null;
  explanation: ExplanationBlob | null;
  differentials: string[];
  diagnosisId: string;
  diagnosisRegistryId: string | null;
  proposedDiagnosisText: string;
  diagnosisMappingStatus: DiagnosisMappingStatus;
  diagnosisMappingMethod: DiagnosisMappingMethod;
  diagnosisMappingConfidence: number | null;
  diagnosisEditorialNote: string | null;
  createdByUserId: string | null;
  createdAt: string;
  validationRuns: EditorialCaseValidationRun[];
  reviews: EditorialCaseReview[];
};

export type EditorialCaseStatusSnapshot = {
  id: string;
  editorialStatus: CaseEditorialStatus | null;
  approvedAt: string | null;
  approvedByUserId: string | null;
  currentRevisionId: string | null;
};

export type RerunCaseValidationResult = {
  case: EditorialCaseStatusSnapshot;
  validationRun: EditorialCaseValidationRun;
};

export type StartCaseReviewResult = {
  case: EditorialCaseStatusSnapshot;
  review: EditorialCaseReview;
};

export type SubmitCaseReviewPayload = {
  decision: ReviewDecision;
  expectedRevisionId?: string;
  expectedReviewId?: string;
  commandIdempotencyKey?: string;
  authorityAssignmentReferences?: string[];
  notes?: string;
};

export type SubmitCaseReviewResult = {
  case: EditorialCaseStatusSnapshot;
  review: EditorialCaseReview;
};

export type RestoreCaseRevisionResult = {
  case: EditorialCaseStatusSnapshot;
  restoredFromRevisionId: string;
  revision: {
    id: string;
    revisionNumber: number;
    source: CaseSource;
    snapshot: {
      caseId: string;
      title: string;
      date: string;
      difficulty: string;
      history: string;
      symptoms: string[];
      labs: LabsBlob | null;
      clues: CluesBlob | null;
      explanation: ExplanationBlob | null;
      differentials: string[];
      diagnosisId: string;
    };
  };
  validationRun: Pick<
    EditorialCaseValidationRun,
    "id" | "outcome" | "validatorVersion" | "startedAt" | "completedAt"
  >;
};

export type MarkCaseReadyToPublishResult = EditorialCaseStatusSnapshot;

export type DiagnosisRegistrySearchItem = {
  id: string;
  canonicalName: string;
  displayLabel?: string | null;
  status: DiagnosisRegistryStatus;
  category: string | null;
  specialty: string | null;
  subspecialty?: string | null;
  bodySystem?: string | null;
  organSystem?: string | null;
  difficultyBand?: DiagnosisDifficultyBand | null;
  rarityBand?: string | null;
  clinicalSetting?: string | null;
  ageGroup?: string | null;
  urgencyLevel?: string | null;
  isPlayable?: boolean;
  isGeneratable?: boolean;
  preferredClueTypes?: string[] | null;
  excludedClueTypes?: string[] | null;
  searchPriority: number;
  aliasPreview: string[];
  matchSource: "canonical" | "accepted_alias" | "abbreviation" | "search_only";
};

export type SearchDiagnosisRegistryQuery = {
  q?: string;
  limit?: number;
  status?: DiagnosisRegistryStatus;
};

export type LinkCaseDiagnosisPayload = {
  diagnosisRegistryId: string;
  expectedRevisionId?: string;
  commandIdempotencyKey?: string;
  changeReason?: string;
  changeSummary?: string;
  diagnosisEditorialNote?: string;
};

export type UpdateCaseDiagnosisPayload = {
  canonicalDiagnosis: string;
  expectedRevisionId?: string;
  commandIdempotencyKey?: string;
  changeReason?: string;
  changeSummary?: string;
};

export type CreateDiagnosisRegistryPayload = {
  canonicalName: string;
  aliases?: string[];
  category?: string;
  specialty?: string;
  isDescriptive?: boolean;
  isCompositional?: boolean;
  notes?: string;
  searchPriority?: number;
};

export type UpdateDiagnosisRegistryMetadataPayload = {
  category?: string | null;
  specialty?: string | null;
  subspecialty?: string | null;
  bodySystem?: string | null;
  organSystem?: string | null;
  difficultyBand?: DiagnosisDifficultyBand | null;
  rarityBand?: string | null;
  clinicalSetting?: string | null;
  ageGroup?: string | null;
  urgencyLevel?: string | null;
  preferredClueTypes?: string[] | null;
  excludedClueTypes?: string[] | null;
  isPlayable?: boolean;
  isGeneratable?: boolean;
  isDescriptive?: boolean;
  isCompositional?: boolean;
  notes?: string | null;
  searchPriority?: number;
};

export type DiagnosisRegistryMetadataSuggestion = {
  diagnosisRegistryId: string;
  source: "heuristic";
  aliases: Array<{
    term: string;
    normalizedTerm: string;
    acceptedForMatch: boolean;
    confidence: number;
    rationale: string;
  }>;
  metadata: {
    specialty: string | null;
    subspecialty: string | null;
    category: string | null;
    bodySystem: string | null;
    organSystem: string | null;
    difficultyBand: DiagnosisDifficultyBand | null;
    rarityBand: string | null;
    clinicalSetting: string | null;
    ageGroup: string | null;
    urgencyLevel: string | null;
    preferredClueTypes: string[];
  };
  duplicateRisk: {
    canonicalMatches: number;
    aliasMatches: number;
    pendingCandidateMatches: number;
  };
  confidence: number;
  rationale: string[];
};

export type GenerateAiDiagnosisRegistryMetadataSuggestionPayload = {
  includeAliases?: boolean;
  includeMetadata?: boolean;
};

export type AiDiagnosisRegistryMetadataSuggestion = {
  canonicalName: string;
  displayLabel: string;
  aliases: string[];
  specialty: string | null;
  subspecialty: string | null;
  category: string | null;
  bodySystem: string | null;
  organSystem: string | null;
  difficultyBand: DiagnosisDifficultyBand | null;
  rarityBand: string | null;
  clinicalSetting: string | null;
  ageGroup: string | null;
  urgencyLevel: string | null;
  preferredClueTypes: string[];
  excludedClueTypes: string[];
  identityConfidence: number;
  metadataConfidence: number;
  confidence: number;
  rationale: string;
  warnings: string[];
};

export type AiDiagnosisRegistryMetadataSuggestionResponse = {
  suggestion: AiDiagnosisRegistryMetadataSuggestion;
};

export type CreateDiagnosisAndLinkPayload = CreateDiagnosisRegistryPayload & {
  expectedRevisionId?: string;
  commandIdempotencyKey?: string;
  changeReason?: string;
  changeSummary?: string;
  diagnosisEditorialNote?: string;
};

export type RestoreCaseRevisionPayload = {
  expectedRevisionId: string;
  commandIdempotencyKey: string;
  changeReason: string;
  changeSummary: string;
};

export type AddDiagnosisAliasPayload = {
  alias: string;
  kind?: "CANONICAL" | "ACCEPTED" | "ABBREVIATION" | "SEARCH_ONLY";
  acceptedForMatch?: boolean;
};

export type CreateDiagnosisRegistryResult = {
  diagnosisId: string;
  diagnosisRegistryId: string;
  mappingMethod: "MANUAL_CREATED";
  registry: EditorialDiagnosisRegistrySummary;
};

export type EditorialStatusSummary = {
  counts: Record<CaseEditorialStatus, number>;
  nullStatusCount: number;
  totalCases: number;
};

export type ValidationOutcomeSummary = Record<
  CaseSource,
  Record<ValidationOutcome, number>
>;

export type PublishResultsSummary = {
  currentEligiblePool: {
    approvedCases: number;
    readyToPublishCases: number;
  };
  metrics: {
    explicit: {
      accepted: number;
      rejected: number;
      rejectedByEditorialStatus: Record<string, number>;
    };
    lazy: {
      accepted: number;
      rejected: number;
      rejectedByEditorialStatus: Record<string, number>;
      noEligibleCaseMisses: number;
    };
    readyToPublishTransitions: number;
  };
};

export type CaseInventoryHealth = {
  totalCases: number;
  byEditorialStatus: Record<string, number>;
  registry: {
    activeCount: number;
    playableCount: number;
    generatableCount: number;
  };
  validPlayableClueCount: number;
  schedulerEligibleCount: number;
  alreadyScheduledCount: number;
  invalidClueCases: Array<{
    caseId: string;
    title: string;
    editorialStatus: string | null;
    playableClueCount: number;
    reasons: string[];
    invalidClueTypes: string[];
  }>;
};
