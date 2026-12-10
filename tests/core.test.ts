import { describe, expect, it } from "vitest";
import { bmi, bmrMifflin, calorieTarget, macroSplit, oneRepMax, trainingVolume, kcalToKj, kjToKcal, waistToHeight } from "@/domain/calculators";
import { localDateKey, localTimeHM, sleepDuration, inWindow, addDays, currentAge, startOfWeek } from "@/domain/time";
import { rollingAverage, weightSummary, pearson, dailyMeans, consistency, streak } from "@/domain/analytics";
import { checkMedication, possibleOverdoseGuidance, safetyInfo, containsBannedLanguage, MISSED_DOSE_GUIDANCE } from "@/domain/safety";
import { assessReadiness } from "@/domain/readiness";
import { extractFromText } from "@/domain/extraction";
import { FOODS, MEAL_TEMPLATES, filterTemplates, screenAllergens, templateAllergyScreen } from "@/domain/foods";
import { pickMessage, suggestPriorities } from "@/domain/coach";
import { EXERCISES } from "@/domain/exercises";
import type { CheckIn } from "@/domain/types";

describe("calculators", () => {
  it("Mifflin–St Jeor matches the published equation", () => {
    // 10*123 + 6.25*178 - 5*25 + 5 = 2222.5
    expect(bmrMifflin(123, 178, 25, "male").value).toBe(2223);
    expect(bmrMifflin(60, 165, 30, "female").value).toBe(Math.round(600 + 1031.25 - 150 - 161));
  });
  it("BMI rounds to one decimal", () => expect(bmi(123, 178).value).toBe(38.8));
  it("calorie target never goes below floor and is off when restriction is a concern", () => {
    expect(calorieTarget(1700, "loss", { bmr: 1400 }).value).toBe(1500);
    expect(calorieTarget(2800, "loss", { restrictionConcern: true }).value).toBeNull();
  });
  it("macro split adds up to the energy target", () => {
    const m = macroSplit(2200, 150, 0.2864);
    expect(Math.abs(m.protein * 4 + m.carbs * 4 + m.fat * 9 - 2200)).toBeLessThan(10);
  });
  it("e1RM uses Epley and Brzycki", () => {
    const r = oneRepMax(100, 5);
    expect(r.value).toBe(116.7);
    expect(r.brzycki).toBe(112.5);
  });
  it("training volume counts only completed working sets (decimal-safe)", () => {
    expect(trainingVolume([{ kg: 22.5, reps: 10, done: true }, { kg: 22.5, reps: 10, done: false }, { kg: 10, reps: 10, done: true, kind: "warmup" }])).toBe(225);
    expect(trainingVolume([{ kg: 0.1, reps: 3, done: true }])).toBe(0.3);
  });
  it("kJ/kcal conversion", () => {
    expect(kcalToKj(2200)).toBe(9205);
    expect(kjToKcal(9205)).toBe(2200);
  });
  it("waist-to-height", () => expect(waistToHeight(89, 178).value).toBe(0.5));
});

describe("time zones and daylight saving", () => {
  it("groups by the user's local date, not UTC", () => {
    const instant = new Date("2026-12-09T14:30:00Z"); // 01:30 on 10 Dec in Melbourne (AEDT, +11)
    expect(localDateKey(instant, "Australia/Melbourne")).toBe("2026-12-10");
    expect(localDateKey(instant, "America/New_York")).toBe("2026-12-09");
  });
  it("handles the Melbourne DST transition (first Sunday of October)", () => {
    // 2026-10-04 02:00 AEST -> 03:00 AEDT. 16:30Z on 3 Oct = 02:30 AEST? Clock jumps; 16:00Z = 03:00 AEDT
    expect(localTimeHM(new Date("2026-10-03T15:59:00Z"), "Australia/Melbourne")).toBe("01:59");
    expect(localTimeHM(new Date("2026-10-03T16:00:00Z"), "Australia/Melbourne")).toBe("03:00");
  });
  it("sleep duration across midnight and night-shift windows", () => {
    expect(sleepDuration("01:00", "07:45")).toBe(405);
    expect(sleepDuration("09:00", "16:00")).toBe(420); // day sleeper
    expect(inWindow("02:00", "22:00", "06:00")).toBe(true);
    expect(inWindow("12:00", "22:00", "06:00")).toBe(false);
  });
  it("date arithmetic across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(startOfWeek("2026-12-10", 1)).toBe("2026-12-07");
  });
  it("age advances on the birthday without needing a birth year", () => {
    const p = { ageAtSetup: 25, ageRecordedOn: "2026-12-01", birthdayMonthDay: "12-12" };
    expect(currentAge(p, "2026-12-11")).toBe(25);
    expect(currentAge(p, "2026-12-12")).toBe(26);
    expect(currentAge({ dateOfBirth: "2000-06-15" }, "2026-06-14")).toBe(25);
  });
});

describe("analytics never invents data", () => {
  const pts = [
    { on: "2026-12-01", value: 123 },
    { on: "2026-12-01", value: 122 },
    { on: "2026-12-03", value: 122.4 },
    { on: "2026-12-08", value: 121.6 },
  ];
  it("multiple readings per day are averaged; missing days stay missing", () => {
    const d = dailyMeans(pts);
    expect(d).toHaveLength(3);
    expect(d[0].value).toBe(122.5);
  });
  it("rolling averages only use recorded days", () => {
    const r = rollingAverage(pts, 7);
    expect(r[1].value).toBeCloseTo((122.5 + 122.4) / 2, 2);
    expect(r[2].value).toBeCloseTo((122.4 + 121.6) / 2, 2); // 12-01 outside 7-day window
  });
  it("rate isn't computed with too few points", () => {
    const s = weightSummary(pts, "2026-12-10");
    expect(s.weeklyRate).toBeNull();
    expect(s.start).toBe(122.5);
  });
  it("correlation requires a minimum sample and reports n", () => {
    expect(pearson([[1, 2], [2, 3]]).sufficient).toBe(false);
    const pairs: [number, number][] = Array.from({ length: 12 }, (_, i) => [i, i * 2 + (i % 2)]);
    const c = pearson(pairs);
    expect(c.sufficient).toBe(true);
    expect(c.n).toBe(12);
    expect(c.caveat).toMatch(/cause/);
  });
  it("missing a day never erases history", () => {
    const sched = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
    expect(consistency(sched, new Set(["2026-12-01", "2026-12-02", "2026-12-04"])).pct).toBe(75);
    expect(streak([...sched].reverse(), new Set(["2026-12-03", "2026-12-04"]), "2026-12-05")).toBe(2);
  });
});

describe("medication safety", () => {
  it("flags thyroxine recorded in mg and keeps reminders off", () => {
    const r = checkMedication({ name: "Thyroxine", dose: 25, unit: "mg", verified: false });
    expect(r.level).toBe("warning");
    expect(r.remindersAllowed).toBe(false);
    expect(r.messages.join(" ")).toMatch(/micrograms/);
  });
  it("does not allow reminders until verified", () => {
    expect(checkMedication({ name: "Thyroxine", dose: 25, unit: "mcg", verified: false }).remindersAllowed).toBe(false);
    expect(checkMedication({ name: "Thyroxine", dose: 25, unit: "mcg", verified: true }).remindersAllowed).toBe(true);
  });
  it("possible overdose guidance gives the Australian Poisons Information Centre number", () => {
    expect(possibleOverdoseGuidance("AU").body).toContain("13 11 26");
  });
  it("never recommends an extra dose", () => expect(MISSED_DOSE_GUIDANCE).toMatch(/never advises taking an extra dose/));
  it("does not hardcode Australian numbers globally", () => {
    expect(safetyInfo("US").emergency).toBe("911");
    expect(safetyInfo("ZZ").emergency).toBe("your local emergency number");
  });
});

describe("readiness", () => {
  const ci = (p: Partial<CheckIn>): CheckIn => ({ id: "c", createdAt: "", updatedAt: "", on: "2026-12-10", tags: [], symptomFlags: [], ...p });
  it("unwell means rest, never a workout", () => expect(assessReadiness({ checkin: ci({ unwell: true }) }).level).toBe("rest"));
  it("low sleep and energy suggest minimum day", () => {
    const r = assessReadiness({ checkin: ci({ physicalEnergy: 2, mentalEnergy: 2, soreness: 8 }), lastSleep: { id: "s", createdAt: "", updatedAt: "", on: "2026-12-10", durationMinutes: 280 } });
    expect(r.level).toBe("minimum_day");
    expect(r.reasons.length).toBeGreaterThan(1);
  });
  it("red flags override everything", () => expect(assessReadiness({ checkin: ci({ physicalEnergy: 9 }), activeRedFlags: ["chest_pain"] }).level).toBe("urgent"));
  it("is explicit about not being clinical", () => expect(assessReadiness({}).disclaimer).toMatch(/not a clinical measurement/));
});

describe("conversational extraction", () => {
  it("identifies items from the example without diagnosing", () => {
    const x = extractFromText("I work night shifts, have two children, barely sleep, have an old knee injury and cannot afford a gym. I just want to have more energy.");
    const keys = x.map((i) => i.key);
    expect(keys).toEqual(expect.arrayContaining(["shift_pattern", "caring", "sleep_observation", "injury_knee", "gym_access", "goal_energy"]));
    expect(JSON.stringify(x).toLowerCase()).not.toMatch(/insomnia|disorder|diagnos/);
  });
});

describe("nutrition & allergies", () => {
  const peanut = [{ allergen: "peanut", label: "Peanut" }];
  it("never suggests a template containing a known allergen", () => {
    const res = filterTemplates(MEAL_TEMPLATES, peanut, {});
    expect(res.find((t) => t.id === "oats_pb")).toBeUndefined();
  });
  it("gluten allergy also blocks wheat", () => {
    expect(screenAllergens(FOODS.find((f) => f.id === "roti")!, [{ allergen: "gluten", label: "Gluten" }]).status).toBe("contains");
  });
  it("uncertain ingredient data is surfaced as uncertain, not safe", () => {
    expect(screenAllergens(FOODS.find((f) => f.id === "ready_meal")!, peanut).status).toBe("uncertain");
    expect(templateAllergyScreen(MEAL_TEMPLATES.find((t) => t.id === "ready_meal_t")!, peanut).status).toBe("uncertain");
  });
  it("On the Road with no fridge only returns shelf-stable or buy-and-eat options", () => {
    const r = filterTemplates(MEAL_TEMPLATES, [], { onTheRoad: true, noFridge: true });
    expect(r.length).toBeGreaterThan(0);
    for (const t of r) expect(["shelf_stable", "buy_and_eat", "none"]).toContain(t.storage);
  });
  it("every food is labelled with a source and verification status", () => {
    for (const f of FOODS) {
      expect(f.source).toBeTruthy();
      expect(["verified", "estimated", "user_entered", "imported", "unconfirmed"]).toContain(f.verification);
    }
  });
});

describe("language", () => {
  it("no banned phrases in coaching or exercise content", () => {
    const corpus = JSON.stringify(EXERCISES) + JSON.stringify(MEAL_TEMPLATES);
    expect(containsBannedLanguage(corpus)).toEqual([]);
    for (const style of ["gentle", "energetic", "structured", "performance", "balanced"] as const) {
      for (let seed = 0; seed < 20; seed++) {
        const m = pickMessage({ style, lowEnergy: seed % 2 === 0, minimumDay: false, difficultDay: false, workday: true, afterWork: seed % 3 === 0, partOfDay: "morning", daySeed: seed });
        if (m) expect(containsBannedLanguage(m)).toEqual([]);
      }
    }
  });
  it("safety alerts suppress motivational messages", () => {
    expect(pickMessage({ style: "energetic", lowEnergy: false, minimumDay: false, difficultDay: false, workday: false, afterWork: false, partOfDay: "morning", daySeed: 1, safety: { level: "emergency", title: "", body: "", actions: [], stopExercise: true, suppressMotivation: true } })).toBeNull();
  });
  it("minimum day priorities are achievable and include rest", () => {
    const p = suggestPriorities({ goals: [], profile: {} as never, minimumDay: true, workday: true, physioActive: false, medsActive: true, nutritionOn: true });
    expect(p.length).toBeLessThanOrEqual(4);
    expect(p.map((x) => x.text).join(" ")).toMatch(/Rest/);
  });
});
