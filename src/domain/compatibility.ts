/**
 * Exercise compatibility engine (deterministic, AI-independent).
 *
 * Evaluates one exercise against the person's structured constraints:
 *   1. permanent / user exclusions
 *   2. hard restrictions (clinician-sourced ones reported separately)
 *   3. conditional restrictions → requires individual assessment
 *   4. reported discomfort with this exercise → requires assessment
 *   5. injuries in a loaded region with no structured restriction → insufficient information
 *   6. conditions that need clinician activity guidance → requires assessment
 *
 * It never returns "safe". The best outcome is "no known conflict identified",
 * and that carries a caveat when the person hasn't told us about their health.
 */
import { DEMAND_LABEL, EXERCISES, REGION_DEMANDS, type Exercise } from "./exercises";
import type {
  Condition,
  DemandKey,
  ExerciseExclusion,
  ExerciseFeedback,
  Injury,
  MovementRestriction,
  Profile,
} from "./types";
import { conditionSupport } from "./conditions";

export type CompatibilityStatus =
  | "no_known_conflict"
  | "modified_version_available"
  | "requires_assessment"
  | "excluded_restriction"
  | "excluded_clinician"
  | "excluded_by_you"
  | "insufficient_information";

export const STATUS_LABEL: Record<CompatibilityStatus, string> = {
  no_known_conflict: "No known conflict identified",
  modified_version_available: "Modified version available",
  requires_assessment: "Requires individual assessment",
  excluded_restriction: "Excluded by movement restrictions",
  excluded_clinician: "Excluded by clinician instructions",
  excluded_by_you: "Excluded by you",
  insufficient_information: "Insufficient information",
};

/** Text symbol so status is never communicated by colour alone. */
export const STATUS_SYMBOL: Record<CompatibilityStatus, string> = {
  no_known_conflict: "○",
  modified_version_available: "◐",
  requires_assessment: "△",
  excluded_restriction: "✕",
  excluded_clinician: "✕",
  excluded_by_you: "✕",
  insufficient_information: "?",
};

const RANK: Record<CompatibilityStatus, number> = {
  no_known_conflict: 0,
  modified_version_available: 1,
  insufficient_information: 2,
  requires_assessment: 3,
  excluded_by_you: 4,
  excluded_restriction: 5,
  excluded_clinician: 6,
};

export interface CompatibilityContext {
  restrictions: MovementRestriction[];
  exclusions: ExerciseExclusion[];
  injuries: Injury[];
  feedback: ExerciseFeedback[];
  conditions: Condition[];
  healthDisclosure: Profile["healthDisclosure"];
  today?: string;
}

export interface Conflict {
  type: "exclusion" | "hard" | "clinician" | "conditional" | "discomfort" | "unknown_region" | "condition";
  message: string;
  demand?: DemandKey;
  restrictionId?: string;
}

export interface CompatibilityResult {
  exerciseId: string;
  status: CompatibilityStatus;
  conflicts: Conflict[];
  notes: string[];
  caveat?: string;
  alternatives: string[]; // exercise IDs with no known conflict for the same pattern
}

function isRestrictionActive(r: MovementRestriction, today?: string): boolean {
  if (r.status !== "active") return false;
  if (today && r.validFrom && today < r.validFrom) return false;
  if (today && r.validUntil && today > r.validUntil) return false;
  return true;
}

const ACTIVE_INJURY = new Set(["active", "improving", "long_term", "intermittent", "under_assessment", "recovering", "aggravated"]);

function worst(a: CompatibilityStatus, b: CompatibilityStatus): CompatibilityStatus {
  return RANK[b] > RANK[a] ? b : a;
}

function sideText(side: string): string {
  return side === "both" || side === "none" ? "" : ` (${side})`;
}

/** Core evaluation without alternative search. */
export function evaluateBase(exercise: Exercise, ctx: CompatibilityContext): Omit<CompatibilityResult, "alternatives"> {
  let status: CompatibilityStatus = "no_known_conflict";
  const conflicts: Conflict[] = [];
  const notes: string[] = [];

  // 1. Exclusions
  const exclusion = ctx.exclusions.find((x) => x.exerciseId === exercise.id);
  if (exclusion) {
    const clinician = exclusion.source === "clinician" || exclusion.source === "physio";
    status = worst(status, clinician ? "excluded_clinician" : "excluded_by_you");
    conflicts.push({
      type: clinician ? "clinician" : "exclusion",
      message: `${exclusion.permanent ? "Permanently excluded" : "Excluded"}: ${exclusion.reason}`,
    });
  }

  // 2–3. Restrictions
  for (const r of ctx.restrictions) {
    if (!isRestrictionActive(r, ctx.today)) continue;
    const level = exercise.demands[r.demand] ?? 0;
    if (level <= r.maxLevel) continue;
    const what = `${DEMAND_LABEL[r.demand]} is ${["none", "low", "moderate", "high"][level]} in this exercise`;
    if (r.kind === "hard") {
      const clinician = r.source === "clinician" || r.source === "physio";
      status = worst(status, clinician ? "excluded_clinician" : "excluded_restriction");
      conflicts.push({
        type: clinician ? "clinician" : "hard",
        demand: r.demand,
        restrictionId: r.id,
        message: `${what}, which conflicts with your restriction "${r.label}"${sideText(r.side)}.`,
      });
    } else {
      status = worst(status, "requires_assessment");
      conflicts.push({
        type: "conditional",
        demand: r.demand,
        restrictionId: r.id,
        message: `${what}. Your restriction "${r.label}"${sideText(r.side)} means this needs individual assessment${r.conditions ? ` (${r.conditions})` : ""}.`,
      });
    }
  }

  // 4. Reported discomfort with this exact exercise
  const pain = ctx.feedback.filter((f) => f.exerciseId === exercise.id && (f.kind === "discomfort" || f.kind === "not_possible"));
  if (pain.length) {
    const last = pain.sort((a, b) => (a.on < b.on ? 1 : -1))[0];
    status = worst(status, "requires_assessment");
    conflicts.push({
      type: "discomfort",
      message: `You reported ${last.kind === "discomfort" ? "discomfort" : "that this wasn't possible"} with this exercise on ${last.on}${last.region ? ` (${last.region.replace("_", " ")}${last.side && last.side !== "none" ? `, ${last.side}` : ""})` : ""}. It won't be suggested automatically until you review it.`,
    });
  }

  // 5. Active injuries in a loaded region without structured restrictions
  for (const inj of ctx.injuries) {
    if (!ACTIVE_INJURY.has(inj.status)) continue;
    for (const { region, side } of inj.regions) {
      const demands = REGION_DEMANDS[region] ?? [];
      const loaded = demands.filter((d) => (exercise.demands[d] ?? 0) >= 2);
      if (!loaded.length) continue;
      const covered = loaded.every((d) =>
        ctx.restrictions.some((r) => isRestrictionActive(r, ctx.today) && r.demand === d && (r.side === side || r.side === "both" || side === "both" || side === "none")),
      );
      if (!covered) {
        status = worst(status, "insufficient_information");
        conflicts.push({
          type: "unknown_region",
          message: `This exercise places ${loaded.map((d) => DEMAND_LABEL[d].toLowerCase()).join(", ")} on your ${region.replace("_", " ")}${sideText(side)}, and "${inj.name}" doesn't yet have restrictions describing what it tolerates.`,
        });
      }
    }
  }

  // 6. Conditions requiring clinician guidance
  for (const c of ctx.conditions) {
    if (c.status === "resolved") continue;
    const support = conditionSupport(c);
    if (support.level === "clinician_guidance_required" || support.level === "outside_capabilities") {
      const meaningful = Object.values(exercise.demands).some((v) => (v ?? 0) >= 2);
      if (meaningful) {
        status = worst(status, "requires_assessment");
        conflicts.push({ type: "condition", message: `${c.name}: ${support.message}` });
      }
    }
    if (support.exerciseNote && (exercise.demands.cardio ?? 0) >= 1) notes.push(support.exerciseNote);
  }

  let caveat: string | undefined;
  if (status === "no_known_conflict") {
    caveat =
      ctx.healthDisclosure === "not_answered" || ctx.healthDisclosure === "prefer_not"
        ? "We don't know about any injuries or conditions you may have, so this is not an indication that the exercise suits you."
        : "Based only on what you've recorded. This is not medical clearance.";
  }

  return { exerciseId: exercise.id, status, conflicts, notes: Array.from(new Set(notes)), caveat };
}

/** Evaluate an exercise and find independently-evaluated alternatives. */
export function evaluateExercise(exercise: Exercise, ctx: CompatibilityContext, library: Exercise[] = EXERCISES): CompatibilityResult {
  const base = evaluateBase(exercise, ctx);
  let alternatives: string[] = [];
  if (base.status !== "no_known_conflict") {
    alternatives = findAlternatives(exercise, ctx, library, base.conflicts.map((c) => c.demand).filter(Boolean) as DemandKey[]);
    if (base.status === "requires_assessment" && alternatives.length && base.conflicts.every((c) => c.type === "conditional")) {
      // A modified version exists with no known conflict — but the original still needs assessment.
      return { ...base, status: "modified_version_available", alternatives };
    }
  }
  return { ...base, alternatives };
}

/**
 * Alternatives: same movement pattern (or related list), every candidate
 * evaluated independently, and never one that loads a problem demand at
 * the same or higher level than the original.
 */
export function findAlternatives(original: Exercise, ctx: CompatibilityContext, library: Exercise[] = EXERCISES, problemDemands: DemandKey[] = []): string[] {
  const candidates = library.filter(
    (e) => e.id !== original.id && (e.pattern === original.pattern || original.related?.includes(e.id) || original.easier?.includes(e.id)),
  );
  return candidates
    .filter((c) => problemDemands.every((d) => (c.demands[d] ?? 0) < Math.max(1, original.demands[d] ?? 0)))
    .filter((c) => evaluateBase(c, ctx).status === "no_known_conflict")
    .map((c) => c.id);
}

/** Swap options during a workout, respecting the reason and region of any pain. */
export function swapOptions(
  original: Exercise,
  ctx: CompatibilityContext,
  reason: "pain" | "equipment" | "too_hard" | "too_easy" | "disliked" | "not_possible" | "other",
  painRegion?: string,
  library: Exercise[] = EXERCISES,
): string[] {
  let problem: DemandKey[] = [];
  if ((reason === "pain" || reason === "not_possible") && painRegion) {
    problem = (REGION_DEMANDS[painRegion] ?? []).filter((d) => (original.demands[d] ?? 0) > 0);
  }
  const candidates = library.filter((e) => e.id !== original.id && (e.pattern === original.pattern || original.related?.includes(e.id) || e.primaryMuscles.some((m) => original.primaryMuscles.includes(m))));
  return candidates
    .filter((c) => problem.every((d) => (c.demands[d] ?? 0) === 0 || (c.demands[d] ?? 0) < (original.demands[d] ?? 0) - 1))
    .filter((c) => (reason === "too_hard" ? c.difficulty <= original.difficulty : reason === "too_easy" ? c.difficulty >= original.difficulty : true))
    .filter((c) => (reason === "equipment" ? c.equipment.join() !== original.equipment.join() : true))
    .filter((c) => evaluateBase(c, ctx).status === "no_known_conflict")
    .map((c) => c.id);
}

export function isRecommendable(status: CompatibilityStatus): boolean {
  return status === "no_known_conflict";
}

export function evaluateLibrary(ctx: CompatibilityContext, library: Exercise[] = EXERCISES): Record<string, CompatibilityResult> {
  return Object.fromEntries(library.map((e) => [e.id, evaluateExercise(e, ctx, library)]));
}
