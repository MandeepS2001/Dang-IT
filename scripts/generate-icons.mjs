// Renders PNG icons from the SVG brand mark using the pre-installed Playwright Chromium.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const svg = readFileSync(path.join(root, "public/icons/favicon.svg"), "utf8");
const mask = readFileSync(path.join(root, "public/icons/maskable.svg"), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const shot = async (markup, size, file, pad = 0) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:#141615"><div style="padding:${pad}px">${markup.replace("<svg ", `<svg width="${size - pad * 2}" height="${size - pad * 2}" `)}</div></body></html>`);
  await page.screenshot({ path: path.join(root, "public/icons", file), omitBackground: false });
};
await shot(svg, 192, "icon-192.png");
await shot(svg, 512, "icon-512.png");
await shot(mask, 512, "maskable-512.png");
await shot(svg, 180, "apple-touch-icon.png", 0);
await shot(svg, 32, "favicon-32.png");
// Splash / social card
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:#141615;color:#F3F3ED;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box">
${svg.replace("<svg ", '<svg width="96" height="96" ')}
<div style="font-size:120px;font-weight:900;letter-spacing:-0.05em;margin-top:28px">DANG IT<span style="color:#C6F36B">.</span></div>
<div style="font-size:40px;font-weight:600;margin-top:8px">Feel good. Live better.</div>
<div style="font-size:28px;color:#89948B;margin-top:12px">Conquer your day.</div></body></html>`);
await page.screenshot({ path: path.join(root, "public/icons/social-card.png") });
await browser.close();
console.log("icons generated");
