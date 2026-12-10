"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useApp, uid } from "./store";
import { useDerived } from "./derived";
import { Button, Input, Why, cx, toast } from "./ui";
import { dayScoreText, suggestPriorities } from "@/domain/coach";
import type { DayPlan, Priority } from "@/domain/types";

export function PriorityList({ compact }: { compact?: boolean }) {
  const app = useApp();
  const { data, today, create, update, settings, profile } = app;
  const d = useDerived();
  const plan = d.plan;
  const [text, setText] = useState("");

  const suggestions = () =>
    suggestPriorities({
      goals: data.goals,
      profile,
      readiness: d.readiness,
      minimumDay: settings.minimumDay.active,
      workday: d.daySchedule.working,
      plannedWorkout: d.plannedDay?.label,
      physioActive: data.physioProgrammes.some((p) => p.status === "active"),
      medsActive: data.medications.some((m) => m.status === "active"),
      nutritionOn: settings.features.nutrition,
    });

  const save = async (priorities: Priority[], extra: Partial<DayPlan> = {}) => {
    if (plan) await update("dayPlans", { ...plan, priorities, ...extra });
    else await create("dayPlans", { on: today, priorities, ...extra });
  };

  if (!plan || !plan.priorities.length) {
    const sug = suggestions();
    return (
      <div>
        <p className="mb-3 text-sm text-muted">What would make today feel successful? Pick one to five things — or write your own.</p>
        <ul className="mb-3 space-y-1.5">
          {sug.map((s) => (
            <li key={s.id} className="text-sm">
              • {s.text} <span className="text-xs text-subtle">— {s.reason}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => save(sug.map((s) => ({ ...s, id: uid() })))}>Use these</Button>
          <Button size="sm" onClick={() => save([])}>Start blank</Button>
        </div>
        {plan && <AddRow text={text} setText={setText} onAdd={() => { if (!text.trim()) return; save([{ id: uid(), text, done: false, origin: "custom" }]); setText(""); }} />}
      </div>
    );
  }

  const toggle = (id: string) =>
    save(plan.priorities.map((p) => (p.id === id ? (p.done ? { ...p, done: false, partial: false } : p.partial ? { ...p, done: true, partial: false } : { ...p, partial: true }) : p)));

  return (
    <div>
      <ul className="space-y-1.5">
        {plan.priorities.map((p) => (
          <li key={p.id} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggle(p.id)}
              aria-label={`${p.text}: ${p.done ? "done" : p.partial ? "partly done" : "not done"}. Activate to change.`}
              className={cx("flex min-h-11 flex-1 items-center gap-3 rounded-xl px-3 text-left text-sm", p.done ? "bg-brand/12" : p.partial ? "bg-surface-3" : "bg-surface-2")}
            >
              <span aria-hidden className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold", p.done ? "border-brand bg-brand text-brand-fg" : p.partial ? "border-brand text-brand" : "border-line")}>
                {p.done ? "✓" : p.partial ? "½" : ""}
              </span>
              <span className={cx(p.done && "text-muted")}>{p.text}</span>
            </button>
            {!compact && (
              <button type="button" aria-label={`Remove ${p.text}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => save(plan.priorities.filter((x) => x.id !== p.id))}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Tap once for partly done, again for done. {dayScoreText(plan.priorities)}</p>
      {!compact && plan.priorities.length < 5 && (
        <AddRow text={text} setText={setText} onAdd={async () => { if (!text.trim()) return; await save([...plan.priorities, { id: uid(), text: text.trim(), done: false, origin: "custom" }]); setText(""); toast("Added"); }} />
      )}
      {!compact && plan.priorities.some((p) => p.reason) && <Why reasons={plan.priorities.filter((p) => p.reason).map((p) => `${p.text}: ${p.reason}`)} title="Why these suggestions?" />}
    </div>
  );
}

function AddRow({ text, setText, onAdd }: { text: string; setText: (v: string) => void; onAdd: () => void }) {
  return (
    <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
      <Input aria-label="Add your own priority" placeholder="Add your own…" value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" aria-label="Add priority"><Plus className="h-4 w-4" /></Button>
    </form>
  );
}
