import type { DailyCaseArchiveItem } from '../../game.types'

type ArchiveProgressStripProps = {
  items: DailyCaseArchiveItem[]
  monthPending?: boolean
  monthLabel?: string | null
}

export default function ArchiveProgressStrip({ items, monthPending, monthLabel }: ArchiveProgressStripProps) {
  const inProgress = items.filter((item) => item.status === 'in_progress').length
  const available = items.filter((item) => item.status === 'unplayed').length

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
    </section>
  )
}
