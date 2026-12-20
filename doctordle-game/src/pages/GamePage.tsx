import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@clerk/clerk-react'
import { useGameEngine } from '../features/game/useGameEngine'
import { useDailyCaseArchive } from '../features/game/useDailyCaseArchive'
import { useArchiveRecommendation } from '../features/game/useArchiveRecommendation'
import { getNextArchiveCase } from '../features/game/archiveDomain'
import PracticeChallengeCard from '../features/game/react/PracticeChallengeCard'
import { advancePracticeChallenge, enrollPracticeChallenge, readPracticeChallenge, recordPracticeChallengeCompletion, writePracticeChallenge, type PracticeChallenge, type PracticeChallengeGoal } from '../features/game/practiceChallenge'
import { useArchiveLaunchGuard } from '../features/game/useArchiveLaunchGuard'
import type { ArchiveContinuationCandidate } from '../features/game/game.types'
import { useLearnLibrary } from '../features/game/useLearnLibrary'
import { useLeaderboard } from '../features/leaderboard/leaderboard.hook'
import type { LeaderboardMode } from '../features/leaderboard/leaderboard.types'
import AppGameShell from '../features/game/react/AppGameShell'
import type { AppGameTab } from '../features/game/react/AppBottomNav'
import PlayTabPage from '../features/game/react/PlayTabPage'
import ArchiveTabPage from '../features/game/react/ArchiveTabPage'
import LearnTabPage from '../features/game/react/LearnTabPage'
import type { LearnOpenIntent } from '../features/game/react/learn/learn.types'
import RankTabPage from '../features/game/react/RankTabPage'
import SettingsPage from '../features/game/pages/SettingsPage'
import { useUserOrganizations } from '../features/organizations/useUserOrganizations'
import { useUserStats } from '../features/user-stats/useUserStats'
import type { UserStatsReport } from '../features/user-stats/userStats.types'
import { APP_ICONS } from '../theme/icons'
import {
  emptyPracticeSession,
  readPracticeSession,
  recordPracticeCompletion,
  touchPracticeSession,
  writePracticeSession,
  type PracticeSession,
} from '../features/game/practiceSession'
import { resolvePlayPresentation } from '../features/game/playPresentation'

function getInitialRouteState(): {
  activeTab: AppGameTab
  dailyCaseId: string | null
} {
  const path = window.location.pathname
  const caseMatch = path.match(/^\/case\/([^/]+)$/)
  if (caseMatch?.[1]) {
    return {
      activeTab: 'play',
      dailyCaseId: decodeURIComponent(caseMatch[1]),
    }
  }

  if (path === '/archive') {
    return {
      activeTab: 'archive',
      dailyCaseId: null,
    }
  }

  return {
    activeTab: 'play',
    dailyCaseId: null,
  }
}

function buildLearnLibraryWithStats<T extends { performanceSummary?: unknown }>(
  learnLibrary: T | null,
  statsReport: UserStatsReport | null,
): T | null {
  if (!statsReport) {
    return learnLibrary
  }

  return {
    ...(learnLibrary ?? { generatedAt: new Date().toISOString(), cases: [] }),
    performanceSummary: {
      accuracyPct: statsReport.totals.accuracyPct,
      casesDone: statsReport.totals.casesCompleted,
      averageCluesUsed: statsReport.totals.averageCluesUsed,
      averageTimeSecs: statsReport.totals.averageTimeSecs,
      specialties: statsReport.bySpecialty.map((specialty) => ({
        key: specialty.key,
        label: specialty.label,
        casesDone: specialty.casesCompleted,
        accuracyPct: specialty.accuracyPct,
      })),
    },
  } as T
}

type PendingChallengeLaunch = {
  token: string
  ownerUserId: string
  expectedDailyCaseId: string
  goal?: PracticeChallengeGoal
  challengeId?: string
  intent: 'enroll' | 'advance'
}

export default function GamePage() {
  const { userId } = useAuth()
  const initialRouteRef = useRef(getInitialRouteState())
  const [showStatsOnEntry, setShowStatsOnEntry] = useState(false)
  const [activeTab, setActiveTab] = useState<AppGameTab>(
    initialRouteRef.current.activeTab,
  )
  const [selectedDailyCaseId, setSelectedDailyCaseId] = useState<string | null>(
    initialRouteRef.current.dailyCaseId,
  )
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardMode>('daily')
  const [isResultModalOpen, setIsResultModalOpen] = useState(false)
  const [learnOpenIntent, setLearnOpenIntent] = useState<LearnOpenIntent | null>(null)
  const [pwaInstallResetKey, setPwaInstallResetKey] = useState(0)
  const [archiveCatchUpActive, setArchiveCatchUpActive] = useState(false)
  const [blockedArchiveVersion, setBlockedArchiveVersion] = useState(0)
  const [currentArchiveDailyCaseId, setCurrentArchiveDailyCaseId] = useState<string | null>(null)
  const [practiceSession, setPracticeSession] = useState<PracticeSession>(() => emptyPracticeSession(userId ?? null))
  const [practiceChallenge, setPracticeChallenge] = useState<PracticeChallenge | null>(null)
  const practiceHydratedUserRef = useRef<string | null>(null)
  const pendingChallengeLaunchRef = useRef<PendingChallengeLaunch | null>(null)
  const lastResultModalKeyRef = useRef<string | null>(null)
  const learnOpenIntentCounterRef = useRef(0)
  const lastArchiveTerminalRef = useRef<string | null>(null)
  const lastArchiveBlockedRef = useRef<string | null>(null)
  const blockedArchiveIdsRef = useRef<Set<string>>(new Set())
  const archiveLaunchGuard = useArchiveLaunchGuard()
  const game = useGameEngine({ dailyCaseId: selectedDailyCaseId })
  const archive = useDailyCaseArchive(activeTab === 'archive')
  const recommendationExclusions = useMemo(
    () => [
      currentArchiveDailyCaseId,
      ...(practiceChallenge?.completedOutcomes.map((outcome) => outcome.dailyCaseId) ?? []),
      ...blockedArchiveIdsRef.current,
    ].filter((id): id is string => Boolean(id)),
    [currentArchiveDailyCaseId, blockedArchiveVersion, practiceChallenge?.completedOutcomes],
  )
  const recommendation = useArchiveRecommendation(recommendationExclusions)
  const freshChallengeRecommendation = useArchiveRecommendation(recommendationExclusions, 'fresh-challenge')
  const leaderboard = useLeaderboard(leaderboardMode)
  const learnLibrary = useLearnLibrary()
  const organizations = useUserOrganizations()
  const userStats = useUserStats()
  const currentStreak = game.progress?.currentStreak ?? null
  const bestStreak = game.progress?.longestStreak ?? null
  const organizationName = organizations.primaryOrganization?.name ?? null

  useEffect(() => {
    practiceHydratedUserRef.current = userId ?? null
    setPracticeSession(readPracticeSession(userId))
    setPracticeChallenge(readPracticeChallenge(userId))
    pendingChallengeLaunchRef.current = null
  }, [userId])

  useEffect(() => {
    if (practiceHydratedUserRef.current !== (userId ?? null)) return
    writePracticeSession(userId, practiceSession)
  }, [practiceSession, userId])
  useEffect(() => {
    if (practiceChallenge && practiceHydratedUserRef.current === (userId ?? null) && practiceChallenge.ownerUserId === userId) writePracticeChallenge(userId, practiceChallenge)
  }, [practiceChallenge, userId])

  useEffect(() => {
    if (!userId) return
    let lastTouch = 0
    const touch = () => {
      const now = Date.now()
      if (now - lastTouch < 60_000) return
      lastTouch = now
      setPracticeSession((current) => touchPracticeSession(current, new Date(now).toISOString()))
    }
    window.addEventListener('pointerdown', touch, { passive: true })
    window.addEventListener('visibilitychange', touch)
    return () => {
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('visibilitychange', touch)
    }
  }, [userId])

  const practiceSessionForUser = practiceHydratedUserRef.current === (userId ?? null)
    && practiceSession.ownerUserId === (userId ?? null)
    ? practiceSession
    : emptyPracticeSession(userId ?? null)
  const setPracticeGoal = (goal: 1 | 2 | 3 | 4 | 5) => setPracticeSession((current) => {
    const active = touchPracticeSession(current, new Date().toISOString())
    return { ...active, ownerUserId: userId ?? null, goal }
  })
  useEffect(() => {
    const pending = pendingChallengeLaunchRef.current
    const hydrated = game.hydratedSession
    if (!pending || !userId || pending.ownerUserId !== userId || !hydrated || !hydrated.active) return
    if (pending.expectedDailyCaseId !== hydrated.dailyCaseId || hydrated.dailyCaseId !== currentArchiveDailyCaseId) return
    if (pending.intent === 'advance') {
      if (!practiceChallenge || practiceChallenge.challengeId !== pending.challengeId || practiceChallenge.status !== 'active') return
      setPracticeChallenge((current) => current && advancePracticeChallenge(current, { dailyCaseId: hydrated.dailyCaseId, sessionId: hydrated.sessionId }, new Date().toISOString()))
      pendingChallengeLaunchRef.current = null
      return
    }
    if (!pending.goal) return
    const enrolled = enrollPracticeChallenge({ ownerUserId: userId, challengeId: crypto.randomUUID(), goal: pending.goal, supportedGoals: [1, 2, 3, 4, 5], dailyCaseId: hydrated.dailyCaseId, sessionId: hydrated.sessionId, now: new Date().toISOString() })
    if (enrolled) {
      setPracticeChallenge(enrolled)
      pendingChallengeLaunchRef.current = null
    }
  }, [currentArchiveDailyCaseId, game.hydratedSession, practiceChallenge, userId])

  const isArchiveCompletion = archiveCatchUpActive
    && game.isFinalFeedback
    && game.finalFeedbackSource === 'live_finish'
    && Boolean(game.latestResult)
  useEffect(() => {
    if (!isArchiveCompletion || !game.latestResult || !game.roundViewModel.sessionId || !currentArchiveDailyCaseId) return
    setPracticeSession((current) => recordPracticeCompletion(current, {
      sessionId: game.roundViewModel.sessionId!,
      dailyCaseId: currentArchiveDailyCaseId,
      solved: game.latestResult?.gameOverReason === 'correct',
      attempts: game.latestResult?.attemptsCount ?? game.roundViewModel.attemptsCount ?? null,
      completedAt: game.latestResult?.completedAt ?? new Date().toISOString(),
      specialty: game.latestResult?.case?.diagnosis?.specialty ?? null,
    }))
  }, [currentArchiveDailyCaseId, game.latestResult, game.roundViewModel.attemptsCount, game.roundViewModel.sessionId, isArchiveCompletion])
  useEffect(() => {
    const sessionId = game.roundViewModel.sessionId
    if (
      !practiceChallenge ||
      practiceChallenge.status !== 'active' ||
      !isArchiveCompletion ||
      !game.latestResult ||
      !currentArchiveDailyCaseId ||
      !sessionId ||
      practiceChallenge.currentDailyCaseId !== currentArchiveDailyCaseId ||
      practiceChallenge.currentSessionId !== sessionId
    ) return
    if (practiceChallenge.completedOutcomes.some((outcome) => outcome.sessionId === sessionId)) return
    setPracticeChallenge((current) => {
      if (
        !current ||
        current.status !== 'active' ||
        current.challengeId !== practiceChallenge.challengeId ||
        current.currentDailyCaseId !== currentArchiveDailyCaseId ||
        current.currentSessionId !== sessionId
      ) return current

      if (current.completedOutcomes.some((outcome) => outcome.sessionId === sessionId)) return current
      return recordPracticeChallengeCompletion(current, {
        sessionId, dailyCaseId: currentArchiveDailyCaseId, solved: game.latestResult?.gameOverReason === 'correct', attempts: game.latestResult?.attemptsCount ?? game.roundViewModel.attemptsCount ?? null, completedAt: game.latestResult?.completedAt ?? new Date().toISOString(), specialty: game.latestResult?.case?.diagnosis?.specialty ?? null,
      }, new Date().toISOString())
    })
  }, [currentArchiveDailyCaseId, game.latestResult, game.roundViewModel.attemptsCount, game.roundViewModel.sessionId, isArchiveCompletion, practiceChallenge])
  const shellXpTotal =
    typeof game.roundViewModel.hud.xpTotal === 'number'
      ? game.roundViewModel.hud.xpTotal
      : null
  const resultModalKey = useMemo(() => {
    if (
      !game.isFinalFeedback ||
      game.finalFeedbackSource !== 'live_finish' ||
      !game.latestResult
    ) {
      return null
    }

    return [
      game.latestResult.gameOverReason ?? game.latestResult.label,
      game.latestResult.attemptsCount ?? game.attempts.length,
      game.latestResult.score,
    ].join(':')
  }, [
    game.attempts.length,
    game.finalFeedbackSource,
    game.isFinalFeedback,
    game.latestResult,
  ])
  const showPwaInstallBannerAfterCase = resultModalKey !== null

  useEffect(() => {
    const route = getInitialRouteState()
    const routeCaseId = route.activeTab === 'play' ? route.dailyCaseId : null
    if (!routeCaseId || currentArchiveDailyCaseId || archive.items.length === 0) {
      return
    }

    if (archive.items.some((item) => item.dailyCaseId === routeCaseId)) {
      setArchiveCatchUpActive(true)
      setCurrentArchiveDailyCaseId(routeCaseId)
    }
  }, [archive.items, currentArchiveDailyCaseId])

  useEffect(() => {
    if (!resultModalKey) {
      lastResultModalKeyRef.current = null
      return
    }

    if (lastResultModalKeyRef.current === resultModalKey) {
      return
    }

    lastResultModalKeyRef.current = resultModalKey
    setActiveTab('play')
    setIsResultModalOpen(true)
  }, [resultModalKey])

  useEffect(() => {
    const handlePopState = () => {
      const route = getInitialRouteState()
      const keepArchiveCatchUp =
        route.activeTab === 'play' &&
        route.dailyCaseId !== null &&
        route.dailyCaseId === currentArchiveDailyCaseId
      setActiveTab(route.activeTab)
      setSelectedDailyCaseId(route.dailyCaseId)
      setIsResultModalOpen(false)
      setArchiveCatchUpActive((current) => current && keepArchiveCatchUp)
      if (!keepArchiveCatchUp) {
        setCurrentArchiveDailyCaseId(null)
        lastArchiveTerminalRef.current = null
        lastArchiveBlockedRef.current = null
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [currentArchiveDailyCaseId])

  const navigateToTab = (tab: AppGameTab) => {
    setShowStatsOnEntry(false)
    setActiveTab(tab)
    if (tab === 'archive') {
      setArchiveCatchUpActive(false)
      setCurrentArchiveDailyCaseId(null)
      setIsResultModalOpen(false)
      lastArchiveTerminalRef.current = null
      lastArchiveBlockedRef.current = null
      setSelectedDailyCaseId(null)
      window.history.pushState(null, '', '/archive')
      return
    }

    if (tab === 'play') {
      setArchiveCatchUpActive(false)
      setCurrentArchiveDailyCaseId(null)
      setSelectedDailyCaseId(null)
      window.history.pushState(null, '', '/')
      return
    }

    window.history.pushState(null, '', '/')
  }

  const openArchiveCase = (dailyCaseId: string): boolean => {
    if (!archiveLaunchGuard.tryAcquire(dailyCaseId)) {
      return false
    }
    setArchiveCatchUpActive(true)
    setCurrentArchiveDailyCaseId(dailyCaseId)
    lastArchiveTerminalRef.current = null
    lastArchiveBlockedRef.current = null
    setSelectedDailyCaseId(dailyCaseId)
    setActiveTab('play')
    setIsResultModalOpen(false)
    window.history.pushState(null, '', `/case/${encodeURIComponent(dailyCaseId)}`)
    return true
  }

  const openNextArchiveCase = () => {
    if (continuationCandidate) {
      openArchiveCase(continuationCandidate.dailyCaseId)
    }
  }

  const exitArchiveCatchUp = () => {
    setArchiveCatchUpActive(false)
    setCurrentArchiveDailyCaseId(null)
    setSelectedDailyCaseId(null)
    setIsResultModalOpen(false)
    setActiveTab('archive')
    window.history.pushState(null, '', '/archive')
  }

  const browseArchive = () => {
    blockedArchiveIdsRef.current.clear()
    setBlockedArchiveVersion((version) => version + 1)
    exitArchiveCatchUp()
  }

  useEffect(() => {
    if (
      !archiveCatchUpActive ||
      !currentArchiveDailyCaseId ||
      !game.isFinalFeedback ||
      !game.latestResult ||
      lastArchiveTerminalRef.current === currentArchiveDailyCaseId
    ) {
      return
    }

    lastArchiveTerminalRef.current = currentArchiveDailyCaseId
    void archive.refetch()
  }, [
    archive,
    archiveCatchUpActive,
    currentArchiveDailyCaseId,
    game.isFinalFeedback,
    game.latestResult,
  ])

  useEffect(() => {
    if (
      !archiveCatchUpActive ||
      !currentArchiveDailyCaseId ||
      !game.isBlocked ||
      lastArchiveBlockedRef.current === currentArchiveDailyCaseId
    ) {
      return
    }

    lastArchiveBlockedRef.current = currentArchiveDailyCaseId
    const reason = (game.unavailableReason ?? '').toLowerCase()
    const isAccessOrTransportFailure =
      reason.includes('sign in') ||
      reason.includes('auth') ||
      reason.includes('network') ||
      reason.includes('premium') ||
      reason.includes('subscription')
    if (isAccessOrTransportFailure) {
      return
    }
    blockedArchiveIdsRef.current.add(currentArchiveDailyCaseId)
    if (blockedArchiveIdsRef.current.size > 8) {
      const oldest = blockedArchiveIdsRef.current.values().next().value
      if (oldest) {
        blockedArchiveIdsRef.current.delete(oldest)
      }
    }
    setBlockedArchiveVersion((version) => version + 1)
    void archive.refetch()
  }, [
    archive,
    archiveCatchUpActive,
    currentArchiveDailyCaseId,
    game.isBlocked,
  ])

  useEffect(() => {
    if (activeTab !== 'play' && isResultModalOpen) {
      setIsResultModalOpen(false)
    }
  }, [activeTab, isResultModalOpen])

  useEffect(() => {
    console.debug('[leaderboard-runtime]', {
      mode: leaderboardMode,
      leaderboard: leaderboard.leaderboard,
      currentUserPosition: leaderboard.currentUserPosition,
      loading: leaderboard.loading,
      error: leaderboard.error,
    })
  }, [
    leaderboard.error,
    leaderboard.leaderboard,
    leaderboard.loading,
    leaderboard.currentUserPosition,
    leaderboardMode,
  ])

  const learnLibraryWithStats = useMemo(
    () => buildLearnLibraryWithStats(learnLibrary.library, userStats.report),
    [learnLibrary.library, userStats.report],
  )
  const continuationCandidate = useMemo<ArchiveContinuationCandidate | null>(() => {
    const item = recommendation.recommendation
    if (!recommendation.enabled) {
      const fallbackItems = import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION === 'false'
        ? archive.items
        : archive.globalItems
      const fallback = getNextArchiveCase(fallbackItems, recommendationExclusions)
      return fallback && fallback.status !== 'completed'
        ? { dailyCaseId: fallback.dailyCaseId, displayLabel: fallback.displayLabel, difficulty: fallback.difficulty, status: fallback.status, releaseDate: fallback.releaseDate, track: fallback.track, recommendationReason: 'progression', recommendationVersion: 'archive-v1' }
        : null
    }
    if (!item) return null
    return {
      dailyCaseId: item.dailyCaseId,
      displayLabel: item.displayLabel,
      difficulty: item.difficulty,
      status: item.status,
      recommendationReason: item.recommendationReason,
      recommendationVersion: item.recommendationVersion,
    }
  }, [recommendation.enabled, recommendation.recommendation, archive.items, archive.globalItems, recommendationExclusions])
  const waitingFallback = game.roundViewModel.mode === 'WAITING' && recommendation.enabled
    ? recommendation.error
      ? { label: 'Retry', onOpen: () => { void recommendation.refetch() }, onBrowse: browseArchive }
      : recommendation.temporarilyUnavailable
        ? { label: 'Browse archive', onOpen: browseArchive, onBrowse: browseArchive }
        : undefined
    : undefined
  const archiveContinuation = continuationCandidate
      ? {
        label: continuationCandidate.status === 'in_progress' ? 'Resume case' : 'Play next case',
        resultLabel: continuationCandidate.status === 'in_progress' ? 'Resume case' : 'Next archive case',
        onOpen: () => openArchiveCase(continuationCandidate.dailyCaseId),
        onBrowse: browseArchive,
      }
    : waitingFallback
  const archiveGameplayContext = useMemo(() => {
    if (!archiveCatchUpActive || !currentArchiveDailyCaseId) return undefined
    const item = archive.items.find((candidate) => candidate.dailyCaseId === currentArchiveDailyCaseId)
    return {
      casePublicNumber: item?.casePublicNumber ?? null,
      releaseDate: item?.releaseDate ?? null,
      difficulty: item?.difficulty ?? null,
      onBack: exitArchiveCatchUp,
    }
  }, [archive.items, archiveCatchUpActive, currentArchiveDailyCaseId])
  const archiveCatchUpResultActions =
    archiveCatchUpActive && isResultModalOpen
      ? {
          nextLabel: continuationCandidate?.displayLabel ?? null,
          caughtUp: recommendation.exhausted,
          onNextArchiveCase: openNextArchiveCase,
          onBackToArchive: exitArchiveCatchUp,
          onExitArchive: exitArchiveCatchUp,
        }
      : undefined
  const presentationState = resolvePlayPresentation({
    isFinalFeedback: game.isFinalFeedback,
    archiveActive: archiveCatchUpActive,
    hasContinuation: Boolean(continuationCandidate),
    recommendationError: Boolean(recommendation.error),
    temporarilyUnavailable: recommendation.temporarilyUnavailable,
    exhausted: recommendation.exhausted && game.isWaiting,
    noDailyScheduled: game.isWaiting && !selectedDailyCaseId,
  })
  const waitingForDaily = presentationState === 'no-daily' && !archiveCatchUpActive
  const completed = presentationState === 'daily-completed' || presentationState === 'archive-completed'
  const openPracticeRecall = () => {
    setIsResultModalOpen(false)
    learnOpenIntentCounterRef.current += 1
    setLearnOpenIntent({
      intentId: 'practice-recall:' + learnOpenIntentCounterRef.current,
      source: 'practice-challenge',
      openLatestPlayedCase: false,
      openRecallQueue: true,
    })
    setActiveTab('learn')
    window.history.pushState(null, '', '/')
  }
  const practiceCard =
    presentationState === 'exhausted' && !archiveCatchUpActive && !selectedDailyCaseId
      ? { mode: 'exhausted' as const, onPrimary: browseArchive, onReview: openPracticeRecall, onViewProgress: () => navigateToTab('learn') }
      : (waitingForDaily || completed) && !isResultModalOpen && continuationCandidate
        ? {
            mode: waitingForDaily ? 'practice' as const : archiveCatchUpActive ? 'archive-completed' as const : 'daily-completed' as const,
            candidate: continuationCandidate,
            session: practiceSessionForUser,
            onPrimary: () => openArchiveCase(continuationCandidate.dailyCaseId),
            onReview: browseArchive,
            onViewProgress: () => navigateToTab('learn'),
            onSetGoal: setPracticeGoal,
          }
        : undefined
  const startPracticeChallenge = (goal: PracticeChallengeGoal) => {
    const candidate = freshChallengeRecommendation.recommendation
    if (!candidate || !userId) {
      void freshChallengeRecommendation.refetch()
      return
    }
    if (freshChallengeRecommendation.practiceAvailability?.eligibleCountCapped === 1) goal = 1
    pendingChallengeLaunchRef.current = { token: crypto.randomUUID(), ownerUserId: userId!, expectedDailyCaseId: candidate.dailyCaseId, goal, intent: 'enroll' }
    openArchiveCase(candidate.dailyCaseId)
  }
  const continuePracticeChallenge = async () => {
    if (!practiceChallenge || practiceChallenge.status !== 'active' || practiceChallenge.completedOutcomes.length >= practiceChallenge.goal || pendingChallengeLaunchRef.current) return
    const result = await freshChallengeRecommendation.refetch()
    const candidate = result.data?.recommendation
    if (!candidate) {
      return
    }
    pendingChallengeLaunchRef.current = { token: crypto.randomUUID(), ownerUserId: practiceChallenge.ownerUserId, expectedDailyCaseId: candidate.dailyCaseId, challengeId: practiceChallenge.challengeId, intent: 'advance' }
    if (!openArchiveCase(candidate.dailyCaseId)) pendingChallengeLaunchRef.current = null
  }
  const challengePanel = (waitingForDaily || completed || game.isWaiting) && recommendation.enabled
    ? <PracticeChallengeCard
        availability={freshChallengeRecommendation.practiceAvailability}
        challenge={practiceChallenge}
        loading={freshChallengeRecommendation.isLoading}
        onStart={startPracticeChallenge}
        onContinue={() => { void continuePracticeChallenge() }}
        onRetry={() => { void freshChallengeRecommendation.refetch() }}
        onRecall={openPracticeRecall}
      />
    : undefined

  return (
    <AppGameShell
      activeTab={activeTab}
      canOpenLearn
      onChangeTab={navigateToTab}
      showPwaInstallBannerAfterCase={showPwaInstallBannerAfterCase}
      pwaInstallResetKey={pwaInstallResetKey}
      organizationName={organizationName}
    >
      {activeTab === 'play' ? (
        <PlayTabPage
          iconSet={APP_ICONS}
          roundViewModel={game.roundViewModel}
          isResultModalOpen={isResultModalOpen}
          currentStreak={currentStreak}
          organizationName={organizationName}
          onInputCharacter={game.appendGuessCharacter}
          onChangeGuess={game.changeGuess}
          onClearGuess={game.clearGuess}
          onClearSelectedSuggestion={game.clearSelectedSuggestion}
          onBackspace={game.backspaceGuess}
          onMoveSuggestionHighlight={game.moveSuggestionHighlight}
          onSelectSuggestion={(index) => {
            const suggestion = game.suggestions[index]
            if (suggestion) {
              game.selectSuggestion(suggestion)
            }
          }}
          onSelectHighlightedSuggestion={game.selectHighlightedSuggestion}
          onSubmit={game.submitGuess}
          onContinue={() => {
            setIsResultModalOpen(false)
            setPwaInstallResetKey((current) => current + 1)
            game.continueGame()
          }}
          onReload={() => {
            setPwaInstallResetKey((current) => current + 1)
            game.reloadSession()
          }}
          onCloseResultModal={() => setIsResultModalOpen(false)}
          onReviewLearning={() => {
            learnOpenIntentCounterRef.current += 1
            const latestPlayedResult = game.latestPlayedLearningResult ?? game.latestResult
            setLearnOpenIntent({
              intentId: `result-modal:${learnOpenIntentCounterRef.current}`,
              source: 'result-modal',
              sessionId: game.roundViewModel.sessionId ?? undefined,
              caseId: latestPlayedResult?.case?.id ?? game.roundViewModel.caseId ?? undefined,
              openLatestPlayedCase: true,
            })
            setIsResultModalOpen(false)
            setActiveTab('learn')
            void learnLibrary.refetch()
          }}
          onOpenLearningStats={() => {
            setIsResultModalOpen(false)
            setShowStatsOnEntry(true)
            setActiveTab('settings')
            window.history.pushState(null, '', '/')
          }}
          archiveCatchUp={archiveCatchUpResultActions}
          archiveContinuation={archiveContinuation}
          archiveContext={archiveGameplayContext}
          practiceCard={practiceCard}
          playerStats={userStats.report}
          practiceSession={practiceSessionForUser}
          onSetPracticeGoal={setPracticeGoal}
          challengePanel={challengePanel}
          practiceChallenge={practiceChallenge}
        />
      ) : null}

      {activeTab === 'learn' ? (
        <LearnTabPage
          explanation={game.explanation}
          latestResult={game.latestResult}
          latestPlayedExplanation={game.latestPlayedExplanation}
          latestPlayedResult={game.latestPlayedLearningResult}
          learnLibrary={learnLibraryWithStats}
          libraryLoading={learnLibrary.loading}
          libraryError={learnLibrary.error}
          onRetryLibrary={() => {
            void learnLibrary.refetch()
          }}
          openIntent={learnOpenIntent}
          onOpenIntentConsumed={(intentId) => {
            setLearnOpenIntent((current) =>
              current?.intentId === intentId ? null : current,
            )
          }}
          roundViewModel={game.roundViewModel}
        />
      ) : null}

      {activeTab === 'rank' ? (
        <RankTabPage
          iconSet={APP_ICONS}
          mode={leaderboardMode}
          onModeChange={setLeaderboardMode}
          leaderboard={leaderboard.leaderboard}
          loading={leaderboard.loading}
          error={leaderboard.error}
          currentUserId={leaderboard.currentUserId}
          currentUserPosition={leaderboard.currentUserPosition}
          currentStreak={currentStreak}
          organizationName={organizationName}
          accuracy={userStats.report?.totals.accuracyPct ?? null}
          onPlay={() => setActiveTab('play')}
        />
      ) : null}

      {activeTab === 'settings' ? (
        <SettingsPage
          initialScreen={showStatsOnEntry ? "stats" : undefined}
          currentStreak={currentStreak}
          bestStreak={bestStreak}
          xpTotal={shellXpTotal}
          organizationName={organizationName}
          memberships={organizations.memberships}
          statsReport={userStats.report}
          statsLoading={userStats.loading}
          statsError={userStats.error}
          onRetryStats={() => {
            void userStats.refetch()
          }}
        />
      ) : null}

      {activeTab === 'archive' ? (
        <ArchiveTabPage
          items={archive.items}
          availableMonthKeys={archive.availableMonths}
          selectedMonthKey={archive.selectedMonthKey}
          loading={archive.loading}
          error={archive.error}
          onRetry={() => {
            void archive.refetch()
          }}
          onSelectMonth={archive.selectMonth}
          onOpenCase={openArchiveCase}
          onPlayToday={() => navigateToTab('play')}
          onContinueArchive={openArchiveCase}
          continuationItem={continuationCandidate}
          recommendationLoading={recommendation.isLoading}
          recommendationError={recommendation.error ? 'Recommendation request failed' : null}
          recommendationEnabled={recommendation.enabled && recommendation.recommendation?.recommendationVersion === 'archive-v2-adaptive'}
          recommendationExhausted={recommendation.exhausted}
          recommendationTemporarilyUnavailable={recommendation.temporarilyUnavailable}
          onRetryRecommendation={() => {
            void recommendation.refetch()
          }}
          statsReport={userStats.report}
          statsLoading={userStats.loading}
          presentationV2={import.meta.env.VITE_ARCHIVE_EXPERIENCE_V2 === 'true'}
          globalItems={archive.globalItems}
          globalPending={archive.globalPending}
          globalError={archive.globalError}
        />
      ) : null}
    </AppGameShell>
  )
}
