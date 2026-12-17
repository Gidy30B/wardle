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

The browser harness is an actual Playwright test project with desktop and mobile
projects and assertions for waiting, completion, resume, exhaustion, temporary
availability, error recovery, cross-month assignment identity, manual browsing,
and double-click protection. Playwright is locked as a development dependency,
but browser execution is blocked by Windows `spawn EPERM` when the runner forks
its worker; Chromium installation also exceeded the command timeout. Therefore
zero browser journeys were executed. Run `npx playwright install chromium`,
then `npm run test:archive:browser` in an environment permitting child
processes.

## Baseline and blockers

The backend Jest configuration has `rootDir: src`, `ts-jest`, and a broad
`testRegex`. `--showConfig` completes and confirms this configuration, but
targeted Jest discovery/execution did not complete within 30 seconds even with
`--runInBand --no-watchman`; no `forceExit` was used. This is a test-runner or
transformation/environment blocker, not evidence of passing backend tests.

Backend TypeScript remains blocked by unrelated dirty-worktree syntax in
`scripts/consolidate-urothelial-registry-v5.ts:939` and the previously recorded
registry/schema diagnostics. Those files were not changed.

The frontend recommendation and archive suites pass. The frontend production/
PWA build previously passed, but the current rerun is blocked by the missing
Tailwind native binding and Windows `spawn EPERM`. The unrelated
dirty files remain uncommitted.

## Stage 4 readiness

The recommendation boundary is suitable for later difficulty progression and
performance signals, but Stage 4 should wait for backend Jest execution and a
real Playwright run. No adaptive ranking was implemented here.
