# Privacy architecture

## Principles

DANG IT. keeps everything private by default. It only asks for what the features you chose need, and it explains why it's asking. It never sells data, builds advertising profiles or reuses one person's data to personalise another person's experience.

## What is collected and where it lives (device mode)

| Data | Collected when | Stored | Leaves the device? |
|---|---|---|---|
| Profile, goals, schedule, preferences | Onboarding or settings | IndexedDB, in this profile's database | No |
| Health, medications, labs, symptoms, injuries | Only if you record them | IndexedDB | No |
| Photos | Only if photos are on | IndexedDB, with EXIF removed | No |
| Journal and mood | Only if you write them | IndexedDB | No |
| An AI question plus the scopes you allowed | Only when AI is configured, switched on and used | Not stored by DANG IT. on the server | Yes. Sent to the configured AI provider for that one request |

There is no analytics, no advertising tracker and no session recording. The server keeps nothing personal.

## AI data flow

1. You switch AI on in the Privacy centre and pick scopes: goals, schedule, workouts, nutrition, activity, sleep, health, medication, injuries or journal. Photos can't be selected.
2. For each question, the browser works out which scopes are relevant. It sends only those you allowed, as short summaries rather than complete histories.
3. The assistant page shows what was sent and what was withheld, and the audit log records an `ai_request` event without the content.
4. AI is switched off automatically while a safety alert is active.
5. Turning a scope off takes effect from the next request. The provider's own retention terms apply to data already sent. Check them before you switch AI on.

## Export, backup and deletion

- Export any collection as CSV or JSON, or take a full backup. Photos are only included if you choose them, and exports warn you that they're sensitive.
- **Deleting a profile** permanently removes that profile's IndexedDB database on this device. Backups you downloaded earlier aren't affected, because DANG IT. can't reach them.
- **Cloud mode (future):** deleting an account removes all of its rows and storage objects. Cascade deletion is tested in `test:rls`. Provider backups will expire according to the provider's retention period, which must be documented before launch.

## Notifications

In this version, reminders only appear inside the app while it's open. Previews are private by default and don't show medical details.

## Encryption

- Device mode relies on the operating system's and browser's protection of browser storage. DANG IT. adds **no** encryption of its own, and **no** end-to-end encryption.
- The hosted app uses HTTPS. In cloud mode, data at rest would use Supabase's managed encryption. Check the provider's guarantees before launch.

## Before launch

- Legal and privacy review under the Australian Privacy Act and APPs, and health-records law where it applies
- A privacy notice, terms and informed-consent flows
- Data processing agreements with the hosting and AI providers
- Breach notification procedures under the NDB scheme
