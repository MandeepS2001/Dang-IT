/**
 * Analytics from actual records only. Nothing here invents data: missing
 * days are missing, not zero.
 */
import { addDays, daysBetween } from "./time";
import type { ISODate } from "./types";
import { round } from "./calculators";

export interface Point {
  on: ISODate;
  value: number;
}

/** Average multiple readings per local day into one value per day. */
export function dailyMeans(points: Point[]): Point[] {
  const by = new Map<string, number[]>();
  for (const p of points) {
    const arr = by.get(p.on) ?? [];
    arr.push(p.value);
    by.set(p.on, arr);
  }
  return [...by.entries()]
    .map(([on, vals]) => ({ on, value: vals.reduce((a, b) => a + b, 0) / vals.length }))
    .sort((a, b) => (a.on < b.on ? -1 : 1));
}

/** Trailing rolling average over a calendar window, only on days with data. */
export function rollingAverage(points: Point[], windowDays: number): Point[] {
  const daily = dailyMeans(points);
  return daily.map((p) => {
    const from = addDays(p.on, -(windowDays - 1));
    const inWin = daily.filter((q) => q.on >= from && q.on <= p.on);
    return { on: p.on, value: round(inWin.reduce((a, b) => a + b.value, 0) / inWin.length, 2) };
  });
}

/** Least-squares slope in units per day. Needs ≥ 2 distinct days. */
export function slopePerDay(points: Point[]): number | null {
  const daily = dailyMeans(points);
  if (daily.length < 2) return null;
  const x0 = daily[0].on;
  const xs = daily.map((p) => daysBetween(x0, p.on));
  const ys = daily.map((p) => p.value);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

export interface WeightSummary {
  current?: number;
  start?: number;
  lowest?: number;
  highest?: number;
  change?: number;
  changePct?: number;
  avg7?: number;
  avg30?: number;
  weeklyRate?: number | null;
  monthlyRate?: number | null;
  entries: number;
  rateBasisDays?: number;
}

export function weightSummary(points: Point[], today: ISODate): WeightSummary {
  const daily = dailyMeans(points);
  if (!daily.length) return { entries: 0 };
  const values = daily.map((d) => d.value);
  const current = daily[daily.length - 1].value;
  const start = daily[0].value;
  const last = (n: number) => daily.filter((d) => d.on > addDays(today, -n) && d.on <= today);
  const avg = (arr: Point[]) => (arr.length ? round(arr.reduce((a, b) => a + b.value, 0) / arr.length, 1) : undefined);
  const recent28 = last(28);
  const slope = recent28.length >= 4 ? slopePerDay(recent28) : null;
  const slope90 = last(90).length >= 6 ? slopePerDay(last(90)) : null;
  return {
    current: round(current, 1),
    start: round(start, 1),
    lowest: round(Math.min(...values), 1),
    highest: round(Math.max(...values), 1),
    change: round(current - start, 1),
    changePct: round(((current - start) / start) * 100, 1),
    avg7: avg(last(7)),
    avg30: avg(last(30)),
    weeklyRate: slope == null ? null : round(slope * 7, 2),
    monthlyRate: slope90 == null ? null : round(slope90 * 30.44, 2),
    entries: points.length,
    rateBasisDays: recent28.length,
  };
}

/**
 * Optional projection based on a user-chosen illustrative rate range.
 * Returned with an explicit uncertainty band; never shown unless enabled.
 */
export function projectWeeks(current: number, target: number, ratePerWeekLow: number, ratePerWeekHigh: number): { fastWeeks: number; slowWeeks: number } | null {
  const diff = Math.abs(current - target);
  if (!ratePerWeekLow || !ratePerWeekHigh) return null;
  return { fastWeeks: Math.ceil(diff / ratePerWeekHigh), slowWeeks: Math.ceil(diff / ratePerWeekLow) };
}

export interface Correlation {
  r: number;
  n: number;
  strength: "none" | "weak" | "moderate" | "strong";
  sufficient: boolean;
  caveat: string;
}

export const MIN_PAIRS = 10;

export function pearson(pairs: [number, number][]): Correlation {
  const n = pairs.length;
  const caveat = "Correlation doesn't establish cause. Other things in your life may explain both.";
  if (n < MIN_PAIRS) return { r: 0, n, strength: "none", sufficient: false, caveat: `Needs at least ${MIN_PAIRS} days with both values recorded (currently ${n}).` };
  const mx = pairs.reduce((a, p) => a + p[0], 0) / n;
  const my = pairs.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const [x, y] of pairs) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return { r: 0, n, strength: "none", sufficient: false, caveat: "Values didn't vary enough to compare." };
  const r = round(sxy / Math.sqrt(sxx * syy), 2);
  const a = Math.abs(r);
  const strength = a < 0.2 ? "none" : a < 0.4 ? "weak" : a < 0.6 ? "moderate" : "strong";
  return { r, n, strength, sufficient: true, caveat };
}

/** Join two day-keyed series on dates where both exist. */
export function pairByDay(a: Point[], b: Point[]): [number, number][] {
  const mb = new Map(dailyMeans(b).map((p) => [p.on, p.value]));
  return dailyMeans(a)
    .filter((p) => mb.has(p.on))
    .map((p) => [p.value, mb.get(p.on)!]);
}

export function sum(nums: (number | undefined)[]): number {
  return round(nums.reduce<number>((a, b) => a + (b ?? 0), 0), 1);
}

export function mean(nums: number[]): number | undefined {
  return nums.length ? round(nums.reduce((a, b) => a + b, 0) / nums.length, 1) : undefined;
}

export function stdev(nums: number[]): number | undefined {
  if (nums.length < 2) return undefined;
  const m = nums.reduce((a, b) => a + b, 0) / nums.length;
  return round(Math.sqrt(nums.reduce((a, b) => a + (b - m) ** 2, 0) / (nums.length - 1)), 1);
}

/** Consistency of habit completion over scheduled days — missing a day never resets history. */
export function consistency(scheduledDays: ISODate[], completedDays: Set<ISODate>): { done: number; scheduled: number; pct: number } {
  const done = scheduledDays.filter((d) => completedDays.has(d)).length;
  return { done, scheduled: scheduledDays.length, pct: scheduledDays.length ? Math.round((done / scheduledDays.length) * 100) : 0 };
}

export function streak(scheduledDaysDesc: ISODate[], completed: Set<ISODate>, today: ISODate): number {
  let s = 0;
  for (const d of scheduledDaysDesc) {
    if (d === today && !completed.has(d)) continue; // today isn't over yet
    if (completed.has(d)) s++;
    else break;
  }
  return s;
}
