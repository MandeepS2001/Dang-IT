import { describe, expect, it } from "vitest";
import { answerQuestion, type AssistantSnapshot } from "@/domain/assistant";
import { getExercise } from "@/domain/exercises";
import { ctx, wristCtx } from "./helpers";

function snap(p: Partial<AssistantSnapshot> = {}): AssistantSnapshot {
  return {
    today: "2026-12-10", nowHM: "12:00", hideCalories: false, allergies: [], onTheRoad: false, ctx: ctx(), equipment: ["gym_machines", "cables", "treadmill"],
    sleep: [], checkins: [], appointments: [], physioQuestions: [], nextActions: [], safetyActive: false, ...p,
  };
}

describe("rule-based assistant (synthetic data only)", () => {
  it("explains why push-ups are excluded for a wrist restriction", () => {
    const a = answerQuestion("Why was push-up excluded?", snap({ ctx: wristCtx() }));
    expect(a.intent).toBe("exercise_compatibility");
    expect(a.text).toMatch(/Excluded/);
    expect(a.text).toMatch(/won't suggest/);
  });

  it("never lists a non-recommendable exercise in a time-based session", () => {
    const a = answerQuestion("What should I do with 20 minutes?", snap({ ctx: wristCtx() }));
    for (const id of ["pushup", "high_plank", "burpee", "mountain_climber"]) {
      expect(a.bullets?.join(" ") ?? "").not.toContain(getExercise(id)!.name + " —");
    }
  });

  it("puts safety first when red flags are active", () => {
    expect(answerQuestion("How much protein remains?", snap({ safetyActive: true })).intent).toBe("safety");
  });

  it("reports nothing logged rather than zero", () => {
    const a = answerQuestion("How much protein remains?", snap({ proteinTarget: 120 }));
    expect(a.bullets?.[0]).toMatch(/nothing logged/);
  });

  it("filters meal ideas by allergy", () => {
    const a = answerQuestion("What can I eat?", snap({ allergies: [{ allergen: "milk", label: "Milk" }] }));
    expect(a.bullets?.join(" ") ?? "").not.toMatch(/yoghurt|paneer|milk/i);
  });

  it("hides calories in no-numbers mode", () => {
    const a = answerQuestion("What can I eat?", snap({ hideCalories: true }));
    expect(a.bullets?.join(" ") ?? "").not.toMatch(/kcal/);
  });

  it("needs enough sleep data before describing a change", () => {
    expect(answerQuestion("How has my sleep changed?", snap()).text).toMatch(/aren't enough/);
  });
});
