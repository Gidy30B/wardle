import { useEffect, useRef, useState, type ReactNode } from 'react'
import GamePlaySection from '../GamePlaySection'
import type { RoundViewModel } from '../round.types'
import ReactResultModal from './ReactResultModal'
import type { AppIconSet } from '../../../theme/icons'
import PlayPracticeCard from './PlayPracticeCard'
import type { PracticeSession } from '../practiceSession'
import type { PracticeChallenge } from '../practiceChallenge'
import type { ArchiveContinuationCandidate } from '../game.types'
import PlayProgressRail from './PlayProgressRail'
import type { UserStatsReport } from '../../user-stats/userStats.types'

type PlayTabPageProps = {
  iconSet: AppIconSet
  roundViewModel: RoundViewModel
  isResultModalOpen: boolean
  currentStreak: number | null
  organizationName: string | null
  onInputCharacter: (value: string) => void
  onChangeGuess: (value: string) => void
  onClearGuess: () => void
  onClearSelectedSuggestion: () => boolean
  onBackspace: () => void
  onMoveSuggestionHighlight: (direction: -1 | 1) => void
  onSelectSuggestion: (index: number) => void
  onSelectHighlightedSuggestion: () => boolean
  onSubmit: () => void
  onContinue: () => void
  onReload: () => void
  onCloseResultModal: () => void
  onReviewLearning: () => void
  onOpenLearningStats: () => void
  archiveCatchUp?: {
    nextLabel: string | null
    caughtUp: boolean
    onNextArchiveCase: () => void
    onBackToArchive: () => void
    onExitArchive: () => void
  }
  archiveContinuation?: { label: string; resultLabel?: string; onOpen: () => void; onBrowse: () => void }
  archiveContext?: { casePublicNumber?: number | null; releaseDate?: string | null; difficulty?: string | null; onBack: () => void }
  practiceCard?: {
    mode: 'daily-available' | 'daily-completed' | 'practice' | 'archive-completed' | 'exhausted'
    candidate?: ArchiveContinuationCandidate | null
    session?: PracticeSession
    onPrimary: () => void
    onReview: () => void
    onViewProgress: () => void
    onSetGoal?: (goal: 1 | 2 | 3 | 4 | 5) => void
  }
  playerStats?: UserStatsReport | null
  practiceSession?: PracticeSession
  onSetPracticeGoal?: (goal: 1 | 2 | 3 | 4 | 5) => void
  challengePanel?: ReactNode
  practiceChallenge?: PracticeChallenge | null
}

export default function PlayTabPage({
  iconSet,
  roundViewModel,
  isResultModalOpen,
  currentStreak,
  organizationName,
  onInputCharacter,
  onChangeGuess,
  onClearGuess,
  onClearSelectedSuggestion,
  onBackspace,
  onMoveSuggestionHighlight,
  onSelectSuggestion,
  onSelectHighlightedSuggestion,
  onSubmit,
  onContinue,
  onReload,
  onCloseResultModal,
  onReviewLearning,
  onOpenLearningStats,
  archiveCatchUp,
  archiveContinuation,
  archiveContext,
  practiceCard,
  playerStats,
  practiceSession,
  onSetPracticeGoal,
  challengePanel,
  practiceChallenge,
}: PlayTabPageProps) {
  const [progressOpen, setProgressOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!progressOpen) return
    restoreFocusRef.current = document.activeElement as HTMLElement
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setProgressOpen(false); return }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const buttons = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])'))
      if (!buttons.length) return
      const first = buttons[0]; const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => { document.removeEventListener('keydown', handleKeyDown); restoreFocusRef.current?.focus() }
  }, [progressOpen])
  const useRailForPractice = Boolean(playerStats && practiceSession && roundViewModel.mode === 'FINAL_FEEDBACK')
  const progressSession = practiceChallenge
    ? { ownerUserId: practiceChallenge.ownerUserId, startedAt: practiceChallenge.startedAt, lastActivityAt: practiceChallenge.lastActivityAt, goal: practiceChallenge.goal, completions: practiceChallenge.completedOutcomes }
    : practiceCard?.session ?? practiceSession
  const summary = progressSession
    ? {
        completed: progressSession.completions.length,
        solved: progressSession.completions.filter((item) => item.solved).length,
        accuracy: progressSession.completions.length
          ? Math.round((progressSession.completions.filter((item) => item.solved).length / progressSession.completions.length) * 100)
          : null,
      }
    : null
  return (
    <>
      {progressOpen && progressSession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="practice-progress-title">
          <div ref={dialogRef} className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#151d2d] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h2 id="practice-progress-title" className="text-xl font-black">Practice progress</h2>
              <button type="button" className="min-h-11 rounded-xl px-3 text-sm font-bold text-white/60" onClick={() => setProgressOpen(false)}>Close</button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Metric label="Completed" value={summary?.completed ?? 0} />
              <Metric label="Solved" value={summary?.solved ?? 0} />
              <Metric label="Accuracy" value={summary?.accuracy == null ? '—' : `${summary.accuracy}%`} />
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Session goal</h3>{practiceChallenge ? <p className="text-sm font-bold text-[var(--wardle-color-teal)]">{progressSession.goal} cases fixed</p> : <div className="flex gap-1">{[1, 2, 3, 4, 5].map((goal) => <button key={goal} type="button" aria-pressed={progressSession.goal === goal} className="min-h-11 min-w-10 rounded-xl border border-white/10 px-2 text-sm font-bold aria-[pressed=true]:border-[var(--wardle-color-teal)] aria-[pressed=true]:text-[var(--wardle-color-teal)]" onClick={() => (practiceCard?.onSetGoal ?? onSetPracticeGoal)?.(goal as 1 | 2 | 3 | 4 | 5)}>{goal}</button>)}</div>}</div>
            {summary && summary.completed >= progressSession.goal ? <p className="mt-3 rounded-xl bg-[var(--wardle-color-teal)]/10 px-3 py-2 text-sm font-bold text-[var(--wardle-color-teal)]">Goal reached — keep practising if you&apos;d like.</p> : null}
            <div className="mt-4 divide-y divide-white/10">{progressSession.completions.length ? progressSession.completions.map((item, index) => <div key={item.sessionId} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-bold">Practice case {index + 1}</p><p className="text-xs text-white/50">{item.specialty ?? 'Specialty unavailable'}</p></div><div className="text-right"><p className={item.solved ? 'text-[var(--wardle-color-teal)]' : 'text-orange-300'}>{item.solved ? 'Solved' : 'Missed'}</p><p className="text-xs text-white/50">{item.attempts == null ? 'Attempts unavailable' : `${item.attempts} attempts`}</p></div></div>) : <p className="py-5 text-sm text-white/55">Complete an archive case to start this practice session.</p>}</div>
            <button type="button" className="mt-4 min-h-11 w-full rounded-xl border border-white/10 px-4 text-sm font-bold text-[var(--wardle-color-teal)]" onClick={() => { setProgressOpen(false); onOpenLearningStats() }}>Open Learning &amp; Stats</button>
          </div>
        </div>
      ) : null}
      <div className="mx-auto flex min-h-0 w-full max-w-[1160px] flex-1 flex-col gap-4 xl:flex-row xl:items-stretch">
      <div className="min-h-0 min-w-0 flex-1 xl:w-[69%]">
      <GamePlaySection
        iconSet={iconSet}
        roundViewModel={roundViewModel}
        currentStreak={currentStreak}
        organizationName={organizationName}
        onInputCharacter={onInputCharacter}
        onChangeGuess={onChangeGuess}
        onClearGuess={onClearGuess}
        onClearSelectedSuggestion={onClearSelectedSuggestion}
        onBackspace={onBackspace}
        onMoveSuggestionHighlight={onMoveSuggestionHighlight}
        onSelectSuggestion={onSelectSuggestion}
        onSelectHighlightedSuggestion={onSelectHighlightedSuggestion}
        onSubmit={onSubmit}
        onContinue={onContinue}
        onReload={onReload}
        practicePanel={!useRailForPractice ? (!isResultModalOpen ? challengePanel ?? (practiceCard ? <PlayPracticeCard {...practiceCard} hasRail={Boolean(playerStats && practiceSession)} onViewProgress={() => setProgressOpen(true)} /> : null) : null) : null}
        archiveContinuation={challengePanel || isResultModalOpen || archiveContext || practiceCard ? undefined : archiveContinuation}
        archiveContext={archiveContext}
        onOpenMenu={() => undefined}
        onOpenExplanation={() => undefined}
      />
      </div>
      {playerStats && practiceSession ? <PlayProgressRail stats={playerStats} session={practiceSession} practicePanel={useRailForPractice ? (!isResultModalOpen ? challengePanel ?? (practiceCard ? <PlayPracticeCard {...practiceCard} hasRail onViewProgress={() => setProgressOpen(true)} /> : null) : null) : null} onViewProgress={() => setProgressOpen(true)} onSetGoal={onSetPracticeGoal ?? (() => undefined)} /> : null}
      </div>

      <ReactResultModal
        iconSet={iconSet}
        isOpen={isResultModalOpen}
        roundViewModel={roundViewModel}
        currentStreak={currentStreak}
        organizationName={organizationName}
        onClose={onCloseResultModal}
        onReviewLearning={onReviewLearning}
        onContinue={onContinue}
        archiveCatchUp={archiveCatchUp}
        archiveContinuation={challengePanel ? undefined : archiveContinuation}
        challengePanel={isResultModalOpen ? challengePanel : undefined}
      />
    </>
  )
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl bg-white/[0.05] px-2 py-3"><strong className="block text-lg">{value}</strong><span className="text-[11px] text-white/50">{label}</span></div>
}
