"use client";
import { useMemo, useState } from "react";
import { BarChart3, CalendarRange, Download, GitCompare, NotebookPen } from "lucide-react";
import { useApp } from "@/components/store";
import { BarChart, LineChart } from "@/components/charts";
import { Badge, Button, Card, Chip, Empty, Grid, Notice, PageHeader, Stat, Tabs, Textarea, download, toast, NOT_RECORDED } from "@/components/ui";
import { dailyMeans, mean, pairByDay, pearson, rollingAverage, type Point } from "@/domain/analytics";
import { addDays } from "@/domain/time";
import type { Review } from "@/domain/types";

const RANGES = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "182", label: "6 months" },
  { value: "365", label: "1 year" },
  { value: "all", label: "All time" },
] as const;
type Range = (typeof RANGES)[number]["value"];

const avg = (xs: number[]) => mean(xs);

function weekStart(on: string, weekStartsOn: number): string {
  const d = new Date(on + "T12:00:00");
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  return addDays(on, -diff);
}

export default function InsightsPage() {
  const [tab, setTab] = useState<"reports" | "relationships" | "reviews">("reports");
  return (
    <div className="space-y-6">
      <PageHeader kicker="Insights" title="Insights & reviews" description="Built only from what you've logged. Missing days are shown as not recorded — never as failure." />
      <Tabs label="Insights sections" value={tab} onChange={setTab} tabs={[{ value: "reports", label: "Reports" }, { value: "relationships", label: "Relationships" }, { value: "reviews", label: "Weekly & monthly reviews" }]} />
      {tab === "reports" && <Reports />}
      {tab === "relationships" && <Relationships />}
      {tab === "reviews" && <Reviews />}
    </div>
  );
}

function useRange(range: Range) {
  const { today } = useApp();
  return range === "all" ? "0000-01-01" : addDays(today, -Number(range) + 1);
}

function Reports() {
  const { data, settings, today } = useApp();
  const [range, setRange] = useState<Range>("30");
  const from = useRange(range);
  const inRange = <T extends { on: string }>(xs: T[]) => xs.filter((x) => x.on >= from && x.on <= today);

  const weights: Point[] = inRange(data.weights).map((w) => ({ on: w.on, value: w.kg }));
  const sleep: Point[] = inRange(data.sleep).filter((s) => s.durationMinutes).map((s) => ({ on: s.on, value: Math.round((s.durationMinutes! / 60) * 10) / 10 }));
  const energy: Point[] = inRange(data.checkins).filter((c) => c.physicalEnergy != null).map((c) => ({ on: c.on, value: c.physicalEnergy! }));
  const mood: Point[] = inRange(data.checkins).filter((c) => c.mood != null).map((c) => ({ on: c.on, value: c.mood! }));
  const proteinByDay = new Map<string, number>();
  for (const f of inRange(data.foodEntries)) proteinByDay.set(f.on, (proteinByDay.get(f.on) ?? 0) + (f.protein ?? 0) * f.quantity);
  const protein: Point[] = [...proteinByDay].map(([on, value]) => ({ on, value: Math.round(value) }));
  const waterByDay = new Map<string, number>();
  for (const h of inRange(data.hydration)) waterByDay.set(h.on, (waterByDay.get(h.on) ?? 0) + h.ml);
  const actByDay = new Map<string, number>();
  for (const a of inRange(data.activities)) if (a.kind !== "driving") actByDay.set(a.on, (actByDay.get(a.on) ?? 0) + (a.minutes ?? 0));

  const weeks = new Map<string, number>();
  for (const w of inRange(data.workouts).filter((w) => w.status === "completed" || w.status === "ended_early")) {
    const k = weekStart(w.on, settings.weekStartsOn);
    weeks.set(k, (weeks.get(k) ?? 0) + 1);
  }
  const habits = data.habits.filter((h) => h.status === "active");
  const habitDone = inRange(data.habitCompletions).length;
  const symptomsN = inRange(data.symptoms).length;
  const victoriesN = inRange(data.victories).length;
  const medLogs = inRange(data.medicationLogs);
  const showWeight = settings.features.weight && !settings.noNumbers.weight;

  function exportCsv() {
    const rows = [["date", "metric", "value"]];
    for (const [m, pts] of [["weight_kg", showWeight ? weights : []], ["sleep_h", sleep], ["energy", energy], ["mood", mood], ["protein_g", protein]] as const) for (const p of pts) rows.push([p.on, m, String(p.value)]);
    download(`dangit-insights-${today}.csv`, rows.map((r) => r.join(",")).join("\n"), "text/csv");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => <Chip key={r.value} selected={range === r.value} onClick={() => setRange(r.value)}>{r.label}</Chip>)}
        <Button size="sm" variant="ghost" onClick={exportCsv}><Download className="h-4 w-4" aria-hidden /> Export CSV</Button>
      </div>
      <Grid>
        {showWeight && (
          <Card title="Weight" icon={<BarChart3 className="h-4 w-4" />}>
            <LineChart unit="kg" series={[{ label: "Daily", color: "var(--muted)", points: dailyMeans(weights), dots: true }, { label: "7-day average", color: "var(--brand)", points: rollingAverage(weights, 7) }]} summary={`${weights.length} weight entries in range.`} />
          </Card>
        )}
        <Card title="Sleep" icon={<BarChart3 className="h-4 w-4" />}>
          <LineChart unit="h" series={[{ label: "Sleep hours", color: "var(--sleep)", points: dailyMeans(sleep), dots: true }]} summary={sleep.length ? `${sleep.length} nights logged; average ${avg(sleep.map((p) => p.value))} hours.` : "No sleep logged in range."} />
        </Card>
        <Card title="Energy & mood" icon={<BarChart3 className="h-4 w-4" />}>
          <LineChart yMin={1} yMax={10} series={[{ label: "Physical energy", color: "var(--wellbeing)", points: dailyMeans(energy), dots: true }, { label: "Mood", color: "var(--info)", points: dailyMeans(mood), dots: true, dashed: true }]} summary={`${energy.length} energy and ${mood.length} mood ratings in range.`} />
        </Card>
        {settings.features.nutrition && (
          <Card title="Protein" icon={<BarChart3 className="h-4 w-4" />}>
            <LineChart unit="g" series={[{ label: "Protein (estimated)", color: "var(--nutrition)", points: protein, dots: true }]} goal={data.nutritionTargets[0]?.protein ? { value: data.nutritionTargets[0].protein!, label: "Target" } : undefined} summary={protein.length ? `${protein.length} days with food logged; average ${avg(protein.map((p) => p.value))} g.` : "No food logged in range."} />
          </Card>
        )}
        <Card title="Workouts per week" icon={<BarChart3 className="h-4 w-4" />}>
          <BarChart color="var(--strength)" bars={[...weeks].sort().slice(-12).map(([k, v]) => ({ label: k.slice(5), value: v }))} summary={`${[...weeks.values()].reduce((a, b) => a + b, 0)} sessions in range, including sessions ended early.`} />
        </Card>
        <Card title="Active minutes (excluding driving)" icon={<BarChart3 className="h-4 w-4" />}>
          <BarChart color="var(--success)" unit="min" bars={[...actByDay].sort().slice(-14).map(([k, v]) => ({ label: k.slice(5), value: v }))} summary={`${actByDay.size} days with activity logged.`} />
        </Card>
      </Grid>
      <Card title="At a glance">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Water days logged" value={waterByDay.size || NOT_RECORDED} />
          <Stat label="Habit check-offs" value={habits.length ? habitDone : NOT_RECORDED} />
          <Stat label="Symptom entries" value={symptomsN} />
          <Stat label="Victories" value={victoriesN} />
          <Stat label="Medication: taken" value={medLogs.filter((m) => m.state === "taken").length} sub="Unrecorded isn't counted as missed" />
          <Stat label="Physio sessions" value={inRange(data.physioLogs).length} />
        </div>
      </Card>
    </div>
  );
}

function Relationships() {
  const { data } = useApp();
  const sleepH: Point[] = data.sleep.filter((s) => s.durationMinutes).map((s) => ({ on: s.on, value: s.durationMinutes! / 60 }));
  const energy: Point[] = data.checkins.filter((c) => c.physicalEnergy != null).map((c) => ({ on: c.on, value: c.physicalEnergy! }));
  const mood: Point[] = data.checkins.filter((c) => c.mood != null).map((c) => ({ on: c.on, value: c.mood! }));
  const actMin = new Map<string, number>();
  for (const a of data.activities) if (a.kind !== "driving") actMin.set(a.on, (actMin.get(a.on) ?? 0) + (a.minutes ?? 0));
  const activity: Point[] = [...actMin].map(([on, value]) => ({ on, value }));
  const proteinMap = new Map<string, number>();
  for (const f of data.foodEntries) proteinMap.set(f.on, (proteinMap.get(f.on) ?? 0) + (f.protein ?? 0) * f.quantity);
  const protein: Point[] = [...proteinMap].map(([on, value]) => ({ on, value }));
  const soreness: Point[] = data.checkins.filter((c) => c.soreness != null).map((c) => ({ on: c.on, value: c.soreness! }));
  const lastMeal: Point[] = data.sleep.filter((s) => s.lastMeal).map((s) => { const [h, m] = s.lastMeal!.split(":").map(Number); return { on: s.on, value: (h < 12 ? h + 24 : h) + m / 60 }; });
  const reflux: Point[] = data.symptoms.filter((s) => s.region === "digestive").map((s) => ({ on: s.on, value: s.severity }));

  const pairs: { title: string; a: string; b: string; r: ReturnType<typeof pearson> }[] = [
    { title: "Sleep vs energy", a: "Sleep hours", b: "Physical energy", r: pearson(pairByDay(sleepH, energy)) },
    { title: "Sleep vs mood", a: "Sleep hours", b: "Mood", r: pearson(pairByDay(sleepH, mood)) },
    { title: "Activity vs energy", a: "Active minutes", b: "Physical energy", r: pearson(pairByDay(activity, energy)) },
    { title: "Protein vs next-day soreness", a: "Protein (g)", b: "Soreness", r: pearson(pairByDay(protein.map((p) => ({ on: addDays(p.on, 1), value: p.value })), soreness)) },
    { title: "Late last meal vs digestive symptoms", a: "Last meal time", b: "Digestive symptom severity", r: pearson(pairByDay(lastMeal, reflux)) },
  ];
  return (
    <div className="space-y-4">
      <Notice tone="info" title="How to read these">Relationships are only calculated once there are enough days with both values recorded. Correlation doesn&apos;t establish cause — other things in your life may explain both.</Notice>
      <Grid>
        {pairs.map((p) => (
          <Card key={p.title} title={p.title} icon={<GitCompare className="h-4 w-4" />}>
            {p.r.sufficient ? (
              <>
                <p className="text-lg font-semibold">{p.r.strength} relationship</p>
                <p className="text-sm text-muted">r = {p.r.r.toFixed(2)} across {p.r.n} days ({p.a} and {p.b}).</p>
              </>
            ) : (
              <p className="text-sm text-muted">Not enough data yet.</p>
            )}
            <p className="mt-2 text-xs text-subtle">Sample: {p.r.n} paired days. {p.r.caveat}</p>
          </Card>
        ))}
      </Grid>
    </div>
  );
}

function buildSnapshot(data: ReturnType<typeof useApp>["data"], from: string, to: string, showWeight: boolean): Record<string, unknown> {
  const within = <T extends { on: string }>(xs: T[]) => xs.filter((x) => x.on >= from && x.on <= to);
  const w = within(data.weights).sort((a, b) => (a.on < b.on ? -1 : 1));
  const sleep = within(data.sleep).filter((s) => s.durationMinutes);
  const ch = within(data.checkins);
  const food = within(data.foodEntries);
  const foodDays = new Set(food.map((f) => f.on));
  const proteinTotal = food.reduce((a, f) => a + (f.protein ?? 0) * f.quantity, 0);
  const kcalTotal = food.reduce((a, f) => a + (f.kcal ?? 0) * f.quantity, 0);
  const habitsActive = data.habits.filter((h) => h.status === "active").length;
  return {
    weightStart: showWeight && w.length ? w[0].kg : null,
    weightEnd: showWeight && w.length ? w[w.length - 1].kg : null,
    weightAvg: showWeight && w.length ? mean(w.map((x) => x.kg)) : null,
    foodDaysLogged: foodDays.size,
    avgProtein: foodDays.size ? Math.round(proteinTotal / foodDays.size) : null,
    avgKcal: foodDays.size ? Math.round(kcalTotal / foodDays.size) : null,
    workouts: within(data.workouts).filter((x) => x.status !== "active").length,
    activityMinutes: within(data.activities).filter((a) => a.kind !== "driving").reduce((a, x) => a + (x.minutes ?? 0), 0),
    steps: within(data.activities).reduce((a, x) => a + (x.steps ?? 0), 0) || null,
    sleepNights: sleep.length,
    avgSleepH: sleep.length ? mean(sleep.map((s) => s.durationMinutes! / 60)) : null,
    avgEnergy: mean(ch.filter((c) => c.physicalEnergy != null).map((c) => c.physicalEnergy!)) ?? null,
    avgMood: mean(ch.filter((c) => c.mood != null).map((c) => c.mood!)) ?? null,
    habitCheckoffs: habitsActive ? within(data.habitCompletions).length : null,
    symptomEntries: within(data.symptoms).length,
    victories: within(data.victories).map((v) => v.text),
    physioSessions: within(data.physioLogs).length,
  };
}

const LABELS: Record<string, string> = {
  weightStart: "Weight at start (kg)", weightEnd: "Weight at end (kg)", weightAvg: "Average weight (kg)", foodDaysLogged: "Days with food logged",
  avgProtein: "Average protein on logged days (g)", avgKcal: "Average energy on logged days (kcal)", workouts: "Workouts (incl. ended early)",
  activityMinutes: "Active minutes", steps: "Steps logged", sleepNights: "Nights logged", avgSleepH: "Average sleep (h)", avgEnergy: "Average energy (1–10)",
  avgMood: "Average mood (1–10)", habitCheckoffs: "Habit check-offs", symptomEntries: "Symptom entries", physioSessions: "Physio sessions",
};

function suggestions(s: Record<string, unknown>): string[] {
  const out: string[] = [];
  if (typeof s.avgSleepH === "number" && s.avgSleepH < 7) out.push("Try moving bedtime 15 minutes earlier on a few nights.");
  if (s.foodDaysLogged === 0) out.push("If it's useful to you, log one meal a day — no need to log everything.");
  if (s.workouts === 0) out.push("Plan one short, comfortable session — ten minutes counts.");
  if (typeof s.avgEnergy === "number" && s.avgEnergy <= 4) out.push("Energy has been low. Protect rest, and consider a Minimum Day when you need it.");
  if (!out.length) out.push("Keep what's working. Pick one small thing you'd like to make easier next week.");
  return out.slice(0, 3);
}

function Reviews() {
  const { data, settings, today, create, remove } = useApp();
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [workedWell, setWorkedWell] = useState("");
  const [difficult, setDifficult] = useState("");
  const [change, setChange] = useState("");
  const showWeight = settings.features.weight && !settings.noNumbers.weight;
  const startOn = period === "week" ? weekStart(addDays(today, -7), settings.weekStartsOn) : today.slice(0, 8) + "01";
  const endOn = period === "week" ? addDays(startOn, 6) : today;
  const snap = useMemo(() => buildSnapshot(data, startOn, endOn, showWeight), [data, startOn, endOn, showWeight]);
  const saved = [...data.reviews].sort((a, b) => (a.startOn < b.startOn ? 1 : -1));

  async function save() {
    await create("reviews", { period, startOn, endOn, workedWell: workedWell || undefined, difficult: difficult || undefined, change: change || undefined, snapshot: snap } as Omit<Review, "id" | "createdAt" | "updatedAt">);
    setWorkedWell(""); setDifficult(""); setChange("");
    toast("Review saved");
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Chip selected={period === "week"} onClick={() => setPeriod("week")}>Last week</Chip>
        <Chip selected={period === "month"} onClick={() => setPeriod("month")}>This month so far</Chip>
      </div>
      <Card title={`${period === "week" ? "Weekly" : "Monthly"} review · ${startOn} to ${endOn}`} icon={<CalendarRange className="h-4 w-4" />}>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {Object.entries(snap).filter(([k]) => k !== "victories").map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-line py-1">
              <dt className="text-muted">{LABELS[k] ?? k}</dt>
              <dd className="tabular-nums">{v === null || v === undefined ? <span className="text-subtle">Not recorded</span> : String(v)}</dd>
            </div>
          ))}
        </dl>
        {(snap.victories as string[]).length > 0 && (
          <div className="mt-3"><p className="text-sm font-semibold">Victories</p><ul className="list-disc pl-5 text-sm text-muted">{(snap.victories as string[]).map((v, i) => <li key={i}>{v}</li>)}</ul></div>
        )}
        <div className="mt-4">
          <p className="text-sm font-semibold">Up to three manageable ideas</p>
          <ul className="list-disc pl-5 text-sm text-muted">{suggestions(snap).map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Textarea label="What worked well?" value={workedWell} onChange={(e) => setWorkedWell(e.target.value)} rows={3} />
          <Textarea label="What was difficult?" value={difficult} onChange={(e) => setDifficult(e.target.value)} rows={3} />
          <Textarea label="What should change?" value={change} onChange={(e) => setChange(e.target.value)} rows={3} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button variant="primary" onClick={() => void save()}><NotebookPen className="h-4 w-4" aria-hidden /> Save review</Button>
          <Button variant="ghost" onClick={() => download(`dangit-review-${startOn}.json`, JSON.stringify({ period, startOn, endOn, snapshot: snap }, null, 2))}><Download className="h-4 w-4" aria-hidden /> Export</Button>
        </div>
        <p className="mt-2 text-xs text-subtle">Missing records aren&apos;t treated as failed activities.</p>
      </Card>
      <Card title="Saved reviews">
        {!saved.length ? <Empty title="No saved reviews yet" /> : (
          <ul className="space-y-2">
            {saved.map((r) => (
              <li key={r.id} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{r.period === "week" ? "Week" : "Month"} · {r.startOn} – {r.endOn}</span>
                  <Button size="sm" variant="ghost" onClick={() => void remove("reviews", r.id)}>Delete</Button>
                </div>
                {r.workedWell && <p className="text-muted"><Badge tone="success">Worked</Badge> {r.workedWell}</p>}
                {r.difficult && <p className="text-muted"><Badge tone="warning">Difficult</Badge> {r.difficult}</p>}
                {r.change && <p className="text-muted"><Badge tone="info">Change</Badge> {r.change}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
