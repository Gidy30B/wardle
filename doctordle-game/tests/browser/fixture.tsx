import AppGameShell from '../../src/features/game/react/AppGameShell'
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ReactGamePlaySurface from '../../src/features/game/react/ReactGamePlaySurface'
import PlayTabPage from '../../src/features/game/react/PlayTabPage'
import { useGameEngine } from '../../src/features/game/useGameEngine'
import ArchiveTabPage from '../../src/features/game/react/ArchiveTabPage'
import { APP_ICONS } from '../../src/theme/icons'
import { useArchiveLaunchGuard } from '../../src/features/game/useArchiveLaunchGuard'
import './fixture.css'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
const scenario = new URLSearchParams(location.search).get('scenario') ?? 'waiting'
const assignmentId = scenario === 'cross-month' ? 'assignment-november' : 'assignment-archive-1'
const archiveStats = {
  totals: { casesCompleted: 12, solved: 10, missed: 2, accuracyPct: 83, averageAttempts: 2.4, averageCluesUsed: 2.1, averageTimeSecs: 92 },
  progress: { xpTotal: 1240, level: 4, rank: 'Learner', currentLevelXp: 240, currentStreak: 3, bestStreak: 7 },
  bySpecialty: [], byBodySystem: [], byDifficulty: [], weakAreas: [],
  recent: { lastPlayedAt: '2025-12-11T12:00:00.000Z', recentCompletedCases: 5, recentAccuracyPct: 80 },
} as any

const recommendation = { dailyCaseId: 'assignment-december', releaseDate: '2025-12-12', status: 'unplayed', difficulty: 'EASY', track: 'DAILY', displayLabel: 'December case', recommendationReason: 'progression' } as any

function viewModel(mode: 'WAITING' | 'FINAL_FEEDBACK' | 'PLAYING') {
  const isPlaying = mode === 'PLAYING'
  return { mode, loopState: mode === 'WAITING' ? 'waiting_next_case' : mode === 'PLAYING' ? 'playing' : 'round_complete', sessionId: 'session-archive', caseId: 'daily-case', casePublicNumber: 42, caseDisplayLabel: 'Archive fixture', caseTrackDisplayLabel: 'Archive', isLoading: false, totalClues: 6, revealedClueCount: isPlaying ? 1 : 0, cluesRemaining: isPlaying ? 5 : 6, visibleClues: isPlaying ? [{ id: 'clue-1', type: 'symptom', value: 'Patient has progressive exertional dyspnoea.', isNewest: true }] : [], guess: '', selectedSuggestion: null, selectedDiagnosisLabel: null, suggestions: [], suggestionsStatus: 'idle', suggestionsStatusLabel: null, highlightedSuggestionIndex: -1, canEditGuess: isPlaying, canSubmit: false, submitDisabled: true, latestAttempt: null, attemptHistory: [], attemptsCount: 0, resultAttemptsUsed: mode === 'FINAL_FEEDBACK' ? 3 : null, resultCluesUsed: mode === 'FINAL_FEEDBACK' ? 3 : null, resultWasCorrect: mode === 'FINAL_FEEDBACK' ? true : null, latestResult: null, feedbackLabel: null, finalDiagnosis: null, finalExplanation: null, outcomeTone: null, reward: { status: 'idle' }, elapsedSeconds: 0, elapsedTimeText: null, waitingCountdownText: '02:00:00', nextCaseAction: mode === 'FINAL_FEEDBACK' ? { kind: 'countdown', countdownText: '02:00:00' } : { kind: 'none' }, unavailableReason: null, canRetry: false, canOpenExplanation: false, explanationAvailable: false, diagnosisInputMode: 'registry', diagnosisSubmitMode: 'submit', dictionaryAvailability: 'available', diagnosisStatusLabel: null, diagnosisStatusTone: 'neutral', submitPromptLabel: null, hud: { statusLabel: null, xpTotal: null, level: null, viabilityRemaining: 6, viabilityTotal: 6 } } as any
}

const noop=()=>{}
function PlayLayoutFixture(){
 const scenario = new URLSearchParams(location.search).get('scenario')?.slice(7)
 const [goal,set]=useState(3)
 const mode=scenario==='active'?'PLAYING':scenario==='completed'?'FINAL_FEEDBACK':'WAITING'
 const vm=viewModel(mode)
 vm.caseTrackDisplayLabel='Daily'
 if(mode==='FINAL_FEEDBACK'){vm.visibleClues=viewModel('PLAYING').visibleClues;vm.attemptsCount=3;vm.revealedClueCount=1}
 const session={ownerUserId:'test',goal,completions:[1,2].map(n=>({sessionId:'s'+n,dailyCaseId:'c'+n,solved:n===1,attempts:n+1,completedAt:new Date().toISOString(),specialty:'Neurology'}))}
 const c={label:'Play next case',onOpen:noop,onBrowse:noop}
 const props:any={iconSet:APP_ICONS,roundViewModel:vm,isResultModalOpen:false,currentStreak:3,organizationName:null,archiveContinuation:mode==='PLAYING'?undefined:c,practiceCard:scenario!=='active'?{mode:scenario==='waiting'?'practice':'daily-completed',candidate:recommendation,session,onPrimary:noop,onReview:noop,onViewProgress:noop,onSetGoal:set}:undefined,playerStats:{...archiveStats,progress:{...archiveStats.progress,rank:"Registrar"}},practiceSession:session,onSetPracticeGoal:set,onOpenLearningStats:noop}
 return <AppGameShell activeTab="play" canOpenLearn onChangeTab={noop} showPwaInstallBannerAfterCase={false} streak={3} xpTotal={1240}><PlayTabPage {...props}/></AppGameShell>
}

function Fixture() {
  const archiveLaunchGuard = useArchiveLaunchGuard()
  const [started, setStarted] = useState<string | null>(null)
  const [launchCount, setLaunchCount] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [monthKey, setMonthKey] = useState('2025-12')
  if (scenario === 'month-switch') return <>
    <div data-testid="fixture-ready" hidden />
    <ArchiveTabPage presentationV2 recommendationEnabled continuationItem={recommendation}
      items={monthKey === '2025-12' ? [recommendation] : []}
      availableMonthKeys={['2025-12', '2025-11', '2025-10']}
      selectedMonthKey={monthKey} loading={monthKey === '2025-11'} error={null}
      onRetry={() => {}} onSelectMonth={setMonthKey} onOpenCase={setSelected}
      onContinueArchive={setSelected} />
  </>
  if (scenario === 'exhausted') return <><div data-testid="fixture-ready" hidden /> <ArchiveTabPage items={[]} availableMonthKeys={['2025-12', '2025-11']} selectedMonthKey="2025-12" loading={false} error={null} onRetry={() => {}} onSelectMonth={() => {}} onOpenCase={setSelected} onContinueArchive={setSelected} continuationItem={null} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  if (scenario === 'archive' || scenario === 'cross-month') return <><div data-testid="fixture-ready" hidden /> <ArchiveTabPage presentationV2 recommendationEnabled items={[recommendation]} availableMonthKeys={['2025-12', '2025-11']} selectedMonthKey="2025-12" loading={false} error={null} onRetry={() => {}} onSelectMonth={() => {}} onOpenCase={setSelected} onContinueArchive={setSelected} continuationItem={scenario === 'cross-month' ? { dailyCaseId: 'assignment-november', displayLabel: 'November case', difficulty: 'MEDIUM', status: 'unplayed', releaseDate: '2025-11-12', track: 'DAILY' } : recommendation} statsReport={archiveStats} statsLoading={false} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  if (scenario === 'many-cases') {
    const items = Array.from({ length: 36 }, (_, index) => ({ dailyCaseId: `case-${index + 1}`, displayLabel: `Case ${index + 1}`, releaseDate: `2025-12-${String((index % 28) + 1).padStart(2, '0')}`, status: 'unplayed', difficulty: 'EASY', track: 'DAILY' }))
    return <><div data-testid="fixture-ready" hidden /><ArchiveTabPage presentationV2 items={items as any} availableMonthKeys={['2025-12']} selectedMonthKey="2025-12" loading={false} error={null} onRetry={() => {}} onSelectMonth={() => {}} onOpenCase={setSelected} onContinueArchive={setSelected} continuationItem={null} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  }
  if (scenario === 'legacy' || scenario === 'legacy-empty') return <><div data-testid="fixture-ready" hidden /><ArchiveTabPage presentationV2={false} items={[{ dailyCaseId: 'legacy-case', releaseDate: '2025-12-12', status: 'unplayed', difficulty: 'EASY', track: 'DAILY', displayLabel: 'Legacy case' } as any]} availableMonthKeys={['2025-12']} selectedMonthKey="2025-12" loading={false} error={null} onRetry={() => {}} onSelectMonth={() => {}} onOpenCase={setSelected} onContinueArchive={setSelected} continuationItem={scenario === 'legacy' ? { dailyCaseId: 'legacy-case', displayLabel: 'Legacy case', difficulty: 'EASY', status: 'unplayed', releaseDate: '2025-12-12', track: 'DAILY' } : null} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  if (scenario === 'archive-resume-card') return <><div data-testid="fixture-ready" hidden /><ArchiveTabPage presentationV2 items={[{ dailyCaseId: 'resume-case', releaseDate: '2025-12-10', status: 'in_progress', difficulty: 'MEDIUM', track: 'DAILY', displayLabel: 'Resume archive case' } as any]} availableMonthKeys={['2025-12']} selectedMonthKey="2025-12" loading={false} error={null} onRetry={() => {}} onSelectMonth={() => {}} onOpenCase={setSelected} onContinueArchive={setSelected} continuationItem={{ dailyCaseId: 'resume-case', displayLabel: 'Resume archive case', difficulty: 'MEDIUM', status: 'in_progress', releaseDate: '2025-12-10', track: 'DAILY' }} statsReport={archiveStats} statsLoading={false} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  if (scenario === 'native-engine' || scenario === 'native-engine-resume') return <NativeEngineFixture resume={scenario === 'native-engine-resume'} />
  if (scenario === 'native-playing') return <><div data-testid="fixture-ready" hidden /><ReactGamePlaySurface iconSet={APP_ICONS} roundViewModel={viewModel('PLAYING')} currentStreak={null} organizationName={null} onChangeGuess={() => {}} onSelectSuggestion={() => {}} onMoveSuggestionHighlight={() => {}} onSelectHighlightedSuggestion={() => false} onSubmit={() => {}} onReload={() => {}} archiveContext={{ casePublicNumber: 42, releaseDate: '2025-12-12', difficulty: 'EASY', onBack: () => setSelected('archive') }} />{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
  const isDailyComplete = scenario === 'daily-complete' || scenario === 'daily-resume'
  const label = scenario === 'resume' || scenario === 'daily-resume' ? 'Resume case' : isDailyComplete ? 'Play next case' : scenario === 'temporary' ? 'Browse archive' : scenario === 'error' ? 'Retry' : scenario === 'exhausted' ? 'Explore Learn' : 'Play archive case'
  const start = () => {
    if (!archiveLaunchGuard.tryAcquire(assignmentId)) return
    setLaunchCount((count) => count + 1)
    setStarted(assignmentId)
  }
  return <><div data-testid="fixture-ready" hidden /> <ReactGamePlaySurface iconSet={APP_ICONS} roundViewModel={viewModel(isDailyComplete ? 'FINAL_FEEDBACK' : 'WAITING')} currentStreak={null} organizationName={null} onChangeGuess={() => {}} onSelectSuggestion={() => {}} onMoveSuggestionHighlight={() => {}} onSelectHighlightedSuggestion={() => false} onSubmit={() => {}} onReload={start} archiveContinuation={{ label, resultLabel: label, onOpen: start, onBrowse: () => setSelected('archive') }} />{started ? <output data-testid="started-assignment">Session started: {started}</output> : null}<output data-testid="launch-count">Launches: {launchCount}</output>{selected ? <output data-testid="selected-assignment">Selected: {selected}</output> : null}</>
}

function NativeEngineFixture({ resume }: { resume: boolean }) {
  const game = useGameEngine({ dailyCaseId: 'assignment-archive-1' })
  const [resultModalOpen, setResultModalOpen] = useState(false)
  const wasFinalFeedback = useRef(false)

  useEffect(() => {
    if (game.isFinalFeedback && !wasFinalFeedback.current) {
      setResultModalOpen(true)
    }
    wasFinalFeedback.current = game.isFinalFeedback
  }, [game.isFinalFeedback])

  return (
    <>
      <div data-testid="fixture-ready" hidden />
      <output data-testid="engine-session">{game.sessionId ?? ''}</output>
      <output data-testid="engine-assignment">{game.caseData?.id ?? ''}</output>
      <output data-testid="engine-clue-index">{game.clueIndex}</output>
      <output data-testid="engine-attempt-count">{game.attempts.length}</output>
      <PlayTabPage
        iconSet={APP_ICONS}
        roundViewModel={game.roundViewModel}
        isResultModalOpen={resultModalOpen}
        currentStreak={null}
        organizationName={null}
        onInputCharacter={game.appendGuessCharacter}
        onChangeGuess={game.changeGuess}
        onClearGuess={game.clearGuess}
        onClearSelectedSuggestion={game.clearSelectedSuggestion}
        onBackspace={game.backspaceGuess}
        onMoveSuggestionHighlight={game.moveSuggestionHighlight}
        onSelectSuggestion={(index) => {
          const suggestion = game.suggestions[index]
          if (suggestion) game.selectSuggestion(suggestion)
        }}
        onSelectHighlightedSuggestion={game.selectHighlightedSuggestion}
        onSubmit={game.submitGuess}
        onContinue={game.continueGame}
        onReload={game.reloadSession}
        onCloseResultModal={() => setResultModalOpen(false)}
        onReviewLearning={() => undefined}
        archiveContinuation={resume ? undefined : { label: 'Resume case', onOpen: game.reloadSession, onBrowse: () => undefined }}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}>{scenario?.startsWith('layout-') ? <PlayLayoutFixture /> : <Fixture />}</QueryClientProvider></StrictMode>)
