"use client";
import Link from "next/link";
import { useState } from "react";
import { HeartPulse } from "lucide-react";
import { useApp } from "@/components/store";
import { Button, Card, Chip, Input, Notice, PageHeader, Textarea, Toggle, toast } from "@/components/ui";
import type { Fact } from "@/domain/types";

const CHANGES: { key: string; label: string; review: string[] }[] = [
  { key: "new_job", label: "New job", review: ["schedule", "calendar", "reminders", "nutrition", "programme"] },
  { key: "hours", label: "Different work hours", review: ["schedule", "calendar", "reminders", "sleep"] },
  { key: "moving", label: "Moving home", review: ["equipment", "calendar", "groceries"] },
  { key: "travel", label: "Travelling", review: ["modes", "equipment", "nutrition", "reminders"] },
  { key: "parent", label: "Becoming a parent", review: ["sleep", "programme", "priorities", "goals"] },
  { key: "study", label: "Starting university", review: ["schedule", "nutrition", "goals"] },
  { key: "retirement", label: "Retirement", review: ["schedule", "goals", "programme"] },
  { key: "condition", label: "New health condition", review: ["health", "programme", "nutrition"] },
  { key: "injury", label: "New injury", review: ["body", "programme"] },
  { key: "surgery", label: "Surgery", review: ["body", "health", "programme", "modes"] },
  { key: "physio", label: "Starting physiotherapy", review: ["recovery", "programme", "calendar"] },
  { key: "difficult", label: "Difficult personal circumstances", review: ["modes", "priorities", "reminders", "support"] },
  { key: "money", label: "Financial changes", review: ["groceries", "equipment"] },
  { key: "returning", label: "Returning to exercise", review: ["programme", "goals"] },
  { key: "goals", label: "Changing goals", review: ["goals", "nutrition", "programme", "dashboard"] },
];

const REVIEW: Record<string, { label: string; href: string }> = {
  schedule: { label: "Work & sleep schedule", href: "/settings" },
  calendar: { label: "Calendar", href: "/calendar" },
  reminders: { label: "Reminders & notifications", href: "/settings#notifications" },
  nutrition: { label: "Nutrition targets", href: "/fuel?tab=targets" },
  programme: { label: "Workout programme", href: "/strong?tab=programmes" },
  sleep: { label: "Sleep plan", href: "/rest" },
  equipment: { label: "Equipment & environments", href: "/settings" },
  groceries: { label: "Groceries & food budget", href: "/fuel/plan" },
  modes: { label: "Lifestyle modes", href: "/settings#modes" },
  priorities: { label: "Conquer Your Day", href: "/conquer" },
  goals: { label: "Goals", href: "/goals" },
  health: { label: "Health records", href: "/health" },
  body: { label: "My Body & Movement", href: "/body" },
  recovery: { label: "Physiotherapy programmes", href: "/recovery" },
  support: { label: "Wellbeing support", href: "/mind" },
  dashboard: { label: "Dashboard layout", href: "/settings#dashboard" },
};

export default function LifeChangedPage() {
  const { create, settings, saveSettings, today } = useApp();
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [on, setOn] = useState(today);
  const [temporary, setTemporary] = useState(false);
  const [until, setUntil] = useState("");
  const [saved, setSaved] = useState(false);

  const reviews = Array.from(new Set(picked.flatMap((k) => CHANGES.find((c) => c.key === k)?.review ?? [])));

  async function save() {
    for (const k of picked) {
      const c = CHANGES.find((x) => x.key === k)!;
      await create("facts", { domain: "lifestyle", key: `life_change_${k}`, label: "Life change", value: `${c.label}${note ? ` — ${note}` : ""} (from ${on})`, provenance: temporary ? "temporary" : "explicit", status: "active", expiresOn: temporary && until ? until : undefined } as Fact);
    }
    setSaved(true);
    toast("Recorded. Your history stays exactly as it was.");
  }

  return (
    <div className="space-y-6">
      <PageHeader kicker="You" title="Life changed" description="Update your circumstances without restarting your journey. Your history and progress stay put." />
      <Card title="What's changed?" icon={<HeartPulse className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          {CHANGES.map((c) => <Chip key={c.key} selected={picked.includes(c.key)} onClick={() => { setSaved(false); setPicked(picked.includes(c.key) ? picked.filter((p) => p !== c.key) : [...picked, c.key]); }}>{c.label}</Chip>)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Input type="date" label="From" value={on} onChange={(e) => setOn(e.target.value)} />
          <div className="space-y-2">
            <Toggle checked={temporary} onChange={setTemporary} label="This is temporary" description="Temporary changes shape suggestions without permanently redefining you." />
            {temporary && <Input type="date" label="Until (optional)" value={until} onChange={(e) => setUntil(e.target.value)} />}
          </div>
        </div>
        <Textarea className="mt-3" label="Anything else? (optional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
        <Button className="mt-3" variant="primary" disabled={!picked.length} onClick={() => void save()}>Record change</Button>
      </Card>

      {picked.includes("difficult") && <Notice tone="info" title="Go gently">Minimum Day is there whenever you need it, and talking to someone you trust or a professional can help. Nothing here is a failure.</Notice>}
      {(picked.includes("injury") || picked.includes("surgery") || picked.includes("condition")) && <Notice tone="warning" title="Follow your clinician first">Record any restrictions or guidance you've been given in My Body & Movement. Until then, DANG IT. treats unknown limitations conservatively — not as clearance.</Notice>}

      {picked.length > 0 && (
        <Card title={saved ? "Now, let's reassess together" : "You'll be able to review"}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {reviews.map((r) => <li key={r}><Link href={REVIEW[r].href} className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold hover:bg-surface-2">{REVIEW[r].label}</Link></li>)}
          </ul>
          {picked.includes("travel") && (
            <div className="mt-3"><Toggle checked={settings.modes.travel} onChange={(v) => void saveSettings({ ...settings, modes: { ...settings.modes, travel: v } })} label="Travel mode" description="Shorter, equipment-light suggestions and flexible meal options." /></div>
          )}
          {(picked.includes("difficult") || picked.includes("parent")) && (
            <div className="mt-3"><Toggle checked={settings.modes.busy} onChange={(v) => void saveSettings({ ...settings, modes: { ...settings.modes, busy: v } })} label="Busy mode" description="Shorter, practical actions." /></div>
          )}
          {(picked.includes("surgery") || picked.includes("injury")) && (
            <div className="mt-3"><Toggle checked={settings.modes.recovery} onChange={(v) => void saveSettings({ ...settings, modes: { ...settings.modes, recovery: v } })} label="Recovery mode" description="Prioritises rest and professional instructions." /></div>
          )}
          <p className="mt-3 text-xs text-subtle">Nothing is changed automatically — programmes, targets and clinician instructions only change when you change them.</p>
        </Card>
      )}
    </div>
  );
}
