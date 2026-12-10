"use client";
import { useState } from "react";
import { Printer } from "lucide-react";
import { useApp, uid } from "@/components/store";
import { Badge, Button, Card, Empty, Input, Modal, Notice, PageHeader, Scale, Select, Textarea, download, toast } from "@/components/ui";
import { BarChart } from "@/components/charts";
import { addDays, dateRange, formatDateKey } from "@/domain/time";
import type { PhysioExercise, PhysioProgramme } from "@/domain/types";

export default function RecoveryPage() {
  const { data, create, update, remove, profile, today } = useApp();
  const [editing, setEditing] = useState<Partial<PhysioProgramme> | null>(null);
  const [log, setLog] = useState<{ p: PhysioProgramme; e: PhysioExercise } | null>(null);
  const [q, setQ] = useState<Record<string, string>>({});
  const active = data.physioProgrammes.filter((p) => p.status === "active");
  const days = dateRange(addDays(today, -13), today);

  return (
    <div className="space-y-4">
      <PageHeader title="DANG Recovery" kicker="Physiotherapy & rehabilitation" description="Record and follow the programme your healthcare professional gave you. DANG IT. never changes it." >
        <Button variant="primary" onClick={() => setEditing({ title: "", status: "active", exercises: [], questions: [], provenance: "physio_provided" })}>Add programme</Button>
      </PageHeader>
      <Notice tone="info">This isn&apos;t an automated rehabilitation service. Sets, reps, holds and resistance are only ever what you enter from your clinician — they&apos;re never increased automatically. If symptoms pass the threshold your clinician gave you, stop and contact them.</Notice>
      {!data.physioProgrammes.length && <Empty title="No programmes yet">When a physiotherapist gives you exercises, add them here exactly as prescribed.</Empty>}
      {data.physioProgrammes.map((p) => {
        const logs = data.physioLogs.filter((l) => l.programmeId === p.id);
        return (
          <Card key={p.id} title={p.title} action={<Badge tone={p.status === "active" ? "recovery" : undefined}>{p.status}</Badge>}>
            <p className="text-sm text-muted">{p.clinician ? `From ${p.clinician}` : "Clinician not recorded"}{p.prescribedOn ? ` · prescribed ${formatDateKey(p.prescribedOn, profile.locale)}` : ""}{p.followUpOn ? ` · follow-up ${formatDateKey(p.followUpOn, profile.locale)}` : ""}</p>
            {p.notes && <p className="mt-1 text-sm">{p.notes}</p>}
            <ul className="mt-3 space-y-2">
              {p.exercises.map((e) => {
                const done = logs.find((l) => l.exerciseId === e.id && l.on === today && l.completed);
                return (
                  <li key={e.id} className="rounded-2xl border border-line p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{e.name}</p>
                        <p className="text-sm text-muted">{[e.sets && `${e.sets} sets`, e.reps && `${e.reps} reps`, e.holdSeconds && `hold ${e.holdSeconds}s`, e.durationMinutes && `${e.durationMinutes} min`, e.frequency, e.resistance && `resistance: ${e.resistance}`, e.restSeconds && `rest ${e.restSeconds}s`].filter(Boolean).join(" · ")}</p>
                      </div>
                      {p.status === "active" && <Button size="sm" variant={done ? "secondary" : "primary"} onClick={() => setLog({ p, e })}>{done ? "Done today ✓" : "Log"}</Button>}
                    </div>
                    {e.instructions && <p className="mt-1 text-sm">{e.instructions}</p>}
                    {e.precautions && <p className="mt-1 text-sm text-warning">Precautions: {e.precautions}</p>}
                    {e.symptomThreshold && <p className="mt-1 text-sm">Stop if: {e.symptomThreshold}</p>}
                    {e.videoNote && <p className="mt-1 text-xs text-muted">Clinician video: {e.videoNote}</p>}
                  </li>
                );
              })}
            </ul>
            <div className="mt-3">
              <BarChart summary={`Prescribed exercises completed per day over the last 14 days, out of ${p.exercises.length}.`} color="var(--recovery)" bars={days.map((d) => { const l = logs.filter((x) => x.on === d); return { label: formatDateKey(d, undefined, { weekday: "narrow" }), value: l.length ? l.filter((x) => x.completed).length : null }; })} />
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold">Questions for my physiotherapist ({p.questions.length})</summary>
              <ul className="mt-2 list-disc pl-5 text-sm">{p.questions.map((x, i) => <li key={i}>{x} <button type="button" className="text-xs text-subtle underline" onClick={() => update("physioProgrammes", { ...p, questions: p.questions.filter((_, j) => j !== i) })}>remove</button></li>)}</ul>
              <form className="mt-2 flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (!q[p.id]) return; update("physioProgrammes", { ...p, questions: [...p.questions, q[p.id]] }); setQ({ ...q, [p.id]: "" }); }}>
                <Input aria-label="Question" value={q[p.id] ?? ""} onChange={(ev) => setQ({ ...q, [p.id]: ev.target.value })} placeholder="Add a question" />
                <Button type="submit" size="sm">Add</Button>
              </form>
            </details>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(p)}>Edit (as updated by your clinician)</Button>
              <Button size="sm" variant="ghost" onClick={() => download(`physio-summary-${today}.txt`, physioSummary(p, logs, today), "text/plain")}><Printer className="h-4 w-4" aria-hidden /> Download summary</Button>
              <Select aria-label="Status" value={p.status} onChange={(ev) => update("physioProgrammes", { ...p, status: ev.target.value as PhysioProgramme["status"] })} options={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "completed", label: "Completed" }]} className="w-36" />
              <Button size="sm" variant="ghost" onClick={() => confirm("Delete this programme and its logs?") && remove("physioProgrammes", p.id)}>Delete</Button>
            </div>
          </Card>
        );
      })}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit programme" : "Add programme"} wide>
        {editing && <ProgrammeEditor value={editing} onCancel={() => setEditing(null)} onSave={async (p) => { if (p.id) await update("physioProgrammes", p as PhysioProgramme); else await create("physioProgrammes", p as PhysioProgramme); setEditing(null); toast("Programme saved"); }} />}
      </Modal>
      <Modal open={!!log} onClose={() => setLog(null)} title={log ? `Log: ${log.e.name}` : ""}>
        {log && <LogForm onSave={async (v) => { await create("physioLogs", { programmeId: log.p.id, exerciseId: log.e.id, on: today, ...v }); setLog(null); toast("Logged"); }} threshold={log.e.symptomThreshold} />}
      </Modal>
      {active.length > 0 && <p className="text-xs text-subtle">Document upload and automatic extraction from physio sheets aren&apos;t available yet; please enter exercises manually so nothing is saved without your confirmation.</p>}
    </div>
  );
}

function physioSummary(p: PhysioProgramme, logs: { on: string; exerciseId: string; completed: boolean; symptomsBefore?: number; symptomsAfter?: number; note?: string }[], today: string) {
  const since = addDays(today, -28);
  const recent = logs.filter((l) => l.on >= since);
  return [
    `${p.title}${p.clinician ? ` — ${p.clinician}` : ""}`,
    `Summary prepared ${today} (last 28 days, self-recorded)`,
    "",
    ...p.exercises.map((e) => {
      const l = recent.filter((x) => x.exerciseId === e.id);
      const b = l.filter((x) => x.symptomsBefore != null);
      const a = l.filter((x) => x.symptomsAfter != null);
      return `• ${e.name}: completed ${l.filter((x) => x.completed).length} times${b.length ? `; avg symptoms before ${(b.reduce((s, x) => s + x.symptomsBefore!, 0) / b.length).toFixed(1)}/10` : ""}${a.length ? `, after ${(a.reduce((s, x) => s + x.symptomsAfter!, 0) / a.length).toFixed(1)}/10` : ""}`;
    }),
    "",
    "Notes:",
    ...recent.filter((l) => l.note).map((l) => `  ${l.on}: ${l.note}`),
    "",
    "Questions:",
    ...p.questions.map((x) => `  - ${x}`),
  ].join("\n");
}

function ProgrammeEditor({ value, onSave, onCancel }: { value: Partial<PhysioProgramme>; onSave: (p: Partial<PhysioProgramme>) => void; onCancel: () => void }) {
  const [p, setP] = useState(value);
  const setEx = (id: string, patch: Partial<PhysioExercise>) => setP({ ...p, exercises: p.exercises!.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const n = (v: string) => (v === "" ? undefined : Number(v));
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input label="Programme name" value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} />
        <Input label="Clinician" value={p.clinician ?? ""} onChange={(e) => setP({ ...p, clinician: e.target.value })} />
        <Input type="date" label="Prescribed on" value={p.prescribedOn ?? ""} onChange={(e) => setP({ ...p, prescribedOn: e.target.value || undefined })} />
        <Input type="date" label="Follow-up" value={p.followUpOn ?? ""} onChange={(e) => setP({ ...p, followUpOn: e.target.value || undefined })} />
      </div>
      <Textarea label="Clinician notes" rows={2} value={p.notes ?? ""} onChange={(e) => setP({ ...p, notes: e.target.value })} />
      {p.exercises!.map((e, i) => (
        <fieldset key={e.id} className="rounded-2xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Exercise {i + 1}</legend>
          <div className="grid gap-2 sm:grid-cols-4">
            <Input label="Name" className="sm:col-span-2" value={e.name} onChange={(x) => setEx(e.id, { name: x.target.value })} />
            <Input label="Sets" inputMode="numeric" value={e.sets ?? ""} onChange={(x) => setEx(e.id, { sets: n(x.target.value) })} />
            <Input label="Reps" inputMode="numeric" value={e.reps ?? ""} onChange={(x) => setEx(e.id, { reps: n(x.target.value) })} />
            <Input label="Hold (s)" inputMode="numeric" value={e.holdSeconds ?? ""} onChange={(x) => setEx(e.id, { holdSeconds: n(x.target.value) })} />
            <Input label="Duration (min)" inputMode="numeric" value={e.durationMinutes ?? ""} onChange={(x) => setEx(e.id, { durationMinutes: n(x.target.value) })} />
            <Input label="Frequency" value={e.frequency ?? ""} onChange={(x) => setEx(e.id, { frequency: x.target.value })} />
            <Input label="Resistance" value={e.resistance ?? ""} onChange={(x) => setEx(e.id, { resistance: x.target.value })} />
          </div>
          <Textarea label="Instructions" rows={2} className="mt-2" value={e.instructions ?? ""} onChange={(x) => setEx(e.id, { instructions: x.target.value })} />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Input label="Precautions" value={e.precautions ?? ""} onChange={(x) => setEx(e.id, { precautions: x.target.value })} />
            <Input label="Symptom threshold to stop" value={e.symptomThreshold ?? ""} onChange={(x) => setEx(e.id, { symptomThreshold: x.target.value })} />
            <Input label="Clinician video (where it is)" value={e.videoNote ?? ""} onChange={(x) => setEx(e.id, { videoNote: x.target.value })} />
          </div>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setP({ ...p, exercises: p.exercises!.filter((x) => x.id !== e.id) })}>Remove exercise</Button>
        </fieldset>
      ))}
      <Button variant="outline" onClick={() => setP({ ...p, exercises: [...(p.exercises ?? []), { id: uid(), name: "" }] })}>+ Add exercise</Button>
      <div className="flex gap-2">
        <Button variant="primary" disabled={!p.title} onClick={() => onSave(p)}>Save</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function LogForm({ onSave, threshold }: { onSave: (v: { completed: boolean; symptomsBefore?: number; symptomsDuring?: number; symptomsAfter?: number; note?: string }) => void; threshold?: string }) {
  const [v, setV] = useState<{ symptomsBefore?: number; symptomsDuring?: number; symptomsAfter?: number; note?: string }>({});
  return (
    <div className="space-y-3">
      {threshold && <Notice tone="warning">Your clinician&apos;s stop threshold: {threshold}</Notice>}
      <Scale label="Symptoms before (0–10)" min={0} max={10} value={v.symptomsBefore} onChange={(x) => setV({ ...v, symptomsBefore: x })} />
      <Scale label="Symptoms during (0–10)" min={0} max={10} value={v.symptomsDuring} onChange={(x) => setV({ ...v, symptomsDuring: x })} />
      <Scale label="Symptoms after (0–10)" min={0} max={10} value={v.symptomsAfter} onChange={(x) => setV({ ...v, symptomsAfter: x })} />
      <Textarea label="Notes (optional)" rows={2} value={v.note ?? ""} onChange={(e) => setV({ ...v, note: e.target.value })} />
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => onSave({ completed: true, ...v })}>Completed</Button>
        <Button variant="outline" onClick={() => onSave({ completed: false, ...v })}>Couldn&apos;t complete</Button>
      </div>
    </div>
  );
}
