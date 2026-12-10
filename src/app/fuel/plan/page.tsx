"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useApp, uid } from "@/components/store";
import { Badge, Button, Card, Chip, Empty, Input, Notice, PageHeader, Select, Stat, Tabs, Toggle, num, toast } from "@/components/ui";
import { FOOD_BY_ID, GROCERY_CATEGORIES, MEAL_TEMPLATES, filterTemplates, groceryCategoryFor, templateAllergyScreen, templateNutrients, type MealFilter, type MealTemplate } from "@/domain/foods";
import { safetyInfo } from "@/domain/safety";
import { addDays, dateRange, formatDateKey, startOfWeek } from "@/domain/time";
import type { Expense, MealPlan, MealSlot } from "@/domain/types";

const SLOTS: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

export default function PlanPage() {
  const [tab, setTab] = useState<"plan" | "ideas" | "road" | "grocery" | "budget">("plan");
  return (
    <div>
      <PageHeader title="Meal planner & groceries" kicker="DANG Fuel" description="Plan around the food you actually enjoy, your budget, and what kitchen (if any) you have today." />
      <Tabs label="Planner sections" value={tab} onChange={setTab} tabs={[{ value: "plan", label: "Week plan" }, { value: "ideas", label: "Meal ideas" }, { value: "road", label: "On the Road" }, { value: "grocery", label: "Groceries & pantry" }, { value: "budget", label: "Food budget" }]} />
      {tab === "plan" && <WeekPlan />}
      {tab === "ideas" && <Ideas />}
      {tab === "road" && <OnTheRoad />}
      {tab === "grocery" && <Groceries />}
      {tab === "budget" && <Budget />}
    </div>
  );
}

function TemplateCard({ t, action }: { t: MealTemplate; action?: React.ReactNode }) {
  const { data, profile, settings } = useApp();
  const n = templateNutrients(t);
  const screen = templateAllergyScreen(t, data.allergies);
  const hideCal = settings.noNumbers.calories;
  return (
    <li className="rounded-2xl border border-line p-3">
      <p className="font-medium">{t.name}</p>
      <p className="text-xs text-muted">{hideCal ? "" : `~${n.kcal} kcal · `}~{n.protein} g protein · {t.prepMin + t.cookMin} min · ~{profile.currency === "AUD" ? "A$" : ""}{t.costAUD.toFixed(2)} est.</p>
      <p className="text-xs text-muted">Storage: {t.storage.replace("_", " ")} · Reheat: {t.reheating}</p>
      <div className="mt-1 flex flex-wrap gap-1">{t.tags.slice(0, 5).map((x) => <Badge key={x}>{x.replace(/_/g, " ")}</Badge>)}</div>
      {data.allergies.length > 0 && screen.status !== "ok" && <p className="mt-1 text-xs text-warning">△ {screen.message}</p>}
      {t.notes && <p className="mt-1 text-xs">{t.notes}</p>}
      <details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Ingredients</summary><ul>{t.items.map((i) => <li key={i.foodId}>{i.qty} × {FOOD_BY_ID[i.foodId]?.name} ({FOOD_BY_ID[i.foodId]?.serving})</li>)}</ul></details>
      {action && <div className="mt-2">{action}</div>}
    </li>
  );
}

function WeekPlan() {
  const { data, create, update, settings, profile, today } = useApp();
  const [weekOf, setWeekOf] = useState(startOfWeek(today, settings.weekStartsOn));
  const plan = data.mealPlans.find((p) => p.weekOf === weekOf);
  const days = dateRange(weekOf, addDays(weekOf, 6));
  const safe = filterTemplates(MEAL_TEMPLATES, data.allergies, {});
  const save = async (items: MealPlan["items"]) => (plan ? update("mealPlans", { ...plan, items }) : create("mealPlans", { weekOf, items }));
  const set = (on: string, slot: MealSlot, templateId: string) => {
    const items = (plan?.items ?? []).filter((i) => !(i.on === on && i.slot === slot));
    const t = MEAL_TEMPLATES.find((x) => x.id === templateId);
    if (t) items.push({ id: uid(), on, slot, templateId, name: t.name });
    return save(items);
  };
  const autofill = async () => {
    const items = [...(plan?.items ?? [])];
    let k = 0;
    for (const d of days) {
      const working = profile.workSchedule[new Date(`${d}T12:00:00`).getDay() as 0]?.working;
      for (const slot of SLOTS) {
        if (items.some((i) => i.on === d && i.slot === slot)) continue;
        const f: MealFilter = { slot, ...(working && slot === "lunch" ? { tags: ["portable"] } : {}) };
        let opts = filterTemplates(MEAL_TEMPLATES, data.allergies, f);
        if (!opts.length) opts = filterTemplates(MEAL_TEMPLATES, data.allergies, { slot });
        if (!opts.length) continue;
        const t = opts[(k++ * 7 + d.charCodeAt(9)) % opts.length];
        items.push({ id: uid(), on: d, slot, templateId: t.id, name: t.name });
      }
    }
    await save(items);
    toast("Empty slots filled with allergy-screened ideas. Swap anything you like.");
  };
  const toGroceries = async () => {
    const need = new Map<string, number>();
    for (const i of plan?.items ?? []) for (const it of MEAL_TEMPLATES.find((t) => t.id === i.templateId)?.items ?? []) need.set(it.foodId, (need.get(it.foodId) ?? 0) + it.qty);
    let added = 0;
    for (const [foodId, qty] of need) {
      const f = FOOD_BY_ID[foodId];
      if (!f || data.groceries.some((g) => g.name === f.name && !g.purchased)) continue;
      if (data.groceries.some((g) => g.name === f.name && g.inPantry)) continue;
      await create("groceries", { name: f.name, category: groceryCategoryFor(f), quantity: `${Math.round(qty * 10) / 10} × ${f.serving}`, purchased: false, fromPlan: true });
      added++;
    }
    toast(added ? `${added} items added to your grocery list` : "Everything is already on your list or in your pantry", "info");
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" aria-label="Previous week" onClick={() => setWeekOf(addDays(weekOf, -7))}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="font-semibold">Week of {formatDateKey(weekOf, profile.locale)}</span>
        <Button size="sm" variant="ghost" aria-label="Next week" onClick={() => setWeekOf(addDays(weekOf, 7))}><ChevronRight className="h-4 w-4" /></Button>
        <Button size="sm" variant="outline" onClick={autofill}>Fill empty slots</Button>
        <Button size="sm" variant="outline" disabled={!plan?.items.length} onClick={toGroceries}>Generate grocery list</Button>
        {plan && <Button size="sm" variant="ghost" onClick={async () => { const next = addDays(weekOf, 7); if (data.mealPlans.some((p) => p.weekOf === next)) return toast("Next week already has a plan", "info"); await create("mealPlans", { weekOf: next, items: plan.items.map((i) => ({ ...i, id: uid(), on: addDays(i.on, 7), done: false })) }); toast("Copied to next week"); }}>Repeat next week</Button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr><th className="w-24" />{SLOTS.map((s) => <th key={s} className="py-1 text-left font-semibold capitalize">{s}</th>)}</tr></thead>
          <tbody>
            {days.map((d) => (
              <tr key={d} className="border-t border-line">
                <td className="py-2 pr-2 align-top text-xs font-semibold">{formatDateKey(d, profile.locale)}{profile.workSchedule[new Date(`${d}T12:00:00`).getDay() as 0]?.working ? <span className="block font-normal text-muted">workday</span> : null}</td>
                {SLOTS.map((slot) => {
                  const it = plan?.items.find((i) => i.on === d && i.slot === slot);
                  return (
                    <td key={slot} className="p-1 align-top">
                      <select aria-label={`${slot} on ${d}`} value={it?.templateId ?? ""} onChange={(e) => set(d, slot, e.target.value)} className="w-full rounded-lg border border-line bg-surface-2 px-2 py-2 text-xs">
                        <option value="">—</option>
                        {safe.filter((t) => t.slot.includes(slot)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-subtle">Only meals that pass your allergy screen are offered. Nutrition values are estimates from typical ingredients.</p>
    </div>
  );
}

function Ideas() {
  const { data } = useApp();
  const [f, setF] = useState<MealFilter>({});
  const toggleTag = (t: string) => setF({ ...f, tags: f.tags?.includes(t) ? f.tags.filter((x) => x !== t) : [...(f.tags ?? []), t] });
  const list = filterTemplates(MEAL_TEMPLATES, data.allergies, f);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Select aria-label="Meal" value={f.slot ?? ""} onChange={(e) => setF({ ...f, slot: (e.target.value || undefined) as MealSlot })} options={[{ value: "", label: "Any meal" }, ...SLOTS.map((s) => ({ value: s, label: s }))]} />
        <Chip selected={f.noCook} onClick={() => setF({ ...f, noCook: !f.noCook })}>No cooking</Chip>
        <Chip selected={f.maxMinutes === 5} onClick={() => setF({ ...f, maxMinutes: f.maxMinutes === 5 ? undefined : 5 })}>Under 5 min</Chip>
        <Chip selected={f.maxMinutes === 15} onClick={() => setF({ ...f, maxMinutes: f.maxMinutes === 15 ? undefined : 15 })}>Under 15 min</Chip>
        {["high_protein", "budget", "indian", "air_fryer", "microwave", "portable", "low_energy"].map((t) => <Chip key={t} selected={f.tags?.includes(t)} onClick={() => toggleTag(t)}>{t.replace("_", " ")}</Chip>)}
        <Chip selected={f.diet === "vegetarian"} onClick={() => setF({ ...f, diet: f.diet === "vegetarian" ? undefined : "vegetarian" })}>Vegetarian</Chip>
        <Chip selected={f.diet === "vegan"} onClick={() => setF({ ...f, diet: f.diet === "vegan" ? undefined : "vegan" })}>Vegan</Chip>
        <Chip selected={f.noFridge} onClick={() => setF({ ...f, noFridge: !f.noFridge })}>No fridge needed</Chip>
      </div>
      {!list.length ? <Empty title="No matches">Try fewer filters. Meals containing your recorded allergens are never shown.</Empty> : <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{list.map((t) => <TemplateCard key={t.id} t={t} />)}</ul>}
    </div>
  );
}

function OnTheRoad() {
  const { data, profile, settings, saveSettings } = useApp();
  const info = safetyInfo(profile.region);
  const shelf = filterTemplates(MEAL_TEMPLATES, data.allergies, { onTheRoad: true }).filter((t) => t.storage === "shelf_stable");
  const buy = filterTemplates(MEAL_TEMPLATES, data.allergies, { onTheRoad: true }).filter((t) => t.storage === "buy_and_eat");
  return (
    <div className="space-y-4">
      <Toggle label="On the Road mode" description="Prioritises portable, no-fridge options and quiets non-essential reminders on workdays." checked={settings.modes.onTheRoad} onChange={(v) => saveSettings({ ...settings, modes: { ...settings.modes, onTheRoad: v } })} />
      <Notice tone="warning" title="Food safety in the car">Don&apos;t keep refrigerated food in a hot vehicle. {info.coolChainNote ?? "Keep chilled food cold."} Buy perishable food close to when you&apos;ll eat it, or use an insulated bag with ice packs.</Notice>
      <Notice tone="info">Please don&apos;t use DANG IT. while driving. Plan before you set off or when you&apos;ve safely stopped.</Notice>
      <Card title="Shelf-stable — keep in the car or your bag"><ul className="grid gap-3 md:grid-cols-2">{shelf.map((t) => <TemplateCard key={t.id} t={t} />)}</ul></Card>
      <Card title="Buy and eat straight away (perishable)"><ul className="grid gap-3 md:grid-cols-2">{buy.map((t) => <TemplateCard key={t.id} t={t} />)}</ul><p className="mt-2 text-xs text-subtle">Takeaway values are generic estimates, not a restaurant&apos;s official figures.</p></Card>
    </div>
  );
}

function Groceries() {
  const { data, create, update, remove, profile } = useApp();
  const [name, setName] = useState("");
  const [cat, setCat] = useState(GROCERY_CATEGORIES[0]);
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const list = data.groceries.filter((g) => !g.inPantry);
  const pantry = data.groceries.filter((g) => g.inPantry);
  const est = list.filter((g) => !g.purchased).reduce((a, g) => a + (g.estPrice ?? 0), 0);
  const cur = new Intl.NumberFormat(profile.locale, { style: "currency", currency: profile.currency });
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card title="Shopping list" action={est > 0 ? <span className="text-xs text-muted">Est. {cur.format(est)} (your estimates)</span> : undefined}>
        <form className="mb-3 grid gap-2 sm:grid-cols-5" onSubmit={async (e) => { e.preventDefault(); if (!name) return; await create("groceries", { name, category: cat, quantity: qty || undefined, estPrice: num(price), purchased: false }); setName(""); setQty(""); setPrice(""); }}>
          <Input aria-label="Item" placeholder="Item" className="sm:col-span-2" value={name} onChange={(e) => setName(e.target.value)} />
          <Select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} options={GROCERY_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <Input aria-label="Quantity" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
          <Input aria-label="Estimated price" placeholder="Est. $" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          <Button type="submit" variant="primary" className="sm:col-span-5">Add</Button>
        </form>
        {!list.length ? <Empty title="List is empty">Add items, or generate from your meal plan.</Empty> : GROCERY_CATEGORIES.filter((c) => list.some((g) => g.category === c)).map((c) => (
          <div key={c} className="mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{c}</p>
            <ul>
              {list.filter((g) => g.category === c).map((g) => (
                <li key={g.id} className="flex items-center gap-2 py-1 text-sm">
                  <input type="checkbox" aria-label={`Purchased ${g.name}`} checked={g.purchased} onChange={() => update("groceries", { ...g, purchased: !g.purchased })} />
                  <span className={`flex-1 ${g.purchased ? "text-muted line-through" : ""}`}>{g.name}{g.quantity ? ` · ${g.quantity}` : ""}</span>
                  {g.purchased && <input aria-label={`Actual price of ${g.name}`} placeholder="Paid $" inputMode="decimal" defaultValue={g.actualPrice ?? ""} onBlur={(e) => update("groceries", { ...g, actualPrice: num(e.target.value) })} className="num w-20 rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs" />}
                  <button type="button" className="text-xs underline" onClick={() => update("groceries", { ...g, inPantry: true, purchased: true })}>→ pantry</button>
                  <button type="button" aria-label={`Delete ${g.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => remove("groceries", g.id)}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {list.some((g) => g.purchased) && <Button size="sm" variant="ghost" onClick={async () => { for (const g of list.filter((x) => x.purchased)) await remove("groceries", g.id); }}>Clear purchased</Button>}
        <p className="mt-2 text-xs text-subtle">DANG IT. doesn&apos;t know current supermarket prices. Prices are only what you enter. Sharing lists requires DANG Together (cloud mode).</p>
      </Card>
      <Card title="Pantry">
        {!pantry.length ? <p className="text-sm text-muted">Move purchased items here to keep track of what you have.</p> : (
          <ul className="divide-y divide-line text-sm">
            {pantry.map((g) => (
              <li key={g.id} className="flex items-center gap-2 py-1.5">
                <span className="flex-1">{g.name}</span>
                <input type="date" aria-label={`Expiry for ${g.name}`} value={g.expiresOn ?? ""} onChange={(e) => update("groceries", { ...g, expiresOn: e.target.value || undefined })} className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs" />
                <button type="button" className="text-xs underline" onClick={() => update("groceries", { ...g, inPantry: false, purchased: false })}>Re-buy</button>
                <button type="button" aria-label={`Remove ${g.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2" onClick={() => remove("groceries", g.id)}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Budget() {
  const { data, create, remove, profile, today } = useApp();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Expense["category"]>("groceries");
  const cur = new Intl.NumberFormat(profile.locale, { style: "currency", currency: profile.currency });
  const since = addDays(today, -27);
  const recent = data.expenses.filter((e) => e.on >= since);
  const total = (c: Expense["category"]) => recent.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0);
  const weeks = 4;
  return (
    <div className="space-y-4">
      <Card title="Record spending">
        <form className="grid gap-2 sm:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); const v = num(amount); if (!v) return; await create("expenses", { on: today, category, amount: v }); setAmount(""); toast("Recorded"); }}>
          <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Expense["category"])} options={["groceries", "takeaway", "gym", "equipment", "supplements", "medication", "healthcare", "other"].map((c) => ({ value: c, label: c }))} />
          <Input aria-label={`Amount in ${profile.currency}`} placeholder={`Amount (${profile.currency})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Button type="submit" variant="primary">Add</Button>
        </form>
      </Card>
      <Card title="Last 4 weeks">
        {!recent.length ? <Empty title="No spending recorded">Comparisons appear once there&apos;s enough data.</Empty> : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Groceries / week" value={cur.format(total("groceries") / weeks)} />
              <Stat label="Takeaway / week" value={cur.format(total("takeaway") / weeks)} />
              <Stat label="Health & fitness" value={cur.format(total("gym") + total("equipment") + total("supplements") + total("medication") + total("healthcare"))} sub="4-week total" />
              <Stat label="Entries" value={recent.length} />
            </div>
            {recent.filter((e) => e.category === "groceries").length >= 3 && recent.filter((e) => e.category === "takeaway").length >= 3 ? (
              <p className="mt-3 text-sm">Home cooking vs takeaway: {cur.format(total("groceries"))} vs {cur.format(total("takeaway"))} over 4 weeks.</p>
            ) : <p className="mt-3 text-xs text-muted">A home-cooking vs takeaway comparison appears after at least 3 entries of each.</p>}
            <ul className="mt-3 max-h-60 divide-y divide-line overflow-auto text-sm">{[...recent].sort((a, b) => (a.on < b.on ? 1 : -1)).map((e) => <li key={e.id} className="flex justify-between py-1"><span>{e.on} · {e.category}</span><span className="num">{cur.format(e.amount)} <button type="button" className="ml-2 text-xs underline" onClick={() => remove("expenses", e.id)}>delete</button></span></li>)}</ul>
          </>
        )}
      </Card>
    </div>
  );
}
