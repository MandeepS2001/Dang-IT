"use client";
import { useEffect, useMemo, useState } from "react";
import { Heart, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Empty, Input, Modal, Notice, PageHeader, Select, Stat, Tabs, Textarea, Toggle, Why, num, toast } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { sanitiseImage } from "@/components/photo";
import { dailyMeans, projectWeeks, rollingAverage, weightSummary } from "@/domain/analytics";
import { bmi, bmiBand, kgToLb, lbToKg, waistToHeight, waistToHip } from "@/domain/calculators";
import { addDays, formatDateKey } from "@/domain/time";
import type { PhotoRecord } from "@/domain/types";

const SITES = ["Waist (belly button)", "Natural waist", "Chest", "Hips", "Glutes", "Left thigh", "Right thigh", "Left calf", "Right calf", "Left upper arm", "Right upper arm", "Neck", "Shoulders", "Body fat %", "Lean mass"];
const SITE_HELP: Record<string, string> = {
  "Waist (belly button)": "Tape level with the belly button, relaxed, after breathing out.",
  "Natural waist": "Narrowest point between ribs and hips.",
  Chest: "Around the fullest part, arms relaxed.",
  Hips: "Around the widest part of the hips.",
  Glutes: "Around the fullest part of the buttocks.",
  "Left thigh": "Around the thigh just below the buttock crease.",
  "Right thigh": "Around the thigh just below the buttock crease.",
  Neck: "Just below the Adam's apple / mid-neck.",
  "Body fat %": "Only enter from an identified source (e.g. DEXA scan) and note it.",
  "Lean mass": "Only enter from an identified source and note it.",
};

export default function ProgressPage() {
  const { settings } = useApp();
  const [tab, setTab] = useState<"weight" | "measurements" | "photos" | "victories">(settings.features.weight ? "weight" : "victories");
  return (
    <div>
      <PageHeader title="Progress" kicker="DANG Progress" description="Progress looks different on everyone. You are more than a number." />
      <Tabs label="Progress sections" value={tab} onChange={setTab} tabs={[{ value: "weight", label: "Weight" }, { value: "measurements", label: "Measurements" }, { value: "photos", label: "Photos" }, { value: "victories", label: "Victories" }]} />
      {tab === "weight" && <Weight />}
      {tab === "measurements" && <Measurements />}
      {tab === "photos" && <Photos />}
      {tab === "victories" && <Victories />}
    </div>
  );
}

function Weight() {
  const { data, create, remove, update, profile, settings, saveSettings, today } = useApp();
  const unit = profile.units.weight;
  const [val, setVal] = useState("");
  const [on, setOn] = useState(today);
  const [conditions, setConditions] = useState<"morning_fasted" | "morning" | "evening" | "other">("morning");
  const [range, setRange] = useState(90);
  if (!settings.features.weight) {
    return (
      <Empty title="Weight tracking is off" action={<Button onClick={() => saveSettings({ ...settings, features: { ...settings.features, weight: true } })}>Turn on weight tracking</Button>}>
        That&apos;s completely fine. Turn it on only if it&apos;s useful to you.
      </Empty>
    );
  }
  const hide = settings.noNumbers.weight;
  const pts = data.weights.map((w) => ({ on: w.on, value: w.kg }));
  const s = weightSummary(pts, today);
  const show = (kg?: number) => (kg == null ? "—" : unit === "lb" ? `${kgToLb(kg)}` : `${kg}`);
  const daily = dailyMeans(pts).filter((p) => range === 0 || p.on > addDays(today, -range));
  const avg7 = rollingAverage(dailyMeans(pts), 7).filter((p) => range === 0 || p.on > addDays(today, -range));
  const weightGoal = data.goals.find((g) => g.category === "weight" && g.status === "active");
  const nextMilestone = weightGoal?.milestones.filter((m) => !m.achievedOn && m.target != null).sort((a, b) => (weightGoal.numeric?.direction === "increase" ? a.target! - b.target! : b.target! - a.target!))[0];
  const projection = settings.features.projection && s.current && weightGoal?.numeric?.target ? projectWeeks(s.current, weightGoal.numeric.target, 0.4, 0.7) : null;

  return (
    <div className="space-y-4">
      <Card title="Log weight">
        <form
          className="grid gap-2 sm:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const v = num(val);
            if (!v || v < 20 || v > 400 * (unit === "lb" ? 2.2 : 1)) return toast("Enter a realistic weight", "danger");
            const kg = unit === "lb" ? lbToKg(v) : v;
            await create("weights", { at: new Date().toISOString(), on, kg, conditions, source: "manual" });
            setVal("");
            toast("Saved. Daily fluctuations are normal.");
          }}
        >
          <Input label={`Weight (${unit})`} inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} />
          <Input type="date" label="Date" max={today} value={on} onChange={(e) => setOn(e.target.value)} />
          <Select label="Conditions" value={conditions} onChange={(e) => setConditions(e.target.value as typeof conditions)} options={[{ value: "morning_fasted", label: "Morning, before food" }, { value: "morning", label: "Morning" }, { value: "evening", label: "Evening" }, { value: "other", label: "Other" }]} />
          <Button type="submit" variant="primary" className="self-end">Save</Button>
        </form>
      </Card>

      {!s.entries ? (
        <Empty title="No weight entries yet">Your first entry becomes your starting point. You can choose any date for it.</Empty>
      ) : hide ? (
        <Card><p className="text-sm text-muted">Weight numbers are hidden (No-numbers mode). Entries are still saved. Change this in Settings.</p></Card>
      ) : (
        <>
          <Card>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Current" value={show(s.current)} unit={unit} />
              <Stat label="7-day average" value={show(s.avg7)} unit={unit} />
              <Stat label="Change from start" value={s.change == null ? "—" : `${s.change > 0 ? "+" : ""}${show(Math.abs(s.change)) === "—" ? "—" : (unit === "lb" ? kgToLb(s.change) : s.change)}`} unit={unit} sub={s.changePct != null ? `${s.changePct}%` : undefined} />
              <Stat label="Weekly trend" value={s.weeklyRate == null ? "Not enough data" : `${s.weeklyRate > 0 ? "+" : ""}${unit === "lb" ? kgToLb(s.weeklyRate) : s.weeklyRate}`} unit={s.weeklyRate == null ? undefined : `${unit}/wk`} sub={s.rateBasisDays ? `from ${s.rateBasisDays} days in last 4 weeks` : undefined} />
              <Stat label="Start" value={show(s.start)} unit={unit} />
              <Stat label="Lowest" value={show(s.lowest)} unit={unit} />
              <Stat label="Highest" value={show(s.highest)} unit={unit} />
              <Stat label="30-day average" value={show(s.avg30)} unit={unit} />
            </div>
            {settings.features.bmi && !settings.noNumbers.bmi && profile.heightCm && s.current && (
              <p className="mt-3 text-sm">BMI {bmi(s.current, profile.heightCm).value} ({bmiBand(bmi(s.current, profile.heightCm).value!)}) <span className="text-xs text-muted">— a population screening ratio, not a measure of your health or body composition.</span></p>
            )}
            {nextMilestone && s.current && <p className="mt-2 text-sm">Next milestone: <strong>{nextMilestone.label}</strong> ({show(Math.abs(s.current - nextMilestone.target!))} {unit} away)</p>}
          </Card>
          <Card title="Trend" action={<Select aria-label="Range" value={String(range)} onChange={(e) => setRange(Number(e.target.value))} options={[{ value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "180", label: "6 months" }, { value: "365", label: "1 year" }, { value: "0", label: "All time" }]} />}>
            <LineChart
              unit={unit}
              summary={`${daily.length} daily weights. The smoothed 7-day average is the more reliable signal than any single day.`}
              goal={weightGoal?.numeric?.target ? { value: unit === "lb" ? kgToLb(weightGoal.numeric.target) : weightGoal.numeric.target, label: "Goal" } : undefined}
              markers={(weightGoal?.milestones ?? []).filter((m) => m.target).map((m) => ({ value: unit === "lb" ? kgToLb(m.target!) : m.target!, label: m.label }))}
              series={[
                { label: "Daily", color: "var(--subtle)", dots: true, points: daily.map((p) => ({ on: p.on, value: unit === "lb" ? kgToLb(p.value) : p.value })) },
                { label: "7-day average", color: "var(--brand)", points: avg7.map((p) => ({ on: p.on, value: unit === "lb" ? kgToLb(p.value) : p.value })) },
              ]}
            />
          </Card>
          <Card title="Optional projection">
            <Toggle label="Show an illustrative time range to my goal" description="Off by default. Based on an illustrative 0.4–0.7 kg/week — not a prediction or guarantee." checked={settings.features.projection} onChange={(v) => saveSettings({ ...settings, features: { ...settings.features, projection: v } })} />
            {projection && <p className="mt-2 text-sm">At 0.4–0.7 kg/week, reaching {show(weightGoal!.numeric!.target)} {unit} would take roughly <strong>{projection.fastWeeks}–{projection.slowWeeks} weeks</strong>. Real progress is rarely linear; plateaus are normal.</p>}
            {settings.features.projection && !weightGoal?.numeric?.target && <p className="mt-2 text-sm text-muted">Set a numeric weight goal in Goals to see a range.</p>}
          </Card>
        </>
      )}

      {s.entries > 0 && (
        <Card title="Entries">
          <ul className="max-h-80 divide-y divide-line overflow-auto text-sm">
            {[...data.weights].sort((a, b) => (a.at < b.at ? 1 : -1)).map((w) => (
              <li key={w.id} className="flex items-center gap-2 py-1.5">
                <span className="flex-1">{formatDateKey(w.on, profile.locale)} · {hide ? "•••" : `${show(w.kg)} ${unit}`} {w.conditions ? <span className="text-xs text-muted">({w.conditions.replace("_", " ")})</span> : null}{w.source === "baseline" && <Badge className="ml-2">Baseline</Badge>}</span>
                <input aria-label="Edit weight" defaultValue={show(w.kg)} inputMode="decimal" className="num w-20 rounded-lg border border-line bg-surface-2 px-2 py-1" onBlur={(e) => { const v = num(e.target.value); if (v && v !== Number(show(w.kg))) update("weights", { ...w, kg: unit === "lb" ? lbToKg(v) : v }); }} />
                <button type="button" aria-label="Delete entry" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => confirm("Delete this entry?") && remove("weights", w.id)}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Measurements() {
  const { data, create, remove, profile, today } = useApp();
  const [site, setSite] = useState(SITES[0]);
  const [val, setVal] = useState("");
  const [source, setSource] = useState("");
  const [on, setOn] = useState(today);
  const sites = Array.from(new Set(data.measurements.map((m) => m.site)));
  const [chart, setChart] = useState(sites[0] ?? SITES[0]);
  const latest = (s: string) => [...data.measurements].filter((m) => m.site === s).sort((a, b) => (a.on < b.on ? 1 : -1))[0];
  const waist = latest("Waist (belly button)") ?? latest("Natural waist");
  const hips = latest("Hips");
  const unit = site === "Body fat %" ? "%" : site === "Lean mass" ? "kg" : "cm";
  return (
    <div className="space-y-4">
      <Card title="Record a measurement">
        <form className="grid gap-2 sm:grid-cols-5" onSubmit={async (e) => { e.preventDefault(); const v = num(val); if (!v) return; if ((unit !== "cm") && !source) return toast("Please note the source for this value", "danger"); await create("measurements", { on, site, value: v, unit, source: source || undefined }); setVal(""); toast("Saved"); }}>
          <Select label="Site" className="sm:col-span-2" value={site} onChange={(e) => setSite(e.target.value)} options={[...SITES, ...sites.filter((s) => !SITES.includes(s))].map((s) => ({ value: s, label: s }))} />
          <Input label={`Value (${unit})`} inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} />
          <Input type="date" label="Date" max={today} value={on} onChange={(e) => setOn(e.target.value)} />
          <Button type="submit" variant="primary" className="self-end">Save</Button>
          {unit !== "cm" && <Input label="Source (required)" className="sm:col-span-5" placeholder="e.g. DEXA scan at clinic" value={source} onChange={(e) => setSource(e.target.value)} />}
        </form>
        {SITE_HELP[site] && <p className="mt-2 text-sm text-muted">How: {SITE_HELP[site]}</p>}
        <p className="mt-1 text-xs text-subtle">Measure at a similar time of day, on bare skin, tape snug but not compressing. DANG IT. never estimates body fat from photos.</p>
      </Card>
      {!sites.length ? <Empty title="No measurements yet">Measurements can show change that the scale doesn&apos;t.</Empty> : (
        <>
          <Card title="Latest">
            <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              {sites.map((s) => { const l = latest(s); const first = [...data.measurements].filter((m) => m.site === s).sort((a, b) => (a.on < b.on ? -1 : 1))[0]; return <li key={s} className="rounded-xl bg-surface-2 p-2"><p className="text-xs text-muted">{s}</p><p className="num font-semibold">{l.value} {l.unit}</p>{first.id !== l.id && <p className="text-xs text-muted">{l.value - first.value > 0 ? "+" : ""}{Math.round((l.value - first.value) * 10) / 10} since {formatDateKey(first.on, profile.locale)}</p>}</li>; })}
            </ul>
            {waist && profile.heightCm && <p className="mt-3 text-sm">Waist-to-height ratio: <strong>{waistToHeight(waist.value, profile.heightCm).value}</strong> <Why title="About this ratio" reasons={waistToHeight(waist.value, profile.heightCm).limitations} /></p>}
            {waist && hips && <p className="text-sm">Waist-to-hip ratio: <strong>{waistToHip(waist.value, hips.value).value}</strong></p>}
          </Card>
          <Card title="Chart" action={<Select aria-label="Measurement" value={chart} onChange={(e) => setChart(e.target.value)} options={sites.map((s) => ({ value: s, label: s }))} />}>
            <LineChart unit={latest(chart)?.unit ?? "cm"} summary={`${chart} over time`} series={[{ label: chart, color: "var(--wellbeing)", dots: true, points: data.measurements.filter((m) => m.site === chart).map((m) => ({ on: m.on, value: m.value })).sort((a, b) => (a.on < b.on ? -1 : 1)) }]} />
            <ul className="mt-2 text-sm">{data.measurements.filter((m) => m.site === chart).sort((a, b) => (a.on < b.on ? 1 : -1)).map((m) => <li key={m.id} className="flex justify-between py-1"><span>{formatDateKey(m.on, profile.locale)}: {m.value} {m.unit}{m.source ? ` (${m.source})` : ""}</span><button type="button" className="text-xs text-muted underline" onClick={() => remove("measurements", m.id)}>Delete</button></li>)}</ul>
          </Card>
        </>
      )}
    </div>
  );
}

function usePhotoUrl(id: string | undefined) {
  const { repo } = useApp();
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    let live = true;
    if (id && repo) repo.getBlob(id).then((b) => { if (b && live) { u = URL.createObjectURL(b); setUrl(u); } });
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [id, repo]);
  return url;
}

function Thumb({ p, blur, onClick }: { p: PhotoRecord; blur: boolean; onClick: () => void }) {
  const url = usePhotoUrl(p.id);
  return (
    <button type="button" onClick={onClick} className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface-2" aria-label={`${p.category} photo from ${p.on}`}>
      {url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt="" className={`h-full w-full object-cover transition ${blur ? "blur-xl group-hover:blur-none group-focus-visible:blur-none" : ""}`} />}
      <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">{p.on} · {p.category}</span>
      {p.favourite && <Heart className="absolute right-2 top-2 h-4 w-4 fill-current text-white" aria-label="Favourite" />}
    </button>
  );
}

function Photos() {
  const { data, create, update, remove, repo, settings, saveSettings, today } = useApp();
  const [cat, setCat] = useState<PhotoRecord["category"]>("front");
  const [filter, setFilter] = useState<string>("all");
  const [view, setView] = useState<PhotoRecord | null>(null);
  const [compare, setCompare] = useState<[string, string] | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useMemo(() => [...data.photos].filter((p) => filter === "all" || p.category === filter || (filter === "fav" && p.favourite)).sort((a, b) => (a.on < b.on ? 1 : -1)), [data.photos, filter]);
  const viewUrl = usePhotoUrl(view?.id);
  if (!settings.features.photos) {
    return (
      <Empty title="Progress photos are off" action={<Button onClick={() => saveSettings({ ...settings, features: { ...settings.features, photos: true } })}>Turn on private photos</Button>}>
        Photos are optional. When on, they stay in this device&apos;s private storage, are never analysed, and are never sent to AI services.
      </Empty>
    );
  }
  return (
    <div className="space-y-4">
      <Notice tone="info" title="Private by design">Photos are re-encoded on your device to remove location and camera metadata, stored only in this device profile&apos;s local database, excluded from the offline cache, and never analysed or shared. They&apos;re included in exports only if you choose.</Notice>
      <Card title="Add a photo">
        <div className="flex flex-wrap items-end gap-2">
          <Select label="Category" value={cat} onChange={(e) => setCat(e.target.value as PhotoRecord["category"])} options={["front", "side", "back", "face", "gym", "clothing", "wrist", "custom"].map((c) => ({ value: c, label: c }))} />
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-fg">
            {busy ? "Processing…" : "Choose image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f || !repo) return;
                setBusy(true);
                try {
                  const { blob, width, height } = await sanitiseImage(f);
                  const rec = await create("photos", { on: today, category: cat, favourite: false, mime: blob.type, bytes: blob.size, width, height });
                  await repo.putBlob(rec.id, blob);
                  toast("Photo saved privately");
                } catch (err) {
                  toast((err as Error).message, "danger");
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <Toggle label="Blur thumbnails" checked={settings.blurPhotos} onChange={(v) => saveSettings({ ...settings, blurPhotos: v })} />
        </div>
        {cat === "wrist" && <p className="mt-2 text-xs text-muted">Injury photos are for your own records and to show your clinician. DANG IT. does not interpret or diagnose from them.</p>}
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} options={[{ value: "all", label: "All" }, { value: "fav", label: "Favourites" }, ...["front", "side", "back", "face", "gym", "clothing", "wrist", "custom"].map((c) => ({ value: c, label: c }))]} />
        {list.length >= 2 && <Button size="sm" variant="outline" onClick={() => setCompare([list[list.length - 1].id, list[0].id])}>Compare oldest & newest</Button>}
      </div>
      {!list.length ? <Empty title="No photos">Nothing here yet.</Empty> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {list.map((p) => <Thumb key={p.id} p={p} blur={settings.blurPhotos} onClick={() => setView(p)} />)}
        </div>
      )}
      <Modal open={!!view} onClose={() => setView(null)} title={view ? `${view.category} · ${view.on}` : ""} wide>
        {view && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {viewUrl && <img src={viewUrl} alt={`${view.category} progress photo from ${view.on}`} className="max-h-[70vh] w-full rounded-2xl object-contain" />}
            <Textarea aria-label="Notes" rows={2} defaultValue={view.notes} placeholder="Notes (optional)" onBlur={(e) => update("photos", { ...view, notes: e.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={async () => { const u = await update("photos", { ...view, favourite: !view.favourite }); setView(u); }}>{view.favourite ? "Unfavourite" : "Favourite"}</Button>
              <Select aria-label="Compare with" value="" onChange={(e) => { if (e.target.value) { setCompare([e.target.value, view.id]); setView(null); } }} options={[{ value: "", label: "Compare with…" }, ...data.photos.filter((p) => p.id !== view.id).map((p) => ({ value: p.id, label: `${p.on} · ${p.category}` }))]} />
              <Button size="sm" variant="danger" onClick={async () => { if (confirm("Delete this photo permanently from this device?")) { await remove("photos", view.id); setView(null); } }}>Delete</Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!compare} onClose={() => setCompare(null)} title="Compare" wide>
        {compare && <CompareView a={compare[0]} b={compare[1]} />}
      </Modal>
    </div>
  );
}

function CompareView({ a, b }: { a: string; b: string }) {
  const { data } = useApp();
  const ua = usePhotoUrl(a);
  const ub = usePhotoUrl(b);
  const [pos, setPos] = useState(50);
  const pa = data.photos.find((p) => p.id === a);
  const pb = data.photos.find((p) => p.id === b);
  return (
    <div>
      <div className="relative mx-auto aspect-[3/4] max-h-[65vh] overflow-hidden rounded-2xl bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ub && <img src={ub} alt={`Photo from ${pb?.on}`} className="absolute inset-0 h-full w-full object-contain" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ua && <img src={ua} alt={`Photo from ${pa?.on}`} className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
        <div className="absolute inset-y-0 w-0.5 bg-brand" style={{ left: `${pos}%` }} aria-hidden />
      </div>
      <label className="mt-3 block text-sm">
        <span className="sr-only">Comparison slider</span>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="w-full" />
      </label>
      <p className="mt-1 flex justify-between text-xs text-muted"><span>{pa?.on}</span><span>{pb?.on}</span></p>
    </div>
  );
}

const VICTORY_IDEAS = ["I woke up feeling rested", "I felt more confident", "I moved more comfortably", "My clothes feel more comfortable", "I went to bed earlier", "I listened to my body and rested", "I prepared a meal", "I walked further", "I had more energy for the people I care about", "I experienced less discomfort"];

function Victories() {
  const { data, create, remove, profile, today } = useApp();
  const [text, setText] = useState("");
  const [reflection, setReflection] = useState("");
  const list = [...data.victories].sort((a, b) => (a.on < b.on ? 1 : -1));
  return (
    <div className="space-y-4">
      <Card title="Record a non-scale victory">
        <div className="mb-2 flex flex-wrap gap-2">{VICTORY_IDEAS.map((v) => <button key={v} type="button" className="rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-2" onClick={() => setText(v)}>{v}</button>)}</div>
        <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await create("victories", { on: today, text: text.trim(), reflection: reflection || undefined }); setText(""); setReflection(""); toast("Victory recorded"); }}>
          <Input aria-label="Victory" placeholder="What went well?" value={text} onChange={(e) => setText(e.target.value)} />
          <Textarea aria-label="Reflection (optional)" rows={2} placeholder="Reflection (optional)" value={reflection} onChange={(e) => setReflection(e.target.value)} />
          <Button type="submit" variant="primary">Save</Button>
        </form>
      </Card>
      {!list.length ? <Empty title="Your victories will live here">Small victories build extraordinary lives.</Empty> : (
        <ol className="relative space-y-3 border-l border-line pl-4">
          {list.map((v) => (
            <li key={v.id}>
              <p className="text-xs text-muted">{formatDateKey(v.on, profile.locale)}</p>
              <p className="font-medium">{v.text}</p>
              {v.reflection && <p className="text-sm text-muted">{v.reflection}</p>}
              <button type="button" className="text-xs text-subtle underline" onClick={() => remove("victories", v.id)}>Remove</button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
