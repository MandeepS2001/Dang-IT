"use client";
import { useState } from "react";
import { useApp } from "./store";
import { Badge, Button, Modal, Notice, toast } from "./ui";
import { parseBundle, type ImportPreview } from "@/data/bundle";
import type { CollectionName } from "@/data/collections";

/** Import a backup, export or private profile bundle with preview and selective import. */
export function ImportDialog({ open, onClose, title = "Import data" }: { open: boolean; onClose: () => void; title?: string }) {
  const { data, importBundle } = useApp();
  const [preview, setPreview] = useState<ImportPreview>();
  const [selected, setSelected] = useState<CollectionName[]>([]);
  const [mode, setMode] = useState<"skip_existing" | "overwrite">("skip_existing");
  const [busy, setBusy] = useState(false);

  const onFile = async (f: File) => {
    const text = await f.text();
    const existing = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, new Set((v as { id: string }[]).map((r) => r.id))]));
    const p = parseBundle(text, existing);
    setPreview(p);
    setSelected(p.counts.filter((c) => c.valid > 0).map((c) => c.collection));
  };

  const close = () => {
    setPreview(undefined);
    setSelected([]);
    onClose();
  };

  return (
    <Modal open={open} onClose={close} title={title} wide>
      {!preview ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">Choose a DANG IT. backup or profile file (.json). Nothing is saved until you review it and confirm. Files are treated as untrusted: unknown sections and invalid records are ignored, and any owner identifiers in the file are discarded.</p>
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2 p-4 text-sm font-semibold hover:bg-surface-3">
            Select file
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        </div>
      ) : (
        <div className="space-y-4">
          {preview.bundle?.kind === "private_profile" && (
            <Notice tone="info" title="Private profile file">
              Items marked as awaiting confirmation will appear in <strong>What DANG IT. knows</strong> for you to confirm. Medication doses marked unverified stay unverified and reminders stay off.
            </Notice>
          )}
          {preview.bundle?.note && <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">{preview.bundle.note}</p>}
          {!preview.ok && <Notice tone="danger" title="Can't import this file">{preview.issues[0]?.message}</Notice>}
          {preview.counts.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Choose what to import</legend>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {preview.counts.map((c) => (
                  <li key={c.collection} className="flex items-center gap-3 px-3 py-2">
                    <input
                      id={`imp-${c.collection}`}
                      type="checkbox"
                      checked={selected.includes(c.collection)}
                      disabled={!c.valid}
                      onChange={(e) => setSelected((s) => (e.target.checked ? [...s, c.collection] : s.filter((x) => x !== c.collection)))}
                    />
                    <label htmlFor={`imp-${c.collection}`} className="flex-1 text-sm">
                      {c.label}
                    </label>
                    {c.sensitivity !== "standard" && <Badge tone="warning">{c.sensitivity === "highly_sensitive" ? "Highly sensitive" : "Health"}</Badge>}
                    <span className="num text-xs text-muted">
                      {c.valid}/{c.incoming}
                      {c.duplicates ? ` · ${c.duplicates} already here` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {preview.issues.length > 0 && (
            <details className="text-xs text-muted">
              <summary className="cursor-pointer">{preview.issues.length} item(s) skipped</summary>
              <ul className="mt-1 list-disc pl-5">
                {preview.issues.slice(0, 50).map((i, k) => (
                  <li key={k}>{i.collection ? `${i.collection}: ` : ""}{i.message}</li>
                ))}
              </ul>
            </details>
          )}
          <fieldset className="text-sm">
            <legend className="mb-1 font-semibold">If a record already exists</legend>
            <label className="mr-4 inline-flex items-center gap-2"><input type="radio" checked={mode === "skip_existing"} onChange={() => setMode("skip_existing")} /> Keep what's here</label>
            <label className="inline-flex items-center gap-2"><input type="radio" checked={mode === "overwrite"} onChange={() => setMode("overwrite")} /> Replace with file</label>
          </fieldset>
          <div className="flex gap-2">
            <Button
              variant="primary"
              disabled={!preview.ok || !selected.length || busy}
              onClick={async () => {
                setBusy(true);
                const n = await importBundle(preview.bundle!, selected, mode);
                setBusy(false);
                toast(`Imported ${n} records`);
                close();
              }}
            >
              Import selected
            </Button>
            <Button onClick={close}>Cancel</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
