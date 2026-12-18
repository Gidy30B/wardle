# Wardle Specialty Performance Profile — Stage 4B.1

Stage 4B.1 adds a backend-only, bounded specialty performance profile. It does
not rank archive candidates, change the recommendation response, alter Learn,
or enable adaptive recommendations.

## Authoritative metadata

The authoritative specialty source is `DiagnosisRegistry.specialty`, reached
through `Case.diagnosisRegistry`. The existing
`normalizeSpecialtyDisplayName` utility is reused for whitespace and recognised
orthopaedic aliases. `Diagnosis.system`, category, body system, and
subspecialty are not silently promoted to specialty. Missing or blank values
remain unknown; they are not classified as General Medicine.

## Profile contract

`SpecialtyPerformanceProfileService.buildProfile` accepts completed-session
facts and returns:

- bounded valid completed-session count;
- recent specialty sequence and immediately previous specialty;
- consecutive same-specialty exposure;
- unknown-specialty count;
- per-specialty completed, solved, missed, accuracy, recent counts,
  last-seen timestamp, and recent failure streak;
- `sufficientEvidence` and `weaknessEligible` flags.

Sessions without attempts are excluded rather than treated as incorrect.
Incomplete or invalid sessions are excluded. Unknown specialties contribute to
the profile-level count but never create a weakness entry.

## Evidence thresholds

The configurable initial defaults are centralized in
`specialty-performance-profile.types.ts`:

- performance window: 20 sessions;
- recent window: 5 sessions;
- minimum ranking samples: 5;
- weakness threshold: accuracy strictly below 60%;
- minimum recent samples: 3;
- maximum consecutive exposure: 2.

These are product defaults, not validated measures of clinical competence.
Stage 4B.1 does not apply specialty weighting.

## Performance and exposure

Performance describes solved/missed outcomes within a specialty. Exposure
describes which specialties were recently shown. They are intentionally kept
separate so a recent specialty is not automatically considered weak and a weak
specialty is not repeatedly forced on a player.

## Query and Stats Engine relationship

The profile is pure and has no database, Redis, AI, or frontend dependency.
The future recommendation service can extend the existing bounded Stage 4A
session query with only specialty metadata and attempts. It must not load the
full all-time Stats Engine report for each recommendation.

StatsEngineService remains unchanged. Its all-time summaries expose aggregate
specialty statistics for the user interface; this profile uses a bounded,
deterministically ordered window for recommendation inputs.

## Learn relationship

The profile does not read or write Learn recall state, confidence, due dates,
or spaced-repetition intervals. Learn remains the owner of recall scheduling.

## Known limitations

- A diagnosis currently has one nullable specialty string, not a many-to-many
  specialty classification.
- Cases without a registry relationship remain unknown.
- Runtime `Case.difficulty` remains the authoritative gameplay difficulty.
- No specialty ranking or candidate-pool selection is implemented yet.

## Stage 4B.2 recommendations

Stage 4B.2 can use this profile after eligibility, resume precedence, and the
Stage 4A difficulty decision. It should retrieve a bounded candidate pool in a
single query, rank in memory, use deterministic tie-breaking, cap weakness
effects, and relax specialty preferences when inventory is sparse. It must not
introduce per-specialty or per-candidate queries, expose diagnosis answers, or
couple archive selection to Learn recall state.
