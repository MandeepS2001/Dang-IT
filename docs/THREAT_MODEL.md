# Threat model

Scope: the current device-local version, plus the prepared cloud schema. Method: STRIDE-style review of assets, trust boundaries and data flows. This is a development threat model, **not** an independent security assessment.

## Assets (most sensitive first)

1. Medical records: conditions, medications, lab results, injuries, symptoms and documents
2. Private progress photographs
3. Journal and mood entries
4. Weight, measurements and nutrition
5. Routines, schedule and location label (these could reveal when someone is home)
6. Any AI provider API key (server-side)

## Trust boundaries

| Boundary | Crosses it | Notes |
|---|---|---|
| Browser profile ↔ other browser profiles on the same device | IndexedDB databases | Separation only. No authentication between people. |
| Browser ↔ DANG IT. server | static assets, `/api/assistant` | Same-origin check, rate limit and body cap on the API |
| Server ↔ AI provider | minimised, consented context | Only when the person has turned AI on and allowed scopes |
| Imported files ↔ app | backups, CSV, private profile bundles | Treated as untrusted input |
| Browser ↔ Supabase (future) | rows and storage objects | Forced RLS. The service-role key is never in the client. |

## Threats and mitigations

| Threat | Mitigation | Status |
|---|---|---|
| Another person on the same device reads my data | Separate database per profile. Lock & switch clears all data from memory and the DOM. The welcome screen warns about shared devices. | Partly mitigated. Anyone with access to the browser can open any profile. **Real accounts need cloud auth.** |
| Leftover private data after switching profile | State is reset before the next profile opens. The e2e test checks the DOM has no leftover text. | Tested (e2e) |
| Service worker caches private responses | The worker caches only `/_next/static`, icons and the manifest. It never caches HTML or `/api/`. | Tested (e2e checks for no `/api/` entries) |
| Cross-account reads or writes in the cloud | Forced RLS with a rule for each operation. `user_id` defaults to `auth.uid()`. Composite foreign keys. Anonymous access revoked. | Tested on local Postgres (`test:rls`, 27 checks). Not yet tested on hosted Supabase. |
| IDOR or guessed IDs | Primary key is `(user_id, id)` and RLS applies on every request | Tested (`test:rls`) |
| Sharing kept after revoke | `has_share()` checks active grants on every read. A user can't grant to themselves. | Tested (`test:rls`) |
| XSS | React escaping, no `dangerouslySetInnerHTML` with user data, nonce-based CSP, `object-src 'none'`, `frame-ancestors 'none'` | Implemented |
| Malicious import file | Size limits, a cap on records per collection, ID pattern checks, prototype-pollution-safe cleaning, owner fields removed, preview before writing | Unit-tested (`tests/bundle.test.ts`) |
| Prompt injection through stored or uploaded content | Context wrapped as untrusted data, a fixed system prompt, and fixed checks on the output. AI can't call tools or take actions. | Implemented and unit-tested (guard). The live model was not tested. |
| AI key exposure | Key only in a server env var with no `NEXT_PUBLIC_` prefix. The bundle scan checks for `sk-ant-` and service-role strings. | Tested (`check:bundle`) |
| Abuse of the AI endpoint | Same-origin check, 10 requests a minute per IP (in memory, per instance), 48 KB body cap, 1000-character question | Implemented. Needs a shared rate limiter for multi-instance production. |
| Sensitive data in logs or analytics | No analytics or trackers. The AI route never logs content. Notification previews are private by default. | Implemented |
| Photo metadata leaks location | Images are re-encoded through a canvas, which drops EXIF | Implemented |
| Founder or personal data in the public repo or bundle | Personal profiles live in the gitignored `private/` folder. The canary scan of the build output and a git history check were run. | Tested (`check:bundle`) |
| Data loss | Every change is saved straight to IndexedDB. Workouts recover after a refresh. Backup and restore are built in. Storage can still be cleared by the browser or the person. | Partly mitigated. See the limitations doc. |
| Dangerous health advice | Fixed safety layer, compatibility engine, banned-language check, red-flag escalation and a condition capability registry | Unit-tested. **Needs professional review.** |

## Residual risks (must be addressed before beta with real users)

- There is no authentication in device mode.
- Real accounts, MFA, session management and server-side validation depend on the cloud adapter, which hasn't been built.
- The in-memory rate limiter isn't shared across server instances.
- No independent penetration test has been done, and OWASP ASVS L2 has not been verified.
- Safety thresholds and escalation wording haven't had clinical review.
