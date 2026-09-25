import type {
  CurriculumPlannerDiagnosis,
  CurriculumPlannerOverview,
  DiagnosisRegistrySearchItem,
  EditorialInboxItem,
  EditorialInboxSummary,
  EditorialInboxSeverity,
  EditorialInboxItemType,
} from '../../api/admin';
import type { StatusBadgeTone } from '../../components/ui/statusBadgeMeta';

export type EditorialHomeMetric = {
  id: 'diagnoses' | 'reviewItems' | 'blocked' | 'highPriority';
  label: string;
  value: number;
  detail: string;
  tone: StatusBadgeTone;
};

export type EditorialHomeDiagnosisRow = {
  id: string;
  diagnosisName: string;
  specialtyContext: string;
  currentArea: string;
  standing: string;
  needsAttention: string;
  tone: StatusBadgeTone;
  targetUrl: string;
};

export type EditorialHomeReviewPreviewItem = {
  id: string;
  diagnosisLabel: string;
  workType: string;
  reason: string;
  standing: string;
  tone: StatusBadgeTone;
  targetUrl: string;
};

export type EditorialHomeDiagnosisSearchResult = {
  id: string;
  label: string;
  context: string;
  targetUrl: string;
};

export type EditorialHomeViewModel = {
  metrics: EditorialHomeMetric[];
  diagnosisRows: EditorialHomeDiagnosisRow[];
  reviewPreview: EditorialHomeReviewPreviewItem[];
  hasDiagnosisRows: boolean;
  hasReviewPreview: boolean;
};

export function buildEditorialHomeViewModel(input: {
  planner: CurriculumPlannerOverview | null;
  inboxSummary: EditorialInboxSummary | null;
  inboxItems: EditorialInboxItem[];
  diagnosisLimit?: number;
  reviewLimit?: number;
}): EditorialHomeViewModel {
  const diagnosisLimit = input.diagnosisLimit ?? 8;
  const reviewLimit = input.reviewLimit ?? 5;
  const diagnosisRows = (input.planner?.priorityDiagnoses ?? [])
    .slice(0, diagnosisLimit)
    .map(toDiagnosisRow);
  const reviewPreview = input.inboxItems
    .slice(0, reviewLimit)
    .map(toReviewPreviewItem);

  return {
    metrics: buildHomeMetrics(input.planner, input.inboxSummary),
    diagnosisRows,
    reviewPreview,
    hasDiagnosisRows: diagnosisRows.length > 0,
    hasReviewPreview: reviewPreview.length > 0,
  };
}

export function buildHomeMetrics(
  planner: CurriculumPlannerOverview | null,
  inboxSummary: EditorialInboxSummary | null,
): EditorialHomeMetric[] {
  return [
    {
      id: 'diagnoses',
      label: 'Diagnoses in progress',
      value: planner?.summary.diagnosisCount ?? 0,
      detail: 'Planner diagnosis count',
      tone: 'info',
    },
    {
      id: 'reviewItems',
      label: 'Review items',
      value: inboxSummary?.total ?? 0,
      detail: 'From Review Inbox',
      tone: 'neutral',
    },
    {
      id: 'blocked',
      label: 'Blocked',
      value: inboxSummary?.blockers ?? 0,
      detail: 'Inbox blockers',
      tone: inboxSummary?.blockers ? 'danger' : 'success',
    },
    {
      id: 'highPriority',
      label: 'High priority',
      value: planner?.summary.highPriorityDiagnoses ?? 0,
      detail: 'Planner priority',
      tone: planner?.summary.highPriorityDiagnoses ? 'warning' : 'neutral',
    },
  ];
}

export function buildDiagnosisSearchResults(
  items: DiagnosisRegistrySearchItem[],
): EditorialHomeDiagnosisSearchResult[] {
  return items.map((item) => ({
    id: item.id,
    label: item.displayLabel || item.canonicalName,
    context: [item.specialty, item.category, item.bodySystem]
      .filter((value): value is string => Boolean(value))
      .map(formatLabel)
      .join(' / '),
    targetUrl: `/editorial/diagnoses/${item.id}`,
  }));
}

function toDiagnosisRow(
  diagnosis: CurriculumPlannerDiagnosis,
): EditorialHomeDiagnosisRow {
  const firstBlocker = diagnosis.blockers[0] ?? null;
  const firstMissingArea = diagnosis.missingAreas[0] ?? null;
  const firstRecommendation = diagnosis.recommendations[0] ?? null;
  const currentArea = firstMissingArea
    ? areaLabel(firstMissingArea)
    : stageFromDiagnosis(diagnosis);

  return {
    id: diagnosis.diagnosisRegistryId,
    diagnosisName: diagnosis.diagnosisName,
    specialtyContext: [
      diagnosis.specialty,
      diagnosis.category,
      diagnosis.bodySystem,
    ]
      .filter((value): value is string => Boolean(value))
      .map(formatLabel)
      .join(' / '),
    currentArea,
    standing: standingLabel(diagnosis),
    needsAttention:
      firstBlocker ??
      firstRecommendation ??
      diagnosis.priorityReasons[0] ??
      'No immediate review cue projected.',
    tone: firstBlocker
      ? 'danger'
      : diagnosis.priorityTier === 'high'
        ? 'warning'
        : 'neutral',
    targetUrl: diagnosis.targetUrl || `/editorial/diagnoses/${diagnosis.diagnosisRegistryId}`,
  };
}

function toReviewPreviewItem(
  item: EditorialInboxItem,
): EditorialHomeReviewPreviewItem {
  return {
    id: item.id,
    diagnosisLabel: item.diagnosisLabel ?? 'Global editorial item',
    workType: workTypeLabel(item.type),
    reason: item.blockerReason ?? item.subtitle ?? item.recommendedAction,
    standing: formatLabel(item.severity),
    tone: severityTone(item.severity),
    targetUrl: item.targetUrl,
  };
}

function standingLabel(diagnosis: CurriculumPlannerDiagnosis) {
  if (diagnosis.blockers.length > 0) return 'Blocked';
  if (diagnosis.priorityTier === 'high') return 'High priority';
  if (diagnosis.priorityTier === 'medium') return 'Needs attention';
  if (diagnosis.inventory.needsPlayableInventory) return 'Needs cases';
  return 'Active workspace';
}

function stageFromDiagnosis(diagnosis: CurriculumPlannerDiagnosis) {
  if (diagnosis.planningHooks.suggestedTeachingRuleExpansion) {
    return 'Teaching Plan';
  }
  if (
    diagnosis.planningHooks.suggestedDifferentialExpansion ||
    diagnosis.planningHooks.suggestedReasoningPathCoverage ||
    diagnosis.planningHooks.suggestedEvidenceExpansion ||
    diagnosis.planningHooks.suggestedEvidenceGraphExpansion
  ) {
    return 'Diagnostic Reasoning';
  }
  if (diagnosis.planningHooks.suggestedCaseGeneration) {
    return 'Clinical Cases';
  }
  if (diagnosis.inventory.needsPlayableInventory) {
    return 'Clinical Cases';
  }
  return 'Overview';
}

function areaLabel(area: string) {
  const normalized = area.toLowerCase();
  if (normalized.includes('brief') || normalized.includes('rule')) {
    return 'Teaching Plan';
  }
  if (
    normalized.includes('differential') ||
    normalized.includes('graph') ||
    normalized.includes('evidence') ||
    normalized.includes('reasoning')
  ) {
    return 'Diagnostic Reasoning';
  }
  if (normalized.includes('education')) return 'Education';
  if (normalized.includes('case') || normalized.includes('inventory')) {
    return 'Clinical Cases';
  }
  if (normalized.includes('publish')) return 'Publish';
  return formatLabel(area);
}

function workTypeLabel(type: EditorialInboxItemType) {
  const labels: Record<EditorialInboxItemType, string> = {
    teachingRules: 'Teaching Plan',
    briefs: 'Editorial Brief',
    education: 'Education',
    cases: 'Clinical Cases',
    graphCandidates: 'Diagnostic Reasoning',
    differentials: 'Diagnostic Reasoning',
    registryCandidates: 'Registry',
    onboarding: 'Onboarding',
    mergeRisks: 'Registry',
  };
  return labels[type];
}

function severityTone(severity: EditorialInboxSeverity): StatusBadgeTone {
  if (severity === 'blocker') return 'danger';
  if (severity === 'urgent') return 'warning';
  if (severity === 'normal') return 'info';
  return 'neutral';
}

export function formatLabel(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
