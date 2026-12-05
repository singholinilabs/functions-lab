// 4.40 hand-tracking speed with Chrome's fake camera: the model gets the next picture as soon as it answers, and a slow
// model gets a smaller picture. Prints the measured numbers so they can be compared with a phone's Studio Doctor report.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_handspeed.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['camera'] });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => { try { localStorage.setItem('fms-skip-home', '1'); sessionStorage.setItem('fm-poweron', '1'); } catch (e) {} });
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForTimeout(1500);
await p.evaluate(() => document.getElementById('gestBtn').click());
const on = await p.waitForFunction(() => { const s = window.FMGest && window.FMGest.session(); const st = s && s.stats(); return st && st.frames > 5; }, null, { timeout: 60000 }).then(() => true, () => false);
ok('camera starts and the model answers', on);
await p.waitForTimeout(4000);
const f0 = await p.evaluate(() => window.FMGest.session().stats().frames), t0 = Date.now();
await p.waitForTimeout(10000);
const st = await p.evaluate(() => window.FMGest.session().stats());
const reads = (st.frames - f0) / ((Date.now() - t0) / 1000), best = Math.min(st.camFps, 1000 / st.handMs);
console.log('  measured: ' + reads.toFixed(1) + ' hand reads a second, model ' + st.handMs.toFixed(1) + ' ms on ' + st.delegate + ', camera ' + st.camFps + ' fps, picture ' + st.trackWidth + ' px wide');
ok('the model is kept busy: hand reads are at least 70% of what the camera and model allow', reads >= 0.7 * best, reads.toFixed(1) + ' of ' + best.toFixed(1));
ok('a slow model (over 40 ms) gets a 320 px picture', st.handMs <= 40 || st.trackWidth === 320, st.trackWidth + ' px at ' + st.handMs.toFixed(1) + ' ms');
ok('the camera frame rate is still counted from the camera only', st.camFps > 0 && st.camFps <= 31, String(st.camFps));
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log((fail ? 'FAILED ' : '') + 'handspeed: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
