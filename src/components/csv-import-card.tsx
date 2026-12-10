"use client";
import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { uid, useApp } from "./store";
import { Button, Card, Notice, Select, toast } from "./ui";
import { makeBundle, parseCSV } from "@/data/bundle";
import { importSleep, importSteps, importWeights, type CsvKind } from "@/data/csv-import";
import type { CollectionName } from "@/data/collections";

const MAX_BYTES = 5_000_000;
const COLLECTION: Record<CsvKind, CollectionName> = { weight: "weights", steps: "activities", sleep: "sleep" };
const HELP: Record<CsvKind, string> = {
  weight: "Columns: date, weight. Dates as YYYY-MM-DD or DD/MM/YYYY.",
  steps: "Columns: date, steps — one row per day.",
  sleep: "Columns: date (the day you woke), and any of bedtime, wake (HH:mm), hours or minutes, quality (1–5).",
};

type Preview = { records: Record<string, unknown>[]; issues: string[]; duplicates: number; total: number };

/**
 * Import weight, steps or sleep from a CSV exported by a scale, phone or
 * wearable app. Shows a preview with row-level problems and duplicates before
 * anything is written; imported rows are marked as imported.
 */
export function CsvImportCard() {
  const { data, today, profile, importBundle, audit } = useApp();
  const [kind, setKind] = useState<CsvKind>("weight");
  const [unit, setUnit] = useState<"kg" | "lb">(profile.units.weight);
  const [preview, setPreview] = useState<Preview>();
  const [fileName, setFileName] = useState("");

  async function onFile(file: File | undefined) {
    setPreview(undefined);
    if (!file) return;
    if (file.size > MAX_BYTES) return toast("That file is larger than 5 MB.");
    setFileName(file.name);
    const rows = parseCSV(await file.text());
    const res =
      kind === "weight" ? importWeights(rows, unit, today, data.weights) : kind === "steps" ? importSteps(rows, today, data.activities) : importSleep(rows, today, data.sleep);
    setPreview(res as Preview);
  }

  async function confirm() {
    if (!preview?.records.length) return;
    const name = COLLECTION[kind];
    const now = new Date().toISOString();
    const records = preview.records.map((r) => ({ ...r, id: uid(), createdAt: now, updatedAt: now }));
    const n = await importBundle(makeBundle("export", { [name]: records }), [name], "skip_existing");
    await audit("csv_import", `${kind}: ${n} rows`);
    toast(`Imported ${n} ${kind} ${n === 1 ? "entry" : "entries"}.`);
    setPreview(undefined);
    setFileName("");
  }

  return (
    <Card title="Import from CSV" icon={<FileSpreadsheet className="h-4 w-4" />}>
      <p className="text-sm text-muted">Bring in history from a scale, phone or wearable app that can export CSV. A web app can't read Apple Health or other wearables directly.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Select label="What's in the file" value={kind} onChange={(e) => { setKind(e.target.value as CsvKind); setPreview(undefined); setFileName(""); }} options={[{ value: "weight", label: "Weight" }, { value: "steps", label: "Daily steps" }, { value: "sleep", label: "Sleep" }]} />
        {kind === "weight" && <Select label="Weight unit in the file" value={unit} onChange={(e) => { setUnit(e.target.value as "kg" | "lb"); setPreview(undefined); setFileName(""); }} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />}
      </div>
      <p className="mt-2 text-xs text-subtle">{HELP[kind]}</p>
      <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2 focus-within:outline focus-within:outline-2 focus-within:outline-brand">
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        {fileName ? `Chosen: ${fileName}` : "Choose CSV file"}
      </label>
      {preview && (
        <div className="mt-3 space-y-2" aria-live="polite">
          <p className="text-sm">
            <strong className="tabular-nums">{preview.records.length}</strong> of {preview.total} rows ready to import
            {preview.duplicates > 0 && <> · {preview.duplicates} already recorded (skipped)</>}
            {preview.issues.length > 0 && <> · {preview.issues.length} with problems</>}
          </p>
          {preview.issues.length > 0 && (
            <Notice tone="warning" title="Rows that won't be imported">
              <ul className="list-disc pl-4">
                {preview.issues.slice(0, 8).map((x) => <li key={x}>{x}</li>)}
                {preview.issues.length > 8 && <li>…and {preview.issues.length - 8} more</li>}
              </ul>
            </Notice>
          )}
          <div className="flex gap-2">
            <Button variant="primary" disabled={!preview.records.length} onClick={() => void confirm()}>Import {preview.records.length}</Button>
            <Button variant="ghost" onClick={() => { setPreview(undefined); setFileName(""); }}>Cancel</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
