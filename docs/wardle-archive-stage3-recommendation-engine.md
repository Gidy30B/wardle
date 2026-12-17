# Wardle archive Stage 3 recommendation engine

Stage 3 adds `GET /game/archive/recommendation`, a read-only, authenticated
server decision for the next eligible historical assignment. It is global: the
selected calendar month is not part of the query or cache key.

## Contract

An available response contains only `dailyCaseId`, a safe display label,
difficulty, status, `recommendationReason`, and `recommendationVersion`
(`archive-v1`). Exhausted responses are returned only after both unfinished and
unplayed eligible queries return no row. Malformed exclusions return HTTP 400;
authentication, entitlement, and infrastructure errors retain their normal
HTTP semantics. Diagnosis, clue, explanation, score, and editorial fields are
never projected.

The optional `exclude` query parameter is a comma-separated list of at most ten
assignment identifiers. Exclusions are bounded and cannot expand eligibility.

## Selection and query strategy

The service applies the existing release cutoff, allowed-track entitlement, and
playable editorial-status rules in Prisma. It performs at most two bounded
`findFirst` queries: first the newest eligible unfinished session, then the
newest eligible assignment with no user session. Ordering is date descending,
track ascending, sequence ascending, and ID descending. This resumes work
before starting new work and remains deterministic across equal timestamps.

No sessions, attempts, rewards, streaks, or leaderboard rows are changed.
Start-time validation remains authoritative, so a case that becomes unavailable
between recommendation and launch is rejected by the existing start flow.

## Frontend integration

`useArchiveRecommendation` keys by authenticated user, entitlement-independent
recommendation version, and normalized exclusions. It does not include the
calendar month. `GamePage` maps the one response into the existing shared
continuation object consumed by Play, Archive, and Result surfaces. Calendar
browsing remains manual and the recommended assignment opens directly through
the existing route/session engine.

The current deployment can roll back by disabling the recommendation consumer
and restoring the Stage 2 month-based candidate in `GamePage`; the endpoint is
additive and has no schema or migration dependency. Completion and blocked-case
state changes already alter the exclusions/query lifecycle, while React Query
limits ordinary rerender refetching with a short stale window.

## Verification and limitations

The frontend TypeScript check, production build, and PWA build passed. The
backend full TypeScript check remains blocked by pre-existing unrelated syntax
errors in `scripts/consolidate-urothelial-registry-v5.ts`; the dirty worktree
also has the previously recorded diagnosis-registry errors. Backend Jest did
not complete in the available test window. No browser harness is present, so
browser journeys and screenshots remain outstanding.

Stage 3 intentionally does not implement adaptive difficulty, performance
signals, specialty weakness, diagnosis exposure history, analytics, caching, or
new indexes. These are Stage 4 extension points. The service's candidate query
and `recommendationReason`/version contract are the seam for adding a ranking
strategy after measuring stats-query cost and inventory distribution.

## Stage 3B correctness notes

When exclusions hide the only otherwise eligible assignment, the service now
returns `temporarily_unavailable` after a bounded eligibility existence check;
it returns `exhausted` only when the unrestricted eligible pool is empty.
Unfinished-session projection is restricted to the latest non-completed
session, preserving the Stage 2 timestamp ordering if legacy duplicate rows are
encountered.

The frontend continuation presentation no longer fabricates calendar metadata:
it carries assignment identity, safe label, status, optional difficulty, and
optional genuine calendar fields only. Setting
`VITE_GLOBAL_ARCHIVE_RECOMMENDATION=false` restores the Stage 2 month-based
candidate while retaining manual archive browsing.

The frontend production/PWA build passed after these corrections. Backend
recommendation and archive Jest runs remain blocked by the existing repository
test/TypeScript environment and require follow-up in a clean dependency state;
no browser smoke harness is available in this repository.
