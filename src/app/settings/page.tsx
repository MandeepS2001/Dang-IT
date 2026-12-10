"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Briefcase, Dumbbell, Eye, Layers, Palette, Save, User } from "lucide-react";
import { useApp } from "@/components/store";
import { NAV } from "@/components/nav";
import { Button, Card, Chip, Input, Notice, PageHeader, Select, Toggle, toast, num } from "@/components/ui";
import type { CoachingStyle, EquipmentKey, Environment, ExperienceLevel, Profile, Settings, WeekSchedule } from "@/domain/types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const EQUIPMENT: EquipmentKey[] = ["none", "gym_machines", "cables", "dumbbells", "barbell", "kettlebell", "bands", "treadmill", "stationary_bike", "rower", "bench", "chair", "wall", "mat", "pool"];
const ENVIRONMENTS: Environment[] = ["gym", "home", "outdoors", "work", "pool"];
const COACHING: { value: CoachingStyle; label: string }[] = [
  { value: "gentle", label: "Gentle and supportive" }, { value: "practical", label: "Practical and straightforward" }, { value: "energetic", label: "Energetic and encouraging" },
  { value: "structured", label: "Structured, without shame" }, { value: "performance", label: "Performance-focused" }, { value: "reflective", label: "Reflective" },
  { value: "minimal", label: "Minimal" }, { value: "data", label: "Data-focused" }, { value: "adaptive", label: "Adaptive" }, { value: "balanced", label: "A balance of everything" },
];
const EXPERIENCE: { value: ExperienceLevel; label: string }[] = [
  { value: "new", label: "New to exercise" }, { value: "beginner", label: "Beginner" }, { value: "recreational", label: "Recreationally active" },
  { value: "previously_active", label: "Previously active" }, { value: "returning", label: "Returning after a break" }, { value: "intermediate", label: "Intermediate" },
  { value: "experienced", label: "Experienced" }, { value: "competitive", label: "Competitive athlete" }, { value: "returning_injury", label: "Returning after injury" },
  { value: "supervised", label: "Exercising under professional supervision" },
];

function age(dob?: string): number | undefined {
  if (!dob) return undefined;
  const d = new Date(dob + "T12:00:00");
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}

export default function SettingsPage() {
  const app = useApp();
  const [p, setP] = useState<Profile>(app.profile);
  const [s, setS] = useState<Settings>(app.settings);
  useEffect(() => setP(app.profile), [app.profile]);
  useEffect(() => setS(app.settings), [app.settings]);
  const dirty = JSON.stringify(p) !== JSON.stringify(app.profile) || JSON.stringify(s) !== JSON.stringify(app.settings);

  async function save() {
    await app.saveProfile(p);
    await app.saveSettings(s);
    await app.audit("settings_changed");
    toast("Settings saved");
  }
  const setDay = (i: number, patch: Partial<WeekSchedule[0]>) => setP({ ...p, workSchedule: { ...p.workSchedule, [i]: { ...p.workSchedule[i as 0], ...patch } } });
  const toggleIn = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const notifSupported = typeof window !== "undefined" && "Notification" in window;

  return (
    <div className="space-y-6 pb-20">
      <PageHeader kicker="You" title="Settings" description="Everything is optional. Turn off what doesn't serve you.">
        <Link href="/onboarding" className="text-sm font-semibold text-brand underline">Revisit onboarding</Link>
      </PageHeader>

      <Card title="About you" icon={<User className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-3">
          <Input label="Preferred name" value={p.preferredName} onChange={(e) => setP({ ...p, preferredName: e.target.value })} />
          <Input type="date" label="Date of birth (optional)" hint={p.dateOfBirth ? `Age ${age(p.dateOfBirth)}, updated automatically` : "Or enter age below"} value={p.dateOfBirth ?? ""} onChange={(e) => setP({ ...p, dateOfBirth: e.target.value || undefined })} />
          {!p.dateOfBirth && <Input label="Age" inputMode="numeric" value={p.ageAtSetup ?? ""} onChange={(e) => setP({ ...p, ageAtSetup: num(e.target.value), ageRecordedOn: app.today })} />}
          <Input label="Height (cm)" inputMode="decimal" value={p.heightCm ?? ""} onChange={(e) => setP({ ...p, heightCm: num(e.target.value) })} />
          <Select label="Sex for physiological equations" hint="Only used for estimates like BMR." value={p.sexForCalculations ?? "unspecified"} onChange={(e) => setP({ ...p, sexForCalculations: e.target.value as Profile["sexForCalculations"] })} options={[{ value: "unspecified", label: "Prefer not to say" }, { value: "male", label: "Male" }, { value: "female", label: "Female" }]} />
          <Input label="Gender (optional)" value={p.genderIdentity ?? ""} onChange={(e) => setP({ ...p, genderIdentity: e.target.value || undefined })} />
          <Input label="Time zone" hint="IANA name, e.g. Europe/London" value={p.timeZone} onChange={(e) => setP({ ...p, timeZone: e.target.value })} />
          <Input label="Region (country code)" hint="Used for emergency numbers" value={p.region} onChange={(e) => setP({ ...p, region: e.target.value.toUpperCase().slice(0, 2) })} />
          <Input label="Currency" value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value.toUpperCase().slice(0, 3) })} />
          <Input label="Language / locale" value={p.locale} onChange={(e) => setP({ ...p, locale: e.target.value })} />
          <Input label="Location (optional)" value={p.locationLabel ?? ""} onChange={(e) => setP({ ...p, locationLabel: e.target.value || undefined })} />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-5">
          <Select label="Weight" value={p.units.weight} onChange={(e) => setP({ ...p, units: { ...p.units, weight: e.target.value as "kg" } })} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
          <Select label="Length" value={p.units.length} onChange={(e) => setP({ ...p, units: { ...p.units, length: e.target.value as "cm" } })} options={[{ value: "cm", label: "cm" }, { value: "in", label: "in" }]} />
          <Select label="Energy" value={p.units.energy} onChange={(e) => setP({ ...p, units: { ...p.units, energy: e.target.value as "kcal" } })} options={[{ value: "kcal", label: "kcal" }, { value: "kJ", label: "kJ" }]} />
          <Select label="Distance" value={p.units.distance} onChange={(e) => setP({ ...p, units: { ...p.units, distance: e.target.value as "km" } })} options={[{ value: "km", label: "km" }, { value: "mi", label: "mi" }]} />
          <Select label="Week starts" value={String(s.weekStartsOn)} onChange={(e) => setS({ ...s, weekStartsOn: Number(e.target.value) as 0 | 1 })} options={[{ value: "1", label: "Monday" }, { value: "0", label: "Sunday" }]} />
        </div>
      </Card>

      <Card title="Work & sleep schedule" icon={<Briefcase className="h-4 w-4" />}>
        <div className="space-y-2">
          {DAYS.map((d, i) => {
            const day = p.workSchedule[i as 0];
            return (
              <div key={d} className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-sm font-semibold">{d}</span>
                <Chip selected={day.working} onClick={() => setDay(i, { working: !day.working })}>{day.working ? "Working" : "Day off"}</Chip>
                {day.working && (
                  <>
                    <label className="text-sm">From <input type="time" value={day.start ?? ""} onChange={(e) => setDay(i, { start: e.target.value })} className="ml-1 rounded-lg border border-line bg-surface-2 px-2 py-1" /></label>
                    <label className="text-sm">to <input type="time" value={day.end ?? ""} onChange={(e) => setDay(i, { end: e.target.value })} className="ml-1 rounded-lg border border-line bg-surface-2 px-2 py-1" /></label>
                  </>
                )}
              </div>
            );
          })}
          <p className="text-xs text-subtle">Overnight shifts are fine — an end time earlier than the start time means the shift runs past midnight.</p>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <Input type="time" label="Usual bedtime" value={p.sleepSchedule.usualBedtime ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, usualBedtime: e.target.value } })} />
          <Input type="time" label="Usual wake" value={p.sleepSchedule.usualWake ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, usualWake: e.target.value } })} />
          <Input type="time" label="Target bedtime" value={p.sleepSchedule.targetBedtime ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, targetBedtime: e.target.value } })} />
          <Input type="time" label="Target wake" value={p.sleepSchedule.targetWake ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, targetWake: e.target.value } })} />
        </div>
        <div className="mt-2"><Toggle checked={!!p.sleepSchedule.sleepsDuringDay} onChange={(v) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, sleepsDuringDay: v } })} label="I usually sleep during the day" /></div>
      </Card>

      <Card title="Training" icon={<Dumbbell className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-2">
          <Select label="Experience" value={p.experience ?? ""} onChange={(e) => setP({ ...p, experience: (e.target.value || undefined) as ExperienceLevel })} options={[{ value: "", label: "Not set" }, ...EXPERIENCE]} />
          <Select label="How should DANG IT. support you?" value={p.coachingStyle} onChange={(e) => setP({ ...p, coachingStyle: e.target.value as CoachingStyle })} options={COACHING} />
        </div>
        <p className="mt-3 text-sm font-semibold">Equipment you can use</p>
        <div className="mt-1 flex flex-wrap gap-2">{EQUIPMENT.map((k) => <Chip key={k} selected={p.equipment.includes(k)} onClick={() => setP({ ...p, equipment: toggleIn(p.equipment, k) })}>{k.replace(/_/g, " ")}</Chip>)}</div>
        <p className="mt-3 text-sm font-semibold">Where you like to move</p>
        <div className="mt-1 flex flex-wrap gap-2">{ENVIRONMENTS.map((k) => <Chip key={k} selected={p.environments.includes(k)} onClick={() => setP({ ...p, environments: toggleIn(p.environments, k) })}>{k}</Chip>)}</div>
        <p className="mt-3 text-xs text-subtle">Injuries, restrictions and exclusions live in <Link href="/body" className="underline">My Body & Movement</Link>; allergies and conditions in <Link href="/health" className="underline">DANG Health</Link>; nutrition targets in <Link href="/fuel?tab=targets" className="underline">DANG Fuel</Link>.</p>
      </Card>

      <Card title="Features & numbers" icon={<Eye className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-2">
          {([
            ["weight", "Weight tracking"], ["photos", "Progress photos"], ["nutrition", "Nutrition"], ["bmi", "BMI"], ["streaks", "Streaks"], ["journal", "Journal"],
            ["physio", "Physiotherapy on Today"], ["medical", "Medical records"], ["costs", "Personal costs"], ["projection", "Weight projection"],
          ] as [keyof Settings["features"], string][]).map(([k, label]) => (
            <Toggle key={k} checked={s.features[k]} onChange={(v) => setS({ ...s, features: { ...s.features, [k]: v } })} label={label} />
          ))}
        </div>
        <p className="mt-4 text-sm font-semibold">No-numbers mode — hide these numbers everywhere</p>
        <div className="mt-1 grid gap-3 md:grid-cols-2">
          {(Object.keys(s.noNumbers) as (keyof Settings["noNumbers"])[]).map((k) => (
            <Toggle key={k} checked={s.noNumbers[k]} onChange={(v) => setS({ ...s, noNumbers: { ...s.noNumbers, [k]: v } })} label={`Hide ${k}`} />
          ))}
        </div>
      </Card>

      <Card title="Lifestyle modes" icon={<Layers className="h-4 w-4" />} id="modes">
        <div className="grid gap-3 md:grid-cols-2">
          {([
            ["travel", "Travel", "Adjusts equipment, meals and reminders while away."], ["holiday", "Holiday", "Fewer targets, more flexibility."], ["recovery", "Recovery", "Rest and professional instructions first."],
            ["busy", "Busy", "Shorter, practical actions."], ["maintenance", "Maintenance", "Keep what you have — no constant improvement push."], ["performance", "Performance", "More detailed workout and recovery analytics."],
            ["onTheRoad", "On the Road", "Food ideas for no fridge or reheating."],
          ] as [keyof Settings["modes"], string, string][]).map(([k, label, desc]) => (
            <Toggle key={k} checked={s.modes[k]} onChange={(v) => setS({ ...s, modes: { ...s.modes, [k]: v } })} label={label} description={desc} />
          ))}
        </div>
        <div className="mt-4 space-y-2">
          <Toggle checked={s.minimumDay.pauseReminders} onChange={(v) => setS({ ...s, minimumDay: { ...s.minimumDay, pauseReminders: v } })} label="Minimum Day pauses optional reminders" description="Essential medication reminders and safety guidance are never paused." />
          <Input label="Minimum Day actions (comma-separated)" value={s.minimumDay.actions.join(", ")} onChange={(e) => setS({ ...s, minimumDay: { ...s.minimumDay, actions: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) } })} />
        </div>
      </Card>

      <Card title="Reminders" icon={<Bell className="h-4 w-4" />} id="notifications">
        <Notice tone="info">Reminders appear inside DANG IT. while it&apos;s open. Background notifications when the app is closed need push infrastructure that isn&apos;t set up in this version, so none are promised.</Notice>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Toggle checked={s.notifications.enabled} onChange={async (v) => { if (v && notifSupported && Notification.permission === "default") await Notification.requestPermission(); setS({ ...s, notifications: { ...s.notifications, enabled: v } }); }} label="In-app reminders" description="Also asks for browser notification permission where supported." />
          <Toggle checked={s.notifications.privatePreviews} onChange={(v) => setS({ ...s, notifications: { ...s.notifications, privatePreviews: v } })} label="Private previews" />
          <Input type="time" label="Quiet from" value={s.notifications.quietStart} onChange={(e) => setS({ ...s, notifications: { ...s.notifications, quietStart: e.target.value } })} />
          <Input type="time" label="Quiet until" value={s.notifications.quietEnd} onChange={(e) => setS({ ...s, notifications: { ...s.notifications, quietEnd: e.target.value } })} />
          <Input label="Movement break every (minutes, optional)" inputMode="numeric" value={s.notifications.movementBreakMinutes ?? ""} onChange={(e) => setS({ ...s, notifications: { ...s.notifications, movementBreakMinutes: num(e.target.value) } })} />
          <Input label="Water quick-add amounts (ml)" value={s.hydrationQuick.join(", ")} onChange={(e) => setS({ ...s, hydrationQuick: e.target.value.split(",").map((x) => Number(x.trim())).filter((x) => x > 0 && x <= 2000).slice(0, 4) })} />
        </div>
      </Card>

      <Card title="Appearance & accessibility" icon={<Palette className="h-4 w-4" />} id="dashboard">
        <div className="grid gap-3 md:grid-cols-3">
          <Select label="Theme" value={s.theme} onChange={(e) => setS({ ...s, theme: e.target.value as Settings["theme"] })} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }, { value: "system", label: "Match system" }]} />
          <Select label="Contrast" value={s.contrast} onChange={(e) => setS({ ...s, contrast: e.target.value as Settings["contrast"] })} options={[{ value: "standard", label: "Standard" }, { value: "high", label: "High contrast" }]} />
          <Select label="Text size" value={String(s.textScale)} onChange={(e) => setS({ ...s, textScale: Number(e.target.value) as Settings["textScale"] })} options={[{ value: "1", label: "Default" }, { value: "1.125", label: "Larger" }, { value: "1.25", label: "Large" }, { value: "1.5", label: "Largest" }]} />
          <Select label="Motion" value={s.reducedMotion} onChange={(e) => setS({ ...s, reducedMotion: e.target.value as Settings["reducedMotion"] })} options={[{ value: "system", label: "Follow system" }, { value: "reduce", label: "Reduce motion" }, { value: "allow", label: "Allow animation" }]} />
          <Select label="Accent" value={s.accent} onChange={(e) => setS({ ...s, accent: e.target.value as Settings["accent"] })} options={[{ value: "lime", label: "Electric lime" }, { value: "sky", label: "Sky" }, { value: "violet", label: "Violet" }, { value: "amber", label: "Amber" }]} />
        </div>
        <p className="mt-4 text-sm font-semibold">Mobile shortcuts (pick up to three)</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {NAV.filter((n) => n.href !== "/status" && n.href !== "/settings").map((n) => (
            <Chip key={n.href} selected={s.shortcuts.includes(n.href)} onClick={() => setS({ ...s, shortcuts: s.shortcuts.includes(n.href) ? s.shortcuts.filter((h) => h !== n.href) : [...s.shortcuts, n.href].slice(-3) })}>{n.short ?? n.label}</Chip>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">Rearrange, hide or apply presets to Today&apos;s cards from <Link href="/" className="underline">Today → Customise</Link>.</p>
      </Card>

      <div className="fixed inset-x-0 bottom-16 z-10 flex justify-center px-4 lg:bottom-6">
        <Button variant="primary" disabled={!dirty} onClick={() => void save()} className="shadow-lg"><Save className="h-4 w-4" aria-hidden /> {dirty ? "Save changes" : "All changes saved"}</Button>
      </div>
    </div>
  );
}
