# Wardle archive Stage 3C verification

Stage 3C adds repeatable recommendation checks without changing gameplay,
adaptive difficulty, schema, migrations, or reward behaviour.

## Verification commands

Backend:

- `npm run test:recommendations` — focused Jest recommendation suite.
- `npm run test:archive` — existing archive regression suite.
- `npm run build` — normal Nest build.

Frontend:

- `npm run test:recommendations` — pure recommendation contract checks.
- `npm run test:archive` — recommendation contract plus archive-domain checks.
- `npm run build` — TypeScript, Vite and PWA build.
- `npm run test:archive:browser` — browser dependency probe/harness entrypoint.

## Changes and test inventory

The backend suite exercises real `ArchiveRecommendationService` query
construction with isolated Prisma mocks: resume precedence, unplayed mapping,
safe projection, exclusions, temporary availability, true exhaustion,
entitlement, account isolation, missing accounts, and bounded query count.
The frontend pure suite verifies normalized bounded exclusions and the minimal
continuation presentation contract, including missing difficulty and absence of
fabricated `caseId` metadata.

The browser entrypoint is intentionally isolated from production dependencies.
Playwright is not installed in the current workspace, so it reports the exact
install command rather than pretending to execute browser journeys. Once
installed, the harness should be expanded with mocked API fixtures for waiting,
resume, cross-month launch, exhaustion, temporary unavailability, retry, and
double-click flows.

## Baseline and blockers

The backend Jest configuration has `rootDir: src`, `ts-jest`, and a broad
`testRegex`. `--showConfig` completes and confirms this configuration, but
targeted Jest discovery/execution did not complete within 30 seconds even with
`--runInBand --no-watchman`; no `forceExit` was used. This is a test-runner or
transformation/environment blocker, not evidence of passing backend tests.

Backend TypeScript remains blocked by unrelated dirty-worktree syntax in
`scripts/consolidate-urothelial-registry-v5.ts:939` and the previously recorded
registry/schema diagnostics. Those files were not changed.

The frontend recommendation suite passes. The frontend production/PWA build
passed before this test-only change and should be rerun in CI. The unrelated
dirty files remain uncommitted.

## Stage 4 readiness

The recommendation boundary is suitable for later difficulty progression and
performance signals, but Stage 4 should wait for backend Jest execution and a
real Playwright run. No adaptive ranking was implemented here.
