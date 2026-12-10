/**
 * Health and fitness calculators. All results are estimates with their
 * formula, assumptions and limitations exposed to the UI.
 */

export interface Estimate<T = number> {
  value: T;
  formula: string;
  assumptions: string[];
  limitations: string[];
}

const round = (n: number, dp = 0) => {
  const f = 10 ** dp;
  return Math.round((n + Number.EPSILON) * f) / f;
};

export function bmi(kg: number, cm: number): Estimate {
  const m = cm / 100;
  return {
    value: round(kg / (m * m), 1),
    formula: "BMI = weight (kg) ÷ height (m)²",
    assumptions: ["Adult", "Measured height and weight"],
    limitations: [
      "BMI doesn't distinguish muscle from fat or show where fat is carried.",
      "It is a population screening number, not an assessment of an individual's health.",
    ],
  };
}

export function bmiBand(v: number): string {
  if (v < 18.5) return "below 18.5";
  if (v < 25) return "18.5–24.9";
  if (v < 30) return "25–29.9";
  if (v < 35) return "30–34.9";
  if (v < 40) return "35–39.9";
  return "40 or above";
}

/** Mifflin–St Jeor resting energy estimate. */
export function bmrMifflin(kg: number, cm: number, age: number, sex: "male" | "female" | "unspecified"): Estimate {
  const base = 10 * kg + 6.25 * cm - 5 * age;
  const s = sex === "male" ? 5 : sex === "female" ? -161 : -78; // midpoint when unspecified
  return {
    value: round(base + s),
    formula: `Mifflin–St Jeor: 10 × weight (kg) + 6.25 × height (cm) − 5 × age ${sex === "male" ? "+ 5" : sex === "female" ? "− 161" : "− 78 (midpoint; sex not specified)"}`,
    assumptions: ["Adult", "Resting conditions"],
    limitations: [
      "An estimate for groups of people; individuals can differ by several hundred kcal.",
      "Thyroid function, medications, body composition and health conditions can change actual needs.",
    ],
  };
}

export const ACTIVITY_MULTIPLIERS = [
  { key: "sedentary", label: "Mostly sitting or driving", value: 1.2 },
  { key: "light", label: "Lightly active (some walking, 1–3 sessions/week)", value: 1.3 },
  { key: "light_plus", label: "Light–moderate", value: 1.375 },
  { key: "moderate", label: "Moderately active (3–5 sessions/week)", value: 1.55 },
  { key: "very", label: "Very active / physical job", value: 1.725 },
] as const;

export function tdee(bmrValue: number, multiplier: number): Estimate {
  return {
    value: round(bmrValue * multiplier),
    formula: `Estimated maintenance = BMR × activity multiplier (${multiplier})`,
    assumptions: ["Activity multiplier chosen by you"],
    limitations: ["Activity multipliers are rough; watch your actual trend over several weeks rather than single days."],
  };
}

export function tdeeRange(bmrValue: number, lo: number, hi: number): [number, number] {
  return [round(bmrValue * lo), round(bmrValue * hi)];
}

/**
 * Suggest a calorie target from maintenance. Refuses (returns null) when a
 * deficit may be inappropriate. Never goes below a conservative floor.
 */
export function calorieTarget(
  maintenance: number,
  goal: "loss" | "gain" | "maintain",
  opts: { restrictionConcern?: boolean; clinicianDirected?: boolean; bmr?: number } = {},
): Estimate<number | null> {
  if (opts.restrictionConcern && goal === "loss") {
    return {
      value: null,
      formula: "Not calculated",
      assumptions: [],
      limitations: ["Calorie deficits are switched off because you told us restriction is a concern for you."],
    };
  }
  if (opts.clinicianDirected) {
    return { value: null, formula: "Your clinician's target takes precedence", assumptions: [], limitations: [] };
  }
  let target = maintenance;
  if (goal === "loss") target = maintenance - Math.min(500, maintenance * 0.2);
  if (goal === "gain") target = maintenance + 250;
  const floor = Math.max(opts.bmr ?? 0, 1500);
  const clamped = goal === "loss" ? Math.max(target, floor) : target;
  return {
    value: round(clamped / 50) * 50,
    formula:
      goal === "loss"
        ? "Maintenance − the smaller of 500 kcal or 20%, never below your estimated BMR or 1,500 kcal"
        : goal === "gain"
          ? "Maintenance + 250 kcal"
          : "Maintenance",
    assumptions: ["Maintenance estimate is approximate"],
    limitations: ["Adjust based on several weeks of trends, not daily changes.", "This is an estimate, not a medical prescription."],
  };
}

export function macroSplit(kcal: number, proteinG: number, fatPct = 0.29): { protein: number; fat: number; carbs: number } {
  const fat = round((kcal * fatPct) / 9);
  const carbs = Math.max(0, round((kcal - proteinG * 4 - fat * 9) / 4));
  return { protein: proteinG, fat, carbs };
}

export function waistToHeight(waistCm: number, heightCm: number): Estimate {
  return {
    value: round(waistCm / heightCm, 2),
    formula: "Waist (cm) ÷ height (cm)",
    assumptions: ["Waist measured consistently at the same site"],
    limitations: ["A screening ratio, not a diagnosis. Measurement site changes the result."],
  };
}

export function waistToHip(waistCm: number, hipCm: number): Estimate {
  return {
    value: round(waistCm / hipCm, 2),
    formula: "Waist (cm) ÷ hips (cm)",
    assumptions: ["Consistent measurement sites"],
    limitations: ["A screening ratio, not a diagnosis."],
  };
}

export function oneRepMax(kg: number, reps: number): Estimate & { brzycki: number | null } {
  const epley = reps === 1 ? kg : kg * (1 + reps / 30);
  const brzycki = reps < 37 ? (reps === 1 ? kg : kg * (36 / (37 - reps))) : null;
  return {
    value: round(epley, 1),
    brzycki: brzycki == null ? null : round(brzycki, 1),
    formula: "Epley: weight × (1 + reps ÷ 30). Brzycki: weight × 36 ÷ (37 − reps)",
    assumptions: ["Set taken close to failure with good technique"],
    limitations: ["Less accurate above ~10 reps.", "An estimate only — never test a true max while returning from injury or inactivity."],
  };
}

export function trainingVolume(sets: { kg?: number; reps?: number; done: boolean; kind?: string }[]): number {
  return round(
    sets.filter((s) => s.done && s.kind !== "warmup").reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0),
    1,
  );
}

export const kcalToKj = (kcal: number) => round(kcal * 4.184);
export const kjToKcal = (kj: number) => round(kj / 4.184);
export const kgToLb = (kg: number) => round(kg * 2.20462, 1);
export const lbToKg = (lb: number) => round(lb / 2.20462, 1);
export const cmToIn = (cm: number) => round(cm / 2.54, 1);
export const inToCm = (inch: number) => round(inch * 2.54, 1);
export const kmToMi = (km: number) => round(km / 1.609344, 2);
export const miToKm = (mi: number) => round(mi * 1.609344, 2);

export function pace(minutes: number, km: number): string {
  if (!km) return "—";
  const perKm = minutes / km;
  const m = Math.floor(perKm);
  const s = Math.round((perKm - m) * 60);
  return `${m}:${String(s).padStart(2, "0")} /km`;
}

export function percentChange(from: number, to: number): number {
  return round(((to - from) / from) * 100, 1);
}

export { round };
