# Known limitations

## Platform and storage

- **Device mode only.** All data lives in this browser's IndexedDB. There is no account, password, sync or recovery if the browser storage is cleared. Make backups.
- Profiles separate people on one device but are **not** protected from each other: anyone who can use the browser can open any profile.
- No application-layer encryption at rest, and no end-to-end encryption.
- Supabase schema and RLS are written and tested locally, but **the app does not use them yet**: auth, sync, signed-URL storage, MFA, passkeys, session revocation and account recovery are not implemented.

## Features shown as unavailable rather than faked

- **Together** (partner and family sharing): needs cloud accounts, and the page explains this.
- **Wearables and Apple Health**: a web app can't read HealthKit. CSV import for weight, steps and sleep is in the Privacy centre. Native companion app planned.
- **Barcode scanning and external food databases**: not built. The local food database has typical-value estimates only.
- **Background push notifications**: reminders only appear while the app is open.
- **Document and PDF extraction** for lab results and physio sheets: not built. Entry is manual and you can attach files.
- **Exercise demonstrations**: no licensed media yet. The app gives written instructions and says the visual is missing.
- **Driving detection**: not implemented, and the app doesn't claim it. During scheduled work hours, Next best action shows a reminder not to use the app while driving. It can't actually tell whether you're driving.

## AI

- The live AI path has never been tested against the provider.
- The rate limiter is in memory per server instance.

## Content

- Exercise, food, safety and condition content has had **no professional review** (see CONTENT_REVIEW.md).
- Only a few regions have verified-looking emergency information, and even those need checking against official sources.

## Internationalisation

- The UI is English only. Units, time zones, currency, locale formatting and regional emergency numbers are supported.

## Population

- Adults (18+) only. Onboarding asks you to confirm your age. Features for minors are disabled.
