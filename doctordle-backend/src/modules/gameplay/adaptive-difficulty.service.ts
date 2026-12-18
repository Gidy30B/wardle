import { Injectable } from '@nestjs/common';
import {
  ADAPTIVE_DIFFICULTY_DISTRIBUTIONS,
  ADAPTIVE_PERFORMANCE_WINDOW,
  ADAPTIVE_SHORT_WINDOW,
  type AdaptiveDifficulty,
  type AdaptiveDifficultyDecision,
  type AdaptivePerformanceInput,
  type AdaptiveOutcome,
  type ProgressionStage,
} from './adaptive-difficulty.types';

@Injectable()
export class AdaptiveDifficultyService {
  decide(input: AdaptivePerformanceInput): AdaptiveDifficultyDecision {
    const outcomes = this.validOutcomes(input.outcomes).slice(0, ADAPTIVE_PERFORMANCE_WINDOW);
    const recent = outcomes.slice(0, ADAPTIVE_SHORT_WINDOW);
    const validCompletedCases = outcomes.length;
    const recentAccuracy = this.accuracy(recent);
    const overallAccuracy = this.accuracy(outcomes);
    const stage = this.stageFor(outcomes, overallAccuracy);
    const reasonCodes: string[] = [];

    if (validCompletedCases < 3) reasonCodes.push('cold_start');
    if (this.consecutive(recent, false) >= 2) reasonCodes.push('recent_failures');
    if (this.consecutive(recent, true) >= 3) reasonCodes.push('recent_strong_run');
    if (this.difficultyFailures(recent) >= 2) reasonCodes.push('difficulty_specific_failures');
    if (recent.length < ADAPTIVE_SHORT_WINDOW) reasonCodes.push('insufficient_recent_evidence');

    let distribution = { ...ADAPTIVE_DIFFICULTY_DISTRIBUTIONS[stage] };
    if (validCompletedCases < 3) {
      distribution = { easy: 90, medium: 10, hard: 0 };
    } else if (this.consecutive(recent, false) >= 2) {
      distribution = this.shift(distribution, 'easy');
    } else if (this.consecutive(recent, true) >= 3) {
      distribution = this.shift(distribution, 'hard');
    }

    const targetDifficulty = this.weightedTarget(distribution, this.seedFor(outcomes));
    return { stage, targetDifficulty, distribution, reasonCodes, validCompletedCases, recentAccuracy };
  }

  fallbackOrder(target: AdaptiveDifficulty): AdaptiveDifficulty[] {
    return target === 'easy' ? ['easy', 'medium', 'hard'] : target === 'medium' ? ['medium', 'easy', 'hard'] : ['hard', 'medium', 'easy'];
  }

  selectTargetForSeed(
    distribution: Record<AdaptiveDifficulty, number>,
    seed: string,
  ): AdaptiveDifficulty {
    return this.weightedTarget(distribution, seed);
  }

  normalizeDifficulty(value: string | null | undefined): AdaptiveDifficulty | 'unknown' {
    const normalized = value?.trim().toLowerCase();
    return normalized === 'easy' || normalized === 'medium' || normalized === 'hard' ? normalized : 'unknown';
  }

  private validOutcomes(outcomes: AdaptiveOutcome[]) {
    return [...outcomes]
      .filter((outcome) => outcome.id && outcome.completedAt instanceof Date && !Number.isNaN(outcome.completedAt.getTime()))
      .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime() || b.id.localeCompare(a.id));
  }

  private stageFor(outcomes: AdaptiveOutcome[], accuracy: number | null): ProgressionStage {
    if (outcomes.length < 3 || accuracy === null) return 'foundation';
    const hard = this.accuracy(outcomes.filter((outcome) => outcome.difficulty === 'hard'));
    const medium = this.accuracy(outcomes.filter((outcome) => outcome.difficulty === 'medium'));
    if (outcomes.length >= 15 && accuracy >= 0.85 && (hard ?? 0) >= 0.75) return 'expert';
    if (outcomes.length >= 10 && accuracy >= 0.78 && (medium ?? 0) >= 0.7) return 'advanced';
    if (outcomes.length >= 7 && accuracy >= 0.68) return 'intermediate';
    return 'developing';
  }

  private accuracy(outcomes: AdaptiveOutcome[]): number | null {
    return outcomes.length ? outcomes.filter((outcome) => outcome.correct).length / outcomes.length : null;
  }

  private consecutive(outcomes: AdaptiveOutcome[], correct: boolean) {
    let count = 0;
    for (const outcome of outcomes) {
      if (outcome.correct !== correct) break;
      count += 1;
    }
    return count;
  }

  private difficultyFailures(outcomes: AdaptiveOutcome[]) {
    return outcomes.filter((outcome) => outcome.difficulty !== 'unknown' && !outcome.correct).length;
  }

  private shift(distribution: Record<AdaptiveDifficulty, number>, direction: AdaptiveDifficulty) {
    const shifted = { ...distribution };
    if (direction === 'easy') {
      shifted.easy += 20;
      shifted.hard = Math.max(0, shifted.hard - 20);
    } else {
      shifted.hard += 20;
      shifted.easy = Math.max(0, shifted.easy - 20);
    }
    return shifted;
  }

  private seedFor(outcomes: AdaptiveOutcome[]) {
    return outcomes[0]?.id ?? 'cold-start';
  }

  private weightedTarget(distribution: Record<AdaptiveDifficulty, number>, seed: string): AdaptiveDifficulty {
    const bucket = this.hash(seed) % 100;
    if (bucket < distribution.easy) return 'easy';
    if (bucket < distribution.easy + distribution.medium) return 'medium';
    return 'hard';
  }

  private hash(value: string) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
}
