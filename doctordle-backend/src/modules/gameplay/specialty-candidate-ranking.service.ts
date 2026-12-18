import { Injectable } from '@nestjs/common';
import { normalizeSpecialtyDisplayName } from '../diagnosis-registry/diagnosis-registry-specialty';
import type { SpecialtyPerformanceProfile } from './specialty-performance-profile.types';

export const SPECIALTY_CANDIDATE_POOL_SIZE = 30;
export const SPECIALTY_WEAKNESS_BONUS = 20;
export const SPECIALTY_RECENT_DIVERSITY_BONUS = 15;
export const SPECIALTY_EXPLORATION_BONUS = 10;
export const SPECIALTY_IMMEDIATE_REPEAT_PENALTY = 25;
export const SPECIALTY_MAX_CONSECUTIVE_EXPOSURE = 2;

export type SpecialtyCandidate = {
  id: string;
  specialty: string | null;
};

export type RankedSpecialtyCandidate = SpecialtyCandidate & {
  score: number;
  reasonCodes: string[];
};

@Injectable()
export class SpecialtyCandidateRankingService {
  rank(
    candidates: SpecialtyCandidate[],
    profile: SpecialtyPerformanceProfile,
  ): RankedSpecialtyCandidate | null {
    if (!candidates.length) return null;
    const normalizedCandidates = candidates.map((candidate) => ({
      ...candidate,
      specialty: normalizeSpecialtyDisplayName(candidate.specialty),
    }));
    if (!profile.totalValidCompletedSessions) {
      return { ...normalizedCandidates[0], score: 0, reasonCodes: ['specialty_cold_start'] };
    }

    const hasAlternativeKnownSpecialty = normalizedCandidates.some(
      (candidate) => candidate.specialty !== null && candidate.specialty !== profile.immediatelyPreviousSpecialty,
    );
    const repetitionSafeguard = Boolean(
      profile.immediatelyPreviousSpecialty &&
      profile.consecutiveSameSpecialtyExposure >= SPECIALTY_MAX_CONSECUTIVE_EXPOSURE &&
      hasAlternativeKnownSpecialty,
    );
    const knownCandidates = normalizedCandidates.filter((candidate) => candidate.specialty !== null);
    const safeguardCandidates = repetitionSafeguard
      ? knownCandidates.filter((candidate) => candidate.specialty !== profile.immediatelyPreviousSpecialty)
      : knownCandidates;
    const eligibleCandidates = safeguardCandidates.length
      ? safeguardCandidates
      : knownCandidates.length
        ? knownCandidates
        : normalizedCandidates;
    const ranked = eligibleCandidates.map((candidate, index) => {
      const entry = candidate.specialty
        ? profile.entries.find((item) => item.specialty === candidate.specialty)
        : undefined;
      const reasonCodes: string[] = [];
      let score = 0;
      if (entry?.weaknessEligible) {
        score += SPECIALTY_WEAKNESS_BONUS;
        reasonCodes.push('specialty_weakness_support');
      }
      if (candidate.specialty && !profile.recentSpecialtySequence.includes(candidate.specialty)) {
        score += SPECIALTY_RECENT_DIVERSITY_BONUS;
        reasonCodes.push('specialty_recent_diversity');
      }
      if (candidate.specialty && !entry) {
        score += SPECIALTY_EXPLORATION_BONUS;
        reasonCodes.push('specialty_exploration');
      }
      if (candidate.specialty && candidate.specialty === profile.immediatelyPreviousSpecialty) {
        score -= SPECIALTY_IMMEDIATE_REPEAT_PENALTY;
        reasonCodes.push('specialty_repeat_penalty');
      }
      if (
        candidate.specialty === profile.immediatelyPreviousSpecialty &&
        !repetitionSafeguard &&
        profile.consecutiveSameSpecialtyExposure >= SPECIALTY_MAX_CONSECUTIVE_EXPOSURE
      ) {
        reasonCodes.push('specialty_repeat_relaxed');
      }
      if (!candidate.specialty) reasonCodes.push('specialty_unknown_fallback');
      return { ...candidate, score, reasonCodes, index };
    });
    ranked.sort((left, right) => right.score - left.score || left.index - right.index);
    const selected = ranked[0];
    return { id: selected.id, specialty: selected.specialty, score: selected.score, reasonCodes: selected.reasonCodes };
  }
}
