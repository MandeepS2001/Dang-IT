import { describe, expect, it } from "vitest";
import { parseCSV } from "@/data/bundle";
import { importSleep, importSteps, importWeights, parseDateCell } from "@/data/csv-import";
import type { WeightEntry } from "@/domain/types";

const TODAY = "2026-12-10";

describe("CSV import (synthetic data)", () => {
  it("parses ISO and day-first dates and rejects impossible ones", () => {
    expect(parseDateCell("2026-03-04")).toBe("2026-03-04");
    expect(parseDateCell("2026-03-04T07:15:00Z")).toBe("2026-03-04");
    expect(parseDateCell("4/3/2026")).toBe("2026-03-04");
    expect(parseDateCell("31/02/2026")).toBeUndefined();
    expect(parseDateCell("March 4")).toBeUndefined();
  });

  it("imports weights, converts pounds with one decimal, flags bad rows", () => {
    const rows = parseCSV("Date,Weight\n2026-11-01,200\n2026-11-02,\n2026-11-03,5\n2027-01-01,200\n");
    const r = importWeights(rows, "lb", TODAY, []);
    expect(r.records).toHaveLength(1);
    expect(r.records[0]).toMatchObject({ on: "2026-11-01", kg: 90.7, source: "import" });
    expect(r.issues).toHaveLength(3);
  });

  it("skips weights already recorded on the same day with the same value", () => {
    const existing = [{ id: "w1", on: "2026-11-01", kg: 80, at: "", source: "manual", createdAt: "", updatedAt: "" }] as WeightEntry[];
    const r = importWeights(parseCSV("date,kg\n2026-11-01,80\n2026-11-01,80.4\n2026-11-02,80\n2026-11-02,80\n"), "kg", TODAY, existing);
    expect(r.duplicates).toBe(2);
    expect(r.records.map((x) => x.kg)).toEqual([80.4, 80]);
  });

  it("imports steps and rejects non-integers and negatives", () => {
    const r = importSteps(parseCSV("Date,Steps\n2026-11-01,lots\n2026-11-02,-3\n2026-11-03,12.5\n"), TODAY, []);
    expect(r.records).toEqual([]);
    expect(r.issues).toHaveLength(3);
    const ok = importSteps(parseCSV('date,steps\n2026-11-01,"8,412"\n'), TODAY, []);
    expect(ok.records[0]).toMatchObject({ kind: "steps", steps: 8412, source: "import" });
  });

  it("imports sleep from hours or times, one entry per wake date", () => {
    const r = importSleep(parseCSV("date,bedtime,wake,hours,quality\n2026-11-01,23:40,07:10,7.5,3\n2026-11-01,,,6,\n2026-11-02,25:00,,,\n2026-11-03,,,,\n"), TODAY, []);
    expect(r.records).toHaveLength(1);
    expect(r.records[0]).toMatchObject({ on: "2026-11-01", bedtime: "23:40", wake: "07:10", durationMinutes: 450, quality: 3 });
    expect(r.duplicates).toBe(1);
    expect(r.issues).toHaveLength(2);
  });
});
