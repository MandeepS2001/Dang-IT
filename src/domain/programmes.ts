/**
 * Workout programme templates and the session builder.
 *
 * Templates are CANDIDATES, never approved programmes: every slot is run
 * through the compatibility engine for the person viewing it. Slots that
 * don't pass are left empty with the reason — never silently filled.
 */
import { evaluateExercise, isRecommendable, type CompatibilityContext, type CompatibilityResult } from "./compatibility";
import { EXERCISES, getExercise, type Exercise } from "./exercises";
import type { EquipmentKey, Programme, ProgrammeDay, ProgrammeSlot } from "./types";
import type { ReadinessLevel } from "./readiness";

let seq = 0;
const sid = (p: string) => `${p}_${(++seq).toString(36)}`;

export interface ProgrammeTemplate {
  key: string;
  name: string;
  description: string;
  rules: string[];
  days: Omit<ProgrammeDay, "id">[];
  weeksNote?: string;
}

const slot = (exerciseId: string, sets?: number, reps?: string, minutes?: string, note?: string): ProgrammeSlot => ({ id: sid("s"), exerciseId, sets, reps, minutes, note });

export const RETURN_RULES = [
  "Use manageable loads — leave about 3–4 repetitions in reserve.",
  "Avoid training to failure.",
  "Avoid heavy deadlifts, HIIT and running at first.",
  "Avoid any movement that aggravates wrist or shoulder symptoms.",
  "Warm up gradually and cool down gradually.",
  "Follow your prescribed asthma action plan and keep your reliever accessible as directed.",
  "Progress gradually, and only when recovery allows.",
];

export const PROGRAMME_TEMPLATES: ProgrammeTemplate[] = [
  {
    key: "comeback",
    name: "The Comeback",
    description: "A provisional two-day return-to-training template with optional walks. Every upper-body movement is re-checked against your restrictions.",
    rules: RETURN_RULES,
    weeksNote: "Weeks 1–2: Friday + Sunday sessions, optional walks Mon/Wed/Sat. Weeks 3–4: optionally add Tuesday only if recovery, symptoms and energy allow — never forced.",
    days: [
      { label: "Optional comfortable 10-minute walk", weekday: 1, optional: true, slots: [slot("walk_easy", undefined, undefined, "10")] },
      { label: "Optional comfortable 10-minute walk", weekday: 3, optional: true, slots: [slot("walk_easy", undefined, undefined, "10")] },
      {
        label: "Workout A",
        weekday: 5,
        slots: [
          slot("treadmill_walk", undefined, undefined, "5–8", "Warm-up"),
          slot("leg_press", 2, "10–12"),
          slot("machine_chest_press", 2, "10–12"),
          slot("seated_cable_row", 2, "10–12"),
          slot("leg_curl_seated", 2, "12"),
          slot("db_bicep_curl", 2, "12"),
          slot("treadmill_walk", undefined, undefined, "5–10", "Cool-down, easy pace"),
        ],
      },
      { label: "Optional walking or comfortable movement", weekday: 6, optional: true, slots: [slot("walk_easy", undefined, undefined, "10–20")] },
      {
        label: "Workout B",
        weekday: 0,
        slots: [
          slot("stationary_bike", undefined, undefined, "5–8", "Warm-up"),
          slot("goblet_squat", 2, "10", undefined, "Or leg press"),
          slot("lat_pulldown", 2, "12"),
          slot("incline_machine_press", 2, "10–12"),
          slot("leg_extension", 2, "12"),
          slot("cable_pushdown", 2, "12"),
          slot("treadmill_walk", undefined, undefined, "5–10", "Cool-down, easy pace"),
        ],
      },
    ],
  },
  {
    key: "full_body_starter",
    name: "Full-body starter",
    description: "Two or three short full-body sessions a week.",
    rules: ["Leave 2–4 reps in reserve.", "Rest at least a day between sessions."],
    days: [
      { label: "Session 1", slots: [slot("walk_easy", undefined, undefined, "5", "Warm-up"), slot("box_squat_bodyweight", 2, "8–10"), slot("machine_chest_press", 2, "10"), slot("chest_supported_row_machine", 2, "10"), slot("glute_bridge", 2, "10"), slot("dead_bug", 2, "6 each side")] },
      { label: "Session 2", slots: [slot("stationary_bike", undefined, undefined, "5", "Warm-up"), slot("leg_press", 2, "10"), slot("lat_pulldown", 2, "10"), slot("cable_chest_press", 2, "10"), slot("leg_curl_seated", 2, "12"), slot("forearm_plank", 2, "20 s")] },
    ],
  },
  {
    key: "home_no_equipment",
    name: "Home, no equipment",
    description: "Short sessions with a chair and floor space.",
    rules: ["Stop any movement that causes pain.", "A shorter session still counts."],
    days: [
      { label: "Home session", slots: [slot("standing_march", undefined, undefined, "3", "Warm-up"), slot("sit_to_stand", 2, "8–10"), slot("wall_pushup", 2, "8–10"), slot("glute_bridge", 2, "10"), slot("forearm_plank_knees", 2, "20 s"), slot("calf_raise_standing", 2, "12"), slot("hip_flexor_stretch_standing", 1, "30 s each side")] },
    ],
  },
  {
    key: "seated_strength",
    name: "Seated strength & cardio",
    description: "Sessions that can be done fully seated.",
    rules: ["Adjust range to what's comfortable."],
    days: [{ label: "Seated session", slots: [slot("seated_march", undefined, undefined, "3", "Warm-up"), slot("band_pull_apart", 2, "12"), slot("arm_ergometer", undefined, undefined, "8"), slot("shoulder_rolls", 1, "10"), slot("seated_thoracic_rotation", 1, "6 each side"), slot("box_breathing", undefined, undefined, "3")] }],
  },
];

export function instantiateTemplate(t: ProgrammeTemplate, now: string, id: string): Programme {
  return {
    id,
    createdAt: now,
    updatedAt: now,
    name: t.name,
    description: t.description,
    status: "active",
    provisional: true,
    rules: t.rules,
    weeksNote: t.weeksNote,
    days: t.days.map((d) => ({ ...d, id: sid("d"), slots: d.slots.map((s) => ({ ...s, id: sid("s") })) })),
  };
}

export interface ResolvedSlot {
  slot: ProgrammeSlot;
  exercise?: Exercise;
  result?: CompatibilityResult;
  recommendable: boolean;
  equipmentAvailable: boolean;
}

export function resolveDay(day: ProgrammeDay, ctx: CompatibilityContext, equipment: EquipmentKey[]): ResolvedSlot[] {
  return day.slots.map((s) => {
    const exercise = getExercise(s.exerciseId);
    if (!exercise) return { slot: s, recommendable: false, equipmentAvailable: false };
    const result = evaluateExercise(exercise, ctx);
    const equipmentAvailable = hasEquipment(exercise, equipment);
    return { slot: s, exercise, result, recommendable: isRecommendable(result.status), equipmentAvailable };
  });
}

export function hasEquipment(e: Exercise, available: EquipmentKey[]): boolean {
  if (!available.length) return e.equipment.every((x) => x === "none");
  const set = new Set<EquipmentKey>(["none", ...available]);
  if (available.includes("gym_machines")) ["cables", "dumbbells", "barbell", "treadmill", "stationary_bike", "bench", "mat", "rower"].forEach((x) => set.add(x as EquipmentKey));
  return e.equipment.some((x) => set.has(x));
}

// ------------------------------------------------------------ session builder

export interface SessionRequest {
  minutes: number;
  focus: "full_body" | "lower" | "upper" | "cardio" | "mobility" | "recovery";
  readiness: ReadinessLevel;
  equipment: EquipmentKey[];
  preferences?: { dislikedIds?: string[]; enjoyedIds?: string[] };
}

export interface BuiltSession {
  items: { exerciseId: string; prescription: string; why: string }[];
  emptySlots: { pattern: string; reason: string }[];
  explanation: string[];
}

const FOCUS_PATTERNS: Record<SessionRequest["focus"], string[]> = {
  full_body: ["squat", "horizontal_push", "horizontal_pull", "hinge", "core_anti_extension"],
  lower: ["squat", "hinge", "knee_flexion", "knee_extension", "calf"],
  upper: ["horizontal_push", "horizontal_pull", "vertical_pull", "elbow_flexion", "elbow_extension"],
  cardio: ["gait", "cycle"],
  mobility: ["mobility", "balance"],
  recovery: ["mobility", "gait"],
};

/**
 * Builds a session from the library: compatible + available + readiness-adjusted.
 * If no compatible exercise exists for a pattern, the slot stays empty.
 */
export function buildSession(req: SessionRequest, ctx: CompatibilityContext, library: Exercise[] = EXERCISES): BuiltSession {
  const explanation: string[] = [];
  let focus = req.focus;
  let maxDifficulty = 3;
  if (req.readiness === "urgent" || req.readiness === "rest") {
    return { items: [], emptySlots: [], explanation: ["Today's check-in suggests rest, so no workout is suggested. Rest is a valid choice."] };
  }
  if (req.readiness === "minimum_day" || req.readiness === "recovery" || req.readiness === "seek_guidance") {
    focus = "recovery";
    maxDifficulty = 1;
    explanation.push("Shifted to gentle recovery movement because of today's check-in.");
  } else if (req.readiness === "lighter") {
    maxDifficulty = 2;
    explanation.push("Kept to easier options because today's check-in suggests a lighter session.");
  }
  const warmMin = req.minutes >= 20 ? 5 : 2;
  const perExercise = 6;
  const slots = Math.max(1, Math.min(FOCUS_PATTERNS[focus].length, Math.floor((req.minutes - warmMin) / perExercise)));
  explanation.push(`${req.minutes} minutes available → ${slots} movement${slots > 1 ? "s" : ""}${req.minutes >= 20 ? " plus a warm-up" : ""}.`);

  const items: BuiltSession["items"] = [];
  const emptySlots: BuiltSession["emptySlots"] = [];
  const used = new Set<string>();
  const ok = (e: Exercise) =>
    !used.has(e.id) &&
    e.difficulty <= maxDifficulty &&
    hasEquipment(e, req.equipment) &&
    !(req.preferences?.dislikedIds ?? []).includes(e.id) &&
    isRecommendable(evaluateExercise(e, ctx, library).status);

  if (req.minutes >= 20 && focus !== "mobility") {
    const warm = library.find((e) => (e.pattern === "gait" || e.pattern === "cycle") && e.difficulty === 1 && ok(e));
    if (warm) {
      used.add(warm.id);
      items.push({ exerciseId: warm.id, prescription: `${warmMin} min easy`, why: "Gradual warm-up." });
    }
  }
  for (const pattern of FOCUS_PATTERNS[focus].slice(0, slots)) {
    const candidates = library
      .filter((e) => e.pattern === pattern)
      .filter(ok)
      .sort((a, b) => score(b, req) - score(a, req));
    const pick = candidates[0];
    if (!pick) {
      const all = library.filter((e) => e.pattern === pattern);
      const reasons = all.map((e) => evaluateExercise(e, ctx, library).status);
      emptySlots.push({
        pattern,
        reason: !all.length
          ? "No exercises for this pattern in the library yet."
          : reasons.every((r) => r !== "no_known_conflict")
            ? "Every option for this movement pattern conflicts with your restrictions or needs assessment, so it's left empty."
            : "No compatible option with your available equipment or today's readiness.",
      });
      continue;
    }
    used.add(pick.id);
    const prescription = pick.timeBased ? `${req.readiness === "lighter" ? 1 : 2} × 20–30 s` : `${req.readiness === "continue" ? 2 : 1}–2 × 8–12, 3–4 reps in reserve`;
    items.push({ exerciseId: pick.id, prescription, why: `Fits ${pattern.replace(/_/g, " ")} with no known conflict in your recorded restrictions.` });
  }
  return { items, emptySlots, explanation };
}

function score(e: Exercise, req: SessionRequest): number {
  let s = 0;
  if (req.preferences?.enjoyedIds?.includes(e.id)) s += 3;
  if (e.categories.includes("machine") && req.equipment.includes("gym_machines")) s += 1;
  s -= e.difficulty * 0.5;
  return s;
}

/** Low-energy alternative: warm-up, 1–2 compatible movements, cool-down. */
export function lowEnergySession(ctx: CompatibilityContext, equipment: EquipmentKey[]): BuiltSession {
  const b = buildSession({ minutes: 15, focus: "full_body", readiness: "lighter", equipment }, ctx);
  b.explanation.unshift("A 10–15 minute version. Completing it is a meaningful session.");
  return b;
}
