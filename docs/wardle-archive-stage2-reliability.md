# Wardle Archive Stage 2 reliability report

## Scope and branch

Stage 2 was performed on `gameplay/next-case-recommendations` without changing branches, merging, migrating, or modifying unrelated worktree files. The current Prisma schema has `@@unique([userId, dailyCaseId])` on `GameSession`, so duplicate current-state sessions are rejected; defensive ordering was still added for legacy/fixture safety.

## Findings and fixes

### Backend eligibility contract

`DailyCasesService.listArchiveForUser` applies the authenticated user’s normalized subscription tier, allowed tracks, release cutoff, editorial eligibility, and per-user session status in one Prisma `where` clause before cursor pagination (`doctordle-backend/src/modules/gameplay/daily-cases.service.ts:326-439`). Month metadata uses the same allowed tracks, editorial statuses, release cutoff, and status predicate (`:442-477`). This excludes today/future assignments, unpublished cases, and inaccessible premium assignments from archive responses.

`assertDailyCaseReleasedForUser` revalidates release date, track entitlement, and gameplay eligibility when a manually selected assignment is started (`daily-cases.service.ts:506-558`). The archive projection selects only public number, difficulty, editorial status, assignment metadata, and the user’s session status; it does not select diagnosis, clues, explanation, or differentials.

### Session determinism

Archive session selection now explicitly orders by newest `startedAt`, then `id`, before `take: 1`. This agrees with the session restoration path, while the schema uniqueness constraint prevents multiple current sessions for the same user and assignment. A regression assertion was added to the archive service test.

### Cursor pagination

The backend clamps page size to 100, filters before pagination, orders by `date DESC`, `track`, `sequenceIndex`, and `id DESC`, fetches `limit + 1`, and returns the last emitted row as `nextCursor`. The frontend preserves the month-based `useInfiniteQuery`, automatically follows cursors for the selected month, and deduplicates by `dailyCaseId`. The cache key includes user, year, month, status, and entitlement.

No production defect was found in the cursor contract. Invalid cursors propagate as request failures; they are not converted into a false empty archive. The client does not load the complete archive—only the selected month’s pages.

### Stage 1B continuation hardening

The blocked assignment set now has a reactive version counter, so a blocked ID immediately invalidates the shared candidate calculation. The set is bounded to eight IDs and cleared when the player browses away. The blocked flow does not automatically skip recognizable authentication, network, premium, or subscription failures. Delayed refetch callbacks no longer launch a replacement case after the flow exits.

Result-modal catch-up no longer claims global exhaustion merely because the selected month has no candidate. It returns to Archive instead. Archive empty-month messaging offers another month when one exists, and manual date details continue to show the shared continuation assignment.

## Stage 3 contract recommendations

Reuse these backend components:

- `DailyCasesService.getCurrentReleaseDate`, `listArchiveForUser`, `listArchiveMonthsForUser`, and `assertDailyCaseReleasedForUser` for release/access authority.
- `getArchiveStatusWhere` and normalized subscription/track helpers for authenticated eligibility.
- `SessionService` explicit assignment start/resume resolution.
- `ParticipationPolicyService` for reward/competition context; do not duplicate it in the client.
- Existing user statistics and completed-session queries for bounded performance inputs.

The minimum safe recommendation response is:

```ts
type RecommendationResponse = {
  dailyCaseId: string;
  displayLabel: string;
  difficulty: string | null;
  status: 'unplayed' | 'in_progress';
  recommendationReason: 'resume' | 'progression' | 'fallback';
  recommendationVersion: string;
};
```

The response must not include diagnosis identity, clues, explanation, differentials, or correct answers. Global recommendations should use a bounded backend candidate query independent of `year`/`month`; the calendar endpoint should remain month-based for browsing. No recommendation endpoint was implemented in Stage 2.

## Verification results

- Archive domain tests: 18 passed.
- Frontend package tests: 7 passed.
- Backend archive service tests: run previously with 9 passed; the Stage 2 ordering assertion is included in the same suite and should be rerun in the backend package before release.
- Frontend TypeScript and production/PWA build: passed after the final Stage 2 changes.
- Browser harness inspection: no Playwright/Cypress browser test suite was found in the repository.
- Browser screenshots and live journey verification: outstanding; no production credentials or API mutations were used.

## Browser-level status

The following are implemented and build/unit verified but not browser verified: waiting-to-archive, daily completion continuation, resume, archive completion, empty-month navigation, blocked recovery, manual calendar selection, candidate/action identity, request retry, double-click protection, refresh, and back navigation. A browser smoke harness remains future work because no established harness was available and creating one would expand Stage 2 beyond the existing test conventions.

## Remaining limitations

- Recommendations remain chronological and month-bounded until Stage 3.
- Global exhaustion cannot be established by the current calendar query and is intentionally not claimed.
- Authentication, network, and entitlement error copy remains owned by the existing gameplay/API error surfaces.
- No new durable blocked-assignment history exists across reloads.
- No schema migration, reward change, XP change, leaderboard change, or new entitlement rule was introduced.

## Readiness

**Ready for Stage 3 backend recommendation design**, subject to rerunning the backend archive suite in the final CI environment and adding browser smoke coverage before release. Stage 2 does not authorize or include the recommendation endpoint, adaptive difficulty, or production deployment.
