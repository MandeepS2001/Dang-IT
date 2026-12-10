"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Pause, Play, Plus, Repeat, SkipForward, Timer, Trash2 } from "lucide-react";
import { useApp, uid } from "@/components/store";
import { useDerived } from "@/components/derived";
import { Badge, Button, Card, Chip, Empty, Modal, Notice, PageHeader, Select, StatusBadge, Textarea, toast } from "@/components/ui";
import { ExerciseDetail } from "@/components/exercise-detail";
import { EXERCISES, getExercise } from "@/domain/exercises";
import { evaluateExercise, swapOptions } from "@/domain/compatibility";
import { trainingVolume } from "@/domain/calculators";
import type { BodyRegion, Side, WorkoutExerciseLog, WorkoutSession } from "@/domain/types";

type SwapReason = "pain" | "equipment" | "too_hard" | "too_easy" | "disliked" | "not_possible" | "other";
const REASONS: { v: SwapReason; l: string }[] = [
  { v: "pain", l: "Causes pain / aggravates an injury" },
  { v: "equipment", l: "Equipment unavailable" },
  { v: "too_hard", l: "Too difficult or tiring" },
  { v: "too_easy", l: "Too easy" },
  { v: "disliked", l: "I don't like it" },
  { v: "not_possible", l: "Movement isn't possible for me" },
  { v: "other", l: "Other" },
];
const REGIONS: BodyRegion[] = ["wrist", "hand", "elbow", "shoulder", "neck", "upper_back", "lower_back", "chest", "abdomen", "hip", "glutes", "knee", "ankle", "foot", "other"];

export default function WorkoutPage() {
  return (
    <Suspense fallback={<div className="skeleton h-40 rounded-3xl" />}>
      <Workout />
    </Suspense>
  );
}

function Workout() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, update, create, today } = useApp();
  const { ctx } = useDerived();
  const w = data.workouts.find((x) => x.id === params.get("id"));
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [swap, setSwap] = useState<WorkoutExerciseLog | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [restSecs, setRestSecs] = useState(90);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (rest && now >= rest.until) {
      setRest(null);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(200);
    }
  }, [now, rest]);

  if (!w) return <Empty title="Workout not found" action={<Link href="/strong" className="underline">Back to DANG Strong</Link>}>It may have been deleted.</Empty>;
  const readOnly = w.status !== "active";
  const save = (next: WorkoutSession) => update("workouts", next); // every change persists immediately
  const setEx = (exId: string, fn: (e: WorkoutExerciseLog) => WorkoutExerciseLog) => save({ ...w, exercises: w.exercises.map((e) => (e.id === exId ? fn(e) : e)) });
  const elapsed = Math.max(0, (w.endedAt ? new Date(w.endedAt).getTime() : w.pausedAt ? new Date(w.pausedAt).getTime() : now) - new Date(w.startedAt).getTime() - w.pausedMs);
  const mm = Math.floor(elapsed / 60000);
  const allSets = w.exercises.flatMap((e) => e.sets);

  const previous = (exerciseId: string) => {
    const prev = data.workouts.filter((x) => x.id !== w.id && x.status !== "active" && x.exercises.some((e) => e.exerciseId === exerciseId)).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
    const sets = prev?.exercises.find((e) => e.exerciseId === exerciseId)?.sets.filter((s) => s.done) ?? [];
    return sets.length ? sets.map((s) => (s.kg ? `${s.kg}kg×${s.reps ?? "?"}` : s.seconds ? `${s.seconds}s` : `${s.reps ?? "?"} reps`)).join(", ") : null;
  };

  const finish = async (status: "completed" | "ended_early") => {
    await save({ ...w, status, endedAt: new Date().toISOString(), pausedAt: undefined, pausedMs: w.pausedAt ? w.pausedMs + (Date.now() - new Date(w.pausedAt).getTime()) : w.pausedMs });
    toast(status === "completed" ? "Workout saved. Nice work." : "Session saved. Stopping when you need to is a good call.");
    router.push("/strong");
  };

  return (
    <div className="pb-24">
      <PageHeader title={w.title} kicker={readOnly ? (w.status === "ended_early" ? "Ended early" : "Completed") : "Workout in progress"}>
        <span className="num rounded-full bg-surface-2 px-3 py-1 text-sm">{mm} min{w.pausedAt ? " · paused" : ""}</span>
      </PageHeader>
      {!readOnly && (
        <Notice tone="info">Progress saves automatically after every change, so a refresh or closed tab won't lose completed sets. Stop if you notice sharp or worsening pain, chest discomfort, dizziness or unusual breathlessness. Keep any prescribed reliever accessible as directed.</Notice>
      )}

      <div className="mt-4 space-y-4">
        {w.exercises.map((log, idx) => {
          const ex = getExercise(log.exerciseId);
          const r = ex ? evaluateExercise(ex, ctx) : undefined;
          const prev = previous(log.exerciseId);
          return (
            <Card key={log.id} className={log.skipped ? "opacity-60" : ""} title={<button type="button" className="text-left hover:underline" onClick={() => setDetail(log.exerciseId)}>{ex?.name ?? log.exerciseId}</button>} action={r && <StatusBadge status={r.status} />}>
              {log.swappedFrom && <p className="mb-1 text-xs text-muted">Swapped from {getExercise(log.swappedFrom)?.name} ({log.swapReason})</p>}
              {prev && <p className="mb-2 text-xs text-muted">Last time: {prev}</p>}
              {r && r.status !== "no_known_conflict" && !readOnly && <Notice tone="warning">{r.conflicts[0]?.message ?? "This exercise needs individual assessment for you."} Consider swapping it.</Notice>}
              {log.skipped ? (
                <p className="text-sm text-muted">Skipped.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Set</th><th className="font-medium">{ex?.timeBased ? "Seconds" : "kg"}</th><th className="font-medium">{ex?.timeBased ? "" : "Reps"}</th><th className="font-medium">RIR</th><th className="sr-only">Done</th></tr></thead>
                  <tbody>
                    {log.sets.map((s, i) => (
                      <tr key={s.id} className={s.done ? "text-muted" : ""}>
                        <td className="py-1">
                          <button type="button" disabled={readOnly} className="text-xs underline-offset-2 hover:underline" onClick={() => setEx(log.id, (e) => ({ ...e, sets: e.sets.map((x) => (x.id === s.id ? { ...x, kind: x.kind === "warmup" ? "working" : "warmup" } : x)) }))}>{s.kind === "warmup" ? "W" : i + 1}</button>
                        </td>
                        {ex?.timeBased ? (
                          <td><input aria-label={`Set ${i + 1} seconds`} disabled={readOnly} inputMode="numeric" defaultValue={s.seconds ?? ""} onBlur={(e) => setEx(log.id, (x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, seconds: Number(e.target.value) || undefined } : y)) }))} className="num h-11 w-20 rounded-lg border border-line bg-surface-2 px-2" /></td>
                        ) : (
                          <td><input aria-label={`Set ${i + 1} weight kg`} disabled={readOnly} inputMode="decimal" defaultValue={s.kg ?? ""} onBlur={(e) => setEx(log.id, (x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, kg: Number(e.target.value) || undefined } : y)) }))} className="num h-11 w-20 rounded-lg border border-line bg-surface-2 px-2" /></td>
                        )}
                        <td>{!ex?.timeBased && <input aria-label={`Set ${i + 1} reps`} disabled={readOnly} inputMode="numeric" defaultValue={s.reps ?? ""} onBlur={(e) => setEx(log.id, (x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, reps: Number(e.target.value) || undefined } : y)) }))} className="num h-11 w-16 rounded-lg border border-line bg-surface-2 px-2" />}</td>
                        <td><input aria-label={`Set ${i + 1} reps in reserve`} disabled={readOnly} inputMode="numeric" defaultValue={s.rir ?? ""} onBlur={(e) => setEx(log.id, (x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, rir: e.target.value === "" ? undefined : Number(e.target.value) } : y)) }))} className="num h-11 w-14 rounded-lg border border-line bg-surface-2 px-2" /></td>
                        <td className="text-right">
                          <button
                            type="button"
                            disabled={readOnly}
                            aria-pressed={s.done}
                            aria-label={s.done ? `Set ${i + 1} done — undo` : `Complete set ${i + 1}`}
                            className={`inline-flex h-11 w-11 items-center justify-center rounded-full border ${s.done ? "border-transparent bg-brand text-brand-fg" : "border-line"}`}
                            onClick={() => {
                              setEx(log.id, (x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, done: !y.done, completedAt: !y.done ? new Date().toISOString() : undefined } : y)) }));
                              if (!s.done && restSecs > 0) setRest({ until: Date.now() + restSecs * 1000, total: restSecs });
                            }}
                          >
                            <Check className="h-5 w-5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {!readOnly && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {!log.skipped && <Button size="sm" variant="ghost" onClick={() => setEx(log.id, (e) => ({ ...e, sets: [...e.sets, { id: uid(), kind: "working", done: false, kg: e.sets.at(-1)?.kg, reps: e.sets.at(-1)?.reps }] }))}><Plus className="h-4 w-4" aria-hidden /> Set</Button>}
                  {!log.skipped && log.sets.length > 1 && <Button size="sm" variant="ghost" onClick={() => setEx(log.id, (e) => ({ ...e, sets: e.sets.slice(0, -1) }))}><Trash2 className="h-4 w-4" aria-hidden /> Set</Button>}
                  <Button size="sm" variant="outline" onClick={() => setSwap(log)}><Repeat className="h-4 w-4" aria-hidden /> Swap exercise</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEx(log.id, (e) => ({ ...e, skipped: !e.skipped }))}><SkipForward className="h-4 w-4" aria-hidden /> {log.skipped ? "Unskip" : "Skip"}</Button>
                  <Button size="sm" variant="ghost" aria-label="Move up" disabled={idx === 0} onClick={() => { const a = [...w.exercises]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; save({ ...w, exercises: a }); }}><ArrowUp className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Move down" disabled={idx === w.exercises.length - 1} onClick={() => { const a = [...w.exercises]; [a[idx + 1], a[idx]] = [a[idx], a[idx + 1]]; save({ ...w, exercises: a }); }}><ArrowDown className="h-4 w-4" /></Button>
                </div>
              )}
              <Textarea aria-label={`Notes for ${ex?.name}`} disabled={readOnly} className="mt-2" rows={1} placeholder="Notes (optional)" defaultValue={log.notes} onBlur={(e) => e.target.value !== (log.notes ?? "") && setEx(log.id, (x) => ({ ...x, notes: e.target.value }))} />
            </Card>
          );
        })}
      </div>

      {!readOnly && (
        <AddExercise onAdd={(id) => save({ ...w, exercises: [...w.exercises, { id: uid(), exerciseId: id, sets: [{ id: uid(), kind: "working", done: false }] }] })} />
      )}

      {!readOnly && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface/95 px-4 py-2 backdrop-blur md:bottom-0 md:left-64">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2">
            <span className="num flex items-center gap-1 text-sm" aria-live="polite"><Timer className="h-4 w-4" aria-hidden />{rest ? `Rest ${Math.ceil((rest.until - now) / 1000)} s` : "Rest timer"}</span>
            <Select aria-label="Rest duration" value={String(restSecs)} onChange={(e) => setRestSecs(Number(e.target.value))} options={[0, 30, 60, 90, 120, 180].map((s) => ({ value: String(s), label: s ? `${s} s` : "Off" }))} className="w-24" />
            {rest && <Button size="sm" variant="ghost" onClick={() => setRest(null)}>Skip rest</Button>}
            <span className="flex-1" />
            {w.pausedAt ? (
              <Button size="sm" onClick={() => save({ ...w, pausedAt: undefined, pausedMs: w.pausedMs + (Date.now() - new Date(w.pausedAt!).getTime()) })}><Play className="h-4 w-4" aria-hidden /> Resume</Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => save({ ...w, pausedAt: new Date().toISOString() })}><Pause className="h-4 w-4" aria-hidden /> Pause</Button>
            )}
            <Button size="sm" variant="outline" onClick={() => finish("ended_early")}>End early</Button>
            <Button size="sm" variant="primary" onClick={() => finish("completed")}>Finish</Button>
          </div>
        </div>
      )}

      {readOnly && (
        <Card className="mt-4" title="Summary">
          <p className="text-sm">{allSets.filter((s) => s.done).length} sets · {trainingVolume(allSets)} kg total volume · {mm} min</p>
          {w.status === "ended_early" && <p className="mt-1 text-sm text-muted">Ending early is a valid choice and still counts.</p>}
        </Card>
      )}

      <SwapDialog
        log={swap}
        onClose={() => setSwap(null)}
        onSwap={async (newId, reason, pain) => {
          if (!swap) return;
          if (pain) {
            await create("exerciseFeedback", { exerciseId: swap.exerciseId, on: today, kind: "discomfort", region: pain.region, side: pain.side, note: pain.note });
            if (pain.exclude) await create("exclusions", { exerciseId: swap.exerciseId, reason: `Caused discomfort (${pain.region})`, permanent: true, source: "self" });
          } else if (reason === "disliked") {
            await create("exerciseFeedback", { exerciseId: swap.exerciseId, on: today, kind: "disliked" });
          }
          // Completed sets are never discarded: the original entry keeps its done sets, and the swap is added after it.
          const exercises = w.exercises.flatMap((e) => {
            if (e.id !== swap.id) return [e];
            const doneSets = e.sets.filter((s) => s.done);
            const original: WorkoutExerciseLog = { ...e, sets: doneSets.length ? doneSets : e.sets, skipped: doneSets.length === 0, swapReason: reason, painNote: pain?.note };
            if (!newId) return [original];
            return [original, { id: uid(), exerciseId: newId, swappedFrom: e.exerciseId, swapReason: reason, sets: Array.from({ length: Math.max(1, e.sets.length - doneSets.length) }, () => ({ id: uid(), kind: "working" as const, done: false })) }];
          });
          await save({ ...w, exercises });
          setSwap(null);
        }}
      />
      <Modal open={!!detail} onClose={() => setDetail(null)} title={getExercise(detail ?? "")?.name ?? ""} wide>
        {detail && getExercise(detail) && <ExerciseDetail exercise={getExercise(detail)!} ctx={ctx} />}
      </Modal>
    </div>
  );
}

function AddExercise({ onAdd }: { onAdd: (id: string) => void }) {
  const { ctx } = useDerived();
  const [id, setId] = useState("");
  const options = EXERCISES.map((e) => ({ e, s: evaluateExercise(e, ctx).status })).filter((x) => x.s === "no_known_conflict");
  return (
    <div className="mt-4 flex gap-2">
      <Select aria-label="Add exercise" value={id} onChange={(e) => setId(e.target.value)} options={[{ value: "", label: "Add an exercise (compatible options only)…" }, ...options.map(({ e }) => ({ value: e.id, label: e.name }))]} />
      <Button disabled={!id} onClick={() => { onAdd(id); setId(""); }}>Add</Button>
    </div>
  );
}

function SwapDialog({ log, onClose, onSwap }: { log: WorkoutExerciseLog | null; onClose: () => void; onSwap: (newId: string | null, reason: SwapReason, pain?: { region: BodyRegion; side: Side; note?: string; exclude: boolean }) => void }) {
  const { ctx } = useDerived();
  const [reason, setReason] = useState<SwapReason>("pain");
  const [region, setRegion] = useState<BodyRegion>("wrist");
  const [side, setSide] = useState<Side>("right");
  const [note, setNote] = useState("");
  const [exclude, setExclude] = useState(true);
  const ex = log ? getExercise(log.exerciseId) : undefined;
  if (!log || !ex) return null;
  const painLike = reason === "pain" || reason === "not_possible";
  const opts = swapOptions(ex, ctx, reason, painLike ? region : undefined);
  const pain = painLike ? { region, side, note: note || undefined, exclude } : undefined;
  return (
    <Modal open onClose={onClose} title={`Swap ${ex.name}`}>
      <div className="space-y-3 text-sm">
        <Select label="Why?" value={reason} onChange={(e) => setReason(e.target.value as SwapReason)} options={REASONS.map((r) => ({ value: r.v, label: r.l }))} />
        {painLike && (
          <>
            <Notice tone="warning">Please don't retest a painful movement in this session. If pain is severe, new or worsening, stop and seek advice.</Notice>
            <div className="grid grid-cols-2 gap-2">
              <Select label="Where?" value={region} onChange={(e) => setRegion(e.target.value as BodyRegion)} options={REGIONS.map((r) => ({ value: r, label: r.replace("_", " ") }))} />
              <Select label="Side" value={side} onChange={(e) => setSide(e.target.value as Side)} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }, { value: "both", label: "Both" }, { value: "none", label: "Not applicable" }]} />
            </div>
            <Textarea label="What did you notice? (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={exclude} onChange={(e) => setExclude(e.target.checked)} className="h-5 w-5" /> Don't recommend {ex.name} to me again</label>
          </>
        )}
        <div>
          <p className="mb-1 font-semibold">Alternatives {painLike ? "that avoid loading that area the same way" : ""}</p>
          {!opts.length ? (
            <p className="text-muted">No compatible alternative found. You can skip this exercise — that's fine.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {opts.slice(0, 8).map((id) => <Chip key={id} onClick={() => onSwap(id, reason, pain)}>{getExercise(id)?.name}</Chip>)}
            </div>
          )}
          <p className="mt-1 text-xs text-subtle">Each alternative was evaluated on its own against your restrictions.</p>
        </div>
        <div className="flex gap-2 pt-1">
          <Button variant="outline" onClick={() => onSwap(null, reason, pain)}>Skip instead</Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
        <Badge>{opts.length} option{opts.length === 1 ? "" : "s"}</Badge>
      </div>
    </Modal>
  );
}
