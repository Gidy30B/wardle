import { AdaptiveDifficultyService } from './adaptive-difficulty.service';
import type { AdaptiveOutcome } from './adaptive-difficulty.types';

const outcome = (id: string, correct: boolean, difficulty: AdaptiveOutcome['difficulty'], daysAgo = 0): AdaptiveOutcome => ({
  id, correct, difficulty, completedAt: new Date(Date.now() - daysAgo * 86_400_000),
});

describe('AdaptiveDifficultyService', () => {
  const service = new AdaptiveDifficultyService();

  it('keeps new players in accessible foundation distribution', () => {
    const decision = service.decide({ outcomes: [] });
    expect(decision.stage).toBe('foundation');
    expect(decision.distribution).toEqual({ easy: 90, medium: 10, hard: 0 });
    expect(decision.targetDifficulty).not.toBe('hard');
  });

  it('progresses strong medium and hard performance conservatively', () => {
    const outcomes = Array.from({ length: 15 }, (_, index) => outcome(`case-${index}`, true, index < 5 ? 'medium' : 'hard'));
    expect(service.decide({ outcomes }).stage).toBe('expert');
  });

  it.each([
    ['foundation', 0, 'easy'],
    ['developing', 3, 'easy'],
    ['intermediate', 7, 'easy'],
    ['advanced', 10, 'medium'],
    ['expert', 15, 'hard'],
  ])('recognizes the %s progression stage', (_stage, count, difficulty) => {
    const outcomes = Array.from({ length: count }, (_, index) => outcome(`stage-${index}`, true, difficulty as AdaptiveOutcome['difficulty'], index));
    expect(service.decide({ outcomes }).stage).toBe(_stage);
  });

  it('does not promote expert on easy wins and one hard case', () => {
    const outcomes = Array.from({ length: 14 }, (_, index) => outcome(`easy-${index}`, true, 'easy', index + 1));
    outcomes.push(outcome('one-hard', true, 'hard'));
    expect(service.decide({ outcomes }).stage).not.toBe('expert');
  });

  it('shifts short-term target easier after two failures', () => {
    const outcomes = [outcome('f2', false, 'hard'), outcome('f1', false, 'medium'), ...Array.from({ length: 8 }, (_, index) => outcome(`old-${index}`, true, 'medium', index + 1))];
    const decision = service.decide({ outcomes });
    expect(decision.reasonCodes).toContain('recent_failures');
    expect(decision.distribution.easy).toBeGreaterThan(30);
    expect(decision.reasonCodes).not.toContain('difficulty_specific_failures:hard');
  });

  it('identifies repeated failures within one difficulty band only', () => {
    const outcomes = [outcome('h2', false, 'hard'), outcome('h1', false, 'hard'), outcome('m1', true, 'medium')];
    expect(service.decide({ outcomes }).reasonCodes).toContain('difficulty_specific_failures:hard');
  });

  it('does not treat unknown or missing evidence as a failure', () => {
    const outcomes = [outcome('unknown', false, 'unknown'), outcome('valid', true, 'easy')];
    const decision = service.decide({ outcomes });
    expect(decision.reasonCodes).not.toContain('recent_failures');
    expect(decision.reasonCodes).not.toContain('difficulty_specific_failures:unknown');
  });

  it('normalizes unknown labels and provides explicit fallback order', () => {
    expect(service.normalizeDifficulty('legacy')).toBe('unknown');
    expect(service.fallbackOrder('medium')).toEqual(['medium', 'easy', 'hard']);
  });

  it('is deterministic across repeated decisions and stable ordering', () => {
    const outcomes = [outcome('stable-b', true, 'medium', 1), outcome('stable-a', true, 'medium', 1)];
    expect(service.decide({ outcomes })).toEqual(service.decide({ outcomes: [...outcomes].reverse() }));
  });

  it('does not use incomplete or invalid records as performance evidence', () => {
    const decision = service.decide({ outcomes: [{ ...outcome('bad', false, 'hard'), completedAt: new Date('invalid') }] });
    expect(decision.validCompletedCases).toBe(0);
  });

  it('approximately follows the configured weighted distribution over independent seeds', () => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    for (let index = 0; index < 1000; index += 1) {
      counts[service.selectTargetForSeed({ easy: 90, medium: 10, hard: 0 }, `seed-${index}`)] += 1;
    }
    expect(counts.easy).toBeGreaterThan(850);
    expect(counts.easy).toBeLessThan(950);
    expect(counts.medium).toBeGreaterThan(50);
    expect(counts.hard).toBe(0);
  });

  it('keeps every configured distribution normalized across 1000 seeds', () => {
    const distributions = [
      { easy: 90, medium: 10, hard: 0 }, { easy: 65, medium: 30, hard: 5 },
      { easy: 30, medium: 55, hard: 15 }, { easy: 15, medium: 50, hard: 35 },
      { easy: 10, medium: 25, hard: 65 }, { easy: 100, medium: 0, hard: 0 },
    ];
    for (const distribution of distributions) {
      const counts = { easy: 0, medium: 0, hard: 0 };
      for (let index = 0; index < 1000; index += 1) {
        counts[service.selectTargetForSeed(distribution, `distribution-${index}`)] += 1;
      }
      expect(counts.easy + counts.medium + counts.hard).toBe(1000);
    }
  });

  it('matches every configured probability within a five-point tolerance', () => {
    const distributions = [
      { easy: 90, medium: 10, hard: 0 }, { easy: 65, medium: 30, hard: 5 },
      { easy: 30, medium: 55, hard: 15 }, { easy: 15, medium: 50, hard: 35 },
      { easy: 10, medium: 25, hard: 65 },
    ];
    for (const [distributionIndex, distribution] of distributions.entries()) {
      const counts = { easy: 0, medium: 0, hard: 0 };
      for (let index = 0; index < 1000; index += 1) {
        counts[service.selectTargetForSeed(distribution, `probability-${distributionIndex}-${index}`)] += 1;
      }
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        expect(counts[difficulty]).toBeGreaterThanOrEqual(distribution[difficulty] * 10 - 50);
        expect(counts[difficulty]).toBeLessThanOrEqual(distribution[difficulty] * 10 + 50);
        if (distribution[difficulty] === 0) expect(counts[difficulty]).toBe(0);
      }
    }
  });

  it('matches the actual failure and strong-run adaptation distributions', () => {
    const scenarios = [
      [
        'failures',
        [outcome('f2', false, 'hard'), outcome('f1', false, 'medium'), ...Array.from({ length: 8 }, (_, index) => outcome(`old-f-${index}`, true, 'medium', index + 1))],
      ],
      [
        'strong-run',
        [outcome('s3', true, 'easy'), outcome('s2', true, 'easy', 1), outcome('s1', true, 'easy', 2), ...Array.from({ length: 7 }, (_, index) => outcome(`old-s-${index}`, true, 'medium', index + 3))],
      ],
    ] as const;
    for (const [label, outcomes] of scenarios) {
      const decision = service.decide({ outcomes: [...outcomes] });
      const counts = { easy: 0, medium: 0, hard: 0 };
      for (let index = 0; index < 1000; index += 1) {
        counts[service.selectTargetForSeed(decision.distribution, `adaptation-${label}-${index}`)] += 1;
      }
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        expect(counts[difficulty]).toBeGreaterThanOrEqual(decision.distribution[difficulty] * 10 - 50);
        expect(counts[difficulty]).toBeLessThanOrEqual(decision.distribution[difficulty] * 10 + 50);
        if (decision.distribution[difficulty] === 0) expect(counts[difficulty]).toBe(0);
      }
    }
  });
});
