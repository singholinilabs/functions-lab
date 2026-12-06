// Version 4.47 checks (6 Dec idea 5): projector mode, so a teacher can drive the Studio with one hand from across the room.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v447.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
import { V, VRE } from './studio-version.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await b.newContext({ serviceWorkers: 'block', permissions: ['camera'] });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
ok('studio: version ' + V, VRE.test(await p.textContent('#appVersion')));
ok('projector mode is off at first', !(await p.evaluate(() => document.getElementById('projMode').checked || document.body.classList.contains('fms-projector'))));
await p.evaluate(() => { const c = document.getElementById('projMode'); c.checked = true; c.dispatchEvent(new Event('change')); });
ok('ticking it marks the page for projector mode and remembers it', await p.evaluate(() => document.body.classList.contains('fms-projector') && localStorage.getItem('fms-projector') === '1'));
const size = await p.evaluate(() => { const d = document.getElementById('handDot'); d.hidden = false; const r = d.getBoundingClientRect(); d.hidden = true; return Math.round(r.width); });
ok('the hand pointer is 64 px, big enough to see from the back', size === 64, String(size));
await p.evaluate(() => { const o = document.getElementById('oneHand'); o.checked = false; o.dispatchEvent(new Event('change')); });
await p.evaluate(() => document.getElementById('gestBtn').click());
const st = await p.waitForFunction(() => { const s = window.FMGest && window.FMGest.session(); const x = s && s.stats(); return x && x.frames > 2 ? x : null; }, null, { timeout: 90000 }).then((h) => h.jsonValue(), () => null);
ok('one hand drives everything in projector mode, even with "One hand" unticked', !!st && st.oneHand === true, JSON.stringify(st && { oneHand: st.oneHand }));
ok('far hands are read wider (640 px, or 320 when the device is busy)', !!st && (st.trackWidth === 640 || st.trackWidth === 320), String(st && st.trackWidth));
await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
ok('still on after a reload', await p.evaluate(() => document.getElementById('projMode').checked && document.body.classList.contains('fms-projector')));
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`v447: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
