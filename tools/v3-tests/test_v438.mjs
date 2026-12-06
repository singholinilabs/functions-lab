import { V, VRE } from './studio-version.mjs';
// Version 4.38 Studio checks: the Lessons tab lists only the story labs, and the "Desktop site" tip on phones.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v438.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const open = async (opts) => { const ctx = await browser.newContext(opts); await ctx.addInitScript(() => { try { sessionStorage.setItem('fm-poweron', '1'); } catch (e) {} }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); return { ctx, p, errs }; };

// Lessons tab: story labs only
{ const { ctx, p, errs } = await open({ viewport: { width: 1280, height: 900 } });
  await p.addInitScript(() => localStorage.setItem('fms-skip-home', '1'));
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
  await p.click('nav.tabs button[data-tab="lessons"]');
  await p.waitForFunction(() => !!document.querySelector('#storyLabs .lh-terms'), null, { timeout: 15000 }).catch(() => {});
  const txt = await p.textContent('#lessonsTab');
  ok('lessons: no Arduino Teaching Hub, no old session labs, no Session projects', !/Teaching Hub|Circuit Flow Lab|Session projects/.test(txt) && (await p.locator('#lessonsTab [data-lab], #projectsPanel').count()) === 0);
  ok('lessons: story labs from Year 7 to Year 13 are listed', /Year 7/.test(txt) && /Year 13/.test(txt));
  ok('studio: version ' + V + '', VRE.test(await p.textContent('#appVersion')));
  ok('lessons: no page errors', errs.length === 0, errs.join(' | '));
  await ctx.close(); }

// "Desktop site" on a phone: a touch screen 412 px wide drawing the page 980 px wide
{ const { ctx, p } = await open({ viewport: { width: 980, height: 1900 }, screen: { width: 412, height: 915 }, hasTouch: true, isMobile: false });
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
  const tip = await p.waitForSelector('#dsiteTip', { timeout: 5000 }).then(() => true, () => false);
  ok('desktop site: the phone gets a one-line tip to untick Desktop site', tip && /untick "Desktop site"/.test(await p.textContent('#dsiteTip')));
  await p.click('#dsiteTip button');
  ok('desktop site: Close hides it for this visit', (await p.$('#dsiteTip')) === null);
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 }); await p.waitForTimeout(500);
  ok('desktop site: stays closed after a reload in the same visit', (await p.$('#dsiteTip')) === null);
  await ctx.close(); }
// A real phone layout (no Desktop site), a tablet and a desktop never see it
for (const [name, o] of [['phone', { viewport: { width: 412, height: 915 }, screen: { width: 412, height: 915 }, hasTouch: true, isMobile: true }],
  ['tablet', { viewport: { width: 1024, height: 1366 }, screen: { width: 1024, height: 1366 }, hasTouch: true, isMobile: true }],
  ['desktop', { viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 } }]]) {
  const { ctx, p } = await open(o);
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 }); await p.waitForTimeout(500);
  ok('desktop site: no tip on a normal ' + name, (await p.$('#dsiteTip')) === null);
  await ctx.close(); }
await browser.close();
console.log((fail ? 'FAILED ' : '') + 'v438: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
