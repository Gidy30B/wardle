import { AdaptiveDifficultyService } from '../modules/gameplay/adaptive-difficulty.service';
import { SpecialtyCandidateRankingService } from '../modules/gameplay/specialty-candidate-ranking.service';
import { SpecialtyPerformanceProfileService } from '../modules/gameplay/specialty-performance-profile.service';
import type { AdaptiveDifficulty } from '../modules/gameplay/adaptive-difficulty.types';
import type { SpecialtyPerformanceSession } from '../modules/gameplay/specialty-performance-profile.types';

type InventoryCase = { id: string; difficulty: AdaptiveDifficulty; specialty: string | null };

const adaptive = new AdaptiveDifficultyService();
const profileService = new SpecialtyPerformanceProfileService();
const ranker = new SpecialtyCandidateRankingService();
const difficulties: AdaptiveDifficulty[] = ['easy', 'medium', 'hard'];

function inventory(availableSpecialties = ['Cardiology', 'Neurology', 'Dermatology', null], size = 90): InventoryCase[] {
  return Array.from({ length: size }, (_, index) => ({
    id: `case-${index.toString().padStart(3, '0')}`,
    difficulty: difficulties[index % difficulties.length],
    specialty: availableSpecialties[index % availableSpecialties.length],
  }));
}

function seed(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
  };
}

function run(seedValue: number, outcome: (difficulty: AdaptiveDifficulty, specialty: string | null, index: number) => boolean, availableSpecialties?: string[], size = 90) {
  const random = seed(seedValue);
  const remaining = inventory(availableSpecialties, size);
  const sessions: SpecialtyPerformanceSession[] = [];
  const outcomes = [] as Array<{ id: string; completedAt: Date; difficulty: AdaptiveDifficulty; correct: boolean }>;
  const selected: InventoryCase[] = [];
  let difficultyFallbacks = 0;
  let repetitionRelaxations = 0;

  for (let index = 0; index < 20 && remaining.length; index += 1) {
    const decision = adaptive.decide({ outcomes });
    const target = decision.targetDifficulty;
    const order = adaptive.fallbackOrder(target);
    const chosenBand = order.find((difficulty) => remaining.some((item) => item.difficulty === difficulty));
    if (!chosenBand) break;
    if (chosenBand !== target) difficultyFallbacks += 1;
    const candidates = remaining.filter((item) => item.difficulty === chosenBand).slice(0, 30);
    const profile = profileService.buildProfile(sessions);
    const ranked = ranker.rank(candidates, profile);
    if (!ranked) break;
    const chosen = candidates.find((item) => item.id === ranked.id);
    if (!chosen) break;
    if (ranked.reasonCodes.includes('specialty_repeat_relaxed')) repetitionRelaxations += 1;
    remaining.splice(remaining.findIndex((item) => item.id === chosen.id), 1);
    selected.push(chosen);
    const correct = outcome(chosen.difficulty, chosen.specialty, index) || random() > 0.8;
    const completedAt = new Date(Date.UTC(2026, 0, index + 1));
    outcomes.unshift({ id: `session-${seedValue}-${index}`, completedAt, difficulty: chosen.difficulty, correct });
    sessions.unshift({ id: `session-${seedValue}-${index}`, completedAt, specialty: chosen.specialty, attempts: [{ result: correct ? 'correct' : 'incorrect' }] });
  }
  return { selected, difficultyFallbacks, repetitionRelaxations, remaining };
}

function main() {
  const scenarios: Record<string, { outcome: (difficulty: AdaptiveDifficulty, specialty: string | null, index: number) => boolean; specialties?: string[]; size?: number }> = {
    new: { outcome: (difficulty: AdaptiveDifficulty) => difficulty === 'easy' },
    strong: { outcome: () => true },
    struggling: { outcome: () => false },
    weakNeurology: { outcome: (_difficulty: AdaptiveDifficulty, specialty: string | null) => specialty !== 'Neurology' },
    multipleWeak: { outcome: (_difficulty: AdaptiveDifficulty, specialty: string | null) => specialty !== 'Neurology' && specialty !== 'Dermatology' },
    active: { outcome: () => true },
    returning: { outcome: (_difficulty: AdaptiveDifficulty, _specialty: string | null, index: number) => index % 4 !== 0 },
    nearlyExhausted: { outcome: () => true },
  };
  scenarios.singleSpecialty = { outcome: () => true, specialties: ['Neurology'] };
  for (const [name, config] of Object.entries(scenarios)) {
    const runs = Array.from({ length: 100 }, (_, index) => run(index + 1, config.outcome, config.specialties, name === 'nearlyExhausted' ? 5 : config.size));
    const selected = runs.flatMap((item) => item.selected);
    const counts = Object.fromEntries(difficulties.map((difficulty) => [difficulty, selected.filter((item) => item.difficulty === difficulty).length]));
    const specialties = new Set(selected.map((item) => item.specialty ?? 'unknown')).size;
    const fallbacks = runs.reduce((total, item) => total + item.difficultyFallbacks, 0);
    const relaxed = runs.reduce((total, item) => total + item.repetitionRelaxations, 0);
    console.log(JSON.stringify({ scenario: name, runs: runs.length, completedCases: selected.length, counts, uniqueSpecialties: specialties, difficultyFallbacks: fallbacks, repetitionRelaxations: relaxed }));
  }
}

main();
