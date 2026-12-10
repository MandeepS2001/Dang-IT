# Architecture

## Overview

```
Browser (Next.js App Router, React 19, TypeScript, Tailwind v4)
 ├─ src/app/*            screens (one route per area: Today, Fuel, Strong, Health…)
 ├─ src/components/*     shell, design system (ui.tsx), charts, store, quick log
 ├─ src/domain/*         pure, framework-free logic — no I/O, fully unit-tested
 │    compatibility.ts   exercise compatibility engine (deterministic)
 │    safety.ts          red flags, regional emergency info, medication checks, banned language
 │    readiness.ts       readiness with reasons (not a clinical score)
 │    coach.ts           priorities, Next best action, motivation messages
 │    assistant.ts       rule-based assistant
 │    ai-guard.ts        post-generation checks on any AI output
 │    extraction.ts      conversational onboarding extraction (always confirmed)
 │    analytics.ts       rolling averages, correlation with sample sizes
 │    calculators.ts     BMI/BMR/TDEE/1RM/etc. with formula + limitations
 │    conditions.ts      supported-capabilities registry for conditions
 │    capabilities.ts    capability registry / traceability
 ├─ src/data/*           storage: IndexedDB repository, bundle import/export, demo data
 └─ public/sw.js         static-asset-only service worker

Server (Next.js route handlers)
 └─ /api/assistant       optional AI; key server-side only; returns 501 when unconfigured

Prepared, not wired
 └─ supabase/migrations  Postgres schema with forced RLS, sharing grants, private storage
```

## The recommendation pipeline (spec §12)

The layers are code, not prompts:

1. **User context.** The current profile's data comes from `useDerived()` and is never mixed with another profile's.
2. **Safety evaluation.** `evaluateRedFlags` and `checkMedication` run first. An active alert replaces motivational content and switches AI off.
3. **Candidate generation.** Candidates come from the reviewed-content libraries: exercises, food templates and habits.
4. **Compatibility filtering.** `evaluateBase` compares each exercise's own movement-demand profile against restrictions, clinician instructions, exclusions and pain feedback. It returns one of six statuses. *Insufficient information* is a real status, so missing data never counts as clearance.
5. **Lifestyle compatibility.** Equipment, environment, time, budget, cooking and storage access are checked.
6. **Readiness.** `assessReadiness` produces a level plus the reasons for it.
7. **Ranking.** Only recommendable statuses (`isRecommendable`) are ranked against goals. Ranking can never lift an excluded item.
8. **Explanation.** Each result carries the actual reasons that produced it, which *Why this?* displays.
9. **Feedback.** Exercise feedback and exclusions feed back into step 4.

Any AI output passes through `guardAIOutput` afterwards. That check removes excluded exercises and blocks dosing advice, diagnoses and restriction-override advice, whatever the model said.

## Data model

There are 40+ collections, defined in `src/data/collections.ts` with types in `src/domain/types.ts`. Every record carries `id`, `createdAt` and `updatedAt`. Most also carry `provenance` (explicit, confirmed, clinician, physio, temporary, pattern, unconfirmed or unknown) and an optional local date `on` (YYYY-MM-DD in the person's own time zone).

- Day grouping uses the profile's time zone (`src/domain/time.ts`). The app never assumes Australia/Melbourne.
- Unrecorded values are shown as *Not recorded*, never as zero. Medication with no log entry is *Not recorded*, not *Missed*.

## Architecture decisions

**ADR-1: Local-first device mode first.** The first version had to run with no backend credentials. Data lives in IndexedDB, in **one database per device profile** (`dangit-p-<id>`), so deleting a profile deletes its whole database. *Trade-off:* this is not authenticated security. The UI says so plainly wherever it matters.

**ADR-2: Store each record as a document in the cloud schema.** Each Postgres table stores `(user_id, id, on, data jsonb)`. That keeps the schema in step with the TypeScript types and lets one RLS template cover every table. A schema-parity unit test makes sure every collection has a table with forced RLS. *Trade-off:* there is less type enforcement at the database level, so server-side validation will be needed when the cloud adapter is built.

**ADR-3: Composite foreign keys.** Child references such as `medication_logs → medications` are `(user_id, medication_id) → (user_id, id)`. A row therefore can't point at another account's record, even when the ID is guessed.

**ADR-4: Deterministic safety, optional AI.** Safety and compatibility never call a model. The assistant works fully without one, and its rule-based answers are labelled as such.

**ADR-5: Data minimisation on the AI path.** The browser builds a context made only of the scopes the person has allowed and the question needs. The server wraps it as untrusted data and never logs content.

**ADR-6: Content Security Policy with a nonce on each request** in `src/proxy.ts`. `connect-src` allows `'self'`, plus the Supabase origin when it's configured.

**ADR-7: Private profiles are data, not code.** Personal profiles are import bundles kept in the gitignored `private/` folder. A canary scan of the build output (`npm run check:bundle`) catches leaks.

## Upgrade path to cloud mode

1. Add Supabase Auth: email and password, magic link, passkeys or OAuth where configured, plus MFA.
2. Implement a `SupabaseRepository` with the same interface as `LocalRepository` (`src/data/repository.ts`). Never send `user_id` from the client; the column defaults to `auth.uid()`.
3. Move photos and documents to the `private-media` bucket under `<uid>/…`, served through short-lived signed URLs.
4. Handle sync conflicts explicitly: compare `updatedAt` and never overwrite silently.
5. Re-run `test:rls` against the hosted project, then complete the release checklist.

Wearables need a native iOS companion app for HealthKit. CSV import is the web route.
