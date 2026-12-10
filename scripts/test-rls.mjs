#!/usr/bin/env node
/**
 * Cross-account Row Level Security acceptance tests (spec §99).
 *
 * Starts a throwaway local PostgreSQL 16 cluster, installs minimal stand-ins
 * for Supabase's auth and storage schemas (auth.uid() reads the JWT subject
 * GUC exactly like Supabase), applies the real migration, then checks that two
 * synthetic accounts cannot read, change, delete or reference each other's
 * records — in both directions — and that sharing and revocation behave.
 *
 * This verifies the POLICIES. It does not verify a deployed Supabase project.
 *
 * Usage: npm run test:rls   (needs PostgreSQL 16 binaries; PG_BIN to override)
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";

const PG_BIN = process.env.PG_BIN || "/usr/lib/postgresql/16/bin";
const root = path.join(tmpdir(), `dangit-rls-${process.pid}`);
const dataDir = path.join(root, "data");
const sock = root;
const port = 54329;
const asPg = process.getuid?.() === 0 ? ["runuser", "-u", "postgres", "--"] : [];

function run(cmd, args) {
  const [c, ...a] = [...asPg, cmd, ...args];
  return execFileSync(c, a, { stdio: "pipe" }).toString();
}

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const ADMIN_ISH = "33333333-3333-4333-8333-333333333333";

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${e.message}`);
  }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

async function main() {
  if (!existsSync(path.join(PG_BIN, "initdb"))) {
    console.error(`PostgreSQL binaries not found at ${PG_BIN}. Set PG_BIN.`);
    process.exit(2);
  }
  mkdirSync(dataDir, { recursive: true });
  if (asPg.length) execFileSync("chown", ["-R", "postgres:postgres", root]);
  chmodSync(root, 0o777);
  run(path.join(PG_BIN, "initdb"), ["-D", dataDir, "-U", "postgres", "--auth=trust", "-E", "UTF8"]);
  const server = spawn(asPg[0] ?? path.join(PG_BIN, "postgres"), [...asPg.slice(1), ...(asPg.length ? [path.join(PG_BIN, "postgres")] : []), "-D", dataDir, "-k", sock, "-p", String(port), "-c", "listen_addresses="], { stdio: "ignore" });

  const conn = { host: sock, port, user: "postgres", database: "postgres" };
  let admin;
  for (let i = 0; i < 50; i++) {
    try { admin = new pg.Client(conn); await admin.connect(); break; } catch { admin = undefined; await new Promise((r) => setTimeout(r, 200)); }
  }
  if (!admin) throw new Error("Postgres did not start");

  try {
    // Minimal Supabase stand-ins.
    await admin.query(`
      create role anon nologin; create role authenticated nologin;
      create schema auth; create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
      grant usage on schema public to anon, authenticated;
      create schema storage;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text not null, owner uuid default auth.uid());
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
      grant usage on schema storage to authenticated; grant select, insert, update, delete on storage.objects to authenticated; grant execute on function storage.foldername(text) to authenticated;
      insert into auth.users values ('${A}'), ('${B}'), ('${ADMIN_ISH}');
    `);
    const migDir = new URL("../supabase/migrations/", import.meta.url);
    for (const f of readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort()) await admin.query(readFileSync(new URL(f, migDir), "utf8"));

    const tables = (await admin.query(`select tablename from pg_tables where schemaname = 'public'`)).rows.map((r) => r.tablename);

    /** Run fn as an authenticated user in a transaction that is rolled back unless keep. */
    async function as(uid, fn, keep = true) {
      const c = new pg.Client(conn);
      await c.connect();
      try {
        await c.query("begin");
        await c.query("set local role authenticated");
        await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
        const r = await fn(c);
        await c.query(keep ? "commit" : "rollback");
        return r;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        await c.end();
      }
    }
    const denied = async (p) => { try { await p; return false; } catch { return true; } };

    console.log("\nSchema");
    await check("every public table has RLS enabled and forced", async () => {
      const r = await admin.query(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and (not relrowsecurity or not relforcerowsecurity)`);
      assert(r.rowCount === 0, `without forced RLS: ${r.rows.map((x) => x.relname).join(", ")}`);
    });
    await check("every user table has select/insert/update/delete policies (audit is append-only)", async () => {
      for (const t of tables.filter((t) => t !== "sharing_permissions")) {
        const cmds = (await admin.query(`select cmd from pg_policies where schemaname='public' and tablename=$1`, [t])).rows.map((r) => r.cmd).sort().join(",");
        const want = t === "security_audit_events" ? "INSERT,SELECT" : "DELETE,INSERT,SELECT,UPDATE";
        assert(cmds === want, `${t}: ${cmds}`);
      }
    });

    // Seed one row per table for each account.
    const seed = async (uid, tag) => as(uid, async (c) => {
      for (const t of ["medications", "habits", "physio_programmes"]) await c.query(`insert into public.${t} (id, data) values ($1, '{}')`, [`${tag}_parent`]);
      for (const t of tables.filter((t) => !["sharing_permissions", "medications", "habits", "physio_programmes"].includes(t))) {
        const ref = { medication_logs: "medication_id", habit_completions: "habit_id", physio_logs: "programme_id" }[t];
        if (ref) await c.query(`insert into public.${t} (id, ${ref}, data) values ($1, $2, '{"secret":"${tag}"}')`, [`${tag}_${t}`, `${tag}_parent`]);
        else await c.query(`insert into public.${t} (id, data) values ($1, '{"secret":"${tag}"}')`, [`${tag}_${t}`]);
      }
    });
    await seed(A, "a");
    await seed(B, "b");

    for (const [me, other, otag] of [[A, B, "b"], [B, A, "a"]]) {
      const who = me === A ? "A" : "B";
      const them = me === A ? "B" : "A";
      console.log(`\nAccount ${who} → account ${them}`);
      await check(`${who} cannot SELECT any of ${them}'s rows in ${tables.length - 1} tables`, async () => {
        await as(me, async (c) => {
          for (const t of tables.filter((t) => t !== "sharing_permissions")) {
            const r = await c.query(`select count(*)::int n from public.${t} where user_id = $1 or data->>'secret' = $2`, [other, otag]);
            assert(r.rows[0].n === 0, `${t} leaked ${r.rows[0].n} rows`);
          }
        });
      });
      await check(`${who} cannot read ${them}'s weight/journal/medications by guessing ids`, async () => {
        await as(me, async (c) => {
          for (const t of ["weight_entries", "journal_entries", "medications", "lab_results", "progress_photos"]) {
            const r = await c.query(`select 1 from public.${t} where id = $1`, [`${otag}_${t}`]);
            assert(r.rowCount === 0, t);
          }
        });
      });
      await check(`${who} cannot UPDATE ${them}'s workouts`, async () => {
        const n = await as(me, (c) => c.query(`update public.workout_sessions set data = '{"hacked":true}' where id = $1`, [`${otag}_workout_sessions`]));
        assert(n.rowCount === 0, "update affected rows");
      });
      await check(`${who} cannot DELETE ${them}'s journal`, async () => {
        const n = await as(me, (c) => c.query(`delete from public.journal_entries where id = $1`, [`${otag}_journal_entries`]));
        assert(n.rowCount === 0, "delete affected rows");
        const still = await admin.query(`select 1 from public.journal_entries where id = $1`, [`${otag}_journal_entries`]);
        assert(still.rowCount === 1, "row gone");
      });
      await check(`${who} cannot INSERT rows owned by ${them} (browser-supplied user_id rejected)`, async () => {
        assert(await denied(as(me, (c) => c.query(`insert into public.weight_entries (id, user_id, data) values ('forged', $1, '{}')`, [other]))), "insert allowed");
      });
      await check(`${who} cannot move own row to ${them} by UPDATE of user_id`, async () => {
        assert(await denied(as(me, (c) => c.query(`update public.weight_entries set user_id = $1`, [other]))), "update allowed");
      });
      await check(`${who} cannot reference ${them}'s medication from own medication log`, async () => {
        assert(await denied(as(me, (c) => c.query(`insert into public.medication_logs (id, medication_id, data) values ('x', $1, '{}')`, [`${otag}_parent`]))), "cross-user reference accepted");
      });
      await check(`${who} cannot read or create storage objects under ${them}'s folder`, async () => {
        await admin.query(`insert into storage.objects (bucket_id, name, owner) values ('private-media', $1, $2) on conflict do nothing`, [`${other}/photo.jpg`, other]);
        const r = await as(me, (c) => c.query(`select 1 from storage.objects where name like $1`, [`${other}/%`]));
        assert(r.rowCount === 0, "read other folder");
        assert(await denied(as(me, (c) => c.query(`insert into storage.objects (bucket_id, name) values ('private-media', $1)`, [`${other}/evil.jpg`]))), "upload to other folder allowed");
      });
    }

    console.log("\nAnonymous & admin boundaries");
    await check("an unauthenticated request sees nothing", async () => {
      const r = await as(null, (c) => c.query(`select count(*)::int n from public.weight_entries`));
      assert(r.rows[0].n === 0, "anon saw rows");
    });
    await check("a different signed-in account (e.g. founder/admin) sees nothing by default", async () => {
      const r = await as(ADMIN_ISH, (c) => c.query(`select count(*)::int n from public.journal_entries`));
      assert(r.rows[0].n === 0, "saw rows");
    });
    await check("audit log is append-only for users", async () => {
      const u = await as(A, (c) => c.query(`update public.security_audit_events set data = '{}'`)).catch(() => ({ rowCount: -1 }));
      assert(u.rowCount <= 0, "update affected rows");
      const d = await as(A, (c) => c.query(`delete from public.security_audit_events`)).catch(() => ({ rowCount: -1 }));
      assert(d.rowCount <= 0, "delete affected rows");
    });

    console.log("\nSharing & revocation");
    await check("without a grant, B cannot see A's calendar", async () => {
      const r = await as(B, (c) => c.query(`select 1 from public.calendar_events where user_id = $1`, [A]));
      assert(r.rowCount === 0, "visible");
    });
    await as(A, (c) => c.query(`insert into public.sharing_permissions (grantee_id, capability) values ($1, 'calendar')`, [B]));
    await check("after A grants 'calendar', B sees A's calendar — and nothing else", async () => {
      const r = await as(B, (c) => c.query(`select 1 from public.calendar_events where user_id = $1`, [A]));
      assert(r.rowCount === 1, `calendar rows ${r.rowCount}`);
      for (const t of ["weight_entries", "journal_entries", "medications", "progress_photos", "daily_checkins", "grocery_items"]) {
        const x = await as(B, (c) => c.query(`select 1 from public.${t} where user_id = $1`, [A]));
        assert(x.rowCount === 0, `${t} leaked`);
      }
    });
    await check("B cannot edit A's shared calendar", async () => {
      const r = await as(B, (c) => c.query(`update public.calendar_events set data = '{}' where user_id = $1`, [A]));
      assert(r.rowCount === 0, "edited");
    });
    await check("B cannot grant themselves access to A's data", async () => {
      assert(await denied(as(B, (c) => c.query(`insert into public.sharing_permissions (owner_id, grantee_id, capability) values ($1, $2, 'groceries')`, [A, B]))), "self-grant allowed");
    });
    await as(A, (c) => c.query(`update public.sharing_permissions set revoked_at = now() where grantee_id = $1`, [B]));
    await check("after revocation, B can no longer see A's calendar", async () => {
      const r = await as(B, (c) => c.query(`select 1 from public.calendar_events where user_id = $1`, [A]));
      assert(r.rowCount === 0, "still visible");
    });

    console.log("\nAccount deletion");
    await check("deleting an account removes all of its rows", async () => {
      await admin.query(`delete from auth.users where id = $1`, [B]);
      for (const t of tables) {
        const col = t === "sharing_permissions" ? "owner_id" : "user_id";
        const r = await admin.query(`select count(*)::int n from public.${t} where ${col} = $1`, [B]);
        assert(r.rows[0].n === 0, `${t} kept ${r.rows[0].n}`);
      }
    });
  } finally {
    await admin.end().catch(() => {});
    server.kill("SIGINT");
    await new Promise((r) => setTimeout(r, 500));
    rmSync(root, { recursive: true, force: true });
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
