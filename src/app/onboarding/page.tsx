"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/store";
import { Wordmark } from "@/components/brand";
import { Button, Chip, Input, Notice, Select, Textarea, Toggle, cx, num, toast } from "@/components/ui";
import { ImportDialog } from "@/components/import-dialog";
import { extractFromText, type ExtractedItem } from "@/domain/extraction";
import { CONDITION_CATEGORIES } from "@/domain/conditions";
import { ALLERGENS } from "@/domain/foods";
import { GOAL_OPTIONS } from "@/domain/goals";
import type { CoachingStyle, EquipmentKey, Environment, ExperienceLevel, Profile, WeekSchedule, BodyRegion, Side } from "@/domain/types";



const STYLES: { key: CoachingStyle; label: string; desc: string }[] = [
  { key: "gentle", label: "Gentle and supportive", desc: "Kind, low-pressure encouragement" },
  { key: "practical", label: "Practical and straightforward", desc: "Clear, no fuss" },
  { key: "energetic", label: "Energetic and encouraging", desc: "Upbeat" },
  { key: "structured", label: "Structured and disciplined", desc: "Plans and follow-through — without shame" },
  { key: "performance", label: "Performance-focused", desc: "Numbers and progression" },
  { key: "reflective", label: "Reflective", desc: "Space to think" },
  { key: "minimal", label: "Minimal", desc: "Very few messages and notifications" },
  { key: "data", label: "Data-focused", desc: "Show me the trends" },
  { key: "adaptive", label: "Adaptive", desc: "Change with my day" },
  { key: "balanced", label: "A balance of everything", desc: "" },
];

const EQUIPMENT: { key: EquipmentKey; label: string }[] = [
  { key: "gym_machines", label: "Gym with machines" },
  { key: "dumbbells", label: "Dumbbells" },
  { key: "barbell", label: "Barbell" },
  { key: "cables", label: "Cables" },
  { key: "bands", label: "Resistance bands" },
  { key: "treadmill", label: "Treadmill" },
  { key: "stationary_bike", label: "Stationary bike" },
  { key: "chair", label: "Sturdy chair" },
  { key: "mat", label: "Floor mat" },
  { key: "pool", label: "Pool" },
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STEPS = ["Your better", "About you", "Your days", "Movement", "Health", "Support"];

export default function Onboarding() {
  const app = useApp();
  const { profile, settings, saveProfile, saveSettings, create, data, today } = app;
  const router = useRouter();
  const [step, setStep] = useState(profile.onboardingStep ?? 0);
  const [p, setP] = useState<Profile>(profile);
  const pState = p;
  const [custom, setCustom] = useState("");
  const [story, setStory] = useState("");
  const [extracted, setExtracted] = useState<(ExtractedItem & { keep: boolean })[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [condCat, setCondCat] = useState("");
  const [condName, setCondName] = useState("");
  const [injName, setInjName] = useState("");
  const [injRegion, setInjRegion] = useState<BodyRegion>("wrist");
  const [injSide, setInjSide] = useState<Side>("right");
  const [allergy, setAllergy] = useState("");
  const [age, setAge] = useState(profile.ageAtSetup?.toString() ?? "");
  const [height, setHeight] = useState(profile.heightCm?.toString() ?? "");
  const [weightOn, setWeightOn] = useState(settings.features.weight);
  const [photosOn, setPhotosOn] = useState(settings.features.photos);
  const [nutritionOn, setNutritionOn] = useState(settings.features.nutrition);

  const persist = async (next: Partial<Profile> = {}, nextStep = step) => {
    const merged = { ...p, ...next, onboardingStep: nextStep };
    setP(merged);
    await saveProfile(merged);
  };
  const go = async (n: number) => {
    await persist({}, n);
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const finish = async (extra: Partial<Profile> = {}) => {
    const p = { ...pState, ...extra };
    // Create goal records for chosen goals that don't exist yet
    for (const [i, key] of p.goals.entries()) {
      const opt = GOAL_OPTIONS.find((g) => g.key === key);
      const title = opt ? opt.label.replace(/^I want to /, "").replace(/^I'm /, "").replace(/\.$/, "") : key;
      if (!data.goals.some((g) => g.title.toLowerCase() === title.toLowerCase())) {
        await create("goals", { title: title[0].toUpperCase() + title.slice(1), category: opt?.category ?? "custom", priority: i + 1, status: "active", milestones: [] });
      }
    }
    await saveSettings({ ...settings, features: { ...settings.features, weight: weightOn, photos: photosOn, nutrition: nutritionOn }, dashboard: settings.dashboard.map((c) => (c.key === "weight" ? { ...c, visible: weightOn } : c)) });
    await saveProfile({ ...p, onboardingCompletedAt: new Date().toISOString(), onboardingStep: undefined });
    toast("Welcome to DANG IT.");
    router.replace("/");
  };

  const confirmExtracted = async () => {
    for (const x of extracted.filter((e) => e.keep)) {
      if (x.kind === "goal") {
        const map: Record<string, string> = { goal_energy: "energy", goal_fat_loss: "fat_loss", goal_strength: "stronger", goal_sleep: "sleep" };
        const g = map[x.key];
        if (g && !p.goals.includes(g)) setP((pp) => ({ ...pp, goals: [...pp.goals, g] }));
      } else if (x.kind === "injury") {
        const region = (x.key.replace("injury_", "") as BodyRegion) ?? "other";
        await create("injuries", { name: x.value, description: `From your words: "${x.evidence}"`, regions: [{ region, side: "none" }], status: "under_assessment", provenance: "user_confirmed", history: [] });
      }
      await create("facts", { domain: x.domain, key: x.key, label: x.label, value: x.value, provenance: "user_confirmed", status: "active", source: "Conversational onboarding" });
    }
    toast("Saved what you confirmed");
    setExtracted([]);
    setStory("");
  };

  const setDay = (i: number, patch: Partial<WeekSchedule[0]>) => setP((pp) => ({ ...pp, workSchedule: { ...pp.workSchedule, [i]: { ...pp.workSchedule[i as 0], ...patch } } }));

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <Wordmark className="text-2xl" />
        <span className="text-sm text-muted">
          Step {step + 1} of {STEPS.length}
        </span>
      </div>
      <ol className="mb-8 flex gap-1.5" aria-label="Onboarding progress">
        {STEPS.map((s, i) => (
          <li key={s} className={cx("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand" : "bg-surface-3")} aria-current={i === step ? "step" : undefined}>
            <span className="sr-only">{s}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Everyone has their own version of better. What's yours?</h1>
          <p className="text-muted">Choose as many as you like. You can change, prioritise or pause these any time.</p>
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((g) => (
              <Chip key={g.key} selected={p.goals.includes(g.key)} onClick={() => setP((pp) => ({ ...pp, goals: pp.goals.includes(g.key) ? pp.goals.filter((x) => x !== g.key) : [...pp.goals, g.key] }))}>
                {g.label}
              </Chip>
            ))}
            {p.goals.filter((g) => !GOAL_OPTIONS.some((o) => o.key === g)).map((g) => (
              <Chip key={g} selected onClick={() => setP((pp) => ({ ...pp, goals: pp.goals.filter((x) => x !== g) }))}>{g}</Chip>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { setP((pp) => ({ ...pp, goals: [...pp.goals, custom.trim()] })); setCustom(""); } }}>
            <Input aria-label="Another goal" placeholder="I have another goal…" value={custom} onChange={(e) => setCustom(e.target.value)} />
            <Button type="submit">Add</Button>
          </form>

          <details className="rounded-2xl border border-line bg-surface p-4">
            <summary className="cursor-pointer font-semibold">Prefer to explain in your own words?</summary>
            <div className="mt-3 space-y-3">
              <Textarea label="Tell DANG IT. about your life right now" hint="Processed on this device. Nothing is saved until you confirm each item." placeholder="I work night shifts, have two kids, barely sleep, have an old knee injury and can't afford a gym. I just want more energy." value={story} onChange={(e) => setStory(e.target.value)} />
              <Button onClick={() => setExtracted(extractFromText(story).map((x) => ({ ...x, keep: true })))} disabled={!story.trim()}>
                Understand this
              </Button>
              {extracted.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Here's what I picked up. Untick anything that's wrong.</p>
                  <ul className="space-y-2">
                    {extracted.map((x) => (
                      <li key={x.id} className="rounded-xl bg-surface-2 p-3 text-sm">
                        <label className="flex items-start gap-2">
                          <input type="checkbox" checked={x.keep} onChange={(e) => setExtracted((xs) => xs.map((y) => (y.id === x.id ? { ...y, keep: e.target.checked } : y)))} />
                          <span>
                            <strong>{x.label}:</strong> {x.value} <span className="text-xs text-muted">(from “{x.evidence}”)</span>
                            {x.followUp && <span className="block text-xs text-muted">Later: {x.followUp}</span>}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted">Everyday words aren't turned into diagnoses. Injuries are saved as "under assessment" for you to describe properly later.</p>
                  <Button variant="primary" onClick={confirmExtracted}>Confirm selected</Button>
                </div>
              )}
              {story.trim() && extracted.length === 0 && <p className="text-xs text-muted">Press “Understand this” to see what DANG IT. picked up.</p>}
            </div>
          </details>

          <div className="rounded-2xl border border-line p-4 text-sm">
            <p className="font-semibold">Have a private DANG IT. profile file?</p>
            <p className="text-muted">Import a profile or backup you created earlier. You'll review everything before it's saved.</p>
            <Button size="sm" className="mt-2" onClick={() => setImportOpen(true)}>Import private profile</Button>
          </div>
          <Nav onNext={() => go(1)} nextDisabled={p.goals.length === 0} nextLabel={p.goals.length ? "Continue" : "Choose at least one"} />
        </section>
      )}

      {step === 1 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">About you</h1>
          <p className="text-sm text-muted">Only what's needed. Each field says why it's asked. Skip anything you'd rather not share.</p>
          <Input label="Preferred name" value={p.preferredName} onChange={(e) => setP({ ...p, preferredName: e.target.value })} />
          <Toggle label="I am 18 or older" description="DANG IT. is currently for adults only. Features for younger people need extra safeguarding first." checked={p.ageVerifiedAdult} onChange={(v) => setP({ ...p, ageVerifiedAdult: v })} />
          <details className="rounded-2xl border border-line p-4">
            <summary className="cursor-pointer font-semibold">More about you (optional)</summary>
            <p className="mt-1 text-xs text-muted">Units, region and details used for estimates. The defaults are fine, and you can change them later in Settings.</p>
            <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Age (optional)" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} hint="Used only for energy estimates." />
            <Input label="Date of birth (optional)" type="date" value={p.dateOfBirth ?? ""} onChange={(e) => setP({ ...p, dateOfBirth: e.target.value || undefined })} hint="If given, your age updates automatically." />
            <Input label="Height (cm, optional)" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} hint="For energy estimates and optional ratios." />
            <Select label="Physiology for calculations" value={p.sexForCalculations ?? "unspecified"} onChange={(e) => setP({ ...p, sexForCalculations: e.target.value as Profile["sexForCalculations"] })} hint="Only used in equations that need it." options={[{ value: "unspecified", label: "Prefer not to say" }, { value: "male", label: "Male" }, { value: "female", label: "Female" }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Weight unit" value={p.units.weight} onChange={(e) => setP({ ...p, units: { ...p.units, weight: e.target.value as "kg" | "lb" } })} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
            <Select label="Energy unit" value={p.units.energy} onChange={(e) => setP({ ...p, units: { ...p.units, energy: e.target.value as "kcal" | "kJ" } })} options={[{ value: "kcal", label: "kcal" }, { value: "kJ", label: "kJ" }]} />
            <Select label="Distance" value={p.units.distance} onChange={(e) => setP({ ...p, units: { ...p.units, distance: e.target.value as "km" | "mi" } })} options={[{ value: "km", label: "km" }, { value: "mi", label: "miles" }]} />
            <Input label="Currency" value={p.currency} maxLength={3} onChange={(e) => setP({ ...p, currency: e.target.value.toUpperCase() })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Country code" hint="Sets emergency numbers (e.g. AU, NZ, GB, US)." maxLength={2} value={p.region} onChange={(e) => setP({ ...p, region: e.target.value.toUpperCase() })} />
            <Input label="Time zone" hint="Days are grouped in your local time." value={p.timeZone} onChange={(e) => setP({ ...p, timeZone: e.target.value })} />
            <Input label="Location (optional)" value={p.locationLabel ?? ""} onChange={(e) => setP({ ...p, locationLabel: e.target.value })} />
          </div>
            </div>
          </details>
          {!p.ageVerifiedAdult && <Notice tone="warning">Please confirm you're 18 or over to continue.</Notice>}
          <Nav onBack={() => go(0)} nextDisabled={!p.ageVerifiedAdult} onNext={async () => { await persist({ ageAtSetup: num(age), ageRecordedOn: num(age) ? today : undefined, heightCm: num(height) }, 2); setStep(2); }} onSkip={p.ageVerifiedAdult ? () => void finish({ ageAtSetup: num(age), ageRecordedOn: num(age) ? today : undefined, heightCm: num(height) }) : undefined} nextLabel="Tell DANG IT. more" />
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Your days</h1>
          <p className="text-sm text-muted">DANG IT. doesn't assume Monday–Friday or night-time sleep. Set what's true for you — overnight shifts work too.</p>
          <div className="space-y-2">
            {DAYS.map((label, i) => {
              const d = p.workSchedule[i as 0];
              return (
                <div key={label} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-2">
                  <span className="w-10 text-sm font-semibold">{label}</span>
                  <Chip selected={d.working} onClick={() => setDay(i, { working: !d.working, start: d.start ?? "09:00", end: d.end ?? "17:00" })}>{d.working ? "Working" : "Day off"}</Chip>
                  {d.working && (
                    <>
                      <input aria-label={`${label} start`} type="time" value={d.start ?? ""} onChange={(e) => setDay(i, { start: e.target.value })} className="rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-sm" />
                      <span className="text-muted">–</span>
                      <input aria-label={`${label} end`} type="time" value={d.end ?? ""} onChange={(e) => setDay(i, { end: e.target.value })} className="rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-sm" />
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input type="time" label="Usual bedtime" value={p.sleepSchedule.usualBedtime ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, usualBedtime: e.target.value } })} />
            <Input type="time" label="Usual wake time" value={p.sleepSchedule.usualWake ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, usualWake: e.target.value } })} />
            <Input type="time" label="Bedtime you'd like (optional)" hint="We'll move towards it gradually." value={p.sleepSchedule.targetBedtime ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, targetBedtime: e.target.value || undefined, adjustmentStartedOn: today } })} />
            <Input type="time" label="Wake time you'd like (optional)" value={p.sleepSchedule.targetWake ?? ""} onChange={(e) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, targetWake: e.target.value || undefined } })} />
          </div>
          <Toggle label="I usually sleep during the day" checked={!!p.sleepSchedule.sleepsDuringDay} onChange={(v) => setP({ ...p, sleepSchedule: { ...p.sleepSchedule, sleepsDuringDay: v } })} />
          <LifestyleFacts />
          <Nav onBack={() => go(1)} onNext={() => go(3)} onSkip={() => void finish()} />
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Movement</h1>
          <Select
            label="Where are you with exercise?"
            value={p.experience ?? ""}
            onChange={(e) => setP({ ...p, experience: (e.target.value || undefined) as ExperienceLevel })}
            options={[
              { value: "", label: "Prefer not to say" },
              { value: "new", label: "Completely new to exercise" },
              { value: "beginner", label: "Beginner" },
              { value: "recreational", label: "Recreationally active" },
              { value: "previously_active", label: "Previously active" },
              { value: "returning", label: "Returning after time off" },
              { value: "intermediate", label: "Intermediate" },
              { value: "experienced", label: "Experienced" },
              { value: "competitive", label: "Competitive athlete" },
              { value: "returning_injury", label: "Returning after injury" },
              { value: "supervised", label: "Exercising under professional supervision" },
            ]}
            hint="DANG IT. never guesses your ability from age, weight, appearance or disability."
          />
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Equipment you can use</legend>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map((e) => (
                <Chip key={e.key} selected={p.equipment.includes(e.key)} onClick={() => setP({ ...p, equipment: p.equipment.includes(e.key) ? p.equipment.filter((x) => x !== e.key) : [...p.equipment, e.key] })}>
                  {e.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Where you like to move</legend>
            <div className="flex flex-wrap gap-2">
              {(["gym", "home", "outdoors", "work", "pool"] as Environment[]).map((e) => (
                <Chip key={e} selected={p.environments.includes(e)} onClick={() => setP({ ...p, environments: p.environments.includes(e) ? p.environments.filter((x) => x !== e) : [...p.environments, e] })}>
                  {e[0].toUpperCase() + e.slice(1)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <PreferenceFact label="Activities you enjoy" factKey="enjoyed_activities" domain="training" />
          <PreferenceFact label="Activities you'd rather avoid" factKey="disliked_activities" domain="training" />
          <Nav onBack={() => go(2)} onNext={() => go(4)} onSkip={() => void finish()} />
        </section>
      )}

      {step === 4 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Health (optional)</h1>
          <p className="text-sm text-muted">Sharing helps DANG IT. avoid unsuitable suggestions. If you skip this, DANG IT. won't assume you have no restrictions — suggestions will say so.</p>
          <div className="flex flex-wrap gap-2">
            {[
              { v: "some_reported", l: "I have things to mention" },
              { v: "none_reported", l: "Nothing to mention" },
              { v: "prefer_not", l: "Prefer not to say" },
            ].map((o) => (
              <Chip key={o.v} selected={p.healthDisclosure === o.v} onClick={() => setP({ ...p, healthDisclosure: o.v as Profile["healthDisclosure"] })}>
                {o.l}
              </Chip>
            ))}
          </div>
          {p.healthDisclosure === "some_reported" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-line p-4">
                <p className="mb-2 font-semibold">Conditions</p>
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Select aria-label="Condition type" value={condCat} onChange={(e) => setCondCat(e.target.value)} options={[{ value: "", label: "Type…" }, ...CONDITION_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))]} />
                  <Input aria-label="Condition name" placeholder="Name (in your words)" value={condName} onChange={(e) => setCondName(e.target.value)} />
                  <Button disabled={!condCat} onClick={async () => { const cat = CONDITION_CATEGORIES.find((c) => c.key === condCat)!; await create("conditions", { name: condName || cat.label, category: condCat, diagnosisConfirmed: false, provenance: "explicit", status: "active", trackers: cat.trackers ?? [] }); setCondName(""); setCondCat(""); toast("Condition recorded"); }}>Add</Button>
                </div>
                <ul className="mt-2 text-sm text-muted">{data.conditions.map((c) => <li key={c.id}>• {c.name}</li>)}</ul>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <p className="mb-2 font-semibold">Injuries or areas that bother you</p>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Input aria-label="Injury name" placeholder="e.g. Old wrist injury" value={injName} onChange={(e) => setInjName(e.target.value)} className="sm:col-span-2" />
                  <Select aria-label="Body area" value={injRegion} onChange={(e) => setInjRegion(e.target.value as BodyRegion)} options={["neck", "upper_back", "lower_back", "shoulder", "elbow", "wrist", "hand", "hip", "knee", "ankle", "foot", "other"].map((r) => ({ value: r, label: r.replace("_", " ") }))} />
                  <Select aria-label="Side" value={injSide} onChange={(e) => setInjSide(e.target.value as Side)} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }, { value: "both", label: "Both" }, { value: "none", label: "N/A" }]} />
                </div>
                <Button className="mt-2" disabled={!injName} onClick={async () => { await create("injuries", { name: injName, regions: [{ region: injRegion, side: injSide }], status: "under_assessment", provenance: "explicit", history: [] }); setInjName(""); toast("Added — describe what it tolerates in My Body & Movement"); }}>Add</Button>
                <ul className="mt-2 text-sm text-muted">{data.injuries.map((c) => <li key={c.id}>• {c.name}</li>)}</ul>
                <p className="mt-2 text-xs text-muted">Until you describe what movements it tolerates, exercises loading this area are marked “insufficient information” rather than suggested.</p>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <p className="mb-2 font-semibold">Food allergies or intolerances</p>
                <div className="flex gap-2">
                  <Select aria-label="Allergen" value={allergy} onChange={(e) => setAllergy(e.target.value)} options={[{ value: "", label: "Choose…" }, ...ALLERGENS.map((a) => ({ value: a.key, label: a.label }))]} />
                  <Button disabled={!allergy} onClick={async () => { const a = ALLERGENS.find((x) => x.key === allergy)!; await create("allergies", { allergen: a.key, label: a.label, type: "allergy", severity: "unknown", confirmed: false }); setAllergy(""); toast("Allergy recorded — it's filtered from every food suggestion"); }}>Add</Button>
                </div>
                <ul className="mt-2 text-sm text-muted">{data.allergies.map((c) => <li key={c.id}>• {c.label}</li>)}</ul>
              </div>
            </div>
          )}
          <Nav onBack={() => go(3)} onNext={() => go(5)} onSkip={() => void finish()} />
        </section>
      )}

      {step === 5 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">How would you like DANG IT. to support you?</h1>
          <div className="grid gap-2 sm:grid-cols-2">
            {STYLES.map((s) => (
              <button key={s.key} type="button" aria-pressed={p.coachingStyle === s.key} onClick={() => setP({ ...p, coachingStyle: s.key })} className={cx("min-h-16 rounded-2xl border p-3 text-left", p.coachingStyle === s.key ? "border-brand bg-brand/10" : "border-line bg-surface hover:bg-surface-2")}>
                <span className="block font-semibold">{s.label}</span>
                {s.desc && <span className="text-xs text-muted">{s.desc}</span>}
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-line p-4">
            <p className="mb-1 font-semibold">Features</p>
            <Toggle label="Track body weight" description="Completely optional. Off by default." checked={weightOn} onChange={setWeightOn} />
            <Toggle label="Private progress photos" description="Stored only on this device. Never analysed or shared." checked={photosOn} onChange={setPhotosOn} />
            <Toggle label="Nutrition tracking" description="You'll choose a style — from full macros to no numbers at all." checked={nutritionOn} onChange={setNutritionOn} />
          </div>
          <Nav onBack={() => go(4)} onNext={() => void finish()} nextLabel="Conquer your day" />
        </section>
      )}
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} title="Import a private profile" />
    </div>
  );
}

function Nav({ onBack, onNext, onSkip, nextDisabled, nextLabel = "Continue" }: { onBack?: () => void; onNext: () => void; onSkip?: () => void; nextDisabled?: boolean; nextLabel?: string }) {
  return (
    <div className="space-y-3 pt-4">
      {onSkip && (
        <Button variant="primary" size="lg" className="w-full" onClick={onSkip}>
          Start using DANG IT.
        </Button>
      )}
      <div className="flex items-center justify-between gap-3">
        {onBack ? <Button variant="ghost" onClick={onBack}>Back</Button> : <span />}
        <Button variant={onSkip ? "outline" : "primary"} size={onSkip ? "md" : "lg"} onClick={onNext} disabled={nextDisabled}>
          {nextLabel}
        </Button>
      </div>
      {onSkip && <p className="text-center text-xs text-muted">You can add the rest any time in Settings. Nothing is assumed about what you skip.</p>}
    </div>
  );
}

function PreferenceFact({ label, factKey, domain }: { label: string; factKey: string; domain: "training" | "lifestyle" | "nutrition" }) {
  const { data, create, update } = useApp();
  const existing = data.facts.find((f) => f.key === factKey);
  const [v, setV] = useState(existing?.value ?? "");
  const save = async () => {
    if (!v.trim()) return;
    if (existing) await update("facts", { ...existing, value: v });
    else await create("facts", { domain, key: factKey, label, value: v, provenance: "explicit", status: "active", source: "Onboarding" });
  };
  return <Input label={label} value={v} onChange={(e) => setV(e.target.value)} onBlur={save} />;
}

function LifestyleFacts() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <PreferenceFact label="Occupation (optional)" factKey="occupation" domain="lifestyle" />
      <PreferenceFact label="Time you can usually give to yourself" factKey="available_time" domain="lifestyle" />
      <PreferenceFact label="Cooking & food storage access" factKey="cooking_access" domain="nutrition" />
      <PreferenceFact label="Food budget (optional)" factKey="food_budget" domain="nutrition" />
      <PreferenceFact label="Responsibilities (family, caring…)" factKey="responsibilities" domain="lifestyle" />
      <PreferenceFact label="Physical demands or driving at work" factKey="work_demands" domain="lifestyle" />
    </div>
  );
}
