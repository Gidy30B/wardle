# Wardle Stage 4B.4B recommendation analytics MVP

Status: implementation readiness and isolated proposal. Collection remains
disabled by default; no production migration or database access was used.

## Storage decision

The existing `AnalyticsModule` is an admin-protected reporting service over
`Attempt`. It is not a durable event store: it has no event identity,
idempotency key, recommendation correlation, retention policy, deletion path,
or learner-event access boundary. Application logs and metrics are useful for
diagnostics but are not a queryable source for funnel metrics.

Therefore this stage does not pretend that logs are durable analytics. The
proposed isolated store is a `RecommendationAnalyticsEvent` table, to be
reviewed and migrated only from a clean schema baseline:

```prisma
model RecommendationAnalyticsEvent {
  eventId                 String   @id
  eventName               String
  schemaVersion           String
  recommendationInstanceId String?
  gameplayVisitId         String?
  recommendationVersion   String?
  surface                 String?
  dailyCaseId             String?
  gameSessionId           String?
  reason                  String?
  playerKey               String?
  occurredAt              DateTime
  serverRecordedAt        DateTime @default(now())
  clientOccurredAt        DateTime?
  metadata                Json?

  @@index([eventName, occurredAt])
  @@index([recommendationVersion, surface, occurredAt])
  @@index([gameSessionId, eventName])
  @@index([recommendationInstanceId, eventName])
}
```

`eventId` is the idempotency key. A unique event ID plus a validated
authenticated user-to-session/assignment check prevents retries from creating
duplicate durable events. The final migration must add a privacy-reviewed
player correlation representation; raw Clerk IDs must not be stored in this
event table.

## Contract and lifecycle

The versioned event names are `recommendation_impression`,
`recommendation_clicked`, `recommendation_started`,
`recommendation_completed`, `recommendation_unavailable`,
`recommendation_fallback`, and `archive_manual_selected`.

Impressions are emitted only by a visible active surface, once per stable
recommendation instance and surface. Clicks are emitted only after the launch
guard accepts the action. Manual calendar selection has its own event and is
never classified as a recommendation click. Starts are authoritative only
after `/game/start` validates the authenticated assignment. Completion is
authoritative only from the completed `GameSession` lifecycle; queue retries
must be idempotent by session/event identity. Client click events are never
treated as starts.

Analytics is asynchronous and best-effort. Disabled collection performs no
analytics writes or aggregate queries. Transport failures are logged/metriced
without blocking start, guess, completion, rewards, or navigation. Bounded
batching and finite retry limits are required when the store is approved.

## Metric definitions

- CTR = unique clicks / unique impressions.
- Recommended start rate = authoritative recommended starts / unique clicks.
- Completion rate = authoritative recommended completions / authoritative starts.
- Daily-to-archive conversion = players with an archive start within 24 hours
  of daily completion / daily completers.
- Second/third-case conversion = players with at least two/three completed
  assignments / first-case completers.
- Availability = available decisions / classified decisions, excluding
  transport failures from exhaustion.
- Fallback frequency = fallback decisions / recommendation decisions.

Every aggregate returns numerator and denominator and safely returns zero for
an empty denominator. Admin routes remain protected by `AdminGuard` and must
support date range, recommendation version, and surface segmentation.

## Proposed defaults and privacy responsibilities

Proposed, not activated: raw retention 90 days; visit inactivity timeout 30
minutes; conversion and abandonment observation window 24 hours; Day 1 and
Day 7 retention cohorts. No destructive retention job is included.

Before activation, product/privacy owners must approve access, deletion,
export, retention, cohort definitions, pseudonymous-key handling, and whether
the proposed table may contain assignment/session identifiers. No answers,
guesses, diagnosis names, specialty profiles, weakness scores, auth tokens, or
unnecessary personal data belong in analytics.

## Flags and rollback

Backend collection is gated by `RECOMMENDATION_ANALYTICS_ENABLED=false`.
Frontend collection is planned behind
`VITE_RECOMMENDATION_ANALYTICS_ENABLED=false`. These flags are independent of
`ADAPTIVE_ARCHIVE_RECOMMENDATIONS_ENABLED`; chronological and adaptive
recommendations must both be measurable when explicitly enabled.

Rollback is an environment-only disable first, followed by removal of the
analytics adapter. Recommendation selection, access, scoring, rewards, XP,
streaks, and Learn behavior are not coupled to analytics.

## Current implementation boundary

This commit corrects the simulation reporting and records the isolated store
proposal. Durable event ingestion and admin funnel queries remain pending the
storage/privacy approval above; no feature activation or migration is implied.
