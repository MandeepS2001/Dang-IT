import { hmToMinutes, minutesToHM } from "./time";

/** Gradual bedtime plan: moves from usual toward target by N minutes/week. */
export function bedtimeForWeek(usual: string, target: string, step: number, weeksElapsed: number): string {
  const norm = (hm: string) => { const m = hmToMinutes(hm); return m < 12 * 60 ? m + 24 * 60 : m; }; // treat early-morning as late night
  const u = norm(usual);
  const t = norm(target);
  const dir = Math.sign(t - u);
  const moved = Math.min(Math.abs(t - u), Math.max(0, weeksElapsed) * step);
  return minutesToHM(((u + dir * moved) % (24 * 60) + 24 * 60) % (24 * 60));
}

