import { useState } from 'react';

import StatusBadge from '../../../../components/ui/StatusBadge';
import type { TeachingRuleCardViewModel } from '../viewModels/editorialWorkflowViewModel.ts';
import { toneToBadge } from './BoardVerdict.tsx';
import { getSafeReviewActionIds } from '../actions/workspaceReviewActionPolicy.ts';
import type {
  WorkspaceActionAccess,
  WorkspaceActionRequestHandler,
} from '../actions/workspaceActionTypes.ts';
import { WorkspaceReviewActionButtons } from './WorkspaceReviewActionButtons.tsx';
import type { DiagnosisTeachingRuleWritePayload } from '../../../../api/admin.types.ts';
import {
  getTeachingRuleEditDisabledReason,
  toTeachingRuleEditForm,
  toTeachingRuleEditPayload,
  type TeachingRuleEditForm,
} from '../tabs/teachingRuleRevisionEditor.ts';

export function TeachingRuleBoardCard({
  rule,
  actionAccess,
  pendingAction,
  onRunAction,
  onUpdateRule,
  reviewEnabled,
}: {
  rule: TeachingRuleCardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onUpdateRule?: (
    ruleId: string,
    payload: DiagnosisTeachingRuleWritePayload,
  ) => Promise<boolean>;
  reviewEnabled: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<TeachingRuleEditForm>(() =>
    toTeachingRuleEditForm(rule.raw),
  );
  const [editError, setEditError] = useState<string | null>(null);
  const ruleEditDisabledReason = getTeachingRuleEditDisabledReason(rule.raw);
  const canEdit =
    actionAccess.canAccessEditorial &&
    pendingAction === null &&
    ruleEditDisabledReason === null &&
    Boolean(onUpdateRule);
  const editDisabledTitle = !actionAccess.canAccessEditorial
    ? 'Requires editorial access'
    : ruleEditDisabledReason ??
      (!onUpdateRule ? 'Rule editing unavailable in this workspace' : undefined);
  const scope = [
    rule.appliesToEducation ? 'education' : null,
    rule.appliesToCaseGeneration ? 'case generation' : null,
    rule.appliesToGraph ? 'graph' : null,
    rule.supportsDiagnosticDiscrimination ? 'discriminator support' : null,
  ].filter((item): item is string => Boolean(item));

  function beginEdit() {
    setEditForm(toTeachingRuleEditForm(rule.raw));
    setEditError(null);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setEditError(null);
  }

  async function saveEdit() {
    if (!onUpdateRule) return;
    const payload = toTeachingRuleEditPayload(rule.raw, editForm);
    if (!payload) {
      setEditError('Title is required.');
      return;
    }
    const success = await onUpdateRule(rule.id, payload);
    if (success) {
      cancelEdit();
    }
  }

  return (
    <article className="rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-100">{rule.title}</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            {rule.category} · {rule.importance}
          </p>
        </div>
        <StatusBadge status={rule.status} tone={toneToBadge(rule.tone)} />
      </div>

      {rule.rationale ? (
        <p className="mt-3 text-sm leading-6 text-slate-300">
          {rule.rationale}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {scope.map((item) => (
          <span
            key={item}
            className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-400"
          >
            {item}
          </span>
        ))}
      </div>

      {rule.warnings.length ? (
        <ul className="mt-3 space-y-1 text-xs leading-5 text-amber-200">
          {rule.warnings.map((warning) => (
            <li key={warning}>• {warning}</li>
          ))}
        </ul>
      ) : null}

      {editing ? (
        <TeachingRuleBoardInlineEditor
          form={editForm}
          error={editError}
          disabled={pendingAction !== null}
          onChange={setEditForm}
          onCancel={cancelEdit}
          onSave={() => void saveEdit()}
        />
      ) : null}

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={!canEdit}
          title={editDisabledTitle}
          onClick={beginEdit}
          className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
        >
          Edit
        </button>
      </div>

      <WorkspaceReviewActionButtons
        actionIds={
          reviewEnabled
            ? getSafeReviewActionIds({
                kind: 'teachingRule',
                sourceId: rule.id,
                status: rule.status,
                raw: rule,
              })
            : []
        }
        access={actionAccess}
        payload={{
          ruleId: rule.id,
          expectedRevisionId: rule.currentRevisionId ?? undefined,
          expectedVersion: rule.version,
        }}
        pendingAction={pendingAction}
        subjectId={rule.id}
        subjectLabel={rule.title}
        onRunAction={onRunAction}
      />
    </article>
  );
}

function TeachingRuleBoardInlineEditor({
  form,
  error,
  disabled,
  onChange,
  onCancel,
  onSave,
}: {
  form: TeachingRuleEditForm;
  error: string | null;
  disabled: boolean;
  onChange: (form: TeachingRuleEditForm) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  function patch(update: Partial<TeachingRuleEditForm>) {
    onChange({ ...form, ...update });
  }

  return (
    <div className="mt-3 rounded-lg border border-[var(--color-teal)]/35 bg-slate-950/60 p-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Title
          <input
            type="text"
            value={form.title}
            disabled={disabled}
            onChange={(event) => patch({ title: event.target.value })}
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Rationale
          <textarea
            value={form.rationale}
            disabled={disabled}
            rows={3}
            onChange={(event) => patch({ rationale: event.target.value })}
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Acceptable manifestations
          <textarea
            value={form.acceptableManifestationsText}
            disabled={disabled}
            rows={4}
            onChange={(event) =>
              patch({ acceptableManifestationsText: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="One manifestation per line"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
          Required differentials
          <textarea
            value={form.requiredDifferentialsText}
            disabled={disabled}
            rows={4}
            onChange={(event) =>
              patch({ requiredDifferentialsText: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2 text-sm normal-case text-slate-100 outline-none transition focus:border-[var(--color-teal)] disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="One differential per line"
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-xs text-[var(--color-red)]">{error}</p> : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onCancel}
          className="editorial-action disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onSave}
          className="editorial-action editorial-action-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          Save revision
        </button>
      </div>
    </div>
  );
}
