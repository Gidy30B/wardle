import { useAuth } from '@clerk/clerk-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import {
  buildDiagnosisSearchResults,
  buildEditorialHomeViewModel,
  type EditorialHomeDiagnosisRow,
  type EditorialHomeDiagnosisSearchResult,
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
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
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
          limit: 8,
        });
        if (!active) return;
        setResults(response);
        setSearched(true);
      } catch {
        if (!active) return;
        setResults([]);
        setSearched(true);
        setSearchError('Unable to search diagnoses');
      } finally {
        if (active) setSearching(false);
      }
    }

    const id = window.setTimeout(() => void runSearch(), 250);
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [client, query]);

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
  const searchRows = useMemo(
    () => buildDiagnosisSearchResults(results),
    [results],
  );

  if (!access.canAccessEditorial) {
    return <AccessDenied access={access} />;
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--color-teal)]">
              WEOS Editorial
            </p>
            <h1 className="mt-2 font-serif text-[28px] font-light italic leading-tight text-[var(--color-white-text)]">
              Editorial Home
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--color-slate)]">
              Find the diagnosis or review task that needs attention next.
            </p>
            <p className="mt-1 text-xs text-[var(--color-slate)]/80">
              {greeting(access.displayName)}
            </p>
          </div>
          <HeaderDiagnosisSearch
            query={query}
            results={searchRows}
            searching={searching}
            searched={searched}
            searchError={searchError}
            onQueryChange={setQuery}
            onNavigate={(targetUrl) => {
              setQuery('');
              setResults([]);
              setSearched(false);
              navigate(targetUrl);
            }}
          />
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

function HeaderDiagnosisSearch({
  query,
  results,
  searching,
  searched,
  searchError,
  onQueryChange,
  onNavigate,
}: {
  query: string;
  results: EditorialHomeDiagnosisSearchResult[];
  searching: boolean;
  searched: boolean;
  searchError: string | null;
  onQueryChange: (value: string) => void;
  onNavigate: (targetUrl: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const trimmed = query.trim();
  const listboxId = 'editorial-home-diagnosis-search-results';
  const showPanel = panelOpen && trimmed.length >= 2;
  const selectedRow = showPanel ? results[activeIndex] : null;

  useEffect(() => {
    setActiveIndex(0);
    if (trimmed.length < 2) {
      setPanelOpen(false);
    }
  }, [results, trimmed.length]);

  function openSelected() {
    if (selectedRow) {
      onNavigate(selectedRow.targetUrl);
      setPanelOpen(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setPanelOpen(false);
      return;
    }
    if (!showPanel) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) =>
        results.length ? Math.min(index + 1, results.length - 1) : 0,
      );
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      openSelected();
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative w-full lg:w-[340px]"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setPanelOpen(false);
        }
      }}
    >
      <label className="sr-only" htmlFor="editorial-home-diagnosis-search">
        Search diagnoses
      </label>
      <input
        id="editorial-home-diagnosis-search"
        type="search"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={showPanel}
        aria-autocomplete="list"
        aria-activedescendant={
          selectedRow ? `editorial-home-diagnosis-result-${selectedRow.id}` : undefined
        }
        value={query}
        onChange={(event) => {
          onQueryChange(event.target.value);
          setPanelOpen(event.target.value.trim().length >= 2);
        }}
        onFocus={() => setPanelOpen(trimmed.length >= 2)}
        onKeyDown={handleKeyDown}
        placeholder="Search diagnoses..."
        className="w-full rounded-md border border-[var(--color-navy-border)] bg-slate-950 px-3 py-2.5 text-sm text-[var(--color-white-text)] outline-none transition placeholder:text-slate-500 focus:border-[var(--color-teal)] focus:ring-2 focus:ring-[var(--color-teal)]/20"
      />

      {showPanel ? (
        <div
          id={listboxId}
          role="listbox"
          className="absolute right-0 z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-md border border-[var(--color-navy-border)] bg-slate-950 shadow-xl"
        >
          {searching && !results.length ? (
            <p className="px-3 py-3 text-sm text-[var(--color-slate)]">
              Searching...
            </p>
          ) : searchError ? (
            <p className="px-3 py-3 text-sm text-[var(--color-rose)]">
              Unable to search diagnoses
            </p>
          ) : searched && !results.length ? (
            <p className="px-3 py-3 text-sm text-[var(--color-slate)]">
              No matching diagnoses
            </p>
          ) : (
            results.map((result, index) => (
              <button
                key={result.id}
                id={`editorial-home-diagnosis-result-${result.id}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setPanelOpen(false);
                  onNavigate(result.targetUrl);
                }}
                className={[
                  'block w-full border-b border-white/[0.04] px-3 py-3 text-left transition last:border-b-0',
                  index === activeIndex
                    ? 'bg-[var(--color-teal)]/12'
                    : 'hover:bg-white/[0.05]',
                ].join(' ')}
              >
                <span className="block truncate text-sm font-semibold text-[var(--color-white-text)]">
                  {result.label}
                </span>
                {result.context ? (
                  <span className="mt-1 block truncate text-xs text-[var(--color-slate)]">
                    {result.context}
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}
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
