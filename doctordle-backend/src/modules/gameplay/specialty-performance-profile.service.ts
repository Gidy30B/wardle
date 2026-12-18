import { Injectable } from '@nestjs/common';
import { normalizeSpecialtyDisplayName } from '../diagnosis-registry/diagnosis-registry-specialty';
import {
  SPECIALTY_MIN_RANKING_SAMPLES,
  SPECIALTY_MIN_RECENT_SAMPLES,
  SPECIALTY_PERFORMANCE_WINDOW,
  SPECIALTY_RECENT_WINDOW,
  SPECIALTY_WEAK_ACCURACY_THRESHOLD,
  type SpecialtyPerformanceEntry,
  type SpecialtyPerformanceProfile,
  type SpecialtyPerformanceSession,
} from './specialty-performance-profile.types';

@Injectable()
export class SpecialtyPerformanceProfileService {
  buildProfile(sessions: SpecialtyPerformanceSession[]): SpecialtyPerformanceProfile {
    const valid = sessions
      .filter((session) => this.isValidSession(session))
      .sort((left, right) =>
        right.completedAt.getTime() - left.completedAt.getTime() ||
        right.id.localeCompare(left.id),
      )
      .slice(0, SPECIALTY_PERFORMANCE_WINDOW);
    const recent = valid.slice(0, SPECIALTY_RECENT_WINDOW);
    const recentSpecialtySequence = recent.map((session) => this.specialtyOf(session));
    const knownRecent = recentSpecialtySequence.filter((specialty): specialty is string => specialty !== null);
    const immediatelyPreviousSpecialty = knownRecent[0] ?? null;

    const grouped = new Map<string, SpecialtyPerformanceSession[]>();
    for (const session of valid) {
      const specialty = this.specialtyOf(session);
      if (!specialty) continue;
      grouped.set(specialty, [...(grouped.get(specialty) ?? []), session]);
    }

    const entries = [...grouped.entries()]
      .map(([specialty, specialtySessions]) => this.entryFor(specialty, specialtySessions, recent))
      .sort((left, right) => left.specialty.localeCompare(right.specialty));

    return {
      totalValidCompletedSessions: valid.length,
      recentSpecialtySequence,
      immediatelyPreviousSpecialty,
      consecutiveSameSpecialtyExposure: this.consecutiveExposure(recentSpecialtySequence),
      unknownSpecialtyCount: valid.filter((session) => this.specialtyOf(session) === null).length,
      entries,
    };
  }

  private isValidSession(session: SpecialtyPerformanceSession) {
    return Boolean(
      session.id &&
      session.completedAt instanceof Date &&
      !Number.isNaN(session.completedAt.getTime()) &&
      session.attempts.length > 0,
    );
  }

  private specialtyOf(session: SpecialtyPerformanceSession) {
    return normalizeSpecialtyDisplayName(session.specialty);
  }

  private entryFor(
    specialty: string,
    sessions: SpecialtyPerformanceSession[],
    recent: SpecialtyPerformanceSession[],
  ): SpecialtyPerformanceEntry {
    const recentSessions = recent.filter((session) => this.specialtyOf(session) === specialty);
    const solvedCount = sessions.filter((session) => this.solved(session)).length;
    const recentSolvedCount = recentSessions.filter((session) => this.solved(session)).length;
    const accuracy = solvedCount / sessions.length;
    return {
      specialty,
      completedCount: sessions.length,
      solvedCount,
      missedCount: sessions.length - solvedCount,
      accuracy,
      recentCompletedCount: recentSessions.length,
      recentSolvedCount,
      recentAccuracy: recentSessions.length ? recentSolvedCount / recentSessions.length : null,
      lastSeenAt: sessions[0].completedAt,
      consecutiveRecentFailures: this.consecutiveFailures(recentSessions),
      sufficientEvidence: sessions.length >= SPECIALTY_MIN_RANKING_SAMPLES,
      weaknessEligible:
        sessions.length >= SPECIALTY_MIN_RANKING_SAMPLES &&
        accuracy < SPECIALTY_WEAK_ACCURACY_THRESHOLD,
    };
  }

  private solved(session: SpecialtyPerformanceSession) {
    return session.attempts.at(-1)?.result === 'correct';
  }

  private consecutiveFailures(sessions: SpecialtyPerformanceSession[]) {
    let count = 0;
    for (const session of sessions) {
      if (this.solved(session)) break;
      count += 1;
    }
    return count;
  }

  private consecutiveExposure(sequence: string[]) {
    const first = sequence[0];
    if (!first) return 0;
    let count = 0;
    for (const specialty of sequence) {
      if (specialty !== first) break;
      count += 1;
    }
    return count;
  }
}
