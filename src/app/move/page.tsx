"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { useDerived } from "@/components/derived";
import { Badge, Button, Card, Chip, Empty, Input, Notice, PageHeader, Select, Stat, Toggle, Why, num, toast } from "@/components/ui";
import { BarChart } from "@/components/charts";
import { buildSession } from "@/domain/programmes";
import { getExercise } from "@/domain/exercises";
import { mean } from "@/domain/analytics";
import { addDays, dateRange, formatDateKey, hmToMinutes, minutesToHM, weekdayOfKey } from "@/domain/time";
import type { ActivityEntry } from "@/domain/types";

const KINDS: { v: ActivityEntry["kind"]; l: string }[] = [
  { v: "steps", l: "Steps" },
  { v: "walk", l: "Walk" },
  { v: "treadmill", l: "Treadmill" },
  { v: "bike", l: "Stationary bike" },
  { v: "cycle_outdoor", l: "Outdoor cycling" },
  { v: "swim", l: "Swimming" },
  { v: "wheel", l: "Wheelchair pushing" },
  { v: "movement_break", l: "Movement break" },
  { v: "driving", l: "Driving (time seated)" },
  { v: "other", l: "Other" },
];

export default function MovePage() {
  const { data, create, remove, profile, settings, saveSettings, today, weekday } = useApp();
  const { ctx, readiness, daySchedule } = useDerived();
  const [kind, setKind] = useState<ActivityEntry["kind"]>("walk");
  const [mins, setMins] = useState("");
  const [steps, setSteps] = useState("");
  const [km, setKm] = useState("");
  const [avail, setAvail] = useState<number | null>(null);
  const [custom, setCustom] = useState("");
  const todays = data.activities.filter((a) => a.on === today);
  const active = (list: ActivityEntry[]) => list.filter((a) => a.kind !== "driving").reduce((s, a) => s + (a.minutes ?? 0), 0);
  const stepsOn = (d: string) => { const l = data.activities.filter((a) => a.on === d && a.steps); return l.length ? l.reduce((s, a) => s + (a.steps ?? 0), 0) : null; };
  const week = dateRange(addDays(today, -6), today);
  const last28 = dateRange(addDays(today, -27), today);
  const workdays = last28.filter((d) => profile.workSchedule[weekdayOfKey(d) as 0]?.working);
  const offdays = last28.filter((d) => !profile.workSchedule[weekdayOfKey(d) as 0]?.working);
  const avgActive = (days: string[]) => { const v = days.map((d) => data.activities.filter((a) => a.on === d)).filter((l) => l.length).map(active); return v.length ? Math.round(mean(v)!) : undefined; };
  const baselineSteps = mean(last28.map(stepsOn).filter((x): x is number => x != null));
  const session = avail ? buildSession({ minutes: avail, focus: avail <= 10 ? "mobility" : "cardio", readiness: readiness.level, equipment: profile.equipment }, ctx) : null;
  const breakEvery = settings.notifications.movementBreakMinutes;
  const breakTimes = breakEvery && daySchedule.working && daySchedule.start && daySchedule.end ? (() => { const out: string[] = []; for (let m = hmToMinutes(daySchedule.start) + breakEvery; m < hmToMinutes(daySchedule.end) && out.length < 12; m += breakEvery) out.push(minutesToHM(m)); return out; })() : [];

  return (
    <div className="space-y-4">
      <PageHeader title="DANG Move" kicker="Activity & movement" description="Movement on your terms. Your own baseline matters more than anyone else's number." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Log activity">
          <form className="grid grid-cols-2 gap-2" onSubmit={async (e) => { e.preventDefault(); const rec = { on: today, kind, minutes: num(mins), steps: num(steps), distanceKm: num(km), source: "manual" as const }; if (!rec.minutes && !rec.steps && !rec.distanceKm) return toast("Add minutes, steps or distance", "danger"); await create("activities", rec); setMins(""); setSteps(""); setKm(""); toast("Logged"); }}>
            <Select label="Activity" className="col-span-2" value={kind} onChange={(e) => setKind(e.target.value as ActivityEntry["kind"])} options={KINDS.map((k) => ({ value: k.v, label: k.l }))} />
            <Input label="Minutes" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} />
            {kind === "steps" || kind === "walk" ? <Input label="Steps" inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} /> : <Input label={`Distance (${profile.units.distance})`} inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} />}
            <Button type="submit" variant="primary" className="col-span-2">Save</Button>
          </form>
          <ul className="mt-3 divide-y divide-line text-sm">
            {todays.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-1.5">
                <span>{KINDS.find((k) => k.v === a.kind)?.l}{a.minutes ? ` · ${a.minutes} min` : ""}{a.steps ? ` · ${a.steps.toLocaleString()} steps` : ""}{a.distanceKm ? ` · ${a.distanceKm} ${profile.units.distance}` : ""}</span>
                <button type="button" aria-label="Delete" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => remove("activities", a.id)}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-subtle">Wearable and phone step sync isn&apos;t available in the web app. You can import steps from a CSV file in the Privacy centre.</p>
        </Card>
        <Card title="I have…">
          <div className="flex flex-wrap gap-2">
            {[5, 10, 15, 30, 60].map((m) => <Chip key={m} selected={avail === m} onClick={() => setAvail(m)}>{m < 60 ? `${m} min` : "1 hour"}</Chip>)}
            <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const v = num(custom); if (v) setAvail(Math.min(180, v)); }}>
              <Input aria-label="Custom minutes" placeholder="Custom" className="w-24" value={custom} onChange={(e) => setCustom(e.target.value)} />
              <Button type="submit" size="sm">Go</Button>
            </form>
          </div>
          {session && (
            <div className="mt-3">
              {!session.items.length ? <p className="text-sm text-muted">{session.explanation.join(" ")}</p> : (
                <ul className="divide-y divide-line text-sm">{session.items.map((i) => <li key={i.exerciseId} className="py-1.5"><strong>{getExercise(i.exerciseId)?.name}</strong> · {i.prescription}</li>)}</ul>
              )}
              {session.emptySlots.map((s) => <p key={s.pattern} className="text-xs text-muted">Left empty: {s.reason}</p>)}
              <Why reasons={session.explanation} />
              {avail === 5 && <p className="mt-2 text-sm text-muted">Five minutes is enough for a short walk, a position change, a glass of water or a few slow breaths.</p>}
            </div>
          )}
          {daySchedule.working && <p className="mt-3 text-xs text-muted">If you&apos;re driving, please wait until you&apos;ve safely stopped before using DANG IT.</p>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="This week">
          <div className="mb-3 grid grid-cols-3 gap-3">
            <Stat label="Active today" value={active(todays) || (todays.length ? 0 : "—")} unit={todays.length ? "min" : undefined} />
            <Stat label="Your step baseline" value={baselineSteps ? Math.round(baselineSteps).toLocaleString() : "—"} sub="28-day average of logged days" />
            <Stat label="Driving today" value={todays.filter((a) => a.kind === "driving").reduce((s, a) => s + (a.minutes ?? 0), 0) || "—"} unit="min" />
          </div>
          <BarChart summary="Active minutes per day for the last 7 days" color="var(--recovery)" unit="min" bars={week.map((d) => { const l = data.activities.filter((a) => a.on === d); return { label: formatDateKey(d, undefined, { weekday: "short" }), value: l.length ? active(l) : null }; })} />
        </Card>
        <Card title="Workdays vs days off (last 4 weeks)">
          {avgActive(workdays) == null && avgActive(offdays) == null ? <Empty title="Not enough data">Log activity on a few days to compare.</Empty> : (
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Workdays avg" value={avgActive(workdays) ?? "—"} unit="min" />
              <Stat label="Days off avg" value={avgActive(offdays) ?? "—"} unit="min" />
            </div>
          )}
          <p className="mt-2 text-xs text-subtle">Averages only include days with something logged — unlogged days aren&apos;t counted as zero.</p>
        </Card>
      </div>

      <Card title="Desk & driving mode — movement breaks">
        <Notice tone="info">There&apos;s no single &ldquo;perfect posture&rdquo; to hold all day — changing position regularly is what helps. If a physiotherapist has given you a routine, record it in DANG Recovery and it takes priority.</Notice>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Select label="Break every" value={String(breakEvery ?? 0)} onChange={(e) => saveSettings({ ...settings, notifications: { ...settings.notifications, movementBreakMinutes: Number(e.target.value) || undefined } })} options={[{ value: "0", label: "Off" }, { value: "30", label: "30 min" }, { value: "45", label: "45 min" }, { value: "60", label: "60 min" }, { value: "90", label: "90 min" }, { value: "120", label: "2 hours" }]} />
          <Button variant="outline" onClick={async () => { await create("activities", { on: today, kind: "movement_break", minutes: 2, source: "manual" }); toast("Movement break logged"); }}>I took a break</Button>
          <Badge>{todays.filter((a) => a.kind === "movement_break").length} breaks today</Badge>
        </div>
        {breakEvery ? (
          daySchedule.working ? (
            breakTimes.length ? <p className="mt-3 text-sm">Suggested today ({daySchedule.start}–{daySchedule.end}): <span className="num">{breakTimes.join(" · ")}</span></p> : <p className="mt-3 text-sm text-muted">Add your working hours in Settings to see a break plan.</p>
          ) : <p className="mt-3 text-sm text-muted">Day off — no break schedule today.</p>
        ) : null}
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {["Stand up and change position, if that's comfortable for you", "Walk for 2–5 minutes", "Drink some water", "Look away from screens for 20 seconds", "Gentle shoulder rolls (if comfortable)", "Slow breathing for a minute"].map((b) => <li key={b} className="rounded-xl bg-surface-2 p-2">{b}</li>)}
        </ul>
        <p className="mt-3 text-xs text-subtle">In-app reminders only. DANG IT. can&apos;t detect driving and won&apos;t send background notifications when closed — {settings.notifications.privatePreviews ? "previews are private" : "previews show details"}. Today is {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekday]}.</p>
        <Toggle label="Pause non-essential reminders while I'm on the road" description="Switches on On the Road mode in Settings." checked={settings.modes.onTheRoad} onChange={(v) => saveSettings({ ...settings, modes: { ...settings.modes, onTheRoad: v } })} />
      </Card>
    </div>
  );
}
