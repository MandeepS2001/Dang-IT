# Capability registry and requirements traceability

Generated from `src/domain/capabilities.ts` by `scripts/gen-docs.mjs`. The same data is shown in the app at **/status**.

"Implemented" means the feature works in the device-local version and, where listed, has automated tests that were actually run. It does **not** mean production-ready, clinically reviewed or independently security-tested. See RELEASE_CHECKLIST.md.

| Status | Count |
|---|---|
| Implemented | 58 |
| Implemented — requires configuration | 2 |
| Requires external integration | 4 |
| Planned | 6 |
| Requires professional review | 3 |
| Unsupported | 2 |

| Spec § | Requirement | Status | Implementation | Tests | Notes |
|---|---|---|---|---|---|
| 3 | Brand identity: wordmark, symbol, favicon, PWA & Apple icons, splash | Implemented | src/components/brand.tsx, public/, scripts/generate-icons.mjs |  |  |
| 8, 83 | Per-person data isolation (device mode) | Implemented | src/data/local-db.ts (one IndexedDB database per profile) | scripts/e2e.mjs | Device separation only — not authenticated security. |
| 8, 82, 83 | Cloud accounts with server-enforced isolation (Supabase Auth + RLS) | Implemented — requires configuration | supabase/migrations/ | scripts/test-rls.mjs (policies tested on local Postgres with a stubbed auth.uid()) | The browser app has no Supabase adapter wired yet; it runs device-only. |
| 82 | Passkeys, Sign in with Apple/Google, MFA | Requires external integration |  |  | Provided by Supabase Auth once configured. Not shown in the UI until wired. |
| 84 | Private photo storage | Implemented | src/components/photo.ts (EXIF stripped by re-encode), IndexedDB blobs |  | Cloud bucket policies in migrations require configuration. |
| 85 | Content Security Policy, secure headers, same-origin API | Implemented | src/proxy.ts, next.config.ts, src/app/api/assistant/route.ts |  |  |
| 9, 10 | Goal-first progressive onboarding with conversational extraction + confirmation | Implemented | src/app/onboarding, src/domain/extraction.ts | tests/core.test.ts |  |
| 11, 14 | Dynamic user model with provenance; What DANG IT. knows | Implemented | src/app/knows, Fact records |  |  |
| 12, 13 | Deterministic recommendation & constraint engine (hard/conditional/soft/temporary/unknown) | Implemented | src/domain/compatibility.ts, programmes.ts, coach.ts | tests/safety-exercise.test.ts |  |
| 15 | Why this? explanations from actual inputs | Implemented | Why component; engine reasons |  |  |
| 16 | Navigation: sidebar, search, bottom nav, quick log, custom shortcuts | Implemented | src/components/shell.tsx, nav.ts |  |  |
| 17 | Today dashboard with customisable cards & presets | Implemented | src/app/page.tsx |  |  |
| 18 | Daily check-in with dynamic symptom questions | Implemented | src/app/check-in |  |  |
| 19 | Conquer Your Day | Implemented | src/app/conquer, src/components/priorities.tsx |  |  |
| 20 | Minimum Day | Implemented | src/app/conquer, settings.minimumDay |  |  |
| 21 | Next Best Action (never while driving) + available time | Implemented | src/domain/coach.ts | tests/core.test.ts |  |
| 22 | Readiness (not a clinical measure) | Implemented | src/domain/readiness.ts | tests/core.test.ts |  |
| 23 | Motivation engine with banned-phrase filter | Implemented | src/domain/coach.ts, safety.ts | tests/core.test.ts |  |
| 24 | Weight tracking (optional, hideable, averages, projection opt-in) | Implemented | src/app/progress | tests/core.test.ts |  |
| 25 | Body measurements with ratios | Implemented | src/app/progress |  |  |
| 26 | Private progress photos with comparison slider | Implemented | src/app/progress |  |  |
| 27, 28 | Nutrition tracking modes, allergy filtering, targets | Implemented | src/app/fuel, src/domain/foods.ts | tests/core.test.ts |  |
| 29 | Local food database (estimates, labelled) | Implemented | src/domain/foods.ts |  | Values are estimates, not verified. |
| 27, 29 | External food databases (Open Food Facts, FoodData Central, AFCD) | Requires external integration |  |  |  |
| 27 | Barcode scanning | Planned |  |  | Not shown in the UI. |
| 30 | Meal planner | Implemented | src/app/fuel/plan |  |  |
| 31 | On the Road mode | Implemented | src/app/fuel/plan |  |  |
| 32 | Groceries, pantry & food budget | Implemented | src/app/fuel/plan |  |  |
| 35, 37 | My Body & Movement with anatomical diagram, functional restrictions | Implemented | src/app/body, src/components/body-map.tsx |  |  |
| 36 | Condition support registry | Implemented | src/domain/conditions.ts |  |  |
| 38 | Exercise library with per-variant demand metadata | Implemented | src/domain/exercises.ts | tests/safety-exercise.test.ts |  |
| 38, 39, 68 | Professional review of exercise content | Requires professional review |  |  | All library entries are internal drafts (review status shown on every exercise). |
| 39 | Licensed exercise demonstration media | Requires external integration |  |  | No media is invented; the UI states when a visual is missing. |
| 40, 41 | Compatibility classifications, alternatives, swap with pain feedback | Implemented | src/domain/compatibility.ts, src/app/strong/workout | tests/safety-exercise.test.ts |  |
| 42 | Workout logging with autosave, recovery after refresh, rest timer | Implemented | src/app/strong/workout |  |  |
| 43 | Programme templates incl. return-to-training; low-energy session | Implemented | src/domain/programmes.ts |  |  |
| 44 | Strength progression & historical records (not used to prescribe) | Implemented | src/app/strong |  |  |
| 45, 46 | Activity, cardio, desk & driving movement breaks | Implemented | src/app/move |  | No automatic driving detection. |
| 47 | Physiotherapy programmes (clinician-entered, never auto-changed) | Implemented | src/app/recovery |  |  |
| 47 | Physio document extraction | Planned |  |  |  |
| 48 | Symptom logging with red-flag escalation | Implemented | src/components/symptom-form.tsx, src/domain/safety.ts | tests/core.test.ts |  |
| 48, 68 | Clinical review of safety guidance wording | Requires professional review |  |  |  |
| 49 | Sleep tracking, gradual bedtime shift, apnoea-awareness notes | Implemented | src/app/rest, src/domain/sleep.ts |  |  |
| 50–56 | Medical dashboard: conditions, meds (unit verification), labs, thyroid/asthma/reflux trackers | Implemented | src/app/health | tests/core.test.ts |  |
| 55 | Lab PDF extraction | Planned |  |  |  |
| 57 | Appointment prep printable summary | Implemented | src/app/health (Prep tab) |  |  |
| 58 | Mood & wellbeing with support guidance | Implemented | src/app/mind |  |  |
| 59 | Private journal with drafts | Implemented | src/app/journal |  |  |
| 60 | Habits with optional streaks and pauses | Implemented | src/app/habits |  |  |
| 61 | Non-scale victories | Implemented | src/app/progress |  |  |
| 62 | Goals & milestones | Implemented | src/app/goals |  |  |
| 63 | Calendar with recurrence and .ics export | Implemented | src/app/calendar |  |  |
| 64 | Life changed | Implemented | src/app/life-changed |  |  |
| 65 | Reports & relationships with sample size | Implemented | src/app/insights | tests/core.test.ts |  |
| 66 | Weekly & monthly reviews | Implemented | src/app/insights |  |  |
| 67 | Assistant — rule-based answers (no AI needed) | Implemented | src/domain/assistant.ts | tests/assistant.test.ts |  |
| 67, 89 | Assistant — optional AI provider with scoped context and output guard | Implemented — requires configuration | src/app/api/assistant/route.ts, src/domain/ai-guard.ts | tests/core.test.ts (guard) | Needs ANTHROPIC_API_KEY on the server. Not exercised against the live API in this build. |
| 69 | DANG Together sharing | Requires external integration | src/app/together, supabase/migrations (sharing_permissions) |  | Needs cloud accounts; disabled in device mode. |
| 70 | Hydration | Implemented | src/app/fuel |  |  |
| 71 | Calculators with formulas and limitations | Implemented | src/app/tools, src/domain/calculators.ts | tests/core.test.ts |  |
| 72 | Quick log | Implemented | src/components/quick-log.tsx |  |  |
| 73 | Lifestyle modes & no-numbers mode | Implemented | src/app/settings |  |  |
| 74 | Accessibility: contrast, text size, motion, keyboard, chart summaries | Implemented |  |  | Automated axe checks not yet run; manual review required (see docs/TESTING.md). |
| 76 | PWA manifest, icons, service worker (no private data cached) | Implemented | public/manifest.webmanifest, public/sw.js |  |  |
| 77 | Wearable / Apple Health direct sync | Unsupported |  |  | Not possible from a web app. Native iOS companion is the upgrade path. |
| 77, 91 | CSV import of weight, steps and sleep (preview, validation, duplicate skip, marked as imported) | Implemented | src/data/csv-import.ts, src/components/csv-import-card.tsx (Privacy centre) | tests/csv-import.test.ts, scripts/e2e.mjs |  |
| 80, 91 | Backup, restore, selective import with preview, CSV/JSON export | Implemented | src/app/privacy, src/data/bundle.ts | tests/bundle.test.ts |  |
| 86 | Application-layer encryption of local data | Planned |  |  | Device mode relies on OS/browser protection. |
| 87 | Privacy centre | Implemented | src/app/privacy |  |  |
| 88 | Administration area | Planned |  |  | Not needed in device mode; admins never browse private records by design. |
| 92 | Background push notifications | Unsupported |  |  | In-app reminders only in this version. |
| 93 | Multiple languages | Planned |  |  | Locale, time zone, units and region-specific emergency numbers are supported. |
| 96 | Isolated synthetic demo profile | Implemented | src/data/demo.ts |  |  |
| 6 | Founder profile via private import (never committed) | Implemented | private/ (gitignored), Privacy → Restore | scripts/check-bundle.mjs |  |
| 94, 106 | Legal, privacy and clinical review before public release | Requires professional review | docs/RELEASE_CHECKLIST.md |  |  |
