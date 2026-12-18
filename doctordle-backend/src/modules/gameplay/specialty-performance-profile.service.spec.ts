import { SpecialtyPerformanceProfileService } from './specialty-performance-profile.service';
import type { SpecialtyPerformanceSession } from './specialty-performance-profile.types';

const session = (
  id: string,
  specialty: string | null,
  completedAt: string,
  result: string = 'correct',
): SpecialtyPerformanceSession => ({
  id,
  specialty,
  completedAt: new Date(completedAt),
  attempts: [{ result }],
});

describe('SpecialtyPerformanceProfileService', () => {
  const service = new SpecialtyPerformanceProfileService();

  it('returns an empty profile for a new player', () => {
    expect(service.buildProfile([])).toMatchObject({
      totalValidCompletedSessions: 0,
      recentSpecialtySequence: [],
      immediatelyPreviousSpecialty: null,
      consecutiveSameSpecialtyExposure: 0,
      unknownSpecialtyCount: 0,
      entries: [],
    });
  });

  it('requires five valid outcomes and accuracy strictly below sixty percent', () => {
    const sessions = [
      session('1', 'Cardiology', '2026-01-05', 'correct'),
      session('2', 'Cardiology', '2026-01-04', 'correct'),
      session('3', 'Cardiology', '2026-01-03', 'wrong'),
      session('4', 'Cardiology', '2026-01-02', 'wrong'),
      session('5', 'Cardiology', '2026-01-01', 'wrong'),
    ];
    const entry = service.buildProfile(sessions).entries[0];
    expect(entry).toMatchObject({ completedCount: 5, accuracy: 0.4, sufficientEvidence: true, weaknessEligible: true });
    expect(service.buildProfile(sessions.slice(0, 4)).entries[0].weaknessEligible).toBe(false);
    const exactlySixty = service.buildProfile([
      ...sessions.slice(0, 4), session('6', 'Cardiology', '2025-12-31', 'correct'),
    ]).entries[0];
    expect(exactlySixty.accuracy).toBe(0.6);
    expect(exactlySixty.weaknessEligible).toBe(false);
  });

  it('keeps performance and exposure evidence distinct across specialties', () => {
    const profile = service.buildProfile([
      session('a', 'Neurology', '2026-01-05', 'wrong'),
      session('b', 'Neurology', '2026-01-04', 'wrong'),
      session('c', 'Cardiology', '2026-01-03'),
      session('d', 'Cardiology', '2026-01-02'),
      session('e', 'Cardiology', '2026-01-01'),
    ]);
    expect(profile.recentSpecialtySequence).toEqual(['Neurology', 'Neurology', 'Cardiology', 'Cardiology', 'Cardiology']);
    expect(profile.immediatelyPreviousSpecialty).toBe('Neurology');
    expect(profile.consecutiveSameSpecialtyExposure).toBe(2);
    expect(profile.entries.find((entry) => entry.specialty === 'Neurology')).toMatchObject({ consecutiveRecentFailures: 2, weaknessEligible: false });
  });

  it('preserves unknown exposure positions and interrupts consecutive exposure', () => {
    expect(service.buildProfile([
      session('n1', 'Neurology', '2026-01-03'),
      session('u1', null, '2026-01-02'),
      session('n2', 'Neurology', '2026-01-01'),
    ])).toMatchObject({
      recentSpecialtySequence: ['Neurology', null, 'Neurology'],
      immediatelyPreviousSpecialty: 'Neurology',
      consecutiveSameSpecialtyExposure: 1,
      unknownSpecialtyCount: 1,
    });

    expect(service.buildProfile([
      session('u1', null, '2026-01-03'),
      session('n1', 'Neurology', '2026-01-02'),
      session('n2', 'Neurology', '2026-01-01'),
    ])).toMatchObject({
      immediatelyPreviousSpecialty: null,
      consecutiveSameSpecialtyExposure: 0,
    });

    expect(service.buildProfile([
      session('n1', 'Neurology', '2026-01-03'),
      session('n2', 'Neurology', '2026-01-02'),
      session('u1', null, '2026-01-01'),
    ]).consecutiveSameSpecialtyExposure).toBe(2);

    expect(service.buildProfile([
      session('u1', null, '2026-01-02'),
      session('u2', null, '2026-01-01'),
    ]).consecutiveSameSpecialtyExposure).toBe(0);
  });

  it('counts unknown specialties but never makes them weakness eligible', () => {
    const profile = service.buildProfile([
      session('unknown', null, '2026-01-02', 'wrong'),
      session('blank', '   ', '2026-01-01', 'wrong'),
      session('known', 'Orthopedics', '2025-12-31'),
    ]);
    expect(profile.unknownSpecialtyCount).toBe(2);
    expect(profile.entries.map((entry) => entry.specialty)).toEqual(['Orthopaedics']);
  });

  it('excludes missing attempts and incomplete or invalid sessions', () => {
    const profile = service.buildProfile([
      { ...session('empty', 'Neurology', '2026-01-04'), attempts: [] },
      session('valid', 'Neurology', '2026-01-03'),
      { ...session('invalid', 'Neurology', '2026-01-02'), completedAt: new Date('invalid') },
    ]);
    expect(profile.totalValidCompletedSessions).toBe(1);
    expect(profile.entries[0]).toMatchObject({ completedCount: 1, solvedCount: 1 });
  });

  it('uses the bounded window and stable id tie-breaking', () => {
    const sessions = Array.from({ length: 25 }, (_, index) =>
      session(`id-${String(index).padStart(2, '0')}`, 'Cardiology', '2026-01-01'),
    );
    const first = service.buildProfile(sessions);
    const second = service.buildProfile([...sessions].reverse());
    expect(first.totalValidCompletedSessions).toBe(20);
    expect(first).toEqual(second);
  });

  it('normalizes recognized aliases deterministically', () => {
    const profile = service.buildProfile([
      session('1', 'orthopedic', '2026-01-01'),
      session('2', 'Orthopaedics', '2025-12-31'),
    ]);
    expect(profile.entries).toHaveLength(1);
    expect(profile.entries[0].specialty).toBe('Orthopaedics');
  });
});
