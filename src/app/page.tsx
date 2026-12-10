"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Bed, Brain, CalendarClock, Clock, Droplet, Dumbbell, Eye, EyeOff, Flag, Footprints, ListChecks, Moon, Pill, RefreshCcw, Scale as ScaleIcon, Settings2, Sparkles, UtensilsCrossed, Zap } from "lucide-react";
import { useApp } from "@/components/store";
import { useDerived, fmtNum } from "@/components/derived";
import { Badge, Bar, Button, Card, Empty, Modal, NOT_RECORDED, Ring, Stat, Toggle, Why, cx, toast } from "@/components/ui";
import { Sparkline } from "@/components/charts";
import { SafetyAlertView } from "@/components/safety-alert";
import { PriorityList } from "@/components/priorities";
import { QuickLog } from "@/components/quick-log";
import { daySeed, nextActions, pickMessage } from "@/domain/coach";
import { READINESS_LABEL } from "@/domain/readiness";
import { formatDateKey, hmToMinutes, partOfDay, addDays } from "@/domain/time";
import { rollingAverage } from "@/domain/analytics";
import type { DashboardCardKey } from "@/domain/types";

const CARD_LABEL: Record<DashboardCardKey, string> = {
  conquer: "Conquer Your Day",
  next_action: "Next best action",
  readiness: "Readiness",
  checkin: "Check-in",
  nutrition: "Nutrition",
  hydration: "Hydration",
  weight: "Weight",
  sleep: "Sleep",
  activity: "Activity",
  workout: "Workout",
  physio: "Prescribed exercises",
  medications: "Medications",
  habits: "Habits",
  appointments: "Appointments",
  mood: "Mood & energy",
  victories: "Victories",
};

const MINIMUM_CARDS: DashboardCardKey[] = ["conquer", "next_action", "medications", "hydration", "checkin"];

export default function TodayPage() {
  const app = useApp();
  const { profile, settings, today, nowHM, saveSettings } = app;
  const d = useDerived();
  const [customise, setCustomise] = useState(false);
  const pod = partOfDay(nowHM);
  const greeting = pod === "morning" ? "Good morning" : pod === "afternoon" ? "Good afternoon" : pod === "evening" ? "Good evening" : "Hello";
  const work = d.daySchedule;
  const afterWork = work.working && work.end ? hmToMinutes(nowHM) >= hmToMinutes(work.end) && hmToMinutes(work.end) > hmToMinutes(work.start ?? "00:00") : false;
  const message = pickMessage({
    style: profile.coachingStyle,
    readiness: d.readiness.level,
    lowEnergy: (d.checkin?.physicalEnergy ?? 10) <= 4 || (d.checkin?.mentalEnergy ?? 10) <= 4,
    minimumDay: settings.minimumDay.active,
    difficultDay: (d.checkin?.stress ?? 0) >= 7,
    workday: work.working,
    afterWork,
    partOfDay: pod,
    daySeed: daySeed(today),
    safety: d.safety,
  });

  const simple = settings.todayView !== "full";
  const cards = settings.minimumDay.active ? settings.dashboard.filter((c) => MINIMUM_CARDS.includes(c.key)) : settings.dashboard.filter((c) => c.visible);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {formatDateKey(today, profile.locale, { weekday: "long", day: "numeric", month: "long" })} ·{" "}
            {work.working ? `Workday${work.start ? ` ${work.start}–${work.end}` : ""}` : "Day off"}
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {greeting}
            {profile.preferredName ? `, ${profile.preferredName}` : ""}
            <span className="text-brand">.</span>
          </h1>
          {message && <p className="mt-1 text-muted">{message}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={settings.minimumDay.active ? "primary" : "outline"} size="sm" onClick={async () => { await saveSettings({ ...settings, minimumDay: { ...settings.minimumDay, active: !settings.minimumDay.active, since: settings.minimumDay.active ? undefined : new Date().toISOString() } }); toast(settings.minimumDay.active ? "Welcome back. Pick up wherever suits you." : "Minimum Day on. Just the essentials."); }}>
            <Moon className="h-4 w-4" aria-hidden /> {settings.minimumDay.active ? "End Minimum Day" : "Minimum Day"}
          </Button>
          {!simple && (
            <Button variant="ghost" size="sm" onClick={() => setCustomise(true)}>
              <Settings2 className="h-4 w-4" aria-hidden /> Customise
            </Button>
          )}
        </div>
      </header>

      {d.safety && <SafetyAlertView alert={d.safety} />}

      {simple ? (
        <SimpleToday />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((c) => (
              <div key={c.key} className={cx(c.size === "l" && "md:col-span-2 xl:col-span-2", c.size === "m" && "", "min-w-0")}>
                <DashCard k={c.key} />
              </div>
            ))}
          </div>
          <div className="pt-2 text-center">
            <Button variant="ghost" size="sm" onClick={() => void saveSettings({ ...settings, todayView: "simple" })}>Switch to the simple view</Button>
          </div>
        </>
      )}
      <CustomiseDialog open={customise} onClose={() => setCustomise(false)} />
    </div>
  );
}

function DashCard({ k }: { k: DashboardCardKey }) {
  switch (k) {
    case "conquer":
      return <ConquerCard />;
    case "next_action":
      return <NextActionCard />;
    case "readiness":
      return <ReadinessCard />;
    case "checkin":
      return <CheckinCard />;
    case "nutrition":
      return <NutritionCard />;
    case "hydration":
      return <HydrationCard />;
    case "weight":
      return <WeightCard />;
    case "sleep":
      return <SleepCard />;
    case "activity":
      return <ActivityCard />;
    case "workout":
      return <WorkoutCard />;
    case "physio":
      return <PhysioCard />;
    case "medications":
      return <MedsCard />;
    case "habits":
      return <HabitsCard />;
    case "appointments":
      return <AppointmentsCard />;
    case "mood":
      return <MoodCard />;
    case "victories":
      return <VictoriesCard />;
  }
}

/**
 * The default Today: how you feel, what matters today, a few one-tap logs,
 * and only the cards that have something in them. Everything else is one tap
 * away in the full dashboard or the menu.
 */
function SimpleToday() {
  const app = useApp();
  const d = useDerived();
  const { data, today, settings, saveSettings, create, update, weekday } = app;
  const [quick, setQuick] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const actions = useNextActions(dismissed).filter((a) => a.key !== "checkin" && a.key !== "breathe");
  const next = actions[0];
  const c = d.checkin;
  const activeMeds = data.medications.some((m) => m.status === "active");
  const habitsDue = data.habits.some((h) => h.status === "active" && h.startOn <= today && (h.frequency !== "days" || h.days?.includes(weekday)));
  const physio = data.physioProgrammes.some((p) => p.status === "active");
  const workoutDone = data.workouts.some((w) => w.on === today && w.status !== "active");

  async function feel(level: "low" | "okay" | "good") {
    const v = level === "low" ? 3 : level === "okay" ? 6 : 8;
    const patch = { physicalEnergy: v, mentalEnergy: v, mood: v };
    if (c) await update("checkins", { ...c, ...patch });
    else await create("checkins", { on: today, tags: [], symptomFlags: [], ...patch });
    toast(level === "low" ? "Thanks. Today can be a lighter day." : "Thanks. Noted.");
  }

  const soFar: string[] = [];
  if (d.water) soFar.push(`${(d.water / 1000).toFixed(1)} L water`);
  if (d.foodToday.length) soFar.push(`${d.foodToday.length} food ${d.foodToday.length === 1 ? "entry" : "entries"}`);
  if (workoutDone) soFar.push("workout done");
  if (d.sleepToday?.durationMinutes) soFar.push(`${(d.sleepToday.durationMinutes / 60).toFixed(1)} h sleep`);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card title="How are you feeling?" icon={<Brain className="h-4 w-4" />} tone="wellbeing">
        <div className="grid grid-cols-3 gap-2">
          {(["low", "okay", "good"] as const).map((l) => {
            const v = l === "low" ? 3 : l === "okay" ? 6 : 8;
            const on = c?.physicalEnergy === v && c?.mood === v;
            return (
              <button key={l} type="button" aria-pressed={on} onClick={() => void feel(l)} className={cx("min-h-12 rounded-2xl border text-sm font-semibold capitalize", on ? "border-brand bg-brand/15" : "border-line hover:bg-surface-2")}>
                {l}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted">
          {c ? <>Readiness: {READINESS_LABEL[d.readiness.level]}. </> : null}
          <Link href="/check-in" className="underline">Full check-in</Link> if you want to add sleep, stress or symptoms.
        </p>
      </Card>

      <Card title="Today" icon={<Flag className="h-4 w-4" />} tone="brand">
        {next && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted">Next up</p>
              <p className="font-semibold leading-snug">{next.title}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {next.href && <Link href={next.href} className="inline-flex min-h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-fg">Go</Link>}
              {next.key !== "safety" && <Button size="sm" variant="ghost" onClick={() => setDismissed((x) => [...x, next.key])} aria-label="Suggest something else">Skip</Button>}
            </div>
          </div>
        )}
        <PriorityList compact />
      </Card>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <QuickTile icon={<Droplet className="h-5 w-5" />} label={`+${settings.hydrationQuick[0] ?? 250} ml water`} onClick={async () => { const ml = settings.hydrationQuick[0] ?? 250; await create("hydration", { on: today, at: new Date().toISOString(), ml, beverage: "water" }); toast(`+${ml} ml`); }} />
        {settings.features.nutrition && <QuickTile icon={<UtensilsCrossed className="h-5 w-5" />} label="Log food" href="/fuel" />}
        <QuickTile icon={<Dumbbell className="h-5 w-5" />} label="Workout" href="/strong" />
        <QuickTile icon={<Sparkles className="h-5 w-5" />} label="Log something" onClick={() => setQuick(true)} />
      </div>

      {activeMeds && <MedsCard />}
      {habitsDue && <HabitsCard />}
      {physio && <PhysioCard />}

      {soFar.length > 0 && <p className="text-center text-sm text-muted">So far today: {soFar.join(" · ")}</p>}

      <div className="pt-2 text-center">
        <Button variant="ghost" size="sm" onClick={() => void saveSettings({ ...settings, todayView: "full" })}>Show the full dashboard</Button>
      </div>
      <QuickLog open={quick} onClose={() => setQuick(false)} />
    </div>
  );
}

function QuickTile({ icon, label, href, onClick }: { icon: React.ReactNode; label: string; href?: string; onClick?: () => void }) {
  const cls = "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-center text-sm font-semibold hover:bg-surface-2";
  return href ? (
    <Link href={href} className={cls}>{icon}{label}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{icon}{label}</button>
  );
}

function ConquerCard() {
  return (
    <Card title="Conquer Your Day" icon={<Flag className="h-4 w-4" />} tone="brand" action={<Link href="/conquer" className="text-xs font-semibold text-muted hover:text-fg">Open</Link>}>
      <PriorityList compact />
    </Card>
  );
}

function useNextActions(dismissedLocal: string[], minutes?: number) {
  const app = useApp();
  const d = useDerived();
  const { data, today, nowHM, profile, settings, create } = app;
  const tomorrowAppt = data.appointments.find((a) => a.on === addDays(today, 1));
  const options = nextActions({
    now: nowHM,
    today,
    profile,
    settings,
    daySchedule: d.daySchedule,
    checkin: d.checkin,
    readiness: d.readiness,
    safety: d.safety,
    meds: data.medications,
    medLogs: data.medicationLogs,
    proteinSoFar: d.foodToday.length ? d.totals.protein : undefined,
    proteinTarget: d.targets?.protein,
    waterSoFar: d.water,
    waterTarget: d.targets?.waterMl,
    plannedWorkout: d.plannedDay?.label,
    physioDue: data.physioProgrammes.some((p) => p.status === "active"),
    hasLoggedLunch: d.foodToday.some((f) => f.slot === "lunch"),
    dismissed: [...dismissedLocal, ...data.recFeedback.filter((r) => r.on === today && r.kind === "next_action" && (r.response === "rejected" || r.response === "snoozed")).map((r) => r.itemKey)],
    availableMinutes: minutes,
    appointmentTomorrow: tomorrowAppt?.title,
  });
  return options;
}

function NextActionCard() {
  const app = useApp();
  const d = useDerived();
  const { today, create } = app;
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [minutes, setMinutes] = useState<number | undefined>(d.checkin?.availableMinutes);
  const options = useNextActions(dismissed, minutes);
  const top = options[0];
  return (
    <Card title="Next best action" icon={<Zap className="h-4 w-4" />} tone="brand">
      {top ? (
        <div>
          <p className="text-lg font-semibold leading-snug">{top.title}</p>
          {top.detail && <p className="mt-1 text-sm text-muted">{top.detail}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {top.href && (
              <Link href={top.href} className="inline-flex min-h-9 items-center rounded-full bg-brand px-3 text-xs font-semibold text-brand-fg">
                Go
              </Link>
            )}
            {top.key !== "safety" && (
              <>
                <Button size="sm" onClick={() => setDismissed((x) => [...x, top.key])}>Something else</Button>
                <Button size="sm" variant="ghost" onClick={async () => { await create("recFeedback", { kind: "next_action", itemKey: top.key, response: "snoozed", on: today }); toast("Snoozed for today"); }}>Not today</Button>
              </>
            )}
          </div>
          <Why reasons={top.why} />
        </div>
      ) : (
        <p className="text-sm text-muted">Nothing to suggest right now.</p>
      )}
      <div className="mt-3 border-t border-line pt-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Clock className="h-3.5 w-3.5" aria-hidden /> How much time do you have?
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[5, 10, 15, 30, 60].map((m) => (
            <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(minutes === m ? undefined : m)} className={cx("min-h-9 rounded-full border px-3 text-xs font-semibold", minutes === m ? "border-brand bg-brand/15" : "border-line text-muted")}>
              {m < 60 ? `${m} min` : "1 hour"}
            </button>
          ))}
          <Link href="/move" className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-xs font-semibold text-muted">Custom</Link>
        </div>
      </div>
    </Card>
  );
}

function ReadinessCard() {
  const d = useDerived();
  const r = d.readiness;
  const tone = r.level === "continue" ? "success" : r.level === "urgent" ? "danger" : r.level === "unknown" ? "subtle" : "warning";
  return (
    <Card title="Readiness" icon={<Sparkles className="h-4 w-4" />} tone="recovery">
      <p className="text-lg font-semibold" style={{ color: `var(--${tone})` }}>{READINESS_LABEL[r.level]}</p>
      <Why reasons={r.reasons} title="Why?" />
      <p className="mt-2 text-xs text-subtle">{r.disclaimer}</p>
    </Card>
  );
}

function CheckinCard() {
  const d = useDerived();
  const c = d.checkin;
  return (
    <Card title="Check-in" icon={<Brain className="h-4 w-4" />} tone="wellbeing" action={<Link href="/check-in" className="text-xs font-semibold text-muted hover:text-fg">{c ? "Edit" : "Start"}</Link>}>
      {c ? (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Energy" value={c.physicalEnergy ?? "—"} sub={c.physicalEnergy == null ? "Not recorded" : "of 10"} />
          <Stat label="Mood" value={c.mood ?? "—"} sub={c.mood == null ? "Not recorded" : "of 10"} />
          <Stat label="Stress" value={c.stress ?? "—"} sub={c.stress == null ? "Not recorded" : "of 10"} />
        </div>
      ) : (
        <div>
          <p className="text-sm text-muted">About 30 seconds. Every question is optional.</p>
          <Link href="/check-in" className="mt-3 inline-flex min-h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-fg">Check in</Link>
        </div>
      )}
    </Card>
  );
}

function NutritionCard() {
  const { settings } = useApp();
  const d = useDerived();
  const t = d.targets;
  const hideCal = settings.noNumbers.calories;
  if (!settings.features.nutrition) return null;
  const logged = d.foodToday.length > 0;
  return (
    <Card title="Fuel" icon={<UtensilsCrossed className="h-4 w-4" />} tone="nutrition" action={<Link href="/fuel" className="text-xs font-semibold text-muted hover:text-fg">Log food</Link>}>
      {!logged ? (
        <p className="text-sm text-muted">Nothing logged yet today.</p>
      ) : hideCal || t?.mode === "journal" || t?.mode === "none" || t?.mode === "structure" ? (
        <p className="text-sm">{d.foodToday.length} item{d.foodToday.length > 1 ? "s" : ""} logged across {new Set(d.foodToday.map((f) => f.slot)).size} meal{new Set(d.foodToday.map((f) => f.slot)).size > 1 ? "s" : ""}.</p>
      ) : (
        <div className="flex items-center gap-4">
          {t?.mode !== "protein" && (
            <Ring value={d.totals.kcal} max={t?.kcal ?? Math.max(d.totals.kcal, 1)} color="var(--nutrition)" label="Energy">
              <span className="num text-lg font-bold">{fmtNum(d.totals.kcal)}</span>
              <span className="text-[10px] text-muted">{t?.kcal ? `of ${fmtNum(t.kcal)}` : "kcal"}</span>
            </Ring>
          )}
          <div className="flex-1 space-y-2">
            {[
              { k: "Protein", v: d.totals.protein, t: t?.protein, c: "var(--strength)" },
              ...(t?.mode === "protein" ? [] : [{ k: "Carbs", v: d.totals.carbs, t: t?.carbs, c: "var(--nutrition)" }, { k: "Fat", v: d.totals.fat, t: t?.fat, c: "var(--wellbeing)" }]),
              { k: "Fibre", v: d.totals.fibre, t: t?.fibre, c: "var(--recovery)" },
            ].map((m) => (
              <div key={m.k}>
                <div className="flex justify-between text-xs">
                  <span>{m.k}</span>
                  <span className="num text-muted">
                    {fmtNum(m.v)}
                    {m.t ? ` / ${m.t}` : ""} g
                  </span>
                </div>
                <Bar value={m.v} max={m.t ?? Math.max(m.v, 1)} color={m.c} label={m.k} />
              </div>
            ))}
          </div>
        </div>
      )}
      {logged && <p className="mt-2 text-[11px] text-subtle">Most values are estimates.</p>}
    </Card>
  );
}

function HydrationCard() {
  const { create, today, settings } = useApp();
  const d = useDerived();
  const target = d.targets?.waterMl;
  return (
    <Card title="Hydration" icon={<Droplet className="h-4 w-4" />} tone="hydration">
      <div className="flex items-center gap-4">
        <Ring value={d.water} max={target ?? Math.max(d.water, 2000)} color="var(--hydration)" label="Water" size={76}>
          <span className="num text-sm font-bold">{(d.water / 1000).toFixed(1)} L</span>
        </Ring>
        <div className="flex flex-col gap-1.5">
          {settings.hydrationQuick.map((ml) => (
            <Button key={ml} size="sm" onClick={async () => { await create("hydration", { on: today, at: new Date().toISOString(), ml, beverage: "water" }); toast(`+${ml} ml`); }}>
              +{ml} ml
            </Button>
          ))}
        </div>
      </div>
      {target && <p className="mt-2 text-xs text-muted">Target about {(target / 1000).toFixed(1)} L (adjustable)</p>}
    </Card>
  );
}

function WeightCard() {
  const { data, settings, profile, today } = useApp();
  if (!settings.features.weight) return null;
  const pts = data.weights.map((w) => ({ on: w.on, value: w.kg }));
  const avg = rollingAverage(pts, 7);
  const recent = avg.filter((p) => p.on >= addDays(today, -30));
  const latest = [...data.weights].sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  const conv = (kg: number) => (profile.units.weight === "lb" ? kg * 2.20462 : kg);
  return (
    <Card title="Weight" icon={<ScaleIcon className="h-4 w-4" />} tone="info" action={<Link href="/progress" className="text-xs font-semibold text-muted hover:text-fg">Trends</Link>}>
      {settings.noNumbers.weight ? (
        <p className="text-sm text-muted">Weight numbers are hidden. {data.weights.length} entries recorded.</p>
      ) : latest ? (
        <div className="flex items-end justify-between gap-3">
          <Stat label="7-day average" value={fmtNum(conv(avg[avg.length - 1].value), 1)} unit={profile.units.weight} sub={`Latest ${fmtNum(conv(latest.kg), 1)} on ${latest.on}`} />
          <Sparkline values={recent.map((p) => p.value)} label="Weight 7-day average, last 30 days" color="var(--info)" />
        </div>
      ) : (
        NOT_RECORDED
      )}
    </Card>
  );
}

function SleepCard() {
  const d = useDerived();
  const { profile } = useApp();
  const s = d.lastSleep;
  return (
    <Card title="Rest" icon={<Bed className="h-4 w-4" />} tone="sleep" action={<Link href="/rest" className="text-xs font-semibold text-muted hover:text-fg">Log</Link>}>
      {s?.durationMinutes ? (
        <Stat label={s.on === d.checkin?.on || true ? `Sleep ending ${formatDateKey(s.on)}` : ""} value={`${Math.floor(s.durationMinutes / 60)}h ${s.durationMinutes % 60}m`} sub={s.quality ? `Quality ${s.quality}/5` : undefined} />
      ) : (
        NOT_RECORDED
      )}
      {profile.sleepSchedule.targetBedtime && <p className="mt-2 text-xs text-muted">Bedtime goal: {profile.sleepSchedule.targetBedtime}</p>}
    </Card>
  );
}

function ActivityCard() {
  const { data, today } = useApp();
  const todays = data.activities.filter((a) => a.on === today && a.kind !== "driving");
  const steps = todays.reduce((a, x) => a + (x.steps ?? 0), 0);
  const mins = todays.reduce((a, x) => a + (x.minutes ?? 0), 0);
  return (
    <Card title="Move" icon={<Footprints className="h-4 w-4" />} tone="recovery" action={<Link href="/move" className="text-xs font-semibold text-muted hover:text-fg">Open</Link>}>
      {todays.length ? (
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Steps" value={steps ? fmtNum(steps) : "—"} sub={steps ? undefined : "Not recorded"} />
          <Stat label="Active minutes" value={mins || "—"} sub={mins ? undefined : "Not recorded"} />
        </div>
      ) : (
        NOT_RECORDED
      )}
    </Card>
  );
}

function WorkoutCard() {
  const d = useDerived();
  return (
    <Card title="Strong" icon={<Dumbbell className="h-4 w-4" />} tone="strength" action={<Link href="/strong" className="text-xs font-semibold text-muted hover:text-fg">Open</Link>}>
      {d.activeWorkout ? (
        <div>
          <p className="font-semibold">{d.activeWorkout.title} is in progress</p>
          <Link href="/strong/workout" className="mt-2 inline-flex min-h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-fg">Resume</Link>
        </div>
      ) : d.plannedDay ? (
        <div>
          <p className="font-semibold">{d.plannedDay.label} planned today</p>
          <p className="text-xs text-muted">{d.activeProgramme?.name}{d.activeProgramme?.provisional ? " · provisional" : ""}</p>
          {["recovery", "rest", "minimum_day", "urgent"].includes(d.readiness.level) && <p className="mt-1 text-xs text-warning">Today's check-in suggests prioritising recovery. That's a valid choice.</p>}
        </div>
      ) : d.optionalDay ? (
        <p className="text-sm">Optional: {d.optionalDay.label}</p>
      ) : (
        <p className="text-sm text-muted">No session planned today. Rest counts.</p>
      )}
    </Card>
  );
}

function PhysioCard() {
  const { data } = useApp();
  const active = data.physioProgrammes.filter((p) => p.status === "active");
  return (
    <Card title="Prescribed exercises" icon={<RefreshCcw className="h-4 w-4" />} tone="recovery" action={<Link href="/recovery" className="text-xs font-semibold text-muted hover:text-fg">Open</Link>}>
      {active.length ? <p className="text-sm">{active.map((p) => p.title).join(", ")}</p> : <p className="text-sm text-muted">No programme from a clinician recorded.</p>}
    </Card>
  );
}

function MedsCard() {
  const { data, today, create, nowHM } = useApp();
  const meds = data.medications.filter((m) => m.status === "active");
  return (
    <Card title="Medications" icon={<Pill className="h-4 w-4" />} tone="info" action={<Link href="/health#medications" className="text-xs font-semibold text-muted hover:text-fg">Manage</Link>}>
      {!meds.length ? (
        <p className="text-sm text-muted">None recorded.</p>
      ) : (
        <ul className="space-y-2">
          {meds.map((m) => {
            const log = data.medicationLogs.filter((l) => l.medicationId === m.id && l.on === today).pop();
            return (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{m.name}</p>
                  <p className="text-xs text-muted">{!m.verified ? "△ Dose not yet verified" : log ? `${log.state[0].toUpperCase()}${log.state.slice(1)} at ${log.time}` : "Not recorded today"}</p>
                </div>
                {!log && (
                  <Button size="sm" onClick={async () => { await create("medicationLogs", { medicationId: m.id, on: today, time: nowHM, state: "taken" }); toast("Marked taken"); }}>
                    Taken
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function HabitsCard() {
  const { data, today, create, remove, weekday } = useApp();
  const due = data.habits.filter((h) => h.status === "active" && h.startOn <= today && (h.frequency !== "days" || h.days?.includes(weekday)));
  return (
    <Card title="Habits" icon={<ListChecks className="h-4 w-4" />} tone="brand" action={<Link href="/habits" className="text-xs font-semibold text-muted hover:text-fg">All</Link>}>
      {!due.length ? (
        <Empty title="No habits for today">Build small, kind habits in Habits.</Empty>
      ) : (
        <ul className="space-y-1.5">
          {due.map((h) => {
            const done = data.habitCompletions.find((c) => c.habitId === h.id && c.on === today);
            return (
              <li key={h.id}>
                <button type="button" aria-pressed={!!done} onClick={() => (done ? remove("habitCompletions", done.id) : create("habitCompletions", { habitId: h.id, on: today }))} className={cx("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm", done ? "bg-brand/10" : "bg-surface-2")}>
                  <span aria-hidden className={cx("flex h-5 w-5 items-center justify-center rounded-full border text-xs", done ? "border-brand bg-brand text-brand-fg" : "border-line")}>{done ? "✓" : ""}</span>
                  {h.title}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function AppointmentsCard() {
  const { data, today } = useApp();
  const up = [...data.appointments].filter((a) => a.on >= today).sort((a, b) => (a.on < b.on ? -1 : 1)).slice(0, 3);
  return (
    <Card title="Appointments" icon={<CalendarClock className="h-4 w-4" />} tone="info">
      {up.length ? (
        <ul className="space-y-1 text-sm">
          {up.map((a) => (
            <li key={a.id}>
              <span className="num text-muted">{formatDateKey(a.on)}</span> · {a.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">None upcoming.</p>
      )}
    </Card>
  );
}

function MoodCard() {
  const { data, today } = useApp();
  const last14 = data.checkins.filter((c) => c.on > addDays(today, -14) && c.mood != null).sort((a, b) => (a.on < b.on ? -1 : 1));
  return (
    <Card title="Mood" icon={<Brain className="h-4 w-4" />} tone="wellbeing" action={<Link href="/mind" className="text-xs font-semibold text-muted hover:text-fg">Trends</Link>}>
      {last14.length ? <Sparkline values={last14.map((c) => c.mood!)} label="Mood, last 14 days" color="var(--wellbeing)" width={180} /> : NOT_RECORDED}
    </Card>
  );
}

function VictoriesCard() {
  const { data } = useApp();
  const recent = [...data.victories].sort((a, b) => (a.on < b.on ? 1 : -1)).slice(0, 3);
  return (
    <Card title="Victories" icon={<Sparkles className="h-4 w-4" />} tone="brand" action={<Link href="/progress#victories" className="text-xs font-semibold text-muted hover:text-fg">All</Link>}>
      {recent.length ? (
        <ul className="space-y-1 text-sm">
          {recent.map((v) => (
            <li key={v.id}>✦ {v.text}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Victories don't need to be big. Log one with Quick log.</p>
      )}
    </Card>
  );
}

function CustomiseDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, saveSettings } = useApp();
  const list = settings.dashboard;
  const save = (next: typeof list) => saveSettings({ ...settings, dashboard: next });
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  const presets: Record<string, DashboardCardKey[]> = {
    "Weight management": ["conquer", "next_action", "weight", "nutrition", "activity", "sleep", "workout"],
    Strength: ["conquer", "workout", "readiness", "nutrition", "sleep", "habits"],
    "Mobility & recovery": ["conquer", "physio", "readiness", "activity", "checkin", "sleep"],
    Wellbeing: ["conquer", "checkin", "mood", "sleep", "habits", "victories"],
    "General health": ["conquer", "medications", "appointments", "activity", "sleep", "checkin"],
  };
  return (
    <Modal open={open} onClose={onClose} title="Customise Today" wide>
      <p className="mb-2 text-sm font-semibold">Presets (combine by applying, then adjusting)</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(presets).map(([name, keys]) => (
          <Button key={name} size="sm" onClick={() => save([...keys.map((k) => ({ ...list.find((c) => c.key === k)!, visible: true })), ...list.filter((c) => !keys.includes(c.key)).map((c) => ({ ...c, visible: false }))])}>
            {name}
          </Button>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {list.map((c, i) => (
          <li key={c.key} className="flex items-center gap-2 py-2">
            <span className="flex-1 text-sm">{CARD_LABEL[c.key]}</span>
            <select aria-label={`Size of ${CARD_LABEL[c.key]}`} value={c.size} onChange={(e) => save(list.map((x) => (x.key === c.key ? { ...x, size: e.target.value as "s" | "m" | "l" } : x)))} className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs">
              <option value="s">Small</option>
              <option value="m">Medium</option>
              <option value="l">Wide</option>
            </select>
            <button type="button" aria-label={`Move ${CARD_LABEL[c.key]} up`} onClick={() => move(i, -1)} className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" aria-label={`Move ${CARD_LABEL[c.key]} down`} onClick={() => move(i, 1)} className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" aria-label={`${c.visible ? "Hide" : "Show"} ${CARD_LABEL[c.key]}`} aria-pressed={c.visible} onClick={() => save(list.map((x) => (x.key === c.key ? { ...x, visible: !x.visible } : x)))} className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2">
              {c.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-subtle" />}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-line pt-3">
        <Toggle label="Hide weight numbers" checked={settings.noNumbers.weight} onChange={(v) => saveSettings({ ...settings, noNumbers: { ...settings.noNumbers, weight: v } })} />
        <Toggle label="Hide calorie numbers" checked={settings.noNumbers.calories} onChange={(v) => saveSettings({ ...settings, noNumbers: { ...settings.noNumbers, calories: v } })} />
        <Toggle label="Hide streaks" checked={settings.noNumbers.streaks} onChange={(v) => saveSettings({ ...settings, noNumbers: { ...settings.noNumbers, streaks: v } })} />
      </div>
      <Badge className="mt-2">Changes save automatically</Badge>
    </Modal>
  );
}
