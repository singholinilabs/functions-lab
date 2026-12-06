import { V, VRE } from './studio-version.mjs';
// 4.44 (review 5 Dec, finding 21): with a mouse or trackpad, the Studio's small buttons are at least 40 px tall.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v444.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const p = await (await b.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 800 } })).newPage();
await p.goto(base + 'v3/index.html'); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
ok('this browser has a mouse-style pointer (pointer: fine)', await p.evaluate(() => matchMedia('(pointer: fine)').matches));
ok('version ' + V + ' on Home', VRE.test(await p.textContent('body')));
await p.evaluate(() => { const w = document.getElementById('homeWorkshop'); if (w && w.hidden) document.getElementById('homeWorkBtn').click(); });
await p.click('#homeScreen [data-home="build"]'); await p.waitForTimeout(500);
const h = await p.evaluate(() => [...document.querySelectorAll('.btn.small, header .ibtn, header .whobar .who, #doctorPill')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => [e.id || e.className, Math.round(e.getBoundingClientRect().height)]));
const small = h.filter((x) => x[1] < 40);
ok('every visible small button, header icon button, name chip and doctor pill is at least 40 px tall (' + h.length + ' checked)', h.length > 3 && small.length === 0, JSON.stringify(small.slice(0, 5)));
await b.close(); console.log(`v444: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
