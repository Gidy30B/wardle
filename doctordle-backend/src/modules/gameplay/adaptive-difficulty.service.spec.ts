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

  it('shifts short-term target easier after two failures', () => {
    const outcomes = [outcome('f2', false, 'hard'), outcome('f1', false, 'medium'), ...Array.from({ length: 8 }, (_, index) => outcome(`old-${index}`, true, 'medium', index + 1))];
    const decision = service.decide({ outcomes });
    expect(decision.reasonCodes).toContain('recent_failures');
    expect(decision.distribution.easy).toBeGreaterThan(30);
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
});
