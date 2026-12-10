"use client";
import { useMemo } from "react";
import { useApp } from "./store";
import type { CompatibilityContext } from "@/domain/compatibility";
import { assessReadiness } from "@/domain/readiness";
import { evaluateRedFlags } from "@/domain/safety";
import { addDays } from "@/domain/time";
import type { DaySchedule } from "@/domain/types";

/** Shared derived state for the active profile only. */
export function useDerived() {
  const { data, profile, settings, today, weekday } = useApp();
  return useMemo(() => {
    const checkin = data.checkins.find((c) => c.on === today);
    const lastSleep = [...data.sleep].filter((s) => s.on <= today).sort((a, b) => (a.on < b.on ? 1 : -1))[0];
    const sleepToday = lastSleep?.on === today ? lastSleep : undefined;
    const todaySymptoms = data.symptoms.filter((s) => s.on === today);
    const redFlags = Array.from(new Set(todaySymptoms.flatMap((s) => s.redFlags)));
    const safety = evaluateRedFlags(redFlags, profile.region);
    const recentHard = data.workouts.filter((w) => w.on >= addDays(today, -2) && w.status !== "active").length;
    const readiness = assessReadiness({ checkin, lastSleep: sleepToday, recentHardSessions: recentHard, activeRedFlags: redFlags });
    const ctx: CompatibilityContext = {
      restrictions: data.restrictions,
      exclusions: data.exclusions,
      injuries: data.injuries,
      feedback: data.exerciseFeedback,
      conditions: data.conditions,
      healthDisclosure: profile.healthDisclosure,
      today,
    };
    const foodToday = data.foodEntries.filter((f) => f.on === today);
    const totals = foodToday.reduce(
      (a, f) => ({ kcal: a.kcal + (f.kcal ?? 0) * f.quantity, protein: a.protein + (f.protein ?? 0) * f.quantity, carbs: a.carbs + (f.carbs ?? 0) * f.quantity, fat: a.fat + (f.fat ?? 0) * f.quantity, fibre: a.fibre + (f.fibre ?? 0) * f.quantity }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
    );
    const water = data.hydration.filter((h) => h.on === today).reduce((a, h) => a + h.ml, 0);
    const targets = data.nutritionTargets[0];
    const daySchedule: DaySchedule = profile.workSchedule[weekday as 0] ?? { working: false };
    const activeProgramme = data.programmes.find((p) => p.status === "active");
    const plannedDay = activeProgramme?.days.find((d) => d.weekday === weekday && !d.optional);
    const optionalDay = activeProgramme?.days.find((d) => d.weekday === weekday && d.optional);
    const activeWorkout = data.workouts.find((w) => w.status === "active");
    const plan = data.dayPlans.find((p) => p.on === today);
    return { checkin, lastSleep, sleepToday, todaySymptoms, redFlags, safety, readiness, ctx, foodToday, totals, water, targets, daySchedule, activeProgramme, plannedDay, optionalDay, activeWorkout, plan, settings };
  }, [data, profile, settings, today, weekday]);
}

export function fmtNum(n: number | undefined, dp = 0): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: dp, minimumFractionDigits: 0 });
}
