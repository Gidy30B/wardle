import { AdaptiveDifficultyService } from '../modules/gameplay/adaptive-difficulty.service';
import { SpecialtyCandidateRankingService } from '../modules/gameplay/specialty-candidate-ranking.service';
import { SpecialtyPerformanceProfileService } from '../modules/gameplay/specialty-performance-profile.service';
import type { AdaptiveDifficulty } from '../modules/gameplay/adaptive-difficulty.types';
import type { SpecialtyPerformanceSession } from '../modules/gameplay/specialty-performance-profile.types';

export type InventoryCase = { id: string; difficulty: AdaptiveDifficulty; specialty: string | null };
type Strategy = 'chronological' | 'difficulty' | 'adaptive-specialty';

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

function clusteredInventory(size = 600): InventoryCase[] {
  return Array.from({ length: size }, (_, index) => ({
    id: `cluster-${index.toString().padStart(3, '0')}`,
    difficulty: difficulties[index % difficulties.length],
    specialty: Math.floor(index / difficulties.length) < 30 ? 'Cardiology' : ['Neurology', 'Respiratory', 'Dermatology', null][index % 4],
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

  for (let index = 0; index < 50 && remaining.length; index += 1) {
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

function compareStrategy(seedValue: number, strategy: Strategy, poolSize: number, inventoryInput: InventoryCase[]) {
  const random = seed(seedValue);
  const remaining = [...inventoryInput];
  const sessions: SpecialtyPerformanceSession[] = [];
  const outcomes: Array<{ id: string; completedAt: Date; difficulty: AdaptiveDifficulty; correct: boolean }> = [];
  const selected: InventoryCase[] = [];
  for (let index = 0; index < 50 && remaining.length; index += 1) {
    const decision = strategy === 'chronological' ? null : adaptive.decide({ outcomes });
    const target = decision?.targetDifficulty;
    const band = target ? adaptive.fallbackOrder(target).find((difficulty) => remaining.some((item) => item.difficulty === difficulty)) : null;
    const compatible = band ? remaining.filter((item) => item.difficulty === band) : remaining;
    const candidates = compatible.slice(0, poolSize);
    const profile = profileService.buildProfile(sessions);
    const rankedCandidate = strategy === 'adaptive-specialty' ? ranker.rank(candidates, profile) : null;
    const ranked = strategy === 'chronological' || strategy === 'difficulty'
      ? candidates[0]
      : candidates.find((item) => item.id === rankedCandidate?.id);
    const chosen = ranked ?? compatible[0];
    if (!chosen) break;
    remaining.splice(remaining.findIndex((item) => item.id === chosen.id), 1);
    selected.push(chosen);
    const correct = random() > (chosen.difficulty === 'hard' ? 0.35 : chosen.difficulty === 'medium' ? 0.25 : 0.15);
    const completedAt = new Date(Date.UTC(2026, 0, index + 1));
    outcomes.unshift({ id: `comparison-${seedValue}-${index}`, completedAt, difficulty: chosen.difficulty, correct });
    sessions.unshift({ id: `comparison-${seedValue}-${index}`, completedAt, specialty: chosen.specialty, attempts: [{ result: correct ? 'correct' : 'incorrect' }] });
  }
  return selected;
}

type SimulationMetrics = {
  cases: number;
  knownUnique10: number;
  knownUnique20: number;
  knownUnique50: number;
  unknownSpecialtyCases: number;
  immediateKnownRepetitionCount: number;
  immediateKnownTransitionCount: number;
  tripleKnownRepetitionCount: number;
  tripleKnownTransitionCount: number;
  difficulty: Record<string, number>;
};

export function simulationMetrics(selected: InventoryCase[]): SimulationMetrics {
  const runs = selected.length;
  let immediateKnownRepetitionCount = 0;
  let immediateKnownTransitionCount = 0;
  let tripleKnownRepetitionCount = 0;
  let tripleKnownTransitionCount = 0;
  for (let index = 1; index < runs; index += 1) {
    const previous = selected[index - 1].specialty;
    const current = selected[index].specialty;
    if (previous !== null && current !== null) {
      immediateKnownTransitionCount += 1;
      if (current === previous) immediateKnownRepetitionCount += 1;
    }
    if (index >= 2) {
      const beforePrevious = selected[index - 2].specialty;
      if (beforePrevious !== null && previous !== null && current !== null) {
        tripleKnownTransitionCount += 1;
        if (current === previous && previous === beforePrevious) tripleKnownRepetitionCount += 1;
      }
    }
  }
  return {
    cases: runs,
    knownUnique10: new Set(selected.slice(0, 10).map((item) => item.specialty).filter((specialty): specialty is string => specialty !== null)).size,
    knownUnique20: new Set(selected.slice(0, 20).map((item) => item.specialty).filter((specialty): specialty is string => specialty !== null)).size,
    knownUnique50: new Set(selected.map((item) => item.specialty).filter((specialty): specialty is string => specialty !== null)).size,
    unknownSpecialtyCases: selected.filter((item) => item.specialty === null).length,
    immediateKnownRepetitionCount,
    immediateKnownTransitionCount,
    tripleKnownRepetitionCount,
    tripleKnownTransitionCount,
    difficulty: Object.fromEntries(difficulties.map((difficulty) => [difficulty, selected.filter((item) => item.difficulty === difficulty).length])),
  };
}

export function summarizeSimulationRuns(runs: InventoryCase[][]) {
  const summaries = runs.map(simulationMetrics);
  const average = (key: 'knownUnique10' | 'knownUnique20' | 'knownUnique50' | 'unknownSpecialtyCases') =>
    summaries.reduce((total, item) => total + item[key], 0) / summaries.length;
  const weightedRate = (numerator: keyof SimulationMetrics, denominator: keyof SimulationMetrics) => {
    const totalNumerator = summaries.reduce((total, item) => total + Number(item[numerator]), 0);
    const totalDenominator = summaries.reduce((total, item) => total + Number(item[denominator]), 0);
    return totalDenominator > 0 ? totalNumerator / totalDenominator : 0;
  };
  return {
    averageKnownUnique10: average('knownUnique10'),
    averageKnownUnique20: average('knownUnique20'),
    averageKnownUnique50: average('knownUnique50'),
    averageUnknownSpecialtyCases: average('unknownSpecialtyCases'),
    weightedImmediateKnownRepetitionRate: weightedRate('immediateKnownRepetitionCount', 'immediateKnownTransitionCount'),
    weightedTripleKnownRepetitionRate: weightedRate('tripleKnownRepetitionCount', 'tripleKnownTransitionCount'),
  };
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

  for (const inventorySize of [300, 600]) {
    const comparisonInventory = clusteredInventory(inventorySize);
    const first = JSON.stringify(compareStrategy(7, 'adaptive-specialty', 30, comparisonInventory));
    const second = JSON.stringify(compareStrategy(7, 'adaptive-specialty', 30, comparisonInventory));
    if (first !== second) throw new Error('Simulation reproducibility assertion failed');
    for (const poolSize of [10, 30, 50, 100, comparisonInventory.length]) {
      for (const strategy of ['chronological', 'difficulty', 'adaptive-specialty'] as Strategy[]) {
        const selected = Array.from({ length: 100 }, (_, index) => compareStrategy(index + 1, strategy, poolSize, comparisonInventory));
        console.log(JSON.stringify({ comparison: strategy, inventorySize, poolSize, runs: selected.length, ...summarizeSimulationRuns(selected) }));
      }
    }
  }
}

if (require.main === module) main();
