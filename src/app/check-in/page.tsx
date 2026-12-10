"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/store";
import { useDerived } from "@/components/derived";
import { Button, Chip, Input, PageHeader, Scale, Textarea, Toggle, toast } from "@/components/ui";
import { SymptomForm } from "@/components/symptom-form";
import type { CheckIn } from "@/domain/types";

const TAGS = ["Exhausted", "Productive", "Happy", "Stressed", "Overwhelmed", "Confident", "Unmotivated", "Rested", "Sore", "Busy", "Unwell"];

export default function CheckInPage() {
  const { data, today, create, update, settings } = useApp();
  const d = useDerived();
  const router = useRouter();
  const existing = d.checkin;
  const [c, setC] = useState<Partial<CheckIn>>(existing ?? { tags: [], symptomFlags: [] });
  const [showSymptom, setShowSymptom] = useState(false);
  const set = (patch: Partial<CheckIn>) => setC((x) => ({ ...x, ...patch }));

  // Condition-specific quick symptom questions — only for what this person tracks.
  const trackers = new Set(data.conditions.filter((x) => x.status !== "resolved").flatMap((x) => x.trackers));
  const regions = new Set(data.injuries.filter((i) => i.status !== "resolved").flatMap((i) => i.regions.map((r) => r.region)));
  const quick: { key: string; label: string }[] = [];
  if (trackers.has("asthma")) quick.push({ key: "asthma_symptoms", label: "Asthma symptoms today" });
  if (trackers.has("reflux")) quick.push({ key: "reflux_symptoms", label: "Reflux or heartburn" });
  for (const r of regions) quick.push({ key: `${r}_discomfort`, label: `${r.replace("_", " ").replace(/^./, (s) => s.toUpperCase())} discomfort` });
  if (data.physioProgrammes.some((p) => p.status === "active")) quick.push({ key: "recovery_symptoms", label: "Recovery symptoms" });

  const save = async () => {
    const rec = { tags: [], symptomFlags: [], ...c, on: today } as CheckIn;
    if (existing) await update("checkins", { ...existing, ...rec });
    else await create("checkins", rec);
    toast("Check-in saved");
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Daily check-in" kicker="About 30 seconds" description="Skip anything. There are no wrong answers — this just helps DANG IT. fit today around you." />
      <div className="space-y-6 rounded-3xl border border-line bg-surface p-5">
        <Scale label="How did you sleep?" min={1} max={5} value={c.sleepQuality} onChange={(v) => set({ sleepQuality: v })} lowLabel="Poorly" highLabel="Really well" />
        <Scale label="Physical energy" value={c.physicalEnergy} onChange={(v) => set({ physicalEnergy: v })} lowLabel="Running on empty" highLabel="Full of energy" />
        <Scale label="Mental energy" value={c.mentalEnergy} onChange={(v) => set({ mentalEnergy: v })} lowLabel="Foggy" highLabel="Sharp" />
        <Scale label="Mood" value={c.mood} onChange={(v) => set({ mood: v })} lowLabel="Low" highLabel="Great" />
        <details className="rounded-2xl bg-surface-2 p-4">
          <summary className="cursor-pointer text-sm font-semibold">More (optional)</summary>
          <div className="mt-4 space-y-5">
            <Scale label="Motivation" value={c.motivation} onChange={(v) => set({ motivation: v })} lowLabel="Low" highLabel="High" />
            <Scale label="Stress" value={c.stress} onChange={(v) => set({ stress: v })} lowLabel="Calm" highLabel="Very stressed" />
            <Scale label="Confidence" value={c.confidence} onChange={(v) => set({ confidence: v })} lowLabel="Low" highLabel="High" />
            <Scale label="Muscle soreness" min={0} max={10} value={c.soreness} onChange={(v) => set({ soreness: v })} lowLabel="None" highLabel="Very sore" />
          </div>
        </details>
        <Scale label="Any discomfort or pain?" min={0} max={10} value={c.discomfort} onChange={(v) => set({ discomfort: v })} lowLabel="None" highLabel="Severe" />
        {(c.discomfort ?? 0) > 0 && <Input label="Where?" value={c.discomfortRegion ?? ""} onChange={(e) => set({ discomfortRegion: e.target.value })} />}
        {quick.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Anything from what you track?</legend>
            <div className="flex flex-wrap gap-2">
              {quick.map((q) => (
                <Chip key={q.key} selected={c.symptomFlags?.includes(q.key)} onClick={() => set({ symptomFlags: c.symptomFlags?.includes(q.key) ? c.symptomFlags.filter((x) => x !== q.key) : [...(c.symptomFlags ?? []), q.key] })}>
                  {q.label}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}
        <Toggle label="I'm feeling unwell" description="DANG IT. will suggest rest, not exercise." checked={!!c.unwell} onChange={(v) => set({ unwell: v })} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">How much time do you have for yourself today?</legend>
          <div className="flex flex-wrap gap-2">
            {[5, 10, 15, 30, 60].map((m) => (
              <Chip key={m} selected={c.availableMinutes === m} onClick={() => set({ availableMinutes: c.availableMinutes === m ? undefined : m })}>
                {m < 60 ? `${m} min` : "An hour or more"}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Input label="What would make today feel successful?" value={c.successLooksLike ?? ""} onChange={(e) => set({ successLooksLike: e.target.value })} placeholder="e.g. Get through work and cook dinner" />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Tags (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {TAGS.map((t) => (
              <Chip key={t} selected={c.tags?.includes(t)} onClick={() => set({ tags: c.tags?.includes(t) ? c.tags.filter((x) => x !== t) : [...(c.tags ?? []), t] })}>
                {t}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Textarea label="Note (optional, private)" value={c.note ?? ""} onChange={(e) => set({ note: e.target.value })} />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="lg" onClick={save}>Save check-in</Button>
          <Button variant="outline" onClick={() => setShowSymptom((s) => !s)}>{showSymptom ? "Hide symptom log" : "Log a symptom in detail"}</Button>
        </div>
        {(c.physicalEnergy ?? 10) <= 3 && !settings.minimumDay.active && <p className="text-sm text-muted">Energy is low. Minimum Day is available from Today if you'd like just the essentials.</p>}
      </div>
      {showSymptom && (
        <div className="mt-4 rounded-3xl border border-line bg-surface p-5">
          <SymptomForm />
        </div>
      )}
    </div>
  );
}
