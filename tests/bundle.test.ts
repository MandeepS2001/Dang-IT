import { describe, expect, it } from "vitest";
import { parseBundle, makeBundle, toCSV, parseCSV } from "@/data/bundle";

describe("import/export bundles", () => {
  it("round-trips a backup", () => {
    const b = makeBundle("backup", { weights: [{ id: "w1", on: "2026-12-01", kg: 80, at: "x", createdAt: "a", updatedAt: "b" }] });
    const p = parseBundle(JSON.stringify(b));
    expect(p.ok).toBe(true);
    expect(p.counts[0]).toMatchObject({ collection: "weights", valid: 1 });
  });
  it("rejects non-bundles and future versions", () => {
    expect(parseBundle("{}").ok).toBe(false);
    expect(parseBundle("not json").ok).toBe(false);
    expect(parseBundle(JSON.stringify({ format: "dangit.bundle", version: 99, records: {} })).ok).toBe(false);
  });
  it("strips owner fields and prototype-pollution keys", () => {
    const text = '{"format":"dangit.bundle","version":1,"records":{"weights":[{"id":"w1","userId":"someone-else","user_id":"x","__proto__":{"polluted":true},"kg":1}]}}';
    const p = parseBundle(text);
    const rec = p.bundle!.records.weights![0] as Record<string, unknown>;
    expect(rec.userId).toBeUndefined();
    expect(rec.user_id).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it("rejects invalid ids and reports duplicates", () => {
    const p = parseBundle(JSON.stringify({ format: "dangit.bundle", version: 1, records: { weights: [{ id: "../../etc" }, { id: "ok1" }, { id: "ok1" }] } }), { weights: new Set(["ok1"]) });
    expect(p.counts[0].valid).toBe(1);
    expect(p.counts[0].duplicates).toBe(1);
    expect(p.issues.length).toBe(2);
  });
  it("ignores unknown collections", () => {
    const p = parseBundle(JSON.stringify({ format: "dangit.bundle", version: 1, records: { users: [{ id: "a" }], weights: [{ id: "b" }] } }));
    expect(p.issues[0].message).toMatch(/Unknown/);
  });
  it("CSV export neutralises formula injection and round-trips", () => {
    const csv = toCSV([{ a: "=HYPERLINK(1)", b: 'he said "hi", ok' }]);
    expect(csv).toContain("'=HYPERLINK(1)");
    const back = parseCSV(csv);
    expect(back[0].b).toBe('he said "hi", ok');
  });
});
