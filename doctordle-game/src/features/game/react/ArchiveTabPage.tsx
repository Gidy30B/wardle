import './archive/practice.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import WardleLogo from '../../../components/brand/WardleLogo'
import BottomSheet from '../../../components/ui/BottomSheet'
import { DifficultyBadge, TrackBadge } from './learn/archive/shared'
import {
  buildArchiveCalendarMonth,
  getAdjacentArchiveMonth,
  getArchiveDateKey,
  getArchiveMonthsFromKeys,
  getArchiveYearsFromMonths,
  getPreferredArchiveMonth,
  groupArchiveByDate,
  parseArchiveDate,
  searchArchiveItems,
  type ArchiveCalendarDay,
  type ArchiveDateGroup,
  type ArchiveMonth,
} from '../archiveDomain'
import type { ArchiveContinuationCandidate, DailyCaseArchiveItem } from '../game.types'
import type { UserStatsReport } from '../../user-stats/userStats.types'
import ArchiveProgressStrip from './archive/ArchiveProgressStrip'
import ArchiveRecommendationCard from './archive/ArchiveRecommendationCard'
import ArchiveExploreCases from './archive/ArchiveExploreCases'

type ArchiveTabPageProps = {
  items: DailyCaseArchiveItem[]
  availableMonthKeys: string[]
  selectedMonthKey: string | null
  loading: boolean
  error: string | null
  onRetry: () => void
  onSelectMonth: (monthKey: string) => void
  onOpenCase: (dailyCaseId: string) => void
  onPlayToday?: () => void
  onContinueArchive: (dailyCaseId: string) => void
  continuationItem?: ArchiveContinuationCandidate | null
  recommendationLoading?: boolean
  recommendationError?: string | null
  recommendationEnabled?: boolean
  recommendationExhausted?: boolean
  recommendationTemporarilyUnavailable?: boolean
  onRetryRecommendation?: () => void
  statsReport?: UserStatsReport | null
  statsLoading?: boolean
  presentationV2?: boolean
  selectedMonthLabel?: string | null
  globalItems?: DailyCaseArchiveItem[]
  globalPending?: boolean
  globalError?: boolean
}

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function formatAbsoluteDate(date: Date, includeYear: boolean) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(date)
}

function formatReleaseDate(value: string) {
  const date = parseArchiveDate(value)
  if (!date) {
    return value
  }

  const today = new Date()
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  )
  const releaseUtc = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  )
  const daysAgo = Math.max(0, Math.floor((todayUtc - releaseUtc) / 86_400_000))
  const shortDate = formatAbsoluteDate(date, today.getUTCFullYear() !== date.getUTCFullYear())

  if (daysAgo === 1) {
    return `Yesterday · ${shortDate}`
  }

  if (daysAgo >= 2 && daysAgo <= 6) {
    return `${daysAgo} days ago · ${shortDate}`
  }

  return shortDate
}

function getActionLabel(item: DailyCaseArchiveItem) {
  if (item.status === 'completed') {
    return 'Review case'
  }

  if (item.status === 'in_progress') {
    return 'Resume case'
  }

  return 'Play case'
}

function getStatusLabel(item: DailyCaseArchiveItem) {
  if (item.status === 'completed') {
    return 'Completed'
  }

  if (item.status === 'in_progress') {
    return 'In progress'
  }

  return 'Available to play'
}

function getGroupStatusSummary(group: ArchiveDateGroup) {
  const statusCounts = group.items.reduce(
    (counts, item) => ({
      completed: counts.completed + (item.status === 'completed' ? 1 : 0),
      inProgress: counts.inProgress + (item.status === 'in_progress' ? 1 : 0),
      available: counts.available + (item.status === 'unplayed' ? 1 : 0),
    }),
    { completed: 0, inProgress: 0, available: 0 },
  )
  const parts = [
    statusCounts.inProgress
      ? `${statusCounts.inProgress} in progress`
      : null,
    statusCounts.available ? `${statusCounts.available} available` : null,
    statusCounts.completed ? `${statusCounts.completed} completed` : null,
  ].filter(Boolean)

  return `${group.items.length} ${
    group.items.length === 1 ? 'assignment' : 'assignments'
  }: ${parts.join(', ')}`
}

function formatMobileSheetDate(dateKey: string) {
  const date = parseArchiveDate(dateKey)
  if (!date) {
    return dateKey.toUpperCase()
  }

  const weekday = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(date)
  const day = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date)
  const month = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    timeZone: 'UTC',
  }).format(date)

  return `${weekday} · ${day} ${month}`.toUpperCase()
}

function formatArchiveMetadataValue(value: string) {
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/(^|\s)\S/g, (character) => character.toUpperCase())
}

function getMobileArchiveMetadata(item: DailyCaseArchiveItem) {
  const parts = [formatArchiveMetadataValue(item.difficulty)]

  if (item.track !== 'DAILY') {
    parts.unshift(formatArchiveMetadataValue(item.track))
  }

  if (item.status === 'in_progress') {
    parts.push('In progress')
  } else if (item.status === 'completed') {
    parts.push('Completed')
  }

  return parts.join(' · ')
}

function getMobileArchiveAction(item: DailyCaseArchiveItem) {
  if (item.status === 'completed') {
    return 'Review'
  }

  if (item.status === 'in_progress') {
    return 'Resume'
  }

  return 'Play'
}

function getDateTitle(dateKey: string) {
  const date = parseArchiveDate(dateKey)
  if (!date) {
    return dateKey
  }

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(date)
    .toUpperCase()
}

function getMonthName(year: number, month: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month, 1)))
}

function getAdjacentArchiveYears(years: number[], currentYear: number) {
  const availableYears = [...years].sort((a, b) => a - b)
  const currentYearIndex = availableYears.indexOf(currentYear)

  return {
    olderYear:
      currentYearIndex > 0 ? availableYears[currentYearIndex - 1] : null,
    newerYear:
      currentYearIndex >= 0 && currentYearIndex < availableYears.length - 1
        ? availableYears[currentYearIndex + 1]
        : null,
  }
}

function getCalendarCellLabel(day: ArchiveCalendarDay) {
  const date = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(day.date)

  if (!day.inCurrentMonth) {
    return `${date}, outside displayed month`
  }

  if (!day.group) {
    return `${date}, no archive case`
  }

  const firstItem = day.group.items[0]
  const caseLabel =
    day.group.items.length === 1 && firstItem
      ? firstItem.displayLabel
      : `${day.group.items.length} archive cases`
  const assignment =
    day.group.items.length === 1 && firstItem
      ? `${caseLabel}, ${getStatusLabel(firstItem)}`
      : `${caseLabel}, ${getGroupStatusSummary(day.group)}`

  return `${date}, ${assignment}`
}

export default function ArchiveTabPage({
  items,
  availableMonthKeys,
  selectedMonthKey,
  loading,
  error,
  onRetry,
  onSelectMonth,
  onOpenCase,
  onPlayToday,
  onContinueArchive,
  continuationItem,
  recommendationLoading = false,
  recommendationError = null,
  recommendationEnabled = false,
  recommendationExhausted = false,
  recommendationTemporarilyUnavailable = false,
  onRetryRecommendation = onRetry,
  statsReport = null,
  statsLoading = false,
  presentationV2 = true,
  globalItems = items,
  globalPending = false,
  globalError = false,
}: ArchiveTabPageProps) {
  const [localQuery, setLocalQuery] = useState('')
  const months = useMemo(
    () => getArchiveMonthsFromKeys(availableMonthKeys),
    [availableMonthKeys],
  )
  const years = useMemo(() => getArchiveYearsFromMonths(months), [months])
  const groups = useMemo(() => groupArchiveByDate(items), [items])
  const latestMonth = months[0] ?? null
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null)
  const [dateSheetOpen, setDateSheetOpen] = useState(false)
  const [whyOpen, setWhyOpen] = useState(false)
  const whyFocusRef = useRef<HTMLElement | null>(null)
  const closeWhy = () => {
    setWhyOpen(false)
    requestAnimationFrame(() => whyFocusRef.current?.focus())
  }
  useEffect(() => {
    if (!whyOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeWhy()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [whyOpen])
  const nextArchiveCase = continuationItem ?? null
  const query = localQuery.trim()
  const searchResults = useMemo(
    () => searchArchiveItems(globalItems, query),
    [globalItems, query],
  )
  const currentMonth =
    months.find((month) => month.key === selectedMonthKey) ?? latestMonth
  const calendar = currentMonth
    ? buildArchiveCalendarMonth(currentMonth, groups)
    : null
  const selectedGroup =
    selectedDateKey && !query ? groups.get(selectedDateKey) ?? null : null
  const selectedGroupItems = selectedGroup?.items ?? []
  const currentMonthIsLatest =
    Boolean(currentMonth && latestMonth && currentMonth.key === latestMonth.key)
  const olderMonth = currentMonth
    ? getAdjacentArchiveMonth(months, currentMonth.key, 'older')
    : null
  const newerMonth = currentMonth
    ? getAdjacentArchiveMonth(months, currentMonth.key, 'newer')
    : null
  const { olderYear, newerYear } = currentMonth
    ? getAdjacentArchiveYears(years, currentMonth.year)
    : { olderYear: null, newerYear: null }
  const currentMonthDatePrefix = currentMonth ? `${currentMonth.key}-` : null

  const changeArchiveYear = (year: number) => {
    if (!currentMonth) {
      return
    }

    const preferredMonth = getPreferredArchiveMonth(
      months,
      year,
      currentMonth.month,
    )
    if (!preferredMonth) {
      return
    }

    onSelectMonth(preferredMonth.key)
    setDateSheetOpen(false)
  }

  const selectArchiveDate = (dateKey: string) => {
    const group = groups.get(dateKey)
    if (!group) {
      return
    }

    setSelectedDateKey(dateKey)
    setDateSheetOpen(true)
  }

  useEffect(() => {
    if (!selectedDateKey && nextArchiveCase) {
      const nextDateKey = getArchiveDateKey(nextArchiveCase.releaseDate)
      if (nextDateKey && currentMonthDatePrefix && nextDateKey.startsWith(currentMonthDatePrefix)) {
        setSelectedDateKey(nextDateKey)
      }
    }
  }, [currentMonthDatePrefix, nextArchiveCase, selectedDateKey])

  useEffect(() => {
    if (
      selectedDateKey &&
      currentMonthDatePrefix &&
      !selectedDateKey.startsWith(currentMonthDatePrefix)
    ) {
      setSelectedDateKey(null)
      setDateSheetOpen(false)
    }
  }, [currentMonthDatePrefix, selectedDateKey])

  useEffect(() => {
    if (!dateSheetOpen) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDateSheetOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [dateSheetOpen])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const desktopQuery = window.matchMedia('(min-width: 640px)')
    const syncResponsiveSearchState = () => {
      if (!desktopQuery.matches) {
        setLocalQuery('')
      }
    }

    syncResponsiveSearchState()
    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', syncResponsiveSearchState)
      return () =>
        desktopQuery.removeEventListener('change', syncResponsiveSearchState)
    }

    const legacyDesktopQuery = desktopQuery as MediaQueryList & {
      addListener: (listener: () => void) => void
      removeListener: (listener: () => void) => void
    }
    legacyDesktopQuery.addListener(syncResponsiveSearchState)
    return () => legacyDesktopQuery.removeListener(syncResponsiveSearchState)
  }, [])

  const countsPending = globalPending || globalError
  const catchUpCount = globalItems.filter((item) => item.status !== 'completed').length
  const completedCount = globalItems.filter((item) => item.status === 'completed').length

  return (
    <section data-practice={presentationV2 || undefined} className="flex min-h-0 w-full flex-col overflow-hidden">
      <MobileArchiveHeader />

      <header className="hidden shrink-0 border-b border-white/[0.07] px-4 pb-3 pt-2 sm:block sm:px-5">
        <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]/70">
          Archive
        </p>
        <h1 className="mt-1 text-2xl font-black leading-tight text-[var(--wardle-color-mint)]">
          Catch up
        </h1>
        <p className="mt-1 text-sm font-semibold text-white/38">
          {countsPending ? '—' : catchUpCount} available · {countsPending ? '—' : completedCount} completed
        </p>

        <label className="mt-4 flex h-11 w-full min-w-0 max-w-full items-center gap-2 rounded-[13px] border border-white/[0.09] bg-white/[0.035] px-3 transition focus-within:border-[var(--wardle-color-teal)]/40 focus-within:ring-2 focus-within:ring-[rgba(0,180,166,0.18)]">
          <Search className="h-4 w-4 shrink-0 text-white/30" strokeWidth={2} />
          <span className="sr-only">Search archive</span>
          <input
            value={localQuery}
            onChange={(event) => {
              setLocalQuery(event.target.value)
              setDateSheetOpen(false)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setLocalQuery('')
                setDateSheetOpen(false)
              }
            }}
            placeholder="Search all months by case number or date"
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-white/78 outline-none placeholder:text-white/28"
          />
          {localQuery ? (
            <button
              type="button"
              onClick={() => {
                setLocalQuery('')
                setDateSheetOpen(false)
              }}
              aria-label="Clear search"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] text-white/34 transition hover:bg-white/[0.06] hover:text-white/62 focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.24)]"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : null}
        </label>
      </header>

      <div className="practiceScroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
        {presentationV2 && <div className="practiceTitle">
          <h1>Practice</h1>
          <p>Solve a fresh case at your own pace.</p>
        </div>}
        {!query && presentationV2 && (recommendationEnabled || recommendationLoading || Boolean(nextArchiveCase) || recommendationExhausted || recommendationTemporarilyUnavailable || Boolean(recommendationError)) ? (
          <div className="mb-4 grid gap-4">
            <ArchiveRecommendationCard
              item={nextArchiveCase}
              loading={recommendationLoading}
              error={recommendationError}
              enabled={recommendationEnabled}
              exhausted={recommendationExhausted}
              temporarilyUnavailable={recommendationTemporarilyUnavailable}
              onOpen={() => {
                if (nextArchiveCase) onContinueArchive(nextArchiveCase.dailyCaseId)
              }}
              onRetry={onRetryRecommendation}
              onBrowse={() => {
                document.getElementById('archive-calendar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
              onExplain={() => {
                whyFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
                setWhyOpen(true)
              }}
            />
            <ArchiveProgressStrip monthPending={countsPending} items={globalItems} statsReport={statsReport} statsLoading={statsLoading} monthLabel="all months" />
          </div>
        ) : null}
        {!query && !presentationV2 && (nextArchiveCase || (!countsPending && globalItems.length > 0)) ? (
          <div className="mb-4">
            <LegacyArchiveContinuation item={nextArchiveCase} onOpen={onContinueArchive} onPlayToday={onPlayToday} />
          </div>
        ) : null}
        {globalError && <p role="alert" className="mb-3 text-sm text-orange-200">Couldn’t update all months. <button type="button" className="underline" onClick={onRetry}>Retry</button></p>}
        {query ? (
          globalPending ? <p role="status">Searching all months…</p> :
          globalError && !searchResults.length ? null :
          <SearchResults items={searchResults} query={query} onOpenCase={onOpenCase} />
        ) : !currentMonth ? (
          <ArchiveEmptyState
            title={
              error
                ? 'Unable to load archive'
                : loading
                  ? 'Loading archive'
                  : currentMonth
                    ? 'No playable cases this month'
                    : 'No archive cases'
            }
            copy={
              error
                ? 'The archive could not be reached.'
                : loading
                  ? 'Fetching released Daily Cases.'
                  : currentMonth
                    ? 'Try another archive month or browse the available calendar.'
                    : 'No released Daily Cases are available yet.'
            }
            actionLabel={
              error
                ? 'Retry'
                : currentMonth && (olderMonth || newerMonth)
                  ? 'Explore other archive months'
                  : "Play today's case"
            }
            onAction={
              error
                ? onRetry
                : currentMonth && (olderMonth || newerMonth)
                  ? () => onSelectMonth((olderMonth ?? newerMonth)!.key)
                  : onPlayToday
            }
          />
        ) : (
          <div className="practiceBody grid min-w-0 gap-4 pb-6">
            {calendar ? (
              <div id="archive-calendar" aria-busy={loading} className="relative grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                {loading ? (
                  <span role="status" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-teal-400/40 motion-safe:animate-pulse">
                    <span className="sr-only">Updating calendar</span>
                  </span>
                ) : null}
                <MobileArchiveCalendar
                  calendar={calendar}
                  olderMonth={olderMonth}
                  newerMonth={newerMonth}
                  latestMonth={latestMonth}
                  olderYear={olderYear}
                  newerYear={newerYear}
                  currentMonthIsLatest={currentMonthIsLatest}
                  selectedDateKey={selectedDateKey}
                  onSelectOlderMonth={() => {
                    if (olderMonth) {
                      onSelectMonth(olderMonth.key)
                      setDateSheetOpen(false)
                    }
                  }}
                  onSelectNewerMonth={() => {
                    if (newerMonth) {
                      onSelectMonth(newerMonth.key)
                      setDateSheetOpen(false)
                    }
                  }}
                  onSelectLatestMonth={() => {
                    if (latestMonth) {
                      onSelectMonth(latestMonth.key)
                      setDateSheetOpen(false)
                    }
                  }}
                  onSelectYear={changeArchiveYear}
                  onSelectDate={selectArchiveDate}
                />

                <section className="monthPanel hidden min-w-0 max-w-full rounded-[18px] border border-white/[0.06] bg-white/[0.025] p-3 sm:block sm:p-4">
                  <ArchiveCalendarStepperNav
                    monthName={getMonthName(calendar.year, calendar.month)}
                    year={calendar.year}
                    canGoOlderMonth={Boolean(olderMonth)}
                    canGoNewerMonth={Boolean(newerMonth)}
                    olderYear={olderYear}
                    newerYear={newerYear}
                    showLatest={!currentMonthIsLatest && Boolean(latestMonth)}
                    className="mb-3 mx-auto max-w-[440px]"
                    onOlderMonth={() => {
                      if (olderMonth) {
                        onSelectMonth(olderMonth.key)
                        setDateSheetOpen(false)
                      }
                    }}
                    onNewerMonth={() => {
                      if (newerMonth) {
                        onSelectMonth(newerMonth.key)
                        setDateSheetOpen(false)
                      }
                    }}
                    onOlderYear={changeArchiveYear}
                    onNewerYear={changeArchiveYear}
                    onLatest={() => {
                      if (latestMonth) {
                        onSelectMonth(latestMonth.key)
                        setDateSheetOpen(false)
                      }
                    }}
                  />

                  <ArchiveCalendarLegend />

                  <div className="grid w-full min-w-0 grid-cols-7 gap-1">
                    {WEEKDAY_LABELS.map((label, index) => (
                      <div
                        key={`${label}-${index}`}
                        className="py-1 text-center font-brand-mono text-[10px] font-bold text-white/24"
                      >
                        {label}
                      </div>
                    ))}
                    {calendar.weeks.flat().map((day) => (
                      <CalendarCell
                        key={day.key}
                        day={day}
                        selected={selectedDateKey === day.key}
                        onSelectDate={selectArchiveDate}
                      />
                    ))}
                  </div>
                </section>

                <SelectedDateDetail
                  group={selectedGroup}
                  visibleItems={selectedGroupItems}
                  onOpenCase={onOpenCase}
                />
                <MobileDateDetailSheet
                  group={selectedGroup}
                  isOpen={dateSheetOpen}
                  onClose={() => setDateSheetOpen(false)}
                  onOpenCase={(dailyCaseId) => {
                    setDateSheetOpen(false)
                    onOpenCase(dailyCaseId)
                  }}
                />
              </div>
            ) : null}

            {error ? (
              <ArchiveEmptyState title="Unable to load archive" copy="This month could not be updated." actionLabel="Retry" onAction={onRetry} />
            ) : !loading && items.length === 0 ? (
              <ArchiveEmptyState
                title="No playable cases this month"
                copy="Try another archive month or browse the available calendar."
                actionLabel={olderMonth || newerMonth ? 'Explore other archive months' : "Play today's case"}
                onAction={olderMonth || newerMonth ? () => onSelectMonth((olderMonth ?? newerMonth)!.key) : onPlayToday}
              />
            ) : null}
            {presentationV2 && globalItems.length > 0 ? <ArchiveExploreCases items={globalItems} monthLabel="All months" onOpenCase={onOpenCase} /> : null}

            <div className="hidden sm:block">
              <ArchiveRewardNote />
            </div>
          </div>
        )}
      </div>
      <BottomSheet isOpen={whyOpen} onClose={closeWhy} ariaLabel="Why this case">
        <p className="text-sm leading-6 text-white/65">
          {nextArchiveCase?.status === 'in_progress'
            ? 'You have an unfinished case. Pick up where you left off.'
            : nextArchiveCase?.recommendationReason === 'progression'
              ? 'Continue with an available case you have not completed.'
              : nextArchiveCase?.recommendationReason === 'fallback'
                ? 'This case is available from the archive while your preferred recommendation is unavailable.'
                : 'This case was selected using your recent practice and the available case difficulty.'}
        </p>
      </BottomSheet>
    </section>
  )
}

function MobileArchiveHeader() {
  return (
    <header className="sticky top-0 z-20 flex min-w-0 items-center justify-between border-b border-white/[0.05] bg-[var(--wardle-color-charcoal)]/96 px-5 py-3 backdrop-blur sm:hidden">
      <WardleLogo size="sm" />
      <span className="font-brand-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--wardle-color-teal)]/50">
        Archive
      </span>
    </header>
  )
}

function LegacyArchiveContinuation({
  item,
  onOpen,
  onPlayToday,
}: {
  item: ArchiveContinuationCandidate | null
  onOpen: (dailyCaseId: string) => void
  onPlayToday?: () => void
}) {
  if (!item) {
    return (
      <section className="rounded-[18px] border border-[rgba(0,180,166,0.18)] bg-[rgba(0,180,166,0.055)] px-4 py-4">
        <p className="text-lg font-black text-[var(--wardle-color-mint)]">No more playable cases in the archive</p>
        <p className="mt-1 text-sm leading-6 text-white/42">Browse the calendar to review completed cases.</p>
        {onPlayToday ? <button type="button" onClick={onPlayToday} className="mt-3 rounded-[12px] border border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.11)] px-4 py-2.5 text-sm font-black text-[var(--wardle-color-teal)]">Play today's case</button> : null}
      </section>
    )
  }
  const inProgress = item.status === 'in_progress'
  return (
    <section className="rounded-[18px] border border-[rgba(244,162,97,0.24)] bg-[rgba(244,162,97,0.075)] px-4 py-4">
      <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--wardle-color-amber)]/78">Continue Archive</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black text-[var(--wardle-color-mint)]">{item.displayLabel}</h2><p className="mt-1 text-sm font-semibold text-white/46">{inProgress ? 'In progress' : item.releaseDate ? formatReleaseDate(item.releaseDate) : 'Ready to play'}</p></div>
        <button type="button" onClick={() => onOpen(item.dailyCaseId)} className="rounded-[13px] border border-[rgba(244,162,97,0.34)] bg-[rgba(244,162,97,0.12)] px-4 py-2.5 text-sm font-black text-[var(--wardle-color-amber)]">{inProgress ? 'Resume' : 'Play next'}</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{item.track && item.track !== 'DAILY' ? <TrackBadge track={item.track} /> : null}<DifficultyBadge difficulty={item.difficulty ?? ''} /></div>
    </section>
  )
}

function MobileArchiveCalendar({
  calendar,
  olderMonth,
  newerMonth,
  latestMonth,
  olderYear,
  newerYear,
  currentMonthIsLatest,
  selectedDateKey,
  onSelectOlderMonth,
  onSelectNewerMonth,
  onSelectLatestMonth,
  onSelectYear,
  onSelectDate,
}: {
  calendar: ArchiveMonth & { weeks: ArchiveCalendarDay[][] }
  olderMonth: ArchiveMonth | null
  newerMonth: ArchiveMonth | null
  latestMonth: ArchiveMonth | null
  olderYear: number | null
  newerYear: number | null
  currentMonthIsLatest: boolean
  selectedDateKey: string | null
  onSelectOlderMonth: () => void
  onSelectNewerMonth: () => void
  onSelectLatestMonth: () => void
  onSelectYear: (year: number) => void
  onSelectDate: (dateKey: string) => void
}) {
  return (
    <section className="monthPanel min-w-0 max-w-full sm:hidden">
      <ArchiveCalendarStepperNav
        monthName={getMonthName(calendar.year, calendar.month)}
        year={calendar.year}
        canGoOlderMonth={Boolean(olderMonth)}
        canGoNewerMonth={Boolean(newerMonth)}
        olderYear={olderYear}
        newerYear={newerYear}
        showLatest={!currentMonthIsLatest && Boolean(latestMonth)}
        onOlderMonth={onSelectOlderMonth}
        onNewerMonth={onSelectNewerMonth}
        onOlderYear={onSelectYear}
        onNewerYear={onSelectYear}
        onLatest={onSelectLatestMonth}
      />

      <MobileArchiveTileLegend />

      <div className="grid w-full min-w-0 grid-cols-7 gap-1.5">
        {WEEKDAY_LABELS.map((label, index) => (
          <div
            key={`${label}-${index}`}
            className="pb-2 pt-1 text-center font-brand-mono text-[10px] font-bold text-white/32"
          >
            {label}
          </div>
        ))}
        {calendar.weeks.flat().map((day) => (
          <MobileCalendarCell
            key={day.key}
            day={day}
            selected={selectedDateKey === day.key}
            onSelectDate={onSelectDate}
          />
        ))}
      </div>
    </section>
  )
}

function ArchiveCalendarStepperNav({
  monthName,
  year,
  canGoOlderMonth,
  canGoNewerMonth,
  olderYear,
  newerYear,
  showLatest,
  className = '',
  onOlderMonth,
  onNewerMonth,
  onOlderYear,
  onNewerYear,
  onLatest,
}: {
  monthName: string
  year: number
  canGoOlderMonth: boolean
  canGoNewerMonth: boolean
  olderYear: number | null
  newerYear: number | null
  showLatest: boolean
  className?: string
  onOlderMonth: () => void
  onNewerMonth: () => void
  onOlderYear: (year: number) => void
  onNewerYear: (year: number) => void
  onLatest: () => void
}) {
  return (
    <div className={`dateStepper mb-4 grid min-w-0 gap-2 ${className}`}>
      <div className="grid w-full min-w-0 grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] items-center gap-4">
        <div className="grid min-w-0 grid-cols-[38px_minmax(0,1fr)_38px] items-center">
          <button
            type="button"
            onClick={onOlderMonth}
            disabled={!canGoOlderMonth}
            aria-label="Previous archive month"
            className="flex h-10 w-10 items-center justify-center justify-self-start rounded-full text-[var(--wardle-color-teal)] transition hover:bg-white/[0.04] hover:text-[var(--wardle-color-mint)] focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.22)] disabled:cursor-default disabled:text-white/16 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
          </button>
          <span className="min-w-0 truncate text-center font-brand-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--wardle-color-mint)]">
            {monthName}
          </span>
          <button
            type="button"
            onClick={onNewerMonth}
            disabled={!canGoNewerMonth}
            aria-label="Next archive month"
            className="flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-[var(--wardle-color-teal)] transition hover:bg-white/[0.04] hover:text-[var(--wardle-color-mint)] focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.22)] disabled:cursor-default disabled:text-white/16 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="grid min-w-0 grid-cols-[34px_minmax(0,1fr)_34px] items-center">
          <button
            type="button"
            onClick={() => {
              if (olderYear) {
                onOlderYear(olderYear)
              }
            }}
            disabled={!olderYear}
            aria-label="Previous archive year"
            className="flex h-10 w-9 items-center justify-center justify-self-start rounded-full text-[var(--wardle-color-teal)] transition hover:bg-white/[0.04] hover:text-[var(--wardle-color-mint)] focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.22)] disabled:cursor-default disabled:text-white/16 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
          </button>
          <span className="min-w-0 truncate text-center font-brand-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white/56">
            {year}
          </span>
          <button
            type="button"
            onClick={() => {
              if (newerYear) {
                onNewerYear(newerYear)
              }
            }}
            disabled={!newerYear}
            aria-label="Next archive year"
            className="flex h-10 w-9 items-center justify-center justify-self-end rounded-full text-[var(--wardle-color-teal)] transition hover:bg-white/[0.04] hover:text-[var(--wardle-color-mint)] focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.22)] disabled:cursor-default disabled:text-white/16 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      {showLatest ? (
        <button
          type="button"
          onClick={onLatest}
          className="justify-self-center rounded-full px-3 py-1 font-brand-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white/36 transition hover:bg-white/[0.04] hover:text-white/62 focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.2)]"
        >
          Latest
        </button>
      ) : null}
    </div>
  )
}

function getArchiveCalendarTileState(day: ArchiveCalendarDay) {
  if (!day.inCurrentMonth || !day.group) {
    return 'empty' as const
  }

  if (day.group.items.some((item) => item.status === 'in_progress')) {
    return 'in_progress' as const
  }

  if (day.group.items.every((item) => item.status === 'completed')) {
    return 'completed' as const
  }

  return 'available' as const
}

function getArchiveCalendarTileStyle(
  state: ReturnType<typeof getArchiveCalendarTileState>,
  selected: boolean,
  inCurrentMonth: boolean,
) {
  const base = {
    borderRadius: '4px',
    outline: selected ? '2px solid var(--wardle-color-mint)' : undefined,
    outlineOffset: selected ? '2px' : undefined,
  }

  if (state === 'completed') {
    return {
      ...base,
      backgroundColor: 'var(--wardle-color-teal)',
      borderColor: 'var(--wardle-color-teal)',
      color: '#052322',
      boxShadow: '0 5px 16px rgba(0, 180, 166, 0.13)',
    }
  }

  if (state === 'in_progress') {
    return {
      ...base,
      backgroundColor: 'var(--wardle-color-amber)',
      borderColor: 'var(--wardle-color-amber)',
      color: '#3f2305',
      boxShadow: '0 5px 16px rgba(244, 162, 97, 0.12)',
    }
  }

  if (state === 'available') {
    return {
      ...base,
      backgroundColor: '#ffffff',
      borderColor: '#ffffff',
      color: '#071313',
      boxShadow: '0 5px 18px rgba(255, 255, 255, 0.10)',
    }
  }

  return {
    ...base,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    color: inCurrentMonth ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.10)',
    boxShadow: 'none',
  }
}

function MobileCalendarCell({
  day,
  selected,
  onSelectDate,
}: {
  day: ArchiveCalendarDay
  selected: boolean
  onSelectDate: (dateKey: string) => void
}) {
  const tileState = getArchiveCalendarTileState(day)
  const interactive = tileState !== 'empty'
  const assignmentCount = day.group?.items.length ?? 0
  const tileStyle = getArchiveCalendarTileStyle(tileState, selected, day.inCurrentMonth)

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onSelectDate(day.key)}
      aria-label={getCalendarCellLabel(day)}
      data-archive-tile-state={tileState}
      style={tileStyle}
      className={`group relative flex aspect-square min-h-[42px] min-w-0 items-center justify-center border text-center text-[15px] font-black leading-none transition-[transform,box-shadow,filter] duration-150 focus:outline-none disabled:cursor-default ${
        interactive
          ? 'hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[var(--wardle-color-mint)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071313]'
          : ''
      }`}
    >
      <span>{day.dayNumber}</span>

      {assignmentCount > 1 ? (
        <span
          style={{ borderRadius: '3px' }}
          className="absolute right-1 top-1 flex min-h-4 min-w-4 items-center justify-center bg-black/[0.14] px-1 font-brand-mono text-[8px] font-black leading-none text-current"
        >
          {assignmentCount}
        </span>
      ) : null}
    </button>
  )
}

function MobileArchiveTileLegend() {
  return (
    <div className="practiceKey mb-3 flex items-center justify-center gap-4 font-brand-mono text-[9px] font-bold uppercase tracking-[0.08em] text-white/42 sm:hidden">
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-[3px] border border-white bg-white"
          aria-hidden="true"
        />
        Play
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-[3px] border border-[var(--wardle-color-amber)] bg-[var(--wardle-color-amber)]"
          aria-hidden="true"
        />
        Resume
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-[3px] border border-[var(--wardle-color-teal)] bg-[var(--wardle-color-teal)]"
          aria-hidden="true"
        />
        Done
      </span>
    </div>
  )
}

function ArchiveCalendarLegend() {
  return (
    <div className="practiceKey mb-3 grid min-w-0 grid-cols-2 gap-1.5 text-[10px] font-bold text-white/46 sm:flex sm:flex-wrap sm:items-center">
      <CalendarLegendItem
        label="Ready to play"
        className="border-white bg-white"
      />
      <CalendarLegendItem
        label="In progress"
        className="border-[var(--wardle-color-amber)] bg-[var(--wardle-color-amber)]"
      />
      <CalendarLegendItem
        label="Completed"
        className="border-[var(--wardle-color-teal)] bg-[var(--wardle-color-teal)]"
      />
    </div>
  )
}

function CalendarLegendItem({
  label,
  className,
}: {
  label: string
  className: string
}) {
  return (
    <div className="inline-flex min-w-0 items-center gap-1.5">
      <span className={`h-3 w-3 shrink-0 rounded-[4px] border ${className}`} />
      <span className="min-w-0 truncate">{label}</span>
    </div>
  )
}

function CalendarCell({
  day,
  selected,
  onSelectDate,
}: {
  day: ArchiveCalendarDay
  selected: boolean
  onSelectDate: (dateKey: string) => void
}) {
  const tileState = getArchiveCalendarTileState(day)
  const interactive = tileState !== 'empty'
  const assignmentCount = day.group?.items.length ?? 0
  const tileStyle = getArchiveCalendarTileStyle(tileState, selected, day.inCurrentMonth)

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onSelectDate(day.key)}
      aria-label={getCalendarCellLabel(day)}
      data-archive-tile-state={tileState}
      style={tileStyle}
      className={`relative flex aspect-square min-h-8 min-w-0 items-center justify-center border text-center text-sm font-black transition-[transform,box-shadow,filter] duration-150 focus:outline-none disabled:cursor-default sm:min-h-[40px] ${
        interactive
          ? 'hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[var(--wardle-color-mint)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071313]'
          : ''
      }`}
    >
      <span>{day.dayNumber}</span>
      {assignmentCount > 1 ? (
        <span
          style={{ borderRadius: '3px' }}
          className="absolute right-1.5 top-1.5 flex min-h-4 min-w-4 items-center justify-center bg-black/[0.14] px-1 font-brand-mono text-[8px] font-black leading-none text-current"
        >
          {assignmentCount}
        </span>
      ) : null}
    </button>
  )
}

function SelectedDateDetail({
  group,
  visibleItems,
  onOpenCase,
}: {
  group: ArchiveDateGroup | null
  visibleItems: DailyCaseArchiveItem[]
  onOpenCase: (dailyCaseId: string) => void
}) {
  if (!group || visibleItems.length === 0) {
    return null
  }

  return (
    <section className="hidden min-w-0 max-w-full rounded-[18px] border border-white/[0.06] bg-white/[0.025] px-4 py-4 sm:block">
      <ArchiveDateAssignments
        group={group}
        items={visibleItems}
        onOpenCase={onOpenCase}
      />
    </section>
  )
}

function MobileDateDetailSheet({
  group,
  isOpen,
  onClose,
  onOpenCase,
}: {
  group: ArchiveDateGroup | null
  isOpen: boolean
  onClose: () => void
  onOpenCase: (dailyCaseId: string) => void
}) {
  if (!group) {
    return null
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={`${getDateTitle(group.dateKey)} archive cases`}
      className="sm:hidden"
    >
      <div className="min-w-0 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <MobileArchiveSheetHeader group={group} onClose={onClose} />
        <MobileArchiveAssignmentList
          items={group.items}
          onOpenCase={onOpenCase}
        />
      </div>
    </BottomSheet>
  )
}

function MobileArchiveSheetHeader({
  group,
  onClose,
}: {
  group: ArchiveDateGroup
  onClose: () => void
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-4 pb-3 pt-1">
      <div className="min-w-0 pt-1">
        <h2 className="font-brand-mono text-[11px] font-bold uppercase tracking-[0.17em] text-[var(--wardle-color-mint)]">
          {formatMobileSheetDate(group.dateKey)}
        </h2>
        {group.items.length > 1 ? (
          <p className="mt-1.5 text-sm font-semibold text-white/38">
            {group.items.length} cases
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close date detail"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.075] bg-white/[0.025] text-white/44 transition hover:bg-white/[0.055] hover:text-white/72 focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.24)]"
      >
        <X className="h-4 w-4" strokeWidth={2} />
      </button>
    </div>
  )
}

function MobileArchiveAssignmentList({
  items,
  onOpenCase,
}: {
  items: DailyCaseArchiveItem[]
  onOpenCase: (dailyCaseId: string) => void
}) {
  return (
    <div className="min-w-0 divide-y divide-white/[0.065]">
      {items.map((item) => (
        <MobileArchiveAssignmentRow
          key={item.dailyCaseId}
          item={item}
          onOpenCase={onOpenCase}
        />
      ))}
    </div>
  )
}

function MobileArchiveAssignmentRow({
  item,
  onOpenCase,
}: {
  item: DailyCaseArchiveItem
  onOpenCase: (dailyCaseId: string) => void
}) {
  const completed = item.status === 'completed'
  const inProgress = item.status === 'in_progress'
  const metadata = getMobileArchiveMetadata(item)
  const action = getMobileArchiveAction(item)
  const LeadingIcon = completed
    ? Check
    : inProgress || item.track === 'PRACTICE'
      ? Clock3
      : item.track === 'PREMIUM'
        ? Sparkles
        : BarChart3
  const iconTone = completed
    ? 'border-white/[0.07] bg-white/[0.025] text-white/34'
    : inProgress
      ? 'border-[rgba(244,162,97,0.25)] bg-[rgba(244,162,97,0.08)] text-[var(--wardle-color-amber)]'
      : 'border-[rgba(0,180,166,0.22)] bg-[rgba(0,180,166,0.07)] text-[var(--wardle-color-teal)]'
  const actionTone = completed
    ? 'text-white/42'
    : inProgress
      ? 'text-[var(--wardle-color-amber)]'
      : 'text-[var(--wardle-color-teal)]'

  return (
    <button
      type="button"
      onClick={() => onOpenCase(item.dailyCaseId)}
      aria-label={`${item.displayLabel}, ${metadata}, ${action} case`}
      className={`group flex min-h-[76px] w-full min-w-0 items-center gap-3 py-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(0,180,166,0.32)] ${
        completed ? 'opacity-70' : ''
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${iconTone}`}
        aria-hidden="true"
      >
        <LeadingIcon className="h-5 w-5" strokeWidth={1.9} />
      </span>

      <span className="min-w-0 flex-1">
        <span
          className={`block min-w-0 truncate text-[16px] font-black leading-5 ${
            completed ? 'text-white/52' : 'text-[var(--wardle-color-mint)]'
          }`}
        >
          {item.displayLabel}
        </span>
        <span
          className={`mt-1 block min-w-0 truncate text-[12px] font-semibold ${
            inProgress
              ? 'text-[var(--wardle-color-amber)]/72'
              : completed
                ? 'text-white/28'
                : 'text-white/38'
          }`}
        >
          {metadata}
        </span>
      </span>

      <span
        className={`flex shrink-0 items-center gap-1 text-sm font-black ${actionTone}`}
        aria-hidden="true"
      >
        {action}
        <ChevronRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          strokeWidth={2}
        />
      </span>
    </button>
  )
}

function ArchiveDateAssignments({
  group,
  items,
  onOpenCase,
}: {
  group: ArchiveDateGroup
  items: DailyCaseArchiveItem[]
  onOpenCase: (dailyCaseId: string) => void
}) {
  return (
    <>
      <ArchiveDateAssignmentsHeader group={group} />
      <ArchiveDateAssignmentsBody items={items} onOpenCase={onOpenCase} />
    </>
  )
}

function ArchiveDateAssignmentsHeader({ group }: { group: ArchiveDateGroup }) {
  return (
    <div className="min-w-0">
      <h2 className="font-brand-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--wardle-color-mint)]">
        {getDateTitle(group.dateKey)}
      </h2>
      <p className="mt-1 text-xs font-semibold text-white/38">
        {getGroupStatusSummary(group)}
      </p>
    </div>
  )
}

function ArchiveDateAssignmentsBody({
  items,
  onOpenCase,
}: {
  items: DailyCaseArchiveItem[]
  onOpenCase: (dailyCaseId: string) => void
}) {
  return (
    <div className="mt-3 grid min-w-0 gap-2">
      {items.map((item) => (
        <ArchiveCaseRow
          key={item.dailyCaseId}
          item={item}
          onOpenCase={onOpenCase}
        />
      ))}
    </div>
  )
}

function SearchResults({
  items,
  query,
  onOpenCase,
}: {
  items: DailyCaseArchiveItem[]
  query: string
  onOpenCase: (dailyCaseId: string) => void
}) {
  if (items.length === 0) {
    return (
      <ArchiveEmptyState
        title="No matching cases"
        copy="Try another case number or date."
      />
    )
  }

  return (
    <section className="grid min-w-0 gap-2 pb-6">
      <p className="min-w-0 break-words font-brand-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">
        Search results for {query}
      </p>
      {items.map((item) => (
        <ArchiveCaseRow
          key={item.dailyCaseId}
          item={item}
          onOpenCase={onOpenCase}
        />
      ))}
    </section>
  )
}

function ArchiveCaseRow({
  item,
  onOpenCase,
}: {
  item: DailyCaseArchiveItem
  onOpenCase: (dailyCaseId: string) => void
}) {
  const completed = item.status === 'completed'
  const inProgress = item.status === 'in_progress'

  return (
    <article
      className={`grid min-w-0 max-w-full gap-3 overflow-hidden rounded-[14px] border px-3.5 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${
        completed
          ? 'border-white/[0.045] bg-white/[0.018]'
          : inProgress
            ? 'border-[rgba(244,162,97,0.18)] bg-white/[0.025]'
            : 'border-white/[0.07] bg-white/[0.028]'
      }`}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          {completed ? (
            <span className="shrink-0 text-sm font-black text-[var(--wardle-color-teal)]">
              ok
            </span>
          ) : null}
          <h3
            className={`min-w-0 truncate text-[15px] font-black leading-5 ${
              completed ? 'text-white/54' : 'text-[var(--wardle-color-mint)]'
            }`}
          >
            {item.displayLabel}
          </h3>
        </div>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-white/36">
          {formatReleaseDate(item.releaseDate)} · {getStatusLabel(item)}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {item.track !== 'DAILY' ? <TrackBadge track={item.track} /> : null}
          <DifficultyBadge difficulty={item.difficulty} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpenCase(item.dailyCaseId)}
        className={`h-10 w-full min-w-0 rounded-[12px] border px-4 text-sm font-black transition focus:outline-none focus:ring-2 active:scale-[0.99] sm:w-auto sm:shrink-0 ${
          completed
            ? 'border-white/[0.07] bg-white/[0.025] text-white/46 hover:bg-white/[0.05] hover:text-white/68 focus:ring-white/[0.12]'
            : inProgress
              ? 'border-[rgba(244,162,97,0.28)] bg-[rgba(244,162,97,0.1)] text-[var(--wardle-color-amber)] hover:bg-[rgba(244,162,97,0.15)] focus:ring-[rgba(244,162,97,0.3)]'
              : 'border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.1)] text-[var(--wardle-color-teal)] hover:bg-[rgba(0,180,166,0.16)] focus:ring-[rgba(0,180,166,0.28)]'
        }`}
      >
        {getActionLabel(item)}
      </button>
    </article>
  )
}

function ArchiveRewardNote() {
  return (
    <aside className="min-w-0 max-w-full rounded-[13px] border border-white/[0.055] bg-white/[0.02] px-3.5 py-3 text-sm leading-6 text-white/42">
      <span className="font-bold text-white/58">Archive cases earn XP.</span>{' '}
      Daily streaks and rankings stay with today's case.
    </aside>
  )
}

function ArchiveEmptyState({
  title,
  copy,
  actionLabel,
  onAction,
}: {
  title: string
  copy: string
  actionLabel?: string | null
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-[14px] border border-white/[0.07] bg-white/[0.025] px-6 text-center">
      <p className="text-base font-black text-[var(--wardle-color-mint)]">
        {title}
      </p>
      <p className="mt-2 max-w-sm text-sm leading-6 text-white/42">{copy}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 h-11 rounded-[13px] border border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.11)] px-5 text-sm font-black text-[var(--wardle-color-teal)] transition hover:bg-[rgba(0,180,166,0.17)] focus:outline-none focus:ring-2 focus:ring-[rgba(0,180,166,0.28)]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}
