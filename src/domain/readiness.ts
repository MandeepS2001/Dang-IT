/**
 * Daily readiness. A self-reported, explainable guide — NOT a clinical
 * measurement and NOT medical clearance. It never rewards exercising when
 * unwell and never penalises rest.
 */
import type { CheckIn, SleepEntry } from "./types";
import { RED_FLAG_BY_KEY } from "./safety";

export type ReadinessLevel = "continue" | "lighter" | "recovery" | "minimum_day" | "rest" | "seek_guidance" | "urgent" | "unknown";

export const READINESS_LABEL: Record<ReadinessLevel, string> = {
  continue: "Continue with your plan",
  lighter: "Consider a lighter session",
  recovery: "A recovery-focused day",
  minimum_day: "Minimum Day might help",
  rest: "Rest today",
  seek_guidance: "Consider professional guidance",
  urgent: "Stop and seek urgent assessment",
  unknown: "Not enough information today",
};

export interface Readiness {
  level: ReadinessLevel;
  reasons: string[];
  disclaimer: string;
}

export const READINESS_DISCLAIMER =
  "A self-reported guide based on your check-in. It's not a clinical measurement and doesn't give medical clearance.";

export function assessReadiness(input: {
  checkin?: CheckIn;
  lastSleep?: SleepEntry;
  recentHardSessions?: number; // in last 48h
  activeRedFlags?: string[];
}): Readiness {
  const { checkin: c, lastSleep: s } = input;
  const reasons: string[] = [];
  const flags = input.activeRedFlags ?? [];
  if (flags.length) {
    return {
      level: "urgent",
      reasons: flags.map((f) => `You reported: ${RED_FLAG_BY_KEY[f]?.label.toLowerCase() ?? f}.`),
      disclaimer: READINESS_DISCLAIMER,
    };
  }
  if (!c && !s) return { level: "unknown", reasons: ["No check-in or sleep recorded today. That's okay — a quick check-in helps tailor suggestions."], disclaimer: READINESS_DISCLAIMER };

  let score = 0; // higher = more strain
  if (c?.unwell) {
    reasons.push("You said you're feeling unwell — rest is the priority.");
    return { level: "rest", reasons, disclaimer: READINESS_DISCLAIMER };
  }
  if (c?.discomfort != null && c.discomfort >= 7) {
    reasons.push(`Discomfort is ${c.discomfort}/10${c.discomfortRegion ? ` (${c.discomfortRegion})` : ""}. Avoid activity that aggravates it; consider getting it assessed if it's new or worsening.`);
    return { level: "seek_guidance", reasons, disclaimer: READINESS_DISCLAIMER };
  }
  const sleepMins = s?.durationMinutes;
  if (sleepMins != null && sleepMins < 300) {
    score += 2;
    reasons.push(`About ${Math.round(sleepMins / 6) / 10} hours of sleep last night.`);
  } else if (sleepMins != null && sleepMins < 390) {
    score += 1;
    reasons.push(`A bit less sleep than ideal (${Math.round(sleepMins / 6) / 10} h).`);
  }
  const sq = c?.sleepQuality ?? s?.quality;
  if (sq != null && sq <= 2) {
    score += 1;
    reasons.push("Sleep quality was low.");
  }
  const pe = c?.physicalEnergy;
  if (pe != null && pe <= 3) {
    score += 2;
    reasons.push(`Physical energy ${pe}/10.`);
  } else if (pe != null && pe <= 5) {
    score += 1;
    reasons.push(`Physical energy ${pe}/10.`);
  }
  if (c?.mentalEnergy != null && c.mentalEnergy <= 3) {
    score += 1;
    reasons.push(`Mental energy ${c.mentalEnergy}/10.`);
  }
  if (c?.stress != null && c.stress >= 8) {
    score += 1;
    reasons.push(`Stress ${c.stress}/10.`);
  }
  if (c?.soreness != null && c.soreness >= 7) {
    score += 2;
    reasons.push(`Muscle soreness ${c.soreness}/10.`);
  }
  if (c?.discomfort != null && c.discomfort >= 4) {
    score += 2;
    reasons.push(`Discomfort ${c.discomfort}/10 — choose movements that don't aggravate it.`);
  }
  if ((input.recentHardSessions ?? 0) >= 2) {
    score += 1;
    reasons.push("Two or more sessions in the last 48 hours.");
  }
  if (c?.symptomFlags?.length) {
    score += 2;
    reasons.push("You noted condition-related symptoms today. Follow any plan your clinician gave you.");
  }
  if (c?.availableMinutes != null && c.availableMinutes < 15) reasons.push(`Only about ${c.availableMinutes} minutes available.`);

  let level: ReadinessLevel = "continue";
  if (score >= 6) level = "minimum_day";
  else if (score >= 4) level = "recovery";
  else if (score >= 2) level = "lighter";
  if (!reasons.length) reasons.push("Nothing in today's check-in suggests changing your plan.");
  return { level, reasons, disclaimer: READINESS_DISCLAIMER };
}
