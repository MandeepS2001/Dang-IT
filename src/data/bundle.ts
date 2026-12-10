/**
 * Backup / export / import bundle format.
 *
 * A bundle is versioned JSON. Imports are UNTRUSTED input: every record is
 * validated (shape, id format, known collection), oversized bundles are
 * rejected, and nothing is written until the person reviews a preview and
 * chooses which collections to import.
 */
import { COLLECTION_META, COLLECTION_NAMES, type CollectionName } from "./collections";

export const BUNDLE_FORMAT = "dangit.bundle";
export const BUNDLE_VERSION = 1;
export const MAX_BUNDLE_BYTES = 25 * 1024 * 1024;
const MAX_RECORDS_PER_COLLECTION = 50_000;

export interface Bundle {
  format: typeof BUNDLE_FORMAT;
  version: number;
  exportedAt: string;
  kind: "backup" | "export" | "private_profile";
  note?: string;
  records: Partial<Record<CollectionName, Record<string, unknown>[]>>;
  /** Optional base64 photo blobs, only when the person explicitly opts in. */
  blobs?: Record<string, { mime: string; base64: string }>;
}

export function makeBundle(kind: Bundle["kind"], records: Bundle["records"], blobs?: Bundle["blobs"], note?: string): Bundle {
  return { format: BUNDLE_FORMAT, version: BUNDLE_VERSION, exportedAt: new Date().toISOString(), kind, note, records, ...(blobs ? { blobs } : {}) };
}

export interface ValidationIssue {
  collection?: string;
  index?: number;
  message: string;
}

export interface ImportPreview {
  ok: boolean;
  bundle?: Bundle;
  issues: ValidationIssue[];
  counts: { collection: CollectionName; label: string; incoming: number; valid: number; duplicates: number; sensitivity: string }[];
}

const ID_RE = /^[A-Za-z0-9_:.-]{1,80}$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function clean(value: unknown, depth = 0): unknown {
  if (depth > 12) throw new Error("Too deeply nested");
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(k)) continue; // prototype-pollution guard
      out[k] = clean(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 100_000) throw new Error("String field too long");
  return value;
}

export function parseBundle(text: string, existingIds: Partial<Record<CollectionName, Set<string>>> = {}): ImportPreview {
  const issues: ValidationIssue[] = [];
  if (text.length > MAX_BUNDLE_BYTES) return { ok: false, issues: [{ message: "File is too large to import (25 MB limit)." }], counts: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, issues: [{ message: "This isn't valid JSON." }], counts: [] };
  }
  const b = raw as Partial<Bundle>;
  if (!b || b.format !== BUNDLE_FORMAT) return { ok: false, issues: [{ message: "This isn't a DANG IT. bundle." }], counts: [] };
  if (typeof b.version !== "number" || b.version > BUNDLE_VERSION) return { ok: false, issues: [{ message: `Unsupported bundle version ${b.version}.` }], counts: [] };
  if (!b.records || typeof b.records !== "object") return { ok: false, issues: [{ message: "Bundle has no records." }], counts: [] };

  const records: Bundle["records"] = {};
  const counts: ImportPreview["counts"] = [];
  for (const [name, list] of Object.entries(b.records)) {
    if (!COLLECTION_NAMES.includes(name as CollectionName)) {
      issues.push({ collection: name, message: `Unknown section "${name}" ignored.` });
      continue;
    }
    const cname = name as CollectionName;
    if (!Array.isArray(list)) {
      issues.push({ collection: name, message: "Section is not a list; ignored." });
      continue;
    }
    if (list.length > MAX_RECORDS_PER_COLLECTION) {
      issues.push({ collection: name, message: "Too many records; section ignored." });
      continue;
    }
    const valid: Record<string, unknown>[] = [];
    let dup = 0;
    const seen = new Set<string>();
    list.forEach((r, i) => {
      try {
        if (!r || typeof r !== "object" || Array.isArray(r)) throw new Error("not an object");
        const rec = clean(r) as Record<string, unknown>;
        if (typeof rec.id !== "string" || !ID_RE.test(rec.id)) throw new Error("missing or invalid id");
        if (seen.has(rec.id)) throw new Error("duplicate id in file");
        seen.add(rec.id);
        // Never trust an owner field from a file — ownership comes from the session.
        delete rec.userId;
        delete rec.user_id;
        if (existingIds[cname]?.has(rec.id)) dup++;
        const now = new Date().toISOString();
        rec.createdAt = typeof rec.createdAt === "string" ? rec.createdAt : now;
        rec.updatedAt = typeof rec.updatedAt === "string" ? rec.updatedAt : now;
        valid.push(rec);
      } catch (e) {
        issues.push({ collection: name, index: i, message: `Record ${i + 1}: ${(e as Error).message}` });
      }
    });
    records[cname] = valid;
    const meta = COLLECTION_META[cname];
    counts.push({ collection: cname, label: meta.label, incoming: list.length, valid: valid.length, duplicates: dup, sensitivity: meta.sensitivity });
  }

  let blobs: Bundle["blobs"];
  if (b.blobs && typeof b.blobs === "object") {
    blobs = {};
    for (const [k, v] of Object.entries(b.blobs)) {
      if (!ID_RE.test(k) || !v || typeof v.base64 !== "string" || !/^image\/(jpeg|png|webp)$/.test(v.mime)) {
        issues.push({ message: `Photo ${k} ignored (unsupported).` });
        continue;
      }
      blobs[k] = { mime: v.mime, base64: v.base64 };
    }
  }
  return {
    ok: counts.some((c) => c.valid > 0),
    bundle: { format: BUNDLE_FORMAT, version: b.version, exportedAt: String(b.exportedAt ?? ""), kind: (b.kind as Bundle["kind"]) ?? "export", note: typeof b.note === "string" ? b.note.slice(0, 2000) : undefined, records, blobs },
    issues,
    counts,
  };
}

// ------------------------------------------------------------------- CSV ----

export function toCSV(rows: Record<string, unknown>[], columns?: string[]): string {
  if (!rows.length) return "";
  const cols = columns ?? Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    if (v == null) return "";
    let s = typeof v === "object" ? JSON.stringify(v) : String(v);
    // Neutralise spreadsheet formula injection.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      cur.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cur.push(field);
      rows.push(cur);
      cur = [];
      field = "";
    } else field += ch;
  }
  if (field || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}
