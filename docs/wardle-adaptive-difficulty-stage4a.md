# Wardle adaptive difficulty — Stage 4A

Status: opt-in implementation on `gameplay/next-case-recommendations`.

## Scope

Stage 4A adds a deterministic difficulty target to the existing global archive recommendation. Resume precedence, publication/entitlement checks, completion exclusion, temporary exclusions, start validation, and the frontend response shape remain unchanged. The adaptive path returns recommendation version `archive-v2-adaptive`; disabling the flag restores `archive-v1` chronological selection.

The feature is enabled only with:

```text
ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED=true
```

The environment validator defaults this flag to `false`.

## Performance signals

The recommendation query reads at most 20 completed `GameSession` records, ordered by `completedAt DESC, id DESC`, with the latest attempt and case difficulty. A session is valid evidence only when it is completed and has a non-null completion timestamp. Blocked, abandoned, and incomplete sessions are not loaded into the performance window. The latest attempt result is the correctness signal; attempts are not added as a second independent ability signal. XP, rank, subscription tier, elapsed time, and streaks are not used as diagnostic ability signals.

Difficulty labels are normalized case-insensitively to `easy`, `medium`, and `hard`. Other or legacy labels are `unknown` and are never silently classified as easy.

## Decision model

The pure `AdaptiveDifficultyService` uses the most recent 20 valid completed outcomes and a five-outcome short-term window. Stage thresholds are deliberately experimental:

| Stage | Minimum evidence | Overall accuracy | Additional evidence |
|---|---:|---:|---|
| Foundation | fewer than 3 valid cases | — | cold start |
| Developing | 3+ | below intermediate threshold | conservative default |
| Intermediate | 7+ | 68%+ | — |
| Advanced | 10+ | 78%+ | at least 5 medium-or-hard cases; medium accuracy 70%+ |
| Expert | 15+ | 85%+ | at least 5 hard cases; hard accuracy 75%+ |

The configured distributions are Foundation `90/10/0`, Developing `65/30/5`, Intermediate `30/55/15`, Advanced `15/50/35`, and Expert `10/25/65` for easy/medium/hard. Two consecutive recent failures shift 20 percentage points toward easy; three consecutive recent correct outcomes shift 20 points toward hard. These short-term shifts do not rewrite long-term history. Sparse evidence remains conservative.

The target bucket is selected with a stable FNV-1a hash of the most recent completed session ID, so a refresh does not reroll an unchanged recommendation. A newly completed session changes the seed. The service has no random, database, Redis, AI, or frontend dependency.

Every distribution is normalized after short-term adaptation: weights are clamped non-negative and the transfer is limited to the donor’s available weight. The previous implementation could create totals above 100 when a 20-point transfer donor had fewer than 20 points (for example, Foundation failure adaptation attempted to remove 20 hard points from a zero-hard distribution). Stage 4A.1 preserves exact 100-point totals in all configured and adapted paths.

General consecutive failures and difficulty-specific weakness are separate signals. The former examines the ordered recent outcomes; the latter counts at least two failures in the same known difficulty band. Mixed-band failures do not produce a difficulty-specific reason. Completed sessions with no attempts are excluded from the performance window, so missing attempt evidence cannot become an inferred failure.

## Candidate fallback

After an unfinished assignment is resumed, candidates are searched globally in the target order: easy → medium → hard, medium → easy → hard, or hard → medium → easy. Unknown labels are searched last. The preferred difficulty being empty therefore does not produce exhaustion. Candidate ordering remains newest released date, track, sequence index, and ID, and all existing server eligibility predicates remain in force.

## Query costs

- Resume path: user lookup plus one bounded `DailyCase.findFirst`.
- Adaptive recommendation with a matching bucket: user lookup, resume check, one bounded performance query, and one difficulty candidate query.
- Adaptive fallback: the same plus at most one query per difficulty bucket and one unknown-label query.
- Temporary-unavailability/exhaustion: one additional existence query when exclusions are supplied.

No full archive is loaded and no schema migration or new infrastructure is required. The recommendation performance query is bounded to 20 sessions; candidate queries use `findFirst` with indexed assignment/session predicates.

## Simulation

The domain tests run 1,000 deterministic independent seeds against the Foundation `90/10/0` distribution and each configured stage distribution, plus 1,000 seeds for the tested adaptation paths. The Foundation test asserts more than 850 and fewer than 950 easy selections, more than 50 medium selections, and zero hard selections. This is a behavior guard, not a calibration claim; thresholds and distributions require product/data review after inventory measurement.

Before Stage 4A.1, a 20-point transfer could produce invalid totals such as `115/30/0` after a Developing failure shift or `70/10/20` only where the donor was sufficient. After hardening, the same paths transfer only available donor weight and remain exactly normalized, for example Developing failure `70/30/0`, Foundation failure `90/10/0`, and Advanced success `0/50/50`.

## Rollback and limitations

Set `ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED=false` or remove it to restore `archive-v1` chronological selection. The frontend remains compatible because recommendation fields are unchanged and `recommendationVersion` is already a string.

Known limitations: the first release does not use specialty weakness, diagnosis exposure, user difficulty preference, or a persistent ability score; unknown difficulty inventory is only a final fallback; recommendation selection uses the most recent session ID as its seed rather than a separate recommendation seed; and adaptive query performance should be measured against production query plans before increasing the window. Stage 4A.1 does not begin Stage 4B.
