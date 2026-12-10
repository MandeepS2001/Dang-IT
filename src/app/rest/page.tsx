"use client";
import { useState } from "react";
import { useApp } from "@/components/store";
import { Button, Card, Empty, Input, Notice, PageHeader, Scale, Stat, Textarea, Toggle, Why, toast } from "@/components/ui";
import { BarChart, LineChart } from "@/components/charts";
import { SafetyAlertView } from "@/components/safety-alert";
import { mean, pairByDay, pearson, stdev } from "@/domain/analytics";
import { addDays, dateRange, daysBetween, formatDateKey, hmToMinutes, minutesToHM, sleepDuration } from "@/domain/time";
import { evaluateRedFlags } from "@/domain/safety";
import type { SleepEntry } from "@/domain/types";
import { bedtimeForWeek } from "@/domain/sleep";

export default function RestPage() {
  const { data, create, update, remove, profile, saveProfile, today } = useApp();
  const existing = data.sleep.find((s) => s.on === today);
  const [e, setE] = useState<Partial<SleepEntry>>(existing ?? { on: today, bedtime: profile.sleepSchedule.usualBedtime, wake: profile.sleepSchedule.usualWake });
  const sleepy = e.daytimeSleepiness != null && e.daytimeSleepiness >= 9;
  const ss = profile.sleepSchedule;
  const weeks = ss.adjustmentStartedOn ? Math.floor(daysBetween(ss.adjustmentStartedOn, today) / 7) : 0;
  const tonight = ss.usualBedtime && ss.targetBedtime ? bedtimeForWeek(ss.usualBedtime, ss.targetBedtime, ss.stepMinutesPerWeek || 15, weeks) : undefined;
  const last30 = data.sleep.filter((s) => s.on > addDays(today, -30) && s.durationMinutes);
  const durations = last30.map((s) => s.durationMinutes! / 60);
  const bedMins = last30.filter((s) => s.bedtime).map((s) => { const m = hmToMinutes(s.bedtime!); return m < 12 * 60 ? m + 1440 : m; });
  const energyPairs = pairByDay(data.sleep.filter((s) => s.durationMinutes).map((s) => ({ on: s.on, value: s.durationMinutes! / 60 })), data.checkins.filter((c) => c.physicalEnergy != null).map((c) => ({ on: c.on, value: c.physicalEnergy! })));
  const corr = pearson(energyPairs);
  const days = dateRange(addDays(today, -13), today);

  const save = async () => {
    const dur = e.bedtime && e.wake ? sleepDuration(e.bedtime, e.wake) : e.durationMinutes;
    const rec = { ...e, on: e.on ?? today, durationMinutes: dur } as SleepEntry;
    if (existing) await update("sleep", { ...existing, ...rec });
    else await create("sleep", rec);
    toast("Sleep saved");
  };

  return (
    <div className="space-y-4">
      <PageHeader title="DANG Rest" kicker="Sleep & recovery" description="Sleep whenever your life allows — day or night. Small, gradual changes count." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={existing ? "Last night (edit)" : "Log last sleep"}>
          <div className="grid grid-cols-2 gap-2">
            <Input type="time" label="Went to bed" value={e.bedtime ?? ""} onChange={(x) => setE({ ...e, bedtime: x.target.value })} />
            <Input type="time" label="Woke up" value={e.wake ?? ""} onChange={(x) => setE({ ...e, wake: x.target.value })} />
            <Input label="Awakenings" inputMode="numeric" value={e.awakenings ?? ""} onChange={(x) => setE({ ...e, awakenings: x.target.value === "" ? undefined : Number(x.target.value) })} />
            <Input label="Nap (minutes)" inputMode="numeric" value={e.napMinutes ?? ""} onChange={(x) => setE({ ...e, napMinutes: x.target.value === "" ? undefined : Number(x.target.value) })} />
            <Input type="time" label="Last caffeine" value={e.caffeineLast ?? ""} onChange={(x) => setE({ ...e, caffeineLast: x.target.value })} />
            <Input type="time" label="Last meal" value={e.lastMeal ?? ""} onChange={(x) => setE({ ...e, lastMeal: x.target.value })} />
            <Input type="time" label="Last screen use" value={e.lastScreen ?? ""} onChange={(x) => setE({ ...e, lastScreen: x.target.value })} />
          </div>
          {e.bedtime && e.wake && <p className="mt-2 text-sm">Time in bed: <strong className="num">{(sleepDuration(e.bedtime, e.wake) / 60).toFixed(1)} h</strong></p>}
          <div className="mt-3 space-y-3">
            <Scale label="Sleep quality" min={1} max={5} value={e.quality} onChange={(v) => setE({ ...e, quality: v })} lowLabel="Poor" highLabel="Great" />
            <Scale label="Morning energy" value={e.morningEnergy} onChange={(v) => setE({ ...e, morningEnergy: v })} lowLabel="Drained" highLabel="Energised" />
            <Scale label="Daytime sleepiness" value={e.daytimeSleepiness} onChange={(v) => setE({ ...e, daytimeSleepiness: v })} lowLabel="Alert" highLabel="Struggling to stay awake" />
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold">Things to mention to a doctor (optional)</summary>
            <div className="mt-2">
              <Toggle label="Loud snoring was reported" checked={!!e.snoringReported} onChange={(v) => setE({ ...e, snoringReported: v })} />
              <Toggle label="Someone noticed pauses in my breathing" checked={!!e.observedPauses} onChange={(v) => setE({ ...e, observedPauses: v })} />
              <Toggle label="Morning headache" checked={!!e.morningHeadache} onChange={(v) => setE({ ...e, morningHeadache: v })} />
              <p className="text-xs text-muted">These are observations to discuss with a healthcare professional. DANG IT. doesn&apos;t diagnose sleep conditions.</p>
            </div>
          </details>
          {sleepy && <div className="mt-3"><SafetyAlertView alert={evaluateRedFlags(["sleepy_driving"], profile.region)!} /></div>}
          <Textarea label="Notes" rows={2} className="mt-3" value={e.notes ?? ""} onChange={(x) => setE({ ...e, notes: x.target.value })} />
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={save}>Save</Button>
            {existing && <Button variant="ghost" onClick={() => { remove("sleep", existing.id); setE({ on: today }); }}>Delete</Button>}
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Gradual schedule">
            <div className="grid grid-cols-2 gap-2">
              <Input type="time" label="Usual bedtime" value={ss.usualBedtime ?? ""} onChange={(x) => saveProfile({ ...profile, sleepSchedule: { ...ss, usualBedtime: x.target.value } })} />
              <Input type="time" label="Target bedtime" value={ss.targetBedtime ?? ""} onChange={(x) => saveProfile({ ...profile, sleepSchedule: { ...ss, targetBedtime: x.target.value } })} />
              <Input type="time" label="Usual wake" value={ss.usualWake ?? ""} onChange={(x) => saveProfile({ ...profile, sleepSchedule: { ...ss, usualWake: x.target.value } })} />
              <Input type="time" label="Target wake" value={ss.targetWake ?? ""} onChange={(x) => saveProfile({ ...profile, sleepSchedule: { ...ss, targetWake: x.target.value } })} />
              <Input label="Shift per week (minutes)" inputMode="numeric" value={ss.stepMinutesPerWeek} onChange={(x) => saveProfile({ ...profile, sleepSchedule: { ...ss, stepMinutesPerWeek: Math.max(5, Math.min(60, Number(x.target.value) || 15)) } })} />
            </div>
            <Toggle label="I usually sleep during the day (shift work)" checked={!!ss.sleepsDuringDay} onChange={(v) => saveProfile({ ...profile, sleepSchedule: { ...ss, sleepsDuringDay: v } })} />
            {ss.usualBedtime && ss.targetBedtime && (
              ss.adjustmentStartedOn ? (
                <p className="mt-2 text-sm">Week {weeks + 1}: aim to start winding down 30 minutes before <strong className="num">{tonight}</strong>.{tonight === ss.targetBedtime ? " You've reached your target — keep it steady." : ""}</p>
              ) : (
                <Button className="mt-2" onClick={() => saveProfile({ ...profile, sleepSchedule: { ...ss, adjustmentStartedOn: today } })}>Start gradual adjustment</Button>
              )
            )}
            <p className="mt-2 text-xs text-muted">Changes happen in small weekly steps rather than all at once. Early-morning workouts are never scheduled at the cost of sleep.</p>
          </Card>
          <Card title="Last 30 days">
            {!durations.length ? <Empty title="No sleep logged yet">Log a few nights to see trends.</Empty> : (
              <div className="grid grid-cols-2 gap-4">
                <Stat label="Average" value={mean(durations)?.toFixed(1)} unit="h" tone="sleep" sub={`${durations.length} nights`} />
                <Stat label="Bedtime consistency" value={bedMins.length > 2 ? `±${Math.round(stdev(bedMins)!)}` : "—"} unit={bedMins.length > 2 ? "min" : undefined} sub="Std. deviation" />
                <Stat label="Average bedtime" value={bedMins.length ? minutesToHM(Math.round(mean(bedMins)!) % 1440) : "—"} />
                <Stat label="Avg quality" value={mean(last30.filter((s) => s.quality).map((s) => s.quality!))?.toFixed(1) ?? "—"} unit="/5" />
              </div>
            )}
          </Card>
        </div>
      </div>
      <Card title="Sleep duration — last 14 days">
        <BarChart summary="Hours of sleep per night; nights not logged are shown as not recorded." color="var(--sleep)" unit="h" target={ss.targetBedtime && ss.targetWake ? Math.round(sleepDuration(ss.targetBedtime, ss.targetWake) / 6) / 10 : undefined} bars={days.map((d) => { const s = data.sleep.find((x) => x.on === d); return { label: formatDateKey(d, undefined, { weekday: "short" }), value: s?.durationMinutes ? Math.round(s.durationMinutes / 6) / 10 : null }; })} />
      </Card>
      <Card title="Sleep and energy">
        {!corr.sufficient ? (
          <p className="text-sm text-muted">{corr.caveat}</p>
        ) : (
          <>
            <p className="text-sm">Across <strong>{corr.n}</strong> days, sleep duration and physical energy show a <strong>{corr.strength}</strong> {corr.r! > 0 ? "positive" : "negative"} relationship (r = {corr.r}).</p>
            <Why title="What this means" reasons={[corr.caveat]} />
          </>
        )}
        {data.sleep.filter((s) => s.durationMinutes).length > 1 && (
          <LineChart unit="h" summary="Sleep duration over time" series={[{ label: "Sleep (h)", color: "var(--sleep)", points: data.sleep.filter((s) => s.durationMinutes).sort((a, b) => (a.on < b.on ? -1 : 1)).map((s) => ({ on: s.on, value: Math.round(s.durationMinutes! / 6) / 10 })) }]} />
        )}
      </Card>
      <Notice tone="info">If you often feel very sleepy during the day, wake unrefreshed, or someone notices pauses in your breathing, it&apos;s worth talking to a GP. If you feel too sleepy to drive safely, don&apos;t drive.</Notice>
    </div>
  );
}
