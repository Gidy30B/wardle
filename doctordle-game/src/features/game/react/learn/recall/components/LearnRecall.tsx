import { useEffect, useRef, useMemo, useState, type ReactNode } from "react";
import { SpecialtyIcon } from "../../../specialties/SpecialtyIcon";
import { coerceStructuredExplanation } from "../../../../gameExplanation";
import type { ClinicalClue, LearnLibraryCase } from "../../../../game.types";
import type {
  LearnConfidence,
  LearnReviewState,
  LearnReviewStateByCaseKey,
  RecallAnswerOption,
} from "../../learn.types";
import {
  CLUE_TYPE_COPY,
  CLUE_TYPE_TEXT_TONES,
  CONFIDENCE_COPY,
  CONFIDENCE_REVIEW_DAYS,
} from "../../learn.constants";
import {
  addDays,
  buildRecallAnswerOptions,
  createEmptyLearnReviewState,
  filterRecallAnswerOptions,
  getDifferentialReason,
  getDifferentialTitle,
  getExplanationDifferentials,
  getCaseDiagnosisLabel,
  getLearnReviewCaseKey,
  getRecallDiagnosisOptionId,
  getCaseSpecialty,
  isRecallTextMatch,
  sortClues,
  splitReasoning,
} from "../../domain/learnDomain";
import { ReviewSection } from "../../detail/shared";
import {
  findExactDiagnosisSelection,
  searchDiagnosisAutocomplete,
  useDiagnosisDictionaryIndex,
} from "../../../../diagnosis";
import { useDiagnosisEducation } from "../../../../useDiagnosisEducation";

export function AdaptiveRecallQueueController({
  queue,
  reviewStateByCaseKey,
  studyQueueIndex,
  onChangeIndex,
  onExit,
  onUpdateReviewState,
}: {
  queue: LearnLibraryCase[];
  reviewStateByCaseKey: LearnReviewStateByCaseKey;
  studyQueueIndex: number;
  onChangeIndex: (index: number) => void;
  onExit: () => void;
  onUpdateReviewState: (
    item: LearnLibraryCase,
    updater: (current: LearnReviewState) => LearnReviewState,
  ) => void;
}) {
  const item = queue[studyQueueIndex] ?? queue[0];
  const canGoPrevious = studyQueueIndex > 0;
  const canGoNext = studyQueueIndex < queue.length - 1;

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-[2147483647] isolate flex h-[100dvh] min-h-0 w-screen min-w-0 flex-col overflow-hidden bg-[var(--wardle-color-charcoal)] lg:hidden">
      <DiagnosisRecallSurface
        key={item.dailyCaseId}
        item={item}
        allCases={queue}
        queueIndex={studyQueueIndex}
        queueSize={queue.length}
        reviewStateByCaseKey={reviewStateByCaseKey}
        reviewState={
          reviewStateByCaseKey[getLearnReviewCaseKey(item)] ??
          createEmptyLearnReviewState()
        }
        onExit={onExit}
        onPrevious={
          canGoPrevious ? () => onChangeIndex(studyQueueIndex - 1) : undefined
        }
        onNext={
          canGoNext ? () => onChangeIndex(studyQueueIndex + 1) : undefined
        }
        onUpdateReviewState={(updater) => onUpdateReviewState(item, updater)}
      />
    </div>
  );
}

// ─── DiagnosisRecallSurface ────────────────────────────────────────────────

export function DiagnosisRecallSurface({
  item,
  allCases,
  queueIndex,
  queueSize,
  reviewStateByCaseKey,
  reviewState,
  onExit,
  onPrevious,
  onNext,
  onUpdateReviewState,
}: {
  item: LearnLibraryCase;
  allCases: LearnLibraryCase[];
  queueIndex: number;
  queueSize: number;
  reviewStateByCaseKey: LearnReviewStateByCaseKey;
  reviewState: LearnReviewState;
  onExit: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onUpdateReviewState: (
    updater: (current: LearnReviewState) => LearnReviewState,
  ) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [desktop, setDesktop] = useState(false);
  const [recallPhase, setRecallPhase] = useState<
    "question" | "answer" | "complete"
  >("question");
  const [visibleClueCount, setVisibleClueCount] = useState(1);
  const [query, setQuery] = useState("");
  const [selectedOption, setSelectedOption] =
    useState<RecallAnswerOption | null>(null);
  const [committedAnswer, setCommittedAnswer] = useState("");
  const [committedAnswerId, setCommittedAnswerId] = useState<
    string | undefined
  >(undefined);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [hasRatedCurrentCard, setHasRatedCurrentCard] = useState(false);
  const { index: diagnosisIndex, availability: diagnosisAvailability } =
    useDiagnosisDictionaryIndex();

  const fallbackAnswerOptions = useMemo(
    () => buildRecallAnswerOptions(allCases, item),
    [allCases, item],
  );
  const correctDiagnosisRegistryId = useMemo(
    () =>
      findExactDiagnosisSelection(
        diagnosisIndex,
        getCaseDiagnosisLabel(item),
      )?.diagnosisRegistryId,
    [diagnosisIndex, item],
  );
  const fallbackCorrectDiagnosisId = getRecallDiagnosisOptionId(item);
  const wasCorrect = committedAnswerId
    ? correctDiagnosisRegistryId
      ? committedAnswerId === correctDiagnosisRegistryId ||
        isRecallTextMatch(committedAnswer, item)
      : committedAnswerId === fallbackCorrectDiagnosisId ||
        isRecallTextMatch(committedAnswer, item)
    : isRecallTextMatch(committedAnswer, item);

  const sortedClues = useMemo(
    () => sortClues(item.case.clues),
    [item.case.clues],
  );

  const matchingOptions = useMemo(() => {
    const registryOptions = searchDiagnosisAutocomplete(
      diagnosisIndex,
      query,
      5,
    ).map((suggestion) => ({
      id: suggestion.diagnosisRegistryId,
      registryId: suggestion.diagnosisRegistryId,
      label: suggestion.displayLabel,
      aliases: [],
      matchKind: suggestion.matchKind,
    }));

    if (registryOptions.length > 0 || diagnosisAvailability === "ready") {
      return registryOptions;
    }

    return filterRecallAnswerOptions(fallbackAnswerOptions, query).slice(0, 5);
  }, [diagnosisAvailability, diagnosisIndex, fallbackAnswerOptions, query]);
  const committedLabel = selectedOption?.label ?? query.trim();

  const ratedCount = allCases.filter(
    (c) => reviewStateByCaseKey[getLearnReviewCaseKey(c)]?.confidence,
  ).length;
  const canAdvanceFromAnswer = recallPhase === "answer" && hasRatedCurrentCard;
  const isFinalCase = queueIndex >= queueSize - 1;

  const rateRecallConfidence = (confidence: LearnConfidence) => {
    const reviewedAt = new Date();
    const shouldCount = !hasRatedCurrentCard;
    setHasRatedCurrentCard(true);
    onUpdateReviewState((current) => ({
      ...current,
      confidence,
      recallAttempts: current.recallAttempts + (shouldCount ? 1 : 0),
      recallCorrect:
        current.recallCorrect + (shouldCount && wasCorrect ? 1 : 0),
      lastAnswer: committedAnswer,
      lastSelectedDiagnosisId: committedAnswerId,
      lastWasCorrect: wasCorrect,
      lastReviewedAt: reviewedAt.toISOString(),
      nextReviewAt: addDays(
        reviewedAt,
        CONFIDENCE_REVIEW_DAYS[confidence],
      ).toISOString(),
    }));
  };

  const handleCommitAnswer = () => {
    if (!committedLabel) return;
    setCommittedAnswer(committedLabel);
    setCommittedAnswerId(selectedOption?.id);
    setRecallPhase("answer");
  };

  const resetCard = () => {
    setRecallPhase("question");
    setVisibleClueCount(1);
    setQuery("");
    setSelectedOption(null);
    setCommittedAnswer("");
    setCommittedAnswerId(undefined);
    setHasRatedCurrentCard(false);
  };

  const goPrevious = () => {
    if (!onPrevious) return;
    resetCard();
    onPrevious();
  };

  const goNext = () => {
    if (!canAdvanceFromAnswer) return;
    if (onNext) {
      resetCard();
      onNext();
      return;
    }
    setRecallPhase("complete");
  };

  const complete = recallPhase === "complete";
  useEffect(() => {
    const node = host.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const screen = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(screen.matches && node.clientWidth >= 900);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    screen.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      screen.removeEventListener("change", update);
    };
  }, [complete]);

  if (complete) {
    return (
      <div className="relative flex h-full min-h-0 min-w-0 flex-col overflow-y-auto bg-[#0e0f1a] px-4 lg:mx-auto lg:w-full lg:max-w-xl lg:overflow-y-auto">
        <RecallCompletionScreen
          queue={allCases}
          reviewStateByCaseKey={reviewStateByCaseKey}
          onDone={onExit}
        />
      </div>
    );
  }

  const answer = (
          <RecallAnswerCard
            key={`${item.dailyCaseId}-answer`}
            item={item}
            inlineRating={desktop}
            committedAnswer={committedAnswer}
            wasCorrect={wasCorrect}
            reviewState={reviewState}
            onRateConfidence={rateRecallConfidence}
          />
  );
  const composer = (
        <RecallAnswerComposer
          query={query}
          selectedOption={selectedOption}
          matchingOptions={matchingOptions}
          remainingClues={0}
          canCommit={Boolean(committedLabel)}
          onChangeQuery={(value) => {
            setQuery(value);
            setSelectedOption(null);
          }}
          onSelectOption={(option) => {
            setSelectedOption(option);
            setQuery(option.label);
          }}
          onRevealNextClue={() =>
            setVisibleClueCount((count) =>
              Math.min(count + 1, sortedClues.length),
            )
          }
          onCommit={handleCommitAnswer}
        />
  );
  const footer = (
        <RecallAnswerFooter
          canAdvance={canAdvanceFromAnswer}
          isFinal={isFinalCase}
          hasPrevious={Boolean(onPrevious)}
          onRetry={resetCard}
          onNext={goNext}
          onPrevious={goPrevious}
        />
  );

  return (
    <div ref={host} className="relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[#0e0f1a]">
      <RecallWorkspace
        key={item.sessionId}
        desktop={desktop}
        specialty={getCaseSpecialty(item).label}
        position={queueIndex + 1}
        total={queueSize}
        clues={sortedClues}
        shown={visibleClueCount}
        onReveal={() => setVisibleClueCount((n) => Math.min(n + 1, sortedClues.length))}
        onExit={() => setShowExitConfirm(true)}
        reviewing={recallPhase === "answer"}
        panel={recallPhase === "answer" ? <>{answer}{desktop && footer}</> : composer}
        ratingBar={
          <RecallRatingBar
            selected={hasRatedCurrentCard ? reviewState.confidence : undefined}
            onRate={rateRecallConfidence}
            onRetry={resetCard}
            onPrevious={onPrevious ? goPrevious : undefined}
            onNext={goNext}
            canAdvance={canAdvanceFromAnswer}
            isFinal={isFinalCase}
          />
        }
      />
      {showExitConfirm && (
        <div className="wardle-learn-fade absolute inset-0 z-50 flex items-end justify-center bg-black/60 px-5 pb-8">
          <div className="wardle-learn-slide-up max-h-full overflow-y-auto w-full lg:max-w-md rounded-[22px] border border-white/[0.1] bg-[#1a1b2c] p-5">
            <p className="text-[15px] font-black text-white/90">
              Exit review queue?
            </p>
            <p className="mt-1.5 text-[13px] leading-[1.6] text-white/40">
              You've rated {ratedCount} of {queueSize} cases. Progress is saved
              automatically.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="rounded-[14px] border border-white/[0.08] bg-white/[0.04] py-3.5 text-[14px] font-bold text-white/50 transition active:scale-[0.98]"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-[14px] border border-[rgba(0,180,166,0.25)] bg-[rgba(0,180,166,0.12)] py-3.5 text-[14px] font-bold text-[var(--wardle-color-teal)] transition active:scale-[0.98]"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function RecallCompletionScreen({
  queue,
  reviewStateByCaseKey,
  onDone,
}: {
  queue: LearnLibraryCase[];
  reviewStateByCaseKey: LearnReviewStateByCaseKey;
  onDone: () => void;
}) {
  const counts = queue.reduce(
    (acc, item) => {
      const confidence =
        reviewStateByCaseKey[getLearnReviewCaseKey(item)]?.confidence;
      if (confidence) acc[confidence] += 1;
      return acc;
    },
    { again: 0, hard: 0, good: 0, easy: 0 } as Record<
      LearnConfidence,
      number
    >,
  );

  const reviewedCount = counts.again + counts.hard + counts.good + counts.easy;

  return (
    <section className="wardle-learn-slide-up flex min-h-full flex-col items-center justify-center px-1 py-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.1)] font-brand-mono text-4xl font-black text-[var(--wardle-color-teal)]">
        ✓
      </div>
      <h2 className="mt-5 text-2xl font-black tracking-[-0.02em] text-white/92">
        Session done!
      </h2>
      <p className="mt-2 max-w-[280px] text-[13px] leading-6 text-white/46">
        You've reviewed {reviewedCount || queue.length} case
        {(reviewedCount || queue.length) === 1 ? "" : "s"} due today. Next
        sessions are scheduled based on your ratings.
      </p>

      <div className="mt-6 grid w-full grid-cols-2 gap-2">
        <RecallCompletionStat label="Easy" value={counts.easy} tone="blue" />
        <RecallCompletionStat label="Good" value={counts.good} tone="teal" />
        <RecallCompletionStat label="Hard" value={counts.hard} tone="amber" />
        <RecallCompletionStat label="Again" value={counts.again} tone="rose" />
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-6 w-full rounded-[14px] bg-[var(--wardle-color-teal)] px-4 py-4 text-[15px] font-black text-white transition active:scale-[0.98]"
      >
        Back to Learn
      </button>
    </section>
  );
}

export function RecallCompletionStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "blue" | "teal" | "amber" | "rose";
}) {
  const toneClass =
    tone === "blue"
      ? "text-blue-300"
      : tone === "teal"
        ? "text-[var(--wardle-color-teal)]"
        : tone === "amber"
          ? "text-[var(--wardle-color-amber)]"
          : "text-rose-300";

  return (
    <div className="rounded-[14px] border border-white/[0.1] bg-[#1e2030] px-3 py-4">
      <div
        className={`font-brand-mono text-[22px] font-black leading-none ${toneClass}`}
      >
        {value}
      </div>
      <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-white/28">
        {label}
      </div>
    </div>
  );
}

export function RecallProgressTrack({
  queue,
  queueIndex,
  queueSize,
  reviewStateByCaseKey,
}: {
  queue: LearnLibraryCase[];
  queueIndex: number;
  queueSize: number;
  reviewStateByCaseKey: LearnReviewStateByCaseKey;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <div className="flex min-w-0 flex-1 items-center gap-[3px]">
        {queue.map((queueItem, index) => {
          const state = reviewStateByCaseKey[getLearnReviewCaseKey(queueItem)];
          const confidence = state?.confidence;
          const current = index === queueIndex;
          const tone = getRecallProgressTone(confidence);
          return (
            <span
              key={queueItem.dailyCaseId || queueItem.sessionId || index}
              className={`flex-1 rounded-full transition-all duration-300 ${
                current
                  ? "h-1.5 bg-[var(--wardle-color-teal)]"
                  : `h-1 ${tone}`
              }`}
            />
          );
        })}
      </div>
      <span className="ml-1.5 shrink-0 font-brand-mono text-[10px] text-white/28">
        {queueIndex + 1}/{queueSize}
      </span>
    </div>
  );
}

export function getRecallProgressTone(confidence: LearnConfidence | undefined) {
  if (confidence === "again") return "bg-rose-400/60";
  if (confidence === "hard") return "bg-[rgba(244,162,97,0.6)]";
  if (confidence === "good") return "bg-[rgba(0,180,166,0.5)]";
  if (confidence === "easy") return "bg-blue-400/60";
  return "bg-white/[0.08]";
}

export function RecallQuestionContent({
  item,
  sortedClues,
  visibleClueCount,
}: {
  item: LearnLibraryCase;
  sortedClues: ClinicalClue[];
  visibleClueCount: number;
}) {
  const visibleClues = sortedClues.slice(0, visibleClueCount);
  const specialty = getCaseSpecialty(item);

  return (
    <section className="wardle-learn-slide-up min-w-0 pb-2">
      <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
        <span className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--wardle-color-teal)]">
          {specialty.label}
        </span>
        <span className="shrink-0 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 font-brand-mono text-[9px] font-bold text-white/28">
          {visibleClueCount}/{sortedClues.length} clues
        </span>
      </div>

      <div className="mb-4">
        <h2 className="mt-1.5 text-[20px] font-black leading-tight tracking-[-0.02em] text-white/92">
          What's the diagnosis?
        </h2>
      </div>

      <div className="space-y-2">
        {visibleClues.map((clue, index) => (
          <RecallClueCard
            key={clue.id}
            clue={clue}
            index={index}
            active={index === visibleClues.length - 1}
          />
        ))}
        {sortedClues.slice(visibleClueCount).map((clue, lockedIndex) => {
          const clueNumber = visibleClueCount + lockedIndex + 1;
          return (
            <article
              key={clue.id}
              className="rounded-[18px] border border-dashed border-white/10 bg-white/[0.025] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.06] bg-white/[0.035] text-xs font-bold text-white/24">
                  {clueNumber}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="h-2.5 w-24 rounded-full bg-white/[0.055]" />
                  <div className="mt-3 h-2.5 w-full rounded-full bg-white/[0.045]" />
                  <div className="mt-2 h-2.5 w-3/4 rounded-full bg-white/[0.04]" />
                </div>
                <span className="shrink-0 text-xs text-white/[0.15]" aria-hidden="true">
                  🔒
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function RecallAnswerComposer({
  query,
  selectedOption,
  matchingOptions,
  remainingClues,
  canCommit,
  onChangeQuery,
  onSelectOption,
  onRevealNextClue,
  onCommit,
}: {
  query: string;
  selectedOption: RecallAnswerOption | null;
  matchingOptions: RecallAnswerOption[];
  remainingClues: number;
  canCommit: boolean;
  onChangeQuery: (value: string) => void;
  onSelectOption: (option: RecallAnswerOption) => void;
  onRevealNextClue: () => void;
  onCommit: () => void;
}) {
  const showOptions = query.trim().length > 0 && matchingOptions.length > 0;

  return (
    <div className="group-[.recall-mobile]/mobile:p-0 group-[.recall-mobile]/mobile:border-none group-[.recall-mobile]/mobile:shadow-none shrink-0 border-t border-[rgba(0,180,166,0.14)] bg-[#11121e]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3 shadow-[0_-18px_45px_rgba(0,0,0,0.28)] backdrop-blur">
      {remainingClues > 0 && (
        <button
          type="button"
          onClick={onRevealNextClue}
          className="mb-3 flex w-full items-center gap-3 rounded-[14px] border border-[rgba(244,162,97,0.18)] bg-[rgba(244,162,97,0.07)] px-3.5 py-2.5 text-left transition hover:bg-[rgba(244,162,97,0.1)] active:scale-[0.99]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[rgba(244,162,97,0.24)] bg-[rgba(244,162,97,0.1)] font-brand-mono text-[12px] font-black text-[var(--wardle-color-amber)]">
            +
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-black text-[var(--wardle-color-mint)]">
              Reveal next clue
            </span>
            <span className="font-brand-mono text-[10px] text-[rgba(244,162,97,0.58)]">
              {remainingClues} remaining
            </span>
          </span>
          <span className="text-[16px] text-[var(--wardle-color-amber)]/55">
            ›
          </span>
        </button>
      )}

      {showOptions && (
        <div className="mb-2 max-h-[var(--recall-list-height,180px)] overflow-y-auto overscroll-contain rounded-[14px] border border-[rgba(0,180,166,0.16)] bg-[#191b2a]">
          {matchingOptions.map((option, index) => {
            const active = selectedOption?.id === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectOption(option)}
                className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition ${
                  index < matchingOptions.length - 1
                    ? "border-b border-white/[0.06]"
                    : ""
                } ${
                  active
                    ? "bg-[rgba(0,180,166,0.13)] text-[var(--wardle-color-mint)]"
                    : "text-white/56 hover:bg-white/[0.04]"
                }`}
              >
                <span className="min-w-0 truncate text-[13px] font-bold">
                  {option.label}
                </span>
                {active && (
                  <span className="shrink-0 rounded-full border border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.12)] px-2 py-0.5 font-brand-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--wardle-color-teal)]">
                    Selected
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div
        className={`flex h-[52px] items-stretch overflow-hidden group-[.recall-desk]/desk:h-auto group-[.recall-desk]/desk:flex-col group-[.recall-desk]/desk:gap-3 group-[.recall-desk]/desk:overflow-visible group-[.recall-desk]/desk:border-none group-[.recall-desk]/desk:bg-transparent rounded-[15px] border transition-colors ${
          canCommit
            ? "border-[rgba(0,180,166,0.34)] bg-[rgba(0,180,166,0.06)]"
            : "border-white/[0.09] bg-[#191b2a]"
        }`}
      >
        <input
          value={query}
          onChange={(event) => onChangeQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && canCommit) onCommit();
          }}
          aria-label="Your diagnosis"
          placeholder="Enter diagnosis…"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent px-3 text-base focus:ring-2 focus:ring-inset focus:ring-teal-300 font-bold text-[var(--wardle-color-mint)] outline-none placeholder:text-white/60 group-[.recall-desk]/desk:min-h-14 group-[.recall-desk]/desk:rounded-xl group-[.recall-desk]/desk:border group-[.recall-desk]/desk:border-slate-600 group-[.recall-desk]/desk:bg-[#101421]"
        />
        <div className="my-[10px] w-px shrink-0 bg-white/[0.09] group-[.recall-desk]/desk:hidden" />
        <button
          type="button"
          onClick={onCommit}
          disabled={!canCommit}
          className={`shrink-0 px-5 text-[13px] font-black tracking-[0.01em] group-[.recall-desk]/desk:min-h-12 group-[.recall-desk]/desk:rounded-xl group-[.recall-desk]/desk:bg-teal-300 group-[.recall-desk]/desk:text-base group-[.recall-desk]/desk:text-teal-950 transition disabled:opacity-30 active:scale-[0.97] ${
            canCommit
              ? "bg-teal-300 text-teal-950"
              : "text-white/30"
          }`}
        >
          Submit
        </button>
      </div>

      <p className="mt-2 text-center font-brand-mono text-[10px] text-white/65 group-[.recall-mobile]/mobile:hidden">
        {canCommit
          ? "Submit locks your answer"
          : "Commit a diagnosis when ready"}
      </p>
    </div>
  );
}

function RecallAnswerFooter({
  canAdvance,
  isFinal,
  hasPrevious,
  onRetry,
  onNext,
  onPrevious,
}: {
  canAdvance: boolean;
  isFinal: boolean;
  hasPrevious: boolean;
  onRetry: () => void;
  onNext: () => void;
  onPrevious: () => void;
}) {
  return (
    <div className="shrink-0 border-t border-white/[0.08] bg-[#11121e] px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="flex h-[52px] shrink-0 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] px-5 text-[13px] font-bold text-white/40 transition hover:bg-white/[0.07] active:scale-[0.98]"
        >
          Retry
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canAdvance}
          className={`flex h-[52px] flex-1 items-center justify-between gap-3 rounded-[14px] border px-4 transition active:scale-[0.98] ${
            canAdvance
              ? "border-[rgba(0,180,166,0.28)] bg-[rgba(0,180,166,0.12)] hover:bg-[rgba(0,180,166,0.16)]"
              : "border-white/[0.06] bg-white/[0.02]"
          }`}
        >
          <div className="min-w-0 text-left">
            <span
              className={`block text-[14px] font-black transition ${
                canAdvance ? "text-[var(--wardle-color-teal)]" : "text-white/24"
              }`}
            >
              {isFinal ? "Finish session" : "Next case"}
            </span>
            <span
              className={`block font-brand-mono text-[9px] uppercase tracking-[0.1em] transition ${
                canAdvance ? "text-[rgba(0,180,166,0.5)]" : "text-white/20"
              }`}
            >
              {canAdvance
                ? isFinal
                  ? "View session summary"
                  : "Continue review"
                : "Rate your recall below"}
            </span>
          </div>
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] transition ${
              canAdvance
                ? "bg-[rgba(0,180,166,0.2)] text-[var(--wardle-color-teal)]"
                : "bg-white/[0.04] text-white/20"
            }`}
          >
            {canAdvance ? "›" : "·"}
          </span>
        </button>
      </div>

      {hasPrevious && (
        <button
          type="button"
          onClick={onPrevious}
          className="mt-2.5 w-full text-center font-brand-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white/22 transition hover:text-white/40"
        >
          ← Previous case
        </button>
      )}
    </div>
  );
}

export function RecallClueCard({
  clue,
  index,
  active,
}: {
  clue: ClinicalClue;
  index: number;
  active: boolean;
}) {
  const typeCopy = CLUE_TYPE_COPY[clue.type];

  return (
    <div
      className={`flex min-w-0 gap-3 rounded-[13px] border px-3 py-3 transition-all ${
        active
          ? "wardle-learn-slide-up border-[rgba(0,180,166,0.22)] bg-[rgba(0,180,166,0.07)]"
          : "border-white/[0.07] bg-white/[0.025]"
      }`}
    >
      <div
        className={`mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border font-brand-mono text-[9px] font-black ${typeCopy.tone}`}
      >
        {typeCopy.abbr}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`font-brand-mono text-[9px] font-bold uppercase tracking-[0.12em] ${
            active ? "text-[var(--wardle-color-teal)]/60" : "text-white/24"
          }`}
        >
          {typeCopy.label} · Clue {index + 1}
        </p>
        <p
          className={`mt-1 break-words text-[13px] leading-[1.55] ${
            active ? "text-white/84" : "text-white/46"
          }`}
        >
          {clue.value}
        </p>
      </div>
    </div>
  );
}

// ─── RecallAnswerCard ─────────────────────────────────────────────────────────

export function RecallAnswerCard({
  inlineRating = true,
  item,
  committedAnswer,
  wasCorrect,
  reviewState,
  onRateConfidence,
}: {
  item: LearnLibraryCase;
  inlineRating?: boolean;
  committedAnswer: string;
  wasCorrect: boolean;
  reviewState: LearnReviewState;
  onRateConfidence: (confidence: LearnConfidence) => void;
}) {
  const explanation = coerceStructuredExplanation(item.case.explanation ?? {});
  const differentials = useMemo(
    () => getExplanationDifferentials(item.case.explanation),
    [item.case.explanation],
  );
  const sortedClues = useMemo(
    () => sortClues(item.case.clues),
    [item.case.clues],
  );
  const reasoningSteps = useMemo(
    () => splitReasoning(explanation?.reasoning ?? ""),
    [explanation?.reasoning],
  );
  const diagnosisRegistryId = getRecallDiagnosisRegistryId(item);
  const { education } = useDiagnosisEducation(diagnosisRegistryId);
  const recallPrompts = useMemo(
    () => normalizeRecallPrompts(education?.recallPrompts).slice(0, 3),
    [education?.recallPrompts],
  );

  const [showClues, setShowClues] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const [showDifferentials, setShowDifferentials] = useState(false);
  return (
    <section className="wardle-learn-slide-up flex min-w-0 flex-col gap-4 pb-2">
      <div
        className={`flex items-center gap-3.5 rounded-[16px] border px-4 py-3.5 ${
          wasCorrect
            ? "border-[rgba(0,180,166,0.22)] bg-[rgba(0,180,166,0.08)]"
            : "border-rose-400/[0.22] bg-rose-400/[0.07]"
        }`}
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[16px] font-black ${
            wasCorrect
              ? "bg-[rgba(0,180,166,0.18)] text-[var(--wardle-color-teal)]"
              : "bg-rose-400/[0.16] text-rose-300"
          }`}
        >
          {wasCorrect ? "✓" : "✗"}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={`font-brand-mono text-[10px] font-black uppercase tracking-[0.14em] ${
              wasCorrect ? "text-[var(--wardle-color-teal)]" : "text-rose-300"
            }`}
          >
            {wasCorrect ? "Correct" : "Incorrect"}
          </p>
          <p className="mt-0.5 break-words text-[13px] text-white/50">
            You answered:{" "}
            <span className="font-bold text-white/80">{committedAnswer}</span>
          </p>
        </div>
      </div>

      <div className="rounded-[18px] border border-[rgba(0,180,166,0.18)] bg-[rgba(0,180,166,0.06)] px-4 py-4">
        <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--wardle-color-teal)]/60">
          Diagnosis
        </p>
        <h2 className="mt-2 break-words text-2xl font-black leading-tight tracking-tight text-[var(--wardle-color-mint)]">
          {getCaseDiagnosisLabel(item)}
        </h2>
        {explanation?.summary && (
          <p className="mt-3 border-t border-white/[0.06] pt-3 text-sm leading-6 text-white/56">
            {explanation.summary}
          </p>
        )}
      </div>

      {recallPrompts.length ? (
        <QuickRecallSection prompts={recallPrompts} />
      ) : null}

      {explanation?.keyFindings.length ? (
        <ReviewSection title="Key Findings" tone="teal">
          <div className="space-y-1.5">
            {explanation.keyFindings.map((finding) => (
              <div
                key={finding}
                className="flex min-w-0 gap-2.5 rounded-[10px] border border-white/[0.05] bg-white/[0.03] px-3 py-2.5"
              >
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--wardle-color-teal)]/60" />
                <span className="min-w-0 break-words text-sm leading-6 text-white/64">
                  {finding}
                </span>
              </div>
            ))}
          </div>
        </ReviewSection>
      ) : null}

      <RecallDisclosure
        label={`Clue trail · ${sortedClues.length} clues`}
        open={showClues}
        onToggle={() => setShowClues((value) => !value)}
      >
        <div className="space-y-2">
          {sortedClues.map((clue, index) => {
            const typeCopy = CLUE_TYPE_COPY[clue.type];
            const wasUsed = index < item.playerResult.attemptsUsed;
            return (
              <span
                key={clue.id}
                className={`flex w-full min-w-0 items-start gap-2 rounded-xl border p-3 text-[15px] leading-6 ${
                  wasUsed
                    ? "border-white/[0.09] bg-white/[0.045] text-slate-100"
                    : "border-white/[0.04] bg-white/[0.02] text-slate-300"
                }`}
              >
                <span
                  className={`shrink-0 font-brand-mono text-[11px] font-black ${
                    wasUsed ? CLUE_TYPE_TEXT_TONES[clue.type] : "text-slate-400"
                  }`}
                >
                  {typeCopy.abbr}
                </span>
                <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{clue.value}</span>
              </span>
            );
          })}
        </div>
      </RecallDisclosure>

      {reasoningSteps.length ? (
        <RecallDisclosure
          label={`Reasoning chain · ${reasoningSteps.length} steps`}
          open={showReasoning}
          onToggle={() => setShowReasoning((value) => !value)}
        >
          <div className="overflow-hidden rounded-[12px] border border-white/[0.05] bg-white/[0.025]">
            {reasoningSteps.map((step, index) => (
              <div
                key={`${index}-${step}`}
                className={`flex min-w-0 gap-3 px-3 py-3 ${
                  index < reasoningSteps.length - 1
                    ? "border-b border-white/[0.05]"
                    : ""
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[rgba(0,180,166,0.13)] font-brand-mono text-[9px] font-black text-[var(--wardle-color-teal)]">
                  {index + 1}
                </span>
                <p className="min-w-0 break-words text-xs leading-5 text-white/56">
                  {step}
                </p>
              </div>
            ))}
          </div>
        </RecallDisclosure>
      ) : null}

      {differentials.length ? (
        <RecallDisclosure
          label={`Why not · ${differentials.length} ruled out`}
          open={showDifferentials}
          onToggle={() => setShowDifferentials((value) => !value)}
        >
          <div className="space-y-1.5">
            {differentials.map((differential, index) => {
              const title = getDifferentialTitle(differential);
              const reason = getDifferentialReason(differential);
              return (
                <div
                  key={`${title}-${index}`}
                  className="rounded-[12px] border border-white/[0.05] bg-white/[0.025] px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-bold text-[var(--wardle-color-mint)]">
                      {title}
                    </p>
                    <span className="shrink-0 rounded-full border border-rose-400/[0.2] bg-rose-400/[0.08] px-2 py-0.5 font-brand-mono text-[9px] font-bold uppercase tracking-[0.1em] text-rose-300">
                      Ruled out
                    </span>
                  </div>
                  {reason && (
                    <p className="mt-1.5 break-words text-xs leading-5 text-white/40">
                      {reason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </RecallDisclosure>
      ) : null}

      {inlineRating && <RecallConfidenceRater
        reviewState={reviewState}
        onRate={onRateConfidence}
      />}
    </section>
  );
}

type NormalizedRecallPrompt = {
  id: string;
  prompt: string;
  answer: string | null;
};

function getRecallDiagnosisRegistryId(item: LearnLibraryCase) {
  return (
    item.case.diagnosisRegistryId ??
    (item as LearnLibraryCase & { diagnosisRegistryId?: string | null })
      .diagnosisRegistryId ??
    null
  );
}

function normalizeRecallPrompts(value: unknown): NormalizedRecallPrompt[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item, index) => {
      const prompt =
        typeof item === "string"
          ? item.trim()
          : getRecallPromptString(item, "prompt") ??
            getRecallPromptString(item, "question") ??
            getRecallPromptString(item, "text") ??
            "";
      if (!prompt) return null;

      const answer =
        typeof item === "string"
          ? null
          : getRecallPromptString(item, "answer") ??
            getRecallPromptString(item, "explanation");

      return {
        id: getRecallPromptString(item, "id") ?? `${index}-${prompt}`,
        prompt,
        answer,
      };
    })
    .filter((item): item is NormalizedRecallPrompt => item !== null);
}

function getRecallPromptString(value: unknown, key: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const field = (value as Record<string, unknown>)[key];
  if (typeof field !== "string") return null;
  const trimmed = field.trim();
  return trimmed || null;
}

export function QuickRecallSection({
  prompts,
}: {
  prompts: NormalizedRecallPrompt[];
}) {
  return (
    <ReviewSection title="Quick Recall" tone="teal">
      <div className="rounded-[18px] border border-[rgba(0,180,166,0.16)] bg-[rgba(0,180,166,0.045)] px-4 py-4">
        <p className="text-[13px] leading-6 text-white/48">
          Lock in the teaching point before spacing this case.
        </p>
        <div className="mt-3 space-y-2">
          {prompts.map((prompt, index) => (
            <article
              key={prompt.id}
              className="rounded-[13px] border border-[rgba(0,180,166,0.13)] bg-[#121827]/72 px-3 py-3"
            >
              <div className="flex min-w-0 gap-2.5">
                <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[rgba(0,180,166,0.14)] font-brand-mono text-[9px] font-black text-[var(--wardle-color-teal)]">
                  {index + 1}
                </span>
                <p className="min-w-0 break-words text-sm font-semibold leading-6 text-white/72">
                  <span className="font-brand-mono text-[10px] font-black uppercase tracking-[0.12em] text-[var(--wardle-color-teal)]/70">
                    Q:
                  </span>{" "}
                  {prompt.prompt}
                </p>
              </div>

              {prompt.answer ? (
                <details className="group mt-2 pl-7">
                  <summary className="cursor-pointer list-none font-brand-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--wardle-color-teal)]/60 transition group-open:text-[var(--wardle-color-teal)]">
                    Show answer
                  </summary>
                  <p className="mt-2 break-words rounded-[10px] border border-white/[0.05] bg-white/[0.03] px-3 py-2.5 text-xs leading-5 text-white/54">
                    <span className="font-brand-mono text-[9px] font-black uppercase tracking-[0.12em] text-white/34">
                      A:
                    </span>{" "}
                    {prompt.answer}
                  </p>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </ReviewSection>
  );
}

export function RecallDisclosure({
  label,
  open,
  onToggle,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-[11px] border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-left transition hover:bg-white/[0.05]"
      >
        <span className="text-xs font-bold text-white/44">{label}</span>
        <span
          className={`text-xs text-white/28 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
        >
          ›
        </span>
      </button>
      {open && <div className="wardle-learn-fade mt-1.5">{children}</div>}
    </div>
  );
}

// ─── RecallConfidenceRater (REFACTORED) ──────────────────────────────────────

export function RecallConfidenceRater({
  reviewState,
  onRate,
}: {
  reviewState: LearnReviewState;
  onRate: (confidence: LearnConfidence) => void;
}) {
  return (
    <div className="overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#191b2a]">
      <div className="border-b border-white/[0.06] px-4 py-3">
        <p className="font-brand-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">
          How well did you recall this?
        </p>
      </div>

      <div className="grid grid-cols-4 divide-x divide-white/[0.06] p-0 group-[.recall-desk]/desk:grid-cols-2 group-[.recall-desk]/desk:gap-1 group-[.recall-desk]/desk:p-1">
        {(Object.keys(CONFIDENCE_COPY) as LearnConfidence[]).map(
          (confidence) => (
            <RecallConfidenceButton
              key={confidence}
              confidence={confidence}
              active={reviewState.confidence === confidence}
              onClick={() => onRate(confidence)}
            />
          ),
        )}
      </div>

      {reviewState.nextReviewAt && (
        <div className="wardle-learn-fade flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5">
          <span className="font-brand-mono text-[10px] text-white/30">
            Due in
          </span>
          <span className="font-brand-mono text-[10px] font-bold text-white/60">
            {formatNextReviewDistance(reviewState.nextReviewAt)}
          </span>
        </div>
      )}
    </div>
  );
}

export function formatNextReviewDistance(nextReviewAt: string) {
  const targetTime = Date.parse(nextReviewAt);
  if (!Number.isFinite(targetTime)) return "scheduled";

  const remainingMs = targetTime - Date.now();
  if (remainingMs <= 0) return "now";

  const minutes = Math.ceil(remainingMs / 60000);
  const hours = Math.ceil(minutes / 60);
  const days = Math.ceil(hours / 24);

  if (hours >= 24) return `${days} ${days === 1 ? "day" : "days"}`;
  if (minutes >= 60) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

// ─── RecallConfidenceButton (REFACTORED) ─────────────────────────────────────

export function RecallConfidenceButton({
  confidence,
  active,
  onClick,
}: {
  confidence: LearnConfidence;
  active: boolean;
  onClick: () => void;
}) {
  const copy = CONFIDENCE_COPY[confidence];

  const stripeColor =
    copy.tone === "rose"
      ? "bg-rose-400"
      : copy.tone === "amber"
        ? "bg-[var(--wardle-color-amber)]"
        : copy.tone === "blue"
          ? "bg-blue-400"
          : "bg-[var(--wardle-color-teal)]";

  const markerActive =
    copy.tone === "rose"
      ? "bg-rose-400/[0.18] text-rose-300"
      : copy.tone === "amber"
        ? "bg-[rgba(244,162,97,0.18)] text-[var(--wardle-color-amber)]"
        : copy.tone === "blue"
          ? "bg-blue-400/[0.18] text-blue-300"
          : "bg-[rgba(0,180,166,0.18)] text-[var(--wardle-color-teal)]";

  const labelActive =
    copy.tone === "rose"
      ? "text-rose-300"
      : copy.tone === "amber"
        ? "text-[var(--wardle-color-amber)]"
        : copy.tone === "blue"
          ? "text-blue-300"
          : "text-[var(--wardle-color-teal)]";

  const bgActive =
    copy.tone === "rose"
      ? "bg-rose-400/[0.06]"
      : copy.tone === "amber"
        ? "bg-[rgba(244,162,97,0.06)]"
        : copy.tone === "blue"
          ? "bg-blue-400/[0.06]"
          : "bg-[rgba(0,180,166,0.06)]";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative flex flex-col items-center gap-2 pb-4 pt-3.5 text-center transition active:scale-[0.97] ${
        active ? bgActive : "hover:bg-white/[0.03]"
      }`}
    >
      {active && (
        <span
          className={`absolute inset-x-0 top-0 h-[2.5px] rounded-b-sm ${stripeColor}`}
        />
      )}

      <span
        className={`flex h-8 w-8 items-center justify-center rounded-full font-brand-mono text-[14px] font-black transition ${
          active ? markerActive : "bg-white/[0.05] text-white/22"
        }`}
      >
        {copy.marker}
      </span>
      <span
        className={`block text-[12px] font-black leading-none transition ${
          active ? labelActive : "text-white/36"
        }`}
      >
        {copy.label}
      </span>
      <span
        className={`block px-1 font-brand-mono text-[9px] leading-[1.3] transition ${
          active ? "text-white/40" : "text-white/18"
        }`}
      >
        {copy.sublabel}
      </span>
    </button>
  );
}

// ─── Desktop header ───────────────────────────────────────────────────────────

const deskIllustrations: Record<string, string> = {
  cardiology: 'M67 44Q41 35 32 65T41 126Q71 166 121 170Q150 135 145 95Q142 64 108 57L96 78Q72 82 67 44ZM73 68Q60 4 118 26L126 47Q99 39 94 68M77 34L71 15M89 26L87 7M103 24L108 8M49 49L45 26L58 23L64 45M93 78Q90 47 144 37L149 50Q113 58 110 74M38 115Q52 76 89 83T128 160M89 83L75 105L49 119M75 105L82 134L95 149M82 134L65 131M111 101L128 106L141 125M111 101L106 124L116 139M44 76Q50 52 68 64M51 92L66 82',
  neurology: 'M89 30Q65 5 50 34Q25 37 26 63Q1 83 22 107Q16 136 48 137Q65 168 90 143Q113 170 132 140Q164 139 157 109Q175 86 154 65Q162 39 129 32Q111 6 89 30L90 143M50 34Q44 53 64 56T74 89M26 63Q47 64 47 88T70 103M22 107Q36 89 51 110T48 137M89 58Q67 54 68 37M90 122Q66 111 65 139M129 32Q137 50 117 62T115 92M154 65Q134 70 132 87T109 112M157 109Q137 89 126 116T132 140M90 57Q112 60 108 38M90 124Q108 115 110 140',
  endocrinology: 'M74 39L73 154M106 39L107 154M73 48H106M73 59H106M73 70H106M73 81H106M73 116H106M73 127H106M73 138H106M72 85C36 9 10 39 34 113C49 156 76 154 74 109Q90 103 106 109C116 157 145 141 153 85C161 20 130 40 107 85ZM43 65Q70 81 63 126M134 62Q110 82 119 126M50 101L60 95M130 87L118 98M89 39L90 20',
};

function RecallWorkspace({ desktop, ratingBar, specialty, position, total, clues, shown, onReveal, onExit, reviewing, panel }: {
  desktop: boolean;
  ratingBar: ReactNode;
  specialty: string;
  position: number;
  total: number;
  clues: ClinicalClue[];
  shown: number;
  onReveal: () => void;
  onExit: () => void;
  reviewing: boolean;
  panel: ReactNode;
}) {
  const illustration = deskIllustrations[specialty.toLowerCase()];
  const count = Math.min(shown, clues.length);
  const scroll = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);
  const opening = clues[0]?.value || "No presentation available";
  const longOpening = opening.length > 120 || opening.includes("\n");
  useEffect(() => {
    const pane = scroll.current;
    if (!pane) return;
    if (reviewing || shown <= 1) {
      pane.scrollTop = 0;
      return;
    }
    const clue = current.current;
    if (!clue) return;
    const bounds = pane.getBoundingClientRect();
    const row = clue.getBoundingClientRect();
    // Preserve reading context for short clues. Align long clues at their start.
    if (row.top < bounds.top || row.bottom > bounds.bottom) {
      pane.scrollTop += row.top - bounds.top - 8;
    }
    clue.focus({ preventScroll: true });
  }, [shown, reviewing]);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = frame.current;
    const viewport = window.visualViewport;
    if (desktop || !node || !viewport) return;
    // Keep the dock above mobile keyboards that resize only the visual viewport.
    const fit = () => {
      if (viewport.scale !== 1) return;
      const top = node.getBoundingClientRect().top;
      const available = Math.max(0, viewport.height - Math.max(0, top - viewport.offsetTop));
      node.style.maxHeight = available + "px";
      node.style.setProperty("--recall-list-height", Math.max(46, Math.min(155, available * 0.55 - 135)) + "px");
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      node.style.maxHeight = "";
      node.style.removeProperty("--recall-list-height");
    };
  }, [desktop]);

  const art = illustration ? (
                <svg className={longOpening ? "size-12 shrink-0 -rotate-6 text-teal-300" : "w-[25%] shrink-0 sm:w-[28%] -rotate-6 text-teal-300"} aria-hidden="true" viewBox="0 0 180 190" fill="none" stroke="currentColor">
                  <circle cx="90" cy="93" r="77" strokeDasharray="1 5" opacity=".6" />
                  <path d={illustration} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" fill="currentColor" fillOpacity=".08" />
                </svg>
              ) : <SpecialtyIcon specialty={specialty} className={longOpening ? "size-9 shrink-0 text-teal-200/70" : "size-14 shrink-0 sm:size-20 text-teal-200/60"} />;

  const sheet = (
          <article className="min-w-0 rounded-3xl border border-teal-200/20 bg-gradient-to-br from-[#163235] to-[#131c28] px-4 pb-2 pt-4 sm:px-7 sm:pb-5 sm:pt-7 shadow-[0_5px_0_#214143,0_10px_0_#13292e]">
            <header className="flex items-center justify-between gap-3 border-b border-teal-100/15 pb-4">
              {longOpening && art}
              <span className="mr-auto rounded-full bg-teal-200/10 min-w-0 break-words px-3 py-1.5 text-sm font-bold text-teal-200">{specialty}</span>
              <span className="shrink-0 font-brand-mono text-xs uppercase tracking-widest text-slate-300">Case file / {String(position).padStart(2,"0")}</span>
            </header>
            <div className="flex items-center gap-2 py-5 sm:gap-3 sm:py-8">
              <div className="min-w-0 flex-1">
                <h2 className="font-brand-mono text-xs font-bold uppercase tracking-widest text-teal-200">01 · Presentation</h2>
                <p data-recall-clue="1" className={`mt-3 whitespace-pre-wrap [overflow-wrap:anywhere] text-[#f1faf6] ${longOpening
                  ? "text-base leading-7 sm:text-[17px] sm:leading-8"
                  : "font-serif text-[22px] sm:text-[clamp(24px,2.1vw,32px)] leading-[1.32]"
                }`}>{opening}</p>
              </div>
              {!longOpening && art}
            </div>
            <div aria-live="polite">
              {clues.slice(1, reviewing ? clues.length : count).map((clue, index) => (
                <div key={clue.id} ref={index + 2 === count ? current : undefined}
                  tabIndex={-1} data-recall-clue={index + 2}
                  className="border-t border-teal-100/15 py-5 focus:outline-none">
                  <h3 className="font-brand-mono text-xs font-bold uppercase tracking-widest text-teal-200">
                    {String(index + 2).padStart(2, "0")} · {CLUE_TYPE_COPY[clue.type].label}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-base leading-7 text-slate-100 [overflow-wrap:anywhere] sm:text-[17px] sm:leading-8">{clue.value}</p>
                </div>
              ))}
            </div>
            {!reviewing && count < clues.length && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-white/20 py-4">
                <span className="text-sm text-slate-300">{count} of {clues.length} clues</span>
                <button type="button" onClick={onReveal} aria-label={"Reveal clue " + (count + 1)}
                  className="min-h-11 rounded-xl border border-teal-200/30 bg-teal-200/10 px-4 font-bold text-teal-200 hover:bg-teal-200/20">
                  Reveal clue {count + 1} +
                </button>
              </div>
            )}
          </article>
  );

  if (!desktop) {
    return (
      <div ref={frame} className="flex min-h-0 flex-1 flex-col bg-[#0e101b] text-white [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-teal-300">
        <header className="shrink-0 border-b border-white/10 bg-[#111522] px-4 pb-2 pt-[max(6px,env(safe-area-inset-top))]">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <h1 className="flex-1 text-[17px] font-extrabold tracking-tight">Practice recall</h1>
            <span className="font-brand-mono text-xs text-teal-200">Case {position}/{total}</span>
            <button type="button" className="size-11 rounded-xl border border-white/10 text-xl text-slate-200" aria-label="Exit recall" onClick={onExit}>×</button>
          </div>
          <div className="mx-auto mt-2 h-1 max-w-xl overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-teal-300" style={{width: (position / Math.max(total, 1)) * 100 + "%"}} />
          </div>
        </header>
        <div ref={scroll} data-recall-scroll="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-7 pt-4">
          <div className="mx-auto max-w-xl">
            {reviewing ? <><div className="mb-3 text-xs font-bold tracking-wider text-teal-200">CASE REVIEW · {count} / {clues.length} CLUES USED</div>{panel}</> : sheet}
          </div>
        </div>
        <div data-recall-dock="" className="max-h-[55%] shrink-0 overflow-y-auto overscroll-contain border-t border-teal-200/20 bg-[#11121e] pb-[max(10px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_#0002]">
          <div className="mx-auto max-w-xl">
            {reviewing ? ratingBar : (
              <div className="group/mobile recall-mobile px-3 pt-2">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="font-bold">Your diagnosis</h2>
                  <span className="text-xs text-teal-200">{count} of {clues.length} clues</span>
                </div>
                {panel}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div ref={scroll} data-recall-scroll="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_70%_0%,#15323788,transparent_60%)] text-white [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-teal-300">
      <div className="mx-auto max-w-[1180px] px-8 py-9">
        <header className="mb-7 flex items-center justify-between gap-6">
          <h1 className="text-4xl font-black tracking-tight">Practice recall</h1>
          <div className="ml-auto w-44">
            <p className="font-brand-mono text-xs uppercase tracking-widest text-slate-300">Case {position} of {total}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-teal-300" style={{width: (position / Math.max(total, 1)) * 100 + "%"}} />
            </div>
          </div>
          <button type="button" className="min-h-11 rounded-xl border border-white/15 px-4 font-bold text-slate-200 hover:bg-white/10" onClick={onExit}>Exit recall</button>
        </header>
        <div className="grid grid-cols-[minmax(0,1.42fr)_minmax(358px,1fr)] items-start gap-6">
          {sheet}
          <section key={reviewing ? "feedback" : "diagnosis"} className="group/desk recall-desk sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto min-w-0 rounded-3xl border border-white/10 bg-[#191d2b] p-5 shadow-xl [&_input]:text-base [&_input]:placeholder:text-slate-400 [&_input:focus]:ring-2 [&_input:focus]:ring-inset [&_input:focus]:ring-teal-300 [&_button_span]:text-slate-200 [&_button:disabled]:opacity-60">
            <div className="mb-4 flex items-center justify-between gap-2 font-brand-mono text-xs uppercase tracking-wider text-teal-200">
              <span>{reviewing ? "Case review" : "Your diagnosis"}</span>
              <span className="text-slate-300">{count} of {clues.length} clues used</span>
            </div>
            {!reviewing && <>
              <h2 className="text-2xl font-bold tracking-tight">What fits best?</h2>
              <p className="mb-5 mt-2 text-sm text-slate-300">{count < clues.length ? "Try answering before the next clue." : "Choose the most likely diagnosis."}</p>
            </>}
            <div className="rounded-2xl [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-teal-200 [&>div]:rounded-2xl [&>div>p]:text-slate-300">{panel}</div>
          </section>
        </div>
      </div>
    </div>
  );
}

function RecallRatingBar({selected, onRate, onRetry, onPrevious, onNext, canAdvance, isFinal}: {
  selected?: LearnConfidence | null;
  onRate: (value: LearnConfidence) => void;
  onRetry: () => void;
  onPrevious?: () => void;
  onNext: () => void;
  canAdvance: boolean;
  isFinal: boolean;
}) {
  return (
    <div className="px-3 pt-2">
      <p className="mb-2 text-sm font-bold">How well did you recall this?</p>
      <div role="group" aria-label="Recall confidence" className="grid grid-cols-4 gap-1.5">
        {(["again", "hard", "good", "easy"] as const).map((grade) => {
          const days = CONFIDENCE_REVIEW_DAYS[grade];
          return (
            <button type="button" key={grade} onClick={() => onRate(grade)} aria-pressed={selected === grade}
              className="min-h-14 rounded-xl border border-white/15 bg-white/5 py-1 text-sm font-bold aria-pressed:border-teal-300 aria-pressed:bg-teal-300/15 aria-pressed:text-teal-200">
              {CONFIDENCE_COPY[grade].label}
              <span className="block text-xs font-normal text-slate-300">{days} {days === 1 ? "day" : "days"}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        {onPrevious && <button type="button" onClick={onPrevious} aria-label="Previous case" className="size-11 rounded-xl border border-white/15">←</button>}
        <button type="button" onClick={onRetry} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold">Retry</button>
        <button type="button" disabled={!canAdvance} onClick={onNext} className="min-h-11 flex-1 rounded-xl bg-teal-300 px-2 text-sm font-bold text-teal-950 disabled:bg-white/10 disabled:text-slate-300">
          {canAdvance ? (isFinal ? "Finish session" : "Next case →") : "Select a rating"}
        </button>
      </div>
    </div>
  );
}
