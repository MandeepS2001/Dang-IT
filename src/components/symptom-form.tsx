"use client";
import { useState } from "react";
import { useApp } from "./store";
import { Button, Chip, Input, Scale, Select, Textarea, toast } from "./ui";
import { RED_FLAGS, evaluateRedFlags } from "@/domain/safety";
import type { BodyRegion, Side, SymptomLog } from "@/domain/types";
import { SafetyAlertView } from "./safety-alert";

const QUALITIES = ["Sharp", "Dull ache", "Stiffness", "Burning", "Tingling", "Numbness", "Weakness", "Swelling", "Reduced mobility", "Breathlessness", "Wheeze", "Cough", "Chest tightness", "Dizziness", "Fatigue", "Heartburn", "Nausea", "Vomiting"];
const REGIONS: { value: string; label: string }[] = [
  { value: "general", label: "General / whole body" },
  { value: "breathing", label: "Breathing" },
  { value: "digestive", label: "Digestive" },
  ...["head", "neck", "upper_back", "lower_back", "shoulder", "elbow", "wrist", "hand", "chest", "abdomen", "hip", "glutes", "knee", "ankle", "foot", "other"].map((r) => ({ value: r, label: r.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) })),
];

export function SymptomForm({ onSaved, defaults }: { onSaved?: () => void; defaults?: Partial<SymptomLog> }) {
  const { create, today, profile } = useApp();
  const [region, setRegion] = useState<string>(defaults?.region ?? "general");
  const [side, setSide] = useState<Side>(defaults?.side ?? "none");
  const [severity, setSeverity] = useState<number | undefined>(defaults?.severity);
  const [qualities, setQualities] = useState<string[]>([]);
  const [flags, setFlags] = useState<string[]>([]);
  const [context, setContext] = useState<SymptomLog["context"]>(defaults?.context ?? "daily");
  const [aggravatedBy, setAggr] = useState("");
  const [associated, setAssoc] = useState("");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const alert = evaluateRedFlags(flags, profile.region);
  const tracker = region === "breathing" ? "asthma" : region === "digestive" ? "reflux" : defaults?.tracker;

  const save = async () => {
    await create("symptoms", {
      at: new Date().toISOString(),
      on: today,
      region: region as BodyRegion,
      side,
      severity: severity ?? 0,
      qualities,
      redFlags: flags,
      context,
      aggravatedBy: aggravatedBy || undefined,
      associatedWith: associated || undefined,
      notes: notes || undefined,
      tracker,
    });
    setSaved(true);
    toast("Symptom recorded");
    if (!flags.length) onSaved?.();
  };

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Are any of these happening now?</legend>
        <div className="flex flex-wrap gap-1.5">
          {RED_FLAGS.map((f) => (
            <Chip key={f.key} selected={flags.includes(f.key)} onClick={() => setFlags((x) => (x.includes(f.key) ? x.filter((k) => k !== f.key) : [...x, f.key]))}>
              {f.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      {alert && <SafetyAlertView alert={alert} />}
      <div className="grid grid-cols-2 gap-2">
        <Select label="Where" value={region} onChange={(e) => setRegion(e.target.value)} options={REGIONS} />
        <Select label="Side" value={side} onChange={(e) => setSide(e.target.value as Side)} options={[{ value: "none", label: "Not applicable" }, { value: "left", label: "Left" }, { value: "right", label: "Right" }, { value: "both", label: "Both" }]} />
      </div>
      <Scale label="Severity (0 = none, 10 = worst imaginable)" min={0} max={10} value={severity} onChange={setSeverity} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What does it feel like? (optional)</legend>
        <div className="flex flex-wrap gap-1.5">
          {QUALITIES.map((q) => (
            <Chip key={q} selected={qualities.includes(q)} onClick={() => setQualities((x) => (x.includes(q) ? x.filter((k) => k !== q) : [...x, q]))}>
              {q}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Select label="When" value={context ?? "daily"} onChange={(e) => setContext(e.target.value as SymptomLog["context"])} options={[{ value: "daily", label: "During the day" }, { value: "night", label: "At night" }, { value: "before_exercise", label: "Before exercise" }, { value: "during_exercise", label: "During exercise" }, { value: "after_exercise", label: "After exercise" }]} />
      <Input label="Aggravated by (optional)" value={aggravatedBy} onChange={(e) => setAggr(e.target.value)} />
      <Input label="Possibly associated with (optional)" hint="e.g. a food, an activity, clothing. Recording an association doesn't mean it's the cause." value={associated} onChange={(e) => setAssoc(e.target.value)} />
      <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <Button variant="primary" onClick={save} disabled={saved}>
        {saved ? "Saved" : "Save symptom"}
      </Button>
    </div>
  );
}
