# Content review status

**No health, exercise, nutrition or safety content in this repository has had professional review yet.** The app says so wherever the content appears.

| Content | Where | Current status | Needs review by |
|---|---|---|---|
| Exercise library: instructions, demand metadata, precautions and stop criteria | `src/domain/exercises.ts` | `internal_draft`. The source line on every exercise reads "Not yet professionally reviewed". | Physiotherapist or accredited exercise physiologist |
| Exercise media | none | **No media is included.** No URLs were invented. The detail screen says plainly that no visual is available. | Licensed or original recordings, reviewed |
| Food values | `src/domain/foods.ts` | `estimated`, labelled "typical-value estimate (not brand-verified)". Allergen certainty is "typical". | Dietitian, plus verified data sources (AFCD, FoodData Central, Open Food Facts) |
| Red-flag symptoms and escalation wording | `src/domain/safety.ts` | Conservative internal draft | Clinician (GP or emergency medicine) |
| Regional emergency numbers | `src/domain/safety.ts` | AU (000, Poisons 13 11 26, Lifeline 13 11 14) plus a few others. Unknown regions get generic guidance. | Check each region against official sources |
| Condition capability registry | `src/domain/conditions.ts` | Most conditions are *record only*, or need guidance from the person's clinician | Clinician |
| Readiness rules | `src/domain/readiness.ts` | Heuristic. Labelled as not a clinical measure. | Exercise physiologist |
| Calculators | `src/domain/calculators.ts` | Standard published formulas (Mifflin–St Jeor, Epley/Brzycki, BMI). Limitations are shown. | Dietitian (calorie targets) |
| Motivation messages and banned phrases | `src/domain/coach.ts`, `safety.ts` | Internal | Psychologist or behaviour-change specialist (optional) |

## Workflow (to put in place before beta)

1. Every content item already carries `source` and `review` fields. The next step is to add `reviewedBy`, `reviewedOn`, `version` and `population`.
2. A reviewer edits the content in a branch, records their decision, and moves the status to `professionally_reviewed` or `clinically_reviewed`.
3. The UI shows a "Reviewed" badge only when that status is set. **Nothing may be labelled reviewed without a real review record.**
4. Condition-specific recommendations stay switched off (`requires_review` in the capability registry) until their pathway has been reviewed.
