"use client";
import { DEMAND_LABEL, getExercise, type Exercise } from "@/domain/exercises";
import { evaluateExercise, STATUS_LABEL, type CompatibilityContext } from "@/domain/compatibility";
import { DEMAND_LEVEL_LABEL, type DemandKey, type DemandLevel } from "@/domain/types";
import { Badge, Notice, StatusBadge } from "./ui";

/** Full exercise detail: instructions, demands, compatibility and its basis. */
export function ExerciseDetail({ exercise, ctx, onPick }: { exercise: Exercise; ctx: CompatibilityContext; onPick?: (id: string) => void }) {
  const r = evaluateExercise(exercise, ctx);
  const demands = Object.entries(exercise.demands).filter(([, v]) => (v ?? 0) > 0) as [DemandKey, DemandLevel][];
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={r.status} />
        <Badge>{exercise.review === "internal_draft" ? "Draft content · not yet professionally reviewed" : exercise.review.replace(/_/g, " ")}</Badge>
        <Badge>Difficulty {exercise.difficulty}/5</Badge>
        <Badge>{exercise.position}</Badge>
      </div>
      <p className="text-muted">{exercise.description}</p>

      <section aria-label="Your compatibility">
        <h3 className="mb-1 font-semibold">For you: {STATUS_LABEL[r.status]}</h3>
        {r.conflicts.length ? (
          <ul className="list-disc space-y-1 pl-5">{r.conflicts.map((c, i) => <li key={i}>{c.message}</li>)}</ul>
        ) : (
          <p className="text-muted">No conflict found with what you've recorded.</p>
        )}
        {r.notes.map((n, i) => <p key={i} className="mt-1 text-muted">{n}</p>)}
        {r.caveat && <p className="mt-1 text-xs text-subtle">{r.caveat}</p>}
        {r.alternatives.length > 0 && (
          <div className="mt-2">
            <p className="font-medium">Alternatives with no known conflict (each checked independently):</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {r.alternatives.map((id) => (
                <button key={id} type="button" className="rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-2" onClick={() => onPick?.(id)}>{getExercise(id)?.name ?? id}</button>
              ))}
            </div>
          </div>
        )}
      </section>

      <Notice tone="info" title="Demonstration">
        No licensed video or illustration is bundled for this exercise yet. Follow the written steps, and ask a qualified professional if you're unsure about technique.
      </Notice>

      {exercise.setup && <p><strong>Setup:</strong> {exercise.setup}</p>}
      <div>
        <h3 className="mb-1 font-semibold">Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">{exercise.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>
      {exercise.breathing && <p><strong>Breathing:</strong> {exercise.breathing}</p>}
      {exercise.startingIntensity && <p><strong>Starting intensity:</strong> {exercise.startingIntensity}</p>}
      <p><strong>Muscles:</strong> {exercise.primaryMuscles.join(", ")}{exercise.secondaryMuscles?.length ? ` (also ${exercise.secondaryMuscles.join(", ")})` : ""}</p>
      <p><strong>Equipment:</strong> {exercise.equipment.join(", ").replace(/_/g, " ")}</p>
      {!!exercise.mistakes?.length && <div><h3 className="font-semibold">Common mistakes</h3><ul className="list-disc pl-5">{exercise.mistakes.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      {!!exercise.precautions?.length && <div><h3 className="font-semibold">Precautions</h3><ul className="list-disc pl-5">{exercise.precautions.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      <div><h3 className="font-semibold">Stop and seek advice if</h3><ul className="list-disc pl-5">{exercise.stopIf.map((m) => <li key={m}>{m}</li>)}</ul></div>
      <div>
        <h3 className="mb-1 font-semibold">Movement demands</h3>
        <ul className="grid gap-1 sm:grid-cols-2">
          {demands.map(([k, v]) => <li key={k} className="flex justify-between gap-2 rounded-lg bg-surface-2 px-2 py-1"><span>{DEMAND_LABEL[k]}</span><span className="text-muted">{DEMAND_LEVEL_LABEL[v]}</span></li>)}
        </ul>
      </div>
      {(exercise.easier?.length || exercise.harder?.length) ? (
        <p className="text-muted">
          {exercise.easier?.length ? <>Easier: {exercise.easier.map((id) => getExercise(id)?.name ?? id).join(", ")}. </> : null}
          {exercise.harder?.length ? <>Harder: {exercise.harder.map((id) => getExercise(id)?.name ?? id).join(", ")}. </> : null}
          Variants are evaluated separately — they don't inherit this exercise's compatibility.
        </p>
      ) : null}
      <p className="text-xs text-subtle">Source: {exercise.source}</p>
    </div>
  );
}
