"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bot, Lock, Send, Sparkles } from "lucide-react";
import { useApp } from "@/components/store";
import { useDerived } from "@/components/derived";
import { Badge, Button, Card, Chip, Notice, PageHeader, Toggle } from "@/components/ui";
import { answerQuestion, type AssistantAnswer } from "@/domain/assistant";
import { nextActions } from "@/domain/coach";
import { buildAIContext, type AIContextSource } from "@/domain/ai-guard";
import { evaluateExercise, isRecommendable } from "@/domain/compatibility";
import { EXERCISES } from "@/domain/exercises";
import { addDays } from "@/domain/time";
import type { AIScope } from "@/domain/types";

const SUGGESTIONS = [
  "What is one useful thing I can do today?",
  "How much protein remains?",
  "What can I buy without cooking?",
  "What should I do with 20 minutes?",
  "Which exercises fit my limitations?",
  "What can I do on a low-energy day?",
  "How has my sleep changed?",
  "What patterns exist in my logged information?",
  "What should I prepare for my GP appointment?",
];

type Turn = { q: string; rule: AssistantAnswer; ai?: { text: string; blocked: boolean; violations: string[]; model?: string; sent: AIScope[]; withheld: AIScope[] } | { error: string } };

function scopesFor(q: string): AIScope[] {
  const s = q.toLowerCase();
  const out = new Set<AIScope>(["goals"]);
  if (/eat|meal|food|protein|calorie|cook|buy|budget|hungry/.test(s)) out.add("nutrition").add("schedule");
  if (/exercise|workout|gym|train|minutes|move|walk/.test(s)) out.add("workouts").add("injuries").add("activity").add("schedule");
  if (/sleep|tired|energy|rest/.test(s)) out.add("sleep").add("wellbeing");
  if (/gp|doctor|appointment|physio|medic|thyroid|asthma/.test(s)) out.add("health").add("medication").add("injuries");
  if (/mood|stress|feel|wellbeing|pattern/.test(s)) out.add("wellbeing").add("sleep").add("activity");
  if (/journal|wrote|reflection/.test(s)) out.add("journal");
  return [...out];
}

export default function AssistantPage() {
  const app = useApp();
  const d = useDerived();
  const { data, profile, settings, today, nowHM, saveSettings, audit } = app;
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [useAI, setUseAI] = useState(false);

  useEffect(() => {
    fetch("/api/assistant").then((r) => r.json()).then((j) => setConfigured(Boolean(j.configured))).catch(() => setConfigured(false));
  }, []);

  const notRecommendable = useMemo(() => EXERCISES.filter((e) => !isRecommendable(evaluateExercise(e, d.ctx).status)).map((e) => e.id), [d.ctx]);

  const snapshot = useMemo(() => ({
    today,
    nowHM,
    proteinSoFar: d.foodToday.length ? d.totals.protein : undefined,
    proteinTarget: d.targets?.protein,
    kcalSoFar: d.foodToday.length ? d.totals.kcal : undefined,
    kcalTarget: d.targets?.kcal,
    hideCalories: settings.noNumbers.calories,
    allergies: data.allergies,
    onTheRoad: settings.modes.onTheRoad,
    ctx: d.ctx,
    equipment: profile.equipment,
    readiness: d.readiness,
    sleep: data.sleep,
    checkins: data.checkins,
    appointments: data.appointments,
    physioQuestions: data.physioProgrammes.flatMap((p) => p.questions),
    safetyActive: Boolean(d.safety),
    nextActions: nextActions({
      now: nowHM, today, profile, settings, daySchedule: d.daySchedule, checkin: d.checkin, readiness: d.readiness, safety: d.safety,
      meds: data.medications, medLogs: data.medicationLogs,
      proteinSoFar: d.foodToday.length ? d.totals.protein : undefined, proteinTarget: d.targets?.protein,
      waterSoFar: d.water, waterTarget: d.targets?.waterMl, plannedWorkout: d.plannedDay?.label,
      physioDue: data.physioProgrammes.some((p) => p.status === "active"),
      hasLoggedLunch: d.foodToday.some((f) => f.slot === "lunch"), dismissed: [],
      availableMinutes: d.checkin?.availableMinutes,
      appointmentTomorrow: data.appointments.find((a) => a.on === addDays(today, 1))?.title,
    }),
  }), [d, data, profile, settings, today, nowHM]);

  /** Summaries, not raw records: the minimum needed for a useful answer. */
  function contextSource(): AIContextSource {
    const since = addDays(today, -14);
    return {
      goals: data.goals.filter((g) => g.status === "active").map((g) => ({ title: g.title, category: g.category })),
      schedule: { today: d.daySchedule, now: nowHM, onTheRoad: settings.modes.onTheRoad, minimumDay: settings.minimumDay.active },
      nutrition: { mode: d.targets?.mode, proteinTarget: d.targets?.protein, kcalTarget: settings.noNumbers.calories ? undefined : d.targets?.kcal, today: d.foodToday.length ? { protein: Math.round(d.totals.protein), kcal: settings.noNumbers.calories ? undefined : Math.round(d.totals.kcal) } : "not recorded", allergies: data.allergies.map((a) => a.label) },
      workouts: { recent: data.workouts.filter((w) => w.on >= since).map((w) => ({ on: w.on, title: w.title, status: w.status })), excludedOrNeedsAssessment: EXERCISES.filter((e) => notRecommendable.includes(e.id)).map((e) => e.name), equipment: profile.equipment },
      injuries: { restrictions: data.restrictions.filter((r) => r.status === "active").map((r) => ({ demand: r.demand, side: r.side, kind: r.kind })), injuries: data.injuries.map((i) => ({ name: i.name, status: i.status })) },
      activity: data.activities.filter((a) => a.on >= since).map((a) => ({ on: a.on, kind: a.kind, minutes: a.minutes, steps: a.steps })),
      sleep: data.sleep.filter((s) => s.on >= since).map((s) => ({ on: s.on, minutes: s.durationMinutes, quality: s.quality })),
      wellbeing: data.checkins.filter((c) => c.on >= since).map((c) => ({ on: c.on, energy: c.physicalEnergy, mood: c.mood, stress: c.stress })),
      health: { conditions: data.conditions.map((c) => ({ name: c.name, status: c.status })), upcomingAppointments: data.appointments.filter((a) => a.on >= today).map((a) => ({ on: a.on, title: a.title, questions: a.questions })) },
      medication: data.medications.filter((m) => m.status === "active").map((m) => ({ name: m.name, verified: m.verified })),
      journal: data.journal.slice(-5).map((j) => ({ on: j.on, text: j.body.slice(0, 600) })),
    };
  }

  async function ask(question: string) {
    const text = question.trim();
    if (!text) return;
    setBusy(true);
    const rule = answerQuestion(text, snapshot);
    const turn: Turn = { q: text, rule };
    if (useAI && configured && settings.ai.enabled && !d.safety) {
      const { context, withheld } = buildAIContext(contextSource(), settings.ai.scopes, scopesFor(text));
      const sent = Object.keys(context) as AIScope[];
      try {
        const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text, context, withheld, notRecommendable }) });
        const j = await res.json();
        turn.ai = res.ok ? { ...j, sent, withheld } : { error: j.error ?? "unavailable" };
        await audit("ai_request", `Scopes sent: ${sent.join(", ") || "none"}`);
      } catch {
        turn.ai = { error: "unavailable" };
      }
    }
    setTurns((t) => [turn, ...t]);
    setQ("");
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader kicker="Insights" title="Assistant" description="Ask about your own logged information. Answers come from DANG IT.'s built-in rules unless you switch on the optional AI assistant." />

      <Card>
        <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex gap-2">
          <label htmlFor="ask" className="sr-only">Your question</label>
          <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…" maxLength={1000} className="min-h-11 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-sm" />
          <Button type="submit" variant="primary" disabled={busy || !q.trim()}><Send className="h-4 w-4" aria-hidden /> Ask</Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <Chip key={s} onClick={() => void ask(s)}>{s}</Chip>)}
        </div>
      </Card>

      <Card title="Optional AI assistant" icon={<Sparkles className="h-4 w-4" />}>
        {configured === null ? (
          <p className="text-sm text-muted">Checking…</p>
        ) : !configured ? (
          <Notice tone="info" title="Not configured">The AI assistant needs a server-side API key (see the README). Until then, every answer comes from the built-in rules — which work fully offline from your own records.</Notice>
        ) : !settings.ai.enabled ? (
          <div className="space-y-2">
            <p className="text-sm text-muted">AI access is off. Turning it on lets you send selected, minimised parts of your information to an external AI provider for a question. Journal entries and photos stay excluded unless you switch those scopes on.</p>
            <Link href="/privacy#ai" className="text-sm font-semibold text-brand underline">Review AI permissions in the Privacy centre</Link>
          </div>
        ) : (
          <div className="space-y-2">
            <Toggle checked={useAI} onChange={setUseAI} label="Also ask the AI assistant" description="Only the scopes you've allowed are sent, and only those relevant to the question. Answers pass DANG IT.'s safety checks before you see them." />
            <div className="flex flex-wrap gap-1">
              {(Object.entries(settings.ai.scopes) as [AIScope, boolean][]).map(([k, v]) => <Badge key={k} tone={v ? "success" : "subtle"}>{k}: {v ? "allowed" : "off"}</Badge>)}
            </div>
            <Button size="sm" variant="ghost" onClick={() => void saveSettings({ ...settings, ai: { ...settings.ai, enabled: false } })}><Lock className="h-3.5 w-3.5" aria-hidden /> Turn AI access off</Button>
          </div>
        )}
      </Card>

      <div className="space-y-4" aria-live="polite">
        {turns.map((t, i) => (
          <article key={turns.length - i} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm font-semibold">{t.q}</p>
            <div className="mt-3 rounded-xl bg-surface-2 p-3">
              <div className="mb-1 flex items-center gap-2 text-xs text-subtle"><Bot className="h-3.5 w-3.5" aria-hidden /> Built-in rules · not AI</div>
              <p className="text-sm">{t.rule.text}</p>
              {t.rule.bullets && t.rule.bullets.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{t.rule.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>}
              {t.rule.links && t.rule.links.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-3">{t.rule.links.map((l) => <Link key={l.href + l.label} href={l.href} className="text-sm font-semibold text-brand underline">{l.label}</Link>)}</div>
              )}
              {t.rule.sources.length > 0 && <p className="mt-2 text-xs text-subtle">Based on: {t.rule.sources.join(" · ")}</p>}
            </div>
            {t.ai && (
              <div className="mt-3 rounded-xl border border-line p-3">
                <div className="mb-1 flex items-center gap-2 text-xs text-subtle"><Sparkles className="h-3.5 w-3.5" aria-hidden /> AI assistant{"model" in t.ai && t.ai.model ? ` · ${t.ai.model}` : ""}</div>
                {"error" in t.ai ? (
                  <p className="text-sm text-muted">The AI assistant isn&apos;t available right now ({t.ai.error.replace(/_/g, " ")}). The built-in answer above still applies.</p>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap text-sm">{t.ai.text}</p>
                    {t.ai.violations.length > 0 && <Notice tone="warning" title="Safety checks changed this answer">{t.ai.violations.join(" ")}</Notice>}
                    <p className="mt-2 text-xs text-subtle">Sent: {t.ai.sent.join(", ") || "only your question"}{t.ai.withheld.length ? ` · withheld by your settings: ${t.ai.withheld.join(", ")}` : ""}</p>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
        {!turns.length && <p className="text-sm text-muted">Conversations here aren&apos;t saved. The assistant never changes your records, medications or clinician programmes.</p>}
      </div>
    </div>
  );
}
