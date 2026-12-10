"use client";
import { useState } from "react";
import { useApp, uid } from "@/components/store";
import { Badge, Bar, Button, Card, Empty, Input, Modal, PageHeader, Select, Textarea, toast } from "@/components/ui";
import { formatDateKey } from "@/domain/time";
import type { Goal, GoalCategory } from "@/domain/types";

const CATS: GoalCategory[] = ["energy", "strength", "mobility", "sleep", "wellbeing", "confidence", "movement", "nutrition", "hydration", "weight", "measurements", "endurance", "balance", "medical", "rehab", "custom"];

export default function GoalsPage() {
  const { data, create, update, remove, profile, today } = useApp();
  const [g, setG] = useState<Partial<Goal> | null>(null);
  const [ms, setMs] = useState({ label: "", target: "" });
  const groups: Goal["status"][] = ["active", "paused", "achieved", "archived"];
  const latestWeight = [...data.weights].sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.kg;
  const save = async () => {
    if (!g?.title) return;
    const rec = { priority: 3, status: "active", milestones: [], ...g } as Goal;
    if (g.id) await update("goals", rec);
    else await create("goals", rec);
    setG(null);
    toast("Goal saved");
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Goals & milestones" kicker="Your version of better" description="Numbers are optional. Target dates are optional. Change, pause or archive goals whenever life changes.">
        <Button variant="primary" onClick={() => setG({ title: "", category: "energy", priority: 2, status: "active", milestones: [] })}>New goal</Button>
      </PageHeader>
      {!data.goals.length && <Empty title="No goals yet">What would meaningful progress look like for you?</Empty>}
      {groups.map((st) => {
        const list = data.goals.filter((x) => x.status === st).sort((a, b) => a.priority - b.priority);
        if (!list.length) return null;
        return (
          <section key={st}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{st}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {list.map((x) => {
                const current = x.category === "weight" ? latestWeight : undefined;
                const pct = x.numeric?.start != null && x.numeric.target != null && current != null ? Math.max(0, Math.min(1, (x.numeric.start - current) / (x.numeric.start - x.numeric.target))) : undefined;
                return (
                  <Card key={x.id} title={x.title} action={<Badge>Priority {x.priority}</Badge>}>
                    <p className="text-xs text-muted">{x.category}{x.targetDate ? ` · by ${formatDateKey(x.targetDate, profile.locale)} (optional)` : ""}</p>
                    {x.why && <p className="mt-1 text-sm">Why: {x.why}</p>}
                    {x.numeric && <p className="mt-1 text-sm">{x.numeric.start ?? "?"} → {x.numeric.target ?? "?"} {x.numeric.unit}</p>}
                    {pct != null && <div className="mt-2"><Bar value={pct * 100} max={100} label={`${x.title} progress`} /></div>}
                    {x.milestones.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm">
                        {x.milestones.map((m) => (
                          <li key={m.id} className="flex items-center gap-2">
                            <input type="checkbox" aria-label={`Milestone ${m.label} achieved`} checked={!!m.achievedOn} onChange={() => update("goals", { ...x, milestones: x.milestones.map((y) => (y.id === m.id ? { ...y, achievedOn: y.achievedOn ? undefined : today } : y)) })} />
                            <span className={m.achievedOn ? "text-muted line-through" : ""}>{m.label}{m.target != null ? ` (${m.target} ${x.numeric?.unit ?? ""})` : ""}</span>
                            {m.note && <span className="text-xs text-muted">— {m.note}</span>}
                            {m.achievedOn && <Badge tone="success">{m.achievedOn}</Badge>}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setG(x)}>Edit</Button>
                      {st === "active" && <Button size="sm" variant="ghost" onClick={() => update("goals", { ...x, status: "paused" })}>Pause</Button>}
                      {st === "paused" && <Button size="sm" variant="ghost" onClick={() => update("goals", { ...x, status: "active" })}>Resume</Button>}
                      {st !== "achieved" && <Button size="sm" variant="ghost" onClick={() => update("goals", { ...x, status: "achieved" })}>Mark achieved</Button>}
                      {st !== "archived" && <Button size="sm" variant="ghost" onClick={() => update("goals", { ...x, status: "archived" })}>Archive</Button>}
                      {st === "archived" && <Button size="sm" variant="ghost" onClick={() => confirm("Delete this goal permanently?") && remove("goals", x.id)}>Delete</Button>}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}
      <Modal open={!!g} onClose={() => setG(null)} title={g?.id ? "Edit goal" : "New goal"}>
        {g && (
          <div className="space-y-3">
            <Input label="Goal" value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Select label="Category" value={g.category} onChange={(e) => setG({ ...g, category: e.target.value as GoalCategory })} options={CATS.map((c) => ({ value: c, label: c }))} />
              <Select label="Priority" value={String(g.priority)} onChange={(e) => setG({ ...g, priority: Number(e.target.value) })} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 1 ? "1 (highest)" : String(n) }))} />
            </div>
            <Textarea label="Why it matters (optional)" rows={2} value={g.why ?? ""} onChange={(e) => setG({ ...g, why: e.target.value })} />
            <details open={!!g.numeric}>
              <summary className="cursor-pointer text-sm font-semibold">Numeric target (optional)</summary>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Input label="Unit" value={g.numeric?.unit ?? ""} onChange={(e) => setG({ ...g, numeric: { direction: "decrease", ...g.numeric, unit: e.target.value } })} />
                <Input label="Start" inputMode="decimal" value={g.numeric?.start ?? ""} onChange={(e) => setG({ ...g, numeric: { unit: "", direction: "decrease", ...g.numeric, start: e.target.value === "" ? undefined : Number(e.target.value) } })} />
                <Input label="Target" inputMode="decimal" value={g.numeric?.target ?? ""} onChange={(e) => setG({ ...g, numeric: { unit: "", direction: "decrease", ...g.numeric, target: e.target.value === "" ? undefined : Number(e.target.value) } })} />
                <Select label="Direction" value={g.numeric?.direction ?? "decrease"} onChange={(e) => setG({ ...g, numeric: { unit: "", ...g.numeric, direction: e.target.value as "decrease" } })} options={[{ value: "decrease", label: "Decrease" }, { value: "increase", label: "Increase" }, { value: "maintain", label: "Maintain" }]} />
              </div>
              {g.numeric && <Button size="sm" variant="ghost" className="mt-1" onClick={() => setG({ ...g, numeric: undefined })}>Remove numeric target</Button>}
            </details>
            <Input type="date" label="Target date (optional — no pressure)" value={g.targetDate ?? ""} onChange={(e) => setG({ ...g, targetDate: e.target.value || undefined })} />
            <div>
              <p className="mb-1 text-sm font-semibold">Milestones</p>
              <ul className="mb-2 text-sm">{(g.milestones ?? []).map((m) => <li key={m.id} className="flex justify-between py-0.5"><span>{m.label}{m.target != null ? ` (${m.target})` : ""}</span><button type="button" className="text-xs underline" onClick={() => setG({ ...g, milestones: g.milestones!.filter((y) => y.id !== m.id) })}>remove</button></li>)}</ul>
              <div className="flex gap-2">
                <Input aria-label="Milestone label" placeholder="Milestone" value={ms.label} onChange={(e) => setMs({ ...ms, label: e.target.value })} />
                <Input aria-label="Milestone target" placeholder="Target (opt.)" className="w-28" value={ms.target} onChange={(e) => setMs({ ...ms, target: e.target.value })} />
                <Button onClick={() => { if (!ms.label) return; setG({ ...g, milestones: [...(g.milestones ?? []), { id: uid(), label: ms.label, target: ms.target ? Number(ms.target) : undefined }] }); setMs({ label: "", target: "" }); }}>Add</Button>
              </div>
            </div>
            <Button variant="primary" onClick={save}>Save goal</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
