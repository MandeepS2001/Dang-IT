"use client";
import { useState } from "react";
import { useApp } from "@/components/store";
import { BodyMap, type RegionPick } from "@/components/body-map";
import { Badge, Button, Card, Empty, Input, Modal, Notice, PageHeader, ProvenanceBadge, Select, Tabs, Textarea, toast } from "@/components/ui";
import { DEMAND_LABEL, REGION_DEMANDS, getExercise } from "@/domain/exercises";
import { DEMAND_LEVEL_LABEL, type ConstraintSource, type DemandKey, type DemandLevel, type Injury, type InjuryStatus, type MovementRestriction, type Side } from "@/domain/types";
import { formatDateKey } from "@/domain/time";

const STATUSES: { v: InjuryStatus; l: string }[] = [
  { v: "active", l: "Active" },
  { v: "improving", l: "Improving" },
  { v: "long_term", l: "Long-term limitation" },
  { v: "intermittent", l: "Intermittent" },
  { v: "under_assessment", l: "Under assessment" },
  { v: "recovering", l: "Recovering" },
  { v: "aggravated", l: "Temporarily aggravated" },
  { v: "resolved", l: "Resolved" },
];

export default function BodyPage() {
  const [tab, setTab] = useState<"map" | "restrictions" | "exclusions">("map");
  return (
    <div>
      <PageHeader title="My Body & Movement" kicker="Functional profile" description="Describe what your body can and can't comfortably do. Recommendations use these specifics — not diagnosis labels." />
      <Tabs label="Body sections" value={tab} onChange={setTab} tabs={[{ value: "map", label: "Injuries & limitations" }, { value: "restrictions", label: "Movement restrictions" }, { value: "exclusions", label: "Excluded exercises" }]} />
      {tab === "map" && <Injuries />}
      {tab === "restrictions" && <Restrictions />}
      {tab === "exclusions" && <Exclusions />}
    </div>
  );
}

function blankInjury(): Partial<Injury> {
  return { name: "", regions: [], status: "active", provenance: "explicit", history: [] };
}

function Injuries() {
  const { data, create, update, remove, profile, today } = useApp();
  const [editing, setEditing] = useState<Partial<Injury> | null>(null);
  const highlighted = data.injuries.filter((i) => i.status !== "resolved").flatMap((i) => i.regions);
  const toggle = (r: RegionPick) => {
    if (!editing) return setEditing({ ...blankInjury(), regions: [r] });
    const has = editing.regions!.some((x) => x.region === r.region && x.side === r.side);
    setEditing({ ...editing, regions: has ? editing.regions!.filter((x) => !(x.region === r.region && x.side === r.side)) : [...editing.regions!, r] });
  };
  const save = async () => {
    if (!editing?.name || !editing.regions?.length) return toast("Add a name and at least one area", "danger");
    const now = new Date().toISOString();
    if (editing.id) {
      const prev = data.injuries.find((i) => i.id === editing.id)!;
      const history = prev.status !== editing.status ? [...prev.history, { at: now, status: editing.status! }] : prev.history;
      await update("injuries", { ...(editing as Injury), history, lastReviewedOn: today });
    } else {
      await create("injuries", { ...(blankInjury() as Injury), ...editing, history: [{ at: now, status: editing.status ?? "active" }], lastReviewedOn: today } as Injury);
    }
    setEditing(null);
    toast("Saved");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card title="Select affected areas">
        <BodyMap selected={editing?.regions ?? []} onToggle={toggle} highlighted={highlighted} />
        {!editing && <Button className="mt-3 w-full" variant="primary" onClick={() => setEditing(blankInjury())}>Add injury or limitation</Button>}
      </Card>
      <div className="space-y-4">
        {editing && (
          <Card title={editing.id ? "Edit record" : "New record"}>
            <div className="space-y-3">
              <Input label="Name" placeholder="e.g. Old right wrist injury" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <p className="text-sm">Areas: {editing.regions?.length ? editing.regions.map((r) => `${r.side !== "none" && r.side !== "both" ? r.side + " " : ""}${r.region.replace("_", " ")}`).join(", ") : <span className="text-muted">tap the diagram</span>}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="Status" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as InjuryStatus })} options={STATUSES.map((s) => ({ value: s.v, label: s.l }))} />
                <Select label="Source" value={editing.provenance} onChange={(e) => setEditing({ ...editing, provenance: e.target.value as Injury["provenance"] })} options={[{ value: "explicit", label: "My own description" }, { value: "clinician_confirmed", label: "Confirmed by a clinician" }, { value: "physio_provided", label: "From my physiotherapist" }, { value: "unconfirmed", label: "Not sure / unconfirmed" }]} />
                <Input label="Approximate onset" value={editing.onset ?? ""} onChange={(e) => setEditing({ ...editing, onset: e.target.value })} />
                <Input label="Cause, if known" value={editing.cause ?? ""} onChange={(e) => setEditing({ ...editing, cause: e.target.value })} />
                <Input label="Professionally confirmed diagnosis (if any)" value={editing.confirmedDiagnosis ?? ""} onChange={(e) => setEditing({ ...editing, confirmedDiagnosis: e.target.value })} hint="Leave blank if unknown — that's fine." />
                <Input label="Severity now (0–10)" inputMode="numeric" value={editing.severity ?? ""} onChange={(e) => setEditing({ ...editing, severity: e.target.value === "" ? undefined : Math.min(10, Number(e.target.value)) })} />
              </div>
              <Textarea label="In your words" rows={2} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              <Textarea label="Movements that aggravate it" rows={2} value={editing.aggravatingMovements ?? ""} onChange={(e) => setEditing({ ...editing, aggravatingMovements: e.target.value })} />
              <Textarea label="Activities that feel comfortable" rows={2} value={editing.comfortableActivities ?? ""} onChange={(e) => setEditing({ ...editing, comfortableActivities: e.target.value })} />
              <Textarea label="Treatment / physio / notes" rows={2} value={editing.treatment ?? ""} onChange={(e) => setEditing({ ...editing, treatment: e.target.value })} />
              <Notice tone="info">An area with a record but no specific restriction makes related exercises show as <strong>insufficient information</strong> — it isn't treated as clearance. Add restrictions in the next tab.</Notice>
              <div className="flex gap-2">
                <Button variant="primary" onClick={save}>Save</Button>
                <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </div>
          </Card>
        )}
        {!data.injuries.length && !editing && <Empty title="Nothing recorded">If you have an injury, pain or limitation, recording it lets DANG IT. check exercises against it.</Empty>}
        {data.injuries.map((i) => (
          <Card key={i.id} title={i.name} action={<Badge tone={i.status === "resolved" ? undefined : "warning"}>{STATUSES.find((s) => s.v === i.status)?.l}</Badge>}>
            <div className="flex flex-wrap gap-2 text-xs"><ProvenanceBadge p={i.provenance} />{i.lastReviewedOn && <Badge>Reviewed {formatDateKey(i.lastReviewedOn, profile.locale)}</Badge>}</div>
            <p className="mt-2 text-sm">{i.regions.map((r) => `${r.side !== "none" && r.side !== "both" ? r.side + " " : ""}${r.region.replace("_", " ")}`).join(", ")}</p>
            {i.description && <p className="mt-1 text-sm text-muted">{i.description}</p>}
            {i.aggravatingMovements && <p className="mt-1 text-sm"><strong>Aggravating:</strong> {i.aggravatingMovements}</p>}
            {i.confirmedDiagnosis ? <p className="mt-1 text-sm"><strong>Diagnosis:</strong> {i.confirmedDiagnosis}</p> : <p className="mt-1 text-xs text-subtle">No confirmed diagnosis recorded.</p>}
            <p className="mt-1 text-xs text-subtle">{data.restrictions.filter((r) => r.injuryId === i.id).length} linked restriction(s). Restrictions aren't removed automatically when symptoms improve.</p>
            <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">History</summary><ul>{i.history.map((h, k) => <li key={k}>{new Date(h.at).toLocaleDateString()} — {h.status}{h.note ? `: ${h.note}` : ""}</li>)}</ul></details>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(i)}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => confirm(`Delete "${i.name}"? Consider marking it resolved instead to keep history.`) && remove("injuries", i.id)}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

const DEMAND_OPTIONS = (Object.keys(DEMAND_LABEL) as DemandKey[]).map((k) => ({ value: k, label: DEMAND_LABEL[k] }));

function Restrictions() {
  const { data, create, update, remove, today } = useApp();
  const [r, setR] = useState<Partial<MovementRestriction>>({ demand: "wrist_extension_loaded", side: "right", maxLevel: 0, kind: "hard", source: "self", status: "active", provenance: "explicit", label: "" });
  const [open, setOpen] = useState(false);
  const save = async () => {
    const rec = { ...r, label: r.label || `${DEMAND_LABEL[r.demand!]}${r.side !== "none" && r.side !== "both" ? ` (${r.side})` : ""}: ${r.maxLevel === 0 ? "avoid" : `up to ${DEMAND_LEVEL_LABEL[r.maxLevel!]}`}`, lastReviewedOn: today } as MovementRestriction;
    if (r.id) await update("restrictions", rec);
    else await create("restrictions", rec);
    setOpen(false);
    toast("Restriction saved");
  };
  return (
    <div className="space-y-4">
      <Notice tone="info" title="How restrictions work">
        A restriction caps one movement demand. <strong>Hard</strong> restrictions are never overridden by ranking or AI. <strong>Conditional</strong> ones mark exercises as needing individual assessment. Clinician-sourced restrictions show as &ldquo;Excluded by clinician instructions&rdquo;.
      </Notice>
      <Button variant="primary" onClick={() => { setR({ demand: "wrist_extension_loaded", side: "right", maxLevel: 0, kind: "hard", source: "self", status: "active", provenance: "explicit", label: "" }); setOpen(true); }}>Add restriction</Button>
      {!data.restrictions.length && <Empty title="No restrictions recorded">Without any, exercises affecting a recorded injury area are marked insufficient information.</Empty>}
      <ul className="grid gap-3 md:grid-cols-2">
        {data.restrictions.map((x) => (
          <li key={x.id}>
            <Card title={x.label} action={<Badge tone={x.status === "active" ? (x.kind === "hard" ? "danger" : "warning") : undefined}>{x.status === "active" ? x.kind : "inactive"}</Badge>}>
              <p className="text-sm text-muted">{DEMAND_LABEL[x.demand]} · max {DEMAND_LEVEL_LABEL[x.maxLevel]} · source: {x.source}{x.sourceDetail ? ` (${x.sourceDetail})` : ""}</p>
              {x.conditions && <p className="mt-1 text-sm">Conditions: {x.conditions}</p>}
              {(x.validFrom || x.validUntil) && <p className="mt-1 text-xs text-muted">Valid {x.validFrom ?? "…"} → {x.validUntil ?? "ongoing"}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { setR(x); setOpen(true); }}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => { if (x.status === "active" && !confirm("Deactivate this restriction? Only do this when it has been appropriately reassessed.")) return; update("restrictions", { ...x, status: x.status === "active" ? "inactive" : "active", lastReviewedOn: today }); }}>{x.status === "active" ? "Deactivate" : "Reactivate"}</Button>
                <Button size="sm" variant="ghost" onClick={() => confirm("Delete this restriction permanently?") && remove("restrictions", x.id)}>Delete</Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <Modal open={open} onClose={() => setOpen(false)} title={r.id ? "Edit restriction" : "New restriction"}>
        <div className="space-y-3">
          <Select label="Movement demand" value={r.demand} onChange={(e) => setR({ ...r, demand: e.target.value as DemandKey })} options={DEMAND_OPTIONS} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Side" value={r.side} onChange={(e) => setR({ ...r, side: e.target.value as Side })} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }, { value: "both", label: "Both" }, { value: "none", label: "Not sided" }]} />
            <Select label="Acceptable level" value={String(r.maxLevel)} onChange={(e) => setR({ ...r, maxLevel: Number(e.target.value) as DemandLevel })} options={[{ value: "0", label: "Avoid entirely" }, { value: "1", label: "Low only" }, { value: "2", label: "Up to moderate" }]} />
            <Select label="Type" value={r.kind} onChange={(e) => setR({ ...r, kind: e.target.value as MovementRestriction["kind"] })} options={[{ value: "hard", label: "Hard — never recommend" }, { value: "conditional", label: "Conditional — needs assessment" }]} />
            <Select label="Source" value={r.source} onChange={(e) => setR({ ...r, source: e.target.value as ConstraintSource, provenance: e.target.value === "clinician" ? "clinician_confirmed" : e.target.value === "physio" ? "physio_provided" : "explicit" })} options={[{ value: "self", label: "Me" }, { value: "clinician", label: "Doctor / clinician" }, { value: "physio", label: "Physiotherapist" }]} />
          </div>
          <Input label="Label (optional)" value={r.label} onChange={(e) => setR({ ...r, label: e.target.value })} />
          <Input label="Source detail (optional)" placeholder="e.g. Physio, March appointment" value={r.sourceDetail ?? ""} onChange={(e) => setR({ ...r, sourceDetail: e.target.value })} />
          {r.kind === "conditional" && <Textarea label="Conditions" rows={2} value={r.conditions ?? ""} onChange={(e) => setR({ ...r, conditions: e.target.value })} />}
          <div className="grid grid-cols-2 gap-3">
            <Input type="date" label="Valid from" value={r.validFrom ?? ""} onChange={(e) => setR({ ...r, validFrom: e.target.value || undefined })} />
            <Input type="date" label="Valid until" value={r.validUntil ?? ""} onChange={(e) => setR({ ...r, validUntil: e.target.value || undefined })} />
          </div>
          <Select label="Link to injury (optional)" value={r.injuryId ?? ""} onChange={(e) => setR({ ...r, injuryId: e.target.value || undefined })} options={[{ value: "", label: "None" }, ...data.injuries.map((i) => ({ value: i.id, label: i.name }))]} />
          <p className="text-xs text-muted">Related areas: {Object.entries(REGION_DEMANDS).filter(([, d]) => d.includes(r.demand!)).map(([k]) => k.replace("_", " ")).join(", ") || "—"}</p>
          <Button variant="primary" onClick={save}>Save restriction</Button>
        </div>
      </Modal>
    </div>
  );
}

function Exclusions() {
  const { data, remove } = useApp();
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Exercises here are never recommended, including after programmes are regenerated. Add exclusions from the exercise library or when swapping during a workout.</p>
      {!data.exclusions.length ? <Empty title="No exclusions">You can exclude any exercise from DANG Strong → Exercise library.</Empty> : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {data.exclusions.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div><p className="font-medium">{getExercise(x.exerciseId)?.name ?? x.exerciseId}</p><p className="text-xs text-muted">{x.reason} · {x.source === "self" ? "by you" : x.source}{x.permanent ? " · permanent" : ""}</p></div>
              <Button size="sm" variant="ghost" onClick={() => confirm("Remove this exclusion? The exercise may be suggested again if it's compatible.") && remove("exclusions", x.id)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
      {data.exerciseFeedback.filter((f) => f.kind === "discomfort").length > 0 && (
        <Card title="Discomfort reports">
          <ul className="text-sm">{data.exerciseFeedback.filter((f) => f.kind === "discomfort").map((f) => <li key={f.id}>{f.on}: {getExercise(f.exerciseId)?.name} — {f.region}{f.side ? ` (${f.side})` : ""}{f.note ? `: ${f.note}` : ""}</li>)}</ul>
          <p className="mt-2 text-xs text-subtle">Exercises with discomfort reports need individual assessment before they're suggested again.</p>
        </Card>
      )}
    </div>
  );
}
