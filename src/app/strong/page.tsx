"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Play, Search } from "lucide-react";
import { useApp, uid } from "@/components/store";
import { useStartWorkout } from "@/components/start-workout";
import { useDerived } from "@/components/derived";
import { Badge, Button, Card, Chip, Empty, Input, Modal, Notice, PageHeader, Select, StatusBadge, Tabs, Why, toast } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { ExerciseDetail } from "@/components/exercise-detail";
import { EXERCISES, getExercise } from "@/domain/exercises";
import { evaluateLibrary, STATUS_LABEL, type CompatibilityStatus } from "@/domain/compatibility";
import { PROGRAMME_TEMPLATES, RETURN_RULES, buildSession, instantiateTemplate, lowEnergySession, resolveDay } from "@/domain/programmes";
import { READINESS_LABEL } from "@/domain/readiness";
import { oneRepMax, trainingVolume } from "@/domain/calculators";
import { formatDateKey } from "@/domain/time";
import type { Programme, ProgrammeDay } from "@/domain/types";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function StrongPage() {
  const [tab, setTab] = useState<"today" | "programmes" | "library" | "history">("today");
  return (
    <div>
      <PageHeader title="DANG Strong" kicker="Strength & workouts" description="Every exercise is checked against what you've recorded about your body before it's suggested." />
      <Tabs label="Strong sections" value={tab} onChange={setTab} tabs={[{ value: "today", label: "Today" }, { value: "programmes", label: "Programmes" }, { value: "library", label: "Exercise library" }, { value: "history", label: "History & strength" }]} />
      {tab === "today" && <TodayTraining />}
      {tab === "programmes" && <Programmes />}
      {tab === "library" && <Library />}
      {tab === "history" && <History />}
    </div>
  );
}

function SlotList({ day }: { day: ProgrammeDay }) {
  const { profile } = useApp();
  const { ctx } = useDerived();
  const resolved = resolveDay(day, ctx, profile.equipment);
  const [detail, setDetail] = useState<string | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {resolved.map(({ slot, exercise, result, recommendable, equipmentAvailable }) => (
          <li key={slot.id} className="flex flex-wrap items-center gap-2 py-2">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => exercise && setDetail(exercise.id)}>
              <p className={`text-sm font-medium ${recommendable ? "" : "text-muted line-through decoration-1"}`}>{exercise?.name ?? slot.exerciseId}</p>
              <p className="text-xs text-muted">{slot.sets ? `${slot.sets} × ${slot.reps}` : slot.minutes ? `${slot.minutes} min` : ""} {slot.note ? `· ${slot.note}` : ""}{!equipmentAvailable ? " · equipment not in your list" : ""}</p>
            </button>
            {result && <StatusBadge status={result.status} />}
          </li>
        ))}
      </ul>
      <Modal open={!!detail} onClose={() => setDetail(null)} title={getExercise(detail ?? "")?.name ?? ""} wide>
        {detail && getExercise(detail) && <ExerciseDetail exercise={getExercise(detail)!} ctx={ctx} onPick={setDetail} />}
      </Modal>
    </>
  );
}

function TodayTraining() {
  const { profile, weekday } = useApp();
  const { ctx, readiness, activeProgramme, plannedDay, optionalDay, activeWorkout, safety } = useDerived();
  const start = useStartWorkout();
  const [minutes, setMinutes] = useState(20);
  const [focus, setFocus] = useState<"full_body" | "lower" | "upper" | "cardio" | "mobility" | "recovery">("full_body");
  const built = buildSession({ minutes, focus, readiness: readiness.level, equipment: profile.equipment }, ctx);
  const low = lowEnergySession(ctx, profile.equipment);
  const day = plannedDay ?? optionalDay;
  const usable = day ? resolveDay(day, ctx, profile.equipment).filter((r) => r.recommendable && r.equipmentAvailable) : [];

  return (
    <div className="space-y-4">
      {activeWorkout && (
        <Notice tone="info" title="You have a workout in progress">
          <Link className="font-semibold underline" href={`/strong/workout?id=${activeWorkout.id}`}>Resume {activeWorkout.title}</Link> — completed sets are saved.
        </Notice>
      )}
      {safety && <Notice tone="danger" title="Not today">{safety.title}. Exercise suggestions are paused while urgent symptoms are recorded.</Notice>}
      <Card title={`Readiness: ${READINESS_LABEL[readiness.level]}`}>
        <Why reasons={readiness.reasons} title="Why this readiness?" />
        <p className="mt-1 text-xs text-subtle">A guide built from your check-in, not a clinical measurement or medical clearance.</p>
      </Card>

      <Card title={day ? `${WEEKDAYS[weekday]}: ${day.label}` : "No programme session planned today"}>
        {!activeProgramme ? (
          <Empty title="No active programme">Pick a template in Programmes, or build a session below.</Empty>
        ) : day ? (
          <>
            {day.optional && <p className="mb-2 text-sm text-muted">Optional — skip it if you'd rather rest.</p>}
            <SlotList day={day} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" disabled={!usable.length || !!safety || readiness.level === "rest" || readiness.level === "urgent"} onClick={() => start(day.label, usable.map((u) => ({ exerciseId: u.slot.exerciseId, sets: u.slot.sets })), { programmeId: activeProgramme.id, dayId: day.id })}>
                <Play className="h-4 w-4" aria-hidden /> Start with compatible exercises
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">Struck-through exercises aren't included. Slots are left empty rather than filled with something that conflicts.</p>
          </>
        ) : (
          <p className="text-sm text-muted">Rest or recovery day in {activeProgramme.name}. Rest is part of the programme.</p>
        )}
      </Card>

      <Card title="Build a session for the time you have">
        <div className="flex flex-wrap gap-2">
          {[10, 15, 20, 30, 45, 60].map((m) => <Chip key={m} selected={minutes === m} onClick={() => setMinutes(m)}>{m} min</Chip>)}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["full_body", "lower", "upper", "cardio", "mobility", "recovery"] as const).map((f) => <Chip key={f} selected={focus === f} onClick={() => setFocus(f)}>{f.replace("_", " ")}</Chip>)}
        </div>
        <ul className="mt-3 divide-y divide-line">
          {built.items.map((i) => <li key={i.exerciseId} className="py-2 text-sm"><span className="font-medium">{getExercise(i.exerciseId)?.name}</span> <span className="text-muted">· {i.prescription}</span></li>)}
          {built.emptySlots.map((e) => <li key={e.pattern} className="py-2 text-sm text-muted">Empty {e.pattern.replace(/_/g, " ")} slot — {e.reason}</li>)}
        </ul>
        <Why reasons={[...built.explanation, ...built.items.map((i) => `${getExercise(i.exerciseId)?.name}: ${i.why}`)]} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" disabled={!built.items.length || !!safety} onClick={() => start(`${minutes}-minute ${focus.replace("_", " ")}`, built.items.map((i) => ({ exerciseId: i.exerciseId, sets: 2 })))}>Start this session</Button>
          <Button variant="outline" disabled={!low.items.length || !!safety} onClick={() => start("Low-energy session", low.items.map((i) => ({ exerciseId: i.exerciseId, sets: 1 })), { lowEnergyVersion: true })}>Low-energy 10–15 min version</Button>
        </div>
        {profile.equipment.length === 0 && <p className="mt-2 text-xs text-muted">No equipment recorded, so only equipment-free options are used. Update in Settings.</p>}
      </Card>
    </div>
  );
}

function Programmes() {
  const { data, create, update, remove } = useApp();
  const { ctx } = useDerived();
  const [preview, setPreview] = useState<string | null>(null);
  const tpl = PROGRAMME_TEMPLATES.find((t) => t.key === preview);
  const activate = async (p: Programme) => {
    for (const other of data.programmes.filter((x) => x.status === "active" && x.id !== p.id)) await update("programmes", { ...other, status: "archived" });
    await update("programmes", { ...p, status: "active" });
  };
  return (
    <div className="space-y-4">
      <Notice tone="info" title="Provisional programmes">
        Templates are starting points. Each exercise is re-checked against your restrictions whenever you view it, and phases never advance without your approval.
      </Notice>
      {data.programmes.map((p) => (
        <Card key={p.id} title={p.name} action={<Badge tone={p.status === "active" ? "brand" : undefined}>{p.status}{p.provisional ? " · provisional" : ""}</Badge>}>
          {p.description && <p className="text-sm text-muted">{p.description}</p>}
          {p.weeksNote && <p className="mt-1 text-sm">{p.weeksNote}</p>}
          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-semibold">Rules</summary>
            <ul className="mt-1 list-disc pl-5 text-sm text-muted">{p.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </details>
          <div className="mt-3 space-y-3">
            {p.days.map((d) => (
              <div key={d.id} className="rounded-2xl border border-line p-3">
                <p className="text-sm font-semibold">{d.weekday != null ? `${WEEKDAYS[d.weekday]} · ` : ""}{d.label}{d.optional ? " (optional)" : ""}</p>
                <SlotList day={d} />
                <Select aria-label={`Weekday for ${d.label}`} className="mt-2 w-48" value={d.weekday ?? ""} onChange={(e) => update("programmes", { ...p, days: p.days.map((x) => (x.id === d.id ? { ...x, weekday: e.target.value === "" ? undefined : Number(e.target.value) } : x)) })} options={[{ value: "", label: "No fixed day" }, ...WEEKDAYS.map((w, i) => ({ value: String(i), label: w }))]} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.status !== "active" && <Button variant="primary" onClick={() => activate(p)}>Make active</Button>}
            {p.status === "active" && <Button variant="outline" onClick={() => update("programmes", { ...p, status: "archived" })}>Archive</Button>}
            <Button variant="ghost" onClick={() => confirm(`Delete ${p.name}? Workout history is kept.`) && remove("programmes", p.id)}>Delete</Button>
          </div>
        </Card>
      ))}
      <Card title="Templates">
        <ul className="grid gap-3 md:grid-cols-2">
          {PROGRAMME_TEMPLATES.map((t) => (
            <li key={t.key} className="rounded-2xl border border-line p-3">
              <p className="font-semibold">{t.name}</p>
              <p className="text-sm text-muted">{t.description}</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setPreview(t.key)}>Preview for me</Button>
                <Button size="sm" onClick={async () => { const p = instantiateTemplate(t, new Date().toISOString(), uid()); const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = p; await create("programmes", { ...rest, status: "draft" }); toast(`${t.name} added as a draft`); }}>Add as draft</Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Modal open={!!tpl} onClose={() => setPreview(null)} title={tpl?.name ?? ""} wide>
        {tpl && (
          <div className="space-y-3">
            {tpl.days.map((d, i) => {
              const summary = evaluateLibrary(ctx, d.slots.map((s) => getExercise(s.exerciseId)!).filter(Boolean));
              return (
                <div key={i} className="rounded-2xl border border-line p-3 text-sm">
                  <p className="font-semibold">{d.weekday != null ? `${WEEKDAYS[d.weekday]} · ` : ""}{d.label}</p>
                  <ul>{d.slots.map((s, j) => <li key={j} className="flex justify-between gap-2 py-1"><span>{getExercise(s.exerciseId)?.name}</span><StatusBadge status={summary[s.exerciseId]?.status ?? "insufficient_information"} /></li>)}</ul>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
      <Card title="General return-to-training rules"><ul className="list-disc pl-5 text-sm text-muted">{RETURN_RULES.map((r) => <li key={r}>{r}</li>)}</ul></Card>
    </div>
  );
}

function Library() {
  const { data, create, remove } = useApp();
  const { ctx } = useDerived();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<CompatibilityStatus | "all">("all");
  const [detail, setDetail] = useState<string | null>(null);
  const results = useMemo(() => evaluateLibrary(ctx), [ctx]);
  const list = EXERCISES.filter((e) => (status === "all" || results[e.id]?.status === status) && `${e.name} ${e.aka?.join(" ") ?? ""} ${e.primaryMuscles.join(" ")} ${e.categories.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const counts = Object.values(results).reduce<Record<string, number>>((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
  const ex = detail ? getExercise(detail) : undefined;
  const exclusion = data.exclusions.find((x) => x.exerciseId === detail);
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input aria-label="Search exercises" className="pl-9" placeholder="Search by name, muscle or type" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select aria-label="Filter by compatibility" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} options={[{ value: "all", label: `All (${EXERCISES.length})` }, ...Object.entries(STATUS_LABEL).map(([k, v]) => ({ value: k, label: `${v} (${counts[k] ?? 0})` }))]} />
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setDetail(e.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:bg-surface-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{e.name}</p>
                <p className="truncate text-xs text-muted">{e.primaryMuscles.join(", ")} · {e.equipment.join(", ").replace(/_/g, " ")}</p>
              </div>
              <StatusBadge status={results[e.id].status} />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-subtle">All library content is an internal draft pending professional review. Nothing here is labelled medically approved or universally safe.</p>
      <Modal open={!!ex} onClose={() => setDetail(null)} title={ex?.name ?? ""} wide>
        {ex && (
          <>
            <ExerciseDetail exercise={ex} ctx={ctx} onPick={setDetail} />
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
              {exclusion ? (
                <Button variant="outline" onClick={() => remove("exclusions", exclusion.id)}>Remove my exclusion</Button>
              ) : (
                <Button variant="outline" onClick={async () => { await create("exclusions", { exerciseId: ex.id, reason: "Excluded by me", permanent: true, source: "self" }); toast(`${ex.name} won't be recommended`); }}>Never recommend this to me</Button>
              )}
              <Button variant="ghost" onClick={async () => { await create("exerciseFeedback", { exerciseId: ex.id, on: new Date().toISOString().slice(0, 10), kind: "enjoyed" }); toast("Noted — you enjoy this"); }}>I enjoy this</Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

function History() {
  const { data, create, remove, profile } = useApp();
  const done = data.workouts.filter((w) => w.status !== "active").sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  const exerciseIds = Array.from(new Set(done.flatMap((w) => w.exercises.filter((e) => e.sets.some((s) => s.done && s.kg)).map((e) => e.exerciseId))));
  const [exId, setExId] = useState(exerciseIds[0] ?? "");
  const [hist, setHist] = useState({ exerciseId: "deadlift_barbell", description: "", approxDate: "" });
  const points = done
    .filter((w) => w.exercises.some((e) => e.exerciseId === exId))
    .map((w) => {
      const sets = w.exercises.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets).filter((s) => s.done && s.kg && s.reps);
      const best = Math.max(0, ...sets.map((s) => oneRepMax(s.kg!, s.reps!).value ?? 0));
      return { on: w.on, value: best };
    })
    .filter((p) => p.value > 0)
    .reverse();
  const heaviest = Math.max(0, ...done.flatMap((w) => w.exercises.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets.filter((s) => s.done).map((s) => s.kg ?? 0))));

  return (
    <div className="space-y-4">
      <Card title="Strength over time">
        {!exerciseIds.length ? (
          <Empty title="No loaded sets logged yet">Charts appear once you log sets with weights.</Empty>
        ) : (
          <>
            <Select aria-label="Exercise" value={exId} onChange={(e) => setExId(e.target.value)} options={exerciseIds.map((id) => ({ value: id, label: getExercise(id)?.name ?? id }))} />
            <p className="mt-2 text-sm">Heaviest logged: <strong className="num">{heaviest} kg</strong></p>
            <LineChart unit="kg" summary={`Estimated one-rep max for ${getExercise(exId)?.name} across ${points.length} sessions.`} series={[{ label: "Estimated 1RM (Epley)", color: "var(--strength)", points }]} />
            <p className="mt-1 text-xs text-subtle">Estimated 1RM uses Epley (kg × (1 + reps/30)). Estimates are less reliable above ~10 reps and are not a target to test.</p>
          </>
        )}
      </Card>
      <Card title="Workout history">
        {!done.length ? <Empty title="No workouts yet">Completed and ended-early sessions appear here.</Empty> : (
          <ul className="divide-y divide-line">
            {done.slice(0, 50).map((w) => {
              const sets = w.exercises.flatMap((e) => e.sets);
              const mins = w.endedAt ? Math.round((new Date(w.endedAt).getTime() - new Date(w.startedAt).getTime() - w.pausedMs) / 60000) : undefined;
              return (
                <li key={w.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <Link href={`/strong/workout?id=${w.id}`} className="min-w-0 flex-1">
                    <p className="font-medium">{w.title}</p>
                    <p className="text-xs text-muted">{formatDateKey(w.on, profile.locale)} · {sets.filter((s) => s.done).length} sets · {trainingVolume(sets)} kg volume{mins != null ? ` · ${mins} min` : ""}</p>
                  </Link>
                  <Badge>{w.status === "ended_early" ? "Ended early — still counts" : w.lowEnergyVersion ? "Low-energy session" : "Completed"}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Historical records">
        <p className="mb-2 text-sm text-muted">Record past performance for context. It is never used to prescribe current loads.</p>
        <ul className="mb-3 divide-y divide-line">
          {data.historicalRecords.map((h) => (
            <li key={h.id} className="flex items-center justify-between py-2 text-sm">
              <span>{getExercise(h.exerciseId)?.name}: {h.description}{h.approxDate ? ` (${h.approxDate})` : ""}</span>
              <Button size="sm" variant="ghost" onClick={() => remove("historicalRecords", h.id)}>Remove</Button>
            </li>
          ))}
        </ul>
        <form className="grid gap-2 sm:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); if (!hist.description) return; await create("historicalRecords", hist); setHist({ ...hist, description: "", approxDate: "" }); }}>
          <Select aria-label="Exercise" value={hist.exerciseId} onChange={(e) => setHist({ ...hist, exerciseId: e.target.value })} options={EXERCISES.map((e) => ({ value: e.id, label: e.name }))} />
          <Input aria-label="Description" placeholder="e.g. 200+ kg single" value={hist.description} onChange={(e) => setHist({ ...hist, description: e.target.value })} />
          <Input aria-label="Approximate date" placeholder="Approx. when" value={hist.approxDate} onChange={(e) => setHist({ ...hist, approxDate: e.target.value })} />
          <Button type="submit">Add</Button>
        </form>
      </Card>
    </div>
  );
}

