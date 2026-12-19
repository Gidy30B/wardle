import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowRight,
  Brain,
  CalendarDays,
  ChevronRight,
  Crosshair,
  Grid2X2,
  HeartPulse,
  LayoutGrid,
  ScanSearch,
  Stethoscope,
  X,
  Wind,
  Eye,
  Baby,
  Dna,
  Timer,
  Target,
  Layers,
} from 'lucide-react'
import { SettingsShell } from '../components/SettingsShell'
import { SettingsBackHeader } from '../components/SettingsBackHeader'
import { StatsSettingsScreen } from '../screens/StatsSettingsScreen'
import { DiagnosisRecallSurface } from '../../learn/recall/components'
import {
  buildAdaptiveRecallQueue,
  createEmptyLearnReviewState,
  getCaseSpecialty,
  getDueReviewCases,
  readLearnReviewState,
  writeLearnReviewState,
} from '../../learn/domain/learnDomain'
import { useLearnLibrary } from '../../../useLearnLibrary'
import {
  accuracy,
  attempts,
  calendar,
  difficulty,
  duration,
  wardleRank,
  group,
  history,
  percent,
  priority,
  ratio,
  recall,
  solved,
  time,
  validAttempts,
  type Entry,
  type Group,
} from './model'
import { Activity, Toggle, Trend } from './Charts'
import badge from './progression.svg'
import './insights.css'

type Props = ComponentProps<typeof StatsSettingsScreen>
const sections = ['Overview', 'Specialties', 'Efficiency', 'Exposure', 'Retention', 'Activity']
const icons = [LayoutGrid, Stethoscope, ScanSearch, Grid2X2, Brain, CalendarDays]
const palette = ['#fb9296', '#b6a2ff', '#54c9ff', '#ffb76d', '#6dd9c0', '#ef96d7', '#9babff']
function specialty(x: Entry) {
  const d = x.case.diagnosis
  if (!x.case.specialty?.trim() && !(typeof d === 'object' && d?.specialty?.trim()))
    return 'Unclassified'
  return getCaseSpecialty(x).label
}
function symbol(name: string) {
  if (/cardio/i.test(name)) return HeartPulse
  if (/neuro|psych/i.test(name)) return Brain
  if (/pulm|respir/i.test(name)) return Wind
  if (/ophthal/i.test(name)) return Eye
  if (/paed|pediat/i.test(name)) return Baby
  if (/endocr/i.test(name)) return Dna
  return Stethoscope
}
function Meter({ value, color }: { value: number; color?: string }) {
  return (
    <span className="meter">
      <i style={{ width: value + '%', background: color }} />
    </span>
  )
}
function Sheet({
  heading,
  close,
  children,
}: {
  heading: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="insights-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="panel">
        <div className="spread">
          <h2 id="insights-title">{heading}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function useToday() {
  const [now, set] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => set(new Date())
    const timer = setTimeout(
      refresh,
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - Date.now() + 100,
    )
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [now])
  return now
}
export function LearningStats(props: Props) {
  const { library, loading, error, refetch } = useLearnLibrary()
  const [tab, setTab] = useState(0),
    [weeks, setWeeks] = useState(8),
    [sort, order] = useState(0),
    [share, showShare] = useState(0)
  const [lifetime, setLifetime] = useState(false)
  const [sheet, open] = useState<{ name: string; rows?: Entry[] } | null>(null)
  const [queue, setQueue] = useState<Entry[]>([]),
    [index, setIndex] = useState(0)
  const [stored, update] = useState(() => readLearnReviewState())
  const tabBarRef = useRef<HTMLElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [tabEdges, setTabEdges] = useState({ left: false, right: false })
  const now = useToday()
  const updateTabEdges = () => {
    const element = tabBarRef.current
    if (!element) return
    setTabEdges({
      left: element.scrollLeft > 1,
      right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
    })
  }
  useEffect(() => {
    const element = tabBarRef.current
    if (!element) return
    const selected = tabRefs.current[tab]
    if (selected) {
      const left = selected.offsetLeft - element.scrollLeft
      const right = left + selected.offsetWidth
      if (left < 0) element.scrollBy({ left, behavior: 'smooth' })
      else if (right > element.clientWidth) {
        element.scrollBy({ left: right - element.clientWidth, behavior: 'smooth' })
      }
    }
    updateTabEdges()
  }, [tab])
  useEffect(() => {
    updateTabEdges()
    const element = tabBarRef.current
    if (!element) return
    const onResize = () => updateTabEdges()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const all = useMemo(() => history(library?.cases ?? []), [library])
  const reviews = useMemo(
    () =>
      Object.fromEntries(
        all.filter((x) => stored[x.sessionId]).map((x) => [x.sessionId, stored[x.sessionId]]),
      ),
    [all, stored],
  )
  const range = useMemo(() => calendar(all, weeks, now), [all, weeks, now])
  const rows = range.items
  const groups = useMemo(() => group(rows, specialty), [rows])
  const focus = priority(groups)
  const least = groups.filter((g) => g.name !== 'Unclassified').at(-1)
  const due = useMemo(
    () => buildAdaptiveRecallQueue(getDueReviewCases(all, reviews), reviews),
    [all, reviews, now],
  )
  const stats = useMemo(() => recall(all, reviews), [all, reviews])
  const progress = props.statsReport?.progress
  const close = () => open(null)
  function inspect(name: string, rows: Entry[]) {
    open({ name, rows })
  }
  function start(items: Entry[]) {
    if (!items.length) return
    close()
    setIndex(0)
    setQueue(items)
  }
  const item = queue[index]
  const next = focus?.items.filter((x) => !x.playerResult.solved) ?? []
  const go = (n: number) => {
    close()
    setTab(n)
  }
  if (lifetime) return <StatsSettingsScreen {...props} onBack={() => setLifetime(false)} />
  const link = (text: string, action: () => void) => (
    <button className="inlineLink" onClick={action}>
      {text}
      <ChevronRight />
    </button>
  )
  const heading = (text: string, action?: ReactNode) => (
    <div className="spread">
      <h2>{text}</h2>
      {action}
    </div>
  )
  const primary = (text: string, items: Entry[]) => (
    <button className="primary" onClick={() => start(items)} disabled={!items.length}>
      {text}
      <ArrowRight />
    </button>
  )
  function list(groups: Group[]) {
    return groups.map((g, i) => {
      const Icon = symbol(g.name)
      const color = palette[i % palette.length]
      return (
        <button key={g.name} className="line" onClick={() => inspect(g.name, g.items)}>
          <span className="symbol" style={{ color, background: color + '17' }}>
            <Icon />
          </span>
          <span className="grow">
            <span className="spread">
              <b>{g.name}</b>
              <small>{g.items.length} cases</small>
            </span>
            <Meter value={g.score} color={color} />
          </span>
          <b>{percent(g.score)}</b>
          <ChevronRight />
        </button>
      )
    })
  }
  const priorityPanel = (
    <section className="panel focusBox">
      <div className="spread">
        <span className="eyebrow warm">
          <Crosshair />
          Your next focus
        </span>
        {link('Priorities', () => open({ name: 'Learning priorities' }))}
      </div>
      {focus ? (
        <>
          <h2>{focus.name}</h2>
          <p>
            You missed {next.length} of {focus.items.length} cases in this specialty. Start with the
            ones you missed.
          </p>
          {primary('Review missed cases', next)}
          {link('See my results', () => inspect(focus.name, focus.items))}
        </>
      ) : due.length ? (
        <>
          <h2>Recall practice</h2>
          <p>{due.length} cases are ready for a first review or a scheduled repeat.</p>
          {primary('Start review', due)}
        </>
      ) : (
        <>
          <h2>{rows.length ? 'Keep practising' : 'No recent cases'}</h2>
          <p>
            Complete more cases in Play or select a longer period. A specialty needs five results before
            we suggest it for review.
          </p>
          {link('See exposure', () => go(3))}
        </>
      )}
    </section>
  )
  const recallPanel = (
    <section className="panel">
      {heading('Recall accuracy', tab !== 4 ? link('Retention', () => go(4)) : null)}
      <div className="horizontal">
        <div
          className="ring"
          style={{
            background:
              'conic-gradient(#2adcc6 ' + (ratio(stats.correct, stats.total) ?? 0) + '%,#ffffff12 0)',
          }}
        >
          <b>{percent(ratio(stats.correct, stats.total))}</b>
        </div>
        <div>
          <h3>{due.length} ready to review</h3>
          <p>
            {stats.correct} correct in {stats.total} attempts on this device.
          </p>
          {due.length > 0 && link('Start review', () => start(due))}
        </div>
      </div>
    </section>
  )
  const detail = sheet?.rows
  const attemptsOnWins = solved(rows).filter(validAttempts)
  const buckets = group(attemptsOnWins, (x) => String(x.playerResult.attemptsUsed))
  const rank = wardleRank(progress?.rank)
  const rankProfile = (
    <div className="profile">
      <div className="rankShield" aria-hidden="true">
        <img src={badge} alt="" />
        <b>{progress?.level ?? 'W'}</b>
      </div>
      <div className="grow">
        <div className="eyebrow">Wardle rank</div>
        <h2>{rank ?? (props.loading ? 'Loading rank…' : 'Rank unavailable')}</h2>
        {progress && (
          <div className="rankFacts">
            {progress.level != null && <span>Level {progress.level}</span>}
            {progress.xpTotal != null && <span>{progress.xpTotal.toLocaleString()} total XP</span>}
          </div>
        )}
        {progress?.currentLevelXp != null && (
          <small>{progress.currentLevelXp.toLocaleString()} XP this level</small>
        )}
        {!rank && !props.loading && !props.error && link('Refresh rank', props.onRetry)}
      </div>
    </div>
  )
  const total = props.statsReport?.totals.casesCompleted
  return (
    <SettingsShell>
      <SettingsBackHeader title="Learning & Stats" onBack={props.onBack} />
      <div className="wardleInsights">
        <div className="spread tools">
          {link('Lifetime report', () => setLifetime(true))}
          {tab !== 4 && (
            <select
              aria-label="Practice history period"
              value={weeks}
              onChange={(e) => setWeeks(+e.target.value)}
            >
              {[4, 8, 12].map((n) => (
                <option key={n} value={n}>
                  Last {n} weeks
                </option>
              ))}
            </select>
          )}
        </div>
        <nav
          ref={tabBarRef}
          aria-label="Learning stats sections"
          data-fade-left={tabEdges.left || undefined}
          data-fade-right={tabEdges.right || undefined}
          onScroll={updateTabEdges}
        >
          {sections.map((s, i) => {
            const Icon = icons[i]
            return (
              <button
                key={s}
                ref={(element) => {
                  tabRefs.current[i] = element
                }}
                aria-pressed={tab === i}
                onClick={() => {
                  go(i)
                }}
              >
                <Icon />
                {s}
              </button>
            )
          })}
        </nav>
        {(error || props.error) && (
          <div className="panel" role="alert">
            Some results couldn’t be refreshed.{' '}
            {link('Retry', () => {
              props.onRetry()
              void refetch()
            })}
          </div>
        )}
        {tab === 0 && !all.length && <section className="panel hero">{rankProfile}</section>}
        {loading && !library ? (
          <p role="status">Loading your learning history…</p>
        ) : !all.length ? (
          <section className="panel">
            <h2>{error ? 'History unavailable' : 'Your practice history starts here'}</h2>
            <p>
              Completed cases from Learn power these charts. Your lifetime report is available
              separately.
            </p>
          </section>
        ) : (
          <>
            {total != null && total > all.length && (
              <p>
                Charts cover {all.length} sessions available in Learn. Your lifetime report has {total}{' '}
                completed cases.
              </p>
            )}
            <div className="matrix" key={tab + '-' + weeks}>
              {tab === 0 && (
                <>
                  <section className="panel hero">
                    {rankProfile}
                    <div className="metrics">
                      {[
                        rows.length,
                        percent(accuracy(rows)),
                        attempts(rows)?.toFixed(1) ?? '—',
                        time(duration(rows)),
                      ].map((v, i) => {
                        const Icon = [Layers, Target, ScanSearch, Timer][i]
                        return (
                          <button key={i} onClick={() => go([5, 1, 2, 2][i])}>
                            <small>
                              <Icon />
                              {['Cases', 'Accuracy', 'Attempts', 'Avg time'][i]}
                            </small>
                            <b>{v}</b>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                  {priorityPanel}
                  <Trend range={range} inspect={inspect} />
                  <section className="panel">
                    {heading(
                      'Specialty accuracy',
                      link('View all', () => go(1)),
                    )}
                    {list(groups.slice(0, 5))}
                    {!rows.length && <p>No cases in this period.</p>}
                  </section>
                  <Activity range={range} inspect={inspect} />
                  {recallPanel}
                </>
              )}
              {tab !== 0 && tab !== 4 && !rows.length ? (
                <section className="panel wide">
                  No completed cases in this period. Try a longer range.
                </section>
              ) : null}
              {tab === 1 && rows.length > 0 && (
                <>
                  <section className="panel">
                    <h2>Results by specialty</h2>
                    <Toggle labels={['Most played', 'Highest', 'Lowest']} index={sort} change={order} />
                    {list(
                      sort
                        ? [...groups].sort((a, b) => (a.score - b.score) * (sort === 1 ? -1 : 1))
                        : groups,
                    )}
                  </section>
                  <div className="stack">
                    {priorityPanel}
                    <section className="panel">
                      <h2>Practice balance</h2>
                      <p>
                        Compare your coverage across {groups.length} specialty groups. Small samples can
                        shift accuracy sharply.
                      </p>
                      {link('Exposure map', () => go(3))}
                    </section>
                  </div>
                </>
              )}
              {tab === 2 && rows.length > 0 && (
                <>
                  <section className="panel">
                    <h2>When did you solve the case?</h2>
                    <p>Attempts on {attemptsOnWins.length} solved cases. Select a bar for the cases.</p>
                    {attemptsOnWins.length ? (
                      <div className="bars">
                        {Array.from(
                          { length: Math.max(6, ...buckets.map((g) => Math.min(7, +g.name))) },
                          (_, i) => {
                            const a = attemptsOnWins.filter(
                              (x) => Math.min(7, x.playerResult.attemptsUsed) === i + 1,
                            )
                            const label = i === 6 ? '7+' : String(i + 1)
                            return (
                              <button
                                key={i}
                                disabled={!a.length}
                                onClick={() => inspect('Attempt ' + label, a)}
                              >
                                <b>{a.length}</b>
                                <i
                                  style={{
                                    height: Math.max(
                                      2,
                                      (120 * a.length) /
                                        Math.max(1, ...buckets.map((b) => b.items.length), a.length),
                                    ),
                                  }}
                                />
                                {label}
                              </button>
                            )
                          },
                        )}
                      </div>
                    ) : (
                      <p>No solved attempts recorded.</p>
                    )}
                    <div className="spread">
                      <small>By attempt 3</small>
                      <strong>
                        {percent(
                          ratio(
                            attemptsOnWins.filter((x) => x.playerResult.attemptsUsed <= 3).length,
                            attemptsOnWins.length,
                          ),
                        )}
                      </strong>
                    </div>
                    <p>
                      Attempt count approximates clue use. Reading fewer clues alone isn’t evidence of
                      better reasoning.
                    </p>
                  </section>
                  <section className="panel">
                    <h2>Difficulty breakdown</h2>
                    {list(
                      group(
                        rows,
                        (x) =>
                          ({ easy: 'Easy', medium: 'Moderate', hard: 'Difficult' })[difficulty(x)] ??
                          difficulty(x),
                      ),
                    )}
                  </section>
                  <div className="wide">
                    <Trend range={range} inspect={inspect} initial={1} />
                  </div>
                </>
              )}
              {tab === 3 && rows.length > 0 && (
                <section className="panel wide">
                  {heading('Clinical exposure map')}
                  <Toggle labels={['Cases', 'Share']} index={share} change={showShare} />
                  <p>Colour reflects practice volume. Accuracy is shown separately.</p>
                  <div className="tiles">
                    {groups.map((g) => (
                      <button
                        key={g.name}
                        style={{
                          background:
                            'rgba(0,180,166,' +
                            (0.05 + (0.27 * g.items.length) / groups[0].items.length) +
                            ')',
                        }}
                        onClick={() => inspect(g.name, g.items)}
                      >
                        {g.name}
                        <strong>
                          {share
                            ? percent(ratio(g.items.length, rows.length))
                            : g.items.length + ' cases'}
                        </strong>
                        <small>
                          {g.items.length < 5 ? 'Limited exposure' : percent(g.score) + ' accuracy'}
                        </small>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {tab === 4 && (
                <>
                  <section className="panel">
                    <h2>Review queue</h2>
                    <p>
                      Includes first reviews and scheduled repeats. Based on all available sessions on
                      this device.
                    </p>
                    {due.length ? (
                      primary('Review ' + due.length + ' cases', due)
                    ) : (
                      <p>All caught up.</p>
                    )}
                    {due.slice(0, 10).map((x) => (
                      <button className="line" key={x.sessionId} onClick={() => start([x])}>
                        {specialty(x)}
                        <strong>{reviews[x.sessionId]?.lastReviewedAt ? 'Due' : 'First review'}</strong>
                        <ChevronRight />
                      </button>
                    ))}
                  </section>
                  <div className="stack">
                    {recallPanel}
                    <section className="panel">
                      <h2>Latest confidence</h2>
                      <div className="tiles">
                        {Object.entries(stats.confidence).map(([label, count]) => (
                          <div key={label}>
                            {label}
                            <strong>{count}</strong>
                          </div>
                        ))}
                      </div>
                      <p>
                        {stats.reviewed} cases reviewed. {stats.recovered} initially missed cases were
                        answered correctly on the latest recall.
                      </p>
                    </section>
                  </div>
                </>
              )}
              {tab === 5 && rows.length > 0 && (
                <>
                  <Activity range={range} inspect={inspect} />
                  <section className="panel">
                    <h2>Lifetime activity</h2>
                    {[
                      ['Current streak', props.currentStreak ?? progress?.currentStreak],
                      ['Best streak', props.bestStreak ?? progress?.bestStreak],
                      ['Total XP', progress?.xpTotal ?? props.xpTotal],
                      ['Rank', rank],
                    ].map(([label, v]) => (
                      <div className="line" key={label}>
                        {label}
                        <strong>{v ?? '—'}</strong>
                      </div>
                    ))}
                  </section>
                  <section className="panel wide">
                    <h2>Weekly results</h2>
                    {[...range.periods].reverse().map((w) => (
                      <button
                        disabled={!w.items.length}
                        key={w.end.toISOString()}
                        className="line"
                        onClick={() => inspect(w.end.toLocaleDateString(), w.items)}
                      >
                        To {w.end.toLocaleDateString()}
                        <strong>
                          {w.items.length} cases · {percent(accuracy(w.items))}
                        </strong>
                        <ChevronRight />
                      </button>
                    ))}
                  </section>
                </>
              )}
            </div>
            <p>
              Practice results reflect your available Learn history. Recall uses all available weeks.
              Dates use your device time zone.
            </p>
          </>
        )}
        {sheet && (
          <Sheet heading={sheet.name} close={close}>
            {detail ? (
              <>
                <p>
                  {solved(detail).length} of {detail.length} solved · {percent(accuracy(detail))}{' '}
                  accuracy · {time(duration(detail))} average time
                </p>
                {detail.some((x) => !x.playerResult.solved) &&
                  primary(
                    'Review missed cases',
                    detail.filter((x) => !x.playerResult.solved),
                  )}
                {detail.map((x) => (
                  <button className="line" key={x.sessionId} onClick={() => start([x])}>
                    <span className="grow">
                      {specialty(x)}
                      <small>
                        {new Date(x.completedAt).toLocaleDateString()} · {difficulty(x)} ·{' '}
                        {time(x.playerResult.timeSecs)}
                      </small>
                    </span>
                    {x.playerResult.solved ? 'Solved' : 'Missed'}
                    <ChevronRight />
                  </button>
                ))}
              </>
            ) : (
              <>
                {focus && (
                  <button className="line" onClick={() => inspect(focus.name, focus.items)}>
                    Review {focus.name} · {percent(focus.score)}
                    <ChevronRight />
                  </button>
                )}
                <p>
                  We suggest the specialty with the lowest solve rate among those with five or more
                  completed cases and at least one miss.
                </p>
                {least &&
                  link('Explore ' + least.name + ' · ' + least.items.length + ' cases', () =>
                    inspect(least.name, least.items),
                  )}
                {link('Recall queue · ' + due.length + ' ready', () => go(4))}
                {link('Lifetime weak areas', () => {
                  close()
                  setLifetime(true)
                })}
              </>
            )}
          </Sheet>
        )}
      </div>
      {item &&
        createPortal(
          <div className="fixed inset-0 z-[2147483647] flex h-[100dvh] flex-col bg-[var(--wardle-color-charcoal)]">
            <DiagnosisRecallSurface
              key={item.sessionId}
              item={item}
              allCases={queue}
              queueIndex={index}
              queueSize={queue.length}
              reviewStateByCaseKey={reviews}
              reviewState={reviews[item.sessionId] ?? createEmptyLearnReviewState()}
              onExit={() => setQueue([])}
              onPrevious={index ? () => setIndex(index - 1) : undefined}
              onNext={index + 1 < queue.length ? () => setIndex(index + 1) : undefined}
              onUpdateReviewState={(fn) => {
                const latest = readLearnReviewState()
                const value = fn(
                  latest[item.sessionId] ?? reviews[item.sessionId] ?? createEmptyLearnReviewState(),
                )
                const merged = { ...latest, [item.sessionId]: value }
                writeLearnReviewState(merged)
                update(merged)
              }}
            />
          </div>,
          document.body,
        )}
    </SettingsShell>
  )
}
