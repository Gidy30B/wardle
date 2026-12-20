import shield from './settings/insights/progression.svg'
import type { UserStatsReport } from '../../user-stats/userStats.types'
import type { PracticeSession } from '../practiceSession'
import type { ReactNode } from 'react'

type Props = { stats: UserStatsReport | null; session: PracticeSession; onViewProgress: () => void; onSetGoal: (goal: 1 | 2 | 3 | 4 | 5) => void; practicePanel?: ReactNode }

export default function PlayProgressRail({ stats, session, practicePanel }: Props) {
  return <aside className="hidden min-h-0 min-w-0 overflow-y-auto flex-col gap-4 xl:flex xl:w-[31%] xl:max-w-[340px]">
    <section data-play-rank className="order-1 rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white">
      <div className="flex items-center gap-4">
        <div aria-hidden="true" className="relative grid h-20 w-20 shrink-0 place-items-center">
          <img src={shield} alt="" className="absolute inset-0 w-full" />
          <b className="relative text-xl font-black leading-none text-[#a1ffef]">{stats?.progress.level ?? 'W'}</b>
        </div>
        <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--wardle-color-teal)]">Wardle rank</p><h2 className="mt-1 text-xl font-black">{stats?.progress.rank ?? 'Rank unavailable'}</h2><p className="text-xs text-white/55">Level {stats?.progress.level ?? '—'}</p></div></div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4"><Metric label="XP" value={stats?.progress.xpTotal ?? '—'} /><Metric label="Streak" value={stats?.progress.currentStreak ?? '—'} /></div>
    </section>
    <div>{practicePanel}</div>
    {session.completions.length ? <section className="rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--wardle-color-teal)]">Recent practice</p>{session.completions.slice(-3).reverse().map((item, index) => <div key={item.sessionId} className="mt-3 flex items-center justify-between gap-2 text-xs"><span className="truncate text-white/70">Practice case {session.completions.length - index}</span><span className={item.solved ? 'text-[var(--wardle-color-teal)]' : 'text-orange-300'}>{item.solved ? 'Solved' : 'Missed'}</span></div>)}</section> : null}
  </aside>
}

function Metric({ label, value }: { label: string; value: string | number }) { return <div><p className="text-base font-black text-white">{value}</p><p className="text-[10px] text-white/45">{label}</p></div> }
