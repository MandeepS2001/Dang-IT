/**
 * CSV import for weight, steps and sleep — the web app's route for data from
 * scales, phones and wearables (which a web page cannot read directly).
 *
 * Pure: takes parsed rows, returns validated records plus row-level issues.
 * Rows are matched to columns by header name (case-insensitive, several aliases).
 * Imported records are marked source "import" and are never merged silently
 * with manual entries: a row is a duplicate only when the same day already has
 * an entry with the same value, and duplicates are skipped.
 */
import type { ActivityEntry, SleepEntry, WeightEntry } from "@/domain/types";

export type CsvKind = "weight" | "steps" | "sleep";

export interface CsvImportResult<T> {
  records: T[];
  issues: string[];
  duplicates: number;
  total: number;
}

const MAX_ROWS = 20000;

function pick(row: Record<string, string>, names: string[]): string | undefined {
  const keys = Object.keys(row);
  for (const n of names) {
    const k = keys.find((x) => x.trim().toLowerCase() === n);
    if (k !== undefined && row[k]?.trim() !== "") return row[k].trim();
  }
  return undefined;
}

/** Accepts YYYY-MM-DD, YYYY-MM-DDTHH:mm…, or DD/MM/YYYY (day first). */
export function parseDateCell(v: string): string | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  let y: number, m: number, d: number;
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else {
    const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    if (!dmy) return undefined;
    [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function num(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

const DATE = ["date", "day", "on", "start date", "startdate"];

export function importWeights(rows: Record<string, string>[], unit: "kg" | "lb", today: string, existing: WeightEntry[]): CsvImportResult<Omit<WeightEntry, "id" | "createdAt" | "updatedAt">> {
  const out: CsvImportResult<Omit<WeightEntry, "id" | "createdAt" | "updatedAt">> = { records: [], issues: [], duplicates: 0, total: rows.length };
  if (rows.length > MAX_ROWS) return { ...out, issues: [`Too many rows (limit ${MAX_ROWS}).`] };
  const seen = new Set(existing.map((e) => `${e.on}|${e.kg.toFixed(1)}`));
  rows.forEach((r, i) => {
    const on = parseDateCell(pick(r, DATE) ?? "");
    const raw = num(pick(r, ["weight", "kg", "lb", "lbs", "weight (kg)", "weight (lb)", "body mass", "value"]));
    if (!on) return void out.issues.push(`Row ${i + 2}: missing or unreadable date.`);
    if (on > today) return void out.issues.push(`Row ${i + 2}: date is in the future.`);
    if (raw === undefined) return void out.issues.push(`Row ${i + 2}: missing weight.`);
    const kg = Math.round((unit === "lb" ? raw / 2.20462 : raw) * 10) / 10;
    if (kg < 20 || kg > 400) return void out.issues.push(`Row ${i + 2}: ${raw} ${unit} looks out of range — skipped.`);
    const key = `${on}|${kg.toFixed(1)}`;
    if (seen.has(key)) return void out.duplicates++;
    seen.add(key);
    out.records.push({ at: `${on}T12:00:00.000Z`, on, kg, source: "import", notes: "Imported from CSV" });
  });
  return out;
}

export function importSteps(rows: Record<string, string>[], today: string, existing: ActivityEntry[]): CsvImportResult<Omit<ActivityEntry, "id" | "createdAt" | "updatedAt">> {
  const out: CsvImportResult<Omit<ActivityEntry, "id" | "createdAt" | "updatedAt">> = { records: [], issues: [], duplicates: 0, total: rows.length };
  if (rows.length > MAX_ROWS) return { ...out, issues: [`Too many rows (limit ${MAX_ROWS}).`] };
  const seen = new Set(existing.filter((e) => e.kind === "steps").map((e) => `${e.on}|${e.steps}`));
  rows.forEach((r, i) => {
    const on = parseDateCell(pick(r, DATE) ?? "");
    const steps = num(pick(r, ["steps", "step count", "stepcount", "value"]));
    if (!on) return void out.issues.push(`Row ${i + 2}: missing or unreadable date.`);
    if (on > today) return void out.issues.push(`Row ${i + 2}: date is in the future.`);
    if (steps === undefined || steps < 0 || steps > 150000 || !Number.isInteger(steps)) return void out.issues.push(`Row ${i + 2}: steps missing or out of range.`);
    const key = `${on}|${steps}`;
    if (seen.has(key)) return void out.duplicates++;
    seen.add(key);
    out.records.push({ on, kind: "steps", steps, source: "import", notes: "Imported from CSV" });
  });
  return out;
}

const HM = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function importSleep(rows: Record<string, string>[], today: string, existing: SleepEntry[]): CsvImportResult<Omit<SleepEntry, "id" | "createdAt" | "updatedAt">> {
  const out: CsvImportResult<Omit<SleepEntry, "id" | "createdAt" | "updatedAt">> = { records: [], issues: [], duplicates: 0, total: rows.length };
  if (rows.length > MAX_ROWS) return { ...out, issues: [`Too many rows (limit ${MAX_ROWS}).`] };
  const seen = new Set(existing.map((e) => e.on));
  rows.forEach((r, i) => {
    const on = parseDateCell(pick(r, ["wake date", ...DATE]) ?? "");
    const bedtime = pick(r, ["bedtime", "bed time", "sleep start"]);
    const wake = pick(r, ["wake", "wake time", "waketime", "sleep end"]);
    const hours = num(pick(r, ["hours", "duration (h)", "sleep hours"]));
    const minutes = num(pick(r, ["minutes", "duration (min)", "duration", "sleep minutes"]));
    const quality = num(pick(r, ["quality", "sleep quality"]));
    if (!on) return void out.issues.push(`Row ${i + 2}: missing or unreadable date.`);
    if (on > today) return void out.issues.push(`Row ${i + 2}: date is in the future.`);
    if (bedtime && !HM.test(bedtime)) return void out.issues.push(`Row ${i + 2}: bedtime must be HH:mm.`);
    if (wake && !HM.test(wake)) return void out.issues.push(`Row ${i + 2}: wake time must be HH:mm.`);
    const durationMinutes = minutes !== undefined ? Math.round(minutes) : hours !== undefined ? Math.round(hours * 60) : undefined;
    if (durationMinutes !== undefined && (durationMinutes < 0 || durationMinutes > 24 * 60)) return void out.issues.push(`Row ${i + 2}: duration out of range.`);
    if (!bedtime && !wake && durationMinutes === undefined) return void out.issues.push(`Row ${i + 2}: no bedtime, wake time or duration.`);
    if (quality !== undefined && (quality < 1 || quality > 5)) return void out.issues.push(`Row ${i + 2}: quality must be 1–5.`);
    if (seen.has(on)) return void out.duplicates++;
    seen.add(on);
    out.records.push({ on, bedtime, wake, durationMinutes, quality, notes: "Imported from CSV" });
  });
  return out;
}
