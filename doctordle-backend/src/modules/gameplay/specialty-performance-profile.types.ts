export const SPECIALTY_PERFORMANCE_WINDOW = 20;
export const SPECIALTY_RECENT_WINDOW = 5;
export const SPECIALTY_MIN_RANKING_SAMPLES = 5;
export const SPECIALTY_WEAK_ACCURACY_THRESHOLD = 0.6;
export const SPECIALTY_MIN_RECENT_SAMPLES = 3;
export const SPECIALTY_MAX_CONSECUTIVE_EXPOSURE = 2;

export type SpecialtyPerformanceSession = {
  id: string;
  completedAt: Date;
  specialty: string | null | undefined;
  attempts: Array<{ result: string }>;
};

export type SpecialtyPerformanceEntry = {
  specialty: string;
  completedCount: number;
  solvedCount: number;
  missedCount: number;
  accuracy: number;
  recentCompletedCount: number;
  recentSolvedCount: number;
  recentAccuracy: number | null;
  lastSeenAt: Date;
  consecutiveRecentFailures: number;
  sufficientEvidence: boolean;
  weaknessEligible: boolean;
};

export type SpecialtyPerformanceProfile = {
  totalValidCompletedSessions: number;
  recentSpecialtySequence: Array<string | null>;
  immediatelyPreviousSpecialty: string | null;
  consecutiveSameSpecialtyExposure: number;
  unknownSpecialtyCount: number;
  entries: SpecialtyPerformanceEntry[];
};
