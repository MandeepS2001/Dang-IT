"use client";
import { useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Chip, Empty, Input, Modal, Notice, PageHeader, ProvenanceBadge, Select, Tabs, Textarea, Toggle, toast } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { SymptomForm } from "@/components/symptom-form";
import { SafetyAlertView } from "@/components/safety-alert";
import { CONDITION_CATEGORIES, conditionSupport } from "@/domain/conditions";
import { MISSED_DOSE_GUIDANCE, checkMedication, possibleOverdoseGuidance } from "@/domain/safety";
import { ALLERGENS } from "@/domain/foods";
import { addDays, formatDateKey } from "@/domain/time";
import type { Appointment, Condition, DoseUnit, LabResult, Medication } from "@/domain/types";

type Tab = "overview" | "medications" | "labs" | "trackers" | "appointments" | "prep";

export default function HealthPage() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div>
      <PageHeader title="DANG Health" kicker="Personal health record" description="Organise your health information. DANG IT. doesn't diagnose, and it never changes medication — that's for you and your clinicians." />
      <Tabs label="Health sections" value={tab} onChange={setTab} tabs={[{ value: "overview", label: "Conditions & allergies" }, { value: "medications", label: "Medications" }, { value: "labs", label: "Blood tests" }, { value: "trackers", label: "Symptom trackers" }, { value: "appointments", label: "Appointments" }, { value: "prep", label: "Appointment prep" }]} />
      {tab === "overview" && <Overview />}
      {tab === "medications" && <Medications />}
      {tab === "labs" && <Labs />}
      {tab === "trackers" && <Trackers />}
      {tab === "appointments" && <Appointments />}
      {tab === "prep" && <Prep />}
    </div>
  );
}

function Overview() {
  const { data, create, update, remove } = useApp();
  const [c, setC] = useState<Partial<Condition>>({ name: "", category: "other", diagnosisConfirmed: false, provenance: "explicit", status: "active", trackers: [] });
  const [allergy, setAllergy] = useState({ allergen: "peanut", type: "allergy" as "allergy" | "intolerance", severity: "unknown" as "mild" | "moderate" | "severe" | "unknown", confirmed: true });
  const cat = CONDITION_CATEGORIES.find((x) => x.key === c.category);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Conditions">
        {!data.conditions.length && <p className="mb-3 text-sm text-muted">Nothing recorded. Only add what you want DANG IT. to know.</p>}
        <ul className="mb-4 space-y-3">
          {data.conditions.map((x) => {
            const sup = conditionSupport(x);
            return (
              <li key={x.id} className="rounded-2xl border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{x.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1"><ProvenanceBadge p={x.provenance} /><Badge>{x.diagnosisConfirmed ? "Diagnosis confirmed" : "Diagnosis not confirmed"}</Badge><Badge>{x.status.replace("_", " ")}</Badge></div>
                  </div>
                  <button type="button" aria-label={`Delete ${x.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => confirm(`Delete ${x.name}?`) && remove("conditions", x.id)}><Trash2 className="h-4 w-4" /></button>
                </div>
                <p className="mt-2 text-xs text-muted"><strong>What DANG IT. does with this:</strong> {sup.message}</p>
                <Textarea aria-label="Notes" rows={1} className="mt-2" defaultValue={x.notes} placeholder="Notes" onBlur={(e) => e.target.value !== (x.notes ?? "") && update("conditions", { ...x, notes: e.target.value })} />
              </li>
            );
          })}
        </ul>
        <form className="space-y-2 border-t border-line pt-3" onSubmit={async (e) => { e.preventDefault(); if (!c.name) return; await create("conditions", { ...(c as Condition), trackers: cat?.trackers ?? [] }); setC({ ...c, name: "" }); toast("Condition recorded"); }}>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Name in your words" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
            <Select label="Closest category" value={c.category} onChange={(e) => setC({ ...c, category: e.target.value })} options={CONDITION_CATEGORIES.map((x) => ({ value: x.key, label: x.label }))} />
            <Select label="Source" value={c.provenance} onChange={(e) => setC({ ...c, provenance: e.target.value as Condition["provenance"] })} options={[{ value: "explicit", label: "Self-reported" }, { value: "clinician_confirmed", label: "Clinician-confirmed" }, { value: "imported", label: "Imported" }, { value: "unconfirmed", label: "Unverified" }]} />
            <Select label="Status" value={c.status} onChange={(e) => setC({ ...c, status: e.target.value as Condition["status"] })} options={[{ value: "active", label: "Active" }, { value: "managed", label: "Managed" }, { value: "under_assessment", label: "Under assessment" }, { value: "resolved", label: "Resolved" }]} />
          </div>
          <Toggle label="Diagnosis confirmed by a clinician" checked={!!c.diagnosisConfirmed} onChange={(v) => setC({ ...c, diagnosisConfirmed: v })} />
          {cat && <p className="text-xs text-muted">{cat.message}</p>}
          <Button type="submit" variant="primary">Add condition</Button>
        </form>
      </Card>
      <Card title="Allergies & intolerances">
        <Notice tone="info">Allergens you record here are screened out of food and meal suggestions. Where ingredient information is uncertain, DANG IT. says so rather than promising a food is safe.</Notice>
        <ul className="my-3 divide-y divide-line">
          {data.allergies.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-2 text-sm">
              <span>{a.label} <span className="text-xs text-muted">· {a.type}{a.severity && a.severity !== "unknown" ? ` · ${a.severity}` : ""}{a.confirmed ? "" : " · unconfirmed"}</span></span>
              <Button size="sm" variant="ghost" onClick={() => remove("allergies", a.id)}>Remove</Button>
            </li>
          ))}
        </ul>
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const label = ALLERGENS.find((x) => x.key === allergy.allergen)?.label ?? allergy.allergen; await create("allergies", { ...allergy, label }); toast(`${label} recorded`); }}>
          <Select label="Allergen" value={allergy.allergen} onChange={(e) => setAllergy({ ...allergy, allergen: e.target.value })} options={ALLERGENS.map((a) => ({ value: a.key, label: a.label }))} />
          <Select label="Type" value={allergy.type} onChange={(e) => setAllergy({ ...allergy, type: e.target.value as "allergy" | "intolerance" })} options={[{ value: "allergy", label: "Allergy" }, { value: "intolerance", label: "Intolerance" }]} />
          <Select label="Severity" value={allergy.severity} onChange={(e) => setAllergy({ ...allergy, severity: e.target.value as typeof allergy.severity })} options={["unknown", "mild", "moderate", "severe"].map((s) => ({ value: s, label: s }))} />
          <Button type="submit" variant="primary" className="self-end">Add</Button>
        </form>
      </Card>
    </div>
  );
}

const UNITS: DoseUnit[] = ["mcg", "mg", "g", "ml", "units", "puffs", "tablets", "other"];

function blankMed(): Partial<Medication> {
  return { name: "", verified: false, scheduleTimes: [], status: "active", remindersEnabled: false, kind: "prescription", history: [] };
}

function Medications() {
  const { data, create, update, remove, profile, today } = useApp();
  const [m, setM] = useState<Partial<Medication> | null>(null);
  const [overdose, setOverdose] = useState(false);
  const check = m?.name ? checkMedication({ name: m.name, dose: m.dose, unit: m.unit, verified: !!m.verified }) : null;
  const save = async () => {
    if (!m?.name) return;
    const c = checkMedication({ name: m.name, dose: m.dose, unit: m.unit, verified: !!m.verified });
    const rec = { ...(blankMed() as Medication), ...m, remindersEnabled: c.remindersAllowed ? !!m.remindersEnabled : false } as Medication;
    if (m.id) {
      const prev = data.medications.find((x) => x.id === m.id)!;
      const changed = prev.dose !== rec.dose || prev.unit !== rec.unit || prev.frequency !== rec.frequency;
      await update("medications", { ...rec, history: changed ? [...prev.history, { at: new Date().toISOString(), change: `${prev.dose ?? "?"} ${prev.unit ?? ""} → ${rec.dose ?? "?"} ${rec.unit ?? ""}${rec.frequency ? `, ${rec.frequency}` : ""}`, directedBy: rec.prescriber }] : prev.history });
    } else await create("medications", rec);
    setM(null);
    toast("Saved");
  };
  const active = data.medications.filter((x) => x.status === "active" || x.status === "paused");
  const past = data.medications.filter((x) => x.status === "stopped" || x.status === "history");
  return (
    <div className="space-y-4">
      <Notice tone="info">{MISSED_DOSE_GUIDANCE} Not recording a dose is shown as &ldquo;not recorded&rdquo;, never assumed missed.</Notice>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setM(blankMed())}>Add medication</Button>
        <Button variant="danger" onClick={() => setOverdose(true)}>I may have taken too much</Button>
      </div>
      {overdose && <SafetyAlertView alert={possibleOverdoseGuidance(profile.region)} />}
      {!active.length && <Empty title="No current medications recorded">Add them only if you&apos;d like DANG IT. to help you track them.</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {active.map((x) => {
          const c = checkMedication(x);
          const log = data.medicationLogs.find((l) => l.medicationId === x.id && l.on === today);
          const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, -13 + i)).map((d) => data.medicationLogs.find((l) => l.medicationId === x.id && l.on === d)?.state);
          return (
            <Card key={x.id} title={`${x.name}${x.dose ? ` ${x.dose} ${x.unit ?? ""}` : ""}`} action={<Badge tone={c.level === "warning" ? "danger" : c.level === "verify" ? "warning" : "success"}>{c.level === "ok" ? "Verified" : c.level === "verify" ? "Needs verification" : "Check unit"}</Badge>}>
              {c.messages.map((msg) => <p key={msg} className={`text-sm ${c.level === "warning" ? "text-danger" : "text-muted"}`}>{msg}</p>)}
              {x.instructions && <p className="mt-1 text-sm">Instructions: {x.instructions}</p>}
              {x.scheduleTimes.length > 0 && <p className="text-sm text-muted">Scheduled: {x.scheduleTimes.join(", ")}</p>}
              <p className="text-xs text-muted">Reminders: {x.remindersEnabled ? "on (in-app)" : c.remindersAllowed ? "off" : "off until dose and unit are verified"}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-sm">Today:</span>
                {(["taken", "skipped", "missed"] as const).map((st) => (
                  <Chip key={st} selected={log?.state === st} onClick={async () => { if (log) await (log.state === st ? remove("medicationLogs", log.id) : update("medicationLogs", { ...log, state: st })); else await create("medicationLogs", { medicationId: x.id, on: today, state: st, time: new Date().toTimeString().slice(0, 5) }); }}>{st}</Chip>
                ))}
                {!log && <span className="text-xs text-subtle">not recorded</span>}
              </div>
              <div className="mt-2 flex gap-0.5" role="img" aria-label={`Last 14 days: ${last14.filter((s) => s === "taken").length} taken, ${last14.filter((s) => !s).length} not recorded`}>
                {last14.map((s, i) => <span key={i} className="h-3 flex-1 rounded-sm" style={{ background: s === "taken" ? "var(--success)" : s ? "var(--warning)" : "var(--surface-3)" }} />)}
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setM(x)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => update("medications", { ...x, status: "stopped", endedOn: today })}>Mark stopped</Button>
              </div>
            </Card>
          );
        })}
      </div>
      {past.length > 0 && (
        <Card title="Treatment history">
          <ul className="space-y-2 text-sm">
            {past.map((x) => (
              <li key={x.id} className="rounded-xl bg-surface-2 p-3">
                <p className="font-medium">{x.name} <span className="text-xs text-muted">{x.startedOn ?? ""}{x.endedOn ? ` → ${x.endedOn}` : ""}</span></p>
                {x.stopReason && <p className="text-muted">Stopped because: {x.stopReason}</p>}
                {x.sideEffects && <p className="text-muted">Side effects: {x.sideEffects}</p>}
                <div className="mt-1 flex gap-2"><Button size="sm" variant="ghost" onClick={() => setM(x)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => confirm("Delete this record?") && remove("medications", x.id)}>Delete</Button></div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-subtle">DANG IT. never suggests starting, restarting or changing a medication.</p>
        </Card>
      )}
      <Modal open={!!m} onClose={() => setM(null)} title={m?.id ? "Edit medication" : "Add medication"}>
        {m && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Input label="Name" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
              <Input label="Brand (optional)" value={m.brand ?? ""} onChange={(e) => setM({ ...m, brand: e.target.value })} />
              <Input label="Dose" inputMode="decimal" value={m.dose ?? ""} onChange={(e) => setM({ ...m, dose: e.target.value === "" ? undefined : Number(e.target.value) })} />
              <Select label="Unit" value={m.unit ?? ""} onChange={(e) => setM({ ...m, unit: (e.target.value || undefined) as DoseUnit })} options={[{ value: "", label: "Not sure" }, ...UNITS.map((u) => ({ value: u, label: u === "mcg" ? "mcg (micrograms, µg)" : u === "mg" ? "mg (milligrams)" : u }))]} />
              <Select label="Type" value={m.kind} onChange={(e) => setM({ ...m, kind: e.target.value as Medication["kind"] })} options={[{ value: "prescription", label: "Prescription" }, { value: "inhaler_preventer", label: "Preventer inhaler" }, { value: "inhaler_reliever", label: "Reliever inhaler" }, { value: "otc", label: "Over the counter" }, { value: "supplement", label: "Supplement" }, { value: "other", label: "Other" }]} />
              <Select label="Status" value={m.status} onChange={(e) => setM({ ...m, status: e.target.value as Medication["status"] })} options={[{ value: "active", label: "Current" }, { value: "paused", label: "Paused (as directed)" }, { value: "stopped", label: "Stopped" }, { value: "history", label: "Past treatment" }]} />
              <Input label="Frequency as prescribed" value={m.frequency ?? ""} onChange={(e) => setM({ ...m, frequency: e.target.value })} />
              <Input label="Scheduled times (HH:MM, comma-separated)" value={m.scheduleTimes?.join(", ") ?? ""} onChange={(e) => setM({ ...m, scheduleTimes: e.target.value.split(",").map((s) => s.trim()).filter((s) => /^\d{1,2}:\d{2}$/.test(s)) })} />
              <Input label="Prescriber" value={m.prescriber ?? ""} onChange={(e) => setM({ ...m, prescriber: e.target.value })} />
              <Input label="Refill date" type="date" value={m.refillOn ?? ""} onChange={(e) => setM({ ...m, refillOn: e.target.value || undefined })} />
              <Input label="Started" value={m.startedOn ?? ""} onChange={(e) => setM({ ...m, startedOn: e.target.value })} />
              <Input label="Ended" value={m.endedOn ?? ""} onChange={(e) => setM({ ...m, endedOn: e.target.value })} />
            </div>
            <Textarea label="Instructions from prescription / pharmacist" rows={2} value={m.instructions ?? ""} onChange={(e) => setM({ ...m, instructions: e.target.value })} />
            <Input label="Food instructions" value={m.foodInstructions ?? ""} onChange={(e) => setM({ ...m, foodInstructions: e.target.value })} />
            {(m.status === "stopped" || m.status === "history") && (
              <>
                <Input label="Why it was stopped" value={m.stopReason ?? ""} onChange={(e) => setM({ ...m, stopReason: e.target.value })} />
                <Input label="Side effects experienced" value={m.sideEffects ?? ""} onChange={(e) => setM({ ...m, sideEffects: e.target.value })} />
              </>
            )}
            <Toggle label="I've checked the dose and unit against my prescription or packaging" checked={!!m.verified} onChange={(v) => setM({ ...m, verified: v, verificationNote: v ? `Verified by user ${today}` : undefined })} />
            {check?.messages.map((msg) => <p key={msg} className={`text-sm ${check.level === "warning" ? "text-danger" : "text-muted"}`}>{msg}</p>)}
            <Toggle label="In-app reminders" description={check?.remindersAllowed ? "Shown in DANG IT. at scheduled times. Background notifications when the app is closed aren't available in this version." : "Available once dose and unit are verified."} disabled={!check?.remindersAllowed} checked={!!m.remindersEnabled && !!check?.remindersAllowed} onChange={(v) => setM({ ...m, remindersEnabled: v })} />
            <Button variant="primary" onClick={save}>Save</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Labs() {
  const { data, create, remove, profile, today } = useApp();
  const [l, setL] = useState<Partial<LabResult>>({ test: "TSH", collectedOn: today, value: "", unit: "", provenance: "explicit" });
  const tests = Array.from(new Set(data.labs.map((x) => x.test)));
  const [chart, setChart] = useState(tests[0] ?? "");
  const COMMON = ["TSH", "Free T4", "Free T3", "Thyroid antibodies", "Haemoglobin", "Iron", "Ferritin", "Vitamin D", "Vitamin B12", "HbA1c", "Fasting glucose", "Total cholesterol", "HDL", "LDL", "Triglycerides", "ALT", "eGFR", "Testosterone"];
  const series = data.labs.filter((x) => x.test === chart && x.numericValue != null).sort((a, b) => (a.collectedOn < b.collectedOn ? -1 : 1));
  const units = Array.from(new Set(series.map((s) => s.unit)));
  return (
    <div className="space-y-4">
      <Notice tone="info">Enter the reference range printed by your laboratory. DANG IT. doesn&apos;t supply universal ranges, doesn&apos;t interpret results, and never suggests medication changes. Discuss results with your clinician.</Notice>
      <Card title="Add a result">
        <form className="grid gap-2 sm:grid-cols-3" onSubmit={async (e) => { e.preventDefault(); if (!l.test || !l.value || !l.unit) return toast("Test, result and unit are required", "danger"); const n = Number(String(l.value).replace(/[<>]/g, "")); await create("labs", { ...(l as LabResult), numericValue: Number.isFinite(n) && !/[<>]/.test(String(l.value)) ? n : undefined }); setL({ ...l, value: "", refLow: undefined, refHigh: undefined, refText: "", clinicianComment: "" }); toast("Result saved"); }}>
          <Input label="Test" list="lab-tests" value={l.test} onChange={(e) => setL({ ...l, test: e.target.value })} />
          <datalist id="lab-tests">{COMMON.map((t) => <option key={t} value={t} />)}</datalist>
          <Input label="Collection date" type="date" max={today} value={l.collectedOn} onChange={(e) => setL({ ...l, collectedOn: e.target.value })} />
          <Input label="Result (as printed)" value={l.value} onChange={(e) => setL({ ...l, value: e.target.value })} />
          <Input label="Unit (as printed)" value={l.unit} onChange={(e) => setL({ ...l, unit: e.target.value })} />
          <Input label="Lab range low" inputMode="decimal" value={l.refLow ?? ""} onChange={(e) => setL({ ...l, refLow: e.target.value === "" ? undefined : Number(e.target.value) })} />
          <Input label="Lab range high" inputMode="decimal" value={l.refHigh ?? ""} onChange={(e) => setL({ ...l, refHigh: e.target.value === "" ? undefined : Number(e.target.value) })} />
          <Input label="Range source" placeholder="e.g. lab name on report" value={l.refSource ?? ""} onChange={(e) => setL({ ...l, refSource: e.target.value })} />
          <Input label="Follow-up date" type="date" value={l.followUpOn ?? ""} onChange={(e) => setL({ ...l, followUpOn: e.target.value || undefined })} />
          <Input label="Clinician comment" value={l.clinicianComment ?? ""} onChange={(e) => setL({ ...l, clinicianComment: e.target.value })} />
          <Button type="submit" variant="primary" className="sm:col-span-3">Save result</Button>
        </form>
        <p className="mt-2 text-xs text-subtle">PDF report extraction isn&apos;t available yet; enter values manually so nothing unconfirmed is saved.</p>
      </Card>
      {!data.labs.length ? <Empty title="No results recorded">Add results from your reports to see them over time.</Empty> : (
        <>
          <Card title="Trend" action={<Select aria-label="Test" value={chart} onChange={(e) => setChart(e.target.value)} options={tests.map((t) => ({ value: t, label: t }))} />}>
            {units.length > 1 ? (
              <Notice tone="warning">These results use different units ({units.join(", ")}), so they aren&apos;t charted together. DANG IT. doesn&apos;t convert units without a verified conversion.</Notice>
            ) : series.length ? (
              <LineChart unit={units[0]} summary={`${chart}: ${series.length} results`} series={[{ label: chart, color: "var(--info)", dots: true, points: series.map((s) => ({ on: s.collectedOn, value: s.numericValue! })) }]} />
            ) : <p className="text-sm text-muted">No numeric values to chart.</p>}
          </Card>
          <Card title="All results">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="py-1">Date</th><th>Test</th><th>Result</th><th>Lab range</th><th>Comment</th><th className="sr-only">Actions</th></tr></thead>
                <tbody>
                  {[...data.labs].sort((a, b) => (a.collectedOn < b.collectedOn ? 1 : -1)).map((x) => {
                    const outside = x.numericValue != null && ((x.refLow != null && x.numericValue < x.refLow) || (x.refHigh != null && x.numericValue > x.refHigh));
                    return (
                      <tr key={x.id} className="border-t border-line">
                        <td className="py-1.5">{formatDateKey(x.collectedOn, profile.locale)}</td>
                        <td>{x.test}</td>
                        <td className="num">{x.value} {x.unit} {outside && <Badge tone="warning">outside lab range</Badge>}</td>
                        <td className="num text-muted">{x.refLow != null || x.refHigh != null ? `${x.refLow ?? ""}–${x.refHigh ?? ""}` : x.refText || "not entered"}</td>
                        <td className="text-muted">{x.clinicianComment}</td>
                        <td><button type="button" className="text-xs underline" onClick={() => confirm("Delete result?") && remove("labs", x.id)}>Delete</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-subtle">&ldquo;Outside lab range&rdquo; only compares to the range you entered. It is not an interpretation.</p>
          </Card>
        </>
      )}
    </div>
  );
}

function Trackers() {
  const { data, profile } = useApp();
  const trackers = Array.from(new Set(data.conditions.flatMap((c) => c.trackers)));
  const [tracker, setTracker] = useState<string>(trackers[0] ?? "general");
  const logs = [...data.symptoms].filter((s) => tracker === "general" || s.tracker === tracker || (tracker === "joint" && !s.tracker && s.region && !["general", "breathing", "digestive"].includes(s.region))).sort((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["general", "joint", "asthma", "reflux", "thyroid", ...trackers.filter((t) => !["asthma", "reflux", "thyroid"].includes(t))].map((t) => <Chip key={t} selected={tracker === t} onClick={() => setTracker(t)}>{t === "joint" ? "Joints & injuries" : t[0].toUpperCase() + t.slice(1)}</Chip>)}
      </div>
      {tracker === "asthma" && <Notice tone="info">Record your prescribed asthma action plan in Medications (instructions) and follow it. If your reliever isn&apos;t helping or breathing is severely difficult, call {profile.region === "AU" ? "000" : "your local emergency number"}.</Notice>}
      {tracker === "thyroid" && <Notice tone="info">Thyroid status can&apos;t be worked out from symptoms or weight. Record symptoms to discuss, and blood results in Blood tests.</Notice>}
      {tracker === "reflux" && <Notice tone="info">Look for patterns, cautiously: a food logged before symptoms isn&apos;t proof it caused them.</Notice>}
      <Card title="Log a symptom">
        <SymptomForm key={tracker} defaults={{ tracker: ["asthma", "reflux", "thyroid"].includes(tracker) ? tracker : undefined, region: tracker === "asthma" ? "breathing" : tracker === "reflux" ? "digestive" : undefined }} />
      </Card>
      <Card title="History">
        {!logs.length ? <p className="text-sm text-muted">Nothing logged here yet.</p> : (
          <ul className="divide-y divide-line text-sm">
            {logs.slice(0, 60).map((s) => (
              <li key={s.id} className="py-2">
                <p><span className="num">{formatDateKey(s.on, profile.locale)}</span> · {s.region?.replace("_", " ") ?? "general"}{s.side && s.side !== "none" ? ` (${s.side})` : ""} · severity {s.severity}/10{s.redFlags.length ? <Badge tone="danger" className="ml-2">urgent symptoms recorded</Badge> : null}</p>
                {(s.qualities.length > 0 || s.aggravatedBy || s.associatedWith || s.notes) && <p className="text-xs text-muted">{[s.qualities.join(", "), s.aggravatedBy && `aggravated by ${s.aggravatedBy}`, s.associatedWith && `noticed with ${s.associatedWith}`, s.notes].filter(Boolean).join(" · ")}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Appointments() {
  const { data, create, update, remove, profile, today } = useApp();
  const [a, setA] = useState<Partial<Appointment>>({ title: "", kind: "gp", on: today, questions: [] });
  const [q, setQ] = useState<Record<string, string>>({});
  const upcoming = data.appointments.filter((x) => x.on >= today).sort((x, y) => (x.on < y.on ? -1 : 1));
  const past = data.appointments.filter((x) => x.on < today).sort((x, y) => (x.on < y.on ? 1 : -1));
  const item = (x: Appointment) => (
    <li key={x.id} className="rounded-2xl border border-line p-3">
      <div className="flex justify-between gap-2"><p className="font-medium">{x.title}</p><Badge>{x.kind.replace("_", " ")}</Badge></div>
      <p className="text-sm text-muted">{formatDateKey(x.on, profile.locale)}{x.time ? ` · ${x.time}` : ""}{x.with ? ` · ${x.with}` : ""}{x.location ? ` · ${x.location}` : ""}</p>
      <ul className="mt-2 list-disc pl-5 text-sm">{x.questions.map((qq, i) => <li key={i}>{qq} <button type="button" className="text-xs text-subtle underline" onClick={() => update("appointments", { ...x, questions: x.questions.filter((_, j) => j !== i) })}>remove</button></li>)}</ul>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!q[x.id]) return; update("appointments", { ...x, questions: [...x.questions, q[x.id]] }); setQ({ ...q, [x.id]: "" }); }}>
        <Input aria-label="Add a question" placeholder="Add a question to ask" value={q[x.id] ?? ""} onChange={(e) => setQ({ ...q, [x.id]: e.target.value })} />
        <Button type="submit" size="sm">Add</Button>
      </form>
      <Textarea aria-label="Notes or outcome" className="mt-2" rows={2} placeholder="Notes / outcome" defaultValue={x.outcome} onBlur={(e) => update("appointments", { ...x, outcome: e.target.value })} />
      <Button size="sm" variant="ghost" className="mt-1" onClick={() => confirm("Delete appointment?") && remove("appointments", x.id)}>Delete</Button>
    </li>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Add appointment">
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (!a.title) return; await create("appointments", a as Appointment); await create("events", { title: a.title!, category: a.kind === "physio" ? "physio" : a.kind === "blood_test" ? "blood_test" : "medical", on: a.on!, start: a.time }); setA({ ...a, title: "" }); toast("Appointment added to your calendar"); }}>
          <Input label="Title" value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} />
          <Select label="Type" value={a.kind} onChange={(e) => setA({ ...a, kind: e.target.value as Appointment["kind"] })} options={[{ value: "gp", label: "GP" }, { value: "physio", label: "Physiotherapy" }, { value: "dietitian", label: "Dietitian" }, { value: "specialist", label: "Specialist" }, { value: "blood_test", label: "Blood test" }, { value: "other", label: "Other" }]} />
          <Input type="date" label="Date" value={a.on} onChange={(e) => setA({ ...a, on: e.target.value })} />
          <Input type="time" label="Time" value={a.time ?? ""} onChange={(e) => setA({ ...a, time: e.target.value })} />
          <Input label="With" value={a.with ?? ""} onChange={(e) => setA({ ...a, with: e.target.value })} />
          <Input label="Location" value={a.location ?? ""} onChange={(e) => setA({ ...a, location: e.target.value })} />
          <Button type="submit" variant="primary" className="sm:col-span-2">Add</Button>
        </form>
      </Card>
      <div className="space-y-4">
        <Card title="Upcoming">{upcoming.length ? <ul className="space-y-3">{upcoming.map(item)}</ul> : <p className="text-sm text-muted">None.</p>}</Card>
        {past.length > 0 && <Card title="Past"><ul className="space-y-3">{past.slice(0, 10).map(item)}</ul></Card>}
      </div>
    </div>
  );
}

const SECTIONS = ["medications", "conditions", "injuries", "symptoms", "weight", "sleep", "activity", "labs", "questions", "discussion"] as const;

function Prep() {
  const { data, profile, today } = useApp();
  const [inc, setInc] = useState<Record<(typeof SECTIONS)[number], boolean>>({ medications: true, conditions: true, injuries: true, symptoms: true, weight: false, sleep: true, activity: false, labs: true, questions: true, discussion: true });
  const [days, setDays] = useState(30);
  const [topics, setTopics] = useState<string[]>(data.facts.filter((f) => f.key === "discussion_topic" && f.status === "active").map((f) => f.value));
  const [topic, setTopic] = useState("");
  const from = addDays(today, -days);
  const symptoms = data.symptoms.filter((s) => s.on >= from);
  const sleep = data.sleep.filter((s) => s.on >= from && s.durationMinutes);
  const weights = data.weights.filter((w) => w.on >= from).sort((a, b) => (a.on < b.on ? -1 : 1));
  const acts = data.activities.filter((a) => a.on >= from);
  const next = data.appointments.filter((a) => a.on >= today).sort((a, b) => (a.on < b.on ? -1 : 1))[0];
  const avgSleep = sleep.length ? sleep.reduce((a, s) => a + (s.durationMinutes ?? 0), 0) / sleep.length / 60 : undefined;
  return (
    <div className="space-y-4">
      <Card title="Build a summary" className="print:hidden">
        <p className="mb-2 text-sm text-muted">Choose exactly what to include. Nothing is shared — you print or save it yourself.</p>
        <div className="flex flex-wrap gap-2">{SECTIONS.map((s) => <Chip key={s} selected={inc[s]} onClick={() => setInc({ ...inc, [s]: !inc[s] })}>{s === "discussion" ? "Discussion points" : s[0].toUpperCase() + s.slice(1)}</Chip>)}</div>
        <Select label="Period" className="mt-3 w-48" value={String(days)} onChange={(e) => setDays(Number(e.target.value))} options={[{ value: "14", label: "Last 14 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }]} />
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (topic) { setTopics([...topics, topic]); setTopic(""); } }}>
          <Input aria-label="Add discussion point" placeholder="Add a discussion point (e.g. persistent fatigue)" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <Button type="submit">Add</Button>
        </form>
        <Button className="mt-3" variant="primary" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden /> Print or save as PDF</Button>
      </Card>
      <article className="print-area rounded-3xl border border-line bg-surface p-6 text-sm">
        <div className="mb-4 border-b border-line pb-3">
          <h2 className="text-xl font-bold">Health summary — {profile.preferredName}</h2>
          <p className="text-muted">Prepared {formatDateKey(today, profile.locale)} · covering the last {days} days{next ? ` · for ${next.title} on ${formatDateKey(next.on, profile.locale)}` : ""}</p>
          <p className="mt-1 text-xs text-muted">Self-recorded in DANG IT. Items marked &ldquo;self-reported&rdquo; are my own observations, not diagnoses.</p>
        </div>
        {inc.medications && <Section title="Current medications">{data.medications.filter((m) => m.status === "active").map((m) => <li key={m.id}>{m.name} {m.dose ?? ""} {m.unit ?? ""} {m.frequency ? `— ${m.frequency}` : ""} {m.verified ? "" : "(dose/unit not yet verified)"}</li>)}{data.medications.filter((m) => m.status !== "active" && m.status !== "paused").map((m) => <li key={m.id} className="text-muted">Previously: {m.name}{m.stopReason ? ` — stopped: ${m.stopReason}` : ""}{m.sideEffects ? `; side effects: ${m.sideEffects}` : ""}</li>)}</Section>}
        {inc.conditions && <Section title="Conditions">{data.conditions.map((c) => <li key={c.id}>{c.name} — {c.diagnosisConfirmed ? "clinician-confirmed" : "self-reported / not confirmed"}</li>)}</Section>}
        {inc.injuries && <Section title="Injuries & movement limitations">{data.injuries.filter((i) => i.status !== "resolved").map((i) => <li key={i.id}>{i.name} ({i.status.replace("_", " ")}){i.aggravatingMovements ? ` — aggravated by: ${i.aggravatingMovements}` : ""}</li>)}</Section>}
        {inc.symptoms && <Section title={`Symptoms logged (${symptoms.length})`}>{Object.entries(symptoms.reduce<Record<string, number[]>>((a, s) => { const k = `${s.tracker ?? s.region ?? "general"}`; (a[k] ??= []).push(s.severity); return a; }, {})).map(([k, v]) => <li key={k}>{k.replace("_", " ")}: {v.length} entries, average severity {(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}/10</li>)}</Section>}
        {inc.weight && <Section title="Weight">{weights.length ? <li>{weights.length} entries: {weights[0].kg} kg ({weights[0].on}) → {weights.at(-1)!.kg} kg ({weights.at(-1)!.on})</li> : null}</Section>}
        {inc.sleep && <Section title="Sleep">{avgSleep ? <li>Average {avgSleep.toFixed(1)} h over {sleep.length} logged nights{sleep.some((s) => s.snoringReported) ? "; loud snoring reported" : ""}{sleep.some((s) => s.observedPauses) ? "; breathing pauses observed by someone else" : ""}{sleep.some((s) => s.morningHeadache) ? "; morning headaches" : ""}</li> : null}</Section>}
        {inc.activity && <Section title="Activity">{acts.length ? <li>{acts.length} activity entries; {acts.reduce((a, x) => a + (x.minutes ?? 0), 0)} minutes total</li> : null}</Section>}
        {inc.labs && <Section title="Recent blood tests">{data.labs.filter((l) => l.collectedOn >= addDays(today, -365)).map((l) => <li key={l.id}>{l.collectedOn}: {l.test} {l.value} {l.unit}{l.refLow != null || l.refHigh != null ? ` (lab range ${l.refLow ?? ""}–${l.refHigh ?? ""})` : ""}</li>)}</Section>}
        {inc.discussion && <Section title="Things I'd like to discuss">{topics.map((t, i) => <li key={i}>{t}</li>)}</Section>}
        {inc.questions && next && <Section title="My questions">{next.questions.map((q, i) => <li key={i}>{q}</li>)}</Section>}
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : children ? [children] : [];
  return (
    <section className="mb-4">
      <h3 className="mb-1 font-semibold">{title}</h3>
      {items.length ? <ul className="list-disc space-y-0.5 pl-5">{children}</ul> : <p className="text-muted">Not recorded.</p>}
    </section>
  );
}
