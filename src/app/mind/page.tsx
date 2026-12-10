"use client";
import Link from "next/link";
import { useApp } from "@/components/store";
import { Card, Empty, Notice, PageHeader, Stat, Why } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { mean, pairByDay, pearson } from "@/domain/analytics";
import { safetyInfo, wellbeingSupportNeeded } from "@/domain/safety";
import { addDays } from "@/domain/time";
import type { CheckIn } from "@/domain/types";

const METRICS: { k: keyof CheckIn; l: string; c: string }[] = [
  { k: "mood", l: "Mood", c: "var(--wellbeing)" },
  { k: "physicalEnergy", l: "Physical energy", c: "var(--brand)" },
  { k: "mentalEnergy", l: "Mental energy", c: "var(--info)" },
  { k: "stress", l: "Stress", c: "var(--warning)" },
  { k: "motivation", l: "Motivation", c: "var(--strength)" },
  { k: "confidence", l: "Confidence", c: "var(--recovery)" },
];

export default function MindPage() {
  const { data, profile, today } = useApp();
  const recent = data.checkins.filter((c) => c.on > addDays(today, -30)).sort((a, b) => (a.on < b.on ? -1 : 1));
  const moods = data.checkins.filter((c) => c.on > addDays(today, -14) && c.mood != null).map((c) => c.mood!);
  const support = wellbeingSupportNeeded(moods);
  const info = safetyInfo(profile.region);
  const tags = recent.flatMap((c) => c.tags).reduce<Record<string, number>>((a, t) => ((a[t] = (a[t] ?? 0) + 1), a), {});
  const sleepMood = pearson(pairByDay(data.sleep.filter((s) => s.durationMinutes).map((s) => ({ on: s.on, value: s.durationMinutes! / 60 })), data.checkins.filter((c) => c.mood != null).map((c) => ({ on: c.on, value: c.mood! }))));
  const actEnergy = pearson(pairByDay(Object.values(data.activities.reduce<Record<string, { on: string; value: number }>>((a, x) => { if (x.kind !== "driving") { a[x.on] ??= { on: x.on, value: 0 }; a[x.on].value += x.minutes ?? 0; } return a; }, {})), data.checkins.filter((c) => c.physicalEnergy != null).map((c) => ({ on: c.on, value: c.physicalEnergy! }))));
  return (
    <div className="space-y-4">
      <PageHeader title="DANG Mind" kicker="Mood, energy & wellbeing" description="A private space to notice how you're doing. Nothing here is a diagnosis or a score of your worth." />
      {support && (
        <Notice tone="warning" title="It looks like things have been hard lately">
          You&apos;ve recorded low mood on several recent days. Talking to someone you trust, your GP, or a support line can help.{info.crisis?.length ? ` Support lines: ${info.crisis.map((c) => `${c.name} ${c.number}`).join(", ")}.` : ""} If you&apos;re in danger, call {info.emergency}. DANG IT. isn&apos;t a replacement for people or professional care.
        </Notice>
      )}
      {!recent.length ? (
        <Empty title="No check-ins in the last 30 days" action={<Link href="/check-in" className="underline">Do a 30-second check-in</Link>}>Mood and energy trends come from your daily check-ins.</Empty>
      ) : (
        <>
          <Card>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {METRICS.map((m) => { const v = recent.map((c) => c[m.k] as number | undefined).filter((x): x is number => x != null); return <Stat key={m.k} label={`${m.l} (30-day avg)`} value={v.length ? mean(v)!.toFixed(1) : "—"} unit={v.length ? "/10" : undefined} sub={v.length ? `${v.length} days` : "not recorded"} />; })}
            </div>
          </Card>
          <Card title="Trends">
            <LineChart yMin={1} yMax={10} summary={`Mood, energy and stress across ${recent.length} check-ins in the last 30 days.`} series={METRICS.slice(0, 4).map((m) => ({ label: m.l, color: m.c, points: recent.filter((c) => c[m.k] != null).map((c) => ({ on: c.on, value: c[m.k] as number })) }))} />
          </Card>
        </>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Relationships in your data">
          {[{ t: "Sleep duration & mood", c: sleepMood }, { t: "Active minutes & physical energy", c: actEnergy }].map(({ t, c }) => (
            <div key={t} className="mb-3">
              <p className="text-sm font-medium">{t}</p>
              {c.sufficient ? <p className="text-sm">{c.strength === "none" ? "No clear relationship" : `${c.strength[0].toUpperCase() + c.strength.slice(1)} ${c.r > 0 ? "positive" : "negative"} relationship`} across {c.n} days (r = {c.r}).</p> : <p className="text-sm text-muted">{c.caveat}</p>}
            </div>
          ))}
          <Why title="About these" reasons={["Correlation doesn't establish cause. Other things in your life may explain both.", "Only days with both values recorded are used — nothing is filled in."]} />
        </Card>
        <Card title="Tags you've used (30 days)">
          {Object.keys(tags).length ? <ul className="flex flex-wrap gap-2">{Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([t, n]) => <li key={t} className="rounded-full bg-surface-2 px-3 py-1 text-sm">{t} · {n}</li>)}</ul> : <p className="text-sm text-muted">No tags yet. Add them in your check-in.</p>}
        </Card>
      </div>
    </div>
  );
}
