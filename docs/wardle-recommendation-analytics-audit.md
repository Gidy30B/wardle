# Wardle recommendation analytics readiness audit

Read-only Stage 4B.4A audit. No production analytics events were implemented;
adaptive recommendations remain disabled by default.

## Existing capabilities

The backend `AnalyticsModule` exposes admin-protected aggregate queries over
`Attempt`: top wrong guesses, accuracy per case, signal averages, fallback
rate, and attempts over time. `GameSession` and `Attempt` provide authoritative
assignment, completion, result, and timestamp evidence. Queue processing owns
asynchronous completion effects.

The frontend event bus currently carries only `REWARD_TRIGGERED`. The archive
recommendation hook uses React Query, while `GamePage` owns recommendation
surfaces, manual archive actions, and the archive launch guard. API requests
and React renders are not valid impressions. No third-party provider was found
in the inspected gameplay path.

## Missing capabilities

- Durable recommendation impression/click/start/completion correlation.
- Surface, version, reason, fallback, unavailable, and manual-selection labels.
- Idempotency keys for retry, refresh, and PWA reconnection.
- Admin aggregates for availability, repetition, fallbacks, and second/third
  case conversion.

No schema migration is required for a minimum implementation if events use the
existing telemetry/logging boundary. A durable event table should wait for
approved volume, retention, access, and deletion requirements.

## Proposed event contract

```text
eventId, eventName, occurredAt, pseudonymous correlation key,
recommendationVersion, surface, dailyCaseId, recommendationReason,
difficultyBucket, outcome, sequenceNumber
```

Recommended events: `recommendation_impression`, `recommendation_clicked`,
`recommendation_started`, `recommendation_completed`,
`recommendation_unavailable`, `recommendation_fallback`,
`archive_manual_selected`, and `archive_continued`.

Surface values should distinguish `daily_completion`, `waiting_state`,
`archive_tab`, `archive_result`, and `manual_calendar`. A resumed assignment
retains its assignment identity and is not counted as a second start.

## Funnel and metric definitions

| Metric | Numerator / denominator | Limitations |
|---|---|---|
| CTR | Unique clicks / unique impressions | Dedupe by recommendation instance. |
| Daily-to-archive conversion | Players with archive start after daily completion / daily completers | Use a 24-hour window. |
| Recommended start rate | Server-accepted recommended starts / recommendation clicks | Start is authoritative. |
| Recommended completion rate | Completed recommended assignments / recommended starts | Separate queue reward delay. |
| Second/third-case conversion | Players with 2 or 3 completed `GameSession`s / first-case completers | Count assignments, not visits. |
| Cases per active player | Completed assignments / distinct active players | Segment daily versus archive. |
| Archive abandonment | Archive starts without completion in an approved timeout / archive starts | Do not infer from page exit. |
| Difficulty fallback | Fallback decisions / recommendation decisions | Requires server reason. |
| Specialty repetition | Immediate/third repetition transitions / eligible transitions | Separate avoidable from sparse inventory. |
| Availability | Available decisions / classified decisions | Exclude transport failures from exhaustion. |
| Retention | Returning gameplay players on day 1/7 / cohort players | Requires approved activity definition. |

Deduplicate impressions by recommendation instance and surface. Deduplicate
starts/completions by assignment `GameSession` and server event id. A gameplay
visit is distinct from an assignment-specific case session.

## Integrity, privacy, and performance

Do not emit impressions from API fetches or render effects alone. Use a
recommendation instance key, an in-memory emitted set, and server idempotency
for start/completion events. Existing launch protection should guard clicks.
Retries may resend transport requests but not create new logical events.

Minimum data is assignment id, version, surface, difficulty bucket, reason,
outcome, timestamps, and a pseudonymous correlation key. Do not send answers,
guesses, weakness scores, specialty profiles, or full recommendation history.
Use asynchronous batching; analytics must not block gameplay.

Admin analytics are currently protected by `AdminGuard`. Future learner-event
storage needs explicit retention, deletion, export, and access rules.

## Versioning and rollout

`archive-v1` is chronological and `archive-v2-adaptive` is opt-in. The
existing environment flag and response version can support segmented comparison,
but rollout analysis must separate version and surface. Adaptive remains off.

## Minimum instrumentation and dashboard

First add authoritative server start/completion events plus one deduplicated
client impression/click pair. Add classified unavailable/fallback and manual
selection events next. Dashboard cards should cover availability, CTR, start,
completion, second/third-case conversion, difficulty fallback, repetition,
unknown-specialty fallback, and queue delay, with cohort sizes and no answers.

## Stage 4B.4B plan

1. Approve the event envelope, privacy, retention, and cohort definitions.
2. Add server idempotency and authoritative start/completion events.
3. Add a client impression/click adapter around existing surfaces and guard.
4. Extend admin aggregates without changing selection.
5. Test rerender, retry, refresh, and PWA reconnect duplication.

Stage 4B.4B is not ready until the event contract and retention authority are
approved. This audit makes no engagement or retention claims.
