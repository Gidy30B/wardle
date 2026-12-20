import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PublishTrack } from '@prisma/client';
import { PrismaService } from '../../core/db/prisma.service';
import {
  ARCHIVE_EDITORIAL_STATUSES,
  getAllowedTracksForTier,
  normalizeDailyDate,
  normalizeSubscriptionTier,
} from './daily-cases.service';
import { formatDailyCaseDisplayLabel } from './daily-case-labels';
import { AdaptiveDifficultyService } from './adaptive-difficulty.service';
import { ADAPTIVE_PERFORMANCE_WINDOW, type AdaptiveOutcome } from './adaptive-difficulty.types';
import { SpecialtyCandidateRankingService, SPECIALTY_CANDIDATE_POOL_SIZE } from './specialty-candidate-ranking.service';
import { SpecialtyPerformanceProfileService } from './specialty-performance-profile.service';
import type { SpecialtyPerformanceSession } from './specialty-performance-profile.types';

export const ARCHIVE_RECOMMENDATION_VERSION = 'archive-v1';
export const ADAPTIVE_ARCHIVE_RECOMMENDATION_VERSION = 'archive-v2-adaptive';
export type ArchiveRecommendationStatus = 'unplayed' | 'in_progress';
export type ArchiveRecommendationReason = 'resume' | 'progression' | 'fallback';

export type ArchiveRecommendationResponse =
  | { state: 'available'; recommendation: ArchiveRecommendation; practiceAvailability: PracticeAvailability }
  | { state: 'exhausted'; recommendation: null; practiceAvailability: PracticeAvailability }
  | { state: 'temporarily_unavailable'; recommendation: null; practiceAvailability: PracticeAvailability };

export type PracticeAvailability = {
  state: 'available' | 'exhausted' | 'temporarily_unavailable';
  eligibleCountCapped: 0 | 1 | 2 | 3 | 4 | 5 | null;
};

export type ArchiveRecommendation = {
  dailyCaseId: string;
  displayLabel: string;
  difficulty: string | null;
  status: ArchiveRecommendationStatus;
  recommendationReason: ArchiveRecommendationReason;
  recommendationVersion: string;
};

const archiveV1Select = {
  id: true,
  date: true,
  track: true,
  sequenceIndex: true,
  case: { select: { difficulty: true, publicNumber: true } },
  sessions: {
    select: { status: true, completedAt: true },
    orderBy: [{ startedAt: 'desc' as const }, { id: 'desc' as const }],
    take: 1,
  },
} satisfies Prisma.DailyCaseSelect;

const adaptiveCandidateSelect = {
  ...archiveV1Select,
  case: { select: { difficulty: true, publicNumber: true, diagnosisRegistry: { select: { specialty: true } } } },
} satisfies Prisma.DailyCaseSelect;

type ArchiveV1Candidate = Prisma.DailyCaseGetPayload<{ select: typeof archiveV1Select }>;
type AdaptiveCandidate = Prisma.DailyCaseGetPayload<{ select: typeof adaptiveCandidateSelect }>;

@Injectable()
export class ArchiveRecommendationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly adaptiveDifficultyService: AdaptiveDifficultyService,
    private readonly specialtyPerformanceProfileService: SpecialtyPerformanceProfileService,
    private readonly specialtyCandidateRankingService: SpecialtyCandidateRankingService,
  ) {}

  async recommend(input: {
    userId: string;
    exclusions?: string[];
    date?: Date | string;
    intent?: 'fresh-challenge';
  }): Promise<ArchiveRecommendationResponse> {
    const exclusions = this.normalizeExclusions(input.exclusions ?? []);
    const cutoff = normalizeDailyDate(input.date);
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { subscriptionTier: true },
    });
    if (!user) throw new NotFoundException('User account was not found');
    const entitlement = normalizeSubscriptionTier(user.subscriptionTier);
    const baseWhere: Prisma.DailyCaseWhereInput = {
      id: { notIn: exclusions },
      date: { lt: cutoff },
      track: { in: getAllowedTracksForTier(entitlement) },
      case: { editorialStatus: { in: ARCHIVE_EDITORIAL_STATUSES } },
    };
    const select = process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED === 'true'
      ? { ...adaptiveCandidateSelect, sessions: { ...adaptiveCandidateSelect.sessions, where: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } }
      : { ...archiveV1Select, sessions: { ...archiveV1Select.sessions, where: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } };
    const orderBy = [{ date: 'desc' as const }, { track: 'asc' as const }, { sequenceIndex: 'asc' as const }, { id: 'desc' as const }];
    const practiceAvailability = await this.getPracticeAvailability(baseWhere, input.userId);
    const unfinished = input.intent === 'fresh-challenge' ? null : await this.prisma.dailyCase.findFirst({
      where: { ...baseWhere, sessions: { some: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } },
      orderBy, select,
    });
    if (unfinished) return { state: 'available', recommendation: this.map(unfinished, 'resume'), practiceAvailability };
    if (process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED === 'true') {
      return this.recommendAdaptive({ input, baseWhere, practiceAvailability });
    }
    const unplayed = await this.prisma.dailyCase.findFirst({
      where: { ...baseWhere, sessions: { none: { userId: input.userId } } }, orderBy, select,
    });
    if (unplayed) return { state: 'available', recommendation: this.map(unplayed, 'progression'), practiceAvailability };
    if (exclusions.length) {
      const withoutExclusions = { ...baseWhere };
      delete withoutExclusions.id;
      const anyEligible = await this.prisma.dailyCase.findFirst({
        where: { ...withoutExclusions, OR: [
          { sessions: { none: { userId: input.userId } } },
          { sessions: { some: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } },
        ] },
        select: { id: true },
      });
      if (anyEligible) return { state: 'temporarily_unavailable', recommendation: null, practiceAvailability };
    }
    return { state: 'exhausted', recommendation: null, practiceAvailability };
  }

  private async getPracticeAvailability(
    baseWhere: Prisma.DailyCaseWhereInput,
    userId: string,
  ): Promise<PracticeAvailability> {
    try {
      const candidates = await this.prisma.dailyCase.findMany({
        where: { ...baseWhere, sessions: { none: { userId } } },
        select: { id: true },
        orderBy: [{ date: 'desc' }, { track: 'asc' }, { sequenceIndex: 'asc' }, { id: 'desc' }],
        take: 5,
      });
      const count = Math.min(candidates.length, 5) as 0 | 1 | 2 | 3 | 4 | 5;
      return { state: count === 0 ? 'exhausted' : 'available', eligibleCountCapped: count };
    } catch {
      return { state: 'temporarily_unavailable', eligibleCountCapped: null };
    }
  }

  private async recommendAdaptive(input: {
    input: { userId: string; exclusions?: string[]; date?: Date | string };
    baseWhere: Prisma.DailyCaseWhereInput;
    practiceAvailability: PracticeAvailability;
  }): Promise<ArchiveRecommendationResponse> {
    const select = {
      ...adaptiveCandidateSelect,
      sessions: { ...adaptiveCandidateSelect.sessions, where: { userId: input.input.userId, NOT: { status: 'completed', completedAt: { not: null } } } },
    } satisfies Prisma.DailyCaseSelect;
    const sessions = await this.prisma.gameSession.findMany({
      where: { userId: input.input.userId, status: 'completed', completedAt: { not: null } },
      orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      take: ADAPTIVE_PERFORMANCE_WINDOW,
      select: {
        id: true,
        completedAt: true,
        case: { select: { difficulty: true, diagnosisRegistry: { select: { specialty: true } } } },
        attempts: { select: { result: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
      },
    });
    const outcomes: AdaptiveOutcome[] = sessions
      .filter((session) => session.completedAt && session.attempts.length > 0)
      .map((session) => ({
        id: session.id,
        completedAt: session.completedAt as Date,
        difficulty: this.adaptiveDifficultyService.normalizeDifficulty(session.case.difficulty),
        correct: session.attempts[0]?.result === 'correct',
      }));
    const decision = this.adaptiveDifficultyService.decide({ outcomes });
    const specialtySessions: SpecialtyPerformanceSession[] = sessions.map((session) => ({
      id: session.id,
      completedAt: session.completedAt as Date,
      specialty: session.case.diagnosisRegistry?.specialty,
      attempts: session.attempts,
    }));
    const specialtyProfile = this.specialtyPerformanceProfileService.buildProfile(specialtySessions);
    const knownLabels = ['easy', 'medium', 'hard', 'EASY', 'MEDIUM', 'HARD'];
    const variants: Record<'easy' | 'medium' | 'hard', string[]> = {
      easy: ['easy', 'EASY', 'Easy'], medium: ['medium', 'MEDIUM', 'Medium'], hard: ['hard', 'HARD', 'Hard'],
    };
    for (const difficulty of this.adaptiveDifficultyService.fallbackOrder(decision.targetDifficulty)) {
      const candidates = await this.prisma.dailyCase.findMany({
        where: {
          ...input.baseWhere,
          sessions: { none: { userId: input.input.userId } },
          case: { ...((input.baseWhere.case ?? {}) as Prisma.CaseWhereInput), difficulty: { in: variants[difficulty] } },
        },
        orderBy: [{ date: 'desc' }, { track: 'asc' }, { sequenceIndex: 'asc' }, { id: 'desc' }],
        take: SPECIALTY_CANDIDATE_POOL_SIZE,
        select,
      });
      const ranked = this.specialtyCandidateRankingService.rank(
        candidates.map((candidate) => ({ id: candidate.id, specialty: candidate.case.diagnosisRegistry?.specialty ?? null })),
        specialtyProfile,
      );
      const candidate = candidates.find((item) => item.id === ranked?.id);
      if (candidate) {
        return {
          state: 'available',
          recommendation: {
            ...this.map(candidate, 'progression'),
            recommendationVersion: ADAPTIVE_ARCHIVE_RECOMMENDATION_VERSION,
          },
          practiceAvailability: input.practiceAvailability,
        };
      }
    }
    const unknown = await this.prisma.dailyCase.findFirst({
      where: {
        ...input.baseWhere,
        sessions: { none: { userId: input.input.userId } },
        case: { ...((input.baseWhere.case ?? {}) as Prisma.CaseWhereInput), difficulty: { notIn: knownLabels } },
      },
      orderBy: [{ date: 'desc' }, { track: 'asc' }, { sequenceIndex: 'asc' }, { id: 'desc' }],
      select,
    });
    if (unknown) {
      return { state: 'available', recommendation: { ...this.map(unknown, 'fallback'), recommendationVersion: ADAPTIVE_ARCHIVE_RECOMMENDATION_VERSION }, practiceAvailability: input.practiceAvailability };
    }
    if (input.input.exclusions?.length) {
      const withoutExclusions = { ...input.baseWhere };
      delete withoutExclusions.id;
      const anyEligible = await this.prisma.dailyCase.findFirst({
        where: {
          ...withoutExclusions,
          OR: [
            { sessions: { none: { userId: input.input.userId } } },
            { sessions: { some: { userId: input.input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } },
          ],
        },
        select: { id: true },
      });
      if (anyEligible) return { state: 'temporarily_unavailable', recommendation: null, practiceAvailability: input.practiceAvailability };
    }
    return { state: 'exhausted', recommendation: null, practiceAvailability: input.practiceAvailability };
  }

  private normalizeExclusions(values: string[]): string[] {
    const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
    if (unique.length > 10 || unique.some((value) => !/^[A-Za-z0-9_-]{8,100}$/.test(value))) {
      throw new BadRequestException('Recommendation exclusions are invalid');
    }
    return unique;
  }

  private map(candidate: ArchiveV1Candidate | AdaptiveCandidate, reason: ArchiveRecommendationReason): ArchiveRecommendation {
    const session = candidate.sessions[0];
    return {
      dailyCaseId: candidate.id,
      displayLabel: formatDailyCaseDisplayLabel(candidate),
      difficulty: candidate.case.difficulty,
      status: session ? 'in_progress' : 'unplayed',
      recommendationReason: reason,
      recommendationVersion: ARCHIVE_RECOMMENDATION_VERSION,
    };
  }
}
