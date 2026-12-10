/**
 * Daily coaching: motivational messages, Next Best Action and Conquer Your
 * Day suggestions. Every output carries the reasons that produced it, so
 * "Why this?" reflects the actual inputs — never a made-up rationale.
 */
import type { CheckIn, CoachingStyle, DaySchedule, Goal, Medication, MedicationLog, Priority, Profile, Settings } from "./types";
import { hmToMinutes, inWindow, minutesToHM, partOfDay } from "./time";
import type { Readiness } from "./readiness";
import type { SafetyAlert } from "./safety";

// ---------------------------------------------------------------- messages --

const MESSAGES: { text: string; styles: CoachingStyle[] | "all"; when?: (c: MessageContext) => boolean }[] = [
  { text: "You don't need to do everything today. One useful thing is enough.", styles: "all", when: (c) => c.lowEnergy || c.minimumDay },
  { text: "A lighter workout is still a workout.", styles: "all", when: (c) => c.readiness === "lighter" },
  { text: "Your recovery matters as much as your training.", styles: "all", when: (c) => c.readiness === "recovery" || c.readiness === "rest" },
  { text: "Progress can be quiet.", styles: ["gentle", "reflective", "balanced", "adaptive"] },
  { text: "Feeling better is a victory too.", styles: ["gentle", "reflective", "balanced", "adaptive", "energetic"] },
  { text: "You're building something sustainable.", styles: ["practical", "structured", "performance", "balanced", "adaptive"] },
  { text: "Today does not have to be perfect to be worthwhile.", styles: "all", when: (c) => c.lowEnergy || c.difficultDay },
  { text: "You can improve without disliking who you are now.", styles: ["gentle", "reflective", "balanced"] },
  { text: "Take care of the person who has to show up tomorrow.", styles: "all", when: (c) => c.partOfDay === "evening" || c.partOfDay === "night" },
  { text: "Today is yours. Make it meaningful.", styles: ["energetic", "balanced", "adaptive", "structured"], when: (c) => c.partOfDay === "morning" },
  { text: "Small victories build extraordinary lives.", styles: ["energetic", "balanced", "adaptive"] },
  { text: "One day stronger.", styles: ["energetic", "performance", "structured"] },
  { text: "Better, not perfect.", styles: "all" },
  { text: "Rest is part of the plan, not a break from it.", styles: "all", when: (c) => !c.workday && c.readiness !== "continue" },
  { text: "Work's done. Whatever you do next counts.", styles: ["practical", "energetic", "balanced", "adaptive"], when: (c) => c.afterWork },
  { text: "Plan set. Execute one thing at a time.", styles: ["structured", "performance", "data"] },
  { text: "Check the numbers, then decide what today needs.", styles: ["data", "performance"] },
];

export interface MessageContext {
  style: CoachingStyle;
  readiness?: Readiness["level"];
  lowEnergy: boolean;
  minimumDay: boolean;
  difficultDay: boolean;
  workday: boolean;
  afterWork: boolean;
  partOfDay: ReturnType<typeof partOfDay>;
  daySeed: number;
  safety?: SafetyAlert | null;
}

export function pickMessage(c: MessageContext): string | null {
  if (c.safety) return null; // safety guidance always takes precedence
  if (c.style === "minimal") return null;
  const eligible = MESSAGES.filter((m) => (m.styles === "all" || m.styles.includes(c.style)) && (!m.when || m.when(c)));
  const contextual = eligible.filter((m) => m.when);
  const pool = contextual.length ? contextual : eligible;
  if (!pool.length) return null;
  return pool[c.daySeed % pool.length].text;
}

export function daySeed(on: string): number {
  return on.split("-").reduce((a, b) => a + Number(b), 0);
}

// -------------------------------------------------------- next best action --

export interface NextAction {
  key: string;
  title: string;
  detail?: string;
  href?: string;
  why: string[];
  priority: number;
}

export interface NextActionInput {
  now: string; // HH:mm local
  today: string;
  profile: Profile;
  settings: Settings;
  daySchedule: DaySchedule;
  checkin?: CheckIn;
  readiness?: Readiness;
  safety?: SafetyAlert | null;
  meds: Medication[];
  medLogs: MedicationLog[];
  proteinSoFar?: number;
  proteinTarget?: number;
  waterSoFar?: number;
  waterTarget?: number;
  plannedWorkout?: string;
  physioDue?: boolean;
  hasLoggedLunch: boolean;
  dismissed: string[];
  availableMinutes?: number;
  appointmentTomorrow?: string;
}

/**
 * Rule-based Next Best Action. Returns ranked options; the UI shows the top one
 * and lets the person dismiss, replace or snooze it.
 */
export function nextActions(i: NextActionInput): NextAction[] {
  const out: NextAction[] = [];
  const nowMin = hmToMinutes(i.now);
  const pod = partOfDay(i.now);
  const work = i.daySchedule.working && i.daySchedule.start && i.daySchedule.end ? i.daySchedule : null;
  const atWork = work ? inWindow(i.now, work.start!, work.end!) : false;

  if (i.safety) {
    out.push({ key: "safety", title: i.safety.title, detail: i.safety.body, why: ["You reported symptoms that need attention. This comes before anything else."], priority: 100 });
    return out;
  }

  // Medications due (only verified ones with reminders on)
  for (const m of i.meds.filter((m) => m.status === "active" && m.remindersEnabled && m.verified)) {
    for (const t of m.scheduleTimes) {
      const due = hmToMinutes(t);
      const logged = i.medLogs.some((l) => l.medicationId === m.id && l.on === i.today);
      if (!logged && nowMin >= due - 30 && nowMin <= due + 180) {
        out.push({ key: `med_${m.id}_${t}`, title: `${m.name} — scheduled ${t}`, detail: "Mark it when taken, per your prescription.", href: "/health#medications", why: [`You set a reminder for ${t}.`, "Not yet marked today."], priority: 90 });
      }
    }
  }

  if (atWork) {
    out.push({
      key: "work_note",
      title: "If you're driving, there's nothing to do here",
      detail: "DANG IT. never asks for anything while you drive. Check back when you're parked.",
      why: [`Your schedule shows work until ${work!.end}.`],
      priority: 5,
    });
  }

  if (!i.checkin && pod !== "night") {
    out.push({ key: "checkin", title: "30-second check-in", detail: "Helps tailor today to how you actually feel.", href: "/check-in", why: ["No check-in recorded today."], priority: 60 });
  }

  if (i.settings.minimumDay.active) {
    out.push({ key: "min_rest", title: "Rest, water and something nourishing", detail: "Minimum Day is on. That's enough.", why: ["Minimum Day is active."], priority: 70 });
  }

  // Lunch window
  const lunchStart = work ? Math.max(hmToMinutes(work.start!) + 180, 11 * 60 + 30) : 12 * 60;
  if (nowMin >= lunchStart && nowMin <= lunchStart + 150 && !i.hasLoggedLunch && i.settings.features.nutrition) {
    out.push({
      key: "lunch",
      title: i.settings.modes.onTheRoad ? "Grab an On the Road lunch" : "Prepare a simple lunch",
      href: i.settings.modes.onTheRoad ? "/fuel/plan?road=1" : "/fuel/plan",
      why: [`It's around lunchtime (${minutesToHM(lunchStart)}+).`, "No lunch logged yet.", ...(i.settings.modes.onTheRoad ? ["On the Road mode is on."] : [])],
      priority: 55,
    });
  }

  // Protein
  if (i.proteinTarget && i.proteinSoFar != null && pod === "evening" && i.proteinSoFar < i.proteinTarget * 0.6 && !i.settings.minimumDay.active) {
    out.push({ key: "protein", title: `Include a protein source at dinner`, detail: `About ${Math.round(i.proteinTarget - i.proteinSoFar)} g left of your ${i.proteinTarget} g target.`, href: "/fuel", why: ["Protein so far is under 60% of your target."], priority: 40 });
  }

  // Hydration
  if (i.waterTarget && i.waterSoFar != null && i.waterSoFar < i.waterTarget * (nowMin / 1440) * 0.7 && pod !== "night") {
    out.push({ key: "water", title: "Drink some water", href: "/fuel#water", why: [`${i.waterSoFar} ml so far today.`], priority: 35 });
  }

  // Workout
  if (i.plannedWorkout && !atWork && i.readiness && ["continue", "lighter", "unknown"].includes(i.readiness.level)) {
    out.push({
      key: "workout",
      title: i.readiness.level === "lighter" ? `Lighter version of ${i.plannedWorkout}` : `Get ready for ${i.plannedWorkout}`,
      href: "/strong",
      why: [`${i.plannedWorkout} is planned today.`, ...i.readiness.reasons.slice(0, 2)],
      priority: 50,
    });
  }
  if (i.plannedWorkout && i.readiness && ["recovery", "minimum_day", "rest"].includes(i.readiness.level)) {
    out.push({ key: "recover", title: "Prioritise recovery today", detail: "Your planned session can wait. That's a sound choice.", href: "/recovery", why: i.readiness.reasons.slice(0, 3), priority: 52 });
  }

  if (i.physioDue && !atWork) out.push({ key: "physio", title: "Review today's prescribed exercises", href: "/recovery", why: ["You have an active programme from your clinician."], priority: 45 });

  if (i.appointmentTomorrow) out.push({ key: "appt", title: `Prepare for ${i.appointmentTomorrow}`, detail: "Note symptoms or questions while they're fresh.", href: "/health#prep", why: ["Appointment tomorrow."], priority: 48 });

  // Wind-down
  const target = i.profile.sleepSchedule.targetBedtime;
  if (target) {
    const windDown = hmToMinutes(target) - 30;
    const diff = (nowMin - windDown + 1440) % 1440;
    if (diff <= 90) out.push({ key: "wind_down", title: "Begin winding down", detail: `Aiming for bed around ${target}.`, href: "/rest", why: [`Your current bedtime goal is ${target}.`], priority: 65 });
  }

  // Available time
  if (i.availableMinutes && !atWork && !i.settings.minimumDay.active) {
    out.push({ key: `time_${i.availableMinutes}`, title: `Something for your ${i.availableMinutes} minutes`, href: `/move?minutes=${i.availableMinutes}`, why: [`You said you have about ${i.availableMinutes} minutes.`], priority: 30 });
  }

  if (!out.length) out.push({ key: "breathe", title: "Nothing urgent. Enjoy your time.", why: ["Nothing pending from your plan right now."], priority: 1 });
  return out.filter((a) => !i.dismissed.includes(a.key)).sort((a, b) => b.priority - a.priority);
}

// ----------------------------------------------------------- conquer day ----

export function suggestPriorities(input: {
  goals: Goal[];
  profile: Profile;
  readiness?: Readiness;
  minimumDay: boolean;
  workday: boolean;
  plannedWorkout?: string;
  physioActive: boolean;
  medsActive: boolean;
  nutritionOn: boolean;
}): Priority[] {
  const p: Priority[] = [];
  const add = (text: string, reason: string) => p.push({ id: `sug_${p.length}_${text.length}`, text, done: false, origin: "suggested", reason });
  const goalTitles = input.goals.filter((g) => g.status === "active").map((g) => g.category);
  const low = input.minimumDay || ["minimum_day", "rest", "recovery"].includes(input.readiness?.level ?? "");

  if (input.medsActive) add("Take prescribed medication as directed", "You have active medications recorded.");
  if (low) {
    if (input.nutritionOn) add("Eat something nourishing", input.minimumDay ? "Minimum Day is on." : "Your check-in suggests a lighter day.");
    add("Drink some water", "Simple and useful on a low-energy day.");
    add("Rest without guilt", "Recovery is a valid priority.");
    add("Start winding down a little earlier", "Sleep supports tomorrow.");
    return p.slice(0, 4);
  }
  if (input.plannedWorkout) add(`Complete ${input.plannedWorkout} (or a lighter version)`, "It's on your plan for today.");
  if (input.physioActive) add("Complete your prescribed exercises", "Your clinician's programme is active.");
  if (input.nutritionOn && goalTitles.some((g) => g === "weight" || g === "strength" || g === "nutrition")) add("Eat enough protein across the day", "Supports your strength/nutrition goals.");
  if (input.workday && goalTitles.some((g) => g === "movement" || g === "energy" || g === "mobility")) add("Take a couple of movement breaks", "Workdays with lots of sitting or driving.");
  if (goalTitles.includes("energy")) add("Move comfortably for a few minutes, ideally outdoors", "More energy is one of your goals.");
  if (goalTitles.includes("sleep")) add("Begin winding down on time", "Sleep is one of your goals.");
  if (goalTitles.includes("rehab") && !input.physioActive) add("Note any symptoms to share with your clinician", "Supporting your physiotherapy is one of your goals.");
  if (!input.workday) add("Spend some time doing something you enjoy", "It's a day off.");
  if (!p.length) add("Do one thing that makes today feel worthwhile", "Your definition of a good day is yours.");
  return p.slice(0, 5);
}

export function dayScoreText(priorities: Priority[]): string {
  if (!priorities.length) return "No priorities set — that's okay.";
  const done = priorities.filter((x) => x.done).length;
  const partial = priorities.filter((x) => !x.done && x.partial).length;
  if (done === priorities.length) return "You did what you set out to do.";
  if (done + partial === 0) return "Today didn't go to plan, and that's information, not failure. Tomorrow is a fresh start.";
  return `${done} done${partial ? `, ${partial} partly done` : ""}. Partial progress is real progress.`;
}
