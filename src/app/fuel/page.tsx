"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Copy, Search, Trash2 } from "lucide-react";
import { useApp } from "@/components/store";
import { fmtNum } from "@/components/derived";
import { Badge, Bar, Button, Card, Input, Notice, PageHeader, Select, Stat, Tabs, Toggle, Why, num, toast } from "@/components/ui";
import { BarChart } from "@/components/charts";
import { FOODS, screenAllergens } from "@/domain/foods";
import { ACTIVITY_MULTIPLIERS, bmrMifflin, calorieTarget, macroSplit, tdee, kcalToKj } from "@/domain/calculators";
import { addDays, currentAge, dateRange, formatDateKey } from "@/domain/time";
import type { FoodItem, MealSlot, NutritionTargets } from "@/domain/types";

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack", "drink"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function FuelPage() {
  const [tab, setTab] = useState<"log" | "targets" | "water">("log");
  return (
    <div>
      <PageHeader title="DANG Fuel" kicker="Nutrition" description="Track as much or as little as suits you. No food is good or bad here, and food never has to be earned." >
        <Link href="/fuel/plan" className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2">Meal planner & groceries</Link>
      </PageHeader>
      <Tabs label="Fuel sections" value={tab} onChange={setTab} tabs={[{ value: "log", label: "Food log" }, { value: "water", label: "Water" }, { value: "targets", label: "Targets & mode" }]} />
      {tab === "log" && <FoodLog />}
      {tab === "water" && <Water />}
      {tab === "targets" && <Targets />}
    </div>
  );
}

function energy(kcal: number | undefined, unit: "kcal" | "kJ") {
  if (kcal == null) return "—";
  return unit === "kJ" ? `${fmtNum(kcalToKj(kcal))} kJ` : `${fmtNum(kcal)} kcal`;
}

function FoodLog() {
  const { data, today, create, update, remove, profile, settings } = useApp();
  const [on, setOn] = useState(today);
  const [q, setQ] = useState("");
  const [slot, setSlot] = useState<MealSlot>("breakfast");
  const [qty, setQty] = useState("1");
  const [customOpen, setCustomOpen] = useState(false);
  const [cf, setCf] = useState({ name: "", serving: "1 serve", kcal: "", protein: "", carbs: "", fat: "", fibre: "" });
  const targets = data.nutritionTargets[0];
  const hideCal = settings.noNumbers.calories || targets?.mode === "journal" || targets?.mode === "none";
  const unit = profile.units.energy;

  const library: FoodItem[] = useMemo(() => [...data.customFoods.map((c) => ({ ...c, id: c.id }) as FoodItem), ...FOODS], [data.customFoods]);
  const results = q.trim().length > 1 ? library.filter((f) => `${f.name} ${f.brand ?? ""} ${f.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())).slice(0, 12) : [];
  const entries = data.foodEntries.filter((f) => f.on === on);
  const totals = entries.reduce((a, f) => ({ kcal: a.kcal + (f.kcal ?? 0) * f.quantity, protein: a.protein + (f.protein ?? 0) * f.quantity, carbs: a.carbs + (f.carbs ?? 0) * f.quantity, fat: a.fat + (f.fat ?? 0) * f.quantity, fibre: a.fibre + (f.fibre ?? 0) * f.quantity }), { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 });
  const week = dateRange(addDays(today, -6), today);
  const daysWithFood = week.filter((d) => data.foodEntries.some((f) => f.on === d));
  const avg = (k: "kcal" | "protein") => (daysWithFood.length ? daysWithFood.reduce((a, d) => a + data.foodEntries.filter((f) => f.on === d).reduce((x, f) => x + (f[k] ?? 0) * f.quantity, 0), 0) / daysWithFood.length : undefined);

  const addFood = async (f: FoodItem) => {
    const quantity = num(qty) ?? 1;
    await create("foodEntries", { on, at: new Date().toISOString(), slot, name: f.name, foodId: f.id, quantity, serving: f.serving, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fibre: f.fibre, verification: f.verification, source: f.source });
    toast(`${f.name} added to ${slot}`);
    setQ("");
  };

  const copyFrom = async (from: string) => {
    const src = data.foodEntries.filter((f) => f.on === from);
    if (!src.length) return toast("Nothing logged that day", "info");
    for (const { id: _i, createdAt: _c, updatedAt: _u, ...rest } of src) await create("foodEntries", { ...rest, on, at: new Date().toISOString() });
    toast(`Copied ${src.length} items`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" aria-label="Previous day" onClick={() => setOn(addDays(on, -1))}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="num min-w-36 text-center font-semibold">{on === today ? "Today" : formatDateKey(on, profile.locale)}</span>
        <Button size="sm" variant="ghost" aria-label="Next day" disabled={on >= today} onClick={() => setOn(addDays(on, 1))}><ChevronRight className="h-4 w-4" /></Button>
        <Button size="sm" variant="outline" onClick={() => copyFrom(addDays(on, -1))}><Copy className="h-4 w-4" aria-hidden /> Copy previous day</Button>
      </div>

      {!hideCal && entries.length > 0 && (
        <Card>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {targets?.mode !== "protein" && <Stat label="Energy" value={energy(totals.kcal, unit)} sub={targets?.kcal ? `of ${energy(targets.kcal, unit)}` : undefined} tone="nutrition" />}
            <Stat label="Protein" value={fmtNum(totals.protein)} unit="g" sub={targets?.protein ? `of ${targets.protein} g` : undefined} tone="strength" />
            {targets?.mode !== "protein" && <Stat label="Carbs" value={fmtNum(totals.carbs)} unit="g" sub={targets?.carbs ? `of ${targets.carbs} g` : undefined} />}
            {targets?.mode !== "protein" && <Stat label="Fat" value={fmtNum(totals.fat)} unit="g" sub={targets?.fat ? `of ${targets.fat} g` : undefined} />}
            <Stat label="Fibre" value={fmtNum(totals.fibre)} unit="g" sub={targets?.fibre ? `of ${targets.fibre} g` : undefined} tone="recovery" />
          </div>
          {targets?.protein && <div className="mt-3"><Bar value={totals.protein} max={targets.protein} color="var(--strength)" label="Protein progress" /></div>}
          <p className="mt-2 text-xs text-subtle">Totals use estimated values where food data is estimated. Exercise calories are {targets?.addExerciseCalories ? "added" : "not added"} to your budget.</p>
        </Card>
      )}

      <Card title="Add food">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
            <Input aria-label="Search foods" placeholder="Search foods (e.g. dal, eggs, wrap)" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select aria-label="Meal" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)} options={SLOTS.map((s) => ({ value: s, label: cap(s) }))} />
          <Input aria-label="Quantity (servings)" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="w-24" />
        </div>
        {results.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
            {results.map((f) => {
              const screen = screenAllergens(f, data.allergies);
              return (
                <li key={f.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{f.name}</p>
                    <p className="text-xs text-muted">
                      {f.serving} · {hideCal ? "" : `${energy(f.kcal, unit)} · `}{fmtNum(f.protein)} g protein · <span title={f.source}>{f.verification}</span>
                    </p>
                    {screen.status !== "ok" && data.allergies.length > 0 && <p className={`text-xs ${screen.status === "contains" ? "text-danger" : "text-warning"}`}>{screen.status === "contains" ? "⚠ " : "△ "}{screen.message}</p>}
                  </div>
                  <Button size="sm" variant={screen.status === "contains" ? "danger" : "secondary"} onClick={() => (screen.status === "contains" && !confirm(`${f.name} typically contains an allergen you've recorded. Add anyway?`) ? null : addFood(f))}>Add</Button>
                </li>
              );
            })}
          </ul>
        )}
        {q.trim().length > 1 && results.length === 0 && <p className="mt-2 text-sm text-muted">No match. Create a custom food below.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => setCustomOpen((o) => !o)}>{customOpen ? "Close custom food" : "+ Custom food or quick entry"}</Button>
        </div>
        {customOpen && (
          <form
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cf.name) return;
              const food = await create("customFoods", { name: cf.name, serving: cf.serving, kcal: num(cf.kcal), protein: num(cf.protein), carbs: num(cf.carbs), fat: num(cf.fat), fibre: num(cf.fibre), tags: ["custom"], allergens: [], allergenCertainty: "unknown", source: "Entered by you", verification: "user_entered" });
              await addFood({ ...food, id: food.id } as FoodItem);
              setCf({ name: "", serving: "1 serve", kcal: "", protein: "", carbs: "", fat: "", fibre: "" });
            }}
          >
            <Input label="Name" className="col-span-2" value={cf.name} onChange={(e) => setCf({ ...cf, name: e.target.value })} />
            <Input label="Serving" value={cf.serving} onChange={(e) => setCf({ ...cf, serving: e.target.value })} />
            <Input label="kcal" inputMode="decimal" value={cf.kcal} onChange={(e) => setCf({ ...cf, kcal: e.target.value })} />
            <Input label="Protein g" inputMode="decimal" value={cf.protein} onChange={(e) => setCf({ ...cf, protein: e.target.value })} />
            <Input label="Carbs g" inputMode="decimal" value={cf.carbs} onChange={(e) => setCf({ ...cf, carbs: e.target.value })} />
            <Input label="Fat g" inputMode="decimal" value={cf.fat} onChange={(e) => setCf({ ...cf, fat: e.target.value })} />
            <Input label="Fibre g" inputMode="decimal" value={cf.fibre} onChange={(e) => setCf({ ...cf, fibre: e.target.value })} />
            <Button type="submit" variant="primary" className="col-span-2 sm:col-span-4" disabled={!cf.name}>Save & add</Button>
          </form>
        )}
        <p className="mt-3 text-xs text-subtle">Barcode scanning isn't available yet. The built-in foods are typical-value estimates; takeaway items are generic, not a restaurant's official figures.</p>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {SLOTS.map((s) => {
          const list = entries.filter((e) => e.slot === s);
          return (
            <Card key={s} title={cap(s)} action={!hideCal && list.length ? <span className="num text-xs text-muted">{energy(list.reduce((a, f) => a + (f.kcal ?? 0) * f.quantity, 0), unit)}</span> : undefined}>
              {!list.length ? (
                <p className="text-sm text-subtle">Nothing logged.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{f.name}</p>
                        <p className="text-xs text-muted">{f.quantity} × {f.serving}{!hideCal && f.kcal != null ? ` · ${energy((f.kcal ?? 0) * f.quantity, unit)}` : ""}{f.protein != null ? ` · ${fmtNum((f.protein ?? 0) * f.quantity)} g protein` : ""} · {f.verification}</p>
                      </div>
                      <input aria-label={`Quantity of ${f.name}`} inputMode="decimal" defaultValue={f.quantity} onBlur={(e) => { const v = num(e.target.value); if (v && v !== f.quantity) update("foodEntries", { ...f, quantity: v }); }} className="num w-14 rounded-lg border border-line bg-surface-2 px-2 py-1 text-sm" />
                      <button type="button" aria-label={`Duplicate ${f.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={async () => { const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = f; await create("foodEntries", rest); }}><Copy className="h-4 w-4" /></button>
                      <button type="button" aria-label={`Delete ${f.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => remove("foodEntries", f.id)}><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      {!hideCal && (
        <Card title="Last 7 days">
          <p className="mb-2 text-sm text-muted">Averages over the {daysWithFood.length} day{daysWithFood.length === 1 ? "" : "s"} with food logged (days without logs aren't counted as zero).</p>
          <div className="mb-3 flex gap-6">
            <Stat label="Avg energy" value={energy(avg("kcal"), unit)} />
            <Stat label="Avg protein" value={fmtNum(avg("protein"))} unit="g" />
          </div>
          <BarChart summary={`Protein per day for the last 7 days.`} color="var(--strength)" target={targets?.protein} unit="g" bars={week.map((d) => { const l = data.foodEntries.filter((f) => f.on === d); return { label: formatDateKey(d, undefined, { weekday: "short" }), value: l.length ? Math.round(l.reduce((a, f) => a + (f.protein ?? 0) * f.quantity, 0)) : null }; })} />
        </Card>
      )}
    </div>
  );
}

function Water() {
  const { data, today, create, remove, settings, saveSettings } = useApp();
  const [ml, setMl] = useState("");
  const targets = data.nutritionTargets[0];
  const entries = data.hydration.filter((h) => h.on === today).sort((a, b) => (a.at < b.at ? 1 : -1));
  const total = entries.reduce((a, h) => a + h.ml, 0);
  const week = dateRange(addDays(today, -6), today);
  return (
    <div className="grid gap-4 md:grid-cols-2" id="water">
      <Card title="Today">
        <Stat label="Total" value={(total / 1000).toFixed(2)} unit="L" sub={targets?.waterMl ? `Target about ${(targets.waterMl / 1000).toFixed(1)}${targets.waterMlMax ? `–${(targets.waterMlMax / 1000).toFixed(1)}` : ""} L` : "No target set"} tone="hydration" />
        <div className="mt-3 flex flex-wrap gap-2">
          {settings.hydrationQuick.map((v) => (
            <Button key={v} variant="primary" onClick={() => create("hydration", { on: today, at: new Date().toISOString(), ml: v, beverage: "water" })}>+{v} ml</Button>
          ))}
        </div>
        <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); const v = num(ml); if (!v) return; await create("hydration", { on: today, at: new Date().toISOString(), ml: v, beverage: "water" }); setMl(""); }}>
          <Input aria-label="Custom amount in ml" placeholder="Custom ml" inputMode="numeric" value={ml} onChange={(e) => setMl(e.target.value)} />
          <Button type="submit">Add</Button>
        </form>
        <ul className="mt-3 divide-y divide-line text-sm">
          {entries.map((h) => (
            <li key={h.id} className="flex items-center justify-between py-1.5">
              <span className="num">{new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {h.ml} ml {h.beverage !== "water" ? `(${h.beverage})` : ""}</span>
              <button type="button" aria-label="Delete entry" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => remove("hydration", h.id)}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Last 7 days">
        <BarChart summary="Water per day for the last 7 days" color="var(--hydration)" unit="ml" target={targets?.waterMl} bars={week.map((d) => { const l = data.hydration.filter((h) => h.on === d); return { label: formatDateKey(d, undefined, { weekday: "short" }), value: l.length ? l.reduce((a, h) => a + h.ml, 0) : null }; })} />
        <div className="mt-4">
          <p className="mb-1 text-sm font-semibold">Quick-add buttons (ml)</p>
          <Input aria-label="Quick add amounts" defaultValue={settings.hydrationQuick.join(", ")} onBlur={(e) => { const v = e.target.value.split(",").map((x) => Number(x.trim())).filter((n) => n > 0 && n < 3000).slice(0, 4); if (v.length) saveSettings({ ...settings, hydrationQuick: v }); }} />
        </div>
        <p className="mt-3 text-xs text-muted">If a clinician has given you a fluid target or restriction, record it in Targets — it takes precedence over any general target.</p>
      </Card>
    </div>
  );
}

function Targets() {
  const { data, profile, today, create, update, settings } = useApp();
  const existing = data.nutritionTargets[0];
  const [t, setT] = useState<Partial<NutritionTargets>>(existing ?? { mode: "balanced", provenance: "explicit", clinicianDirected: false, addExerciseCalories: false, restrictionConcern: false });
  const latestWeight = [...data.weights].sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.kg;
  const [w, setW] = useState(latestWeight?.toString() ?? "");
  const [mult, setMult] = useState(1.2);
  const [goal, setGoal] = useState<"loss" | "gain" | "maintain">("maintain");
  const age = currentAge(profile, today);
  const canCalc = num(w) && profile.heightCm && age;
  const bmr = canCalc ? bmrMifflin(num(w)!, profile.heightCm!, age!, profile.sexForCalculations ?? "unspecified") : null;
  const maint = bmr ? tdee(bmr.value, mult) : null;
  const target = maint ? calorieTarget(maint.value, goal, { restrictionConcern: t.restrictionConcern, clinicianDirected: t.clinicianDirected, bmr: bmr?.value }) : null;

  const save = async () => {
    const rec = { mode: "balanced", provenance: "explicit", clinicianDirected: false, addExerciseCalories: false, restrictionConcern: false, ...t } as NutritionTargets;
    if (existing) await update("nutritionTargets", { ...existing, ...rec });
    else await create("nutritionTargets", rec);
    toast("Targets saved");
  };

  return (
    <div className="space-y-4">
      <Card title="How would you like to track?">
        <Select
          aria-label="Tracking mode"
          value={t.mode}
          onChange={(e) => setT({ ...t, mode: e.target.value as NutritionTargets["mode"] })}
          options={[
            { value: "full", label: "Full calories and macros" },
            { value: "protein", label: "Protein-focused" },
            { value: "structure", label: "Meal structure only (no numbers)" },
            { value: "balanced", label: "General balanced eating" },
            { value: "hydration", label: "Hydration only" },
            { value: "journal", label: "Food journal (no numbers)" },
            { value: "clinician", label: "Clinician-directed targets" },
            { value: "none", label: "No numerical tracking" },
          ]}
        />
        <div className="mt-3">
          <Toggle label="Restrictive eating is a concern for me" description="Calorie deficits and weight-loss targets will be switched off. Support from a GP, dietitian or psychologist can help." checked={!!t.restrictionConcern} onChange={(v) => setT({ ...t, restrictionConcern: v, kcal: v && goal === "loss" ? undefined : t.kcal })} />
          <Toggle label="My targets come from a clinician" description="Your clinician's numbers take precedence over any estimate." checked={!!t.clinicianDirected} onChange={(v) => setT({ ...t, clinicianDirected: v, provenance: v ? "clinician_confirmed" : "explicit" })} />
          <Toggle label="Add exercise calories to my budget" description="Off by default. Activity calorie estimates are often inaccurate." checked={!!t.addExerciseCalories} onChange={(v) => setT({ ...t, addExerciseCalories: v })} />
        </div>
      </Card>

      {!t.clinicianDirected && !["structure", "journal", "none", "hydration"].includes(t.mode ?? "") && (
        <Card title="Estimate with Mifflin–St Jeor (optional)">
          {!profile.heightCm || !age ? (
            <Notice tone="info">Add your height and age in Settings to use the estimator. You can also enter targets directly below.</Notice>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input label="Weight for estimate (kg)" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />
                <Select label="Activity" value={String(mult)} onChange={(e) => setMult(Number(e.target.value))} options={ACTIVITY_MULTIPLIERS.map((m) => ({ value: String(m.value), label: `${m.label} (×${m.value})` }))} />
                <Select label="Direction" value={goal} onChange={(e) => setGoal(e.target.value as typeof goal)} options={[{ value: "maintain", label: "Maintain" }, { value: "loss", label: "Gradual fat loss" }, { value: "gain", label: "Gradual gain" }]} />
              </div>
              {bmr && maint && (
                <div className="rounded-2xl bg-surface-2 p-4 text-sm">
                  <p>Estimated resting energy: <strong className="num">{fmtNum(bmr.value)} kcal</strong></p>
                  <p>Estimated maintenance: <strong className="num">{fmtNum(maint.value)} kcal</strong></p>
                  <p>Suggested target: <strong className="num">{target?.value ? `${fmtNum(target.value)} kcal` : "Not calculated"}</strong></p>
                  <Why title="Formula & assumptions" reasons={[bmr.formula, maint.formula, target?.formula ?? "", ...bmr.limitations, ...(target?.limitations ?? [])].filter(Boolean)} />
                  {target?.value && (
                    <Button size="sm" className="mt-2" onClick={() => { const m = macroSplit(target.value!, t.protein ?? Math.round((num(w) ?? 70) * 1.2)); setT({ ...t, kcal: target.value!, carbs: m.carbs, fat: m.fat, protein: t.protein ?? m.protein, basis: `Mifflin–St Jeor, ×${mult}, ${goal}, ${today}` }); }}>
                      Use this estimate
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">Targets are not lowered automatically after short-term weight changes. Thyroid function, medications and other factors can affect real needs.</p>
        </Card>
      )}

      <Card title="Your targets">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {!["protein", "structure", "journal", "none", "hydration"].includes(t.mode ?? "") && <Input label="Energy (kcal)" inputMode="numeric" value={t.kcal ?? ""} onChange={(e) => setT({ ...t, kcal: num(e.target.value) })} disabled={t.restrictionConcern && goal === "loss"} />}
          {!["structure", "journal", "none", "hydration"].includes(t.mode ?? "") && <Input label="Protein (g)" inputMode="numeric" value={t.protein ?? ""} onChange={(e) => setT({ ...t, protein: num(e.target.value) })} />}
          {["full", "clinician", "balanced"].includes(t.mode ?? "") && (
            <>
              <Input label="Carbs (g)" inputMode="numeric" value={t.carbs ?? ""} onChange={(e) => setT({ ...t, carbs: num(e.target.value) })} />
              <Input label="Fat (g)" inputMode="numeric" value={t.fat ?? ""} onChange={(e) => setT({ ...t, fat: num(e.target.value) })} />
              <Input label="Fibre (g)" inputMode="numeric" value={t.fibre ?? ""} onChange={(e) => setT({ ...t, fibre: num(e.target.value) })} hint="Increase gradually as tolerated." />
            </>
          )}
          <Input label="Water (ml)" inputMode="numeric" value={t.waterMl ?? ""} onChange={(e) => setT({ ...t, waterMl: num(e.target.value) })} />
          <Input label="Water upper (ml, optional)" inputMode="numeric" value={t.waterMlMax ?? ""} onChange={(e) => setT({ ...t, waterMlMax: num(e.target.value) })} />
        </div>
        {t.basis && <p className="mt-2 text-xs text-muted">Basis: {t.basis}</p>}
        {t.mode === "full" && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold">Meal allocation (optional)</summary>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(["breakfast", "lunch", "snack", "dinner", "flexible"] as const).map((s) => (
                <Input key={s} label={cap(s)} inputMode="numeric" value={t.slotAllocation?.[s] ?? ""} onChange={(e) => setT({ ...t, slotAllocation: { ...t.slotAllocation, [s]: num(e.target.value) } })} />
              ))}
            </div>
            {t.slotAllocation && <p className="mt-1 text-xs text-muted">Allocated: {fmtNum(Object.values(t.slotAllocation).reduce<number>((a, b) => a + (b ?? 0), 0))} kcal</p>}
          </details>
        )}
        <div className="mt-4 flex items-center gap-3">
          <Button variant="primary" onClick={save}>Save targets</Button>
          {existing && <Badge>{existing.provenance === "clinician_confirmed" ? "Clinician-directed" : existing.provenance === "user_confirmed" ? "Confirmed by you" : "Set by you"}</Badge>}
          {settings.noNumbers.calories && <Badge tone="info">Calorie numbers hidden on screens</Badge>}
        </div>
      </Card>
    </div>
  );
}
