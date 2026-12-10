/**
 * Synthetic demonstration data. Used ONLY for profiles explicitly created as
 * "Demo (synthetic)". It describes a fictional person ("Sam") and contains
 * no real user's information. Demo data never appears in other profiles.
 */
import { addDays } from "@/domain/time";
import type { Profile, Settings } from "@/domain/types";
import type { NewRecord } from "@/components/store";
import type { CollectionName } from "./collections";

type Create = <K extends CollectionName>(name: K, rec: NewRecord<K>) => Promise<unknown>;

export async function loadDemoData({ create, saveProfile, saveSettings, profile, settings, today }: { create: Create; saveProfile: (p: Profile) => Promise<void>; saveSettings: (s: Settings) => Promise<void>; profile?: Profile; settings?: Settings; today?: string }) {
  if (!profile || !settings || !today) return;
  await saveProfile({
    ...profile,
    preferredName: "Sam (demo)",
    ageAtSetup: 34,
    ageRecordedOn: today,
    heightCm: 170,
    sexForCalculations: "unspecified",
    goals: ["energy", "sleep", "move_comfortably"],
    healthDisclosure: "some_reported",
    experience: "returning",
    coachingStyle: "gentle",
    equipment: ["dumbbells", "bands", "chair", "mat"],
    environments: ["home", "outdoors"],
    workSchedule: { 0: { working: false }, 1: { working: true, start: "22:00", end: "06:00", note: "Night shift" }, 2: { working: true, start: "22:00", end: "06:00" }, 3: { working: true, start: "22:00", end: "06:00" }, 4: { working: false }, 5: { working: false }, 6: { working: false } },
    sleepSchedule: { usualBedtime: "07:30", usualWake: "14:30", targetBedtime: "07:30", targetWake: "15:00", stepMinutesPerWeek: 15, sleepsDuringDay: true },
    onboardingCompletedAt: new Date().toISOString(),
    ageVerifiedAdult: true,
  });
  await saveSettings({ ...settings, features: { ...settings.features, weight: false } });
  await create("goals", { title: "Have more energy for the kids", category: "energy", priority: 1, status: "active", milestones: [] });
  await create("goals", { title: "Sleep 7 hours after shifts", category: "sleep", priority: 2, status: "active", milestones: [] });
  await create("injuries", { name: "Old knee injury (demo)", regions: [{ region: "knee", side: "left" }], status: "long_term", provenance: "explicit", history: [], comfortableActivities: "Walking, cycling" });
  await create("restrictions", { label: "Avoid high-impact landing (demo)", demand: "impact", side: "left", maxLevel: 1, kind: "hard", source: "self", status: "active", provenance: "explicit" });
  for (let i = 13; i >= 0; i--) {
    const on = addDays(today, -i);
    await create("checkins", { on, sleepQuality: 2 + (i % 3), physicalEnergy: 4 + (i % 4), mentalEnergy: 4 + ((i + 1) % 4), mood: 5 + (i % 3), stress: 6 - (i % 3), tags: ["demo"], symptomFlags: [] });
    await create("sleep", { on, bedtime: "07:45", wake: i % 2 ? "14:00" : "15:00", durationMinutes: i % 2 ? 375 : 435, quality: 2 + (i % 3), notes: "Synthetic demo entry" });
    if (i % 2 === 0) await create("activities", { on, kind: "walk", minutes: 20 + i, source: "manual", notes: "Synthetic demo entry" });
  }
  await create("habits", { title: "Drink water after waking", frequency: "daily", startOn: addDays(today, -13), status: "active" });
}
