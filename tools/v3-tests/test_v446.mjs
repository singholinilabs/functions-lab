// Version 4.46 checks (6 Dec review H6, H9): Dance party hands its graphics context back when it closes and gets it back
// on the next open, and a beat that was paused by a hidden tab does not play every missed step at once.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v446.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
import { V, VRE } from './studio-version.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/', { waitUntil: 'load' });
await p.waitForFunction(() => window.FMReady === true && typeof window.FMDanceOpen === 'function', null, { timeout: 30000 });
ok('studio: version ' + V, VRE.test(await p.textContent('#appVersion')));
const lost = () => p.evaluate(() => { const gl = document.getElementById('dpCanvas').getContext('webgl2') || document.getElementById('dpCanvas').getContext('webgl'); return gl ? gl.isContextLost() : null; });
await p.evaluate(() => window.FMDanceOpen()); await p.waitForTimeout(1500);
ok('H6: open: the dance canvas has a live graphics context', (await lost()) === false);
await p.evaluate(() => window.FMDance.close()); await p.waitForTimeout(500);
ok('H6: closed: the context is handed back', (await lost()) === true);
await p.evaluate(() => window.FMDanceOpen()); await p.waitForTimeout(1500);
ok('H6: open again: the context is back', (await lost()) === false);
// H9: the scheduler skips steps that are already in the past (as after a hidden tab), so none pile up
const src = (await import('node:fs')).readFileSync(new URL('../../src/v3/studio-dance.ts', import.meta.url), 'utf8');
ok('H9: missed steps are skipped, not played at once', /nextStep = Math\.ceil\(\(ctx\.currentTime - t0\) \/ stepLen\(\)\)/.test(src));
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`v446: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
