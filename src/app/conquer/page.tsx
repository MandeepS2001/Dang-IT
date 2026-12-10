"use client";
import { useState } from "react";
import { Moon, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { useDerived } from "@/components/derived";
import { Button, Card, Input, PageHeader, Textarea, Toggle, toast } from "@/components/ui";
import { PriorityList } from "@/components/priorities";
import { dayScoreText } from "@/domain/coach";
import { addDays, formatDateKey } from "@/domain/time";

export default function ConquerPage() {
  const { data, today, settings, saveSettings, update } = useApp();
  const d = useDerived();
  const [reflection, setReflection] = useState(d.plan?.reflection ?? "");
  const [newAction, setNewAction] = useState("");
  const history = [...data.dayPlans].filter((p) => p.on < today && p.on >= addDays(today, -14)).sort((a, b) => (a.on < b.on ? 1 : -1));
  const md = settings.minimumDay;

  return (
    <div className="space-y-5">
      <PageHeader title="Conquer Your Day" kicker="Your definition of a good day" description="One to five meaningful priorities. Partial progress counts. A recovery day can be a successful day." />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Today's priorities">
          <PriorityList />
        </Card>
        <Card title="End of day">
          {d.plan?.priorities.length ? <p className="mb-3 text-sm">{dayScoreText(d.plan.priorities)}</p> : <p className="mb-3 text-sm text-muted">Set priorities to see a summary here.</p>}
          <Textarea label="Anything to remember about today? (optional)" value={reflection} onChange={(e) => setReflection(e.target.value)} />
          <Button
            className="mt-3"
            disabled={!d.plan}
            onClick={async () => {
              if (!d.plan) return;
              await update("dayPlans", { ...d.plan, reflection, closedAt: new Date().toISOString() });
              toast("Day saved. Rest well.");
            }}
          >
            Close the day
          </Button>
        </Card>
      </div>

      <Card id="minimum" title="Minimum Day" icon={<Moon className="h-4 w-4" />} tone="sleep">
        <p className="mb-3 text-sm text-muted">For fatigue, busy periods, poor sleep, flare-ups, travel or hard days. It simplifies Today, hides performance metrics and pauses optional reminders. It never hides medication reminders or safety information. It's not failure — it's taking care of yourself.</p>
        <Toggle label="Minimum Day is on" checked={md.active} onChange={async (v) => { await saveSettings({ ...settings, minimumDay: { ...md, active: v, since: v ? new Date().toISOString() : undefined } }); toast(v ? "Minimum Day on" : "Welcome back"); }} />
        <Toggle label="Pause optional reminders" description="Essential medication reminders stay on." checked={md.pauseReminders} onChange={(v) => saveSettings({ ...settings, minimumDay: { ...md, pauseReminders: v } })} />
        <p className="mb-2 mt-3 text-sm font-semibold">Achievable actions</p>
        <ul className="space-y-1.5">
          {md.actions.map((a, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
              <span className="flex-1">{a}</span>
              <button type="button" aria-label={`Remove ${a}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-3" onClick={() => saveSettings({ ...settings, minimumDay: { ...md, actions: md.actions.filter((_, j) => j !== i) } })}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newAction.trim()) return; saveSettings({ ...settings, minimumDay: { ...md, actions: [...md.actions, newAction.trim()] } }); setNewAction(""); }}>
          <Input aria-label="Add an action" placeholder="Add an action" value={newAction} onChange={(e) => setNewAction(e.target.value)} />
          <Button type="submit" aria-label="Add"><Plus className="h-4 w-4" /></Button>
        </form>
      </Card>

      <Card title="Recent days">
        {history.length ? (
          <ul className="divide-y divide-line">
            {history.map((p) => (
              <li key={p.id} className="py-2 text-sm">
                <span className="num font-medium">{formatDateKey(p.on)}</span> — <span className="text-muted">{dayScoreText(p.priorities)}</span>
                {p.reflection && <p className="mt-0.5 text-xs text-subtle">“{p.reflection}”</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Your recent days will appear here.</p>
        )}
      </Card>
    </div>
  );
}
