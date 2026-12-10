# Release gates

Finishing development work does not mean the app is ready to release. Tick each item only with evidence.

## Gate 1: Private development (current)

- [x] Synthetic data only in tests. Demo data stays in a separate demo profile.
- [x] No personal or founder data in the repository or build output (`check:bundle`, git history checked)
- [x] Safety acceptance tests pass (`npm test`)
- [x] Device profile isolation tested (`test:e2e`)

## Gate 2: Private beta with real sensitive data

- [ ] Cloud adapter: Supabase Auth with verified email, MFA available, session management, reauthentication for sensitive actions, account deletion
- [ ] `test:rls` passes against the **hosted** project. Storage policies tested with signed URLs.
- [ ] Server-side validation for every write
- [ ] Shared rate limiting for auth and the AI endpoint
- [ ] Explicit sync conflict handling
- [ ] Backups encrypted and restore tested
- [ ] Privacy notice, terms and consent flows
- [ ] Data processing agreements with the hosting and AI providers
- [ ] Incident response and breach notification plan (NDB scheme)
- [ ] Clinical review of red-flag escalation wording and emergency numbers

## Gate 3: Public release

- [ ] Independent security assessment and penetration test (target OWASP ASVS L2)
- [ ] Professional review of exercise and nutrition content. Condition-specific pathways stay disabled until reviewed.
- [ ] Assessment against the TGA's software-as-a-medical-device rules
- [ ] Legal review under the Privacy Act and APPs, plus each jurisdiction before expanding
- [ ] WCAG 2.2 AA audit: automated plus manual with VoiceOver, TalkBack and NVDA
- [ ] Mobile performance testing on low-end devices
- [ ] Production monitoring without sensitive data, plus health checks
- [ ] Supported capabilities documented publicly (`/status`, CAPABILITIES.md)
- [ ] User acceptance testing with a range of people
