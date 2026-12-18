import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CaseEditorialStatus, PublishTrack } from '@prisma/client';
import { CaseEligibilityPolicyService } from '../cases/case-eligibility-policy.service';
import { DailyCasesService, normalizeDailyDate } from './daily-cases.service';

function createService(prisma: any) {
  return new DailyCasesService(prisma, new CaseEligibilityPolicyService());
}

function dailyCase(overrides: Partial<any> = {}) {
  return {
    id: overrides.id ?? 'daily-1',
    caseId: overrides.caseId ?? 'case-1',
    date: overrides.date ?? normalizeDailyDate('2026-08-10'),
    track: overrides.track ?? PublishTrack.DAILY,
    sequenceIndex: overrides.sequenceIndex ?? 1,
    case: {
      id: overrides.caseId ?? 'case-1',
      publicNumber: overrides.publicNumber ?? 61,
      difficulty: overrides.difficulty ?? 'STANDARD',
      editorialStatus:
        overrides.editorialStatus ?? CaseEditorialStatus.PUBLISHED,
    },
    sessions: overrides.sessions ?? [],
  };
}

describe('DailyCasesService archive', () => {
  it('returns released archive cases with user-specific status and no spoiler fields', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findMany: jest.fn().mockResolvedValue([
          dailyCase({ id: 'daily-unplayed', sessions: [] }),
          dailyCase({
            id: 'daily-active',
            sessions: [{ status: 'active', completedAt: null }],
          }),
          dailyCase({
            id: 'daily-completed',
            sessions: [
              {
                status: 'completed',
                completedAt: new Date('2026-08-10T08:05:00.000Z'),
              },
            ],
          }),
        ]),
      },
    };
    const service = createService(prisma);

    const result = await service.listArchiveForUser({
      userId: 'user-1',
      date: '2026-08-11T12:00:00.000Z',
    });

    expect(prisma.dailyCase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          date: { lt: normalizeDailyDate('2026-08-11T12:00:00.000Z') },
          track: { in: [PublishTrack.DAILY] },
        }),
        select: expect.not.objectContaining({
          diagnosis: expect.anything(),
          explanation: expect.anything(),
          clues: expect.anything(),
          differentials: expect.anything(),
        }),
      }),
    );
    expect(result.items).toEqual([
      expect.objectContaining({
        dailyCaseId: 'daily-unplayed',
        status: 'unplayed',
        completedAt: null,
      }),
      expect.objectContaining({
        dailyCaseId: 'daily-active',
        status: 'in_progress',
        completedAt: null,
      }),
      expect.objectContaining({
        dailyCaseId: 'daily-completed',
        status: 'completed',
        completedAt: '2026-08-10T08:05:00.000Z',
      }),
    ]);
    expect(JSON.stringify(result.items)).not.toContain('diagnosis');
    expect(JSON.stringify(result.items)).not.toContain('explanation');
  });

  it('does not let another user completion mark my archive item completed', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findMany: jest
          .fn()
          .mockResolvedValue([dailyCase({ id: 'daily-1', sessions: [] })]),
      },
    };
    const service = createService(prisma);

    const result = await service.listArchiveForUser({ userId: 'user-1' });

    expect(prisma.dailyCase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          sessions: expect.objectContaining({
            where: { userId: 'user-1' },
            orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
          }),
        }),
      }),
    );
    expect(result.items[0]).toMatchObject({ status: 'unplayed' });
  });

  it('blocks future DailyCase IDs from archive start', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findUnique: jest.fn().mockResolvedValue(
          dailyCase({
            id: 'future-daily',
            date: normalizeDailyDate('2026-08-12'),
          }),
        ),
      },
    };
    const service = createService(prisma);

    await expect(
      service.assertDailyCaseReleasedForUser({
        userId: 'user-1',
        dailyCaseId: 'future-daily',
        date: '2026-08-11T12:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('blocks unplayable historical DailyCases from archive start', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findUnique: jest.fn().mockResolvedValue(
          dailyCase({
            id: 'draft-daily',
            editorialStatus: CaseEditorialStatus.DRAFT,
          }),
        ),
      },
    };
    const service = createService(prisma);

    await expect(
      service.assertDailyCaseReleasedForUser({
        userId: 'user-1',
        dailyCaseId: 'draft-daily',
        date: '2026-08-11T12:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks premium archive cases for free users', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findUnique: jest.fn().mockResolvedValue(
          dailyCase({
            id: 'premium-daily',
            track: PublishTrack.PREMIUM,
          }),
        ),
      },
    };
    const service = createService(prisma);

    await expect(
      service.assertDailyCaseReleasedForUser({
        userId: 'user-1',
        dailyCaseId: 'premium-daily',
        date: '2026-08-11T12:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses bounded monthly dates while preserving multiple eligible tracks', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'premium' }),
      },
      dailyCase: {
        findMany: jest.fn().mockResolvedValue([
          dailyCase({
            id: 'daily-june',
            date: normalizeDailyDate('2026-06-15'),
          }),
          dailyCase({
            id: 'premium-june',
            date: normalizeDailyDate('2026-06-15'),
            track: PublishTrack.PREMIUM,
            sequenceIndex: 2,
          }),
        ]),
      },
    };
    const service = createService(prisma);

    const result = await service.listArchiveForUser({
      userId: 'premium-user',
      date: '2026-11-24',
      year: 2026,
      month: 6,
      limit: 100,
    });

    expect(prisma.dailyCase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          date: {
            gte: normalizeDailyDate('2026-06-01'),
            lt: normalizeDailyDate('2026-07-01'),
          },
          track: { in: [PublishTrack.DAILY, PublishTrack.PREMIUM] },
        }),
      }),
    );
    expect(result.entitlement).toBe('premium');
    expect(result.items.map((item) => item.dailyCaseId)).toEqual([
      'daily-june',
      'premium-june',
    ]);
  });

  it('rejects incomplete or invalid monthly ranges', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: { findMany: jest.fn() },
    };
    const service = createService(prisma);

    await expect(
      service.listArchiveForUser({ userId: 'user-1', year: 2026 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.listArchiveForUser({ userId: 'user-1', year: 2026, month: 13 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('derives navigation metadata from the same entitlement and eligibility filters', async () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { date: normalizeDailyDate('2026-06-02') },
            { date: normalizeDailyDate('2026-06-30') },
            { date: normalizeDailyDate('2026-08-01') },
          ]),
      },
    };
    const service = createService(prisma);

    const result = await service.listArchiveMonthsForUser({
      userId: 'user-1',
      date: '2026-11-24',
    });

    expect(prisma.dailyCase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          date: { lt: normalizeDailyDate('2026-11-24') },
          track: { in: [PublishTrack.DAILY] },
          case: {
            editorialStatus: {
              in: [
                CaseEditorialStatus.READY_TO_PUBLISH,
                CaseEditorialStatus.APPROVED,
                CaseEditorialStatus.PUBLISHED,
              ],
            },
          },
        }),
        distinct: ['date'],
      }),
    );
    expect(result).toMatchObject({
      entitlement: 'free',
      oldestDate: '2026-06-02',
      newestDate: '2026-08-01',
      availableMonths: ['2026-06', '2026-08'],
    });
  });

  it('reaches every eligible assignment without cursor duplicates or gaps', async () => {
    const eligible = Array.from({ length: 205 }, (_, index) =>
      dailyCase({
        id: `daily-${String(index).padStart(3, '0')}`,
        date: new Date(Date.UTC(2026, 10, 23 - index)),
      }),
    );
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }),
      },
      dailyCase: {
        findMany: jest.fn().mockImplementation(({ cursor, skip, take }) => {
          const cursorIndex = cursor
            ? eligible.findIndex((item) => item.id === cursor.id)
            : -1;
          const start = cursorIndex >= 0 ? cursorIndex + (skip ?? 0) : 0;
          return eligible.slice(start, start + take);
        }),
      },
    };
    const service = createService(prisma);
    const reachableArchiveIds: string[] = [];
    let cursor: string | undefined;

    do {
      const page = await service.listArchiveForUser({
        userId: 'user-1',
        date: '2027-01-01',
        limit: 100,
        cursor,
      });
      reachableArchiveIds.push(...page.items.map((item) => item.dailyCaseId));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    const eligibleDatabaseIds = eligible.map((item) => item.id);
    expect(new Set(reachableArchiveIds)).toEqual(new Set(eligibleDatabaseIds));
    expect(reachableArchiveIds).toHaveLength(205);
  });
});
