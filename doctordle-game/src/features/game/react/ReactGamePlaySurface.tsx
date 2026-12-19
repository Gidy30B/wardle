import { Bell, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import WardleLogo from '../../../components/brand/WardleLogo'
import Button from '../../../components/ui/Button'
import DesignedShareCard from '../../share/DesignedShareCard'
import { buildShareCardDataFromRound } from '../../share/shareCardData'
import ReactClueCard from './ReactClueCard'
import ReactGameProgress from './ReactGameProgress'
import ReactGuessInput from './ReactGuessInput'
import NotificationBell from '../../notifications/NotificationBell'
import { useNextCaseReminder } from '../../notifications/useNextCaseReminder'
import { getVisibleStreak } from '../../user-progress/streakVisibility'
import type { RoundViewModel } from '../round.types'
import type { AppIconSet } from '../../../theme/icons'


type ProgressState =
  | 'correct'
  | 'danger'
  | 'warning'
  | 'active'
  | 'revealed'
  | 'locked'

type ReactGamePlaySurfaceProps = {
  iconSet: AppIconSet
  roundViewModel: RoundViewModel
  currentStreak: number | null
  organizationName: string | null
  onChangeGuess: (value: string) => void
  onSelectSuggestion: (index: number) => void
  onMoveSuggestionHighlight: (direction: -1 | 1) => void
  onSelectHighlightedSuggestion: () => boolean
  onSubmit: () => void
  onReload?: () => void
  practicePanel?: ReactNode
  archiveContinuation?: { label: string; resultLabel?: string; onOpen: () => void; onBrowse: () => void }
  archiveContext?: { casePublicNumber?: number | null; releaseDate?: string | null; difficulty?: string | null; onBack: () => void }
}

export default function ReactGamePlaySurface({
  iconSet,
  roundViewModel,
  currentStreak,
  organizationName,
  onChangeGuess,
  onSelectSuggestion,
  onMoveSuggestionHighlight,
  onSelectHighlightedSuggestion,
  onSubmit,
  onReload,
  practicePanel,
  archiveContinuation,
  archiveContext,
}: ReactGamePlaySurfaceProps) {
  const visualSlotCount = Math.max(6, roundViewModel.totalClues || 0)
  const resultCluesUsed =
    roundViewModel.resultCluesUsed ?? roundViewModel.revealedClueCount
  const activeClueIndex =
    roundViewModel.mode === 'FINAL_FEEDBACK'
      ? Math.max(0, resultCluesUsed - 1)
      : Math.max(0, roundViewModel.revealedClueCount - 1)
  const clueCardCount =
    roundViewModel.mode === 'FINAL_FEEDBACK'
      ? roundViewModel.visibleClues.length
      : visualSlotCount
  const attemptsRemaining = Math.max(0, visualSlotCount - roundViewModel.attemptsCount)
  const streakValue = getVisibleStreak(currentStreak)
  const caseCode = roundViewModel.caseTrackDisplayLabel.toUpperCase()
  const isInteractive =
    roundViewModel.mode === 'PLAYING' || roundViewModel.mode === 'SUBMITTING'
  const hasCaseSurface =
    roundViewModel.mode === 'PLAYING' ||
    roundViewModel.mode === 'SUBMITTING' ||
    roundViewModel.mode === 'FINAL_FEEDBACK'
  const shareCardData =
    roundViewModel.mode === 'FINAL_FEEDBACK'
      ? buildShareCardDataFromRound(roundViewModel, {
          streak: currentStreak,
          school: organizationName,
        })
      : null

  const progressStates = Array.from({ length: visualSlotCount }, (_, index) => {
    const attempt = roundViewModel.attemptHistory[index]
    if (attempt) {
      if (attempt.label === 'correct') {
        return 'correct'
      }

      if (attempt.label === 'close') {
        return 'warning'
      }

      return index >= visualSlotCount - 2 ? 'danger' : 'warning'
    }

    if (index === activeClueIndex && roundViewModel.revealedClueCount > 0) {
      return 'active'
    }

    if (index < roundViewModel.revealedClueCount) {
      return 'revealed'
    }

    return 'locked'
  }) as ProgressState[]

  const guessInputTone =
    roundViewModel.mode === 'SUBMITTING'
      ? 'success'
      : roundViewModel.feedbackLabel === 'wrong'
        ? 'danger'
        : roundViewModel.feedbackLabel === 'close' ||
            roundViewModel.diagnosisStatusTone === 'warning'
          ? 'warning'
          : roundViewModel.diagnosisStatusTone === 'selected'
            ? 'success'
            : 'neutral'

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--wardle-color-charcoal)] text-white">
      <style>
        {`
          @keyframes wardle-clue-slide-up {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes wardle-progress-bloom {
            from { transform: scaleX(0.82); opacity: 0.45; }
            to { transform: scaleX(1); opacity: 1; }
          }
        `}
      </style>

      <header className="sticky top-0 z-20 bg-[var(--wardle-color-charcoal)] px-5 pt-3">
        <div>
          <div className="flex items-start justify-between gap-4">
            <WardleLogo size="sm" />
            <div className="flex flex-wrap items-center justify-end gap-3">
              {streakValue != null ? <div data-play-streak className="lg:hidden"><Pill tone="amber">{iconSet.streak}<span>{streakValue}</span></Pill></div> : null}
              {roundViewModel.elapsedTimeText ? (
                <Pill tone="navy">{roundViewModel.elapsedTimeText}</Pill>
              ) : null}
              <div className="shrink-0">
                <NotificationBell compact />
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-brand-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]/85">
                {archiveContext ? 'ARCHIVE' : caseCode}
              </p>
              <h1 className="mt-0.5 text-[17px] font-black text-[var(--wardle-color-mint)] sm:text-[17px]">
                {roundViewModel.mode === 'WAITING' ? 'Practice' : roundViewModel.mode === 'FINAL_FEEDBACK' ? 'Case complete' : "What's the diagnosis?"}
              </h1>
            </div>
            {hasCaseSurface ? <div className="shrink-0 text-right">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/42">Attempts</p>
              <p className="mt-0.5 text-xl font-black text-[var(--wardle-color-mint)]">
                {roundViewModel.attemptsCount}
                <span className="ml-1 text-[13px] font-normal text-white/40">/6</span>
              </p>
            </div> : null}
          </div>

          {hasCaseSurface ? <div className="mt-2.5">
            <ReactGameProgress states={progressStates} />
          </div> : null}
        </div>
      </header>

      <div key={roundViewModel.caseId ?? 'no-case'} data-play-scroll="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-4 pb-6 sm:px-5">
          {roundViewModel.mode === 'LOADING' ? (
            <StateCard
              title={archiveContext ? 'Loading archive case' : "Loading today's case"}
              body="We're pulling the active clinical scenario and preparing your first clue."
            />
          ) : null}

          {archiveContext && roundViewModel.mode !== 'LOADING' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--wardle-color-teal)]/20 bg-[var(--wardle-color-teal)]/[0.06] px-3 py-2 text-xs text-white/65">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-[var(--wardle-color-teal)]">Archive case</span>
                {archiveContext.casePublicNumber != null ? <span>Case {archiveContext.casePublicNumber}</span> : null}
                {archiveContext.releaseDate ? <span>Released {archiveContext.releaseDate}</span> : null}
                {archiveContext.difficulty ? <span>{archiveContext.difficulty}</span> : null}
              </div>
              <button type="button" className="font-bold text-[var(--wardle-color-teal)]" onClick={archiveContext.onBack}>
                Back to Archive
              </button>
            </div>
          ) : null}

          {roundViewModel.mode !== 'FINAL_FEEDBACK' ? practicePanel : null}
          {practicePanel && roundViewModel.mode === 'WAITING' && roundViewModel.waitingCountdownText ? (
            <p className="text-center text-sm text-white/60">Next daily case in {roundViewModel.waitingCountdownText}</p>
          ) : null}
          {!practicePanel && roundViewModel.mode === 'WAITING' ? (
            <StateCard
              title={
                archiveContinuation?.label === 'Resume case'
                  ? 'Pick up where you left off'
                  : archiveContinuation?.label === 'Retry'
                    ? 'Couldn’t load your next case'
                    : archiveContinuation?.label === 'Browse archive'
                      ? 'Choose a case from the archive'
                      : archiveContinuation ? 'Ready for another challenge?' : 'Next case not unlocked yet'
              }
              body={
                roundViewModel.waitingCountdownText
                  ? `Next daily case in ${roundViewModel.waitingCountdownText}.`
                  : 'A new daily case will be available soon.'
              }
              action={
                archiveContinuation ? (
                  <Button type="button" className="w-full" onClick={archiveContinuation.onOpen}>
                    {archiveContinuation.label === 'Play next case' ? 'Play archive case' : archiveContinuation.label}
                  </Button>
                ) : undefined
              }
            />
          ) : null}

          {roundViewModel.mode === 'BLOCKED' ? (
            <StateCard
              title="Case unavailable"
              body={roundViewModel.unavailableReason ?? 'No case is available right now.'}
              action={
                onReload ? (
                  <Button type="button" onClick={onReload}>
                    Reload session
                  </Button>
                ) : undefined
              }
            />
          ) : null}

          {hasCaseSurface ? <section className="space-y-3">
            {Array.from({ length: clueCardCount }, (_, index) => {
              const clue = roundViewModel.visibleClues[index]

              if (!clue && roundViewModel.mode !== 'FINAL_FEEDBACK') {
                return (
                  <ReactClueCard
                    key={`locked-${index}`}
                    index={index}
                    state="locked"
                  />
                )
              }

              if (!clue) return null

              if (roundViewModel.mode === 'FINAL_FEEDBACK') {
                const state =
                  index === activeClueIndex
                    ? 'active'
                    : index < resultCluesUsed
                      ? 'revealed'
                      : 'review'

                return (
                  <ReactClueCard
                    key={clue.id}
                    clue={clue}
                    index={index}
                    state={state}
                  />
                )
              }

              return (
                <ReactClueCard
                  key={clue.id}
                  clue={clue}
                  index={index}
                  state={index === activeClueIndex ? 'active' : 'revealed'}
                />
              )
            })}
          </section> : null}

          {roundViewModel.attemptHistory.length > 0 ? (
            <section className="pt-1">
              <p className="mb-2 font-brand-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/42">
                Your guesses
              </p>
              <div className="space-y-2">
                {roundViewModel.attemptHistory.map((attempt, index) => {
                  const isCorrect = attempt.label === 'correct'
                  const attemptTone =
                    attempt.label === 'correct'
                      ? 'border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.12)] text-[var(--wardle-color-teal)]'
                      : attempt.label === 'close'
                        ? 'border-[rgba(244,162,97,0.24)] bg-[rgba(244,162,97,0.1)] text-[var(--wardle-color-amber)]'
                        : 'border-[rgba(224,92,92,0.2)] bg-[rgba(224,92,92,0.1)] text-white/70'

                  return (
                    <div
                      key={`${attempt.guess}-${index}`}
                      className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 ${attemptTone}`}
                    >
                      <span className="min-w-0 truncate text-sm font-semibold">
                        {attempt.guess || 'Submitted diagnosis'}
                      </span>
                      <span className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/90">
                        {isCorrect ? 'Correct' : attempt.label === 'close' ? 'Close' : 'Incorrect'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          {roundViewModel.mode === 'FINAL_FEEDBACK' ? practicePanel : null}

          {shareCardData ? (
            <section className="pt-1">
              <DesignedShareCard data={shareCardData} />
            </section>
          ) : null}

          {roundViewModel.mode === 'FINAL_FEEDBACK' && archiveContinuation && !archiveContext ? (
            <section aria-label="Daily case complete" className="rounded-[18px] border border-white/[0.07] bg-white/[0.03] p-4">
              <h2 className="mb-3 text-lg font-bold text-[var(--wardle-color-mint)]">
                Today&apos;s case complete
              </h2>
              <Button type="button" onClick={archiveContinuation.onOpen}>
                {archiveContinuation.label}
              </Button>
              {roundViewModel.nextCaseAction.kind === 'countdown' ? (
                <NextCaseCountdownCard countdownText={roundViewModel.nextCaseAction.countdownText} />
              ) : null}
            </section>
          ) : roundViewModel.mode === 'FINAL_FEEDBACK' && roundViewModel.nextCaseAction.kind !== 'none' ? (
            <section className="rounded-[18px] border border-white/[0.07] bg-white/[0.03] px-4 py-4">
              <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]/72">
                Next case
              </p>
              {roundViewModel.nextCaseAction.kind === 'countdown' ? (
                <NextCaseCountdownCard
                  countdownText={roundViewModel.nextCaseAction.countdownText}
                />
              ) : (
                <div className="mt-3">
                  <Button type="button" onClick={onReload}>
                    {roundViewModel.nextCaseAction.label}
                  </Button>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {isInteractive ? (
        <ReactGuessInput
          value={roundViewModel.guess}
          suggestions={roundViewModel.suggestions}
          highlightedSuggestionIndex={roundViewModel.highlightedSuggestionIndex}
          canEdit={roundViewModel.canEditGuess}
          canSubmit={roundViewModel.canSubmit}
          submitDisabled={roundViewModel.submitDisabled}
          isSubmitting={roundViewModel.mode === 'SUBMITTING'}
          tone={guessInputTone}
          statusLabel={roundViewModel.diagnosisStatusLabel ?? roundViewModel.suggestionsStatusLabel}
          attemptsRemaining={attemptsRemaining}
          onChange={onChangeGuess}
          onSubmit={onSubmit}
          onSelectSuggestion={onSelectSuggestion}
          onMoveSuggestionHighlight={onMoveSuggestionHighlight}
          onSelectHighlightedSuggestion={onSelectHighlightedSuggestion}
        />
      ) : null}
    </div>
  )
}

function NextCaseCountdownCard({ countdownText }: { countdownText: string }) {
  const { enabled, permission, loading, error, enableReminder } =
    useNextCaseReminder()
  const notificationsDenied = permission === 'denied'

  return (
    <div className="mt-2 space-y-3">
      <p className="text-sm leading-6 text-white/62">
        New case unlocks in{' '}
        <span className="font-brand-mono font-bold text-[var(--wardle-color-mint)]">
          {countdownText}
        </span>
        .
      </p>

      {enabled ? (
        <div className="mt-3 flex items-center gap-2 rounded-[14px] border border-[rgba(0,180,166,0.26)] bg-[rgba(0,180,166,0.10)] px-4 py-3 text-sm font-bold text-[var(--wardle-color-mint)]">
          <Bell className="size-4 shrink-0" strokeWidth={2.5} />
          <div>
            <p>Reminder on</p>
            <p className="mt-0.5 text-xs font-semibold text-white/56">
              We&apos;ll notify you when the next case is ready.
            </p>
          </div>
        </div>
      ) : notificationsDenied ? (
        <div className="mt-3 rounded-[14px] border border-[rgba(244,162,97,0.18)] bg-white/[0.025] px-4 py-3">
          <p className="text-sm font-bold text-[var(--wardle-color-amber)]">
            Notifications are off
          </p>
          <p className="mt-1 text-xs font-semibold leading-5 text-white/50">
            Enable notifications in your phone settings to get next-case reminders.
          </p>
        </div>
      ) : (
        <button
          type="button"
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[14px] border border-[rgba(244,162,97,0.34)] bg-[rgba(244,162,97,0.10)] px-4 py-3 text-sm font-black text-[var(--wardle-color-amber)] transition hover:bg-[rgba(244,162,97,0.16)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          disabled={loading}
          onClick={() => {
            void enableReminder()
          }}
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Setting reminder...</span>
            </>
          ) : (
            <>
              <Bell className="size-4" strokeWidth={2.5} />
              <span>Notify me when it&apos;s ready</span>
            </>
          )}
        </button>
      )}

      {error && !notificationsDenied ? (
        <p className="text-xs font-semibold text-[#ff9a9a]">{error}</p>
      ) : null}
    </div>
  )
}

function Pill({
  children,
  tone,
}: {
  children: ReactNode
  tone: 'amber' | 'navy'
}) {
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
        tone === 'amber'
          ? 'border border-[rgba(244,162,97,0.3)] bg-[rgba(244,162,97,0.15)] text-[13px] font-bold text-[var(--wardle-color-amber)]'
          : 'bg-[rgba(26,60,94,0.5)] font-brand-mono text-xs text-[var(--wardle-color-gray)]'
      }`}
    >
      {children}
    </div>
  )
}

function StateCard({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <section className="rounded-[22px] border border-white/10 bg-[linear-gradient(145deg,rgba(26,60,94,0.28),rgba(30,30,44,0.92))] px-5 py-5">
      <p className="font-brand-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]/80">
        Status
      </p>
      <h2 className="mt-2 text-xl font-black text-[var(--wardle-color-mint)]">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-white/68">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </section>
  )
}
