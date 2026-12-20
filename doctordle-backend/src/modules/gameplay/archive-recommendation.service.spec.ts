import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ArchiveRecommendationService } from './archive-recommendation.service';
import { AdaptiveDifficultyService } from './adaptive-difficulty.service';
import { SpecialtyCandidateRankingService } from './specialty-candidate-ranking.service';
import { SpecialtyPerformanceProfileService } from './specialty-performance-profile.service';
import { PrismaService } from '../../core/db/prisma.service';

const candidate = (id: string, date: string, session: object | null = null, difficulty: string | null = 'medium') => ({
  id, date: new Date(date), track: 'DAILY', sequenceIndex: 0,
  case: { difficulty, publicNumber: null }, sessions: session ? [session] : [],
});

describe('ArchiveRecommendationService', () => {
  afterEach(() => {
    delete process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED;
  });

  const makeService = (findFirst: jest.Mock, findUnique = jest.fn().mockResolvedValue({ subscriptionTier: 'free' }), findMany = jest.fn().mockResolvedValue([])) => {
    const prisma = { user: { findUnique }, dailyCase: { findFirst, findMany } } as never;
    return { service: new ArchiveRecommendationService(prisma, new AdaptiveDifficultyService(), new SpecialtyPerformanceProfileService(), new SpecialtyCandidateRankingService()), prisma: prisma as { dailyCase: { findFirst: jest.Mock; findMany: jest.Mock } } };
  };

  it('returns the newest unfinished assignment before unplayed work', async () => {
    const findFirst = jest.fn()
      .mockResolvedValueOnce(candidate('active-older', '2025-01-01', { status: 'in_progress', completedAt: null }))
      .mockResolvedValueOnce(candidate('new', '2026-01-01'));
    const { service } = makeService(findFirst);
    const result = await service.recommend({ userId: 'user-1' });
    expect(result).toMatchObject({ state: 'available', recommendation: { dailyCaseId: 'active-older', status: 'in_progress', recommendationReason: 'resume' } });
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('skips unfinished assignments for an explicit fresh challenge recommendation', async () => {
    const findFirst = jest.fn().mockResolvedValue(candidate('fresh-case', '2026-01-01'));
    const { service } = makeService(findFirst);

    const result = await service.recommend({ userId: 'user-1', intent: 'fresh-challenge' });

    expect(result).toMatchObject({
      state: 'available',
      recommendation: { dailyCaseId: 'fresh-case', status: 'unplayed' },
    });
    expect(findFirst.mock.calls[0][0].where).toEqual(expect.objectContaining({
      sessions: { none: { userId: 'user-1' } },
    }));
  });

  it('maps an unplayed candidate without diagnosis or spoiler fields', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('case-1', '2025-02-01', null, null));
    const { service } = makeService(findFirst);
    const result = await service.recommend({ userId: 'user-1' });
    expect(result).toEqual({ state: 'available', recommendation: expect.objectContaining({ dailyCaseId: 'case-1', status: 'unplayed', difficulty: null, recommendationVersion: 'archive-v1' }), practiceAvailability: { state: 'exhausted', eligibleCountCapped: 0 } });
    expect(JSON.stringify(result)).not.toMatch(/diagnosis|clue|answer|explanation/i);
  });

  it('keeps archive-v1 projection free of specialty metadata when adaptive mode is disabled', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('case-1', '2025-02-01'));
    const { service } = makeService(findFirst);
    await service.recommend({ userId: 'user-1' });
    expect(findFirst.mock.calls[0][0].select.case.select).not.toHaveProperty('diagnosisRegistry');
  });

  it('returns temporary unavailability when exclusions hide an eligible case', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'hidden' });
    const { service } = makeService(findFirst);
    await expect(service.recommend({ userId: 'user-1', exclusions: ['hidden-1'] })).resolves.toEqual({ state: 'temporarily_unavailable', recommendation: null, practiceAvailability: { state: 'exhausted', eligibleCountCapped: 0 } });
    expect(findFirst).toHaveBeenCalledTimes(3);
  });

  it('returns exhausted only when the unrestricted eligible pool is empty', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const { service } = makeService(findFirst);
    await expect(service.recommend({ userId: 'user-1', exclusions: ['hidden-1'] })).resolves.toEqual({ state: 'exhausted', recommendation: null, practiceAvailability: { state: 'exhausted', eligibleCountCapped: 0 } });
  });

  it.each([
    ['malformed', ['bad value']], ['too many', Array.from({ length: 11 }, (_, i) => `case-${i}-id`)],
  ])('rejects %s exclusions', async (_label, exclusions) => {
    const { service } = makeService(jest.fn());
    await expect(service.recommend({ userId: 'user-1', exclusions })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deduplicates valid exclusions and preserves account isolation', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const findUnique = jest.fn().mockResolvedValue({ subscriptionTier: 'premium' });
    const { service, prisma } = makeService(findFirst, findUnique);
    await service.recommend({ userId: 'user-2', exclusions: ['case-1234', 'case-1234'] });
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'user-2' }, select: { subscriptionTier: true } });
    expect(prisma.dailyCase.findFirst.mock.calls[0][0].where.id).toEqual({ notIn: ['case-1234'] });
    expect(prisma.dailyCase.findFirst.mock.calls[0][0].where.track).toEqual({ in: ['DAILY', 'PREMIUM'] });
  });

  it('does not provision missing accounts', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const { service } = makeService(jest.fn(), findUnique);
    await expect(service.recommend({ userId: 'missing' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('performs bounded findFirst queries rather than loading the archive', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('one', '2024-01-01'));
    const { service } = makeService(findFirst);
    await service.recommend({ userId: 'user-1' });
    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(findFirst.mock.calls.every(([query]) => query.orderBy || query.select?.id)).toBe(true);
  });

  it('returns capped fresh practice availability without exposing candidates', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('one', '2024-01-01'));
    const findMany = jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }, { id: 'f' }]);
    const { service } = makeService(findFirst, undefined, findMany);
    const result = await service.recommend({ userId: 'user-1' });
    expect(result).toMatchObject({ practiceAvailability: { state: 'available', eligibleCountCapped: 5 } });
    expect(JSON.stringify(result)).not.toMatch(/"id":"[a-f]"/);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5, select: { id: true } }));
  });

  it('uses the opt-in adaptive path and preserves the response contract', async () => {
    process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED = 'true';
    const easy = candidate('easy-case', '2026-01-01', null, 'EASY');
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }) },
      dailyCase: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(easy), findMany: jest.fn().mockResolvedValue([easy]) },
      gameSession: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;
    const service = new ArchiveRecommendationService(prisma, new AdaptiveDifficultyService(), new SpecialtyPerformanceProfileService(), new SpecialtyCandidateRankingService());
    await expect(service.recommend({ userId: 'user-1' })).resolves.toMatchObject({
      state: 'available',
      recommendation: { dailyCaseId: 'easy-case', recommendationVersion: 'archive-v2-adaptive' },
    });
  });

  it('does not convert a completed session with no attempts into a failure outcome', async () => {
    process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED = 'true';
    const adaptive = {
      normalizeDifficulty: jest.fn().mockReturnValue('hard'),
      decide: jest.fn().mockReturnValue({ targetDifficulty: 'easy' }),
      fallbackOrder: jest.fn().mockReturnValue(['easy']),
    } as never;
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }) },
      dailyCase: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('easy-case', '2026-01-01', null, 'EASY')), findMany: jest.fn().mockResolvedValue([]) },
      gameSession: { findMany: jest.fn().mockResolvedValue([{ id: 'session-without-attempts', completedAt: new Date(), case: { difficulty: 'hard' }, attempts: [] }]) },
    } as never;
    const service = new ArchiveRecommendationService(prisma, adaptive, new SpecialtyPerformanceProfileService(), new SpecialtyCandidateRankingService());
    await service.recommend({ userId: 'user-1' });
    expect((adaptive as { decide: jest.Mock }).decide).toHaveBeenCalledWith({ outcomes: [] });
  });

  it('orders equal-timestamp final attempts by stable attempt id', async () => {
    process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED = 'true';
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }) },
      dailyCase: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(candidate('easy-case', '2026-01-01')), findMany: jest.fn().mockResolvedValue([]) },
      gameSession: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;
    const service = new ArchiveRecommendationService(prisma, new AdaptiveDifficultyService(), new SpecialtyPerformanceProfileService(), new SpecialtyCandidateRankingService());
    await service.recommend({ userId: 'user-1' });
    const query = (prisma as { gameSession: { findMany: jest.Mock } }).gameSession.findMany.mock.calls[0][0];
    expect(query.select.attempts.orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });

  it('does not report exhaustion when an excluded unfinished assignment remains eligible', async () => {
    process.env.ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED = 'true';
    const findFirst = jest.fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'unfinished' });
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ subscriptionTier: 'free' }) },
      dailyCase: { findFirst, findMany: jest.fn().mockResolvedValue([]) },
      gameSession: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;
    const service = new ArchiveRecommendationService(prisma, new AdaptiveDifficultyService(), new SpecialtyPerformanceProfileService(), new SpecialtyCandidateRankingService());
    await expect(service.recommend({ userId: 'user-1', exclusions: ['unfinished-1'] })).resolves.toEqual({
      state: 'temporarily_unavailable', recommendation: null, practiceAvailability: { state: 'exhausted', eligibleCountCapped: 0 },
    });
  });

  it('resolves all recommendation dependencies through NestJS', async () => {
    const module = await Test.createTestingModule({
      providers: [
        ArchiveRecommendationService,
        AdaptiveDifficultyService,
        SpecialtyPerformanceProfileService,
        SpecialtyCandidateRankingService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    expect(module.get(ArchiveRecommendationService)).toBeInstanceOf(ArchiveRecommendationService);
    await module.close();
  });
});
