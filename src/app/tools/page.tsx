"use client";
import { useState } from "react";
import { Calculator } from "lucide-react";
import { useApp } from "@/components/store";
import { Card, Grid, Input, Notice, PageHeader, Select, num } from "@/components/ui";
import {
  ACTIVITY_MULTIPLIERS, bmi, bmiBand, bmrMifflin, calorieTarget, cmToIn, inToCm, kcalToKj, kgToLb, kjToKcal, kmToMi, lbToKg, macroSplit, miToKm,
  oneRepMax, pace, percentChange, tdee, trainingVolume, waistToHeight, waistToHip, type Estimate,
} from "@/domain/calculators";

function Explain({ e }: { e: Estimate<unknown> }) {
  return (
    <details className="mt-2 text-xs text-muted">
      <summary className="cursor-pointer font-semibold text-fg">Formula, assumptions & limitations</summary>
      <p className="mt-1">{e.formula}</p>
      {e.assumptions.length > 0 && <p className="mt-1">Assumes: {e.assumptions.join("; ")}.</p>}
      {e.limitations.length > 0 && <ul className="mt-1 list-disc pl-4">{e.limitations.map((l) => <li key={l}>{l}</li>)}</ul>}
    </details>
  );
}

const Result = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-2xl font-bold tabular-nums">{children}</p>;

export default function ToolsPage() {
  const { profile, data } = useApp();
  const latestKg = [...data.weights].sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.kg;
  const restriction = data.nutritionTargets[0]?.restrictionConcern ?? false;
  const [kg, setKg] = useState<number | undefined>(latestKg);
  const [cm, setCm] = useState<number | undefined>(profile.heightCm);
  const [age, setAge] = useState<number | undefined>(profile.ageAtSetup);
  const [sex, setSex] = useState<"male" | "female" | "unspecified">(profile.sexForCalculations ?? "unspecified");
  const [mult, setMult] = useState<number>(1.3);
  const [goal, setGoal] = useState<"loss" | "gain" | "maintain">("maintain");
  const [protein, setProtein] = useState<number | undefined>();
  const [waist, setWaist] = useState<number | undefined>();
  const [hip, setHip] = useState<number | undefined>();
  const [liftKg, setLiftKg] = useState<number | undefined>();
  const [reps, setReps] = useState<number | undefined>();
  const [sets, setSets] = useState<number | undefined>();
  const [paceMin, setPaceMin] = useState<number | undefined>();
  const [paceKm, setPaceKm] = useState<number | undefined>();
  const [from, setFrom] = useState<number | undefined>();
  const [to, setTo] = useState<number | undefined>();
  const [conv, setConv] = useState<number | undefined>();
  const [convKind, setConvKind] = useState("kcal_kj");

  const b = kg && cm ? bmi(kg, cm) : null;
  const r = kg && cm && age ? bmrMifflin(kg, cm, age, sex) : null;
  const t = r ? tdee(r.value, mult) : null;
  const ct = t ? calorieTarget(t.value, goal, { restrictionConcern: restriction, bmr: r?.value }) : null;
  const m = ct?.value && protein ? macroSplit(ct.value, protein) : null;
  const orm = liftKg && reps ? oneRepMax(liftKg, reps) : null;

  const convOut = conv == null ? null : ({
    kcal_kj: `${kcalToKj(conv)} kJ`, kj_kcal: `${kjToKcal(conv)} kcal`, kg_lb: `${kgToLb(conv)} lb`, lb_kg: `${lbToKg(conv)} kg`,
    cm_in: `${cmToIn(conv)} in`, in_cm: `${inToCm(conv)} cm`, km_mi: `${kmToMi(conv)} mi`, mi_km: `${miToKm(conv)} km`,
  } as Record<string, string>)[convKind];

  return (
    <div className="space-y-6">
      <PageHeader kicker="Insights" title="Calculators" description="Every result is an estimate. Formulas, assumptions and limitations are shown. Nothing here is saved unless you choose to set targets in DANG Fuel." />
      <Grid>
        <Card title="BMI" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Weight (kg)" inputMode="decimal" value={kg ?? ""} onChange={(e) => setKg(num(e.target.value))} />
            <Input label="Height (cm)" inputMode="decimal" value={cm ?? ""} onChange={(e) => setCm(num(e.target.value))} />
          </div>
          {b && <><Result>{b.value}</Result><p className="text-sm text-muted">Adult band {bmiBand(b.value)}. BMI isn&apos;t a complete assessment of health or body composition.</p><Explain e={b} /></>}
        </Card>

        <Card title="BMR, maintenance & calorie target" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Age" inputMode="numeric" value={age ?? ""} onChange={(e) => setAge(num(e.target.value))} />
            <Select label="Sex for the equation" value={sex} onChange={(e) => setSex(e.target.value as typeof sex)} options={[{ value: "unspecified", label: "Prefer not to say (midpoint)" }, { value: "male", label: "Male" }, { value: "female", label: "Female" }]} />
            <Select label="Activity" value={String(mult)} onChange={(e) => setMult(Number(e.target.value))} options={ACTIVITY_MULTIPLIERS.map((a) => ({ value: String(a.value), label: `${a.label} (×${a.value})` }))} />
            <Select label="Goal" value={goal} onChange={(e) => setGoal(e.target.value as typeof goal)} options={[{ value: "maintain", label: "Maintain" }, { value: "loss", label: "Lose" }, { value: "gain", label: "Gain" }]} />
          </div>
          {!r && <p className="mt-2 text-sm text-subtle">Enter weight, height and age (BMI card) to estimate.</p>}
          {r && <><p className="mt-3 text-sm">Estimated BMR <strong className="tabular-nums">{r.value} kcal/day</strong></p><Explain e={r} /></>}
          {t && <><p className="mt-2 text-sm">Estimated maintenance <strong className="tabular-nums">{t.value} kcal/day</strong> ({kcalToKj(t.value)} kJ)</p><Explain e={t} /></>}
          {ct && (ct.value == null
            ? <Notice tone="info">{ct.limitations.join(" ") || ct.formula}</Notice>
            : <><p className="mt-2 text-sm">Suggested starting point <strong className="tabular-nums">{ct.value} kcal/day</strong></p><Explain e={ct} /></>)}
          {ct?.value != null && (
            <div className="mt-3">
              <Input label="Protein target (g) for macro split" inputMode="numeric" value={protein ?? ""} onChange={(e) => setProtein(num(e.target.value))} />
              {m && <p className="mt-2 text-sm tabular-nums">Protein {m.protein} g · Fat {m.fat} g (~29% energy) · Carbohydrate {m.carbs} g</p>}
            </div>
          )}
          <p className="mt-3 text-xs text-subtle">Not suitable for pregnancy, under-18s or clinician-directed nutrition. Thyroid function and medications can change actual needs.</p>
        </Card>

        <Card title="Waist ratios" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Waist (cm)" inputMode="decimal" value={waist ?? ""} onChange={(e) => setWaist(num(e.target.value))} />
            <Input label="Hips (cm)" inputMode="decimal" value={hip ?? ""} onChange={(e) => setHip(num(e.target.value))} />
          </div>
          {waist && cm && (() => { const e = waistToHeight(waist, cm); return <><p className="mt-3 text-sm">Waist-to-height <strong className="tabular-nums">{e.value}</strong></p><Explain e={e} /></>; })()}
          {waist && hip && (() => { const e = waistToHip(waist, hip); return <><p className="mt-2 text-sm">Waist-to-hip <strong className="tabular-nums">{e.value}</strong></p><Explain e={e} /></>; })()}
        </Card>

        <Card title="Estimated one-rep max & volume" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-3 gap-2">
            <Input label="Weight (kg)" inputMode="decimal" value={liftKg ?? ""} onChange={(e) => setLiftKg(num(e.target.value))} />
            <Input label="Reps" inputMode="numeric" value={reps ?? ""} onChange={(e) => setReps(num(e.target.value))} />
            <Input label="Sets" inputMode="numeric" value={sets ?? ""} onChange={(e) => setSets(num(e.target.value))} />
          </div>
          {orm && <><Result>{orm.value} kg</Result><p className="text-sm text-muted">Epley estimate{orm.brzycki != null ? ` · Brzycki ${orm.brzycki} kg` : ""}</p><Explain e={orm} /></>}
          {liftKg && reps && sets && <p className="mt-2 text-sm">Volume <strong className="tabular-nums">{trainingVolume(Array.from({ length: sets }, () => ({ kg: liftKg, reps, done: true })))} kg</strong> (weight × reps × sets)</p>}
        </Card>

        <Card title="Pace & change" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Minutes" inputMode="decimal" value={paceMin ?? ""} onChange={(e) => setPaceMin(num(e.target.value))} />
            <Input label="Distance (km)" inputMode="decimal" value={paceKm ?? ""} onChange={(e) => setPaceKm(num(e.target.value))} />
          </div>
          {paceMin && paceKm ? <p className="mt-2 text-sm">Pace <strong className="tabular-nums">{pace(paceMin, paceKm)}</strong></p> : null}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Input label="From" inputMode="decimal" value={from ?? ""} onChange={(e) => setFrom(num(e.target.value))} />
            <Input label="To" inputMode="decimal" value={to ?? ""} onChange={(e) => setTo(num(e.target.value))} />
          </div>
          {from && to ? <p className="mt-2 text-sm">Change <strong className="tabular-nums">{percentChange(from, to)}%</strong> ({Math.round((to - from) * 10) / 10})</p> : null}
        </Card>

        <Card title="Unit conversion" icon={<Calculator className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Value" inputMode="decimal" value={conv ?? ""} onChange={(e) => setConv(num(e.target.value))} />
            <Select label="Convert" value={convKind} onChange={(e) => setConvKind(e.target.value)} options={[
              { value: "kcal_kj", label: "kcal → kJ" }, { value: "kj_kcal", label: "kJ → kcal" }, { value: "kg_lb", label: "kg → lb" }, { value: "lb_kg", label: "lb → kg" },
              { value: "cm_in", label: "cm → in" }, { value: "in_cm", label: "in → cm" }, { value: "km_mi", label: "km → mi" }, { value: "mi_km", label: "mi → km" },
            ]} />
          </div>
          {convOut && <Result>{convOut}</Result>}
        </Card>
      </Grid>
    </div>
  );
}
