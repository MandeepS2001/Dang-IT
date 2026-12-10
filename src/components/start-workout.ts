"use client";
import { useRouter } from "next/navigation";
import { useApp, uid } from "./store";
import { getExercise } from "@/domain/exercises";
import type { WorkoutExerciseLog, WorkoutSession } from "@/domain/types";

export function useStartWorkout() {
  const { create, today } = useApp();
  const router = useRouter();
  return async (title: string, items: { exerciseId: string; sets?: number }[], extra: Partial<WorkoutSession> = {}) => {
    const exercises: WorkoutExerciseLog[] = items.map((i) => {
      const e = getExercise(i.exerciseId);
      const n = e?.timeBased ? 1 : Math.max(1, i.sets ?? 2);
      return { id: uid(), exerciseId: i.exerciseId, sets: Array.from({ length: n }, () => ({ id: uid(), kind: "working" as const, done: false })) };
    });
    const s = await create("workouts", { on: today, title, startedAt: new Date().toISOString(), pausedMs: 0, status: "active", exercises, ...extra });
    router.push(`/strong/workout?id=${s.id}`);
  };
}

