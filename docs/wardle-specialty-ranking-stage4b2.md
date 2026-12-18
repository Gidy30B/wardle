# Wardle Specialty-Aware Archive Ranking — Stage 4B.2

Stage 4B.2 integrates the bounded Stage 4B.1 specialty profile after existing
eligibility, resume precedence, and Stage 4A difficulty selection. The public
recommendation response is unchanged and the adaptive feature flag remains
disabled by default.

## Architecture

`ArchiveRecommendationService` retrieves at most 30 unplayed candidates for
each attempted difficulty band. Candidates are filtered by release date,
editorial status, entitlement, exclusions, and completed-session state before
the limit is applied. `SpecialtyCandidateRankingService` ranks that bounded
pool in memory. It has no database, network, Redis, AI, or frontend dependency.

Resume selection remains first. Specialty ranking cannot override access or an
eligible unfinished assignment.

## Ranking configuration

The provisional constants are centralized in
`specialty-candidate-ranking.service.ts`:

- candidate pool: 30;
- weakness support: +20;
- recent diversity: +15;
- bounded exploration: +10;
- immediate repeat: -25;
- maximum consecutive exposure: 2.

Weakness support still requires the Stage 4B.1 minimum of five valid outcomes
and accuracy strictly below 60%. Exploration means no exposure in the bounded
20-session profile; it does not claim lifetime novelty.

Unknown specialties receive no positive ranking signals. With valid history,
known candidates are preferred even when their score is negative; unknown
inventory is used only when no suitable known candidate remains. Unknown
positions interrupt exposure streaks. Candidate labels use the shared
specialty normalizer, so aliases, whitespace and blank values cannot create
artificial exploration bonuses.

## Ordering and fallback

Equal scores preserve the database order: release date descending, track
ascending, sequence index ascending, and assignment ID descending. Cold-start
players preserve the first candidate in that order. Difficulty fallback remains
the Stage 4A fallback order, followed by unknown runtime difficulty.

Specialty scarcity never changes the selected difficulty band. If specialty
preferences cannot be satisfied, the bounded eligible pool is still used. Two
consecutive exposures to a known specialty temporarily exclude that specialty
when another known candidate exists; if no alternative exists, the restriction
is relaxed and the internal `specialty_repeat_relaxed` reason is recorded.

Archive-v1 uses a minimal projection without registry specialty metadata. The
adaptive path alone selects registry specialty and bounded session history;
both paths retain the same eligibility predicates and public response.

## Query costs and inventory bias

The adaptive path performs one bounded session-history query, then one bounded
candidate query per attempted known difficulty band, followed by the existing
unknown-difficulty fallback query. It does not query per specialty or per
candidate and does not load all-time statistics.

Because each difficulty query is ordered chronologically and capped at 30,
ranking can be biased toward newer assignments when the inventory is large.
This is intentional for the first implementation and should be measured before
introducing a broader sampling strategy.

## Simulation interpretation

Focused deterministic tests cover cold start, weak specialties, recent
diversity, immediate repetition, unknown specialty fallback, and stable ties.
These tests establish selection semantics, not retention or learning outcomes.
Production inventory simulations should separately report specialty frequency,
consecutive repetition, weak-specialty frequency, diversity, fallback rate, and
difficulty preservation.

## Rollback

With `ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED` disabled, archive-v1 continues
to use its existing chronological selection and query path. The specialty
ranker is not invoked by archive-v1 and does not alter the public contract.

## Stage 4B.3 recommendations

Before further rollout, measure candidate-pool bias, specialty inventory
sparsity, and recommendation stability against archive-v1. Add observability
for internal reason codes only after confirming that no diagnosis answer or
unnecessary learner data is emitted.
