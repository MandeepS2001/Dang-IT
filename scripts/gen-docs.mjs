#!/usr/bin/env node
// Generates docs/CAPABILITIES.md (capability registry + requirements traceability)
// from src/domain/capabilities.ts so the in-app /status page and the doc never drift.
// Run: node --no-warnings --experimental-strip-types scripts/gen-docs.mjs
import { writeFileSync } from "node:fs";
const { CAPABILITIES, STATUS_TEXT } = await import("../src/domain/capabilities.ts");

const esc = (s = "") => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const counts = {};
for (const c of CAPABILITIES) counts[c.status] = (counts[c.status] ?? 0) + 1;

let md = `# Capability registry and requirements traceability\n\n`;
md += `Generated from \`src/domain/capabilities.ts\` by \`scripts/gen-docs.mjs\`. The same data is shown in the app at **/status**.\n\n`;
md += `"Implemented" means the feature works in the device-local version and, where listed, has automated tests that were actually run. It does **not** mean production-ready, clinically reviewed or independently security-tested. See RELEASE_CHECKLIST.md.\n\n`;
md += `| Status | Count |\n|---|---|\n` + Object.entries(counts).map(([k, v]) => `| ${STATUS_TEXT[k]} | ${v} |`).join("\n") + "\n\n";
md += `| Spec § | Requirement | Status | Implementation | Tests | Notes |\n|---|---|---|---|---|---|\n`;
for (const c of CAPABILITIES) md += `| ${esc(c.spec)} | ${esc(c.name)} | ${STATUS_TEXT[c.status]} | ${esc(c.where)} | ${esc(c.tests)} | ${esc(c.note)} |\n`;
writeFileSync(new URL("../docs/CAPABILITIES.md", import.meta.url), md);
console.log(`Wrote docs/CAPABILITIES.md (${CAPABILITIES.length} entries)`);
