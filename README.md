# DANG IT.

**Feel good. Live better. Conquer your day.**

DANG IT. is a personal wellbeing app that adapts to the person using it. It covers health, fitness and lifestyle. It understands the person first, then suggests things, and it explains every suggestion. Safety checks are fixed rules in code and never depend on AI. It works without an AI provider.

> **Status: private development. Not production-ready.**
> This version stores data **only in the browser on the device you use**. Each person gets a separate local profile. That keeps people's data apart on one device, but it is **not** password-protected and it is **not** a secure multi-user account. Don't put real health information in it on a shared or public computer. The cloud database schema and row-level security policies exist and are tested, but the app doesn't use them yet. See [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) and [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

## What's in it

Every major requirement and its status is listed in [docs/CAPABILITIES.md](docs/CAPABILITIES.md), and also inside the app at `/status`. In short:

- **Today**: goal-aware dashboard, daily check-in, *Conquer your day* priorities, *Minimum Day*, *Next best action* (never suggests anything while you're driving) and readiness with reasons
- **Fuel**: optional nutrition with eight tracking modes, a local food database, allergy filtering, meal planner, *On the Road*, groceries, pantry and budget
- **Strong, Move and My Body & Movement**: an exercise library with movement-demand data for each variant, a compatibility engine that is independent of AI (six classifications, with *Why this?*), permanent exclusions, swapping, active workout logging with crash recovery, and strength analytics
- **Health, Recovery and Rest**: conditions, injuries, medications (doses are verified before any reminder), lab results (using the lab's own reference ranges only), physio programmes the app never changes, symptoms with red-flag escalation, sleep, and appointment summaries
- **Mind, Journal, Habits, Goals, Calendar, Progress**: weight, measurements and private photos are all optional and can be hidden
- **Insights and Assistant**: reports, relationships with sample sizes, weekly and monthly reviews, a built-in rule-based assistant, and an optional server-side AI that only gets the data you allow
- **Privacy centre**: backup and restore, per-collection export, AI permissions, privacy mode, profile deletion and an audit log

## Run it locally

Requirements: Node 20 or later (22 recommended).

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, create a profile and follow onboarding. To look around without entering anything real, choose **Explore with a synthetic demo profile**.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production build and server |
| `npm run typecheck` | TypeScript checks |
| `npm test` | Unit tests: domain, safety, assistant, bundle and schema parity |
| `npm run test:rls` | Builds a throwaway PostgreSQL 16 cluster and runs the cross-account row-level security tests (needs PostgreSQL 16 server binaries at `/usr/lib/postgresql/16/bin`, or set `PG_BIN`) |
| `npm run test:e2e` | Browser tests in Chromium against the production build (run `npm run build` first) |
| `npm run check:bundle` | Scans the build output for secrets and for private canary strings (run after build) |
| `npm run gen:schema` | Regenerates the Supabase migration from the collection list |
| `npm run gen:docs` | Regenerates docs/CAPABILITIES.md from the capability registry |
| `npm run icons` | Regenerates the PNG icons from the SVG symbol |

## Optional AI assistant

The assistant always answers from built-in rules first, and those answers are labelled **Built-in rules · not AI**. To add an optional AI layer:

1. Copy `.env.example` to `.env.local`.
2. Set `ANTHROPIC_API_KEY`. The key is only read on the server, in `src/app/api/assistant/route.ts`, and is never sent to the browser. Use a dedicated workspace with a spend limit.
3. In the app, open the **Privacy centre → AI permissions**, turn AI on and choose which kinds of data it may use. Journal entries and photos are never sent unless you allow them; photos can't be sent at all.

What the server-side AI path does:

- It checks the request comes from the same site.
- It limits each IP to 10 requests a minute.
- It caps the request body at 48 KB.
- It wraps your data as untrusted context.
- It runs a fixed check on the AI's answer that removes excluded exercises, dosing advice and diagnoses.
- It never logs the content of questions or answers.

It is switched off while a safety alert is active. **The live AI path hasn't been tested against the real API yet**, because no key was available during development.

## Deploy (Vercel)

1. Import the repository into Vercel. The framework (Next.js) is detected automatically.
2. Optionally add `ANTHROPIC_API_KEY` (and `DANGIT_AI_MODEL`) as **server** environment variables. Never prefix them with `NEXT_PUBLIC_`.
3. Deploy. Security headers are set in `next.config.ts`, and a Content-Security-Policy with a fresh nonce on each request is set in `src/proxy.ts`.

When deployed, data still lives in each visitor's own browser. Don't invite other people to store real health data until the cloud mode and the release gates in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) are done.

### Supabase (prepared, not wired)

`supabase/migrations/20261210000000_initial_schema.sql` creates:

- one table per collection, with forced row-level security and a rule for each operation
- sharing grants for *Together*, with composite foreign keys that stop records pointing across accounts
- an append-only security audit log
- a private `private-media` storage bucket with a folder for each user

Apply it with `supabase db push`, or paste it into the SQL editor. `npm run test:rls` checks both directions of account isolation, anonymous access, sharing grant and revoke, and account deletion. The app's cloud adapter (auth plus sync) isn't built yet. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Install as an app (PWA)

- **iPhone or iPad (Safari):** Share → *Add to Home Screen*.
- **Android (Chrome):** menu → *Install app*.
- **Desktop (Chrome or Edge):** the install icon in the address bar.

The service worker only caches static build files, never pages, API responses or personal data. Reminders only appear while the app is open; this version has no background push. Apple Health can't be read directly from a web app. Use **Privacy centre → Import from CSV** for weight, steps and sleep instead.

## Backup and restore

Go to **Privacy centre → Backup**. Photos are only included if you tick the box, and the backup warns you that it contains sensitive information. To restore, use **Privacy centre → Restore**, which shows a preview, checks the file, detects duplicates and lets you choose sections. Browser storage can be cleared by the browser or by you, so make backups regularly.

## Private personal profiles

Personal profiles are never committed. To load one, use **onboarding → Import private profile**, or **Privacy centre → Restore** with *Replace with file*. Keep such files in the gitignored `private/` folder. `.gitignore` also blocks `*.private.json` and `*.dangit-private.json`. If you list identifying strings in `private/canaries.txt`, one per line, `npm run check:bundle` fails the build when any of them appears in the output.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): structure, the recommendation engine, data model and architecture decisions
- [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md): assets, trust boundaries, threats and mitigations
- [docs/PRIVACY.md](docs/PRIVACY.md): what is collected, where it lives, AI data flow and deletion
- [docs/CONTENT_REVIEW.md](docs/CONTENT_REVIEW.md): status of health and exercise content and the review workflow
- [docs/TESTING.md](docs/TESTING.md): what is tested and the results that were actually run
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md)
- [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md)
- [docs/CAPABILITIES.md](docs/CAPABILITIES.md): capability registry and requirements traceability

DANG IT. supports wellbeing and helps you organise your health information. It doesn't diagnose, treat or replace doctors, physiotherapists, dietitians or mental health professionals. In an emergency in Australia call **000**.
