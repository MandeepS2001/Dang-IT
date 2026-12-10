import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/data/collections";

const dir = path.join(import.meta.dirname, "..", "supabase", "migrations");
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");

describe("schema parity with the app's collections", () => {
  it.each(COLLECTIONS.map((c) => [c.table]))("%s exists with forced RLS and owner policies", (table) => {
    expect(sql).toContain(`create table public.${table} (`);
    expect(sql).toContain(`alter table public.${table} enable row level security;`);
    expect(sql).toContain(`alter table public.${table} force row level security;`);
    expect(sql).toMatch(new RegExp(`create policy ${table}_select[\\s\\S]*?user_id = auth\\.uid\\(\\)`));
    expect(sql).toContain(`create policy ${table}_insert on public.${table} for insert to authenticated\n  with check (user_id = auth.uid());`);
  });

  it("contains no seeded personal data", () => {
    expect(sql).not.toMatch(/insert into public\./i);
  });

  it("keeps the media bucket private", () => {
    expect(sql).toMatch(/'private-media', 'private-media', false/);
  });
});
