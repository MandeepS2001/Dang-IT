"use client";
import { useEffect, useState } from "react";
import { Search, Star } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Button, Card, Empty, Input, Notice, PageHeader, Select, Textarea, download, toast } from "@/components/ui";
import { formatDateKey } from "@/domain/time";
import type { JournalEntry } from "@/domain/types";

const PROMPTS = ["What went well today?", "What was difficult?", "What affected your energy?", "What are you proud of?", "What would make tomorrow easier?", "How did your body feel?", "How did work affect your wellbeing?"];
const KINDS: JournalEntry["kind"][] = ["daily", "note", "gym", "nutrition", "medical", "work", "achievement", "difficult"];

export default function JournalPage() {
  const { data, create, update, remove, repo, profile, settings, today } = useApp();
  const [draft, setDraft] = useState<Partial<JournalEntry>>({ on: today, body: "", kind: "daily", tags: [], favourite: false });
  const [tagText, setTagText] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [from, setFrom] = useState("");
  const [favOnly, setFavOnly] = useState(false);

  // Drafts persist locally so a refresh or closed tab doesn't lose writing.
  useEffect(() => { repo?.getDraft<Partial<JournalEntry>>("journal").then((d) => d && d.body && setDraft(d)); }, [repo]);
  useEffect(() => { const t = setTimeout(() => repo?.putDraft("journal", draft), 600); return () => clearTimeout(t); }, [draft, repo]);

  if (!settings.features.journal) return <Empty title="Journal is turned off">Turn it on in Settings → Features.</Empty>;
  const list = [...data.journal]
    .filter((j) => (kind === "all" || j.kind === kind) && (!favOnly || j.favourite) && (!from || j.on >= from) && (`${j.title ?? ""} ${j.body} ${j.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.on === b.on ? (a.createdAt < b.createdAt ? 1 : -1) : a.on < b.on ? 1 : -1));
  const save = async () => {
    if (!draft.body?.trim()) return;
    const rec = { ...draft, tags: tagText ? tagText.split(",").map((t) => t.trim()).filter(Boolean) : draft.tags ?? [] } as JournalEntry;
    if (draft.id) await update("journal", rec);
    else await create("journal", rec);
    setDraft({ on: today, body: "", kind: "daily", tags: [], favourite: false });
    setTagText("");
    await repo?.removeDraft("journal");
    toast("Saved privately");
  };
  return (
    <div className="space-y-4">
      <PageHeader title="DANG Journal" kicker="Private reflections" description="Private by default. Journal entries are never sent to an AI service unless you explicitly allow it in AI permissions." />
      <Card title={draft.id ? "Edit entry" : "New entry"}>
        <div className="mb-2 flex flex-wrap gap-2">{PROMPTS.map((p) => <button key={p} type="button" className="rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-2" onClick={() => setDraft({ ...draft, prompt: p, title: draft.title || p })}>{p}</button>)}</div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Input aria-label="Title" placeholder="Title (optional)" value={draft.title ?? ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="sm:col-span-2" />
          <Input type="date" aria-label="Date" value={draft.on} max={today} onChange={(e) => setDraft({ ...draft, on: e.target.value })} />
        </div>
        <Textarea aria-label="Entry" className="mt-2" rows={6} placeholder={draft.prompt ?? "Write whatever is useful. All prompts are optional."} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <Select aria-label="Type" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as JournalEntry["kind"] })} options={KINDS.map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) }))} />
          <Input aria-label="Tags" placeholder="Tags, comma separated" value={tagText || draft.tags?.join(", ") || ""} onChange={(e) => setTagText(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="primary" onClick={save} disabled={!draft.body?.trim()}>Save</Button>
            {draft.id && <Button variant="ghost" onClick={() => setDraft({ on: today, body: "", kind: "daily", tags: [], favourite: false })}>Cancel</Button>}
          </div>
        </div>
        <p className="mt-1 text-xs text-subtle">Drafts autosave on this device.</p>
      </Card>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input aria-label="Search journal" className="pl-9" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select aria-label="Type filter" value={kind} onChange={(e) => setKind(e.target.value)} options={[{ value: "all", label: "All types" }, ...KINDS.map((k) => ({ value: k, label: k }))]} />
        <Input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Button variant={favOnly ? "primary" : "outline"} onClick={() => setFavOnly(!favOnly)}>Favourites</Button>
        <Button variant="ghost" onClick={() => download(`journal-${today}.json`, JSON.stringify(data.journal, null, 2))}>Export</Button>
      </div>
      <Notice tone="info">Exports contain private writing. Store them somewhere safe.</Notice>
      {!list.length ? <Empty title={data.journal.length ? "No matching entries" : "Nothing written yet"}>Your entries stay private to this profile.</Empty> : (
        <ul className="space-y-3">
          {list.map((j) => (
            <li key={j.id}>
              <Card title={j.title || formatDateKey(j.on, profile.locale)} action={<button type="button" aria-label={j.favourite ? "Unfavourite" : "Favourite"} aria-pressed={j.favourite} className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2" onClick={() => update("journal", { ...j, favourite: !j.favourite })}><Star className={`h-4 w-4 ${j.favourite ? "fill-current text-brand" : "text-muted"}`} /></button>}>
                <p className="text-xs text-muted">{formatDateKey(j.on, profile.locale)} · {j.kind}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{j.body}</p>
                {j.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{j.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>}
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { setDraft(j); setTagText(j.tags.join(", ")); window.scrollTo({ top: 0 }); }}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => confirm("Delete this entry permanently?") && remove("journal", j.id)}>Delete</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
