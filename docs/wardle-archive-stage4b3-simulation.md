# Wardle Archive Stage 4B.3 Simulation

This document records the reproducible, backend-only inventory simulation for
the adaptive archive recommendation path. The simulation uses the production
`AdaptiveDifficultyService`, `SpecialtyPerformanceProfileService`, and
`SpecialtyCandidateRankingService`; it does not connect to a database or
duplicate the specialty ranking algorithm.

## Method

Run from `doctordle-backend` with:

```text
npm run simulate:archive
```

The historical profile run used 100 deterministic seeds per scenario and 20 completed
assignments per seed. Each selected assignment is removed from the eligible
inventory, added to the bounded adaptive outcome history and added to the
bounded specialty exposure history. The profile service therefore applies its
20-session performance window and five-session exposure window on every next
selection. Seeded outcomes are synthetic: new players succeed on easy cases,
strong players succeed, struggling players fail, and the weak-Neurology
scenario succeeds except when the selected specialty is Neurology. These are
control inputs for algorithm comparison, not clinical or engagement claims.

The inventory contains 90 released, eligible synthetic assignments distributed
across easy/medium/hard and Cardiology/Neurology/Dermatology/unknown. No
premium, future, editorially excluded, or unfinished assignments are included
in this harness; those eligibility rules remain owned by the production
archive query.

## Historical 20-selection output

The baseline run on 2026-12-18 produced 2,000 completed synthetic assignments
per scenario (100 seeds × 20 selections):

| Scenario | Easy | Medium | Hard | Unique specialties | Difficulty fallbacks | Relaxations |
|---|---:|---:|---:|---:|---:|---:|
| New | 1,111 | 651 | 238 | 3 | 0 | 0 |
| Strong / active | 506 | 701 | 793 | 3 | 0 | 0 |
| Struggling | 1,420 | 543 | 37 | 3 | 0 | 0 |
| Weak Neurology | 975 | 740 | 285 | 3 | 0 | 0 |
| Multiple weak specialties | 1,363 | 554 | 83 | 3 | 0 | 0 |
| Returning | 767 | 821 | 412 | 3 | 0 | 0 |
| Nearly exhausted | 200 | 200 | 100 | 4 | 197 | 0 |
| Single specialty | 506 | 701 | 793 | 1 | 0 | 1,800 |

This historical output is retained for comparison. The corrected harness also
runs 50 selections per seed and emits comparative strategy/pool records.

The harness is a behavioural guard, not an engagement experiment. It does not
claim retention, learning improvement, or an optimal clinical curriculum.

## Comparative validation

The final-validation run uses 300 and 600 assignments, 100 seeds, and 50
selections per seed. The chronological control selects the first eligible
assignment without adaptive difficulty. The difficulty-only control applies
Stage 4A difficulty selection, and adaptive-specialty then uses the production
ranker after the same difficulty choice. Outcomes use the same seeded random
stream for each strategy.

| Strategy / pool | Avg known unique, first 10 | Avg known unique, first 20 | Weighted known immediate repeat | Weighted known third consecutive |
|---|---:|---:|---:|---:|
| Chronological / 10 | 1.00 | 1.00 | 100% | 100% |
| Adaptive specialty / 10 | 1.00 | 1.00 | 96.37% | 95.56% |
| Chronological / 30 | 1.00 | 1.00 | 100% | 100% |
| Adaptive specialty / 30 | 4.00 | 4.00 | 4.35% | 0.90% |
| Adaptive specialty / 50+ | 4.00 | 4.00 | 0% | 0% |

For the corrected clustered inventory, pool 10 adaptive selection averaged
1.00 known specialty in the first 10 cases, 96.37% weighted known immediate
repetition and 95.56% weighted known third-consecutive repetition. Pool 30
averaged 4.00 known specialties, 4.35% immediate repetition and 0.90%
third-consecutive repetition. Pools 50, 100, and full inventory averaged 4.00
known specialties and 0% for both weighted repetition measures. The 300- and
600-assignment runs showed the same qualitative result.

The clustered newest-30 scenario demonstrates material truncation effects at
pool size 10: older specialty alternatives are missed. Increasing from 30 to
50 or the full synthetic inventory did not increase known-specialty diversity
beyond four, although it removed the remaining measured repetition in this
controlled inventory. This does not justify increasing production query volume
without real-inventory evidence, so the production pool remains 30.

Repetition rates are weighted over valid within-player known-specialty
transitions only. Unknown specialties are excluded from known-diversity and
repetition denominators, while their case counts remain in the bounded player
history. No transition is formed between players.

The nearly exhausted scenario produced 500 selections across 100 seeds and
197 difficulty fallbacks; no simulated false exhaustion or completed
assignment reselection occurred. The single-specialty scenario produced 1,800
explicit repetition relaxations, demonstrating sparse-inventory handling
rather than an avoidable-diversity failure.

## Correctness and query implications

- Difficulty target selection precedes specialty ranking.
- Selection is deterministic for identical seed, history, and inventory.
- Completed synthetic assignments are removed and cannot be selected again.
- The production ranker remains bounded to 30 candidates per compatible band.
- The profile history remains bounded to 20 sessions and five recent exposure
  positions.
- No per-specialty or per-candidate database query is introduced.
- Resume, entitlement, release, editorial, exclusion, and temporary-unavailable
  semantics remain in `ArchiveRecommendationService` and are not simulated by
  a second eligibility implementation.

## Candidate-pool review

The harness compares 10, 30, 50, 100, and full-inventory reference pools while
leaving production retrieval at 30. Pool size 10 misses older alternatives in
the clustered scenario; pools above 30 did not materially improve the matched
synthetic metrics. This is a simulation finding, not a database query-plan
measurement.

## Remaining risks and Stage 4B.4 readiness

The simulation does not validate live Prisma query plans, production inventory
skew, or real player behaviour. It also does not model inactivity decay, which
is deliberately outside this stage. Stage 4B.4 should remain gated on review
of real inventory measurements, candidate-pool coverage, and a decision about
whether additional observability is needed. The adaptive feature flag remains
disabled by default.
