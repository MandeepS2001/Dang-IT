"use client";
import { useState } from "react";
import { Archive, Pause, Play, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Chip, Empty, Input, PageHeader, Select, toast } from "@/components/ui";
import { Heatmap } from "@/components/charts";
import { addDays, dateRange, weekdayOfKey } from "@/domain/time";
import { consistency, streak } from "@/domain/analytics";
import type { Habit } from "@/domain/types";

const SUGGESTIONS = ["Take prescribed medication", "Drink water", "Eat enough protein", "Walk", "Complete planned exercise", "Complete prescribed physiotherapy", "Go to bed earlier", "Eat dinner earlier", "Take a movement break", "Complete a check-in", "Prepare food", "Relax"];
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

function scheduled(h: Habit, on: string) {
  if (on < h.startOn) return false;
  if (h.frequency === "days") return h.days?.includes(weekdayOfKey(on)) ?? false;
  return true;
}

export default function HabitsPage() {
  const { data, today, create, update, remove, settings } = useApp();
  const [title, setTitle] = useState("");
  const [freq, setFreq] = useState<Habit["frequency"]>("daily");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const showStreaks = settings.features.streaks && !settings.noNumbers.streaks;
  const range = dateRange(addDays(today, -83), today);

  const add = async (t = title) => {
    if (!t.trim()) return;
    await create("habits", { title: t.trim(), frequency: freq, days: freq === "days" ? days : undefined, startOn: today, status: "active" });
    setTitle("");
    toast("Habit added");
  };

  const active = data.habits.filter((h) => h.status !== "archived");
  return (
    <div className="space-y-5">
      <PageHeader title="Habits" description="Small, kind habits. Missing a day never erases what you've built — and you can pause any habit during travel, illness or hard weeks." />
      <Card title="New habit">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
          <Input label="Habit" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Walk after lunch" />
          <Select label="How often" value={freq} onChange={(e) => setFreq(e.target.value as Habit["frequency"])} options={[{ value: "daily", label: "Every day" }, { value: "days", label: "Certain days" }, { value: "weekly", label: "Weekly" }]} />
          <Button variant="primary" onClick={() => add()} disabled={!title.trim()}>Add</Button>
        </div>
        {freq === "days" && (
          <div className="mt-3 flex gap-1.5" role="group" aria-label="Days">
            {DAYS.map((d, i) => (
              <Chip key={i} selected={days.includes(i)} onClick={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}>
                <span aria-label={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][i]}>{d}</span>
              </Chip>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SUGGESTIONS.filter((s) => !data.habits.some((h) => h.title === s)).slice(0, 8).map((s) => (
            <button key={s} type="button" className="rounded-full bg-surface-2 px-3 py-1.5 text-xs hover:bg-surface-3" onClick={() => add(s)}>
              + {s}
            </button>
          ))}
        </div>
      </Card>

      {!active.length ? (
        <Empty title="No habits yet">Start with one. Small wins add up.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.map((h) => {
            const done = new Set(data.habitCompletions.filter((c) => c.habitId === h.id).map((c) => c.on));
            const sched30 = dateRange(addDays(today, -29), today).filter((d) => scheduled(h, d));
            const c30 = consistency(sched30, done);
            const c7 = consistency(sched30.slice(-7), done);
            const st = streak([...dateRange(h.startOn, today)].reverse().filter((d) => scheduled(h, d)), done, today);
            const best = (() => {
              let b = 0;
              let cur = 0;
              for (const d of dateRange(h.startOn, today).filter((x) => scheduled(h, x))) {
                cur = done.has(d) ? cur + 1 : 0;
                b = Math.max(b, cur);
              }
              return b;
            })();
            const todayDone = data.habitCompletions.find((c) => c.habitId === h.id && c.on === today);
            return (
              <Card key={h.id} title={h.title} action={h.status === "paused" ? <Badge tone="warning">Paused</Badge> : undefined}>
                <div className="mb-3 flex flex-wrap gap-4 text-sm">
                  <span>This week: <strong className="num">{c7.pct}%</strong></span>
                  <span>30 days: <strong className="num">{c30.done}/{c30.scheduled}</strong></span>
                  {showStreaks && <span>Streak: <strong className="num">{st}</strong> · Best <strong className="num">{best}</strong></span>}
                </div>
                <div className="overflow-x-auto pb-1">
                  <Heatmap label={h.title} days={range.map((on) => ({ on, v: scheduled(h, on) ? (done.has(on) ? 1 : on <= today ? 0 : undefined) : null }))} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {h.status === "active" && scheduled(h, today) && (
                    <Button size="sm" variant={todayDone ? "secondary" : "primary"} onClick={() => (todayDone ? remove("habitCompletions", todayDone.id) : create("habitCompletions", { habitId: h.id, on: today }))}>
                      {todayDone ? "✓ Done today — undo" : "Mark done today"}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => update("habits", { ...h, status: h.status === "paused" ? "active" : "paused" })}>
                    {h.status === "paused" ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />} {h.status === "paused" ? "Resume" : "Pause"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => update("habits", { ...h, status: "archived" })}><Archive className="h-4 w-4" aria-hidden /> Archive</Button>
                  <Button size="sm" variant="ghost" onClick={async () => { if (confirm(`Delete "${h.title}" and its history?`)) { for (const c of data.habitCompletions.filter((x) => x.habitId === h.id)) await remove("habitCompletions", c.id); await remove("habits", h.id); } }}><Trash2 className="h-4 w-4" aria-hidden /> Delete</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {data.habits.some((h) => h.status === "archived") && (
        <Card title="Archived">
          <ul className="text-sm">
            {data.habits.filter((h) => h.status === "archived").map((h) => (
              <li key={h.id} className="flex items-center justify-between py-1">
                {h.title}
                <Button size="sm" variant="ghost" onClick={() => update("habits", { ...h, status: "active" })}>Restore</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
