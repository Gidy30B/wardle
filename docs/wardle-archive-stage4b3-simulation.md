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

The harness runs 100 deterministic seeds per scenario and up to 20 completed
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

## Current measured output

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

Repetition relaxation was zero in this balanced inventory because the
candidate pool contained alternatives. The command emits the same JSON fields
on every run so reviewers can reproduce or extend these measurements.

The harness is a behavioural guard, not an engagement experiment. It does not
claim retention, learning improvement, or an optimal clinical curriculum.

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

The harness intentionally preserves the production pool size of 30. A wider
pool comparison should be added only with measured inventory evidence; this
stage does not automatically increase production retrieval or claim that a
larger pool improves recommendation quality.

## Remaining risks and Stage 4B.4 readiness

The simulation does not validate live Prisma query plans, production inventory
skew, or real player behaviour. It also does not model inactivity decay, which
is deliberately outside this stage. Stage 4B.4 should remain gated on review
of real inventory measurements, candidate-pool coverage, and a decision about
whether additional observability is needed. The adaptive feature flag remains
disabled by default.
