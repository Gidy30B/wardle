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
    [completed == null ? '—' : String(completed), 'Cases completed'],
    [accuracy == null ? '—' : `${Math.round(accuracy)}%`, 'Accuracy'],
    [monthPending ? '—' : String(inProgress), `In progress${monthLabel ? ` · ${monthLabel}` : ''}`],
    [monthPending ? '—' : String(available), `Unplayed${monthLabel ? ` · ${monthLabel}` : ''}`],
  ]

  return (
    <section aria-label="Archive progress" className="grid grid-cols-2 overflow-hidden rounded-[16px] border border-white/[0.07] bg-white/[0.025] sm:grid-cols-4">
      {values.map(([value, title], index) => (
        <div key={title} className={`px-4 py-3 text-center sm:px-3 ${index > 0 ? 'border-t border-white/[0.07] sm:border-l sm:border-t-0' : ''}`}>
          <strong className={`block text-xl font-black text-white ${statsLoading && index < 2 ? 'animate-pulse text-white/30' : ''}`}>{value}</strong>
          <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-white/38">{title}</span>
        </div>
      ))}
    </section>
  )
}
