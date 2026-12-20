import { useEffect, useMemo, useState } from 'react'
import { searchArchiveItems } from '../../archiveDomain'
import type { DailyCaseArchiveItem } from '../../game.types'

type Filter = 'all' | 'unplayed' | 'in_progress' | 'completed'

export default function ArchiveExploreCases({
  items,
  monthLabel,
  onOpenCase,
}: {
  items: DailyCaseArchiveItem[]
  monthLabel?: string | null
  onOpenCase: (dailyCaseId: string) => void
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [difficulty, setDifficulty] = useState('all')
  const [expanded, setExpanded] = useState(true)
  const [visibleLimit, setVisibleLimit] = useState(8)
  const difficulties = useMemo(() => [...new Set(items.map((item) => item.difficulty).filter(Boolean))].sort(), [items])
  const visible = useMemo(
    () => (search.trim() ? searchArchiveItems(items, search) : items).filter((item) => (filter === 'all' || item.status === filter) && (difficulty === 'all' || item.difficulty === difficulty)),
    [difficulty, filter, items, search],
  )

  useEffect(() => {
    setVisibleLimit(8)
  }, [difficulty, filter, search])

  return (
    <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)} className="rounded-[18px] border border-white/[0.07] bg-white/[0.025]">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4 text-sm font-black text-white/80">
        <span>Explore cases <span className="ml-1 text-xs font-semibold text-white/35">{monthLabel ? `· ${monthLabel}` : ''}</span></span>
        <span className="text-xs font-bold text-white/35">{Math.min(visible.length, visibleLimit)} of {visible.length}</span>
      </summary>
      <div className="border-t border-white/[0.06] px-4 pb-4 pt-3">
        <input type="search" aria-label="Search all months in Explore cases" value={search}
          placeholder="Case number or date" onChange={event => setSearch(event.target.value)}
          className="mb-3 min-h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-base text-white" />
        <div className="flex flex-wrap gap-2">
          {(['all', 'unplayed', 'in_progress', 'completed'] as Filter[]).map((value) => (
            <button aria-pressed={filter === value} key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${filter === value ? 'bg-[var(--wardle-color-teal)]/20 text-[var(--wardle-color-mint)]' : 'bg-white/[0.05] text-white/45'}`}>
              {value === 'all' ? 'All' : value === 'in_progress' ? 'Resume' : value === 'unplayed' ? 'Unplayed' : 'Completed'}
            </button>
          ))}
          <select aria-label="Filter archive by difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-bold text-white/60">
            <option value="all">All difficulties</option>
            {difficulties.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="mt-3 grid gap-1">
          {visible.slice(0, visibleLimit).map((item) => (
            <button data-case-row="" key={item.dailyCaseId} type="button" onClick={() => onOpenCase(item.dailyCaseId)} className="flex items-center justify-between gap-3 rounded-[10px] px-2 py-2.5 text-left transition hover:bg-white/[0.05]">
              {item.releaseDate && <time dateTime={item.releaseDate}>{new Intl.DateTimeFormat(undefined, {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'}).format(new Date(item.releaseDate))}</time>}
              <span className="min-w-0 flex-1"><b className="block truncate">{item.displayLabel}</b>
                {item.difficulty && <small>{item.difficulty.toLowerCase()}</small>}
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-white/38">{item.status === 'in_progress' ? 'Resume' : item.status === 'completed' ? 'Review' : 'Play'}</span>
            </button>
          ))}
          {visibleLimit < visible.length ? (
            <button type="button" onClick={() => setVisibleLimit((current) => Math.min(current + 8, visible.length))} className="mt-2 rounded-[10px] border border-white/10 px-3 py-2 text-xs font-bold text-[var(--wardle-color-teal)]">
              Show more cases ({visible.length - visibleLimit} remaining)
            </button>
          ) : null}
          {!visible.length ? <p className="py-3 text-sm font-semibold text-white/40">No cases match these filters across the archive.</p> : null}
        </div>
      </div>
    </details>
  )
}
