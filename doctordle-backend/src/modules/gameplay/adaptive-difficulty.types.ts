export type AdaptiveDifficulty = 'easy' | 'medium' | 'hard';

export type ProgressionStage =
  | 'foundation'
  | 'developing'
  | 'intermediate'
  | 'advanced'
  | 'expert';

export type AdaptiveOutcome = {
  id: string;
  completedAt: Date;
  difficulty: AdaptiveDifficulty | 'unknown';
  correct: boolean;
};

export type AdaptivePerformanceInput = {
  outcomes: AdaptiveOutcome[];
  now?: Date;
};

export type AdaptiveDifficultyDecision = {
  stage: ProgressionStage;
  targetDifficulty: AdaptiveDifficulty;
  distribution: Record<AdaptiveDifficulty, number>;
  reasonCodes: string[];
  validCompletedCases: number;
  recentAccuracy: number | null;
};

export const ADAPTIVE_DIFFICULTY_DISTRIBUTIONS: Readonly<Record<ProgressionStage, Readonly<Record<AdaptiveDifficulty, number>>>> = {
  foundation: { easy: 90, medium: 10, hard: 0 },
  developing: { easy: 65, medium: 30, hard: 5 },
  intermediate: { easy: 30, medium: 55, hard: 15 },
  advanced: { easy: 15, medium: 50, hard: 35 },
  expert: { easy: 10, medium: 25, hard: 65 },
};

export const ADAPTIVE_PERFORMANCE_WINDOW = 20;
export const ADAPTIVE_SHORT_WINDOW = 5;
export const ADAPTIVE_MIN_ADVANCED_MODERATE_OR_HARD = 5;
export const ADAPTIVE_MIN_EXPERT_HARD = 5;
export const ADAPTIVE_MIN_EXPERT_HARD_ACCURACY = 0.75;
