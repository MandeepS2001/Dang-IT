/**
 * Defaults for a brand-new account. Every new profile starts CLEAN — no
 * goals, conditions, targets or routines from any other person.
 */
import type { Profile, Settings, WeekSchedule } from "@/domain/types";

export function guessTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function guessRegion(locale: string): string {
  const m = locale.match(/-([A-Z]{2})$/);
  return m ? m[1] : "";
}

export const EMPTY_WEEK: WeekSchedule = {
  0: { working: false },
  1: { working: false },
  2: { working: false },
  3: { working: false },
  4: { working: false },
  5: { working: false },
  6: { working: false },
};

export function newProfile(id: string, now: string, preferredName = ""): Profile {
  const locale = typeof navigator !== "undefined" ? navigator.language || "en-AU" : "en-AU";
  const region = guessRegion(locale);
  const imperial = region === "US";
  return {
    id,
    createdAt: now,
    updatedAt: now,
    preferredName,
    timeZone: guessTimeZone(),
    locale,
    region,
    currency: region === "AU" ? "AUD" : region === "US" ? "USD" : region === "GB" ? "GBP" : region === "NZ" ? "NZD" : "EUR",
    units: { weight: imperial ? "lb" : "kg", length: imperial ? "in" : "cm", energy: "kcal", distance: imperial ? "mi" : "km", volume: imperial ? "floz" : "ml" },
    coachingStyle: "balanced",
    goals: [],
    healthDisclosure: "not_answered",
    workSchedule: structuredClone(EMPTY_WEEK),
    sleepSchedule: { stepMinutesPerWeek: 15 },
    equipment: [],
    environments: [],
    ageVerifiedAdult: false,
  };
}

export function newSettings(id: string, now: string): Settings {
  return {
    id,
    createdAt: now,
    updatedAt: now,
    theme: "dark",
    contrast: "standard",
    textScale: 1,
    reducedMotion: "system",
    accent: "lime",
    dashboard: [
      { key: "conquer", visible: true, size: "l" },
      { key: "next_action", visible: true, size: "m" },
      { key: "readiness", visible: true, size: "m" },
      { key: "checkin", visible: true, size: "m" },
      { key: "nutrition", visible: true, size: "m" },
      { key: "hydration", visible: true, size: "s" },
      { key: "sleep", visible: true, size: "s" },
      { key: "weight", visible: false, size: "s" },
      { key: "activity", visible: true, size: "s" },
      { key: "workout", visible: true, size: "m" },
      { key: "physio", visible: false, size: "m" },
      { key: "medications", visible: false, size: "m" },
      { key: "habits", visible: true, size: "m" },
      { key: "appointments", visible: false, size: "s" },
      { key: "mood", visible: true, size: "s" },
      { key: "victories", visible: true, size: "s" },
    ],
    shortcuts: ["/", "/fuel", "/strong", "/rest"],
    noNumbers: { weight: false, calories: false, bmi: true, streaks: false, photos: false },
    features: { weight: false, photos: false, nutrition: true, bmi: false, streaks: true, journal: true, physio: false, medical: true, costs: false, projection: false },
    minimumDay: { active: false, pauseReminders: true, actions: ["Take any prescribed medication as directed", "Eat a balanced meal", "Drink some water", "Rest", "Begin winding down earlier"] },
    modes: { travel: false, holiday: false, recovery: false, busy: false, maintenance: false, performance: false, onTheRoad: false },
    notifications: { enabled: false, quietStart: "22:00", quietEnd: "07:00", privatePreviews: true },
    ai: {
      enabled: false,
      scopes: { goals: false, schedule: false, workouts: false, nutrition: false, activity: false, sleep: false, health: false, medication: false, injuries: false, journal: false, photos: false, wellbeing: false },
    },
    privacyMode: false,
    blurPhotos: true,
    weekStartsOn: 1,
    hydrationQuick: [250, 500],
  };
}
