# Wardle backend TypeScript debt

This inventory records the repository-wide `tsc --noEmit` diagnostics reported
by CI while the Wardle application build and gameplay regression suites pass.
It is deliberately separate from the archive feature implementation.

## Current classification

| Category | Reported diagnostics | Scope | Archive regression? | Runtime impact |
|---|---:|---|---|---|
| Clinical seed files | 78 | Seed and content fixtures | No evidence | None unless an affected seed is executed |
| Test specifications | 43 | Test-only typing and assertion helpers | No evidence in gameplay tests | None in production runtime |
| `cleanup-dev-users.ts` | 2 | Development utility script | No | None in production runtime |
| Assertion-function typing (`TS2775`) | 69 | Mostly the categories above | No archive-related occurrence confirmed | None in compiled Nest runtime |

The counts overlap: `TS2775` is a diagnostic subtype within the affected-file
categories, not an additional set of files.

## Root causes

- Seed and repair scripts use assertion helpers whose assertion signatures are
  not preserved when called through inferred or unannotated variables.
- Test specifications contain fixture objects and assertion helpers that are
  stricter than the production contracts or are missing explicit assertion
  function annotations.
- `cleanup-dev-users.ts` has the same assertion-function typing pattern in a
  development-only script.
- The NestJS production build has a narrower compilation boundary and passes;
  the full repository check includes scripts, seeds, and test specifications.

## Archive comparison

The archive feature changes are confined to the gameplay service, controller,
module, archive tests, and package scripts. No reported CI diagnostic was in
those archive files, and the backend application build passed. The available
evidence therefore classifies the current diagnostics as pre-existing technical
debt rather than an archive-related regression.

## Suggested grouped corrections

1. Add explicit assertion-function types to the shared seed/test helpers and
   update their call sites.
2. Correct seed fixture typings in a dedicated clinical-content work package.
3. Repair test-only fixture contracts and run the affected suites directly.
4. Fix `cleanup-dev-users.ts` independently from production gameplay work.
5. Re-run repository `tsc --noEmit` after each group; do not exclude files or
   weaken the CI check.

Estimated scope: medium-to-large, involving roughly 123 diagnostics across
content, tests, and one development script. It should be handled as a separate
maintenance effort. Production runtime is not currently affected based on the
passing application build and the diagnostic locations.
