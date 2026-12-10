"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bed, BookOpen, Brain, Droplet, Dumbbell, Footprints, HeartPulse, ListChecks, Pill, RefreshCcw, Scale as ScaleIcon, Sparkles, UtensilsCrossed, Zap } from "lucide-react";
import { useApp } from "./store";
import { Button, Input, Modal, Scale, Select, Textarea, cx, num, toast } from "./ui";
import { SymptomForm } from "./symptom-form";
import { sleepDuration } from "@/domain/time";
import type { MealSlot } from "@/domain/types";

type Kind = "weight" | "food" | "water" | "steps" | "workout" | "sleep" | "medication" | "mood" | "energy" | "symptom" | "physio" | "habit" | "journal" | "victory";

const OPTIONS: { kind: Kind; label: string; icon: typeof Droplet; tone: string; feature?: "weight" | "nutrition" | "journal" | "physio" | "medical" }[] = [
  { kind: "water", label: "Water", icon: Droplet, tone: "hydration" },
  { kind: "food", label: "Food", icon: UtensilsCrossed, tone: "nutrition", feature: "nutrition" },
  { kind: "energy", label: "Energy", icon: Zap, tone: "brand" },
  { kind: "mood", label: "Mood", icon: Brain, tone: "wellbeing" },
  { kind: "weight", label: "Weight", icon: ScaleIcon, tone: "info", feature: "weight" },
  { kind: "steps", label: "Steps", icon: Footprints, tone: "recovery" },
  { kind: "workout", label: "Workout", icon: Dumbbell, tone: "strength" },
  { kind: "sleep", label: "Sleep", icon: Bed, tone: "sleep" },
  { kind: "medication", label: "Medication", icon: Pill, tone: "info", feature: "medical" },
  { kind: "symptom", label: "Symptom", icon: HeartPulse, tone: "danger" },
  { kind: "physio", label: "Physio", icon: RefreshCcw, tone: "recovery" },
  { kind: "habit", label: "Habit", icon: ListChecks, tone: "brand" },
  { kind: "journal", label: "Journal", icon: BookOpen, tone: "wellbeing", feature: "journal" },
  { kind: "victory", label: "Victory", icon: Sparkles, tone: "brand" },
];

export function QuickLog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const { settings } = useApp();
  const close = () => {
    setKind(null);
    onClose();
  };
  const opts = OPTIONS.filter((o) => !o.feature || settings.features[o.feature]);
  return (
    <Modal open={open} onClose={close} title={kind ? `Log ${OPTIONS.find((o) => o.kind === kind)?.label.toLowerCase()}` : "Quick log"}>
      {!kind ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {opts.map((o) => (
            <button key={o.kind} type="button" onClick={() => setKind(o.kind)} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface-2 p-2 text-sm font-medium hover:bg-surface-3">
              <o.icon className="h-5 w-5" style={{ color: `var(--${o.tone})` }} aria-hidden />
              {o.label}
            </button>
          ))}
        </div>
      ) : (
        <div>
          <QuickForm kind={kind} done={close} />
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => setKind(null)}>
            ← All options
          </Button>
        </div>
      )}
    </Modal>
  );
}

function QuickForm({ kind, done }: { kind: Kind; done: () => void }) {
  const app = useApp();
  const { create, update, data, today, profile, settings, nowHM } = app;
  const router = useRouter();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [c, setC] = useState("");
  const [scale, setScale] = useState<number>();
  const [slot, setSlot] = useState<MealSlot>("snack");
  const nowIso = () => new Date().toISOString();

  const upsertCheckin = async (patch: Record<string, unknown>) => {
    const ex = data.checkins.find((x) => x.on === today);
    if (ex) await update("checkins", { ...ex, ...patch });
    else await create("checkins", { on: today, tags: [], symptomFlags: [], ...patch });
  };

  switch (kind) {
    case "water":
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {settings.hydrationQuick.map((ml) => (
              <Button key={ml} variant="primary" onClick={async () => { await create("hydration", { on: today, at: nowIso(), ml, beverage: "water" }); toast(`+${ml} ml`); done(); }}>
                +{ml} ml
              </Button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <Input label="Custom (ml)" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} />
            <Input label="Drink" value={b} placeholder="water" onChange={(e) => setB(e.target.value)} />
            <Button disabled={!num(a)} onClick={async () => { await create("hydration", { on: today, at: nowIso(), ml: num(a)!, beverage: b || "water" }); toast("Logged"); done(); }}>Add</Button>
          </div>
        </div>
      );
    case "weight":
      return (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const v = num(a); if (!v || v < 20 || v > 400) return; const kg = profile.units.weight === "lb" ? v / 2.20462 : v; await create("weights", { at: nowIso(), on: today, kg: Math.round(kg * 100) / 100, conditions: (b || undefined) as never, source: "manual" }); toast("Weight saved"); done(); }}>
          <Input label={`Weight (${profile.units.weight})`} inputMode="decimal" autoFocus value={a} onChange={(e) => setA(e.target.value)} hint="Daily changes are normal — the trend is what matters." />
          <Select label="Conditions (optional)" value={b} onChange={(e) => setB(e.target.value)} options={[{ value: "", label: "—" }, { value: "morning_fasted", label: "Morning, before eating" }, { value: "morning", label: "Morning" }, { value: "evening", label: "Evening" }, { value: "other", label: "Other" }]} />
          <Button type="submit" variant="primary" disabled={!num(a)}>Save</Button>
        </form>
      );
    case "food": {
      const recent = Array.from(new Map([...data.foodEntries].sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1)).map((f) => [f.name, f])).values()).slice(0, 6);
      return (
        <div className="space-y-3">
          {recent.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold text-muted">Repeat a recent food</p>
              <div className="flex flex-wrap gap-2">
                {recent.map((f) => (
                  <Button key={f.id} size="sm" onClick={async () => { const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = f; await create("foodEntries", { ...rest, on: today, at: nowIso() }); toast(`${f.name} added`); done(); }}>
                    {f.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <form className="grid grid-cols-2 gap-2" onSubmit={async (e) => { e.preventDefault(); if (!a) return; await create("foodEntries", { on: today, at: nowIso(), slot, name: a, quantity: 1, serving: "1 serve", kcal: num(b), protein: num(c), verification: "user_entered" }); toast("Food logged"); done(); }}>
            <Input label="What did you have?" className="col-span-2" value={a} onChange={(e) => setA(e.target.value)} />
            <Input label="kcal (optional)" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} />
            <Input label="Protein g (optional)" inputMode="numeric" value={c} onChange={(e) => setC(e.target.value)} />
            <Select label="Meal" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)} options={["breakfast", "lunch", "dinner", "snack", "drink"].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
            <div className="flex items-end gap-2">
              <Button type="submit" variant="primary" disabled={!a}>Save</Button>
              <Button onClick={() => { router.push("/fuel"); done(); }}>Search foods</Button>
            </div>
          </form>
        </div>
      );
    }
    case "steps":
      return (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); await create("activities", { on: today, kind: num(a) ? "steps" : "walk", steps: num(a), minutes: num(b), source: "manual" }); toast("Activity saved"); done(); }}>
          <Input label="Steps" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} />
          <Input label="…or minutes of activity" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} hint="Wheeling, swimming, cycling or any movement counts." />
          <Button type="submit" variant="primary" disabled={!num(a) && !num(b)}>Save</Button>
        </form>
      );
    case "sleep":
      return (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const dur = a && b ? sleepDuration(a, b) : undefined; await create("sleep", { on: today, bedtime: a || undefined, wake: b || undefined, durationMinutes: dur, quality: scale }); toast("Sleep saved"); done(); }}>
          <div className="grid grid-cols-2 gap-2">
            <Input type="time" label="Went to bed" value={a} onChange={(e) => setA(e.target.value)} />
            <Input type="time" label="Woke up" value={b} onChange={(e) => setB(e.target.value)} />
          </div>
          <Scale label="Sleep quality" min={1} max={5} value={scale} onChange={setScale} lowLabel="Poor" highLabel="Great" />
          <Button type="submit" variant="primary">Save</Button>
        </form>
      );
    case "mood":
    case "energy":
      return (
        <div className="space-y-3">
          <Scale label={kind === "mood" ? "How's your mood?" : "Physical energy"} value={scale} onChange={setScale} lowLabel="Low" highLabel="High" />
          <Button variant="primary" disabled={scale == null} onClick={async () => { await upsertCheckin(kind === "mood" ? { mood: scale } : { physicalEnergy: scale }); toast("Saved"); done(); }}>Save</Button>
        </div>
      );
    case "medication": {
      const meds = data.medications.filter((m) => m.status === "active");
      if (!meds.length) return <p className="text-sm text-muted">No active medications recorded. Add them in DANG Health.</p>;
      return (
        <ul className="space-y-2">
          {meds.map((m) => {
            const logged = data.medicationLogs.find((l) => l.medicationId === m.id && l.on === today);
            return (
              <li key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 p-3">
                <div className="min-w-0">
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs text-muted">{m.verified ? `${m.dose ?? ""} ${m.unit ?? ""}` : "Dose not yet verified"}{logged ? ` · ${logged.state} today` : ""}</div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="primary" onClick={async () => { await create("medicationLogs", { medicationId: m.id, on: today, time: nowHM, state: "taken" }); toast("Marked taken"); done(); }}>Taken</Button>
                  <Button size="sm" onClick={async () => { await create("medicationLogs", { medicationId: m.id, on: today, time: nowHM, state: "skipped" }); toast("Marked skipped"); done(); }}>Skipped</Button>
                </div>
              </li>
            );
          })}
        </ul>
      );
    }
    case "symptom":
      return <SymptomForm onSaved={done} />;
    case "habit": {
      const habits = data.habits.filter((h) => h.status === "active");
      if (!habits.length) return <p className="text-sm text-muted">No habits yet. Create some in Habits.</p>;
      return (
        <ul className="space-y-2">
          {habits.map((h) => {
            const doneToday = data.habitCompletions.find((x) => x.habitId === h.id && x.on === today);
            return (
              <li key={h.id}>
                <button type="button" aria-pressed={!!doneToday} onClick={async () => { if (doneToday) await app.remove("habitCompletions", doneToday.id); else await create("habitCompletions", { habitId: h.id, on: today }); }} className={cx("flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 text-left", doneToday ? "border-brand bg-brand/10" : "border-line bg-surface-2")}>
                  <span aria-hidden>{doneToday ? "✓" : "○"}</span> {h.title}
                </button>
              </li>
            );
          })}
        </ul>
      );
    }
    case "journal":
      return (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!a.trim()) return; await create("journal", { on: today, body: a, kind: "note", tags: [], favourite: false }); toast("Saved privately"); done(); }}>
          <Textarea label="A quick note (private)" autoFocus value={a} onChange={(e) => setA(e.target.value)} />
          <Button type="submit" variant="primary" disabled={!a.trim()}>Save</Button>
        </form>
      );
    case "victory":
      return (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!a.trim()) return; await create("victories", { on: today, text: a }); toast("Victory recorded"); done(); }}>
          <Input label="What went well?" autoFocus value={a} onChange={(e) => setA(e.target.value)} placeholder="I went to bed earlier" />
          <div className="flex flex-wrap gap-1.5">
            {["I woke up feeling rested", "I moved more comfortably", "I prepared a meal", "I listened to my body and rested", "I went to bed earlier"].map((s) => (
              <button key={s} type="button" className="rounded-full bg-surface-2 px-3 py-1.5 text-xs hover:bg-surface-3" onClick={() => setA(s)}>{s}</button>
            ))}
          </div>
          <Button type="submit" variant="primary" disabled={!a.trim()}>Save</Button>
        </form>
      );
    case "workout":
      return (
        <div className="space-y-2">
          <Button variant="primary" onClick={() => { router.push("/strong"); done(); }}>Go to today's workout</Button>
          <p className="text-xs text-muted">Or log an activity quickly via Steps.</p>
        </div>
      );
    case "physio":
      return <Button variant="primary" onClick={() => { router.push("/recovery"); done(); }}>Open prescribed exercises</Button>;
  }
}
