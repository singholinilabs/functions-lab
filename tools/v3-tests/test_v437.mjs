import { V, VRE } from './studio-version.mjs';
// Version 4.37 checks: Home shows only the three sign-in doors (Student, Teacher, School admin); everything still being
// built sits in the Workshop, opened with one button and remembered on the device. Phone and laptop sizes.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v437.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [label, vp] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1366, height: 800 }]]) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: vp });
  // pretend the page is on the public site, so the doors show (they need a class server address)
  await ctx.addInitScript(() => { window.FMS_API = 'http://127.0.0.1:8799'; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(base + 'v3/index.html', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on');
  await p.waitForSelector('#homeDoors:not([hidden])', { timeout: 10000 }).catch(() => {});
  ok(`${label}: three doors shown`, (await p.$$('#homeDoors .hdoor')).length === 3 && await p.isVisible('#homeDoors'));
  const names = await p.$$eval('#homeDoors .hdoor b', (x) => x.map((e) => e.textContent.trim()));
  ok(`${label}: doors are Student, Teacher, School admin`, names.join() === 'Student,Teacher,School admin', names.join());
  const top = await p.$eval('#homeDoors', (e) => e.getBoundingClientRect().top);
  ok(`${label}: doors are in the first screen`, top < vp.height, String(top));
  ok(`${label}: Workshop closed at first`, await p.$eval('#homeWorkshop', (e) => e.hidden) && (await p.getAttribute('#homeWorkBtn', 'aria-expanded')) === 'false');
  const loose = await p.$$eval('#homeScreen [data-home]', (xs) => xs.filter((x) => !x.closest('#homeWorkshop') && !x.closest('#homeDoors') && !x.closest('#homeToday')).length);
  ok(`${label}: no other buttons on Home outside the Workshop`, loose === 0, String(loose));
  ok(`${label}: the cast and tool cards are inside the Workshop`, await p.$eval('#homeWorkshop', (w) => !!w.querySelector('.hgroups') && !!w.querySelector('.hcast') && !!w.querySelector('.hero')));
  await p.click('#homeWorkBtn');
  ok(`${label}: Workshop opens`, await p.isVisible('#homeWorkshop .hero [data-home="game"]') && (await p.getAttribute('#homeWorkBtn', 'aria-expanded')) === 'true');
  await p.reload({ waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on');
  ok(`${label}: open Workshop remembered on this device`, await p.$eval('#homeWorkshop', (e) => !e.hidden));
  await p.click('#homeWorkBtn'); ok(`${label}: Workshop closes again`, await p.$eval('#homeWorkshop', (e) => e.hidden));
  ok(`${label}: Teacher and School admin doors go to their portals`, (await p.getAttribute('#homeDoors a.hdoor >> nth=0', 'href')) === '../teach/' && (await p.getAttribute('#homeDoors a.hdoor >> nth=1', 'href')) === '../school/');
  ok(`${label}: no page errors`, !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close();
console.log(`v437: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
