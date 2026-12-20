import caseFileArt from './practice-challenge-art.svg'
import React from 'react'
import Button from '../../../components/ui/Button'
import type { PracticeAvailability } from '../game.types'
import type { PracticeChallenge, PracticeChallengeGoal } from '../practiceChallenge'
import { resolvePracticeChallengeSize } from '../practiceChallengeDomain'

type Props = {
  availability?: PracticeAvailability | null
  challenge?: PracticeChallenge | null
  loading?: boolean
  onStart: (goal: PracticeChallengeGoal) => void
  onContinue: () => void
  onViewProgress: () => void
  onRetry?: () => void
  onRecall?: () => void
}

export default function PracticeChallengeCard({ availability, challenge, loading, onStart, onContinue, onViewProgress, onRetry, onRecall }: Props) {
  const resolved = resolvePracticeChallengeSize(availability)
  const [selected, setSelected] = React.useState<PracticeChallengeGoal>((resolved.defaultGoal ?? 3) as PracticeChallengeGoal)
  const summary = challenge ? `${challenge.completedOutcomes.length} of ${challenge.goal} cases completed` : null
  if (loading || resolved.state === 'unknown') return <section className="w-full rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white" aria-label="Checking practice availability"><div className="h-3 w-36 animate-pulse rounded bg-white/10" /><div className="mt-4 h-7 w-64 animate-pulse rounded bg-white/10" /></section>
  if (resolved.state === 'temporarily-unavailable') return <section className="w-full rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white"><p className="text-sm font-bold">Practice availability is temporarily unavailable.</p>{onRetry ? <Button type="button" className="mt-4" onClick={onRetry}>Retry</Button> : null}</section>
  if (resolved.state === 'exhausted') return <section className="w-full rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white"><p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]">Archive complete</p><h2 className="mt-2 text-2xl font-black">All caught up</h2><p className="mt-1 text-sm text-white/60">Keep your diagnostic skills fresh with Practice Recall.</p>{onRecall ? <Button type="button" className="mt-4" onClick={onRecall}>Practice Recall</Button> : null}</section>
  if (resolved.singleCase) return <Card><p className="eyebrow">PRACTICE CHALLENGE</p><h2>Quick practice</h2><p>Play the remaining eligible archive case.</p><Button type="button" onClick={() => onStart(1)}>Start quick practice →</Button></Card>
  if (challenge && challenge.status === 'completed') {
    const solved = challenge.completedOutcomes.filter((item) => item.solved).length
    const attempts = challenge.completedOutcomes.map((item) => item.attempts).filter((value): value is number => typeof value === 'number' && value > 0)
    return <Card><p className="eyebrow">CHALLENGE COMPLETE</p><h2>{solved === challenge.goal ? 'Perfect challenge!' : 'Challenge complete!'}</h2><p className="mt-1 text-sm text-white/70">{solved} of {challenge.goal} solved · {Math.round((solved / challenge.goal) * 100)}% accuracy{attempts.length ? ` · ${(attempts.reduce((sum, value) => sum + value, 0) / attempts.length).toFixed(1)} avg guesses` : ''}</p><Button type="button" className="mt-4" onClick={() => onStart(selected)}>Start another challenge →</Button></Card>
  }
  if (challenge && challenge.status === 'active') return <Card><p className="eyebrow">CHALLENGE IN PROGRESS</p><h2>{summary}</h2><div className="mt-4 flex gap-1.5" aria-label="Challenge progress">{Array.from({ length: challenge.goal }, (_, index) => <span key={index} className={`flex min-h-8 flex-1 items-center justify-center rounded-[9px] border text-sm font-bold ${challenge.completedOutcomes[index] ? challenge.completedOutcomes[index].solved ? 'border-[var(--wardle-color-teal)] bg-[var(--wardle-color-teal)] text-black' : 'border-amber-400 bg-amber-400 text-black' : index === challenge.completedOutcomes.length ? 'border-[var(--wardle-color-teal)] text-[var(--wardle-color-teal)]' : 'border-white/10 bg-white/10 text-white/50'}`}>{challenge.completedOutcomes[index] ? challenge.completedOutcomes[index].solved ? '✓' : '×' : index + 1}</span>)}</div><div className="mt-4 flex flex-wrap gap-3"><Button type="button" onClick={onContinue}>Continue challenge</Button><button type="button" className="min-h-11 rounded-xl px-3 text-sm font-bold text-[var(--wardle-color-teal)]" onClick={onViewProgress}>View progress</button></div></Card>
  return <Card><img src={caseFileArt} alt="" className="pointer-events-none absolute right-3 top-3 w-28 max-w-[32%] rotate-[8deg] opacity-90" /><p className="eyebrow">PRACTICE CHALLENGE</p><h2 className="max-w-[70%]">Ready for a clinical challenge?</h2><p className="max-w-[70%]">Sharpen your diagnostic skills with cases selected for you.</p><div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Challenge size">{resolved.goals.map((goal) => <button key={goal} type="button" aria-pressed={selected === goal} className="min-h-11 min-w-16 rounded-xl border border-white/15 bg-transparent px-3 text-sm font-bold aria-[pressed=true]:border-[var(--wardle-color-teal)] aria-[pressed=true]:bg-[#153b3e] aria-[pressed=true]:text-[var(--wardle-color-teal)]" onClick={() => setSelected(goal)}>{goal} cases</button>)}</div><Button type="button" className="mt-4" onClick={() => onStart(selected)}>Start {selected}-case challenge →</Button></Card>
}

function Card({ children }: { children: React.ReactNode }) { return <section className="relative isolate w-full overflow-hidden rounded-[22px] border border-[#285052] bg-[radial-gradient(ellipse_at_99%_0,#164248,transparent_58%),#161e2d] p-5 text-white shadow-[0_15px_32px_rgba(0,0,0,.13)]">{children}</section> }
