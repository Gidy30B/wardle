import type { UserStatsReport } from '../../../user-stats/userStats.types'
import type { DailyCaseArchiveItem } from '../../game.types'

type ArchiveProgressStripProps = {
  items: DailyCaseArchiveItem[]
  statsReport: UserStatsReport | null
  statsLoading: boolean
  monthPending?: boolean
  monthLabel?: string | null
}

export default function ArchiveProgressStrip({ items, statsReport, statsLoading, monthPending, monthLabel }: ArchiveProgressStripProps) {
  const inProgress = items.filter((item) => item.status === 'in_progress').length
  const available = items.filter((item) => item.status === 'unplayed').length
  const completed = statsReport?.totals.casesCompleted
  const accuracy = statsReport?.totals.accuracyPct

  const values = [
    [available, 'Unplayed'],
    [inProgress, 'In progress'],
    [items.filter((item) => item.status === 'completed').length, 'Completed'],
  ] as const

  return (
    <section aria-label="Archive progress" className="practiceCounts grid grid-cols-3">
      {values.map(([value, title]) => (
        <div key={title}>
          <strong>{monthPending ? '—' : value}</strong>
          <span>{title}<span className="sr-only"> in {monthLabel || 'the selected month'}</span></span>
        </div>
      ))}
      {!statsLoading && completed != null && (
        <details className="col-span-3">
          <summary>Lifetime stats</summary>
          {completed} completed · {accuracy == null ? '—' : Math.round(accuracy) + '%'} accuracy
        </details>
      )}
    </section>
  )
}
