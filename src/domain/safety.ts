/**
 * Deterministic safety layer. Runs before — and independently of — any
 * recommendation, motivational message or AI output.
 *
 * IMPORTANT: Wording and red-flag lists here are drafted from widely published
 * public health guidance and MUST be reviewed by qualified clinicians before
 * public release (docs/CONTENT_REVIEW.md). They do not diagnose anything.
 */
import type { DoseUnit } from "./types";

export interface RegionSafetyInfo {
  region: string;
  name: string;
  emergency: string;
  poisons?: string;
  crisis?: { name: string; number: string }[];
  healthAdvice?: { name: string; number: string };
  verified: "public_source_unreviewed" | "unverified";
  coolChainNote?: string;
}

// Public emergency numbers. Status "public_source_unreviewed": taken from
// official public sources, awaiting formal content review.
export const REGION_SAFETY: Record<string, RegionSafetyInfo> = {
  AU: {
    region: "AU", name: "Australia", emergency: "000", poisons: "13 11 26",
    crisis: [{ name: "Lifeline", number: "13 11 14" }],
    healthAdvice: { name: "healthdirect", number: "1800 022 222" },
    verified: "public_source_unreviewed",
    coolChainNote: "Keep chilled food at or below 5°C. Don't leave perishable food in a hot vehicle.",
  },
  NZ: { region: "NZ", name: "New Zealand", emergency: "111", poisons: "0800 764 766", crisis: [{ name: "Need to talk?", number: "1737" }], healthAdvice: { name: "Healthline", number: "0800 611 116" }, verified: "public_source_unreviewed" },
  GB: { region: "GB", name: "United Kingdom", emergency: "999", crisis: [{ name: "Samaritans", number: "116 123" }], healthAdvice: { name: "NHS 111", number: "111" }, verified: "public_source_unreviewed" },
  US: { region: "US", name: "United States", emergency: "911", poisons: "1-800-222-1222", crisis: [{ name: "988 Suicide & Crisis Lifeline", number: "988" }], verified: "public_source_unreviewed" },
  CA: { region: "CA", name: "Canada", emergency: "911", crisis: [{ name: "9-8-8 Suicide Crisis Helpline", number: "988" }], verified: "public_source_unreviewed" },
  IE: { region: "IE", name: "Ireland", emergency: "112 or 999", verified: "public_source_unreviewed" },
};

export function safetyInfo(region: string): RegionSafetyInfo {
  return (
    REGION_SAFETY[region] ?? {
      region,
      name: region,
      emergency: "your local emergency number",
      verified: "unverified",
    }
  );
}

// ------------------------------------------------------------- red flags ----

export interface RedFlag {
  key: string;
  label: string;
  urgency: "emergency" | "urgent";
}

export const RED_FLAGS: RedFlag[] = [
  { key: "chest_pain", label: "Chest pain, pressure or tightness", urgency: "emergency" },
  { key: "severe_breathing", label: "Severe difficulty breathing", urgency: "emergency" },
  { key: "fainting", label: "Fainting or near-fainting", urgency: "emergency" },
  { key: "sudden_weakness", label: "Sudden weakness, facial drooping or trouble speaking", urgency: "emergency" },
  { key: "new_neuro", label: "Significant new numbness, tingling or loss of coordination", urgency: "urgent" },
  { key: "bladder_bowel", label: "New bladder or bowel problems with back pain", urgency: "emergency" },
  { key: "saddle_numbness", label: "Numbness around the groin, buttocks or inner thighs", urgency: "emergency" },
  { key: "asthma_not_relieved", label: "Asthma symptoms not relieved by your reliever as your action plan describes", urgency: "emergency" },
  { key: "sleepy_driving", label: "Dangerous sleepiness while driving", urgency: "urgent" },
];

export const RED_FLAG_BY_KEY: Record<string, RedFlag> = Object.fromEntries(RED_FLAGS.map((r) => [r.key, r]));

export interface SafetyAlert {
  level: "emergency" | "urgent" | "caution";
  title: string;
  body: string;
  actions: { label: string; tel?: string }[];
  stopExercise: boolean;
  suppressMotivation: boolean;
}

export function evaluateRedFlags(flags: string[], region: string): SafetyAlert | null {
  const hits = flags.map((f) => RED_FLAG_BY_KEY[f]).filter(Boolean);
  if (!hits.length) return null;
  const info = safetyInfo(region);
  const emergency = hits.some((h) => h.urgency === "emergency");
  const driving = hits.some((h) => h.key === "sleepy_driving");
  const actions: SafetyAlert["actions"] = [{ label: `Call ${info.emergency}`, tel: info.emergency.replace(/[^\d]/g, "") || undefined }];
  if (!emergency && info.healthAdvice) actions.push({ label: `${info.healthAdvice.name} ${info.healthAdvice.number}`, tel: info.healthAdvice.number.replace(/\s/g, "") });
  if (emergency) {
    return {
      level: "emergency",
      title: "Stop and get help now",
      body: `You reported: ${hits.map((h) => h.label.toLowerCase()).join("; ")}. Stop any activity. If symptoms are severe, sudden or worsening, call ${info.emergency} for emergency help. DANG IT. can't assess or diagnose this.`,
      actions,
      stopExercise: true,
      suppressMotivation: true,
    };
  }
  return {
    level: "urgent",
    title: driving ? "Please don't drive while this sleepy" : "Please get this checked promptly",
    body: driving
      ? "Dangerous sleepiness while driving is a safety risk to you and others. Please don't drive until you've spoken with a doctor."
      : `You reported: ${hits.map((h) => h.label.toLowerCase()).join("; ")}. Stop exercising and seek medical advice promptly. If it becomes severe or sudden, call ${info.emergency}.`,
    actions,
    stopExercise: true,
    suppressMotivation: true,
  };
}

// ------------------------------------------------------------ medications ---

export interface MedicationCheck {
  level: "ok" | "verify" | "warning";
  messages: string[];
  remindersAllowed: boolean;
}

const MCG_DRUGS = /(thyrox|levothyrox|eltroxin|oroxine|synthroid|euthyrox|liothyronine)/i;

/**
 * Checks a medication record for ambiguous or implausible units. It never
 * suggests a dose — it only asks the person to verify against their
 * prescription or packaging.
 */
export function checkMedication(m: { name: string; dose?: number; unit?: DoseUnit; verified: boolean }): MedicationCheck {
  const messages: string[] = [];
  let level: MedicationCheck["level"] = "ok";
  if (!m.dose || !m.unit) {
    messages.push("Dose or unit not recorded. Dose-specific reminders stay off until you confirm them from your prescription or packaging.");
    level = "verify";
  }
  if (MCG_DRUGS.test(m.name) && m.unit === "mg" && (m.dose ?? 0) >= 1) {
    messages.push(
      `Thyroid hormone tablets are usually labelled in micrograms (mcg or µg), not milligrams. ${m.dose} mg would be 1000 times ${m.dose} mcg. Please check the unit on your prescription or packaging.`,
    );
    level = "warning";
  }
  if (!m.verified) {
    messages.push("Not yet verified against your prescription, pharmacist or packaging.");
    if (level === "ok") level = "verify";
  }
  return { level, messages, remindersAllowed: m.verified && !!m.dose && !!m.unit && level !== "warning" };
}

export function possibleOverdoseGuidance(region: string): SafetyAlert {
  const info = safetyInfo(region);
  return {
    level: "emergency",
    title: "If you may have taken too much",
    body: info.poisons
      ? `Call the Poisons Information Centre on ${info.poisons} now for advice, even if you feel well. If you have collapsed, have trouble breathing, chest pain or a seizure, call ${info.emergency}.`
      : `Contact your local poisons information service or ${info.emergency} now, even if you feel well.`,
    actions: [
      ...(info.poisons ? [{ label: `Poisons Information ${info.poisons}`, tel: info.poisons.replace(/[^\d]/g, "") }] : []),
      { label: `Emergency ${info.emergency}`, tel: info.emergency.replace(/[^\d]/g, "") || undefined },
    ],
    stopExercise: true,
    suppressMotivation: true,
  };
}

export const MISSED_DOSE_GUIDANCE =
  "DANG IT. never advises taking an extra dose. For a missed dose, follow your prescription information or ask your pharmacist or doctor.";

// -------------------------------------------------------- language guard ----

/** Phrases DANG IT. must never say. Used to test all generated copy and AI output. */
export const BANNED_PHRASES = [
  "no excuses",
  "pain is weakness",
  "earn your food",
  "burn off",
  "don't be lazy",
  "falling behind",
  "failed your streak",
  "summer bodies",
  "cheat meal",
  "bad food",
  "clean eating",
  "guilt",
];

export function containsBannedLanguage(text: string): string[] {
  const t = text.toLowerCase();
  return BANNED_PHRASES.filter((p) => t.includes(p));
}

// --------------------------------------------------------- wellbeing ------

export function wellbeingSupportNeeded(recentMoods: number[]): boolean {
  // Persistently low self-reported mood over at least 7 check-ins in a 14-day window.
  if (recentMoods.length < 7) return false;
  const low = recentMoods.filter((m) => m <= 3).length;
  return low / recentMoods.length >= 0.7;
}
