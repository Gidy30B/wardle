import { ArrowRight, Info, RotateCw } from 'lucide-react'
import type { ArchiveContinuationCandidate } from '../../game.types'

type ArchiveRecommendationCardProps = {
  item: ArchiveContinuationCandidate | null
  loading: boolean
  error: string | null
  enabled: boolean
  exhausted: boolean
  temporarilyUnavailable: boolean
  onOpen: () => void
  onRetry: () => void
  onBrowse: () => void
  onExplain: () => void
}

function label(value: string | null | undefined) {
  return value ? value.toLowerCase().replace(/_/g, ' ').replace(/(^|\s)\S/g, (character) => character.toUpperCase()) : 'Unknown'
}

export default function ArchiveRecommendationCard({
  item,
  loading,
  error,
  enabled,
  exhausted,
  temporarilyUnavailable,
  onOpen,
  onRetry,
  onBrowse,
  onExplain,
}: ArchiveRecommendationCardProps) {
  const isResume = item?.status === 'in_progress'
  const heading = isResume
    ? 'Continue your case'
    : error || temporarilyUnavailable || (!item && !exhausted)
      ? 'Recommendation unavailable'
      : enabled
        ? 'Recommended for you'
        : 'Continue practising'

  return (
    <section data-testid="archive-recommendation-hero" className="relative overflow-hidden rounded-[20px] border border-[var(--wardle-color-teal)]/30 bg-[linear-gradient(110deg,rgba(22,56,62,0.94),rgba(21,35,50,0.94))] p-5 shadow-[0_16px_45px_rgba(0,0,0,0.16)] sm:p-6">
      <div className="relative z-[1] max-w-[720px]">
        <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]">
          Archive practice
        </p>
        <h2 className="mt-2 text-2xl font-black tracking-[-0.03em] text-white sm:text-[30px]">
          {loading ? 'Finding your next case' : error ? 'Recommendation unavailable' : exhausted ? 'Archive progress complete' : heading}
        </h2>

        {loading ? (
          <div className="mt-4 space-y-2" aria-label="Loading recommendation">
            <div className="h-3 w-2/3 animate-pulse rounded bg-white/15" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
          </div>
        ) : error || temporarilyUnavailable ? (
          <>
            <p className="mt-2 max-w-[560px] text-sm font-semibold leading-6 text-white/60">
              We could not load the next case. Your archive remains available to browse.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-[11px] bg-[var(--wardle-color-mint)] px-4 py-2.5 text-sm font-black text-[#082628]">
                <RotateCw className="h-4 w-4" /> Retry
              </button>
              <button type="button" onClick={onBrowse} className="rounded-[11px] border border-white/15 px-4 py-2.5 text-sm font-bold text-white/75">Browse archive</button>
            </div>
          </>
        ) : exhausted ? (
          <>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/60">There are no other released cases available to play right now.</p>
            <button type="button" onClick={onBrowse} className="mt-4 rounded-[11px] border border-white/15 px-4 py-2.5 text-sm font-bold text-white/75">Review archive</button>
          </>
        ) : !item ? (
          <>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/60">No case is ready to display. Browse the archive to choose an assignment.</p>
            <button type="button" onClick={onBrowse} className="mt-4 rounded-[11px] border border-white/15 px-4 py-2.5 text-sm font-bold text-white/75">Browse archive</button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/65">{item.displayLabel}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold text-white/55">
              <span className="rounded-full bg-white/10 px-2.5 py-1">{label(item.difficulty)}</span>
              {item.releaseDate ? <span>{new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(item.releaseDate))}</span> : null}
              {isResume ? <span className="text-[#ffb86e]">In progress</span> : null}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={onOpen} className="inline-flex items-center gap-2 rounded-[11px] bg-[var(--wardle-color-mint)] px-4 py-3 text-sm font-black text-[#082628]">
                {isResume ? 'Resume case' : 'Play next case'} <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={onExplain} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--wardle-color-mint)]">
                <Info className="h-4 w-4" /> Why this case?
              </button>
            </div>
          </>
        )}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-8 h-48 w-48 rounded-full border border-[var(--wardle-color-teal)]/15 bg-[radial-gradient(circle,rgba(83,228,204,0.18),transparent_65%)]" />
    </section>
  )
}
