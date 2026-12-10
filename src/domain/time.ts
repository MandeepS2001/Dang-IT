/**
 * Time-zone aware date helpers. Records store UTC instants (`at`) and the
 * user's local calendar date (`on`) computed with the user's own time zone,
 * so daylight-saving changes and non-Melbourne users are handled correctly.
 */
import type { ISODate } from "./types";

export function localDateKey(instant: Date, timeZone: string): ISODate {
  // en-CA formats as YYYY-MM-DD
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function localTimeHM(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h}:${m}`;
}

/** Day of week (0 = Sunday) of the local calendar date in a time zone. */
export function localWeekday(instant: Date, timeZone: string): number {
  const key = localDateKey(instant, timeZone);
  return weekdayOfKey(key);
}

export function weekdayOfKey(key: ISODate): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(key: ISODate, days: number): ISODate {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function dateRange(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  const n = daysBetween(start, end);
  for (let i = 0; i <= n; i++) out.push(addDays(start, i));
  return out;
}

export function startOfWeek(key: ISODate, weekStartsOn: 0 | 1 = 1): ISODate {
  const wd = weekdayOfKey(key);
  const diff = (wd - weekStartsOn + 7) % 7;
  return addDays(key, -diff);
}

export function hmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToHM(mins: number): string {
  const n = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

/** Minutes slept between a bedtime and a wake time, handling midnight crossings. */
export function sleepDuration(bedtime: string, wake: string): number {
  let d = hmToMinutes(wake) - hmToMinutes(bedtime);
  if (d <= 0) d += 1440;
  return d;
}

/** Is `now` (HH:mm) inside [start, end), supporting windows that cross midnight. */
export function inWindow(now: string, start: string, end: string): boolean {
  const n = hmToMinutes(now);
  const s = hmToMinutes(start);
  const e = hmToMinutes(end);
  return s <= e ? n >= s && n < e : n >= s || n < e;
}

export function ageFrom(dob: ISODate, today: ISODate): number {
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age--;
  return age;
}

/**
 * Best-known age: computed from a confirmed date of birth, otherwise from the
 * age recorded at setup plus birthdays that have passed since (when the
 * birthday month/day is known). Returns undefined if nothing is known.
 */
export function currentAge(p: { dateOfBirth?: string; ageAtSetup?: number; ageRecordedOn?: string; birthdayMonthDay?: string }, today: ISODate): number | undefined {
  if (p.dateOfBirth) return ageFrom(p.dateOfBirth, today);
  if (p.ageAtSetup == null || !p.ageRecordedOn) return p.ageAtSetup;
  if (!p.birthdayMonthDay) return p.ageAtSetup;
  let age = p.ageAtSetup;
  const startYear = Number(p.ageRecordedOn.slice(0, 4));
  const endYear = Number(today.slice(0, 4));
  for (let y = startYear; y <= endYear; y++) {
    const bday = `${y}-${p.birthdayMonthDay}`;
    if (bday > p.ageRecordedOn && bday <= today) age++;
  }
  return age;
}

export function formatDateKey(key: ISODate, locale = "en-AU", opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function partOfDay(hm: string): "night" | "morning" | "afternoon" | "evening" {
  const m = hmToMinutes(hm);
  if (m < 5 * 60) return "night";
  if (m < 12 * 60) return "morning";
  if (m < 17 * 60) return "afternoon";
  if (m < 22 * 60) return "evening";
  return "night";
}
