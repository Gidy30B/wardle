import { SpecialtyCandidateRankingService } from './specialty-candidate-ranking.service';
import type { SpecialtyPerformanceProfile } from './specialty-performance-profile.types';

const profile = (overrides: Partial<SpecialtyPerformanceProfile> = {}): SpecialtyPerformanceProfile => ({
  totalValidCompletedSessions: 5,
  recentSpecialtySequence: ['Cardiology'],
  immediatelyPreviousSpecialty: 'Cardiology',
  consecutiveSameSpecialtyExposure: 1,
  unknownSpecialtyCount: 0,
  entries: [],
  ...overrides,
});

describe('SpecialtyCandidateRankingService', () => {
  const service = new SpecialtyCandidateRankingService();

  it('preserves deterministic archive order during cold start', () => {
    expect(service.rank([{ id: 'newest', specialty: 'Cardiology' }, { id: 'older', specialty: 'Neurology' }], profile({ totalValidCompletedSessions: 0 }))).toMatchObject({ id: 'newest', reasonCodes: ['specialty_cold_start'] });
  });

  it('supports a proven weak specialty without exposing ranking metadata publicly', () => {
    const result = service.rank(
      [{ id: 'weak', specialty: 'Neurology' }, { id: 'other', specialty: 'Cardiology' }],
      profile({ entries: [{ specialty: 'Neurology', completedCount: 5, solvedCount: 2, missedCount: 3, accuracy: 0.4, recentCompletedCount: 2, recentSolvedCount: 0, recentAccuracy: 0, lastSeenAt: new Date(), consecutiveRecentFailures: 2, sufficientEvidence: true, weaknessEligible: true }] }),
    );
    expect(result?.id).toBe('weak');
    expect(result?.reasonCodes).toContain('specialty_weakness_support');
  });

  it('prefers recent diversity and penalizes an immediate repeat', () => {
    const result = service.rank([{ id: 'repeat', specialty: 'Cardiology' }, { id: 'new', specialty: 'Neurology' }], profile());
    expect(result?.id).toBe('new');
    expect(result?.reasonCodes).toContain('specialty_recent_diversity');
  });

  it('keeps unknown specialties eligible without bonuses', () => {
    const result = service.rank([{ id: 'unknown', specialty: null }], profile({ recentSpecialtySequence: ['Neurology'], immediatelyPreviousSpecialty: 'Neurology' }));
    expect(result?.reasonCodes).toContain('specialty_unknown_fallback');
  });

  it('does not rank unknown specialties as weak or explored', () => {
    const result = service.rank([{ id: 'unknown', specialty: null }], profile());
    expect(result?.reasonCodes).toEqual(['specialty_unknown_fallback']);
  });
});
