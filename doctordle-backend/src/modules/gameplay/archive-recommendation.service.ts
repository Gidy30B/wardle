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

export const ARCHIVE_RECOMMENDATION_VERSION = 'archive-v1';
export type ArchiveRecommendationStatus = 'unplayed' | 'in_progress';
export type ArchiveRecommendationReason = 'resume' | 'progression' | 'fallback';

export type ArchiveRecommendationResponse =
  | { state: 'available'; recommendation: ArchiveRecommendation }
  | { state: 'exhausted'; recommendation: null }
  | { state: 'temporarily_unavailable'; recommendation: null };

export type ArchiveRecommendation = {
  dailyCaseId: string;
  displayLabel: string;
  difficulty: string | null;
  status: ArchiveRecommendationStatus;
  recommendationReason: ArchiveRecommendationReason;
  recommendationVersion: string;
};

type Candidate = {
  id: string;
  date: Date;
  track: PublishTrack;
  sequenceIndex: number;
  case: { difficulty: string | null; publicNumber: number | null };
  sessions: Array<{ status: string; completedAt: Date | null }>;
};

@Injectable()
export class ArchiveRecommendationService {
  constructor(private readonly prisma: PrismaService) {}

  async recommend(input: {
    userId: string;
    exclusions?: string[];
    date?: Date | string;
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
    const select = {
      id: true, date: true, track: true, sequenceIndex: true,
      case: { select: { difficulty: true, publicNumber: true } },
      sessions: {
        where: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } },
        select: { status: true, completedAt: true },
        orderBy: [{ startedAt: 'desc' as const }, { id: 'desc' as const }], take: 1,
      },
    } satisfies Prisma.DailyCaseSelect;
    const orderBy = [{ date: 'desc' as const }, { track: 'asc' as const }, { sequenceIndex: 'asc' as const }, { id: 'desc' as const }];
    const unfinished = await this.prisma.dailyCase.findFirst({
      where: { ...baseWhere, sessions: { some: { userId: input.userId, NOT: { status: 'completed', completedAt: { not: null } } } } },
      orderBy, select,
    });
    if (unfinished) return { state: 'available', recommendation: this.map(unfinished, 'resume') };
    const unplayed = await this.prisma.dailyCase.findFirst({
      where: { ...baseWhere, sessions: { none: { userId: input.userId } } }, orderBy, select,
    });
    if (unplayed) return { state: 'available', recommendation: this.map(unplayed, 'progression') };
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
      if (anyEligible) return { state: 'temporarily_unavailable', recommendation: null };
    }
    return { state: 'exhausted', recommendation: null };
  }

  private normalizeExclusions(values: string[]): string[] {
    const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
    if (unique.length > 10 || unique.some((value) => !/^[A-Za-z0-9_-]{8,100}$/.test(value))) {
      throw new BadRequestException('Recommendation exclusions are invalid');
    }
    return unique;
  }

  private map(candidate: Candidate, reason: ArchiveRecommendationReason): ArchiveRecommendation {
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
