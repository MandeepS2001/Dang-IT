/**
 * Capability registry and requirements traceability.
 *
 * One entry per major requirement of the master specification. `spec` is the
 * section number, `where` points at the implementation, `tests` at automated
 * coverage (only tests that exist and were run). This file has no imports so
 * scripts/gen-docs.mjs can read it with Node's type stripping.
 */
export type CapabilityStatus =
  | "implemented"
  | "requires_configuration"
  | "in_development"
  | "requires_review"
  | "requires_integration"
  | "planned"
  | "unsupported";

export const STATUS_TEXT: Record<CapabilityStatus, string> = {
  implemented: "Implemented",
  requires_configuration: "Implemented — requires configuration",
  in_development: "In development",
  requires_review: "Requires professional review",
  requires_integration: "Requires external integration",
  planned: "Planned",
  unsupported: "Unsupported",
};

export interface Capability {
  spec: string;
  name: string;
  status: CapabilityStatus;
  where?: string;
  tests?: string;
  note?: string;
}

export const CAPABILITIES: Capability[] = [
  // Foundation
  { spec: "3", name: "Brand identity: wordmark, symbol, favicon, PWA & Apple icons, splash", status: "implemented", where: "src/components/brand.tsx, public/, scripts/generate-icons.mjs" },
  { spec: "8, 83", name: "Per-person data isolation (device mode)", status: "implemented", where: "src/data/local-db.ts (one IndexedDB database per profile)", tests: "scripts/e2e.mjs", note: "Device separation only — not authenticated security." },
  { spec: "8, 82, 83", name: "Cloud accounts with server-enforced isolation (Supabase Auth + RLS)", status: "requires_configuration", where: "supabase/migrations/", tests: "scripts/test-rls.mjs (policies tested on local Postgres with a stubbed auth.uid())", note: "The browser app has no Supabase adapter wired yet; it runs device-only." },
  { spec: "82", name: "Passkeys, Sign in with Apple/Google, MFA", status: "requires_integration", note: "Provided by Supabase Auth once configured. Not shown in the UI until wired." },
  { spec: "84", name: "Private photo storage", status: "implemented", where: "src/components/photo.ts (EXIF stripped by re-encode), IndexedDB blobs", note: "Cloud bucket policies in migrations require configuration." },
  { spec: "85", name: "Content Security Policy, secure headers, same-origin API", status: "implemented", where: "src/proxy.ts, next.config.ts, src/app/api/assistant/route.ts" },
  { spec: "9, 10", name: "Goal-first progressive onboarding with conversational extraction + confirmation", status: "implemented", where: "src/app/onboarding, src/domain/extraction.ts", tests: "tests/core.test.ts" },
  { spec: "11, 14", name: "Dynamic user model with provenance; What DANG IT. knows", status: "implemented", where: "src/app/knows, Fact records" },
  { spec: "12, 13", name: "Deterministic recommendation & constraint engine (hard/conditional/soft/temporary/unknown)", status: "implemented", where: "src/domain/compatibility.ts, programmes.ts, coach.ts", tests: "tests/safety-exercise.test.ts" },
  { spec: "15", name: "Why this? explanations from actual inputs", status: "implemented", where: "Why component; engine reasons" },
  { spec: "16", name: "Navigation: sidebar, search, bottom nav, quick log, custom shortcuts", status: "implemented", where: "src/components/shell.tsx, nav.ts" },
  { spec: "17", name: "Today dashboard with customisable cards & presets", status: "implemented", where: "src/app/page.tsx" },
  { spec: "18", name: "Daily check-in with dynamic symptom questions", status: "implemented", where: "src/app/check-in" },
  { spec: "19", name: "Conquer Your Day", status: "implemented", where: "src/app/conquer, src/components/priorities.tsx" },
  { spec: "20", name: "Minimum Day", status: "implemented", where: "src/app/conquer, settings.minimumDay" },
  { spec: "21", name: "Next Best Action (never while driving) + available time", status: "implemented", where: "src/domain/coach.ts", tests: "tests/core.test.ts" },
  { spec: "22", name: "Readiness (not a clinical measure)", status: "implemented", where: "src/domain/readiness.ts", tests: "tests/core.test.ts" },
  { spec: "23", name: "Motivation engine with banned-phrase filter", status: "implemented", where: "src/domain/coach.ts, safety.ts", tests: "tests/core.test.ts" },
  { spec: "24", name: "Weight tracking (optional, hideable, averages, projection opt-in)", status: "implemented", where: "src/app/progress", tests: "tests/core.test.ts" },
  { spec: "25", name: "Body measurements with ratios", status: "implemented", where: "src/app/progress" },
  { spec: "26", name: "Private progress photos with comparison slider", status: "implemented", where: "src/app/progress" },
  { spec: "27, 28", name: "Nutrition tracking modes, allergy filtering, targets", status: "implemented", where: "src/app/fuel, src/domain/foods.ts", tests: "tests/core.test.ts" },
  { spec: "29", name: "Local food database (estimates, labelled)", status: "implemented", where: "src/domain/foods.ts", note: "Values are estimates, not verified." },
  { spec: "27, 29", name: "External food databases (Open Food Facts, FoodData Central, AFCD)", status: "requires_integration" },
  { spec: "27", name: "Barcode scanning", status: "planned", note: "Not shown in the UI." },
  { spec: "30", name: "Meal planner", status: "implemented", where: "src/app/fuel/plan" },
  { spec: "31", name: "On the Road mode", status: "implemented", where: "src/app/fuel/plan" },
  { spec: "32", name: "Groceries, pantry & food budget", status: "implemented", where: "src/app/fuel/plan" },
  { spec: "35, 37", name: "My Body & Movement with anatomical diagram, functional restrictions", status: "implemented", where: "src/app/body, src/components/body-map.tsx" },
  { spec: "36", name: "Condition support registry", status: "implemented", where: "src/domain/conditions.ts" },
  { spec: "38", name: "Exercise library with per-variant demand metadata", status: "implemented", where: "src/domain/exercises.ts", tests: "tests/safety-exercise.test.ts" },
  { spec: "38, 39, 68", name: "Professional review of exercise content", status: "requires_review", note: "All library entries are internal drafts (review status shown on every exercise)." },
  { spec: "39", name: "Licensed exercise demonstration media", status: "requires_integration", note: "No media is invented; the UI states when a visual is missing." },
  { spec: "40, 41", name: "Compatibility classifications, alternatives, swap with pain feedback", status: "implemented", where: "src/domain/compatibility.ts, src/app/strong/workout", tests: "tests/safety-exercise.test.ts" },
  { spec: "42", name: "Workout logging with autosave, recovery after refresh, rest timer", status: "implemented", where: "src/app/strong/workout" },
  { spec: "43", name: "Programme templates incl. return-to-training; low-energy session", status: "implemented", where: "src/domain/programmes.ts" },
  { spec: "44", name: "Strength progression & historical records (not used to prescribe)", status: "implemented", where: "src/app/strong" },
  { spec: "45, 46", name: "Activity, cardio, desk & driving movement breaks", status: "implemented", where: "src/app/move", note: "No automatic driving detection." },
  { spec: "47", name: "Physiotherapy programmes (clinician-entered, never auto-changed)", status: "implemented", where: "src/app/recovery" },
  { spec: "47", name: "Physio document extraction", status: "planned" },
  { spec: "48", name: "Symptom logging with red-flag escalation", status: "implemented", where: "src/components/symptom-form.tsx, src/domain/safety.ts", tests: "tests/core.test.ts" },
  { spec: "48, 68", name: "Clinical review of safety guidance wording", status: "requires_review" },
  { spec: "49", name: "Sleep tracking, gradual bedtime shift, apnoea-awareness notes", status: "implemented", where: "src/app/rest, src/domain/sleep.ts" },
  { spec: "50–56", name: "Medical dashboard: conditions, meds (unit verification), labs, thyroid/asthma/reflux trackers", status: "implemented", where: "src/app/health", tests: "tests/core.test.ts" },
  { spec: "55", name: "Lab PDF extraction", status: "planned" },
  { spec: "57", name: "Appointment prep printable summary", status: "implemented", where: "src/app/health (Prep tab)" },
  { spec: "58", name: "Mood & wellbeing with support guidance", status: "implemented", where: "src/app/mind" },
  { spec: "59", name: "Private journal with drafts", status: "implemented", where: "src/app/journal" },
  { spec: "60", name: "Habits with optional streaks and pauses", status: "implemented", where: "src/app/habits" },
  { spec: "61", name: "Non-scale victories", status: "implemented", where: "src/app/progress" },
  { spec: "62", name: "Goals & milestones", status: "implemented", where: "src/app/goals" },
  { spec: "63", name: "Calendar with recurrence and .ics export", status: "implemented", where: "src/app/calendar" },
  { spec: "64", name: "Life changed", status: "implemented", where: "src/app/life-changed" },
  { spec: "65", name: "Reports & relationships with sample size", status: "implemented", where: "src/app/insights", tests: "tests/core.test.ts" },
  { spec: "66", name: "Weekly & monthly reviews", status: "implemented", where: "src/app/insights" },
  { spec: "67", name: "Assistant — rule-based answers (no AI needed)", status: "implemented", where: "src/domain/assistant.ts", tests: "tests/assistant.test.ts" },
  { spec: "67, 89", name: "Assistant — optional AI provider with scoped context and output guard", status: "requires_configuration", where: "src/app/api/assistant/route.ts, src/domain/ai-guard.ts", tests: "tests/core.test.ts (guard)", note: "Needs ANTHROPIC_API_KEY on the server. Not exercised against the live API in this build." },
  { spec: "69", name: "DANG Together sharing", status: "requires_integration", where: "src/app/together, supabase/migrations (sharing_permissions)", note: "Needs cloud accounts; disabled in device mode." },
  { spec: "70", name: "Hydration", status: "implemented", where: "src/app/fuel" },
  { spec: "71", name: "Calculators with formulas and limitations", status: "implemented", where: "src/app/tools, src/domain/calculators.ts", tests: "tests/core.test.ts" },
  { spec: "72", name: "Quick log", status: "implemented", where: "src/components/quick-log.tsx" },
  { spec: "73", name: "Lifestyle modes & no-numbers mode", status: "implemented", where: "src/app/settings" },
  { spec: "74", name: "Accessibility: contrast, text size, motion, keyboard, chart summaries", status: "implemented", note: "Automated axe checks not yet run; manual review required (see docs/TESTING.md)." },
  { spec: "76", name: "PWA manifest, icons, service worker (no private data cached)", status: "implemented", where: "public/manifest.webmanifest, public/sw.js" },
  { spec: "77", name: "Wearable / Apple Health direct sync", status: "unsupported", note: "Not possible from a web app. Native iOS companion is the upgrade path." },
  { spec: "77, 91", name: "CSV import of weight, steps and sleep (preview, validation, duplicate skip, marked as imported)", status: "implemented", where: "src/data/csv-import.ts, src/components/csv-import-card.tsx (Privacy centre)", tests: "tests/csv-import.test.ts, scripts/e2e.mjs" },
  { spec: "80, 91", name: "Backup, restore, selective import with preview, CSV/JSON export", status: "implemented", where: "src/app/privacy, src/data/bundle.ts", tests: "tests/bundle.test.ts" },
  { spec: "86", name: "Application-layer encryption of local data", status: "planned", note: "Device mode relies on OS/browser protection." },
  { spec: "87", name: "Privacy centre", status: "implemented", where: "src/app/privacy" },
  { spec: "88", name: "Administration area", status: "planned", note: "Not needed in device mode; admins never browse private records by design." },
  { spec: "92", name: "Background push notifications", status: "unsupported", note: "In-app reminders only in this version." },
  { spec: "93", name: "Multiple languages", status: "planned", note: "Locale, time zone, units and region-specific emergency numbers are supported." },
  { spec: "96", name: "Isolated synthetic demo profile", status: "implemented", where: "src/data/demo.ts" },
  { spec: "6", name: "Founder profile via private import (never committed)", status: "implemented", where: "private/ (gitignored), Privacy → Restore", tests: "scripts/check-bundle.mjs" },
  { spec: "94, 106", name: "Legal, privacy and clinical review before public release", status: "requires_review", where: "docs/RELEASE_CHECKLIST.md" },
];
