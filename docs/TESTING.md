# Testing

These are the suites that were actually run in the development container (Node 22, PostgreSQL 16, Chromium through Playwright) on 2026-12-10. Re-run them before relying on the results.

| Suite | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | Passes, no errors |
| Unit tests | `npm test` | **120 passed, 0 failed** (6 files) |
| Cross-account RLS | `npm run test:rls` | **27 passed, 0 failed** |
| Production build | `npm run build` | Succeeds |
| Bundle secret and canary scan | `npm run check:bundle` | **PASS**: 703 files, 6 secret patterns, private canaries checked |
| Browser end-to-end | `npm run test:e2e` | **18 passed, 0 failed** (run twice in a row) |

## Unit tests (`tests/`)

- `safety-exercise.test.ts` (22): the exercise safety acceptance tests from spec §100.
  - Wrist restriction: push-ups and all palm-supported moves excluded, alternatives checked one by one, grip-heavy moves need individual assessment, historical lifts don't override restrictions, pain feedback, exclusions survive programme regeneration, swaps never offer the same problem load, slots are left empty rather than filled with something incompatible.
  - Neck and back: no invented diagnosis, clinician restrictions respected, escalation.
  - Combined limitations.
  - Missing information is never treated as clearance, and nothing is ever labelled "safe".
  - Unsupported conditions.
  - The AI output check.
- `core.test.ts` (36): calculators, decimal handling, time zones and daylight saving, rolling averages, correlation thresholds, readiness, medication unit verification, overdose guidance, banned language, allergy filtering, extraction provenance, priorities.
- `assistant.test.ts` (7): the rule-based assistant using synthetic data only.
- `csv-import.test.ts` (5): date formats, pound conversion, range checks, duplicate skipping, steps and sleep validation.
- `bundle.test.ts` (6): import validation, duplicate detection, owner fields removed, size limits, CSV.
- `schema.test.ts` (44): every collection has a table with RLS that is enabled and forced, plus select and insert policies. There is no seed data, and the storage bucket is private.

## RLS tests (`scripts/test-rls.mjs`)

These run against a temporary local PostgreSQL 16 cluster, with Supabase's `auth.uid()` and roles stubbed. They cover:

- Account A can't select, update or delete Account B's rows, and the same the other way round.
- Inserts that impersonate another user are rejected.
- Cross-account foreign keys are rejected, and guessed IDs don't help.
- Anonymous users get nothing.
- Storage object policies.
- The audit log is append-only.
- Sharing: read-only access works when granted, stops when revoked, and a user can't grant to themselves.
- Deleting an account cascades.

**Not yet run against a hosted Supabase project.**

## End-to-end (`scripts/e2e.mjs`)

- Two profiles in one browser: neither can see the other's journal through the UI or search.
- Each profile has its own database.
- Data persists across a reload.
- No private text is left in the DOM after lock & switch.
- CSV import through the Privacy centre: preview, duplicate skip, and rows land only in the active profile.
- Deleting a profile removes its database.
- Mobile (390×844): no horizontal overflow on 7 screens, and the bottom navigation is present.
- The service worker never caches `/api/`.
- The AI endpoint returns 501 when no provider is configured.

This suite found two real problems, both now fixed. First, the test script could leave an old server running, which served a deleted build to the next run. Second, switching profiles briefly looked like an empty profile and pushed someone who had already finished onboarding back into it.

## Not done yet (do not assume coverage)

- Automated accessibility audit (axe) and manual screen reader testing
- Visual regression
- The live AI provider path (no key was available)
- Backup and restore round trip through the UI. The bundle logic is unit-tested.
- Offline behaviour beyond the service worker rules
- Load and performance testing
- ESLint: no ESLint config is set up yet
- Independent security testing and clinical safety validation. **Automated tests don't establish medical safety or complete security.**
