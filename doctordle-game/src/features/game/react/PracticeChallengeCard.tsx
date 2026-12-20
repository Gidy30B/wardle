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
  onRetry?: () => void
  onRecall: () => void
}

const sizes = { 1: 'Quick', 2: 'Mini', 3: 'Standard', 5: 'Extended' }

function Card({ label, title, children, art }: {
  label: string
  title: string
  children: React.ReactNode
  art?: boolean
}) {
  return <section aria-label={label} data-challenge-card="" className="relative w-full min-w-0 overflow-hidden rounded-[22px] border border-teal-300/20 bg-[radial-gradient(ellipse_at_100%_0%,#17464a,transparent_63%),linear-gradient(145deg,#172339,#131b2b)] p-4 text-white shadow-lg">
    <div className="mb-4 flex items-center justify-between gap-2">
      <div>
        <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[.15em] text-teal-300">{label}</p>
        <h2 className="mt-1.5 text-xl font-black leading-tight tracking-tight">{title}</h2>
      </div>
      {art && <img alt="" src={caseFileArt} className="pointer-events-none w-14 shrink-0 rotate-[8deg] drop-shadow-md" />}
    </div>
    <div className="space-y-3.5 text-sm leading-5 text-slate-300">{children}</div>
  </section>
}

function Results({ challenge }: { challenge: PracticeChallenge }) {
  const rows = challenge.completedOutcomes
  const solved = rows.filter(row => row.solved).length
  const guesses = rows.map(row => row.attempts).filter((n): n is number => typeof n === 'number' && n > 0)
  return <>
    <ol aria-label="Challenge progress" className="flex gap-1.5">
      {Array.from({ length: challenge.goal }, (_, i) => {
        const row = rows[i]
        const current = i === rows.length
        const style = row ? row.solved ? 'bg-teal-300 text-teal-950' : 'bg-orange-300 text-orange-950'
          : current ? 'border border-teal-300/80 bg-teal-300/10 text-teal-200' : 'bg-white/5 text-slate-400'
        return <li key={i} aria-current={current ? 'step' : undefined}
          className={'flex min-h-8 flex-1 items-center justify-center rounded-lg font-bold ' + style}>
          <span aria-hidden="true">{row ? row.solved ? '✓' : '×' : i + 1}</span>
          <span className="sr-only">Case {i + 1} {row ? row.solved ? 'solved' : 'missed' : current ? 'next' : 'pending'}</span>
        </li>
      })}
    </ol>
    {rows.length > 0 && <dl className="grid grid-cols-3 divide-x divide-white/10 rounded-xl bg-black/15 py-2.5 text-center">
      {[
        ['Solved', solved + '/' + rows.length],
        ['Accuracy', Math.round(100 * solved / rows.length) + '%'],
        ['Avg guesses', guesses.length ? (guesses.reduce((a,b) => a+b, 0) / guesses.length).toFixed(1) : '—'],
      ].map(([label, value]) => <div key={label} className="flex flex-col-reverse">
        <dt className="text-[11px] leading-4 text-slate-300">{label}</dt>
        <dd className="text-lg font-extrabold tabular-nums text-white">{value}</dd>
      </div>)}
    </dl>}
  </>
}

export default function PracticeChallengeCard({ availability, challenge, loading, onStart, onContinue, onRetry, onRecall }: Props) {
  const options = resolvePracticeChallengeSize(availability)
  const [picked, setPicked] = React.useState<typeof options.defaultGoal | 5>(null)
  const goal = picked && options.goals.includes(picked) ? picked : options.defaultGoal
  const recall = <Button type="button" onClick={onRecall}>Practice Recall →</Button>
  const unavailable = loading ? <p role="status">Checking available cases…</p> :
    <><p>We couldn’t check available cases.</p>{onRetry && <Button type="button" onClick={onRetry}>Retry</Button>}</>
  const exhausted = options.state === 'exhausted'
  const picker = goal && <>
    {options.goals.length > 1 && <div role="group" aria-label="Challenge size" className="flex gap-1.5">
      {options.goals.map(n => <button key={n} type="button" aria-pressed={goal === n} onClick={() => setPicked(n)}
        className="min-h-14 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 py-2 text-white transition-colors hover:border-teal-200/60 aria-[pressed=true]:border-teal-300 aria-[pressed=true]:bg-teal-300/10 aria-[pressed=true]:text-teal-200">
        <span className="block font-bold">{n} {n === 1 ? 'case' : 'cases'}</span>
        <span className="text-[11px]">{sizes[n]}</span>
      </button>)}
    </div>}
    <Button type="button" onClick={() => onStart(goal)}>Start {goal}-case challenge →</Button>
  </>

  if (challenge?.status === 'completed') {
    const perfect = challenge.completedOutcomes.filter(row => row.solved).length === challenge.goal
    return <Card label="Challenge complete" title={perfect ? 'Perfect round!' : 'Round complete!'}>
      <Results challenge={challenge} />
      {exhausted ? recall : <>
        {goal ? <><p className="font-semibold text-teal-200">Start another challenge</p>{picker}</> : unavailable}
        <button type="button" className="min-h-11 w-full rounded-xl border border-teal-200/20 font-bold text-teal-200 hover:bg-teal-300/10" onClick={onRecall}>Practice Recall →</button>
      </>}
    </Card>
  }
  if (challenge?.status === 'active') {
    const count = challenge.completedOutcomes.length
    const between = challenge.completedOutcomes.some(row => row.sessionId === challenge.currentSessionId)
    return <Card label="Challenge in progress" title={count + ' of ' + challenge.goal + ' completed'}>
      <Results challenge={challenge} />
      {between && exhausted ? <><p>No more practice cases are available right now.</p>{recall}</>
        : between && !goal ? unavailable : <Button type="button" onClick={onContinue}>Continue challenge →</Button>}
    </Card>
  }
  if (exhausted) return <Card label="Practice Recall" title="All caught up" art>
    <p>Revisit cases you’ve played and test what you remember.</p>{recall}
  </Card>
  return <Card label="Practice challenge" title={options.singleCase ? 'One more case?' : options.miniChallenge ? 'Try a mini challenge' : 'Ready for another round?'} art>
    {goal ? <><p>Practise with archive cases selected for you.</p>{picker}</> : unavailable}
  </Card>
}
