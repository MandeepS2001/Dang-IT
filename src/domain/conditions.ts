/**
 * Supported-capabilities registry for health conditions.
 *
 * Every condition can be RECORDED. Only some have reviewed general-wellness
 * content. Many require clinician-provided activity guidance before the app
 * will suggest anything condition-specific, and some are outside current
 * capabilities. Nothing here is clinically reviewed yet — see
 * docs/CONTENT_REVIEW.md. The levels are deliberately conservative.
 */
import type { Condition, SupportLevel } from "./types";

export interface ConditionCategory {
  key: string;
  label: string;
  level: SupportLevel;
  message: string;
  exerciseNote?: string;
  trackers?: string[];
}

export const CONDITION_CATEGORIES: ConditionCategory[] = [
  {
    key: "respiratory_asthma",
    label: "Asthma",
    level: "general_wellness",
    message: "Recorded. Exercise suggestions note your asthma action plan; DANG IT. never invents asthma medication instructions.",
    exerciseNote: "Follow your prescribed asthma action plan, keep your reliever accessible as directed, and warm up gradually.",
    trackers: ["asthma"],
  },
  { key: "respiratory_other", label: "Other respiratory condition", level: "clinician_guidance_required", message: "Activity suggestions need guidance from your clinician first." },
  { key: "cardiovascular", label: "Cardiovascular condition", level: "clinician_guidance_required", message: "Activity suggestions need guidance from your clinician first." },
  { key: "endocrine_thyroid", label: "Thyroid condition", level: "record_only", message: "Recorded for organisation and appointment preparation. DANG IT. does not interpret thyroid results or medication.", trackers: ["thyroid"] },
  { key: "endocrine_diabetes", label: "Diabetes", level: "clinician_guidance_required", message: "Exercise and nutrition suggestions need guidance from your diabetes care team first." },
  { key: "metabolic", label: "Metabolic condition", level: "record_only", message: "Recorded. No condition-specific advice is given." },
  { key: "musculoskeletal", label: "Musculoskeletal injury", level: "general_wellness", message: "Use My Body & Movement to describe what you can and can't do comfortably." },
  { key: "arthritis", label: "Arthritis", level: "general_wellness", message: "Use My Body & Movement to describe what you can and can't do comfortably." },
  { key: "chronic_pain", label: "Chronic pain", level: "clinician_guidance_required", message: "Activity suggestions need guidance from your clinician first." },
  { key: "neurological", label: "Neurological condition", level: "clinician_guidance_required", message: "Activity suggestions need guidance from your clinician first." },
  { key: "reduced_mobility", label: "Reduced mobility", level: "general_wellness", message: "Describe your movement abilities in My Body & Movement." },
  { key: "surgery", label: "Recent surgery", level: "clinician_guidance_required", message: "Follow your surgical team's activity instructions; record them as restrictions." },
  { key: "pregnancy", label: "Pregnancy", level: "outside_capabilities", message: "Pregnancy-specific exercise guidance is outside current capabilities. Please follow your maternity care team." },
  { key: "postpartum", label: "Postpartum recovery", level: "outside_capabilities", message: "Postpartum exercise guidance is outside current capabilities. Please follow your care team." },
  { key: "pelvic_floor", label: "Pelvic floor concern", level: "clinician_guidance_required", message: "Activity suggestions need guidance from a pelvic health physiotherapist." },
  { key: "fatigue", label: "Persistent fatigue", level: "general_wellness", message: "Readiness and Minimum Day adapt to your energy. Persistent fatigue is worth discussing with your GP." },
  { key: "digestive_reflux", label: "Reflux / digestive", level: "record_only", message: "Recorded. You can track possible triggers; patterns are never treated as proof.", trackers: ["reflux"] },
  { key: "mental_wellbeing", label: "Mental wellbeing concern", level: "record_only", message: "Recorded privately. DANG IT. is not a replacement for mental health care." },
  { key: "eating_concern", label: "Eating or restriction concern", level: "outside_capabilities", message: "Calorie deficits and weight-loss targets are switched off. Please consider support from a health professional." },
  { key: "sensory", label: "Sensory impairment", level: "general_wellness", message: "Adjust accessibility settings to suit you." },
  { key: "sleep", label: "Sleep concern", level: "record_only", message: "Recorded. Sleep observations can be prepared for your GP." },
  { key: "other", label: "Other / not listed", level: "outside_capabilities", message: "DANG IT. doesn't have verified information for this. You can record guidance from your healthcare professional and DANG IT. will help you organise and track it." },
];

export const CATEGORY_BY_KEY: Record<string, ConditionCategory> = Object.fromEntries(CONDITION_CATEGORIES.map((c) => [c.key, c]));

export function conditionSupport(c: Pick<Condition, "category" | "name">): ConditionCategory {
  return CATEGORY_BY_KEY[c.category] ?? CATEGORY_BY_KEY.other;
}

export const UNSUPPORTED_MESSAGE =
  "I don't have enough verified information to recommend this confidently. You can record guidance from your healthcare professional, and I can help you organise and track it.";
