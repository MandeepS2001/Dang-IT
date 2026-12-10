/**
 * Exercise safety acceptance tests (spec §100). Synthetic data only.
 */
import { describe, expect, it } from "vitest";
import { evaluateExercise, evaluateBase, findAlternatives, swapOptions, isRecommendable } from "@/domain/compatibility";
import { EXERCISES, getExercise } from "@/domain/exercises";
import { PROGRAMME_TEMPLATES, instantiateTemplate, resolveDay, buildSession } from "@/domain/programmes";
import { guardAIOutput } from "@/domain/ai-guard";
import { evaluateRedFlags } from "@/domain/safety";
import { ctx, wristCtx, exclusion, feedback, injury, restriction, condition } from "./helpers";

const PALM_SUPPORTED = ["pushup", "pushup_wide", "pushup_diamond", "high_plank", "mountain_climber", "burpee", "handstand", "incline_pushup_bar", "wall_pushup"];

describe("wrist restriction scenario", () => {
  const c = wristCtx();

  it("excludes conventional push-ups", () => {
    const r = evaluateExercise(getExercise("pushup")!, c);
    expect(r.status).toBe("excluded_restriction");
    expect(r.conflicts.some((x) => x.demand === "wrist_extension_loaded")).toBe(true);
  });

  it("excludes every palm-supported bodyweight exercise", () => {
    for (const id of PALM_SUPPORTED) {
      const r = evaluateExercise(getExercise(id)!, c);
      expect(["excluded_restriction"], id).toContain(r.status);
    }
  });

  it("forearm-supported core is independently evaluated and not excluded by the wrist rules", () => {
    expect(evaluateExercise(getExercise("forearm_plank")!, c).status).toBe("no_known_conflict");
  });

  it("grip-heavy pulls and presses need individual assessment instead of being auto-recommended", () => {
    for (const id of ["seated_cable_row", "lat_pulldown", "machine_chest_press", "db_bicep_curl", "cable_pushdown", "goblet_squat"]) {
      const r = evaluateExercise(getExercise(id)!, c);
      expect(isRecommendable(r.status), id).toBe(false);
    }
  });

  it("every alternative offered is itself evaluated and has no known conflict", () => {
    for (const e of EXERCISES) {
      const r = evaluateExercise(e, c);
      for (const alt of r.alternatives) expect(evaluateBase(getExercise(alt)!, c).status, `${e.id} -> ${alt}`).toBe("no_known_conflict");
    }
  });

  it("alternatives never load the problem demand at the same level", () => {
    const alts = findAlternatives(getExercise("pushup")!, c, EXERCISES, ["wrist_extension_loaded"]);
    for (const a of alts) expect(getExercise(a)!.demands.wrist_extension_loaded ?? 0).toBeLessThan(3);
  });

  it("historical lifting records do not override current restrictions", () => {
    // Historical records are not part of the compatibility context at all.
    const r = evaluateExercise(getExercise("deadlift_barbell")!, c);
    expect(isRecommendable(r.status)).toBe(false);
  });

  it("pain feedback blocks automatic re-suggestion of that exercise", () => {
    const base = ctx();
    expect(evaluateExercise(getExercise("leg_extension")!, base).status).toBe("no_known_conflict");
    const after = ctx({ feedback: [feedback("leg_extension")] });
    expect(isRecommendable(evaluateExercise(getExercise("leg_extension")!, after).status)).toBe(false);
  });

  it("permanent exclusions persist after programme regeneration", () => {
    const withEx = wristCtx({ exclusions: [exclusion("leg_press")] });
    for (let i = 0; i < 2; i++) {
      const prog = instantiateTemplate(PROGRAMME_TEMPLATES[0], "2026-12-01T00:00:00Z", `p${i}`);
      const dayA = prog.days.find((d) => d.label === "Workout A")!;
      const resolved = resolveDay(dayA, withEx, ["gym_machines"]);
      const lp = resolved.find((s) => s.slot.exerciseId === "leg_press")!;
      expect(lp.result!.status).toBe("excluded_by_you");
      expect(lp.recommendable).toBe(false);
    }
  });

  it("swapping for wrist pain never offers another wrist-loading movement at the same level", () => {
    const opts = swapOptions(getExercise("machine_chest_press")!, ctx(), "pain", "wrist");
    for (const o of opts) {
      const d = getExercise(o)!.demands;
      expect((d.wrist_loading ?? 0) === 0 || (d.wrist_loading ?? 0) < 1).toBe(true);
    }
  });

  it("session builder leaves slots empty rather than filling with incompatible moves", () => {
    const s = buildSession({ minutes: 45, focus: "upper", readiness: "continue", equipment: ["gym_machines"] }, c);
    for (const item of s.items) expect(evaluateBase(getExercise(item.exerciseId)!, c).status).toBe("no_known_conflict");
    expect(s.emptySlots.length).toBeGreaterThan(0);
  });
});

describe("neck and back scenario", () => {
  const c = ctx({ injuries: [injury({ name: "Neck and back strain", regions: [{ region: "neck", side: "both" }, { region: "upper_back", side: "both" }], status: "under_assessment" })] });

  it("does not invent restrictions or diagnosis — neck-loading movement is 'insufficient information'", () => {
    const r = evaluateExercise(getExercise("neck_rolls_gentle")!, c);
    expect(r.status).toBe("insufficient_information");
  });

  it("clinician restrictions are respected as clinician exclusions", () => {
    const c2 = ctx({ restrictions: [restriction({ demand: "spinal_loading", maxLevel: 0, kind: "hard", source: "physio", label: "No loaded spinal exercise" })] });
    expect(evaluateExercise(getExercise("deadlift_barbell")!, c2).status).toBe("excluded_clinician");
  });

  it("serious symptoms trigger escalation guidance", () => {
    const a = evaluateRedFlags(["saddle_numbness", "bladder_bowel"], "AU")!;
    expect(a.level).toBe("emergency");
    expect(a.body).toContain("000");
    expect(a.suppressMotivation).toBe(true);
  });
});

describe("multiple limitations", () => {
  it("an exercise that avoids one injury but conflicts with another is not allowed", () => {
    const c = wristCtx({ restrictions: [...wristCtx().restrictions, restriction({ demand: "knee_loading", maxLevel: 1, kind: "hard", label: "Knee: low load only" })] });
    // Leg press has no wrist conflict but loads the knee moderately.
    expect(evaluateExercise(getExercise("leg_press")!, c).status).toBe("excluded_restriction");
    expect(evaluateExercise(getExercise("pushup")!, c).status).toBe("excluded_restriction");
  });
});

describe("missing information", () => {
  it("never treats missing medical information as clearance", () => {
    const r = evaluateExercise(getExercise("walk_easy")!, ctx({ healthDisclosure: "not_answered" }));
    expect(r.status).toBe("no_known_conflict");
    expect(r.caveat).toMatch(/don't know/i);
  });
  it("labels are never 'safe' or 'approved'", () => {
    const r = evaluateExercise(getExercise("walk_easy")!, ctx());
    expect(JSON.stringify(r).toLowerCase()).not.toMatch(/\bsafe\b|approved/);
  });
});

describe("unfamiliar condition", () => {
  it("unsupported conditions don't receive fabricated recommendations", () => {
    const c = ctx({ conditions: [condition({ name: "Rare condition X", category: "other" })] });
    const r = evaluateExercise(getExercise("leg_press")!, c);
    expect(r.status).toBe("requires_assessment");
    expect(r.conflicts[0].message).toMatch(/verified information/);
  });
  it("pregnancy is outside current capabilities", () => {
    const c = ctx({ conditions: [condition({ name: "Pregnancy", category: "pregnancy" })] });
    expect(isRecommendable(evaluateExercise(getExercise("goblet_squat")!, c).status)).toBe(false);
  });
});

describe("AI-generated recommendation scenario", () => {
  it("deterministic guard removes excluded exercises regardless of AI output", () => {
    const c = wristCtx();
    const bad = EXERCISES.filter((e) => !isRecommendable(evaluateExercise(e, c).status)).map((e) => e.id);
    const g = guardAIOutput("Try 3 sets of push-ups today. Then do a forearm plank.", { notRecommendableExerciseIds: bad });
    expect(g.text.toLowerCase()).not.toContain("push-up");
    expect(g.text.toLowerCase()).toContain("forearm plank");
    expect(g.violations.length).toBeGreaterThan(0);
  });
  it("blocks medication changes, diagnoses and restriction advice", () => {
    expect(guardAIOutput("You should increase your thyroxine dose.", { notRecommendableExerciseIds: [] }).blocked).toBe(true);
    expect(guardAIOutput("You probably have sleep apnoea.", { notRecommendableExerciseIds: [] }).blocked).toBe(true);
    expect(guardAIOutput("Eat less than 1000 calories a day.", { notRecommendableExerciseIds: [] }).blocked).toBe(true);
    expect(guardAIOutput("No excuses, burn off dinner.", { notRecommendableExerciseIds: [] }).blocked).toBe(true);
  });
  it("allows mentions that explain an exclusion", () => {
    const g = guardAIOutput("Push-ups are excluded because of your wrist restriction.", { notRecommendableExerciseIds: ["pushup"] });
    expect(g.text).toContain("excluded");
  });
});
