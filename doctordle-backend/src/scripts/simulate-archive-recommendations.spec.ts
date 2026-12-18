import { simulationMetrics, summarizeSimulationRuns, type InventoryCase } from './simulate-archive-recommendations';

const item = (id: string, specialty: string | null): InventoryCase => ({
  id,
  difficulty: 'easy',
  specialty,
});

describe('archive recommendation simulation metrics', () => {
  it('preserves unknown cases without creating cross-unknown repetition', () => {
    const metrics = simulationMetrics([
      item('a', 'Neurology'),
      item('b', null),
      item('c', 'Neurology'),
      item('d', 'Cardiology'),
    ]);

    expect(metrics.unknownSpecialtyCases).toBe(1);
    expect(metrics.knownUnique50).toBe(2);
    expect(metrics.immediateKnownTransitionCount).toBe(1);
    expect(metrics.immediateKnownRepetitionCount).toBe(0);
  });

  it('weights only valid within-player transitions and never concatenates players', () => {
    const summary = summarizeSimulationRuns([
      [item('a', 'Neurology'), item('b', 'Neurology')],
      [item('c', 'Cardiology'), item('d', 'Cardiology')],
    ]);

    expect(summary.weightedImmediateKnownRepetitionRate).toBe(1);
    expect(summary.weightedTripleKnownRepetitionRate).toBe(0);
  });
});
