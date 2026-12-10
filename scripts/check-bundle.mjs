#!/usr/bin/env node
// Scans the production build output for secrets and private canary strings.
//
// - Secret patterns are always checked (API keys, service-role keys, private keys).
// - If private/canaries.txt exists (gitignored, one string per line), every line is
//   treated as a canary: none may appear in client bundles or server output.
//
// Run after `next build`:  npm run check:bundle
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const targets = [".next/static", ".next/server", "public"].map((p) => join(root, p)).filter(existsSync);
if (!existsSync(join(root, ".next/static"))) {
  console.error("No .next/static directory. Run `npx next build` first.");
  process.exit(2);
}

const SECRET_PATTERNS = [
  [/sk-ant-[A-Za-z0-9_-]{10,}/, "Anthropic API key"],
  [/service_role/i, "Supabase service-role reference"],
  [/SUPABASE_SERVICE_ROLE/i, "Supabase service-role variable"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "Private key"],
  [/eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./, "JWT-looking token"],
  [/ANTHROPIC_API_KEY\s*[:=]\s*["'][^"']+["']/, "Inlined Anthropic key value"],
];

let canaries = [];
const canaryFile = join(root, "private/canaries.txt");
if (existsSync(canaryFile)) {
  canaries = readFileSync(canaryFile, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s.length >= 4);
}

const TEXT_EXT = /\.(js|mjs|cjs|json|html|css|txt|map|rsc|body|meta|webmanifest|svg)$/i;
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (TEXT_EXT.test(name) && st.size < 20_000_000) yield p;
  }
}

const findings = [];
let files = 0;
for (const t of targets) {
  for (const file of walk(t)) {
    files++;
    const text = readFileSync(file, "utf8");
    const isClient = file.includes(`${join(".next", "static")}`) || file.startsWith(join(root, "public"));
    for (const [re, label] of SECRET_PATTERNS) {
      // The server bundle legitimately *reads* env var names; only flag names in client output.
      if (!isClient && /service|SUPABASE_SERVICE|ANTHROPIC_API_KEY/i.test(label)) continue;
      if (re.test(text)) findings.push(`${label} in ${relative(root, file)}`);
    }
    for (const c of canaries) {
      if (text.includes(c)) findings.push(`Private canary ${JSON.stringify(c.slice(0, 3) + "…")} in ${relative(root, file)}`);
    }
  }
}

console.log(`Scanned ${files} files in ${targets.map((t) => relative(root, t)).join(", ")}; ${canaries.length} private canaries; ${SECRET_PATTERNS.length} secret patterns.`);
if (findings.length) {
  console.error("FAIL:\n" + findings.map((f) => " - " + f).join("\n"));
  process.exit(1);
}
console.log("PASS: no secrets or private canaries found.");
