import { V, VRE } from './studio-version.mjs';
// Version 4.37 checks: the screen stays on while the app is used (Screen Wake Lock), in the Studio, the home bench,
// Board Talk and the Learn story labs. A pretend wake lock is put in the page so the test can see every request/release.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_wake.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, d); } };

// ---------- the rule ----------
const W = await import(pathToFileURL(path.join(root, 'site/v3/wake-lock.js')).href);
ok('rule: in front and just used -> on', W.shouldHold(true, 1000, false));
ok('rule: in front, quiet 6 minutes, no camera -> off', !W.shouldHold(true, 6 * 60000, false));
ok('rule: in front, quiet 6 minutes, camera on -> on (hand tracking needs no touches)', W.shouldHold(true, 6 * 60000, true));
ok('rule: hidden -> off, even with the camera', !W.shouldHold(false, 0, true));

// ---------- in the browser, with a pretend wake lock ----------
const FAKE = () => {
  let vis = 'visible'; window.__wake = { req: 0, rel: 0, held: false };
  Object.defineProperty(document, 'visibilityState', { get: () => vis, configurable: true });
  window.__setVis = (v) => { vis = v; document.dispatchEvent(new Event('visibilitychange')); };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
    window.__wake.req++; window.__wake.held = true; const fs = [];
    return { released: false, addEventListener: (t, f) => fs.push(f), release() { this.released = true; window.__wake.rel++; window.__wake.held = false; fs.forEach((f) => f()); return Promise.resolve(); } }; } } });
};
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const pages = [['Studio', 'v3/index.html'], ['home bench', 'v3/home/index.html'], ['Board Talk', 'v3/link/index.html'], ['Learn story lab (Y9 T1)', 'learn/y9t1-kowhai-street/index.html']];
for (const [name, url] of pages) {
  const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(base + url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__wake.held, null, { timeout: 15000 }).catch(() => {});
  ok(`${name}: screen kept on when the page opens`, await p.evaluate(() => window.__wake.held));
  await p.evaluate(() => window.__setVis('hidden')); await p.waitForTimeout(200);
  ok(`${name}: let go when the page is hidden`, await p.evaluate(() => !window.__wake.held && window.__wake.rel >= 1));
  await p.evaluate(() => window.__setVis('visible')); await p.waitForFunction(() => window.__wake.held, null, { timeout: 5000 }).catch(() => {});
  ok(`${name}: back on when the page comes back`, await p.evaluate(() => window.__wake.held && window.__wake.req >= 2));
  ok(`${name}: no page errors`, !errs.length, errs.join(' | '));
  await ctx.close();
}
// browsers without wake lock: nothing breaks
{ const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.addInitScript(() => { Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(base + 'v3/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  ok('no wake lock in the browser: Studio still opens with no errors', !errs.length, errs.join(' | ')); await ctx.close(); }
await b.close();
console.log(`wake: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
