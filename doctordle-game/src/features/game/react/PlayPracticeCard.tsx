import pulse from './archive/pulse.svg'
import Button from '../../../components/ui/Button'
import type { ArchiveContinuationCandidate } from '../game.types'
import type { PracticeSession } from '../practiceSession'
import { practiceSummary } from '../practiceSession'

type Props = {
  mode: 'daily-available' | 'daily-completed' | 'practice' | 'archive-completed' | 'exhausted'
  candidate?: ArchiveContinuationCandidate | null
  session?: PracticeSession
  onPrimary: () => void
  onReview: () => void
  hasRail?: boolean
  onViewProgress: () => void
}

export default function PlayPracticeCard({ mode, candidate, session, onPrimary, onReview, onViewProgress, hasRail }: Props) {
  const summary = session ? practiceSummary(session) : null
  const resume = candidate?.status === 'in_progress'
  if (mode === 'exhausted') {
    return <section className="mx-auto mt-4 w-full max-w-3xl rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white shadow-xl">
      <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]">Archive complete</p>
      <h2 className="mt-2 sm:max-w-[66%] text-2xl font-black">Strengthen your recall</h2>
      <p className="mt-1 text-sm text-white/60">You&apos;ve completed the available practice cases. Revisit previous cases to reinforce your learning.</p>
      <Button type="button" className="mt-4" onClick={onReview}>Review cases</Button>
    </section>
  }
  if (!candidate && mode !== 'daily-completed') return null
  return <section className="relative isolate overflow-hidden mx-auto w-full max-w-3xl rounded-3xl border border-[var(--wardle-color-teal)]/30 bg-[linear-gradient(112deg,#123c40,#122936)] p-5 text-white shadow-xl">
    <img src={pulse} alt="" className="pointer-events-none absolute -right-2 top-0 -z-10 w-1/3 max-w-48 opacity-30 sm:opacity-70" />
    <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]">{mode === 'daily-completed' ? 'Keep practising' : resume ? 'Practice in progress' : 'Recommended practice'}</p>
    <h2 className="mt-2 sm:max-w-[66%] text-2xl font-black">{resume ? 'Pick up where you left off' : mode === 'daily-completed' ? 'Ready for another?' : 'Practice is open'}</h2>
    {candidate ? <div className="mt-3 flex flex-wrap gap-2 text-sm text-white/75"><span className="font-bold text-[var(--wardle-color-mint)]">{candidate.displayLabel}</span><span>{candidate.difficulty ?? 'Difficulty unavailable'}</span><span>Archive practice</span></div> : null}
    <div className="mt-4 flex flex-wrap gap-3">
      <Button type="button" onClick={onPrimary}>{resume ? 'Resume case' : mode === 'daily-completed' || mode === 'archive-completed' ? 'Play next case' : 'Start practice'}</Button>
      <button type="button" className={`min-h-11 rounded-xl px-3 text-sm font-bold text-[var(--wardle-color-teal)] ${hasRail ? "xl:hidden" : ""}`} onClick={onViewProgress}>View progress</button>
    </div>
    {summary ? <div className={`mt-5 border-t border-white/10 pt-4 ${hasRail ? "xl:hidden" : ""}`}><div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/65"><span>{summary.completed} cases</span><span>{summary.solved} solved</span><span>{summary.accuracy == null ? '—' : `${summary.accuracy}%`} accuracy</span><span>{summary.averageAttempts == null ? '—' : summary.averageAttempts.toFixed(1)} avg attempts</span></div><div className="mt-3 flex items-center justify-between text-xs text-white/60"><span>Session goal</span><span>{summary.completed} / {session?.goal ?? 3}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[var(--wardle-color-teal)]" style={{ width: `${Math.min(100, (summary.completed / (session?.goal ?? 3)) * 100)}%` }} /></div></div> : null}
  </section>
}
