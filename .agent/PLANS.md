# ExecPlan Standard

An ExecPlan is required for any WEOS task involving:

- database schema;
- migration;
- publication;
- learner exposure;
- authority;
- more than one backend module;
- cross-backend/frontend change;
- controlled AI application;
- high-risk governance behavior.

Each ExecPlan must include:

## Purpose

State the exact invariant the work will make true.

## Approved Authority

List the approval record, decision document, branch, and commit that authorize
the work. If authority is absent or unresolved, stop before implementation.

## Current Behavior

Summarize observed runtime and documentation behavior with file references.

## Required Invariant

Define the invariant in testable terms.

## Scope

List included behavior and excluded behavior.

## Files Expected To Change

Name expected files or directories before editing.

## Prohibited Changes

List runtime, data, API, schema, or documentation changes that must not happen.

## Data Model Implications

Describe schema, migration, backfill, and compatibility effects. State `None`
when none are expected.

## API Implications

Describe DTO, response, route, and client contract effects. State `None` when
none are expected.

## Migration Plan

Describe migration order, reversibility, and data safety. State `None` when no
migration is authorized.

## Compatibility Strategy

Explain how legacy reads/writes remain safe during transition.

## Testing Strategy

List exact checks, tests, and fixtures.

## Rollback/Recovery

Explain how to revert safely or recover from partial application.

## Progress

Maintain a short checklist while working.

## Discoveries

Record new facts found during implementation.

## Decisions

Record decisions made inside the authorized scope only.

## Remaining Risks

Record unresolved authority, technical, data, or verification risks.

---

# ExecPlan: WEOS UAT Education Section Generation Contract Alignment

## Purpose

Ensure Investigation and Exam Pearl section regeneration produces candidates
whose structured generation contract aligns with the quality validator, so
clinically valid content is not blocked only by narrow lexical heuristics while
true missing expected findings, interpretations, mechanisms, and diagnostic
impact remain blocked or warned.

## Approved Authority

Implementation package: user-provided `WEOS UAT - ALIGN EDUCATION SECTION
GENERATION WITH QUALITY VALIDATION`. Required starting branch and commit:
`master` at `9afda7a5e0e20bf209dd92acb591962b01ae5bea`.

## Current Behavior

Live UAT reports regenerated Investigation and Exam Pearl candidates can reach
100% teaching-rule coverage but still fail section quality with
`investigations_all_missing_interpretation` or
`exam_pearls_all_missing_mechanism`. Current generator, validator, schema
contract, editorial patterns, and section classifier must be audited from local
runtime code before changing behavior.

## Required Invariant

Generation-contract-compliant Investigation pearls with test, expected result,
diagnostic interpretation, and operational consequence must not fail the
all-missing interpretation blocker. Generation-contract-compliant Exam Pearls
with bedside finding, mechanism, diagnostic impact, and mimic separator must not
fail the all-missing mechanism blocker. Invalid generic text must still fail.

## Scope

Included: audit current section regeneration, candidate path, Education
quality validator, section classifier, schema contract, editorial patterns,
reasoning trust behavior; align shared section-field semantics where practical;
update prompts; add round-trip contract and blocker-clearance tests; run
focused backend/dashboard verification and non-destructive live checks.

Excluded: lowering thresholds, removing blockers, direct Education mutation,
schema migration, changing candidate/review/apply lifecycle, changing approval
or publication semantics, weakening reasoning governance unless proven a narrow
implementation defect.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/education/education-section-regeneration.service.ts`
- `doctordle-backend/src/modules/education/education-draft-quality-validator.service.ts`
- `doctordle-backend/src/modules/education/education-schema-contract.service.ts`
- focused specs for validator, classifier, regeneration, schema contract, and
  editorial patterns as needed

## Prohibited Changes

No schema/migration. No DB repair or backfill. No generated candidate
auto-accept/apply. No direct AI mutation. No quality threshold lowering or
magic-word prompt gaming.

## Data Model Implications

None expected.

## API Implications

None expected unless existing response typing proves inconsistent with the
canonical field contract.

## Migration Plan

None.

## Compatibility Strategy

Keep existing candidate lifecycle and section JSON shape. Align prompt,
structured contract, and validator interpretation using additive helper
semantics rather than changing persisted artifacts.

## Testing Strategy

Run EducationDraftQualityValidator, EducationSectionQualityClassifier,
EducationSectionRegenerationService, EducationSchemaContractService,
EducationEditorialPatternsService specs, Education candidate/application
regressions, backend build, dashboard relevant tests/build, and
`git diff --check`. Perform live UAT only through governed UI/API actions if
safe credentials/context are available; otherwise report the auth/data blocker
precisely.

## Rollback/Recovery

Code-only changes can be reverted by the final commit. No data changes are
authorized outside normal governed UAT actions.

## Progress

- [x] Verify starting HEAD and tracked clean worktree.
- [x] Audit current generation, validation, schema and classifier contracts.
- [x] Inspect generated/applied candidate examples if safely available.
- [x] Align shared Investigation and Exam Pearl semantics.
- [x] Update regeneration prompt contract.
- [x] Add round-trip and blocker-clearance tests.
- [x] Audit reasoning trust/blocker mismatch and report recommendation.
- [x] Run focused verification/builds/live checks.
- [x] Commit if fixed.

## Discoveries

- Starting checkout is `master` at `9afda7a5e0e20bf209dd92acb591962b01ae5bea`.

---

# ExecPlan: WEOS UAT EDU-REGEN-002 Coverage-Preserving Section Regeneration

## Purpose

Make AI Education section regeneration repair-oriented and coverage-preserving:
generated section candidates must explicitly record required/current concept
coverage, identify lost or weakened concepts, and avoid silently replacing a
clinically richer section with a tidier but narrower proposal.

## Approved Authority

Implementation package: user-provided `WEOS UAT REMEDIATION - EDU-REGEN-002
Coverage-Preserving Education Section Regeneration`. Starting branch and commit:
`master` at `19b54ed0ec6b877421206c58f77461ef48cb646f`. No remote push.

## Current Behavior

`EducationSectionRegenerationService.regenerateSection` validates
`expectedVersion`, sends `currentSection` plus compact context to OpenAI, parses
a bounded 3-N typed-pearl response, validates the merged draft, and creates a
section `DiagnosisEducationCandidate`. The prompt says to avoid duplicates, but
there is no structured preserve/repair/add/must-not-lose repair specification
and no before/after coverage comparison in candidate metadata. Candidate apply
already checks the candidate base Education version against current Education
before changing material.

## Required Invariant

For supported regenerated sections (`differentials`, `investigations`,
`examPearls`, `management`), the backend derives a deterministic repair spec
from current section content, quality findings, and applicable Teaching Rules.
The provider receives that spec. The resulting candidate stores before/after
coverage classification. If a must-not-lose concept or applicable required
Teaching Rule is lost, the candidate records `coverage_regression` and the lost
concepts. Existing candidate-first review/apply/approval/publication boundaries
remain unchanged.

## Scope

Included: regeneration service prompt/input context, deterministic concept
extraction/comparison, validation metadata/finding persistence, cardinality
bounded by coverage need, focused tests including Cerebral Palsy management
loss, consolidation, duplicate removal, and stale-base apply.

Excluded: schema migration unless unavoidable, AI provenance platform,
constraint engine, Knowledge Graph changes, workspace redesign, direct
Education mutation, auto-accept/apply, approval/publication changes, database
reset, or destructive commands.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/education/education-section-coverage.service.ts`
- `doctordle-backend/src/modules/education/education-section-coverage.service.spec.ts`
- `doctordle-backend/src/modules/education/education-section-regeneration.service.ts`
- `doctordle-backend/src/modules/education/education-section-regeneration.service.spec.ts`
- `doctordle-backend/src/modules/education/education-section-quality-classifier.service.ts`
- `doctordle-backend/src/modules/education/education.module.ts`
- targeted candidate stale-base spec if needed

## Prohibited Changes

No migration/backfill, no database reset, no live data mutation outside normal
governed UI actions, no direct AI artifact application, no graph authority
changes, no learner exposure changes, no publication-gating changes, and no
quality threshold weakening.

## Data Model Implications

No schema change expected. Store repair spec and coverage comparison inside
existing candidate JSON fields (`inputContext`, `validationWarnings`,
`validationMetadata`, `validationSummary`).

## API Implications

Existing candidate APIs continue to return candidate JSON. No new route is
expected; consumers can read additional metadata opportunistically.

## Migration Plan

None.

## Compatibility Strategy

Keep existing section candidate shape and candidate application semantics.
Existing candidates simply lack the new coverage metadata.

## Testing Strategy

Run focused backend tests for section coverage comparison, section
regeneration, draft quality validation, schema contract, candidate
review/application/stale version handling, and then backend build, dashboard
relevant tests/build, and `git diff --check`. Optional live UAT only after tests
and without applying coverage-regressing candidates.

## Rollback/Recovery

Code-only changes can be reverted by the final commit. Since no schema/data
migration is planned, rollback does not require data repair.

## Progress

- [x] Verify starting HEAD and worktree state.
- [x] Read package and WEOS authority reminders.
- [x] Audit current regeneration and candidate apply path.
- [x] Implement deterministic repair specification and coverage comparison.
- [x] Wire repair spec into prompt, parsing cardinality, and candidate metadata.
- [x] Add Cerebral Palsy and section-specific regression tests.
- [x] Run focused verification/builds.
- [ ] Commit with requested message if fixed.

## Discoveries

- Current regeneration already passes `currentSection` to OpenAI but lacks a
  structured repair spec or loss classification.
- Existing candidate application rejects stale base versions with
  `Education candidate base version is stale. Refresh before applying.`
- The coverage comparator must avoid matching on repeated boilerplate in
  `whyItMatters` and implication fields; concept identity now uses title plus
  section-specific primary clinical content.
- Focused backend tests, backend build, dashboard tests/build, and
  `git diff --check` passed. `git diff --check` reported only CRLF warnings.

## Decisions

- Use existing candidate JSON metadata fields instead of adding schema.
- Keep matching deterministic and bounded with token normalization and small
  morphology handling; no medical ontology or graph changes in this package.

## Remaining Risks

- Initial deterministic concept matching will be intentionally bounded and not a
  full medical ontology.

---

# ExecPlan: WEOS UAT SCAFFOLD-UI-001 Default Workspace Scaffold Workflow

## Purpose

Expose the canonical scaffold lifecycle in the default diagnosis workspace shell
so editors can progress from Diagnosis Registry to Editorial Brief, Teaching
Rules, scaffold readiness, and downstream generation without switching to
legacy mode.

## Approved Authority

Implementation package: user-provided `WEOS UAT REMEDIATION -
SCAFFOLD-UI-001 Expose Canonical Scaffold Workflow in the Default Diagnosis
Workspace`. Starting branch and commit: `weos/editorial-consolidation` at
`462a28f2fdb64ba1ed98c09e7f0b9eb166cb39af`. Remote tracking:
`origin/weos/editorial-consolidation`. Do not merge/rebase/push master. Do not
touch the populated database destructively.

## Current Behavior

Backend Editorial Brief generation/review exists and frontend API helpers
exist. The legacy `ObjectivesTab` exposes `EditorialBriefCard`, but the default
`WorkspacePageShell` Teaching workflow only exposes Curriculum Coverage and
Teaching Rules. The centralized workspace action registry has Teaching Rule
generation/review actions but no Editorial Brief actions. The workspace payload
already includes `editorialBrief` summary fields and `scaffoldReadiness`.

## Required Invariant

The default Teaching workflow presents boards in canonical scaffold order:
Editorial Brief, Teaching Rules, Curriculum Coverage. Missing Brief state shows
the governed next action to generate a Brief. NEEDS_REVIEW Brief state is
visible in the board and Review Queue, with senior-editor review actions gated
by existing access. Teaching Rule generation remains blocked until backend
readiness allows it, and downstream Education/Case gates remain backend-driven.

## Scope

Included: default-shell workflow view model, Teaching workflow board/component,
centralized Editorial Brief action IDs/executor, review queue item for Brief
review, board navigation/deep-link tests, and focused dashboard workspace tests.

Excluded: backend endpoint changes unless proven necessary, schema migration,
new authority model, new top-level Scaffold workflow, legacy tab removal,
database reset, destructive DB/volume commands, Education/Case gate weakening,
publication/scheduling changes, Knowledge Graph changes, and remote master push.

## Files Expected To Change

- `.agent/PLANS.md`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/editorialWorkflowViewModel.ts`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/editorialWorkflowViewModel.test.ts`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/workflowNavigationViewModel.ts`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/workflowNavigationViewModel.test.ts`
- `analytics-dashboard/src/features/editorial/workspace/workflows/TeachingWorkflow.tsx`
- `analytics-dashboard/src/features/editorial/workspace/boards/EditorialBriefBoard.tsx`
- `analytics-dashboard/src/features/editorial/workspace/actions/workspaceActionTypes.ts`
- `analytics-dashboard/src/features/editorial/workspace/actions/workspaceActionRegistry.ts`
- `analytics-dashboard/src/features/editorial/workspace/actions/workspaceActionRunner.ts`
- `analytics-dashboard/src/features/editorial/workspace/actions/workspaceReviewActionPolicy.ts`
- `analytics-dashboard/src/features/editorial/workspace/actions/editorialBriefActions.ts`
- focused dashboard action tests if needed

## Prohibited Changes

No schema or migration. No destructive populated DB work. No duplicate backend
workflow or endpoint. No permission weakening. No automatic Brief approval or
Teaching Rule authority. No learner exposure, publication, scheduling, graph, or
case-generation semantic changes.

## Data Model Implications

None expected.

## API Implications

No new backend route expected. The default shell may fetch full Brief detail
through the existing `getDiagnosisEditorialBrief` helper and mutate through
existing generate/review helpers.

## Migration Plan

None.

## Compatibility Strategy

Keep `?workspaceShell=legacy` and `ObjectivesTab` functional. Map legacy
`editorial-brief` navigation to the new Teaching → Editorial Brief board.

## Testing Strategy

Run focused dashboard tests for workflow navigation, workflow view model,
workspace review action policy, workspace action runner, and any new board/action
tests. If backend read-model code changes, run focused backend workspace/scaffold
tests. Then run backend build, analytics dashboard build, `git diff --check`,
and final `git status`.

## Rollback/Recovery

Dashboard-only changes can be reverted by the final commit. No data migration or
live data mutation is planned.

## Progress

- [x] Verify starting branch, HEAD, and clean worktree.
- [x] Read package and WEOS authority reminders.
- [x] Audit current default shell, legacy Brief surface, action registry, API helpers, and workspace payload.
- [x] Add Editorial Brief board/view-model and scaffold readiness surface.
- [x] Add centralized Editorial Brief workspace actions.
- [x] Add Review Queue/deep-link integration.
- [x] Add focused dashboard tests.
- [x] Run verification/builds.
- [ ] Complete live UAT.
- [ ] Commit after verification.

## Discoveries

- `DiagnosisEditorialWorkspace` already exposes `editorialBrief` summary and
  `scaffoldReadiness`, so no backend read-model change is expected.
- Existing Brief API helpers already cover generate, create/update, and review.
- Default Teaching workflow board navigation currently omits Editorial Brief and
  maps legacy `editorial-brief` links to Curriculum Coverage.
- The workspace read model already joined the current Brief; this package added
  only the missing Brief detail fields needed for the default-shell board.
- Dashboard action execution can call existing Brief generation/review helpers
  through a new centralized `editorialBrief` action executor.
- The Review Queue already supports workflow/board deep links and could point
  NEEDS_REVIEW Briefs to Teaching -> Editorial Brief without new decision
  semantics.
- Docker compose build for backend, worker and frontend passed, and those
  services were recreated with `--no-deps`.
- Live UAT could not proceed because the dxlab `db` and `cache` containers were
  not running, while host ports `5432` and `6379` were already occupied by
  non-dxlab containers (`csection_db`, `csection_redis`). Backend health stayed
  blocked by Prisma `P1001: Can't reach database server at db:5432`.

## Decisions

- Keep Editorial Brief inside the Teaching workflow, first in local board order.
- Use existing backend Brief endpoints and add only centralized frontend action
  wiring.

## Remaining Risks

- Full live UAT remains pending. Do not approve generated Brief content or
  generated Teaching Rule candidates automatically; those governed decisions
  require deliberate human review.
- Resolving the local Docker port conflict requires human direction; do not
  stop or reconfigure unrelated containers automatically.

---

# ExecPlan: WEOS UAT P0 Cross-Diagnosis Curriculum Leakage

## Purpose

Ensure diagnosis workspace curriculum objectives and downstream generation
context resolve only from exact-diagnosis approved/active Teaching Rules or an
unambiguously matching legacy/static pack, never from unrelated diagnosis
fallbacks or reused mutable state.

## Approved Authority

Implementation package: user-provided `WEOS UAT P0 - CROSS-DIAGNOSIS
CURRICULUM LEAKAGE`. Required starting branch and commit: `master` at
`58b814a39dcc57524e5478ea731bd3c5da6cc58f`.

## Current Behavior

Live Docker runtime reportedly shows the same clinically specific Teaching
Objectives/Teaching Units, including ACS-like objectives, under unrelated
diagnoses. Runtime source and DB state must be audited before fixing.

## Required Invariant

`DiagnosisCurriculumProviderService.getRules(Diagnosis X)` may return only:
approved/active persisted `DiagnosisTeachingRule` rows with
`diagnosisRegistryId === Diagnosis X.id`; a legacy/static rule pack whose
identity unambiguously matches Diagnosis X; or `null`. No persisted, fallback,
cached, sequential, or parallel call may leak another diagnosis's objectives.

## Scope

Included: audit of workspace objective read path, populated DB count/title
inspection, curriculum provider and legacy teaching-rule fallback fix if
needed, cross-diagnosis isolation tests, GenerationContextBuilder isolation
verification, count-only live workspace/context verification, backend/dashboard
verification as applicable.

Excluded: live AI generation, Case/Education generation, schema/migration,
data repair/backfill/delete, Teaching Rule generation semantic redesign, graph
work, and scaffold smoke generation.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/education/diagnosis-curriculum-provider.service.ts`
- `doctordle-backend/src/modules/education/education-teaching-rules.service.ts`
- focused specs for curriculum provider, teaching rules, coverage and/or
  generation context if the bug is confirmed in those areas

## Prohibited Changes

No schema or migration. No data mutation except normal non-mutating reads. No
generation commands. No fabricated generic Teaching Rules. No destructive
repair of contaminated rows without stopping and reporting first.

## Data Model Implications

None expected.

## API Implications

None expected unless workspace read model proves to be the leakage source.

## Migration Plan

None.

## Compatibility Strategy

Keep legacy/static Teaching Rule fallback as compatibility-only, but make it
identity-safe: unmatched diagnoses return `null` rather than a default or
nearby diagnosis pack.

## Testing Strategy

Run focused curriculum provider, legacy teaching rules, TeachingUnitCoverage,
GenerationContextBuilder, workspace service and SCAFFOLD-GEN-002 relevant
tests; run backend build, dashboard tests/build if touched or required by
package, Docker rebuild, live non-generating workspace/context verification,
and `git diff --check`.

## Rollback/Recovery

Code-only changes can be reverted by the final commit. No data changes are
authorized; if contaminated persisted rows are found, stop before repair.

## Progress

- [x] Verify starting HEAD and tracked clean worktree.
- [x] Trace current objective source path.
- [x] Inspect populated DB Teaching Rule assignment.
- [x] Identify and fix exact leakage source if confirmed in code.
- [x] Add cross-diagnosis isolation tests.
- [x] Verify downstream GenerationContextBuilder isolation.
- [x] Run tests/builds/live non-generating verification.
- [x] Commit if fixed.

## Discoveries

- Starting checkout is `master` at `58b814a39dcc57524e5478ea731bd3c5da6cc58f`.
- Workspace curriculum coverage flows through
  `TeachingUnitCoverageService.getCoverage` to
  `DiagnosisCurriculumProviderService.getRules`, which checks exact-ID
  approved/active persisted `DiagnosisTeachingRule` rows before legacy fallback.
- The populated database does not persist `Troponin dynamics` or
  `Dissection and PE mimics` under any diagnosis; the observed titles were not
  DB contamination.
- Legacy `EducationTeachingRulesService` matched the myocardial infarction
  alias `mi` with substring search, so unrelated normalized names containing
  `mi` could resolve the MI pack.
- Existing Editorial Brief summaries are diagnosis-scoped QA seed summaries;
  no obvious MI objective contamination was found in the six Brief summaries.
- Focused backend tests, SCAFFOLD-GEN-002 regressions, backend build,
  dashboard tests/build, and `git diff --check` passed.
- Rebuilt backend/worker images from committed source, recreated the running
  services, confirmed `/api/health` returns 200, and confirmed backend/worker
  startup logs.
- Read-only compiled service checks against the populated DB showed no MI
  Teaching Unit leakage in workspace coverage for Hypophosphatemic rickets,
  Cerebral Palsy, Chronic Pulmonary Aspergillosis, Appendicitis, Peptic Ulcer
  Disease, Diabetic Ketoacidosis, or Sepsis.
- Read-only compiled `GenerationContextBuilder` checks against the populated DB
  showed no MI markers for Hypophosphatemic rickets, Cerebral Palsy, Chronic
  Pulmonary Aspergillosis, Diabetic Ketoacidosis, Sepsis, or Appendicitis.

## Decisions

- Treat wrong/null curriculum as safer than unrelated fallback curriculum.
- Require exact normalized phrase or exact alias-token matching for legacy
  diagnosis packs; unmatched diagnoses return `null`.
- Clone materialized legacy packs so caller mutation cannot affect later
  diagnosis resolutions.

## Remaining Risks

- Docker Compose still labels backend/worker as `unhealthy` in this local
  environment, but direct `/api/health` and process logs confirm runtime
  startup; this appears unrelated to curriculum resolution.

---

# ExecPlan: WEOS WS-CLOSE-002 Queue, Action, Publish and Legacy Convergence

## Purpose

Make the routine diagnosis workspace path converge from queue item to exact
work packet, governed decision, canonical refresh and next task, while
preserving candidate, application, approval and publication as separate
governance acts.

## Approved Authority

Implementation package: user-provided `WEOS WS-CLOSE-002 - Queue, Action,
Publish, and Legacy Convergence`. Required starting branch and commit:
`master` at `938dde0ef8e74885b6755c152f6b225ed5dcc696`.

Canonical constraints carried forward from the user's instructions:
`WEOS-CANON-004` Diagnosis Education Standards, `WEOS-CANON-006` AI Draft
Standards and `WEOS-CANON-007` Governance Record Standards. Work is limited to
Workspace v1 operational convergence; no new Education, Clinical Case or graph
governance semantics are authorized.

## Current Behavior

WS-CLOSE-001 added Education candidate, revision and publication work packets,
but the queue can still duplicate or omit some Education lifecycle tasks, exact
standing Education revision visibility is thin, the Publish workflow does not
fully separate Case publication from Education publication, governed conflict
messages are still generic in places, and the legacy Education panel remains a
competing routine surface.

## Required Invariant

Editors can complete routine Education and Clinical Case editorial work from the
normal workspace without legacy/API/Prisma knowledge: queue items open exact
packets, packet actions execute through the workspace action registry/runner,
state refreshes after governed actions, next tasks are derived from refreshed
canonical read models, and current/approved/published Education revision
standing is visible without conflating approval and publication.

## Scope

Included: workspace queue lifecycle mapping, Education packet deep links,
post-action refresh/conflict handling, Publish workflow separation, concise
Education standing summary, governance-history display from existing records,
legacy Education panel deconfliction, focused dashboard tests and builds.
Backend changes are allowed only if the existing workspace read model cannot
project exact Education approval/publication standing from existing EDU-003
records.

Excluded: backend governance redesign, new schema/migration, Knowledge Graph
provenance redesign, learner exposure changes, Clinical Case governance
redesign, APP-008C/APP-008D, institutional authority assignment and generic
cross-artifact governance.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/admin/*` only if read-model projection is
  required
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/editorial/EditorialDiagnosisWorkspacePage.tsx`
- `analytics-dashboard/src/features/editorial/workspace/actions/*`
- `analytics-dashboard/src/features/editorial/workspace/components/*`
- `analytics-dashboard/src/features/editorial/workspace/boards/EducationBoard.tsx`
- `analytics-dashboard/src/features/editorial/workspace/workflows/*`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/*`
- focused dashboard tests

## Prohibited Changes

No schema or migration. No direct mutation from queue components. No optimistic
approval/publication inference. No candidate material exposure to learners or
case generation. No weakening confirmation gates. No deleting legacy
maintenance surfaces without proof it is safe.

## Data Model Implications

None expected.

## API Implications

Prefer existing workspace DTOs. If exact standing summary requires backend work,
extend the diagnosis workspace read model additively from existing EDU-003
approval/publication records.

## Migration Plan

None.

## Compatibility Strategy

Legacy Education UI remains accessible as a compatibility/manual maintenance
surface, but routine governed work should route to canonical workspace packets.

## Testing Strategy

Run focused Education packet, editorial workflow view-model, review queue,
workspace action policy/runner, publish workflow and legacy deconfliction tests
where present; run `analytics-dashboard` tests/build and `git diff --check`.
Run backend build/focused backend tests only if backend read-model code changes.

## Rollback/Recovery

Changes are code-only and can be reverted by the final commit. No data is
modified.

## Progress

- [x] Verify starting HEAD, branch and clean worktree.
- [x] Read WEOS repository instructions and package authority.
- [x] Re-trace WS-CLOSE-001 implementation and current queue/action/publish surfaces.
- [x] Implement queue and deep-link convergence.
- [x] Implement standing summary/history visibility.
- [x] Deconflict legacy Education routine UX.
- [x] Add focused tests.
- [x] Run verification.
- [ ] Commit if closure criteria are met.

## Discoveries

- Starting checkout is clean on `master` at `938dde0`.
- Existing EDU-003 governance records are persisted, but the workspace read
  model did not expose latest standing approval or standing publication
  summaries, so WS-CLOSE-002 needed a narrow read-only backend projection.
- Focused dashboard, backend workspace, Education governance/candidate,
  Education section-regeneration and Clinical Case generator/regression specs
  passed; dashboard and backend builds passed.

## Decisions

- Keep WS-CLOSE-002 centered on workspace operational convergence and only add
  backend read-model fields if frontend state cannot safely derive exact
  standing revision visibility from existing projections.
- Use existing Education approval/publication records for standing summaries
  and packet history; do not introduce a new governance data model.

## Remaining Risks

- Browser automation availability is unknown.
- Browser automation was not run for this package; verification is unit/spec and
  build based.

---

# ExecPlan: WS-CLOSE-001 Canonical Education Work Packets

## Purpose

Make routine Diagnosis Education candidate review, controlled application,
exact revision review and publication assessment visible as decision-oriented
workspace packets, without creating new canonical artifact or governance-record
persistence.

## Approved Authority

Implementation package: user-provided `WEOS WORKSPACE CLOSURE -
IMPLEMENTATION PLAN`, WS-CLOSE-001 only. Required starting branch and commit:
`master` at `11fc8880b0ffb02f74e93fbb8daf35e288dfedcb`.

The package explicitly preserves `WEOS-CANON-004` Diagnosis Education
Standards, `WEOS-CANON-006` AI Draft Standards and `WEOS-CANON-007`
Governance Record Standards. Work packets are read models only; they do not
establish authority, approve artifacts, publish artifacts or persist generic
WorkPacket records.

## Current Behavior

Backend Education candidate and exact revision governance services already
support candidate-first generation/regeneration, review, separate application,
exact revision approval decisions, publication readiness and publication
authorization. The diagnosis workspace read model carries Education candidates,
current revision identity and publication readiness.

Dashboard action registry, policy and runner already include
`educationCandidate.*`, `educationRevision.*` and
`educationPublication.*` actions. The current frontend queue exposes pending
Education candidates but lacks rich Education candidate/revision/publication
packets; accepted candidate Apply is hidden behind confirmation-action filtering;
Education revision governance and Education publication governance are not
fully represented as packet surfaces.

## Required Invariant

An editor can inspect the exact Education candidate/revision/publication target
inside the workspace, see provenance, validation, standing/current identity and
available governed actions, and run only through the workspace action
registry/policy/runner into canonical backend commands. Accept remains distinct
from Apply; Apply remains distinct from revision approval; approval remains
distinct from publication authorization.

## Scope

Included: dashboard view models, packet components, Content/Publish workflow
rendering, queue action visibility for Education confirmation-gated actions,
focused tests and non-mutating verification. Backend changes are allowed only if
the existing read model proves insufficient.

Excluded: schema/migration, backend authority semantics, Knowledge Graph
redesign, learner exposure changes, case workflow redesign, generic WorkPacket
persistence, WS-CLOSE-002 queue/legacy convergence beyond what is required to
operate packet actions.

## Files Expected To Change

- `.agent/PLANS.md`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/*`
- `analytics-dashboard/src/features/editorial/workspace/components/*`
- `analytics-dashboard/src/features/editorial/workspace/boards/EducationBoard.tsx`
- `analytics-dashboard/src/features/editorial/workspace/workflows/ContentWorkflow.tsx`
- `analytics-dashboard/src/features/editorial/workspace/workflows/PublishWorkflow.tsx`
- `analytics-dashboard/src/features/editorial/workspace/components/ReviewQueueItem.tsx`
- focused dashboard tests for packet/view-model/action behavior

## Prohibited Changes

No Prisma schema or migration. No backend mutation semantic changes unless a
blocking read-model gap is discovered and recorded. No direct API calls from
packet components. No candidate acceptance/application/revision
approval/publication conflation. No learner/case/graph authority changes. No
legacy broad deletion.

## Data Model Implications

None expected.

## API Implications

None expected. Reuse the diagnosis workspace read model and existing Education
candidate/revision/publication action APIs.

## Migration Plan

None.

## Compatibility Strategy

Existing workspace and legacy APIs remain intact. New packet surfaces consume
current workspace projections and execute governed actions through the existing
workspace action runner.

## Testing Strategy

Add focused dashboard tests for Education candidate packet states/actions,
revision packet identity/actions, publication packet readiness/action gating,
queue confirmation-action visibility and view-model mapping. Run focused
dashboard tests, dashboard build, backend build if backend touched and
`git diff --check`.

## Rollback/Recovery

Frontend-only changes can be reverted file-wise before deployment. No data is
modified by the package.

## Progress

- [x] Verify starting HEAD, branch and clean worktree.
- [x] Read WEOS repository instructions and precedence.
- [x] Re-trace backend candidate/governance/read-model surfaces.
- [x] Re-trace dashboard queue/action/workflow/case packet patterns.
- [x] Add Education packet view models.
- [x] Add Education packet components.
- [x] Integrate Content/Publish workflow packet rendering.
- [x] Fix Education confirmation action visibility in queue/packets.
- [x] Add focused tests.
- [x] Run verification.
- [x] Commit WS-CLOSE-001.

## Discoveries

- The target checkout is clean on `master` at the required EDU-003 commit.
- Existing backend read models already expose candidate material, provenance,
  validation, stale/application status and current Education revision identity.
- Existing frontend action infrastructure already has canonical Education
  action IDs and executors; packet wiring can reuse it.
- Publication decision history beyond the current readiness/standing action is
  not fully projected in the workspace read model and should remain a recorded
  WS-CLOSE-002/standing-visibility gap unless needed for WS-CLOSE-001.
- `educationCandidate.apply` was registered and executable but absent from the
  workflow-safe action set, so accepted Education candidates could render as
  deferred instead of actionable from the workspace.

## Decisions

- Implement packet composition in frontend view models for WS-CLOSE-001, using
  backend-projected canonical state and avoiding duplicate mutation authority.
- Keep the first package focused on packet operability; broader queue lifecycle
  and legacy convergence stay for WS-CLOSE-002 after commit.
- Treat Education revision and publication queue items as frontend review-item
  kinds backed by existing canonical action IDs rather than new aliases.

## Remaining Risks

- Exact Education approval/publication history visibility may need a backend
  projection in WS-CLOSE-002 to fully satisfy the final closure plan.
- Browser automation availability is unknown in this checkout.

---

# ExecPlan: WEOS EDU-003 Exact Diagnosis Education Revision Governance

## Purpose

Make Diagnosis Education approval and publication target exact `DiagnosisEducationRevision` records, with approval decisions, publication readiness, publication decisions, withdrawal/supersession history, and downstream learner/case/graph/differential trust resolving from canonical revision-specific authority rather than mutable `DiagnosisEducation` row status alone.

## Approved Authority

Implementation package: user-provided `WEOS EDU-003 - Exact Diagnosis Education Revision Approval and Publication Governance`.

Starting branch and commit required by the package: `master` at `4ac7bcce68714aaeb12ea8dfa6aae7fac8f91645`.

Canonical constraints explicitly named by the user: `WEOS-CANON-004` Diagnosis Education Standards, `WEOS-CANON-006` AI Draft Standards, `WEOS-CANON-007` Governance Record Standards, and `WEOS-ARCH-008` Institutional Editorial Governance. The package authorizes this bounded Diagnosis Education runtime slice only; broader generic governance-kernel rollout, exact role-to-authority assignment, graph provenance redesign, and destructive historical backfill remain out of scope.

## Current Behavior

EDU-002 established candidate-first AI whole/section generation and stale-safe controlled application into `DiagnosisEducationRevision`, but left Education approval/publication as legacy status projection behavior. Current runtime audit must reconfirm `DiagnosisEducationService.reviewEducation`, publish blocker evaluation, learner reads, case generation context, graph extraction, trusted differential link sync, workspace actions, and legacy Education UI before edits.

## Required Invariant

Candidate acceptance remains distinct from candidate application. Candidate application creates or updates a `NEEDS_REVIEW` Education revision only. Human approval creates an attributable, rationale-bearing decision for one exact `DiagnosisEducationRevision`. Publication authorization creates a separate attributable, rationale-bearing decision for that exact approved revision. Standing published Education for learners, case generation, graph extraction, and trusted differential links resolves deterministically from standing publication decisions, with legacy compatibility explicitly documented and no new publication authority inferred from mutable row status alone.

## Scope

Included: additive schema/migration for Education revision approval and publication governance; exact revision approval/reject/changes-required operations; publication readiness; publication authorization and withdrawal; compatibility projection synchronization; downstream standing-published-revision resolution; workspace action registry/policy/runner integration; dashboard review packet/action wiring; focused tests and docs.

Excluded: generic governance records for all artifacts, exact institutional authority-assignment enforcement beyond existing access controls and recorded actor/rationale, destructive backfill or fabricated historical decisions, graph staleness engine, knowledge graph provenance redesign, learner redesign, case workflow redesign, distributed queues/locks, collaborative Education review, semantic AI diff engine, and seed/repair data rewrites.

## Files Expected To Change

Expected areas: `doctordle-backend/prisma/schema.prisma`, a new Prisma migration, backend Education services/controllers/DTOs/tests, workspace action registry/policy/runner/read-model services/tests, graph/differential/case/learner Education trust resolution touchpoints, `analytics-dashboard/src/api`, dashboard Education/workspace/review queue components/tests, and `docs/weos/implementation`.

## Prohibited Changes

Do not fabricate historical approval or publication decisions from existing row statuses. Do not weaken EDU-001 expected-version protections or EDU-002 candidate application protections. Do not let validation, UI visibility, route access, runtime roles, application, approval, or mutable projections imply publication. Do not expose candidate, accepted-only, applied-NEEDS_REVIEW, or approved-unpublished material to learners or case generation.

## Data Model Implications

Add narrow Education-specific governance records for revision approval and publication decisions, with exact revision identity, version, responsible actor, rationale, material/readiness context, standing/supersession/withdrawal state, and idempotency identity. Migration is additive and does not rewrite existing Education history.

## API Implications

Add backend/admin contracts for exact revision approval outcomes, publication readiness, publication authorization, and withdrawal. Existing legacy review/publish calls should be routed through canonical exact-revision governance where possible, or constrained so they cannot bypass the new authority model.

## Migration Plan

Create an additive Prisma migration. No historical backfill. Legacy `APPROVED`/`PUBLISHED` rows retain documented compatibility semantics until reauthorized, but new approvals/publications after EDU-003 must create canonical exact-revision decision records.

## Compatibility Strategy

Keep `DiagnosisEducation.editorialStatus`, `reviewedAt`, `reviewedByUserId`, and `publishedAt` as compatibility/workflow projections synchronized from canonical decisions. Reads that must preserve legacy published material may use an explicit legacy fallback only when no canonical standing publication decision exists and the behavior is documented as compatibility, not canonical authority.

## Testing Strategy

Add focused backend tests for exact approval, rejected/changes-required outcomes, stale approval rejection, publication readiness, publication requiring exact approval, publication supersession/withdrawal, idempotency/concurrency behavior where available, no learner/case/graph/differential trust without standing publication, published revision downstream consumption, EDU-001/EDU-002 regressions, workspace actions/policy/runner, and legacy compatibility. Run Prisma format/validate/generate, targeted backend suites, dashboard tests/build, backend build, and `git diff --check`.

## Rollback/Recovery

Rollback is schema/code rollback of the single EDU-003 commit before deployment. Since no historical data is rewritten or fabricated, production recovery should require disabling the new routes/actions and reverting compatibility projection writers if needed.

## Progress

- [x] Verify starting HEAD and clean worktree.
- [x] Read repository WEOS instructions and precedence.
- [x] Read relevant canon/institutional governance clauses.
- [x] Audit current runtime paths.
- [x] Add schema/migration.
- [x] Implement backend governance services/routes.
- [x] Integrate downstream trust resolution.
- [x] Integrate workspace/dashboard actions.
- [x] Add tests and docs.
- [x] Run verification.
- [ ] Commit and confirm clean worktree.

## Discoveries

- EDU-002 leaves exact Education revision approval and publication authority open by design.
- `WEOS-CANON-007` requires approval, readiness, publication, audit events, and governance records to remain distinct; mutable status alone is insufficient.
- `WEOS-ARCH-008` treats Diagnosis Education approval as an elevated editorial decision and publication as a separate institutional decision; software roles alone do not establish authority.
- Legacy mock clients in older unit tests do not include the additive publication-decision delegate; canonical runtime clients do, so compatibility guards are needed at read-only downstream trust boundaries.

## Decisions

- Use narrow Education-specific governance records for this package instead of introducing a generic governance platform.
- Preserve compatibility projections while making new canonical decisions revision-specific.
- Treat legacy `PUBLISHED` row reads as explicit compatibility fallback only when no standing canonical publication decision exists.

## Remaining Risks

- Exact institutional authority-assignment enforcement remains outside this package unless existing runtime utilities provide a bounded reusable check.
- Legacy `PUBLISHED` rows cannot be converted into canonical publication decisions without fabricating history; compatibility behavior must remain explicitly non-canonical.
- Isolated tests can still construct `DiagnosisEducationService` without the governance dependency; normal runtime wiring injects the governance bridge for legacy review/publish calls.

---

# ExecPlan: WEOS EDU-002 Candidate-First Diagnosis Education Generation

## Purpose

Make AI Diagnosis Education whole generation and section regeneration candidate-first, with human review separated from controlled application, and controlled application separated from Education approval/publication.

## Approved Authority

Implementation package: user-provided `WEOS EDU-002 - Candidate-First Diagnosis Education Generation and Section Regeneration`.
Branch/worktree: `C:\Users\user\DxLab-master-live`, `master`.
Required baseline verified before implementation: `a3ca9934aca5c4286039773db8ed180bcdd3a8bb`.

User-stated canonical constraint: conform to `WEOS-CANON-004` Diagnosis Education Standards, `WEOS-CANON-006` AI Draft Standards, and `WEOS-CANON-007` Governance Record Standards. Where implementation convenience conflicts with source/resulting Education revision identity, responsible authority/rationale, controlled application records, candidate supersession, or separation of acceptance/application/artifact approval/publication, the Canon distinction controls within this package scope.

This package authorizes only the narrow Education candidate lifecycle, additive persistence, review/application operations, workspace integration, and verification. It does not authorize exact Education revision approval/publication decisions, graph provenance redesign, generic governance-kernel rollout, learner redesign, distributed orchestration, or durable AI failure analytics.

## Current Behavior

At baseline, `DiagnosisEducationService.generateDraft` and `EducationSectionRegenerationService.regenerateSection` invoke AI and then directly create/update `DiagnosisEducation`. EDU-001 added expected-version checks and invalidation to `NEEDS_REVIEW`, but AI still mutates the governed Education row before human candidate review.

## Required Invariant

AI Education output must first persist as an independently identifiable candidate with provenance, validation, exact base Education version, source/result revision linkage fields, review state, supersession state, and controlled-application state. Accept/Reject/Request Changes must not mutate `DiagnosisEducation`. Apply must be a separate transactional, idempotent, stale-safe command that creates or increments exactly one `DiagnosisEducation` version and one corresponding `DiagnosisEducationRevision`, with the resulting Education in `NEEDS_REVIEW` and no approval, publication, learner exposure, trusted differential link, or graph authority conferred by candidate existence, acceptance, or application.

## Scope

Included: additive Prisma model/migration, candidate service and DTOs, refactor whole/section AI generation to candidate creation, review and controlled application endpoints, dashboard API/types/action wiring, workspace candidate inventory/review packet/queue integration, legacy Education panel bypass removal for AI generation/regeneration, focused backend/dashboard tests, and WEOS implementation documentation.

Excluded: exact revision-targeted Education approval/publication decisions, generic governance records for all artifacts, graph staleness/provenance redesign, distributed locks/queues, collaborative section editing, semantic AI diff engine, learner redesign, Case workflow changes, historical backfill, seed/repair edits, and destructive migration.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/prisma/schema.prisma`
- an additive migration under `doctordle-backend/prisma/migrations/`
- `doctordle-backend/src/modules/education/**`
- `doctordle-backend/src/modules/admin/diagnosis-editorial-workspace.service.ts`
- focused backend specs in Education, diagnosis graph, editorial intent, learner Education fallback, or workspace modules
- `analytics-dashboard/src/api/admin.ts`
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/cases/DiagnosisEducationPanel.tsx`
- `analytics-dashboard/src/features/editorial/**`
- focused dashboard tests adjacent to changed workspace action/view model files
- `docs/weos/implementation/**` and/or `docs/weos/gaps/IMPLEMENTATION-GAPS.md`

## Prohibited Changes

No destructive migration. No historical candidate backfill. No schema changes outside candidate/application persistence unless proven necessary for referential links. No publication/learner exposure semantic change. No graph fact promotion or trusted graph authority from candidates. No direct work in `C:\Users\user\DxLab`. No seed/repair edits. Do not silently fix unrelated broad-suite stale fixtures unless they block EDU-002 verification.

## Data Model Implications

Additive candidate/application persistence is expected. Existing `DiagnosisEducation` and `DiagnosisEducationRevision` remain valid. No existing rows are rewritten or backfilled.

## API Implications

AI generation/regeneration routes should return candidate records instead of live Education mutation results. Add candidate list/read/review/apply routes. Existing manual Education edit/review DTO expected-version safety remains authoritative.

## Migration Plan

Add candidate enums/model and generate a Prisma migration. Migration must be additive and reversible by dropping new candidate-only structures before rollout; no data backfill.

## Compatibility Strategy

Manual Education edits keep EDU-001 behavior. Existing AI UI affordances remain available but now route through candidate APIs and candidate review/application UX. Existing learner fallback, case generation published-Education gating, and published-only trusted differential links remain unchanged.

## Testing Strategy

Add focused tests for whole candidate creation, initial candidate creation without Education, section candidate creation, Education unchanged on AI generation/failure, validation persistence, candidate Accept/Reject/Request Changes, Apply preconditions, stale-base failure, idempotent repeated/concurrent application, resulting `NEEDS_REVIEW` version/revision, no approval/publication, no trusted differential/graph/case-generation side effects, workspace action visibility/queue behavior, legacy AI bypass closure, and EDU-001 regressions. Run Prisma format/validate/generate, targeted backend tests, backend build, dashboard tests/build, and `git diff --check`.

## Rollback/Recovery

Code and additive migration can be reverted as one EDU-002 commit before deployment. Since no historical data is backfilled or rewritten, rollback is expected to be schema/code rollback only.

## Progress

- [x] Verify baseline SHA, branch, and clean worktree.
- [x] Read WEOS repository/backend instructions and Canon constraints.
- [x] Re-audit Education generation/regeneration/review, schema, differential, case-generation, learner, workspace, legacy UI, and existing draft models.
- [x] Implement additive candidate/application schema and Prisma migration.
- [x] Refactor backend generation/regeneration to candidate creation.
- [x] Add candidate review and controlled application operations.
- [x] Integrate workspace/legacy UI candidate flow.
- [x] Add focused tests and documentation.
- [x] Run final verification and commit.

## Discoveries

- `WEOS-OD-024` remains open as a generic architecture decision, but this user package authorizes a bounded Education-candidate controlled-application implementation without claiming generic governance-kernel closure.
- `WEOS-CANON-004` requires section regeneration to preserve target section, source revision, original section, reason/input context, proposed replacement, review decision, and resulting artifact revision.
- `WEOS-CANON-006` requires AI-generated Education to remain candidate knowledge until human review and controlled application; acceptance approves the proposal for controlled application but not the resulting Education revision.
- `WEOS-CANON-007` requires material AI contribution provenance, responsible authority/rationale, distinction between acceptance and controlled application, and target pre-application plus resulting version identity.
- Existing `DiagnosisEducationService.generateDraft` and `EducationSectionRegenerationService.regenerateSection` were the direct AI mutation boundaries. Refactoring them is sufficient to close the legacy backend AI bypass while leaving manual EDU-001 mutation safety unchanged.
- Trusted differential link refresh remains gated inside the differential link service by published Education status. Candidate creation performs no trusted mapping side effects.
- Learner Education and Case generation already select only `PUBLISHED` Education; candidate existence and applied `NEEDS_REVIEW` Education do not enter those contexts.

## Decisions

- Use one `DiagnosisEducationCandidate` model for whole and section proposals, plus a separate `DiagnosisEducationCandidateApplicationCommand` controlled-application record for idempotency, actor, rationale, authority references, conflicts, and resulting Education/revision identity.
- Store exact source version through `baseEducationVersion` and `baseEducationRevisionId`; store exact result through `resultingEducationVersion` and `resultingRevisionId`.
- Supersede pending/needs-changes candidates in the same diagnosis/scope/section when a new candidate is created; do not supersede accepted/applied/rejected history.
- Keep Education candidate acceptance at editorial access level and require explicit rationale; keep application as a separate command with explicit idempotency key and authority rationale. Exact role-to-authority semantics remain an EDU-003 governance gap.

## Remaining Risks

- EDU-003 still needs exact revision-targeted Diagnosis Education approval/publication authority and any richer authority-assignment checks beyond runtime access guards.
- Candidate review packets expose validation/provenance/history through workspace inventory and queue records; a richer section-by-section diff UI remains future enhancement.
- Application idempotency is persisted through a unique command key and candidate application state; full distributed orchestration/queue locking remains out of scope.

---

# ExecPlan: WEOS EDU-001 Diagnosis Education Mutation Safety

## Purpose

Make ordinary Diagnosis Education content mutations and review decisions version-targeted and authority-invalidating so approved or published Education material cannot be changed while retaining that authority.

## Approved Authority

Implementation package: user-provided `WEOS EDU-001 - Diagnosis Education Mutation Safety`.
Branch/worktree: `C:\Users\user\DxLab-master-live`, `master`.
Required baseline verified before implementation: `50ab64545f0dca21f898a9641587363b87d869cf`.

This package authorizes only immediate Education mutation safety hardening. It does not authorize candidate-first Education, broad governance architecture, graph redesign, workspace redesign, schema migration, distributed locks, or durable AI failure entities.

## Current Behavior

`DiagnosisEducationService.upsertForDiagnosisRegistry` preserves existing `editorialStatus`, so runtime manual content writes can leave `PUBLISHED` or `APPROVED` content trusted after mutation. `updateByEducationId` demotes `PUBLISHED` but preserves `APPROVED`. `reviewEducation` and `EducationSectionRegenerationService.regenerateSection` do not require the caller's observed version. Current differential mapping refreshes from the current mutable Education row after writes.

## Required Invariant

Material content mutation of `PUBLISHED` or `APPROVED` Diagnosis Education must produce an untrusted editable state, ordinary existing-row mutations and review decisions must reject stale expected versions, learner fallback to the last published revision must remain readable, and case generation must continue to import only published Education into editorial intent.

## Scope

Included: shared backend invalidation/version policy, Education DTO/API expected-version wiring, runtime Education service hardening, section regeneration hardening, focused differential trust test coverage, dashboard expected-version payload wiring, repository-native documentation, and targeted tests/builds.

Excluded: schema/migration, `EducationGenerationCandidate`, section candidate UI, exact publication decision records, graph provenance redesign, distributed locks, durable AI failure entities, semantic diff UI, broad generic governance framework, and learner redesign.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/education/**`
- focused backend specs in `doctordle-backend/src/modules/education`, `editorial`, `diagnosis-graph`, or `case-generator`
- `analytics-dashboard/src/api/admin.ts`
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/cases/DiagnosisEducationPanel.tsx`
- `analytics-dashboard/src/features/editorial/**`
- `docs/weos/**` documentation/gap files as needed

## Prohibited Changes

No schema or migration unless implementation proves impossible and work stops for user disposition. No seed/repair changes. No candidate-first Education. No learner API redesign. No weakening legacy UI behavior. No direct work in `C:\Users\user\DxLab`.

## Data Model Implications

None expected. Existing `DiagnosisEducation.version` is sufficient for stale-state protection.

## API Implications

Existing mutation DTOs gain `expectedVersion` for existing-row updates, section regeneration, review/publish decisions, and whole draft regeneration over an existing Education row. Stale requests should return `409 Conflict`.

## Migration Plan

None.

## Compatibility Strategy

Existing create flows without an Education row may omit `expectedVersion`. Existing legacy and workspace UI must send the visible Education version for mutation/review/regeneration. Backend remains authoritative.

## Testing Strategy

Add focused backend tests for approved/published invalidation, stale manual edit/regeneration/review/publish rejection, failed AI preservation, learner published-revision fallback, case-generation publication gating, and differential link trust treatment. Add/update dashboard tests where affected and run targeted tests, backend build, dashboard build, `git diff --check`, and final clean status.

## Rollback/Recovery

Code-only rollback by reverting the EDU-001 commit. No migration or data recovery expected.

## Progress

- [x] Verify pinned worktree, branch, baseline commit, and clean status.
- [x] Re-audit current writers, DTOs, callers, and downstream differential/case paths.
- [x] Implement shared invalidation/version policy and backend hardening.
- [x] Wire dashboard expected-version payloads and stale conflict copy.
- [x] Add focused tests.
- [x] Update documentation.
- [x] Run verification and commit.

## Discoveries

- `upsertForDiagnosisRegistry` and `updateByEducationId` are the immediate P0 authority-preservation defects.
- `EditorialIntentProjectionService` imports Education only when current Education is `PUBLISHED`; learner API falls back to latest published revision when current row is no longer published.
- Differential mappings/links are editorial projections from current Education rows and need explicit trust treatment rather than deletion.
- Initial verification required `npm ci` in backend and dashboard because `node_modules` were absent.
- A full backend `npm test -- --runInBand --silent` without env fails in unrelated suites at environment validation. A rerun with test env values gets past validation but still fails in unrelated broad-suite expectations: stale `DiagnosisEditorialWorkspaceService` fixtures lacking newer fields and diagnostic scoring/golden dataset expectations.

## Decisions

- Content mutation invalidates `APPROVED` and `PUBLISHED` to `NEEDS_REVIEW`, matching existing AI generation/regeneration review convention.
- `REJECTED` and `ARCHIVED` are not reopened by this package.

## Remaining Risks

Candidate-first Education and exact publication decision records remain deferred to EDU-002.
Full backend-suite health remains outside this EDU-001 package because of unrelated existing failures noted above. Focused EDU-001 backend tests, backend build, dashboard build, dashboard tests, and diff hygiene passed.

---

# ExecPlan: WEOS CLOSE-006 Workspace Operational Closure

## Purpose

Make the WEOS workspace the normal operational surface for governed AI Clinical Case production from editorial need through diagnosis-targeted draft generation, draft review, controlled application, exact CaseRevision review/APP-006 approval, APP-008A publication authorization, APP-008B scheduler binding visibility, and learner-exposure traceability.

## Approved Authority

Implementation package: user-provided `WEOS CLOSE-006 - Workspace Operational Closure`.
Branch/worktree: `C:\Users\user\DxLab-workspace-closure`, `weos/workspace-closure`.
Required baseline verified before implementation: `48e5fc5eff01cd26ed9eb991fc8943e51f5d832c`.

This package authorizes workspace operational closure only. It does not authorize schema redesign, migration, generic governance redesign, scheduler architecture redesign, legacy seed/repair promotion, or raw admin/terminal workflows as the normal path.

## Current Behavior

The WEOS workspace exposes diagnosis workspace evidence, generation readiness, Clinical Case Draft inventory, review packets, and draft review/application actions. Backend controlled application creates a `Case` plus exact initial `CaseRevision`.

APP-006 exact CaseRevision approval exists in backend and the older case detail surface, but the workspace does not yet provide a first-class post-application CaseRevision review and governed approval handoff.

APP-008A publication readiness and publication authorization exist in backend routes/services, but workspace publication remains read-oriented and still includes legacy ready-to-publish affordances.

APP-008B scheduler services bind `DailyCase` to exact `caseRevisionId` and `publicationDecisionId`, but the workspace does not yet surface publication eligibility, scheduled exact bindings, or governed learner-exposure state.

## Required Invariant

An editor with appropriate WEOS authority can complete and audit the routine Clinical Case path in the workspace without terminal access, raw Prisma/database access, seed/repair scripts, legacy generator tooling, or standalone admin-only bypasses:

`editorial need -> diagnosis workspace -> generation readiness/action -> ClinicalCaseDraft -> Review Packet -> human review -> accepted draft -> controlled application -> Case + exact CaseRevision -> CaseRevision review -> APP-006 exact revision approval -> APP-008A publication authorization -> APP-008B exact scheduled binding -> governed learner exposure`.

## Scope

Included: workspace read-model additions, dashboard API/types/actions/view models/components for the missing post-application governance steps, APP-008A client wiring, exact DailyCase binding visibility, focused tests, closure documentation, bypass classification, and conformance matrix.

Excluded: schema/migration unless proven unavoidable, seed/repair edits, scheduler redesign, generic authority redesign, APP-006/APP-007/APP-008 architectural rewrites, legacy route removal beyond clearly safe UI de-emphasis, and changes outside the closure worktree.

## Files Expected To Change

- `doctordle-backend/src/modules/admin/diagnosis-editorial-workspace.service.ts`
- `analytics-dashboard/src/api/admin.ts`
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/editorial/workspace/**`
- focused backend/dashboard specs adjacent to changed modules
- `docs/weos/implementation/WEOS-WORKSPACE-CLOSURE.md`
- `docs/weos/WEOS-IMP-001-divergence-register.md` and/or gap/conformance docs if needed

## Prohibited Changes

No database schema or migration changes unless implementation proves it impossible without one and the authority gap is reported before proceeding. No data-changing repair or seed scripts. No direct work in `C:\Users\user\DxLab`. No learner-exposure semantics change hidden inside dashboard work. No approval inferred from validation, publication readiness, UI visibility, route access, or tests.

## Data Model Implications

None expected. Existing `CaseRevisionPublicationDecision`, `GovernedCaseRevisionApprovalDecision`, `DailyCase.caseRevisionId`, and `DailyCase.publicationDecisionId` should be consumed rather than replaced.

## API Implications

Expected additive client/read-model contracts for revision governance, publication authorization, and scheduled binding visibility. Existing backend APP-006 and APP-008A routes should be reused where possible. No route removal is expected.

## Migration Plan

None expected.

## Compatibility Strategy

Legacy backend routes may remain for compatibility, but the workspace should stop presenting legacy or partial paths as the normal operational route. Scheduler compatibility projections remain read-visible as projections, not as authority.

## Testing Strategy

Add focused deterministic tests for workspace view-model gating and action payloads, APP-008A client/action wiring, and any backend workspace projection helpers changed. Run targeted tests, dashboard build, backend build if feasible, `git diff --check`, and `git status --short`. Investigate Playwright readiness and document any infrastructure blocker with a concrete reason.

## Rollback/Recovery

Changes are expected to be additive/read-model/UI/action wiring only. Roll back by reverting the closure commit; no migration or data recovery should be required.

## Progress

- [x] Verify isolated closure worktree, branch, baseline commit, and clean status.
- [x] Record baseline trace before modifying code.
- [x] Inspect exact APP-006, APP-008A, APP-008B, and workspace contracts.
- [x] Implement workspace closure surfaces and actions.
- [x] Add focused tests.
- [x] Document closure state, bypass inventory, and conformance matrix.
- [x] Run verification and commit.

## Discoveries

- APP-008A backend readiness/authorization routes and service exist and are revision-exact.
- Scheduler services already create exact `DailyCase.caseRevisionId` and `publicationDecisionId` bindings from active publication decisions.
- Workspace currently lacks operational APP-006 and APP-008A/008B continuation after draft application.
- Dashboard review action buttons already implement explicit browser confirmation for confirmation-gated actions; APP-008A authorization must flow through that mechanism rather than pre-confirming generated payloads.
- `npm test -- <file>` in `analytics-dashboard` does not run the named file directly; focused tests were run with `node --experimental-strip-types`.

## Decisions

- Reuse existing APP-006, APP-008A, and scheduler identity models instead of creating replacement governance semantics.
- Treat legacy ready-to-publish as a compatibility surface, not the closure path.
- Keep APP-008B as scheduler-owned; the workspace shows exact binding state rather than adding a manual scheduling mutation.

## Remaining Risks

Playwright local QA previously timed out; this task must investigate whether the issue is infrastructure, routing, auth, or app-state related before final reporting.

Playwright local QA investigation remains blocked: the sandboxed run failed with `EPERM` writing `analytics-dashboard/test-results/.last-run.json`; an escalated rerun moved past that immediate file-permission failure but timed out after 154 seconds without a usable browser result. No Playwright result is claimed.

---

# ExecPlan: WEOS CLOSE-003 Single Registry-First Clinical Case Generator Cutover

## Purpose

Make the runtime AI Clinical Case generator single-path and registry-first: every AI-generated Clinical Case must have a governed `DiagnosisRegistry` identity selected and generation-eligible before provider invocation.

## Approved Authority

Implementation package: user-provided `WEOS CLOSE-003 - Single Registry-First Clinical Case Generator Cutover`.
Branch/worktree: `C:\Users\user\DxLab-workspace-closure`, `weos/workspace-closure`.
Required baseline: `71911b22114139917db49d0241cb4f4b6580c490`.

This package authorizes generator architecture consolidation only. It does not authorize CLOSE-004 candidate-first persistence, publication, learner exposure, or broad WEOS governance-kernel implementation.

## Current Behavior

`CaseGeneratorService` contains a registry-first path and a legacy `registryFirst:false` path where the AI selects diagnosis identity. Planner selection uses `active + ACTIVE + isPlayable + isGeneratable`, but explicit target resolution currently checks only `active + ACTIVE`. `POST /admin/generate-cases`, `src/scripts/generate-cases.ts`, and the dashboard Generate page expose the `registryFirst` mode choice.

## Required Invariant

No production AI Clinical Case generation path may invoke a model before resolving an eligible `DiagnosisRegistry` target. Explicit and planner-selected targets must use the same generation eligibility predicate. `registryFirst:false` must not invoke legacy generation.

## Scope

Included: backend generator, admin generation API contract, targeted workspace generation call path, CLI generation script, dashboard generation API/types/page, focused tests, and WEOS implementation/gap documentation.

Excluded: candidate-first `ClinicalCaseDraft` persistence, controlled application, manual `POST /cases` routing, seed/repair scripts, publication, scheduling, learner exposure, and broad admin-controller fixture redesign.

## Files Expected To Change

- `doctordle-backend/src/modules/case-generator/*`
- `doctordle-backend/src/modules/admin/admin.controller.ts`
- `doctordle-backend/src/modules/admin/targeted-case-generation.service.ts` if needed
- `doctordle-backend/src/scripts/generate-cases.ts`
- focused backend specs for generator/planner/targeted/CLI
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/generation/GeneratePage.tsx`
- focused dashboard tests if present/appropriate
- `docs/weos/WEOS-IMP-001-divergence-register.md` and/or `docs/weos/gaps/IMPLEMENTATION-GAPS.md`

## Prohibited Changes

No schema or migration changes. No seed/repair script edits. No candidate-first draft lifecycle. No publication/readiness/scheduling/learner-exposure semantic changes. No direct modification of the original dirty `DxLab` worktree.

## Data Model Implications

None. Current `Case` persistence remains temporarily in place behind a named boundary for CLOSE-004 replacement.

## API Implications

`registryFirst` is removed from runtime choice. If compatibility requires temporary acceptance, `false` must be rejected deterministically and `true` must behave normally. No route renames are planned.

## Migration Plan

No data migration. Code migration order: tests, canonical target eligibility helper reuse, backend generator cutover, caller contract cleanup, dashboard/CLI cleanup, docs, verification.

## Compatibility Strategy

Preserve existing `/admin/generate-cases` route while removing the generator-mode choice. Explicit diagnosis IDs and balanced planner generation remain supported as selection strategies over the single registry-target generator.

## Testing Strategy

Run focused `CaseGeneratorService`, `GenerationPlannerService`, `DiagnosisSelectionService`, `GenerationContextBuilder`, `TargetedCaseGenerationService`, dedup/alignment, CLI tests where viable, dashboard generation/workspace action tests, backend build, dashboard build, `git diff --check`, and `git status --short`.

## Rollback/Recovery

Changes are code-only and can be reverted commit/file-wise. Since no schema or data migration is introduced, rollback is restoring the previous generator/controller/dashboard files.

## Progress

- [x] Freeze/strengthen registry-first characterization tests.
- [x] Enforce canonical generatability for explicit targets.
- [x] Remove legacy/open generator production path.
- [x] Migrate API, CLI, and dashboard away from `registryFirst` mode.
- [x] Add temporary persistence boundary for CLOSE-004.
- [x] Update WEOS implementation/gap docs.
- [x] Run verification.

## Discoveries

- `DiagnosisRegistryLifecyclePolicyService.getGeneratableRegistryWhere()` is the reusable runtime predicate for generatable registry targets.
- The existing admin-controller spec file has unrelated stale mocks for many controller methods; focused generation/controller behavior is covered by the generation suites and edited compatibility assertions.

## Decisions

- Preserve `/admin/generate-cases` and tolerate compatibility `registryFirst: true`/`--registry-first=true` as no-op inputs, while rejecting `false` deterministically.
- Keep direct generated `Case` persistence only behind a named temporary boundary for CLOSE-004 replacement.

## Remaining Risks

Generated cases will still persist as `Case` rows before candidate review; this remains intentionally open for CLOSE-004.

---

# ExecPlan: WEOS CLOSE-004 AI Clinical Case Draft and Controlled Application

## Purpose

Replace AI Clinical Case generation direct persistence with an independently identifiable Clinical Case Draft lifecycle. Generation creates candidate knowledge only; human review and controlled application are separate. Controlled application creates the first governed `Case` and exact initial `CaseRevision`.

## Approved Authority

Implementation package: user-provided `WEOS CLOSE-004 - AI Clinical Case Draft and Controlled Application`.
Branch/worktree: `C:\Users\user\DxLab-workspace-closure`, `weos/workspace-closure`.
Required baseline: `6b6c8ff3904d1160ee25b0d082270797e9309c38`.

This package authorizes only the AI Clinical Case Draft lifecycle, review decisions, and controlled application into initial Case/CaseRevision. It does not authorize CLOSE-005 workspace review UX, publication, scheduling, learner exposure, manual `POST /cases` redesign, seed/repair changes, or APP-008 behavior changes.

## Current Behavior

CLOSE-003 consolidated generation to registry-targeted AI generation, but `saveCaseForRegistryTarget` still persists generated candidate knowledge as `Case` plus generated `CaseRevision`. Targeted discriminator generation then writes `AiDraftRevisionAudit` after the real Case exists.

## Required Invariant

AI Clinical Case generation must not create `Case`, `CaseRevision`, `DailyCase`, publication authority, scheduling state, or learner exposure. It must create an independently identifiable draft preserving diagnosis identity, generated content, provenance/context, validation outcome, and review/application state.

## Audit Findings

`AiDraftRevisionAudit` is an audit/provenance row with optional `caseId` and affected-artifact strings. It is not a standalone candidate artifact and should not be repurposed as the Clinical Case Draft.

`CaseClueRevisionDraft` is specific to clue edits against an existing `Case` and is not appropriate for whole generated case candidate knowledge.

`ReasoningDraftValidationRun` is reasoning/teaching-rule oriented. It can remain related contextual validation evidence, but it is not the Clinical Case Draft artifact.

`CaseValidationService.validateSnapshot` and APP-007 material hash helpers can be reused against draft material before a Case exists. APP-007 `CREATE_CASE_REVISION` command itself assumes an existing current revision, so controlled application must reuse lower-level material hashing, deterministic material representation, idempotency, and serializable transaction patterns rather than forcing that command.

## Scope

Included: additive Prisma schema/migration; backend draft service, review operations, controlled application and read API; generator persistence refactor; targeted discriminator fix; admin/CLI/dashboard contract updates; focused unit and gated integration-style tests where feasible; WEOS docs.

Excluded: full dashboard review packet UI, queue redesign, learner-facing changes, publication/readiness/scheduling behavior, seed/repair scripts, and manual case authoring redesign.

## Files Expected To Change

- `doctordle-backend/prisma/schema.prisma`
- a new additive migration under `doctordle-backend/prisma/migrations/`
- `doctordle-backend/src/modules/case-generator/*`
- focused backend service/controller/API specs
- `doctordle-backend/src/modules/admin/*` for service registration and admin routes
- `doctordle-backend/src/scripts/generate-cases.ts`
- `analytics-dashboard/src/api/*` and minimal caller handling where generation assumes a Case
- `docs/weos/gaps/IMPLEMENTATION-GAPS.md`

## Prohibited Changes

No destructive migration or backfill. No fabricated historical draft rows. No APP-006/APP-008A/APP-008B semantic changes. No `DailyCase` or learner exposure changes. No seed/repair edits. No original dirty `DxLab` worktree edits.

## Data Model Plan

Introduce focused models for Clinical Case Draft, review decisions, and application commands. Preserve generated content and provenance as JSON, exact diagnosis registry ID, validation outcome/findings, state, nullable resulting `caseId` and `caseRevisionId`, and idempotency fingerprints for controlled application.

## API Plan

Generation endpoints return draft semantics. Review endpoints support accept/reject/request changes without creating Cases. A separate apply endpoint applies only accepted drafts with an idempotency key. A read endpoint returns the draft packet needed by CLOSE-005.

## Testing Strategy

Add focused tests for generation creating drafts only, review decisions, application idempotency/conflict, no approval/publication/scheduling side effects, targeted discriminator candidate-first behavior, CLI summary output, and existing CLOSE-003 registry-target regressions. Add gated integration/concurrency coverage if the repository test environment supports it.

## Rollback/Recovery

Schema changes are additive and can be rolled back by reverting the migration before deployment. Runtime rollback is restoring the previous generator/direct persistence files before applying migrations.

## Progress

- [x] Audit existing draft/governance/validation infrastructure.
- [x] Add Clinical Case Draft schema and migration.
- [x] Implement draft persistence, review, and controlled application service.
- [x] Refactor generator and targeted discriminator callers.
- [x] Update admin, CLI, dashboard contracts.
- [x] Update docs.
- [x] Run verification.

## Discoveries

Prisma 7 nullable JSON writes require `Prisma.DbNull`/nullable JSON sentinels
rather than raw `null` for nullable JSON columns in create inputs.

## Decisions

`GenerateBatchResult.created` remains as the real Case count and is now `0` for
AI generation batches; `draftCreated` is the candidate artifact count. This
preserves the distinction between draft generation and controlled application.

Admin review/application routes are editor-access runtime routes for the
authorized package. They do not claim to resolve broad canonical runtime
role-to-authority assignment outside this CLOSE-004 scope.

## Remaining Risks

Full Clinical Case Draft review UX and workspace queue integration remain
CLOSE-005. Manual `POST /cases` remains a direct authoring path outside this
package. Generic cross-artifact controlled-application authority remains
partially mitigated, not fully resolved.

---

# ExecPlan: WEOS CLOSE-005 Clinical Case Draft Review Packet and Workspace Integration

## Purpose

Make the CLOSE-004 Clinical Case Draft lifecycle operational from the WEOS
Editorial Workspace without terminal/API/database use, while preserving the hard
separation between human review decisions and controlled application.

## Approved Authority

Implementation package: user-provided `WEOS CLOSE-005 - Clinical Case Draft
Review Packet and Workspace Integration`.
Branch/worktree: `C:\Users\user\DxLab-workspace-closure`,
`weos/workspace-closure`.
Required baseline: `388288807b72d7e8b5297cf7fa313e40627206bf`.

This package authorizes workspace read models, review packet UI, workspace
action registration, queue/next-best-action projection and narrow draft
inventory/read endpoints for Clinical Case Drafts only. It does not authorize
CLOSE-006, publication/scheduling/learner exposure changes, APP-006/007/008
architecture changes, manual case authoring redesign, seed/repair changes or a
new generator.

## Current Behavior

CLOSE-004 added Clinical Case Draft persistence, review endpoints and apply
endpoint. The dashboard API client has low-level draft read/review/apply helpers,
and the Generate page displays draft IDs, but the diagnosis workspace does not
yet surface diagnosis-scoped draft inventory, draft review packets, queue items
or governed workspace actions for Clinical Case Draft decisions.

## Required Invariant

Clinical Case Drafts are visible and reviewable in the diagnosis workspace as
candidate artifacts distinct from governed Cases. Pending drafts expose Accept,
Request Changes and Reject. Accepted drafts separately expose Apply Accepted
Draft. Applying creates a Case/CaseRevision handoff without implying APP-006
approval, publication readiness, scheduling or learner exposure.

## Scope

Included: audit/reuse existing workspace action system and review queue,
diagnosis-scoped Clinical Case Draft inventory/read model endpoint if needed,
dashboard API types/clients, draft review packet view model/components,
workspace action registry/runner/policy entries, Cases workflow integration,
queue/next-action projections, generation success navigation affordance, focused
tests and documentation updates.

Excluded: new schema/migration, full workspace redesign, new generation
architecture, publication/scheduling/learner exposure, APP architecture changes,
seed/repair scripts, manual `POST /cases` governance redesign, and CLOSE-006.

## Files Expected To Change

- `.agent/PLANS.md`
- `doctordle-backend/src/modules/case-generator/clinical-case-draft.service.ts`
- `doctordle-backend/src/modules/admin/admin.controller.ts`
- focused backend specs if backend read model changes
- `analytics-dashboard/src/api/admin.ts`
- `analytics-dashboard/src/api/admin.types.ts`
- `analytics-dashboard/src/features/editorial/EditorialDiagnosisWorkspacePage.tsx`
- `analytics-dashboard/src/features/editorial/workspace/actions/*`
- `analytics-dashboard/src/features/editorial/workspace/components/*`
- `analytics-dashboard/src/features/editorial/workspace/tabs/CasesTab.tsx`
- `analytics-dashboard/src/features/editorial/workspace/viewModels/*`
- focused dashboard tests for packet/policy/runner/queue behavior
- `docs/weos/gaps/IMPLEMENTATION-GAPS.md`

## Prohibited Changes

No schema/migration. No seed/repair edits. No publication, readiness,
scheduling, learner-facing or APP-006/007/008 semantic changes. No hidden
accept-and-apply. No raw JSON/database inspector packet. No original dirty
`DxLab` worktree edits.

## Data Model Implications

None expected. Existing CLOSE-004 draft models are sufficient.

## API Implications

Add or reuse narrow admin read endpoints so the workspace can list
diagnosis-scoped Clinical Case Drafts efficiently and fetch a review packet.
Existing review/apply endpoints remain authoritative for state transitions and
conflict handling.

## Testing Strategy

Focused tests for draft packet view model states/actions, workspace action
policy/runner/API invocation, queue and next-action projection, draft inventory
not counted as Case inventory, generation-to-review navigation where feasible,
backend read model if changed, backend build, dashboard build, `git diff
--check` and clean final status. Playwright will be attempted only if existing
local QA infrastructure is available without live AI generation.

## Rollback/Recovery

Backend changes are read-focused code only and can be reverted file-wise.
Frontend packet/action integration can be reverted without data changes.

## Progress

- [x] Verify CLOSE-005 boundary and clean starting worktree.
- [x] Audit workspace review/action/queue patterns.
- [x] Add backend diagnosis-scoped draft read model if needed.
- [x] Add dashboard draft packet view model and components.
- [x] Register Clinical Case Draft workspace actions.
- [x] Integrate Cases workflow inventory, packet, generation navigation.
- [x] Integrate review queue and next-best-action projections.
- [x] Add focused tests.
- [x] Update docs.
- [x] Run verification.
- [x] Commit.

## Remaining Risks

Full end-to-end workspace operational closure, publication/scheduling path
verification, remaining non-workspace editorial bypasses, manual case authoring
classification and final conformance report remain for CLOSE-006.

## Discoveries

The existing workflow shell already centralizes action execution through
`workspaceActionRunner`, so Clinical Case Draft review could be added as another
domain executor instead of creating a parallel packet action path.

`WorkspaceReviewActionButtons` intentionally filtered confirmation-required
actions. CLOSE-005 keeps that behavior for queue-safe actions and allows packet
components to include confirmation-required Apply only after a browser
confirmation.

The workspace full read model was the right place to add diagnosis-scoped draft
inventory; no new route or schema was required.

## Decisions

Clinical Case Drafts are projected as draft packets on the existing Diagnostic
Cases board rather than as a new board ID. Review queue items deep-link to the
Cases workflow/Diagnostic Cases board.

Batch generation results now carry `diagnosisRegistryId` for draft-created
items so the standalone Generate page can link to the workspace review packet
path without client-side inference.

## WEOS SCAFFOLD-BOOT-001 - Diagnosis-Specific Educational Scaffold Bootstrap

Date: 2026-08-25
Repository: `C:\Users\user\DxLab-master-live`
Starting HEAD: `29f90830b8501b32e74ea632ed46a9d361c085af`
Scope: implement diagnosis scaffold bootstrap and generation readiness gates
without schema changes.

## Objective

Prevent empty/new diagnoses from producing generic scaffold-looking content
that downstream Education or Case generation treats as sufficient context.
Require metadata readiness before Editorial Brief bootstrap, approved/active
Brief before generated Teaching Rules, and scaffold readiness before Education
or Case generation.

## Files Expected

- `doctordle-backend/src/modules/diagnosis-registry/diagnosis-registry-lifecycle-policy.service.ts`
- `doctordle-backend/src/modules/education/diagnosis-editorial-brief.service.ts`
- `doctordle-backend/src/modules/admin/teaching-rules-admin.service.ts`
- `doctordle-backend/src/modules/education/diagnosis-education.service.ts`
- `doctordle-backend/src/modules/admin/targeted-case-generation.service.ts`
- `doctordle-backend/src/modules/case-generator/*`
- `doctordle-backend/src/modules/admin/diagnosis-editorial-workspace.service.ts`
- `analytics-dashboard/src/features/editorial/*`
- `analytics-dashboard/src/features/cases/*`
- focused backend and dashboard tests
- WEOS documentation/gap notes

## Constraints

No schema migration unless proven necessary. No workspace architecture reopen.
No Education/Cases lifecycle redesign. No automatic approval. Static knowledge
packs can enrich bootstrap but cannot bypass human-approved scaffold.

## Progress

- [x] Read package and verify starting HEAD/worktree.
- [x] Revalidate current dependency graph.
- [x] Add lifecycle-owned scaffold readiness projection.
- [x] Make Editorial Brief bootstrap diagnosis-specific and validate generic-only output.
- [x] Require approved/active Brief for generated Teaching Rule candidates.
- [x] Gate Education candidate generation by scaffold readiness.
- [x] Gate Case generation by scaffold readiness, including `isGeneratable` bypass.
- [x] Expose readiness in workspace read model and recommendations.
- [x] Gate dashboard buttons with backend readiness.
- [x] Add focused tests.
- [x] Update documentation.
- [x] Run verification and commit.

## Risks

The existing Canon baseline remains draft/approval-not-proven in repository
records, but this task supplies explicit implementation scope. Keep runtime
changes bounded to scaffold bootstrap and generation readiness.

Provider-backed initial Editorial Brief bootstrap was not added in this package;
the attempted direct OpenAI brief-generation path was rejected by the tool safety
review. Runtime now validates and enriches bootstrap output from local/static
sources where available, and blocks generic-only scaffold output.

Verification completed: Prisma format, Prisma validate, Prisma generate,
focused backend scaffold/Education/Teaching Rule/Case generation specs, backend
build, dashboard tests, dashboard build, and `git diff --check`.

## WEOS SCAFFOLD-GEN-001 - Provider-Backed Editorial Brief Bootstrap

Date: 2026-08-25
Repository: `C:\Users\user\DxLab-master-live`
Starting HEAD: `d9722c08a22a285354be63f400d33a21beb92186`
Scope: implement Package 1 only, then commit and stop before
SCAFFOLD-GEN-002.

## Objective

Replace successful deterministic generic Editorial Brief bootstrap with a
provider-backed, diagnosis-specific Brief proposal that remains `NEEDS_REVIEW`,
captures provenance/validation, rejects generic or wrong-diagnosis output, and
does not relax downstream scaffold readiness gates.

## Files Expected

- `doctordle-backend/src/modules/education/diagnosis-editorial-brief-generation.service.ts`
- `doctordle-backend/src/modules/education/editorial-brief-draft-quality-validator.service.ts`
- `doctordle-backend/src/modules/education/diagnosis-editorial-brief.service.ts`
- `doctordle-backend/src/modules/education/diagnosis-editorial-brief.service.spec.ts`
- `doctordle-backend/src/modules/education/education.module.ts`
- `doctordle-backend/src/modules/admin/admin.module.ts`
- WEOS documentation notes

## Constraints

No schema migration unless necessary. No automatic approval/activation. No
external evidence retrieval. No downstream Education/Case scaffold gate changes
except regression coverage. Provider unit tests must mock model responses.

## Progress

- [x] Verify starting HEAD, branch and clean worktree.
- [x] Audit current Brief service, provider patterns and audit/provenance models.
- [x] Add dedicated provider-backed Brief bootstrap generator.
- [x] Add dedicated Brief draft quality validator.
- [x] Route Brief generation through provider output and validation.
- [x] Record provenance through existing narrow AI audit infrastructure.
- [x] Preserve manual Brief lifecycle and downstream gates.
- [x] Add focused tests.
- [x] Update docs.
- [x] Run verification and commit.

## Discoveries

- `DiagnosisEditorialBrief` is already the review artifact for Brief drafts and
  carries version/status fields, so no new Brief candidate table is needed for
  Package 1.
- `AiDraftRevisionAudit` can record narrow provider provenance for generated
  Brief bootstrap attempts without creating a generic provenance platform.
- Provider egress is explicitly limited to the user-approved diagnosis-level
  registry identity, aliases, taxonomy metadata, non-patient registry notes and
  active diagnosis-level graph facts.

## Remaining Risks

Live provider smoke testing is optional and must not be required for CI.

## WEOS SCAFFOLD-GEN-002 - Provider-Backed Teaching Rule Generation

Date: 2026-08-26
Repository: `C:\Users\user\DxLab-master-live`
Starting HEAD: `00af3e212da3de3431fc071c68bab47c3b2c7552`
Scope: implement SCAFFOLD-GEN-002 only, then commit and stop before
SCAFFOLD-QUAL-001.

## Objective

Replace deterministic/generated Teaching Rule candidates from local downstream
artifacts with provider-backed, diagnosis-specific Teaching Rule proposals
derived from an exact approved/active Editorial Brief. Generated rules must
remain `CANDIDATE`, carry validation/provenance, reject generic or workflow
content, and leave scaffold readiness dependent on approved/active rules only.

## Files Expected

- `doctordle-backend/src/modules/admin/diagnosis-teaching-rule-generation.service.ts`
- `doctordle-backend/src/modules/admin/teaching-rule-draft-quality-validator.service.ts`
- `doctordle-backend/src/modules/admin/teaching-rules-admin.service.ts`
- `doctordle-backend/src/modules/admin/teaching-rules-admin.service.spec.ts`
- `doctordle-backend/src/modules/admin/admin.module.ts`
- WEOS documentation notes

## Constraints

No schema migration unless necessary. No automatic approval/activation. No
external evidence retrieval. No Education/Case content as bootstrap authority.
No Graph Fact creation. Provider unit tests must mock model responses.

## Progress

- [x] Verify starting HEAD, branch and clean worktree.
- [x] Audit current Teaching Rule service, schema, readiness and workspace gate.
- [x] Add dedicated provider-backed Teaching Rule generator.
- [x] Add dedicated Teaching Rule draft quality validator.
- [x] Route candidate generation through approved Brief context and validation.
- [x] Record provenance through existing narrow AI audit infrastructure.
- [x] Preserve manual Teaching Rule lifecycle and downstream gates.
- [x] Add focused tests.
- [x] Update docs.
- [x] Run verification and commit.

## Discoveries

- `DiagnosisTeachingRule` already has candidate status, generation source,
  JSON metadata fields and version, so no new Teaching Rule candidate table is
  needed for this package.
- Current deterministic generation reads Education, Cases and graph candidates;
  Package 2 must replace that bootstrap authority with the exact approved Brief.
- Existing scaffold readiness already counts only approved/active rules and is
  suitable for preserving the candidate-vs-ready boundary.
- The obsolete deterministic Teaching Rule generation helper path read
  Education, graph candidates and Case explanation material; it has been
  removed so generated Teaching Rule candidates now flow through the approved
  Brief/provider boundary only.

## Remaining Risks

Live provider smoke testing is optional and must not be required for CI.

Verification completed: focused Teaching Rule generation/admin/validator specs,
Editorial Brief/lifecycle/workspace regressions, Education/Case
generation-context regressions, Graph extraction regression, backend build,
dashboard tests, dashboard build and `git diff --check`.

## WEOS MASTER-PROMOTION-20260831 - Editorial Consolidation Promotion

Date: 2026-08-31
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Expected pre-Scaffold HEAD: `462a28f2fdb64ba1ed98c09e7f0b9eb166cb39af`

## Purpose

Promote the automated-verified WEOS editorial consolidation and SCAFFOLD-UI-001
work to `master` while preserving the later learner auth hotfix and preventing
the obsolete pre-WEOS workspace rollback content from replacing current
workspace architecture.

## Approved Authority

Implementation and promotion package: user-provided `WEOS MASTER PROMOTION -
Promote Editorial Consolidation Without Reintroducing the Pre-WEOS Workspace
Rollback`. The user explicitly authorizes committing current SCAFFOLD-UI-001,
using an `ours` merge strategy to reconcile `origin/master`, cherry-picking
auth fix `44f6416cf0f30b48b7c678894ebd25a9f60d7554`, and ordinary
fast-forward pushes to `master` and `weos/editorial-consolidation`.

## Required Invariant

`origin/master` must become an ancestor-preserving promotion of current WEOS
editorial consolidation plus SCAFFOLD-UI-001 and the legitimate auth fix, with
no content reintroduced from obsolete rollback commit `b891c3e9...`.

## Scope

Included: safety branch/tag, automated verification, SCAFFOLD-UI-001 commit,
integration branch, `ours` reconciliation merge, auth hotfix cherry-pick,
WEOS-tree regression proof, ordinary remote pushes, and remote-state
verification.

Excluded: Docker live UAT, schema/migration changes, destructive DB or Git
commands, force-push, normal content merge from rollback commit, authority
semantic changes, automatic approval/publication/scheduling, and branch cleanup.

## Files Expected To Change

- `.agent/PLANS.md`
- current uncommitted SCAFFOLD-UI-001 dashboard/backend files
- learner auth hotfix files from commit `44f6416...`

## Prohibited Changes

No `git reset`, `git restore .`, `git checkout .`, `git stash`, `git clean`,
`git rebase`, `git pull`, `git push --force`, or destructive data scripts. Do
not import rollback content over current WEOS workspace files.

## Data Model Implications

None expected. Schema changes must remain no.

## API Implications

None expected beyond already-implemented SCAFFOLD-UI-001 and learner auth
hotfix behavior.

## Testing Strategy

Run focused dashboard scaffold/workspace tests, dashboard build, focused backend
WEOS/scaffold tests, backend build, doctordle-game test/build after auth
cherry-pick, `git diff --check`, and manual diff/path proofs.

## Rollback/Recovery

Retain `backup/weos-pre-master-promotion-20260831`,
`weos-pre-master-promotion-20260831`, and
`integration/weos-master-promotion-20260831` until live master UAT succeeds.
Remote rollback, if needed, should be a deliberate revert package rather than a
force push.

## Progress

- [x] Verify branch, pre-Scaffold HEAD, dirty SCAFFOLD state and master-only commits.
- [x] Create safety branch/tag.
- [x] Run automated SCAFFOLD-UI-001 verification.
- [x] Commit SCAFFOLD-UI-001.
- [ ] Push consolidation checkpoint.
- [ ] Create integration branch.
- [ ] Reconcile `origin/master` with `ours` and prove zero tree change.
- [ ] Cherry-pick auth hotfix.
- [ ] Prove WEOS tree did not regress.
- [ ] Run promotion verification.
- [ ] Fast-forward push `master` and consolidation branch.
- [ ] Verify final remote refs.

## Remaining Risks

SCAFFOLD-UI-001 live UAT remains deferred by user decision and must be reported
as pending against master/runtime.

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Candidate Lifecycle Phase 1

Date: 2026-09-01
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `2ab26e6fd5be40e0429d0618f45ee85494d3e9d2`

## Purpose

Introduce the first-class AI Editorial Brief candidate domain before changing
provider generation, dashboard review packets, or downstream scaffold gates.

## Scope

Included: additive Prisma candidate/review/application-command schema,
deterministic governed Brief material hash helper, candidate lifecycle service,
focused tests proving review decisions and idempotent command behavior do not
mutate governed Brief rows, Prisma validation/generate, backend focused tests,
backend build, and diff checks.

Excluded: changing `generateBrief`, changing provider prompt/version, applying
candidates into `DiagnosisEditorialBrief`, dashboard review packets, broad
quality validator v2, mimic resolver replacement, downstream readiness changes,
publication/learner exposure, graph/registry/teaching relationship creation,
data backfill, destructive migration, and remote push.

## Phase 0 Baseline

- Current AI generation still writes directly to `DiagnosisEditorialBrief`.
- Regeneration overwrites/demotes an existing Brief row to `NEEDS_REVIEW`.
- Full structured generated output is retained only in `AiDraftRevisionAudit`,
  not in a reviewable Brief candidate read model.
- Existing Education Candidate and Clinical Case Draft patterns provide the
  nearest lifecycle examples; no existing model satisfies Brief candidate
  semantics exactly.
- Teaching Rule generation consumes only `APPROVED`/`ACTIVE` governed Brief
  context, and scaffold readiness remains backend-owned.

## Constraints

No destructive migration, reset, stash, clean, rebase, database reset, fake
historical candidates, automatic Brief mutation, automatic authority,
publication/scheduling changes, Graph Fact/Graph Candidate/Teaching
Relationship/Registry entry creation, or push.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Audit current Brief generation, Brief service, schema, candidate patterns,
  application command patterns, hash helpers and workspace path.
- [x] Add additive Prisma candidate schema and migration.
- [x] Add Brief material hash helper.
- [x] Add candidate lifecycle service.
- [x] Add focused tests.
- [x] Run Phase 1 verification.
- [x] Commit Phase 1 and stop.

## Remaining Risks

Generator v2, validator v2, identity-resolution improvements, dashboard review
packet exposure and downstream invariant matrix are intentionally deferred to
later phases in the user-supplied package.

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Candidate Generation Phase 2

Date: 2026-09-01
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `3011efa225fe2febb55fe363efee78ba53f69fe8`

## Purpose

Route the canonical AI Editorial Brief generation endpoint to persist a
reviewable `DiagnosisEditorialBriefCandidate` instead of creating, updating,
versioning or demoting the governed `DiagnosisEditorialBrief`.

## Scope

Included: replace the direct-write generation service path, capture exact base
Brief identity/version/material hash before provider generation, persist exact
structured generated draft plus mapped compatibility payload on the candidate,
retarget successful audit records to the candidate, update minimal frontend API
type/success copy, preserve current validator behavior, and add focused tests
for no-existing, needs-review, approved and active Brief immutability.

Excluded: validator v2, prompt clinical-quality v2, controlled apply,
candidate review UI, Review Queue packet, readiness redesign, automatic graph,
registry, teaching-rule or evidence authority, destructive migration, and push.

## Baseline

- Phase 1 candidate schema/service is present and wired in `EducationModule`.
- Current canonical route is `POST
  /admin/diagnosis-workspace/:diagnosisRegistryId/editorial-brief/generate`.
- Legacy direct mutation occurs in
  `DiagnosisEditorialBriefService.generateBrief()` after
  `DiagnosisEditorialBriefGenerationService.generate()` returns, where it
  creates or updates `DiagnosisEditorialBrief` and then records audit against
  the Brief row.
- `DiagnosisEditorialBriefGenerationService.generate()` currently performs
  provider call, parse/sanitize, exact-match mimic resolution, current
  validator, mapped payload construction, and rejected audit for blocked output.

## Versioning Decision

Use `DiagnosisEditorialBriefGenerationService.v2` for candidate-first
generation semantics. Keep `diagnosis_editorial_brief_bootstrap.v1` because
Phase 2 does not materially alter the provider prompt or JSON schema.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Re-audit Phase 1 candidate model/service/hash/module wiring.
- [x] Trace legacy direct-write route and mutation point.
- [x] Capture base Brief before provider generation.
- [x] Persist generation results as candidate only.
- [x] Update audit target from governed Brief to candidate.
- [x] Update minimal frontend API contract and success copy.
- [x] Add focused tests.
- [x] Run Phase 2 verification.
- [x] Commit Phase 2 and stop.

## Remaining Risks

Until later phases land, the workspace will still show governed Brief absence
even when a candidate exists. Full candidate review-packet visibility is
deferred to Phase 6 by the task brief.

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Generator + Quality Assessment Phase 3

Date: 2026-09-01
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `62763a962038d50e2c81efb17c79df2c0a167fc5`

## Purpose

Improve Editorial Brief candidate prompt/schema quality and deterministic
quality assessment while preserving the candidate-first authority boundary.

## Scope

Included: prompt v2, structured proposed investigation fields, structured
validator findings with compatibility status/codes, diagnosis-aware generic
learning-goal detection, weak discriminator-shell detection, bounded internal
polarity contradiction detection, resolution-aware findings from existing
mimic resolution results, candidate persistence of structured findings, OI and
Osteomalacia regression fixtures, good controls, and focused verification.

Excluded: controlled candidate apply, candidate Review Packet UI, scaffold
readiness changes, Graph/Registry/Teaching Relationship authority creation,
diagnosis-specific medical truth rules, destructive migration, and push.

## Baseline

- Phase 2 canonical generation creates `DiagnosisEditorialBriefCandidate`,
  never `DiagnosisEditorialBrief`.
- Candidate stores exact generated draft, mapped compatibility payload, base
  Brief identity/version/hash, current validator result, resolved/unresolved
  mimic data and provenance.
- Teaching Rule generation still consumes only approved/active governed Brief
  context and ignores candidates.
- Candidate JSON validation fields can store structured findings without a
  schema change.
- No duplicate Brief-specific quality service exists.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Re-audit Phase 2 path and current validator.
- [x] Add structured validator findings.
- [x] Add prompt/schema/sanitizer v2 investigation contract.
- [x] Persist structured findings on candidates.
- [x] Add Phase 3 regression and prompt tests.
- [x] Run Phase 3 verification.
- [x] Commit Phase 3 and stop.

## Remaining Risks

Phase 3 still does not decide clinical truth or create authority; findings are
review signals only. Full UI exposure remains deferred to Phase 6.

## Verification

- `npm test -- --runInBand src/modules/education/editorial-brief-draft-quality-validator.service.spec.ts src/modules/education/diagnosis-editorial-brief-generation.service.spec.ts src/modules/education/diagnosis-editorial-brief.service.spec.ts src/modules/education/diagnosis-editorial-brief-candidate.service.spec.ts`: passed, 4 suites / 32 tests.
- `npx prisma validate --schema prisma/schema.prisma`: passed after approved engine access.
- `npx prisma generate --schema prisma/schema.prisma`: passed after approved engine access.
- `npm run build`: passed.
- `git diff --check`: passed; Git reported CRLF normalization warnings only.

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Identity Resolution Phase 4

Date: 2026-09-01
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `08730214bdcf80ac7f4b563769bfbdb0088f9619`

## Purpose

Preserve proposed mimic identity-resolution state for Editorial Brief
candidates without implying relationship, graph, registry, or Brief authority.

## Scope

Included: reuse pure registry identity resolution, preserve per-proposal mimic
resolution metadata, support resolved/ambiguous/unresolved/self statuses,
retain match type/confidence/suggestions, keep compatibility payload limited to
resolved non-self identities, and add no-side-effect regression coverage.

Excluded: candidate apply, candidate review UI, Brief approval, Teaching Rule
generation, scaffold readiness, Graph Facts/Candidates, Registry entries,
migrations, and push.

## Baseline

- Phase 3 generation still resolves Brief mimics with a local exact-ish helper.
- Shared `DifferentialRegistryResolutionService.resolve()` is read-only and
  supports dictionary-visible exact display, canonical normalized, active alias,
  parenthetical variant, confidence, suggestions and ambiguity.
- Graph candidate workflows around that resolver contain mutation paths and
  must not be called from Editorial Brief generation.
- Candidate JSON fields can retain richer resolution records without migration.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Re-audit Phase 3 Brief resolution path.
- [x] Audit shared resolver and graph candidate workflow boundaries.
- [x] Reuse pure resolver for Editorial Brief proposed mimics.
- [x] Persist structured per-proposal resolution state.
- [x] Integrate ambiguous/self findings with validator.
- [x] Add Phase 4 identity/no-side-effect tests.
- [x] Run Phase 4 verification.
- [x] Commit Phase 4 and stop.

## Remaining Risks

Identity matching remains deterministic and intentionally conservative. A
resolved registry identity is still only an identity match, not a governed
clinical relationship or editorial approval.

## Verification

- `npm test -- --runInBand src/modules/diagnosis-graph/differential-registry-resolution.service.spec.ts src/modules/education/editorial-brief-draft-quality-validator.service.spec.ts src/modules/education/diagnosis-editorial-brief-generation.service.spec.ts src/modules/education/diagnosis-editorial-brief.service.spec.ts src/modules/education/diagnosis-editorial-brief-candidate.service.spec.ts`: passed, 5 suites / 45 tests.
- `npx prisma validate --schema prisma/schema.prisma`: passed after approved engine access.
- `npx prisma generate --schema prisma/schema.prisma`: passed after approved engine access.
- `npm run build`: passed.
- `git diff --check`: passed; Git reported CRLF normalization warnings only.

## Resolver Matrix

| Capability | Current Brief resolver before Phase 4 | Shared resolver reused in Phase 4 | Safe to reuse? |
| --- | --- | --- | --- |
| exact canonical match | yes, coarse local lookup | yes, canonical normalized | yes |
| exact display match | yes, coarse local lookup | yes, case-insensitive display label | yes |
| accepted alias | active alias term only | active alias normalized term with confidence | yes |
| punctuation/case normalization | local simple lowercase/punctuation | shared `normalizeDiagnosisTerm` | yes |
| parenthetical variants | no | yes | yes |
| suggestions | no | yes | yes |
| confidence | no | yes | yes |
| ambiguity | no | yes | yes |
| side effects | read-only | `resolve()` is read-only | yes |
| registry/graph mutation | none in Brief helper | only graph workflow methods mutate; not called | yes for `resolve()` only |

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Candidate Application Phase 5

Date: 2026-09-01
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `3581d12d76332e823755b616333f6568b5ba5032`

## Purpose

Complete server-side human review and controlled application for Editorial
Brief candidates while preserving separation between candidate acceptance,
application, governed Brief review, scaffold readiness, and downstream
authority.

## Scope

Included: candidate review route/service guardrails, controlled apply route,
idempotency command handling, exact base-state checks, create/update governed
Brief to `NEEDS_REVIEW`, application projection fields, stale-base conflicts,
DTO/read-model exposure for future UI, and focused backend tests.

Excluded: full Review Packet UI, scaffold readiness redesign, Brief approval
redesign, Graph authority, Teaching Rule authority changes, publication
behavior, migrations unless proven necessary, and push.

## Baseline Audit

- `DiagnosisEditorialBriefCandidateService.reviewCandidate()` already supports
  append-only review decisions and projects `latestReviewDecisionId`,
  `reviewStatus`, `acceptedAt`, and `acceptedByUserId`.
- `REJECT` and `REQUEST_CHANGES` require rationale through the existing service
  input; `ACCEPT` currently does too, matching education-candidate precedent.
- `openApplicationCommand()` creates an idempotent PENDING command shell but no
  controlled application implementation yet.
- Application model already has candidate, actor, idempotency key,
  fingerprint, expected base identity/version/hash, status, result Brief
  identity/version, conflict reason, createdAt, and completedAt.
- Missing functionality: route exposure, diagnosis-route ownership checks,
  controlled apply, exact base-state verification, idempotent replay,
  application state projection, and focused separation tests.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Re-audit candidate lifecycle models/services.
- [x] Audit analogous education/case application patterns.
- [x] Implement bounded review route ownership checks.
- [x] Implement controlled candidate apply.
- [x] Add DTO/read-model exposure for Phase 6.
- [x] Add focused Phase 5 tests.
- [x] Run Phase 5 verification.
- [ ] Commit Phase 5 and stop.

## Implementation Notes

- Added Editorial-access candidate list/detail routes under the diagnosis
  Editorial Brief workspace path for future Review Packet UI consumption.
- Added route-bound candidate review with append-only review decisions; review
  acceptance remains separate from application and still requires rationale.
- Added route-bound controlled application requiring an accepted,
  non-superseded candidate, an idempotency key, and exact current Brief base
  identity/version/material hash before mutation.
- Application uses only the persisted candidate compatibility payload and safe
  resolved mimic identities. Unresolved, ambiguous, or payload-only mimic values
  do not enter governed Brief `requiredMimicIds`.
- Successful application creates or updates `DiagnosisEditorialBrief` into
  `NEEDS_REVIEW`; existing Brief updates increment version exactly once and do
  not preserve `APPROVED` or `ACTIVE`.
- Candidate `reviewStatus` remains historically `ACCEPTED` after application;
  application outcome is projected through `applicationStatus`, applied actor
  fields, resulting Brief identity/version, and command status.
- Stale base conflicts are recorded on the application command/candidate and
  returned with `EDITORIAL_BRIEF_CANDIDATE_STALE_BASE`. Eligibility conflicts
  remain ordinary application conflicts.
- Separate governed Brief senior review and downstream approved/active Brief
  context gates remain unchanged.

## Verification

- `npm test -- --runInBand src/modules/education/diagnosis-editorial-brief-candidate.service.spec.ts src/modules/education/diagnosis-editorial-brief.service.spec.ts src/modules/admin/admin.controller.spec.ts`: passed, 3 suites / 67 tests.
- `npm run build`: passed.
- `git diff --check`: passed; Git reported CRLF normalization warnings only.
- `npx prisma validate --schema prisma/schema.prisma`: sandboxed run blocked by Prisma engine binary network access (`ECONNREFUSED 127.0.0.1:9`); escalation request was auto-rejected by the environment usage-limit guard.

## Remaining Risks

Candidate application creates or mutates a governed `DiagnosisEditorialBrief`
only into `NEEDS_REVIEW`. Separate governed Brief approval and downstream
Teaching Rule gates remain unchanged.

## WEOS-SCAFFOLD-BRIEF-001 - Editorial Brief Candidate Review Packet Phase 6

Date: 2026-09-02
Repository: `C:\Users\user\DxLab-master-live`
Starting branch: `weos/editorial-consolidation`
Starting HEAD: `4551215198a17a623732b9ef54ef7a2dfc1d98f6`

## Purpose

Expose the Phase 1-5 Editorial Brief candidate lifecycle in the canonical
Teaching workspace while preserving artifact separation between AI candidate,
governed Brief, governed Brief review, scaffold readiness, and downstream
authority.

## Scope

Included: bounded backend workspace candidate projection, dashboard API types,
candidate packet view model, canonical Editorial Brief board rendering, central
candidate actions, review queue/deep-link integration, and focused dashboard
plus backend read-model tests.

Excluded: backend lifecycle redesign, governed Brief approval redesign,
scaffold readiness changes, Teaching Rule generation eligibility changes, Graph
authority, publication behavior, Phase 7 compatibility cleanup, and push.

## Baseline Audit

- Default Teaching -> Editorial Brief board is
  `analytics-dashboard/src/features/editorial/workspace/boards/EditorialBriefBoard.tsx`
  reached through `TeachingWorkflow` and `WorkspacePageShell`.
- Legacy `ObjectivesTab` remains behind `workspaceShell=legacy`; it is not the
  default canonical workflow path.
- Full workspace read model currently embeds education candidates and clinical
  case drafts, but not Editorial Brief candidates.
- Existing Work Packet-style UI is view-model based, not a Prisma `WorkPacket`
  model.
- Centralized actions run through `WORKSPACE_ACTION_REGISTRY`,
  `workspaceActionRunner`, domain action executors, and
  `workspaceReviewActionPolicy`.
- Review Queue deep links use `workflow`, `board`, `packet`, and `packetId`
  params; Editorial Brief candidate is not yet a supported packet type.
- Backend `getScaffoldReadiness()` remains the scaffold readiness authority.

## Progress

- [x] Verify branch, clean worktree and starting SHA.
- [x] Audit canonical workspace, action, queue, API, and backend read-model paths.
- [x] Add bounded backend workspace candidate projection.
- [x] Add dashboard candidate API types and endpoints.
- [x] Add candidate packet view model and fixtures.
- [x] Render canonical governed Brief and AI candidate packet separation.
- [x] Register centralized candidate review/apply actions.
- [x] Integrate review queue and deep links.
- [x] Add Phase 6 dashboard/backend tests.
- [x] Run Phase 6 verification.
- [x] Commit Phase 6 and stop.

## Implementation Notes

- Backend full workspace now projects recent Editorial Brief candidates as a
  bounded inventory with review status, application status, stale/base-state
  analysis, validation findings, proposed Brief content, mimic identity
  proposals, provenance, decisions, commands, and exact source ids for
  recommended candidate actions.
- Dashboard API types and client methods now cover candidate list/detail,
  review decisions, and controlled apply endpoints from the existing Phase 5
  backend lifecycle.
- Canonical Teaching -> Editorial Brief board now renders governed Brief state
  separately from AI candidate packet state, including proposed content,
  quality findings, mimic identity-resolution boundaries, provenance, review
  history, and application history.
- Candidate Review Queue items and packet deep links now preserve exact
  candidate identity through `packet=editorialBriefCandidate&packetId=...`.
- Workspace action registry, policy, and runner now expose candidate accept,
  request changes, reject, and confirmation-gated apply actions. Review actions
  require a rationale before dispatch; apply still requires backend base-state
  checks and does not approve the governed Brief.
- No schema, migration, publication, scaffold readiness, Teaching Rule
  eligibility, Graph authority, case publication, or governed Brief approval
  semantics were changed.

## Verification

- `npm test` in `analytics-dashboard`: passed.
- `npm run build` in `analytics-dashboard`: passed.
- `npm test -- --runInBand src/modules/admin/diagnosis-editorial-workspace.service.spec.ts src/modules/admin/admin.controller.spec.ts src/modules/education/diagnosis-editorial-brief-candidate.service.spec.ts src/modules/education/diagnosis-editorial-brief.service.spec.ts` in `doctordle-backend`: passed, 4 suites / 105 tests.
- `npm run build` in `doctordle-backend`: passed.
- `npx.cmd prisma validate --schema prisma/schema.prisma` in
  `doctordle-backend`: sandboxed run hit Prisma engine network refusal
  (`ECONNREFUSED 127.0.0.1:9`); escalated retry passed.
- `npx.cmd prisma generate --schema prisma/schema.prisma` in
  `doctordle-backend`: sandboxed run hit Prisma engine network refusal
  (`ECONNREFUSED 127.0.0.1:9`); first escalated review timed out, second
  escalated retry passed.
- `git diff --check`: passed; Git reported CRLF normalization warnings only.

## Remaining Risks

Frontend access gating remains an affordance. Backend route permission and
application/base-state checks remain authoritative for candidate review and
application.
