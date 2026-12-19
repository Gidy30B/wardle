import GamePlaySection from '../GamePlaySection'
import type { RoundViewModel } from '../round.types'
import ReactResultModal from './ReactResultModal'
import type { AppIconSet } from '../../../theme/icons'
import PlayPracticeCard from './PlayPracticeCard'
import type { PracticeSession } from '../practiceSession'
import type { ArchiveContinuationCandidate } from '../game.types'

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
  }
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
  archiveCatchUp,
  archiveContinuation,
  archiveContext,
  practiceCard,
}: PlayTabPageProps) {
  return (
    <>
      {practiceCard ? <PlayPracticeCard {...practiceCard} /> : null}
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
        archiveContinuation={isResultModalOpen || archiveContext ? undefined : archiveContinuation}
        archiveContext={archiveContext}
        onOpenMenu={() => undefined}
        onOpenExplanation={() => undefined}
      />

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
        archiveContinuation={archiveContinuation}
      />
    </>
  )
}
