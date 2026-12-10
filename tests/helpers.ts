import type { CompatibilityContext } from "@/domain/compatibility";
import type { Condition, ExerciseExclusion, ExerciseFeedback, Injury, MovementRestriction } from "@/domain/types";

const NOW = "2026-12-01T00:00:00.000Z";
let n = 0;
const id = (p: string) => `${p}_${++n}`;

export function restriction(p: Partial<MovementRestriction> & Pick<MovementRestriction, "demand">): MovementRestriction {
  return {
    id: id("r"), createdAt: NOW, updatedAt: NOW, label: p.label ?? p.demand, side: "both", maxLevel: 0, kind: "hard", source: "self",
    status: "active", provenance: "explicit", ...p,
  };
}

export function injury(p: Partial<Injury> & Pick<Injury, "regions">): Injury {
  return { id: id("i"), createdAt: NOW, updatedAt: NOW, name: p.name ?? "Injury", status: "active", provenance: "explicit", history: [], ...p };
}

export function condition(p: Partial<Condition> & Pick<Condition, "category" | "name">): Condition {
  return { id: id("c"), createdAt: NOW, updatedAt: NOW, diagnosisConfirmed: false, provenance: "explicit", status: "active", trackers: [], ...p };
}

export function exclusion(exerciseId: string, source: ExerciseExclusion["source"] = "self"): ExerciseExclusion {
  return { id: id("x"), createdAt: NOW, updatedAt: NOW, exerciseId, reason: "Test exclusion", permanent: true, source };
}

export function feedback(exerciseId: string, kind: ExerciseFeedback["kind"] = "discomfort"): ExerciseFeedback {
  return { id: id("f"), createdAt: NOW, updatedAt: NOW, exerciseId, on: "2026-12-01", kind, region: "wrist", side: "right" };
}

export function ctx(p: Partial<CompatibilityContext> = {}): CompatibilityContext {
  return { restrictions: [], exclusions: [], injuries: [], feedback: [], conditions: [], healthDisclosure: "some_reported", today: "2026-12-10", ...p };
}

/** Synthetic "experienced lifter with a right-wrist extension restriction" — NOT real user data. */
export function wristCtx(extra: Partial<CompatibilityContext> = {}): CompatibilityContext {
  return ctx({
    injuries: [injury({ name: "Old right wrist injury", regions: [{ region: "wrist", side: "right" }], status: "long_term" })],
    restrictions: [
      restriction({ demand: "wrist_extension_loaded", side: "right", maxLevel: 0, kind: "hard", label: "No loaded wrist extension" }),
      restriction({ demand: "hand_supported_bodyweight", side: "right", maxLevel: 0, kind: "hard", label: "No palm-supported bodyweight" }),
      restriction({ demand: "grip", side: "right", maxLevel: 1, kind: "conditional", label: "Grip load needs individual assessment" }),
      restriction({ demand: "wrist_loading", side: "right", maxLevel: 1, kind: "conditional", label: "Wrist stabilisation load needs assessment" }),
      restriction({ demand: "wrist_flexion_loaded", side: "right", maxLevel: 0, kind: "conditional", label: "Loaded wrist flexion needs assessment" }),
    ],
    ...extra,
  });
}
