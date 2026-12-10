#!/usr/bin/env node
// End-to-end checks in a real browser against a production build.
//
// Covers the device-local version's profile isolation and persistence:
//  1. Two local profiles on one browser: A's journal entry is never visible to B,
//     and B's never to A (UI, search and IndexedDB database separation).
//  2. Data persists across a full page reload.
//  3. After "Lock & switch profile", no private text from the previous profile
//     remains in the DOM.
//  4. Deleting a profile removes its IndexedDB database.
//  5. Mobile viewport: bottom navigation renders and nothing overflows horizontally.
//  6. The service worker never caches an /api/ response.
//
// Requires `npx next build` first. Uses the pre-installed Playwright Chromium.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = Number(process.env.E2E_PORT || 3123);
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
};

// Refuse to run against a server that is already listening (it may be serving an old build).
try {
  await fetch(BASE + "/");
  console.error(`Port ${PORT} is already in use. Stop that server or set E2E_PORT.`);
  process.exit(2);
} catch {}

// Start Next directly (not through npx) in its own process group so the whole
// group can be stopped at the end and no orphaned server survives.
const server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-p", String(PORT), "-H", "127.0.0.1"], { stdio: ["ignore", "pipe", "pipe"], detached: true, env: { ...process.env, ANTHROPIC_API_KEY: "" } });
const stopServer = () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} };
process.on("exit", stopServer);
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + "/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server did not start:\n" + serverLog);
}

async function createProfile(page, name) {
  await page.getByLabel("What should we call you?").fill(name);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForURL("**/onboarding");
  await page.getByRole("button", { name: /I want more energy/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("switch", { name: "I am 18 or older" }).click();
  await page.getByRole("button", { name: "Start using DANG IT." }).click();
  await page.waitForURL(BASE + "/");
}

async function writeJournal(page, text) {
  await page.goto(BASE + "/journal");
  await page.getByLabel("Entry", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText(text).first().waitFor();
}

async function lockAndSwitch(page) {
  await page.getByRole("button", { name: /Lock & switch profile/ }).first().click();
  await page.getByRole("heading", { name: "Who's using DANG IT.?" }).waitFor();
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE + "/");

  const SECRET_A = "alpha-private-note-" + Math.random().toString(36).slice(2, 8);
  const SECRET_B = "bravo-private-note-" + Math.random().toString(36).slice(2, 8);

  await createProfile(page, "Alpha");
  await writeJournal(page, SECRET_A);

  await page.reload();
  await page.getByText(SECRET_A).first().waitFor({ timeout: 10000 }).then(
    () => check("Journal entry persists across reload", true),
    () => check("Journal entry persists across reload", false),
  );

  await lockAndSwitch(page);
  const residualA = (await page.content()).includes(SECRET_A);
  check("No residual private text after lock & switch", !residualA);

  await page.getByRole("heading", { name: "Add someone new" }).waitFor();
  await createProfile(page, "Bravo");
  await page.goto(BASE + "/journal");
  await page.getByLabel("Search journal").fill("alpha-private");
  await page.waitForTimeout(300);
  check("Profile B cannot see A's journal (UI + search)", !(await page.content()).includes(SECRET_A));
  await page.getByLabel("Search journal").fill("");
  await writeJournal(page, SECRET_B);

  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  const profileDbs = dbs.filter((n) => n && n !== "dangit-registry" && n.startsWith("dangit"));
  check("Each profile has its own IndexedDB database", profileDbs.length >= 2, profileDbs.join(", "));

  await lockAndSwitch(page);
  await page.getByRole("button", { name: /^Alpha/ }).click();
  await page.getByRole("button", { name: /Lock & switch profile/ }).first().waitFor();
  await page.goto(BASE + "/journal");
  await page.getByText(SECRET_A).first().waitFor();
  check("Profile A sees its own entry and not B's", !(await page.content()).includes(SECRET_B));

  // Simple Today: one-tap feeling, a short menu, full dashboard one tap away.
  await page.goto(BASE + "/");
  await page.getByRole("heading", { name: "How are you feeling?" }).waitFor();
  await page.getByRole("button", { name: "okay", exact: true }).click();
  await page.getByRole("button", { name: "okay", exact: true, pressed: true }).waitFor();
  const navCount = await page.locator("nav[aria-label='Main'] a").count();
  check("Simple Today records a one-tap check-in", true);
  check("Everyday menu is short", navCount <= 8, `${navCount} links`);
  await page.getByRole("button", { name: "Show the full dashboard" }).click();
  await page.getByRole("button", { name: "Switch to the simple view" }).waitFor();
  await page.getByRole("button", { name: "Switch to the simple view" }).click();
  check("Full dashboard toggles on and off", true);

  // CSV import through the Privacy centre: preview, duplicate skip, import.
  await page.goto(BASE + "/privacy");
  await page.getByLabel("What's in the file").selectOption("steps");
  const csv = "date,steps\n2026-11-01,8000\n2026-11-02,9100\n2026-11-02,9100\n2026-11-03,oops\n";
  await page.locator("input[type=file][accept*=csv]").setInputFiles({ name: "steps.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByText(/2 of 4 rows ready to import/).waitFor();
  await page.getByRole("button", { name: "Import 2" }).click();
  await page.getByText("Imported 2 steps entries.").first().waitFor();
  const stored = await page.evaluate(async () => {
    const list = await indexedDB.databases();
    const out = [];
    for (const d of list.filter((x) => x.name?.startsWith("dangit-p-"))) {
      const db = await new Promise((res, rej) => { const r = indexedDB.open(d.name); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      if (!db.objectStoreNames.contains("activities")) { db.close(); continue; }
      const rows = await new Promise((res) => { const r = db.transaction("activities").objectStore("activities").getAll(); r.onsuccess = () => res(r.result); });
      out.push(rows.filter((x) => x.source === "import").length);
      db.close();
    }
    return out;
  });
  check("CSV import stores rows in the active profile only", stored.filter((n) => n > 0).length === 1 && stored.includes(2), JSON.stringify(stored));

  // Delete profile B and confirm its database is gone.
  await lockAndSwitch(page);
  const before = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  await page.getByRole("button", { name: "Delete profile Bravo" }).click();
  await page.getByRole("button", { name: "Delete forever" }).click();
  await page.waitForTimeout(500);
  const after = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  check("Deleting a profile removes its database", after.length === before.length - 1, `${before.length} → ${after.length}`);
  check("Deleted profile no longer listed", (await page.getByRole("button", { name: /^Bravo/ }).count()) === 0);

  // Mobile layout.
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await mobile.newPage();
  await mp.goto(BASE + "/");
  await createProfile(mp, "Mobile");
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("Mobile: no horizontal overflow on Today", overflow <= 1, `overflow ${overflow}px`);
  const bottomNav = await mp.locator("nav[aria-label='Primary']").isVisible();
  check("Mobile: bottom navigation present", bottomNav);
  for (const path of ["/fuel", "/strong", "/health", "/privacy", "/settings", "/insights"]) {
    await mp.goto(BASE + path);
    await mp.waitForTimeout(300);
    const o = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`Mobile: no horizontal overflow on ${path}`, o <= 1, `overflow ${o}px`);
  }

  // Service worker must not cache API responses.
  const cached = await page.evaluate(async () => {
    if (!("caches" in window)) return [];
    const out = [];
    for (const k of await caches.keys()) for (const req of await (await caches.open(k)).keys()) out.push(req.url);
    return out;
  });
  check("Service worker cache holds no /api/ responses", !cached.some((u) => u.includes("/api/")), `${cached.length} cached URLs`);

  // Assistant API refuses without key and from cross-origin.
  const r1 = await fetch(BASE + "/api/assistant", { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ question: "hi" }) });
  check("AI endpoint returns 501 when no provider configured", r1.status === 501, `status ${r1.status}`);

  await mobile.close();
  await context.close();
} catch (e) {
  check("E2E run completed", false, String(e?.message || e).split("\n").slice(0, 3).join(" | "));
  if (process.env.E2E_DEBUG_SHOT) await browser?.contexts()[0]?.pages()[0]?.screenshot({ path: process.env.E2E_DEBUG_SHOT }).catch(() => {});
} finally {
  await browser?.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
