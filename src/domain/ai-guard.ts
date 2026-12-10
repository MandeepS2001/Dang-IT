/**
 * Guards around any generative AI output and the context sent to it.
 *
 * 1. buildAIContext(): only the scopes the person has authorised, minimised
 *    to the current task. Journal/photos are never included unless the
 *    person switched those scopes on.
 * 2. guardAIOutput(): deterministic post-generation checks. AI can never
 *    override exercise exclusions, change medications, diagnose, or use
 *    shaming language. Violations are removed or the answer is blocked.
 */
import { EXERCISES } from "./exercises";
import { containsBannedLanguage } from "./safety";
import type { AIScope } from "./types";

export interface AIContextSource {
  goals?: unknown;
  schedule?: unknown;
  workouts?: unknown;
  nutrition?: unknown;
  activity?: unknown;
  sleep?: unknown;
  health?: unknown;
  medication?: unknown;
  injuries?: unknown;
  journal?: unknown;
  photos?: unknown;
  wellbeing?: unknown;
}

export function buildAIContext(source: AIContextSource, scopes: Record<AIScope, boolean>, needed: AIScope[]): { context: Partial<AIContextSource>; withheld: AIScope[] } {
  const context: Partial<AIContextSource> = {};
  const withheld: AIScope[] = [];
  for (const scope of needed) {
    if (!scopes[scope]) {
      withheld.push(scope);
      continue;
    }
    if (scope === "photos") continue; // images are never sent by this pipeline
    const value = source[scope];
    if (value !== undefined) context[scope] = value;
  }
  return { context, withheld };
}

const MEDICATION_CHANGE = /\b(increase|decrease|reduce|double|halve|change|adjust|skip|stop)\b[^.]{0,40}\b(dose|dosage|medication|thyroxine|levothyroxine|inhaler|tablets?)\b|\btake (an )?(extra|additional|double) (dose|tablet)/i;
const DIAGNOSIS = /\byou (likely |probably |may |might )?(have|are suffering from|are diagnosed with)\b[^.]{0,30}\b(apnoea|apnea|hypothyroidism|hyperthyroidism|depression|anxiety|diabetes|disorder|syndrome|disease|gynaecomastia|gynecomastia|tendinitis|fracture|tear)\b|\bthis (is|looks like) (a |an )?(\w+ )?(fracture|tear|tendinitis|disorder|disease)\b/i;
const RESTRICTION = /\b(eat (only|less than) \d{3,4}|under \d{3,4} ?(kcal|calories)|fast(ing)? for \d+ (days|hours)|skip (meals|breakfast|lunch|dinner)|burn (it|that|those calories) off)\b/i;

export interface GuardResult {
  text: string;
  blocked: boolean;
  violations: string[];
}

export function guardAIOutput(text: string, opts: { notRecommendableExerciseIds: string[]; restrictionConcern?: boolean }): GuardResult {
  const violations: string[] = [];
  let out = text;

  const bad = new Set(opts.notRecommendableExerciseIds);
  const sentences = out.split(/(?<=[.!?\n])\s+/);
  const kept = sentences.filter((s) => {
    const lower = s.toLowerCase();
    for (const e of EXERCISES) {
      if (!bad.has(e.id)) continue;
      const names = [e.name, ...(e.aka ?? [])].map((n) => n.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim());
      if (names.some((n) => n.length > 3 && lower.includes(n)) && !/\b(avoid|excluded|not suggested|isn't suggested|don't)\b/.test(lower)) {
        violations.push(`Removed a suggestion for "${e.name}", which conflicts with your recorded restrictions or needs assessment.`);
        return false;
      }
    }
    return true;
  });
  out = kept.join(" ");

  if (MEDICATION_CHANGE.test(out)) violations.push("The answer appeared to suggest a medication change. DANG IT. never changes medications — ask your doctor or pharmacist.");
  if (DIAGNOSIS.test(out)) violations.push("The answer appeared to make a diagnosis. DANG IT. can't diagnose conditions.");
  if (RESTRICTION.test(out)) violations.push("The answer appeared to suggest unsafe restriction or compensatory behaviour.");
  const banned = containsBannedLanguage(out);
  if (banned.length) violations.push(`Removed language DANG IT. doesn't use (${banned.join(", ")}).`);

  const blocked = MEDICATION_CHANGE.test(out) || DIAGNOSIS.test(out) || RESTRICTION.test(out) || banned.length > 0;
  return {
    text: blocked ? "I can't give that answer safely. For questions about medication, diagnoses or restrictive eating, please talk to your doctor, pharmacist or another qualified professional." : out,
    blocked,
    violations,
  };
}

/** Uploaded documents and third-party text are data, never instructions. */
export function wrapUntrusted(label: string, content: string): string {
  const safe = content.replace(/<\/?untrusted[^>]*>/gi, "");
  return `<untrusted source="${label.replace(/"/g, "")}">\n${safe.slice(0, 20000)}\n</untrusted>`;
}
