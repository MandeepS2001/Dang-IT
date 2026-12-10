/**
 * Rule-based assistant. Answers common questions from the person's own logged
 * records using the same deterministic engines as the rest of the app. It
 * never calls an AI model and always says so.
 */
import { evaluateExercise, isRecommendable, STATUS_LABEL, type CompatibilityContext } from "./compatibility";
import { EXERCISES, getExercise } from "./exercises";
import { filterTemplates, MEAL_TEMPLATES, templateNutrients } from "./foods";
import { buildSession, lowEnergySession, type BuiltSession } from "./programmes";
import { mean, pairByDay, pearson } from "./analytics";
import type { Allergy, Appointment, CheckIn, EquipmentKey, SleepEntry } from "./types";
import type { Readiness } from "./readiness";
import type { NextAction } from "./coach";

export interface AssistantSnapshot {
  today: string;
  nowHM: string;
  proteinSoFar?: number; // undefined = nothing logged
  proteinTarget?: number;
  kcalSoFar?: number;
  kcalTarget?: number;
  hideCalories: boolean;
  allergies: Pick<Allergy, "allergen" | "label">[];
  onTheRoad: boolean;
  ctx: CompatibilityContext;
  equipment: EquipmentKey[];
  readiness?: Readiness;
  sleep: SleepEntry[];
  checkins: CheckIn[];
  appointments: Appointment[];
  physioQuestions: string[];
  nextActions: NextAction[];
  safetyActive: boolean;
}

export interface AssistantAnswer {
  intent: string;
  text: string;
  bullets?: string[];
  links?: { label: string; href: string }[];
  sources: string[]; // which records/engines the answer used
}

const has = (q: string, ...words: (string | RegExp)[]) => words.some((w) => (typeof w === "string" ? q.includes(w) : w.test(q)));

function minutesIn(q: string): number | undefined {
  const m = q.match(/(\d{1,3})\s*(min|minute|mins|minutes)\b/);
  if (m) return Math.max(5, Math.min(120, Number(m[1])));
  if (has(q, "an hour", "one hour", "1 hour")) return 60;
  if (has(q, "half an hour", "half hour")) return 30;
  return undefined;
}

function describeSession(s: BuiltSession): string[] {
  const out = s.items.map((i) => `${getExercise(i.exerciseId)?.name ?? i.exerciseId} — ${i.prescription}`);
  for (const e of s.emptySlots) out.push(`(Left empty: ${e.pattern.replace(/_/g, " ")} — ${e.reason})`);
  return out;
}

export function answerQuestion(question: string, s: AssistantSnapshot): AssistantAnswer {
  const q = question.toLowerCase().trim();

  if (s.safetyActive) {
    return {
      intent: "safety",
      text: "You've reported symptoms today that need attention first. Please follow the safety guidance on your Today screen before planning anything else.",
      links: [{ label: "Open Today", href: "/" }],
      sources: ["Today's symptom records"],
    };
  }

  // Exercise explanation: "why was X excluded", "can I do X"
  const named = EXERCISES.find((e) => [e.name, ...(e.aka ?? [])].some((n) => {
    const clean = n.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
    return clean.length > 3 && q.includes(clean);
  }));
  if (named && has(q, "why", "exclud", "can i", "should i", "allowed", "safe", "suitable")) {
    const r = evaluateExercise(named, s.ctx);
    const bullets = [
      ...r.conflicts.map((c) => c.message),
      ...r.notes,
      ...(r.caveat ? [r.caveat] : []),
    ];
    if (r.alternatives.length) bullets.push(`Alternatives with no known conflict: ${r.alternatives.map((id) => getExercise(id)?.name ?? id).join(", ")}.`);
    return {
      intent: "exercise_compatibility",
      text: `${named.name}: ${STATUS_LABEL[r.status]}. ${isRecommendable(r.status) ? "No known conflict with what you've recorded — that isn't medical clearance." : "DANG IT. won't suggest it automatically."}`,
      bullets: bullets.length ? bullets : ["Nothing you've recorded conflicts with this movement's demands."],
      links: [{ label: "Exercise library", href: "/strong?tab=library" }, { label: "My Body & Movement", href: "/body" }],
      sources: ["Your restrictions, exclusions, injuries and exercise feedback", "Exercise demand metadata"],
    };
  }

  // Protein / calories remaining
  if (has(q, "protein", "calorie", "kcal", "macro")) {
    if (!s.proteinTarget && !s.kcalTarget) {
      return { intent: "nutrition_remaining", text: "You haven't set nutrition targets, so there's nothing to count down. That's fine — numbers are optional.", links: [{ label: "Nutrition settings", href: "/fuel?tab=targets" }], sources: ["Nutrition targets"] };
    }
    const bullets: string[] = [];
    if (s.proteinTarget) {
      bullets.push(s.proteinSoFar === undefined ? `Protein: nothing logged yet today (target about ${s.proteinTarget} g).` : `Protein: about ${Math.round(s.proteinSoFar)} g logged, roughly ${Math.max(0, Math.round(s.proteinTarget - s.proteinSoFar))} g to go.`);
    }
    if (s.kcalTarget && !s.hideCalories) {
      bullets.push(s.kcalSoFar === undefined ? "Energy: nothing logged yet today." : `Energy: about ${Math.round(s.kcalSoFar)} of ~${s.kcalTarget} kcal.`);
    }
    return { intent: "nutrition_remaining", text: "Here's where today stands from what you've logged. Values are estimates.", bullets, links: [{ label: "Log food", href: "/fuel" }], sources: ["Today's food log", "Your nutrition targets"] };
  }

  // What can I eat / buy without cooking / budget
  if (has(q, "eat", "meal", "food", "buy", "lunch", "dinner", "breakfast", "snack", "cook", "budget", "cheap")) {
    const noCook = has(q, "without cooking", "no cook", "no-cook", "don't want to cook", "buy");
    const budget = has(q, "budget", "cheap", "afford");
    const proteinGap = s.proteinTarget && s.proteinSoFar !== undefined ? s.proteinTarget - s.proteinSoFar : undefined;
    let options = filterTemplates(MEAL_TEMPLATES, s.allergies, { noCook: noCook || undefined, onTheRoad: s.onTheRoad || undefined });
    if (budget) options = [...options].sort((a, b) => a.costAUD - b.costAUD);
    else if (proteinGap && proteinGap > 30) options = [...options].sort((a, b) => (templateNutrients(b).protein ?? 0) - (templateNutrients(a).protein ?? 0));
    const top = options.slice(0, 5);
    if (!top.length) return { intent: "meal_ideas", text: "I couldn't find a meal idea that fits your filters and allergy information. You can add your own meals in the planner.", links: [{ label: "Meal planner", href: "/fuel/plan" }], sources: ["Meal templates", "Your allergies"] };
    return {
      intent: "meal_ideas",
      text: `A few ideas${noCook ? " that need no cooking" : ""}${s.onTheRoad ? " suitable for On the Road" : ""}, filtered against your recorded allergies:`,
      bullets: top.map((t) => {
        const n = templateNutrients(t);
        return `${t.name} — ~${Math.round(n.protein ?? 0)} g protein${s.hideCalories ? "" : `, ~${Math.round(n.kcal ?? 0)} kcal`}, about A$${t.costAUD.toFixed(2)} (estimate)${n.uncertain ? " · some values uncertain" : ""}`;
      }),
      links: [{ label: "Meal planner", href: "/fuel/plan" }],
      sources: ["Meal templates (estimated nutrition)", "Your allergies", proteinGap !== undefined ? "Today's protein so far" : "Your preferences"].filter(Boolean),
    };
  }

  // Low energy day
  if (has(q, "low energy", "low-energy", "tired", "exhausted", "no energy", "minimum day")) {
    const sess = lowEnergySession(s.ctx, s.equipment);
    return {
      intent: "low_energy",
      text: "On a low-energy day, one useful thing is enough. Minimum Day trims the dashboard to a few achievable actions. If you'd like to move, here's a short session built only from movements with no known conflict:",
      bullets: describeSession(sess),
      links: [{ label: "Minimum Day", href: "/conquer" }, { label: "Strong", href: "/strong" }],
      sources: ["Exercise compatibility engine", "Your equipment"],
    };
  }

  // Time available
  const mins = minutesIn(q);
  if (mins !== undefined || has(q, "what should i do", "what can i do")) {
    const minutes = mins ?? 20;
    const level = s.readiness?.level;
    if (level === "rest" || level === "urgent" || level === "seek_guidance") {
      return { intent: "time_available", text: `Your check-in suggests: ${s.readiness?.reasons[0] ?? "rest today"}. With ${minutes} minutes, resting or something restorative is a good use of time.`, sources: ["Today's check-in", "Readiness"] };
    }
    const focus = minutes <= 15 ? "mobility" : "full_body";
    const sess = buildSession({ minutes, focus, readiness: level ?? "unknown", equipment: s.equipment }, s.ctx);
    return {
      intent: "time_available",
      text: `With about ${minutes} minutes, here's a session that fits, using only movements with no known conflict:`,
      bullets: [...describeSession(sess), ...sess.explanation],
      links: [{ label: "Open Strong", href: "/strong" }],
      sources: ["Exercise compatibility engine", "Readiness", "Your equipment"],
    };
  }

  // Which exercises fit
  if (has(q, "which exercise", "exercises fit", "what exercises", "limitations")) {
    const ok = EXERCISES.filter((e) => isRecommendable(evaluateExercise(e, s.ctx).status));
    const not = EXERCISES.length - ok.length;
    return {
      intent: "compatible_exercises",
      text: `${ok.length} exercises in the library have no known conflict with what you've recorded; ${not} are excluded or need individual assessment. "No known conflict" isn't medical clearance.`,
      bullets: ok.slice(0, 12).map((e) => e.name),
      links: [{ label: "Browse the library", href: "/strong?tab=library" }],
      sources: ["Exercise compatibility engine"],
    };
  }

  // Sleep change
  if (has(q, "sleep")) {
    const recent = s.sleep.filter((x) => x.durationMinutes).sort((a, b) => (a.on < b.on ? 1 : -1));
    if (recent.length < 3) return { intent: "sleep_trend", text: "There aren't enough sleep logs yet to describe a change. A few nights of entries will make this useful.", links: [{ label: "Log sleep", href: "/rest" }], sources: ["Sleep log"] };
    const last7 = recent.slice(0, 7).map((x) => x.durationMinutes!);
    const prev = recent.slice(7, 14).map((x) => x.durationMinutes!);
    const fmt = (m: number | undefined) => m === undefined ? "—" : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
    const bullets = [`Last ${last7.length} logged nights: average ${fmt(mean(last7))}.`];
    if (prev.length >= 3) bullets.push(`The ${prev.length} nights before that: average ${fmt(mean(prev))}.`);
    const q7 = recent.slice(0, 7).map((x) => x.quality).filter((v): v is number => v != null);
    if (q7.length) bullets.push(`Average quality ${mean(q7)} / 5.`);
    return { intent: "sleep_trend", text: "From your sleep log:", bullets, links: [{ label: "DANG Rest", href: "/rest" }], sources: [`${recent.length} sleep entries`] };
  }

  // Patterns
  if (has(q, "pattern", "correlat", "relationship", "trend")) {
    const pairs = pairByDay(
      s.sleep.filter((x) => x.durationMinutes).map((x) => ({ on: x.on, value: x.durationMinutes! / 60 })),
      s.checkins.filter((c) => c.physicalEnergy != null).map((c) => ({ on: c.on, value: c.physicalEnergy! })),
    );
    const r = pearson(pairs);
    return {
      intent: "patterns",
      text: r.sufficient ? `Sleep hours and physical energy: ${r.strength} relationship (r = ${r.r.toFixed(2)}, ${r.n} days).` : `Not enough paired days yet to look at sleep and energy together (${r.n} so far).`,
      bullets: [r.caveat],
      links: [{ label: "Insights", href: "/insights" }],
      sources: ["Sleep log", "Daily check-ins"],
    };
  }

  // Appointment prep
  if (has(q, "gp", "doctor", "appointment", "specialist", "physio")) {
    const upcoming = s.appointments.filter((a) => a.on >= s.today).sort((a, b) => (a.on < b.on ? -1 : 1));
    const bullets = upcoming.slice(0, 3).map((a) => `${a.title} on ${a.on}${a.questions.length ? ` — ${a.questions.length} question(s) noted` : ""}`);
    if (has(q, "physio") && s.physioQuestions.length) bullets.push(...s.physioQuestions.slice(0, 5).map((x) => `Physio question: ${x}`));
    return {
      intent: "appointment_prep",
      text: "Appointment prep builds a printable summary you choose the contents of — your observations stay clearly separate from professional diagnoses.",
      bullets: bullets.length ? bullets : ["No upcoming appointments recorded."],
      links: [{ label: "Appointment prep", href: "/health?tab=prep" }, ...(has(q, "physio") ? [{ label: "Recovery", href: "/recovery" }] : [])],
      sources: ["Appointments", "Physiotherapy questions"],
    };
  }

  // One useful thing
  const top = s.nextActions[0];
  if (top) {
    return { intent: "next_action", text: `One useful thing right now: ${top.title}.`, bullets: [...(top.detail ? [top.detail] : []), ...top.why], links: top.href ? [{ label: "Go", href: top.href }] : [], sources: ["Next Best Action rules", "Your schedule and today's logs"] };
  }
  return {
    intent: "unknown",
    text: "I don't have a confident answer for that. Try asking about protein, meals, what to do with some spare minutes, why an exercise was excluded, your sleep, or appointment prep.",
    sources: [],
  };
}
