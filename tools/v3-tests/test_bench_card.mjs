// 6 Dec: the 3D bench info card can be hidden so it does not cover the bench (phones start with it small).
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_bench_card.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
async function open(vp) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: vp }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(base + 'v3/bench/', { waitUntil: 'load' }); await p.waitForFunction(() => /terms powered|TERM/.test(document.getElementById('card').textContent), null, { timeout: 30000 }); await p.waitForTimeout(400);
  return { ctx, p };
}
const box = (p, s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; }, s);
{ const { ctx, p } = await open({ width: 390, height: 844 });
  ok('phone: the info card starts small', await p.evaluate(() => document.getElementById('card').classList.contains('min')) && (await p.textContent('#cardMin')) === 'Show info');
  const small = await box(p, '#card');
  ok('phone: the small card is one short line', small.h < 70, String(small.h));
  await p.click('#cardMin'); await p.waitForTimeout(300);
  const big = await box(p, '#card');
  ok('phone: Show info opens the full card', !(await p.evaluate(() => document.getElementById('card').classList.contains('min'))) && big.h > small.h && (await p.getAttribute('#cardMin', 'aria-expanded')) === 'true');
  const btn = await box(p, '#cardMin');
  ok('phone: the button sits above the card, not on top of it', btn.bottom <= big.top + 1, JSON.stringify({ btn, big }));
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(800);
  ok('phone: the choice is remembered', !(await p.evaluate(() => document.getElementById('card').classList.contains('min'))));
  await ctx.close(); }
{ const { ctx, p } = await open({ width: 1366, height: 800 });
  ok('laptop: the info card starts full', !(await p.evaluate(() => document.getElementById('card').classList.contains('min'))) && (await p.textContent('#cardMin')) === 'Hide info');
  await p.click('#cardMin'); await p.waitForTimeout(300);
  ok('laptop: Hide info makes it small', await p.evaluate(() => document.getElementById('card').classList.contains('min')) && (await p.getAttribute('#cardMin', 'aria-expanded')) === 'false');
  await p.click('#labels .tag'); await p.waitForTimeout(700);
  ok('laptop: picking a term keeps it small', await p.evaluate(() => document.getElementById('card').classList.contains('min')));
  await ctx.close(); }
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`bench_card: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
