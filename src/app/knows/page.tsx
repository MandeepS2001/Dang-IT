"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, ClipboardList, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Empty, Grid, Input, Modal, Notice, PageHeader, ProvenanceBadge, Select, Textarea, toast } from "@/components/ui";
import { extractFromText, type ExtractedItem } from "@/domain/extraction";
import { getExercise } from "@/domain/exercises";
import { DEMAND_LABEL } from "@/domain/exercises";
import type { Fact, FactDomain, Provenance } from "@/domain/types";

const DOMAINS: { value: FactDomain; label: string }[] = [
  { value: "personal", label: "Personal" }, { value: "lifestyle", label: "Lifestyle" }, { value: "nutrition", label: "Nutrition" },
  { value: "training", label: "Training" }, { value: "wellbeing", label: "Wellbeing" }, { value: "health", label: "Health" },
  { value: "aspiration", label: "What matters to me" }, { value: "preference", label: "Preferences" },
];

export default function KnowsPage() {
  const { data, profile, create, update, remove, today } = useApp();
  const [editing, setEditing] = useState<Partial<Fact> | null>(null);
  const [story, setStory] = useState("");
  const [extracted, setExtracted] = useState<(ExtractedItem & { keep: boolean })[]>([]);

  const active = data.facts.filter((f) => f.status === "active" && (!f.expiresOn || f.expiresOn >= today));
  const awaiting = data.facts.filter((f) => f.status === "awaiting_confirmation");
  const recent = [...data.facts].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 6);
  const learned = data.exerciseFeedback.filter((f) => f.kind === "enjoyed" || f.kind === "disliked" || f.kind === "too_hard" || f.kind === "too_easy");

  async function saveFact() {
    if (!editing?.label?.trim() || !editing.value?.trim()) return;
    const rec = { domain: editing.domain ?? "personal", key: editing.key ?? editing.label.toLowerCase().replace(/\W+/g, "_"), label: editing.label, value: editing.value, provenance: editing.provenance ?? "explicit", status: "active", source: editing.source, expiresOn: editing.expiresOn } as Fact;
    if (editing.id) await update("facts", { ...(editing as Fact), ...rec });
    else await create("facts", rec);
    setEditing(null);
    toast("Saved");
  }

  async function confirmExtracted() {
    for (const x of extracted.filter((e) => e.keep)) {
      await create("facts", { domain: x.domain, key: x.key, label: x.label, value: x.value, provenance: "user_confirmed", status: "active", source: `From your words: "${x.evidence}"` } as Fact);
    }
    toast(`${extracted.filter((e) => e.keep).length} item(s) confirmed`);
    setExtracted([]);
    setStory("");
  }

  return (
    <div className="space-y-6">
      <PageHeader kicker="You" title="What DANG IT. knows about me" description="Everything recommendations are based on. Edit, correct or remove anything — DANG IT. doesn't infer conditions from your behaviour, photos or usage.">
        <Button variant="primary" onClick={() => setEditing({ domain: "personal", provenance: "explicit" })}><Plus className="h-4 w-4" aria-hidden /> Add something</Button>
      </PageHeader>

      {awaiting.length > 0 && (
        <Card title="Awaiting your confirmation" tone="warning">
          <ul className="space-y-2">
            {awaiting.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div><p className="text-sm font-semibold">{f.label}: {f.value}</p>{f.source && <p className="text-xs text-subtle">{f.source}</p>}</div>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" onClick={() => void update("facts", { ...f, status: "active", provenance: "user_confirmed" })}><Check className="h-4 w-4" aria-hidden /> Confirm</Button>
                  <Button size="sm" onClick={() => setEditing(f)}>Correct</Button>
                  <Button size="sm" variant="ghost" onClick={() => void remove("facts", f.id)}>Not right</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Grid>
        <Card title="Goals">
          {profile.goals.length || data.goals.length ? (
            <ul className="space-y-1 text-sm">
              {data.goals.filter((g) => g.status === "active").map((g) => <li key={g.id}>• {g.title}</li>)}
              {!data.goals.length && profile.goals.map((g) => <li key={g}>• {g.replace(/_/g, " ")}</li>)}
            </ul>
          ) : <Empty title="No goals yet" />}
          <Link href="/goals" className="mt-2 inline-block text-sm font-semibold text-brand underline">Manage goals</Link>
        </Card>
        <Card title="Active restrictions">
          {data.restrictions.filter((r) => r.status === "active").length ? (
            <ul className="space-y-1 text-sm">
              {data.restrictions.filter((r) => r.status === "active").map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2">{DEMAND_LABEL[r.demand] ?? r.demand}{r.side && r.side !== "both" ? ` (${r.side})` : ""} <Badge tone={r.kind === "hard" ? "danger" : "warning"}>{r.kind}</Badge></li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">None recorded. That isn&apos;t treated as clearance — unknown stays unknown.</p>}
          <Link href="/body" className="mt-2 inline-block text-sm font-semibold text-brand underline">My Body & Movement</Link>
        </Card>
        <Card title="Lifestyle & schedule">
          <ul className="space-y-1 text-sm text-muted">
            <li>Time zone: {profile.timeZone}</li>
            <li>Work days: {Object.entries(profile.workSchedule).filter(([, d]) => d.working).map(([k]) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][Number(k)]).join(", ") || "none set"}</li>
            <li>Usual sleep: {profile.sleepSchedule.usualBedtime ?? "?"}–{profile.sleepSchedule.usualWake ?? "?"}{profile.sleepSchedule.targetBedtime ? ` · aiming for ${profile.sleepSchedule.targetBedtime}` : ""}</li>
            <li>Equipment: {profile.equipment.join(", ").replace(/_/g, " ") || "none set"}</li>
            <li>Coaching style: {profile.coachingStyle}</li>
          </ul>
          <Link href="/settings" className="mt-2 inline-block text-sm font-semibold text-brand underline">Edit in Settings</Link>
        </Card>
        <Card title="Learned from your feedback">
          {learned.length || data.exclusions.length ? (
            <ul className="space-y-1 text-sm text-muted">
              {learned.slice(-8).map((f) => <li key={f.id}>{getExercise(f.exerciseId)?.name ?? f.exerciseId}: {f.kind.replace(/_/g, " ")}</li>)}
              {data.exclusions.map((x) => <li key={x.id}>Never suggest: {getExercise(x.exerciseId)?.name ?? x.exerciseId}</li>)}
            </ul>
          ) : <p className="text-sm text-muted">Nothing yet. Your feedback on exercises, meals and suggestions shows up here.</p>}
        </Card>
      </Grid>

      <Card title="Everything else I've told DANG IT." icon={<ClipboardList className="h-4 w-4" />}>
        {!active.length ? <Empty title="Nothing recorded yet" /> : (
          <div className="space-y-4">
            {DOMAINS.filter((d) => active.some((f) => f.domain === d.value)).map((d) => (
              <div key={d.value}>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-subtle">{d.label}</h3>
                <ul className="space-y-1">
                  {active.filter((f) => f.domain === d.value).map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-surface-2">
                      <span className="text-sm"><strong>{f.label}:</strong> {f.value} <ProvenanceBadge p={f.provenance} />{f.expiresOn && <Badge>until {f.expiresOn}</Badge>}</span>
                      <span className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(f)} aria-label={`Edit ${f.label}`}><Pencil className="h-3.5 w-3.5" aria-hidden /></Button>
                        <Button size="sm" variant="ghost" onClick={() => void update("facts", { ...f, status: "archived" })} aria-label={`Remove ${f.label}`}><Trash2 className="h-3.5 w-3.5" aria-hidden /></Button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-subtle">Removed items are archived so history stays intact; delete them permanently from the Privacy centre export/delete tools.</p>
      </Card>

      <Card title="Tell DANG IT. in your own words" icon={<MessageSquareText className="h-4 w-4" />}>
        <Textarea label="Describe what's changed or anything you'd like DANG IT. to know" value={story} onChange={(e) => setStory(e.target.value)} rows={3} />
        <Button className="mt-2" onClick={() => setExtracted(extractFromText(story).map((x) => ({ ...x, keep: true })))} disabled={!story.trim()}>Find details</Button>
        {extracted.length > 0 && (
          <div className="mt-3 space-y-2">
            <p className="text-sm text-muted">Here&apos;s what I picked up. Nothing is saved until you confirm. These aren&apos;t diagnoses.</p>
            {extracted.map((x, i) => (
              <label key={x.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={x.keep} onChange={(e) => setExtracted(extracted.map((y, j) => (j === i ? { ...y, keep: e.target.checked } : y)))} className="mt-1" />
                <span><strong>{x.label}:</strong> {x.value} <span className="text-subtle">(from “{x.evidence}”)</span>{x.followUp && <span className="block text-xs text-subtle">Follow-up: {x.followUp}</span>}</span>
              </label>
            ))}
            <Button variant="primary" onClick={() => void confirmExtracted()}>Confirm selected</Button>
          </div>
        )}
        {story && !extracted.length && <p className="mt-2 text-xs text-subtle">Detection is rule-based and won&apos;t catch everything — you can always add items directly.</p>}
      </Card>

      <Card title="Recent changes">
        <ul className="space-y-1 text-sm text-muted">{recent.map((f) => <li key={f.id}>{f.updatedAt.slice(0, 10)} · {f.label}: {f.value} ({f.status.replace(/_/g, " ")})</li>)}</ul>
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit" : "Add something"}>
        {editing && (
          <div className="space-y-3">
            <Select label="Area" value={editing.domain ?? "personal"} onChange={(e) => setEditing({ ...editing, domain: e.target.value as FactDomain })} options={DOMAINS} />
            <Input label="What is it?" value={editing.label ?? ""} onChange={(e) => setEditing({ ...editing, label: e.target.value })} placeholder="e.g. Preferred workout time" />
            <Input label="Details" value={editing.value ?? ""} onChange={(e) => setEditing({ ...editing, value: e.target.value })} placeholder="e.g. Evenings after 7 pm" />
            <Select label="Source" value={editing.provenance ?? "explicit"} onChange={(e) => setEditing({ ...editing, provenance: e.target.value as Provenance })} options={[
              { value: "explicit", label: "I'm telling DANG IT." }, { value: "clinician_confirmed", label: "Confirmed by a clinician" }, { value: "physio_provided", label: "From my physiotherapist" },
              { value: "temporary", label: "Temporary (just for now)" }, { value: "unconfirmed", label: "Not sure yet" },
            ]} />
            {editing.provenance === "temporary" && <Input type="date" label="Until" value={editing.expiresOn ?? ""} onChange={(e) => setEditing({ ...editing, expiresOn: e.target.value || undefined })} />}
            <Input label="Source details (optional)" value={editing.source ?? ""} onChange={(e) => setEditing({ ...editing, source: e.target.value || undefined })} />
            {editing.domain === "health" && <Notice tone="info">Health details used for exercise filtering live in My Body & Movement and DANG Health, where they have structured fields.</Notice>}
            <div className="flex gap-2"><Button variant="primary" onClick={() => void saveFact()}>Save</Button><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
