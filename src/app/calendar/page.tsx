"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Input, Modal, PageHeader, Select, Tabs, Textarea, download, toast } from "@/components/ui";
import { addDays, dateRange, formatDateKey, hmToMinutes, startOfWeek, weekdayOfKey } from "@/domain/time";
import type { CalendarEvent } from "@/domain/types";

const CATS: CalendarEvent["category"][] = ["work", "gym", "rest", "physio", "medical", "blood_test", "refill", "meal_planning", "groceries", "business", "job", "personal", "other"];
const CAT_COLOR: Partial<Record<CalendarEvent["category"], string>> = { work: "var(--subtle)", gym: "var(--strength)", physio: "var(--recovery)", medical: "var(--info)", blood_test: "var(--info)", rest: "var(--sleep)", groceries: "var(--nutrition)", meal_planning: "var(--nutrition)", personal: "var(--wellbeing)" };

interface Occurrence { ev: CalendarEvent; on: string; derived?: boolean }

/** Expands recurring events and adds work shifts from the profile schedule. */
function occurrences(events: CalendarEvent[], days: string[], schedule: ReturnType<typeof useApp>["profile"]["workSchedule"]): Occurrence[] {
  const out: Occurrence[] = [];
  for (const d of days) {
    const wd = weekdayOfKey(d);
    for (const ev of events) {
      if (d < ev.on || (ev.until && d > ev.until)) continue;
      const r = ev.recurrence ?? "none";
      const match = r === "none" ? d === ev.on : r === "daily" ? true : r === "weekly" ? weekdayOfKey(ev.on) === wd : r === "weekdays" ? wd >= 1 && wd <= 5 : r === "monthly" ? d.slice(8) === ev.on.slice(8) : false;
      if (match) out.push({ ev, on: d });
    }
    const s = schedule[wd as 0];
    if (s?.working) out.push({ on: d, derived: true, ev: { id: `work-${d}`, createdAt: "", updatedAt: "", title: `Work${s.start ? ` ${s.start}–${s.end ?? ""}` : ""}`, category: "work", on: d, start: s.start, end: s.end } });
  }
  return out.sort((a, b) => (a.on === b.on ? hmToMinutes(a.ev.start ?? "00:00") - hmToMinutes(b.ev.start ?? "00:00") : a.on < b.on ? -1 : 1));
}

function toICS(events: CalendarEvent[]): string {
  const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const rr: Record<string, string> = { daily: "FREQ=DAILY", weekly: "FREQ=WEEKLY", weekdays: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", monthly: "FREQ=MONTHLY" };
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DANG IT.//EN"];
  for (const e of events) {
    const d = e.on.replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${e.id}@dangit.local`, `SUMMARY:${esc(e.title)}`);
    if (e.start) lines.push(`DTSTART:${d}T${e.start.replace(":", "")}00`, `DTEND:${d}T${(e.end ?? e.start).replace(":", "")}00`);
    else lines.push(`DTSTART;VALUE=DATE:${d}`);
    if (e.recurrence && e.recurrence !== "none") lines.push(`RRULE:${rr[e.recurrence]}${e.until ? `;UNTIL=${e.until.replace(/-/g, "")}` : ""}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export default function CalendarPage() {
  const { data, create, update, remove, profile, settings, today } = useApp();
  const [view, setView] = useState<"day" | "week" | "month" | "agenda">("week");
  const [anchor, setAnchor] = useState(today);
  const [ev, setEv] = useState<Partial<CalendarEvent> | null>(null);
  const weekStart = startOfWeek(anchor, settings.weekStartsOn);
  const monthStart = `${anchor.slice(0, 8)}01`;
  const days = view === "day" ? [anchor] : view === "week" ? dateRange(weekStart, addDays(weekStart, 6)) : view === "month" ? dateRange(startOfWeek(monthStart, settings.weekStartsOn), addDays(startOfWeek(monthStart, settings.weekStartsOn), 41)) : dateRange(today, addDays(today, 30));
  const occ = occurrences(data.events, days, profile.workSchedule);
  const step = view === "day" ? 1 : view === "week" ? 7 : view === "month" ? 30 : 30;
  const conflicts = (d: string) => {
    const timed = occ.filter((o) => o.on === d && o.ev.start && o.ev.end);
    return timed.some((a, i) => timed.slice(i + 1).some((b) => hmToMinutes(a.ev.start!) < hmToMinutes(b.ev.end!) && hmToMinutes(b.ev.start!) < hmToMinutes(a.ev.end!)));
  };
  const chip = (o: Occurrence) => (
    <button key={`${o.ev.id}-${o.on}`} type="button" disabled={o.derived} onClick={() => setEv(o.ev)} className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-xs" style={{ background: `color-mix(in oklab, ${CAT_COLOR[o.ev.category] ?? "var(--brand)"} 22%, transparent)` }}>
      {o.ev.start ? `${o.ev.start} ` : ""}{o.ev.title}
    </button>
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Calendar" kicker="Planner" description="Work shifts come from your schedule in Settings. Add gym sessions, appointments, refills and anything else.">
        <Button variant="primary" onClick={() => setEv({ title: "", category: "gym", on: anchor, recurrence: "none" })}>Add event</Button>
        <Button variant="outline" onClick={() => download("dangit-calendar.ics", toICS(data.events), "text/calendar")}><Download className="h-4 w-4" aria-hidden /> Export .ics</Button>
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs label="Calendar view" value={view} onChange={setView} tabs={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "agenda", label: "Agenda" }]} />
        {view !== "agenda" && (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" aria-label="Previous" onClick={() => setAnchor(addDays(anchor, -step))}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => setAnchor(today)}>Today</Button>
            <Button size="sm" variant="ghost" aria-label="Next" onClick={() => setAnchor(addDays(anchor, step))}><ChevronRight className="h-4 w-4" /></Button>
            <span className="text-sm font-semibold">{view === "month" ? new Date(`${monthStart}T12:00:00`).toLocaleDateString(profile.locale, { month: "long", year: "numeric" }) : formatDateKey(days[0], profile.locale)}</span>
          </div>
        )}
      </div>
      {view === "month" || view === "week" ? (
        <div className={`grid gap-1 ${view === "week" ? "grid-cols-1 sm:grid-cols-7" : "grid-cols-7"}`} role="grid" aria-label="Calendar">
          {days.map((d) => (
            <div key={d} role="gridcell" className={`min-h-24 rounded-xl border p-1.5 ${d === today ? "border-brand" : "border-line"} ${view === "month" && d.slice(0, 7) !== anchor.slice(0, 7) ? "opacity-50" : ""}`}>
              <button type="button" className="mb-1 flex w-full items-center justify-between text-xs font-semibold" onClick={() => { setAnchor(d); setView("day"); }}>
                <span>{formatDateKey(d, profile.locale, view === "month" ? { day: "numeric" } : { weekday: "short", day: "numeric" })}</span>
                {conflicts(d) && <span className="text-warning" title="Overlapping events">⚠</span>}
              </button>
              <div className="space-y-0.5">{occ.filter((o) => o.on === d).slice(0, view === "month" ? 3 : 8).map(chip)}</div>
              {view === "month" && occ.filter((o) => o.on === d).length > 3 && <p className="text-[11px] text-muted">+{occ.filter((o) => o.on === d).length - 3} more</p>}
            </div>
          ))}
        </div>
      ) : (
        <Card>
          {!occ.length ? <p className="text-sm text-muted">Nothing scheduled.</p> : (
            <ul className="divide-y divide-line">
              {occ.map((o) => (
                <li key={`${o.ev.id}-${o.on}`} className="flex items-center gap-3 py-2 text-sm">
                  <span className="num w-28 shrink-0 text-muted">{view === "agenda" ? formatDateKey(o.on, profile.locale) : o.ev.start ?? "All day"}</span>
                  <span className="flex-1">{o.ev.title}{o.ev.start && view === "agenda" ? ` · ${o.ev.start}` : ""}</span>
                  <Badge>{o.ev.category.replace("_", " ")}</Badge>
                  {!o.derived && <Button size="sm" variant="ghost" onClick={() => setEv(o.ev)}>Edit</Button>}
                </li>
              ))}
            </ul>
          )}
          {view === "day" && conflicts(anchor) && <p className="mt-2 text-sm text-warning">⚠ Some events overlap.</p>}
        </Card>
      )}
      <Modal open={!!ev} onClose={() => setEv(null)} title={ev?.id ? "Edit event" : "New event"}>
        {ev && (
          <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!ev.title) return; if (ev.id) await update("events", ev as CalendarEvent); else await create("events", ev as CalendarEvent); setEv(null); toast("Saved"); }}>
            <Input label="Title" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Select label="Category" value={ev.category} onChange={(e) => setEv({ ...ev, category: e.target.value as CalendarEvent["category"] })} options={CATS.map((c) => ({ value: c, label: c.replace("_", " ") }))} />
              <Input type="date" label="Date" value={ev.on} onChange={(e) => setEv({ ...ev, on: e.target.value })} />
              <Input type="time" label="Start" value={ev.start ?? ""} onChange={(e) => setEv({ ...ev, start: e.target.value || undefined })} />
              <Input type="time" label="End" value={ev.end ?? ""} onChange={(e) => setEv({ ...ev, end: e.target.value || undefined })} />
              <Select label="Repeats" value={ev.recurrence ?? "none"} onChange={(e) => setEv({ ...ev, recurrence: e.target.value as CalendarEvent["recurrence"] })} options={[{ value: "none", label: "Doesn't repeat" }, { value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "weekdays", label: "Weekdays" }, { value: "monthly", label: "Monthly" }]} />
              <Input type="date" label="Until (optional)" value={ev.until ?? ""} onChange={(e) => setEv({ ...ev, until: e.target.value || undefined })} />
            </div>
            <Textarea label="Notes" rows={2} value={ev.notes ?? ""} onChange={(e) => setEv({ ...ev, notes: e.target.value })} />
            <div className="flex gap-2">
              <Button type="submit" variant="primary">Save</Button>
              {ev.id && <Button variant="danger" onClick={async () => { await remove("events", ev.id!); setEv(null); }}>Delete</Button>}
            </div>
            <p className="text-xs text-subtle">Times are in your time zone ({profile.timeZone}). Reminders are shown in-app; background push notifications aren&apos;t available in this version.</p>
          </form>
        )}
      </Modal>
    </div>
  );
}
