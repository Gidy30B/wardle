import { useAuth } from '@clerk/clerk-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getCurriculumPlannerOverview,
  getEditorialInbox,
  searchDiagnosisRegistry,
  type CurriculumPlannerOverview,
  type DiagnosisRegistrySearchItem,
  type EditorialInboxResponse,
} from '../../api/admin';
import { createApiClient } from '../../api/client';
import ErrorState from '../../components/ui/ErrorState';
import StatusBadge from '../../components/ui/StatusBadge';
import {
  toneBgClass,
  toneBorderClass,
  toneTextClass,
} from '../../components/ui/statusBadgeMeta';
import {
  useConsoleAccess,
  type ConsoleAccessState,
} from '../../hooks/useConsoleAccess';
import { SpecialtyIcon } from '../specialties/specialty-icons';
import {
  buildEditorialHomeViewModel,
  formatLabel,
  type EditorialHomeDiagnosisRow,
  type EditorialHomeMetric,
  type EditorialHomeReviewPreviewItem,
} from './editorialHomeViewModel';

function greeting(displayName: string) {
  const hour = new Date().getHours();
  const salutation =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = displayName.split(' ')[0];
  return `${salutation}, ${firstName}.`;
}

export default function EditorialHomePage() {
  const access = useConsoleAccess();
  const { getToken } = useAuth();
  const client = useMemo(() => createApiClient(getToken), [getToken]);

  const [query, setQuery] = useState('');
  const [registryStatus, setRegistryStatus] =
    useState<DiagnosisRegistrySearchItem['status']>('ACTIVE');
  const [results, setResults] = useState<DiagnosisRegistrySearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [inboxResponse, setInboxResponse] =
    useState<EditorialInboxResponse | null>(null);
  const [plannerOverview, setPlannerOverview] =
    useState<CurriculumPlannerOverview | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      setSearched(false);
      return;
    }

    async function runSearch() {
      try {
        setSearching(true);
        setSearchError(null);
        const response = await searchDiagnosisRegistry(client, {
          q: trimmed,
          limit: 12,
          status: registryStatus,
        });
        if (!active) return;
        setResults(response);
        setSearched(true);
      } catch (err) {
        if (!active) return;
        setResults([]);
        setSearched(true);
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        if (active) setSearching(false);
      }
    }

    const id = window.setTimeout(() => void runSearch(), 250);
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [client, query, registryStatus]);

  useEffect(() => {
    let active = true;
    if (!access.canAccessEditorial) {
      setSummaryLoading(false);
      return;
    }

    async function loadSummary() {
      try {
        setSummaryLoading(true);
        setSummaryError(null);
        const [inbox, planner] = await Promise.all([
          getEditorialInbox(client, { limit: 5 }),
          getCurriculumPlannerOverview(client, { priorityTier: '', track: '' }),
        ]);
        if (!active) return;
        setInboxResponse(inbox);
        setPlannerOverview(planner);
      } catch (err) {
        if (!active) return;
        setSummaryError(
          err instanceof Error ? err.message : 'Failed to load editorial home.',
        );
      } finally {
        if (active) setSummaryLoading(false);
      }
    }

    void loadSummary();
    return () => {
      active = false;
    };
  }, [access.canAccessEditorial, client]);

  const homeViewModel = useMemo(
    () =>
      buildEditorialHomeViewModel({
        planner: plannerOverview,
        inboxSummary: inboxResponse?.summary ?? null,
        inboxItems: inboxResponse?.items ?? [],
      }),
    [inboxResponse, plannerOverview],
  );

  if (!access.canAccessEditorial) {
    return <AccessDenied access={access} />;
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--color-teal)]">
              Editorial Home
            </p>
            <h1 className="mt-2 font-serif text-[28px] font-light italic leading-tight text-[var(--color-white-text)]">
              {greeting(access.displayName)}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--color-slate)]">
              See diagnoses in progress, review items needing attention, and the
              correct diagnosis workspace entry point without duplicating global
              navigation.
            </p>
          </div>
          <Link
            to="/editorial/inbox"
            className="rounded-md border border-[var(--color-navy-border)] px-3 py-2 text-sm font-semibold text-[var(--color-white-text)] transition hover:bg-white/5"
          >
            Review Inbox
          </Link>
        </div>
      </section>

      {summaryError ? (
        <ErrorState title="Editorial Home unavailable" message={summaryError} />
      ) : null}

      <HomeMetrics metrics={homeViewModel.metrics} loading={summaryLoading} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <main className="space-y-5">
          <DiagnosisWorkspaceList
            rows={homeViewModel.diagnosisRows}
            loading={summaryLoading}
            hasRows={homeViewModel.hasDiagnosisRows}
          />

          <DiagnosisSearchCard
            query={query}
            registryStatus={registryStatus}
            results={results}
            searching={searching}
            searched={searched}
            searchError={searchError}
            onQueryChange={setQuery}
            onRegistryStatusChange={setRegistryStatus}
          />
        </main>

        <aside className="space-y-5">
          <ReviewInboxPreview
            items={homeViewModel.reviewPreview}
            loading={summaryLoading}
            hasItems={homeViewModel.hasReviewPreview}
          />
        </aside>
      </div>
    </div>
  );
}

function HomeMetrics({
  metrics,
  loading,
}: {
  metrics: EditorialHomeMetric[];
  loading: boolean;
}) {
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <div
          key={metric.id}
          className={`rounded-lg border ${toneBorderClass(metric.tone)} ${toneBgClass(
            metric.tone,
          )} p-4`}
        >
          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--color-slate)]">
            {metric.label}
          </p>
          <p
            className={`mt-2 font-editorial-num text-3xl ${toneTextClass(
              metric.tone,
            )}`}
          >
            {loading ? '...' : metric.value}
          </p>
          <p className="mt-1 text-xs text-[var(--color-slate)]">
            {metric.detail}
          </p>
        </div>
      ))}
    </section>
  );
}

function DiagnosisWorkspaceList({
  rows,
  loading,
  hasRows,
}: {
  rows: EditorialHomeDiagnosisRow[];
  loading: boolean;
  hasRows: boolean;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-navy-border)] px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-[var(--color-white-text)]">
            Diagnoses in progress
          </p>
          <p className="mt-1 text-sm text-[var(--color-slate)]">
            Open the canonical diagnosis workspace for the next visible task.
          </p>
        </div>
        <Link
          to="/editorial/workspace"
          className="text-sm font-semibold text-[var(--color-teal)] hover:text-[var(--color-white-text)]"
        >
          View queue
        </Link>
      </div>

      {loading ? (
        <p className="px-5 py-5 text-sm text-[var(--color-slate)]">
          Loading diagnosis workspaces...
        </p>
      ) : hasRows ? (
        <div className="divide-y divide-white/[0.04]">
          {rows.map((row) => (
            <DiagnosisWorkspaceRow key={row.id} row={row} />
          ))}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-[var(--color-slate)]">
          No diagnosis workspace is currently projected by the Workspace Queue.
        </p>
      )}
    </section>
  );
}

function DiagnosisWorkspaceRow({ row }: { row: EditorialHomeDiagnosisRow }) {
  return (
    <div className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1.2fr)_180px_minmax(0,1fr)_120px] lg:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--color-white-text)]">
          {row.diagnosisName}
        </p>
        <p className="mt-1 truncate text-xs text-[var(--color-slate)]">
          {row.specialtyContext || 'No specialty context projected'}
        </p>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.08em] text-[var(--color-slate)]">
          Current area
        </p>
        <p className="mt-1 text-sm text-[var(--color-white-text)]">
          {row.currentArea}
        </p>
      </div>
      <div>
        <StatusBadge status={row.standing} tone={row.tone} />
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--color-slate)]">
          {row.needsAttention}
        </p>
      </div>
      <Link
        to={row.targetUrl}
        className="inline-flex justify-center rounded-md bg-[var(--color-teal)] px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-[var(--color-teal)]/85"
      >
        Open
      </Link>
    </div>
  );
}

function ReviewInboxPreview({
  items,
  loading,
  hasItems,
}: {
  items: EditorialHomeReviewPreviewItem[];
  loading: boolean;
  hasItems: boolean;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] shadow-sm">
      <div className="border-b border-[var(--color-navy-border)] px-4 py-4">
        <p className="text-sm font-semibold text-[var(--color-white-text)]">
          Needs attention
        </p>
        <p className="mt-1 text-sm text-[var(--color-slate)]">
          Top Review Inbox items in backend-provided order.
        </p>
      </div>

      {loading ? (
        <p className="px-4 py-5 text-sm text-[var(--color-slate)]">
          Loading Review Inbox...
        </p>
      ) : hasItems ? (
        <div className="divide-y divide-white/[0.04]">
          {items.map((item) => (
            <ReviewPreviewRow key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <p className="px-4 py-5 text-sm text-[var(--color-slate)]">
          No Review Inbox item is currently projected.
        </p>
      )}

      <div className="border-t border-[var(--color-navy-border)] px-4 py-3">
        <Link
          to="/editorial/inbox"
          className="text-sm font-semibold text-[var(--color-teal)] hover:text-[var(--color-white-text)]"
        >
          View full Review Inbox
        </Link>
      </div>
    </section>
  );
}

function ReviewPreviewRow({ item }: { item: EditorialHomeReviewPreviewItem }) {
  return (
    <div className="px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--color-white-text)]">
            {item.diagnosisLabel}
          </p>
          <p className="mt-1 text-xs text-[var(--color-slate)]">
            {item.workType}
          </p>
        </div>
        <StatusBadge status={item.standing} tone={item.tone} />
      </div>
      <p className="mt-2 line-clamp-3 text-sm leading-5 text-[var(--color-slate)]">
        {item.reason}
      </p>
      <Link
        to={item.targetUrl}
        className="mt-3 inline-flex rounded-md border border-[var(--color-navy-border)] px-3 py-1.5 text-sm font-semibold text-[var(--color-white-text)] transition hover:bg-white/5"
      >
        Open item
      </Link>
    </div>
  );
}

function DiagnosisSearchCard({
  query,
  registryStatus,
  results,
  searching,
  searched,
  searchError,
  onQueryChange,
  onRegistryStatusChange,
}: {
  query: string;
  registryStatus: DiagnosisRegistrySearchItem['status'];
  results: DiagnosisRegistrySearchItem[];
  searching: boolean;
  searched: boolean;
  searchError: string | null;
  onQueryChange: (value: string) => void;
  onRegistryStatusChange: (value: DiagnosisRegistrySearchItem['status']) => void;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--color-white-text)]">
            Open by diagnosis
          </p>
          <p className="mt-1 text-sm text-[var(--color-slate)]">
            Search canonical names, display labels, and accepted aliases.
          </p>
        </div>
        {searched ? <StatusBadge status={`${results.length} results`} tone="info" /> : null}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px]">
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--color-slate)]">
            Diagnosis finder
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search appendicitis, asthma, pulmonary embolism..."
            className="mt-2 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-4 py-3 text-base text-[var(--color-white-text)] outline-none transition placeholder:text-slate-500 focus:border-[var(--color-teal)] focus:ring-2 focus:ring-[var(--color-teal)]/20"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--color-slate)]">
            Registry status
          </span>
          <select
            value={registryStatus}
            onChange={(event) =>
              onRegistryStatusChange(
                event.target.value as DiagnosisRegistrySearchItem['status'],
              )
            }
            className="mt-2 w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-3 text-sm text-[var(--color-white-text)] outline-none transition focus:border-[var(--color-teal)] focus:ring-2 focus:ring-[var(--color-teal)]/20"
          >
            {['ACTIVE', 'DRAFT', 'HIDDEN', 'DEPRECATED'].map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      </div>

      {searchError ? (
        <div className="mt-4">
          <ErrorState title="Search failed" message={searchError} />
        </div>
      ) : null}

      <DiagnosisSearchResults
        query={query}
        results={results}
        searching={searching}
        searched={searched}
      />
    </section>
  );
}

function DiagnosisSearchResults({
  query,
  results,
  searching,
  searched,
}: {
  query: string;
  results: DiagnosisRegistrySearchItem[];
  searching: boolean;
  searched: boolean;
}) {
  const trimmed = query.trim();

  if (trimmed.length < 2) {
    return (
      <div className="mt-4 rounded-lg border border-dashed border-[var(--color-navy-border)] bg-white/[0.03] p-5 text-sm text-[var(--color-slate)]">
        Enter at least two characters to find a diagnosis workspace.
      </div>
    );
  }

  if (searching && !results.length) {
    return (
      <div className="mt-4 rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] p-5 text-sm text-[var(--color-slate)]">
        Searching diagnosis registry...
      </div>
    );
  }

  if (searched && !results.length) {
    return (
      <div className="mt-4 rounded-lg border border-dashed border-[var(--color-navy-border)] bg-white/[0.03] p-5">
        <p className="text-sm font-semibold text-[var(--color-white-text)]">
          No matching diagnosis found
        </p>
        <p className="mt-1 text-sm text-[var(--color-slate)]">
          Try another canonical name or alias.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-2">
      {results.map((result) => (
        <Link
          key={result.id}
          to={`/editorial/diagnoses/${result.id}`}
          className="block rounded-lg border border-[var(--color-navy-border)] bg-white/[0.03] px-4 py-3 transition hover:bg-white/[0.06]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-semibold text-[var(--color-white-text)]">
                {result.canonicalName}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-sm text-[var(--color-slate)]">
                {result.specialty ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-navy-border)] bg-slate-950 px-2.5 py-1">
                    <SpecialtyIcon
                      specialty={result.specialty}
                      className="h-3.5 w-3.5"
                    />
                    {formatLabel(result.specialty)}
                  </span>
                ) : null}
                {[result.bodySystem, result.category, result.difficultyBand]
                  .filter(Boolean)
                  .map((item) => (
                    <span
                      key={String(item)}
                      className="rounded-full border border-[var(--color-navy-border)] bg-slate-950 px-2.5 py-1"
                    >
                      {formatLabel(String(item))}
                    </span>
                  ))}
              </div>
            </div>
            <StatusBadge status={result.status} />
          </div>
          {result.status !== 'ACTIVE' || !result.isPlayable ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {result.status === 'DRAFT' ? (
                <StatusBadge status="Candidate-created / draft" tone="warning" />
              ) : null}
              {result.status !== 'ACTIVE' ? (
                <StatusBadge status="Not dictionary active" tone="warning" />
              ) : null}
              {result.status === 'ACTIVE' && !result.isPlayable ? (
                <StatusBadge status="Dictionary active, not playable" tone="warning" />
              ) : null}
            </div>
          ) : null}
          {result.aliasPreview.length ? (
            <p className="mt-2 text-sm text-[var(--color-slate)]">
              Aliases: {result.aliasPreview.join(', ')}
            </p>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

function AccessDenied({ access }: { access: ConsoleAccessState }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <section className="w-full max-w-lg rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-6 shadow-sm">
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--color-slate)]">
          Access Restricted
        </p>
        <h2 className="mt-2 text-xl font-semibold text-[var(--color-white-text)]">
          Editorial access required
        </h2>
        <p className="mt-2 text-sm text-[var(--color-slate)]">
          Current role: <span className="font-semibold">{access.role}</span>.
          Editorial workspaces are available to editor, senior_editor, and admin
          roles.
        </p>
      </section>
    </div>
  );
}
