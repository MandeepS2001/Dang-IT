"use client";
import { useState } from "react";
import { Database, Download, FileUp, History, KeyRound, LogOut, Shield, Sparkles, Trash2 } from "lucide-react";
import { useApp, useStore } from "@/components/store";
import { Badge, Button, Card, Grid, Input, Modal, Notice, PageHeader, Toggle, download, toast } from "@/components/ui";
import { ImportDialog } from "@/components/import-dialog";
import { COLLECTIONS, type CollectionName } from "@/data/collections";
import type { AIScope } from "@/domain/types";

const SCOPE_LABEL: Record<AIScope, string> = {
  goals: "Goals", schedule: "Schedule", workouts: "Workouts & exclusions", nutrition: "Nutrition", activity: "Activity", sleep: "Sleep",
  health: "Health records", medication: "Medication", injuries: "Injuries & restrictions", journal: "Journal", photos: "Photos", wellbeing: "Mood & energy",
};

function toCsv(rows: Record<string, unknown>[]): string {
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export default function PrivacyPage() {
  const { data, settings, saveSettings, exportBundle, audit, today, mode, profile } = useApp();
  const { deviceProfiles, profileId, switchProfile, deleteProfile } = useStore();
  const [importOpen, setImportOpen] = useState(false);
  const [includePhotos, setIncludePhotos] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const me = deviceProfiles.find((p) => p.id === profileId);

  async function backup() {
    const b = await exportBundle("backup", undefined, includePhotos);
    download(`dangit-backup-${today}.json`, JSON.stringify(b));
    await audit("backup_exported", includePhotos ? "with photos" : "without photos");
    toast("Backup downloaded. Keep it somewhere private.");
  }

  async function exportOne(name: CollectionName, fmt: "json" | "csv") {
    const rows = (data[name] as unknown as Record<string, unknown>[]) ?? [];
    if (fmt === "json") download(`dangit-${name}-${today}.json`, JSON.stringify(await exportBundle("export", [name]), null, 2));
    else download(`dangit-${name}-${today}.csv`, toCsv(rows), "text/csv");
    await audit("export", `${name} (${fmt})`);
  }

  async function setScope(k: AIScope, v: boolean) {
    await saveSettings({ ...settings, ai: { ...settings.ai, scopes: { ...settings.ai.scopes, [k]: v } } });
    await audit("ai_permission_changed", `${k}: ${v ? "allowed" : "revoked"}`);
  }

  const auditRows = [...data.audit].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 50);

  return (
    <div className="space-y-6">
      <PageHeader kicker="You" title="Privacy centre" description="What's collected, where it lives, who can see it, and how to take it with you or delete it." />

      <Card title="Where your information lives" icon={<Database className="h-4 w-4" />}>
        {mode === "local" ? (
          <ul className="space-y-1 text-sm text-muted">
            <li>• <strong className="text-fg">On this device only</strong>, in this browser&apos;s storage (IndexedDB), separated per person on this device.</li>
            <li>• Not sent to any server. No analytics, no advertising trackers, no session recording.</li>
            <li>• Not encrypted by DANG IT. itself — protection comes from your device lock and browser profile. This is not production-grade multi-user security: anyone with access to this browser profile can open it.</li>
            <li>• Browsers can clear site storage (low disk space, &quot;clear browsing data&quot;, private windows). <strong className="text-fg">Make regular backups.</strong></li>
            <li>• The optional AI assistant only receives what you allow below, and only when you ask it a question.</li>
          </ul>
        ) : (
          <p className="text-sm text-muted">Stored in your DANG IT. cloud account (Supabase, Postgres with Row Level Security). Encrypted in transit (TLS) and at rest by the provider. Not end-to-end encrypted.</p>
        )}
        <p className="mt-2 text-xs text-subtle">DANG IT. never sells health information or builds advertising profiles from it.</p>
      </Card>

      <Grid>
        <Card title="Backup & restore" icon={<Download className="h-4 w-4" />}>
          <p className="text-sm text-muted">A full backup of this profile as a JSON file.</p>
          <div className="mt-2"><Toggle checked={includePhotos} onChange={setIncludePhotos} label="Include progress photos" description="Makes the file larger and more sensitive. Off by default." /></div>
          <Notice tone="warning">Backups contain sensitive health information. Store them somewhere private.</Notice>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void backup()}><Download className="h-4 w-4" aria-hidden /> Download backup</Button>
            <Button onClick={() => setImportOpen(true)}><FileUp className="h-4 w-4" aria-hidden /> Restore or import</Button>
          </div>
        </Card>

        <Card title="Privacy settings" icon={<Shield className="h-4 w-4" />}>
          <div className="space-y-3">
            <Toggle checked={settings.privacyMode} onChange={(v) => void saveSettings({ ...settings, privacyMode: v })} label="Privacy mode" description="Blurs numbers on screen (weight, nutrition, health values) until you hover, focus or press on them — useful in public." />
            <Toggle checked={settings.notifications.privatePreviews} onChange={(v) => void saveSettings({ ...settings, notifications: { ...settings.notifications, privatePreviews: v } })} label="Private reminder previews" description="Reminders never show medication names or health details in previews." />
            <Toggle checked={settings.features.photos} onChange={(v) => void saveSettings({ ...settings, features: { ...settings.features, photos: v } })} label="Progress photos feature" />
            <Toggle checked={settings.blurPhotos} onChange={(v) => void saveSettings({ ...settings, blurPhotos: v })} label="Blur photo thumbnails" />
            <Toggle checked={settings.features.medical} onChange={(v) => void saveSettings({ ...settings, features: { ...settings.features, medical: v } })} label="Medical records feature" />
            <Toggle checked={settings.features.journal} onChange={(v) => void saveSettings({ ...settings, features: { ...settings.features, journal: v } })} label="Journal feature" />
          </div>
        </Card>
      </Grid>

      <Card title="AI permissions" icon={<Sparkles className="h-4 w-4" />} id="ai">
        <Toggle checked={settings.ai.enabled} onChange={async (v) => { await saveSettings({ ...settings, ai: { ...settings.ai, enabled: v } }); await audit("ai_access", v ? "enabled" : "disabled"); }} label="Allow the optional AI assistant" description="When on, the assistant may receive a minimised summary of the areas you allow below — only when you ask it something. When off, nothing is ever sent." />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(Object.keys(SCOPE_LABEL) as AIScope[]).map((k) => (
            <Toggle key={k} disabled={!settings.ai.enabled || k === "photos"} checked={settings.ai.scopes[k]} onChange={(v) => void setScope(k, v)} label={SCOPE_LABEL[k]}
              description={k === "photos" ? "Photos are never sent by this version." : k === "journal" ? "Off by default. Only the last few entries, shortened." : undefined} />
          ))}
        </div>
        <p className="mt-2 text-xs text-subtle">Permissions are applied where data is gathered for the request, not just hidden on screen. Revoking a permission stops future sharing; anything already sent to the provider can&apos;t be recalled.</p>
      </Card>

      <Card title="Export by area" icon={<Download className="h-4 w-4" />}>
        <div className="divide-y divide-line">
          {COLLECTIONS.filter((c) => !c.singleton && c.name !== "audit").map((c) => (
            <div key={c.name} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm">{c.label} <span className="text-subtle">({(data[c.name] as unknown[]).length})</span> {c.sensitivity !== "standard" && <Badge tone={c.sensitivity === "highly_sensitive" ? "danger" : "warning"}>{c.sensitivity === "highly_sensitive" ? "highly sensitive" : "health"}</Badge>}</span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => void exportOne(c.name, "csv")} disabled={!(data[c.name] as unknown[]).length}>CSV</Button>
                <Button size="sm" variant="ghost" onClick={() => void exportOne(c.name, "json")} disabled={!(data[c.name] as unknown[]).length}>JSON</Button>
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Grid>
        <Card title="Sessions & connected services" icon={<KeyRound className="h-4 w-4" />}>
          <p className="text-sm text-muted">{mode === "local" ? `This device: profile “${me?.label ?? profile.preferredName}”. There are no accounts, sessions or connected services in the device-only version.` : "Active sessions and connected services are managed by your account."}</p>
          <p className="mt-2 text-sm text-muted">Other people on this device: {deviceProfiles.length - 1}. Each profile has its own separate database.</p>
          <Button className="mt-3" onClick={() => void switchProfile(null)}><LogOut className="h-4 w-4" aria-hidden /> Leave this profile</Button>
          <p className="mt-1 text-xs text-subtle">Returns to the profile picker. Data stays on this device; it is not locked by a password in this version.</p>
        </Card>
        <Card title="Delete this profile" icon={<Trash2 className="h-4 w-4" />} tone="danger">
          <p className="text-sm text-muted">Permanently deletes every record and photo for this profile from this device. Download a backup first if you might want it. Backups you&apos;ve already downloaded aren&apos;t affected — delete those yourself.</p>
          <Button className="mt-3" variant="danger" onClick={() => setDeleteOpen(true)}>Delete profile…</Button>
        </Card>
      </Grid>

      <Card title="Security & privacy log" icon={<History className="h-4 w-4" />}>
        {!auditRows.length ? <p className="text-sm text-muted">No events yet.</p> : (
          <ul className="space-y-1 text-sm">{auditRows.map((a) => <li key={a.id} className="flex gap-3"><span className="tabular-nums text-subtle">{a.at.slice(0, 16).replace("T", " ")}</span><span>{a.action.replace(/_/g, " ")}{a.detail ? ` — ${a.detail}` : ""}</span></li>)}</ul>
        )}
      </Card>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} title="Restore or import" />
      <Modal open={deleteOpen} onClose={() => { setDeleteOpen(false); setConfirmText(""); }} title="Delete this profile?">
        <p className="text-sm text-muted">This can&apos;t be undone. Type <strong>DELETE</strong> to confirm.</p>
        <Input className="mt-2" label="Confirmation" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        <div className="mt-3 flex gap-2">
          <Button variant="danger" disabled={confirmText !== "DELETE" || !profileId} onClick={async () => { if (profileId) await deleteProfile(profileId); }}>Delete permanently</Button>
          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button>
        </div>
      </Modal>
    </div>
  );
}
