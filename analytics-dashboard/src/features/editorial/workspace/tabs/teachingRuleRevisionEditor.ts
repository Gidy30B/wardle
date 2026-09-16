import type {
  DiagnosisTeachingRule,
  DiagnosisTeachingRuleWritePayload,
  JsonValue,
} from '../../../../api/admin';

export type TeachingRuleEditForm = {
  title: string;
  rationale: string;
  acceptableManifestationsText: string;
  requiredDifferentialsText: string;
};

const editableStatuses = new Set(['CANDIDATE', 'NEEDS_REVIEW', 'APPROVED']);

export function getTeachingRuleEditDisabledReason(
  rule: DiagnosisTeachingRule,
): string | null {
  if (!rule.currentRevisionId || typeof rule.version !== 'number') {
    return 'Current revision unavailable';
  }
  if (!editableStatuses.has(rule.status)) {
    return 'Editing is not available for this rule state';
  }
  return null;
}

export function canEditTeachingRule(rule: DiagnosisTeachingRule) {
  return getTeachingRuleEditDisabledReason(rule) === null;
}

export function toTeachingRuleEditForm(
  rule: DiagnosisTeachingRule,
): TeachingRuleEditForm {
  return {
    title: rule.title,
    rationale: rule.rationale ?? '',
    acceptableManifestationsText: jsonList(rule.acceptableManifestations).join(
      '\n',
    ),
    requiredDifferentialsText: jsonLineList(rule.requiredDifferentials).join(
      '\n',
    ),
  };
}

export function toTeachingRuleEditPayload(
  rule: DiagnosisTeachingRule,
  form: TeachingRuleEditForm,
): DiagnosisTeachingRuleWritePayload | null {
  const title = form.title.trim();
  if (!title || getTeachingRuleEditDisabledReason(rule)) {
    return null;
  }

  return {
    title,
    rationale: form.rationale.trim() || null,
    acceptableManifestations: parseLines(form.acceptableManifestationsText),
    requiredDifferentials: parseJsonLines(form.requiredDifferentialsText),
    expectedVersion: rule.version,
    expectedCurrentRevisionId: rule.currentRevisionId as string,
  };
}

function parseLines(value: string): JsonValue[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function jsonList(value: JsonValue | null): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const record = item as Record<string, JsonValue>;
        return firstString(record.title, record.label, record.content, record.name);
      }
      return null;
    })
    .filter((item): item is string => Boolean(item?.trim()));
}

function parseJsonLines(value: string): JsonValue[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      try {
        return JSON.parse(item) as JsonValue;
      } catch {
        return item;
      }
    });
}

function jsonLineList(value: JsonValue | null): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') return JSON.stringify(item);
      return null;
    })
    .filter((item): item is string => Boolean(item?.trim()));
}

function firstString(...values: Array<JsonValue | undefined>) {
  return values.find((value): value is string => typeof value === 'string') ?? null;
}
