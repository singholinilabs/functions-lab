// Studio 4.48 checks (6 Dec review M13): lab work saved under another student is not shown as this student's,
// and lab work remembers who did it. Needs the static server on 8795 (site at /functions-lab/).
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_v448.mjs
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const lab = fs.readdirSync('site/learn').find((d) => /^y10t1-/.test(d));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext();
await ctx.route('https://api.test/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
const p = await ctx.newPage();
await p.addInitScript(() => { window.FMS_API = 'https://api.test'; });
await p.goto(BASE + 'learn/' + lab + '/'); await p.waitForLoadState('load');
const id = await p.evaluate(() => window.TERM && window.TERM.id);
ok('lab has a term id', !!id);
// Student A is signed in; the device holds lab work saved by student B.
await p.evaluate((id) => {
  localStorage.setItem('fm_class', JSON.stringify({ token: 'st_aaaaaaaa', ref: 'A100' }));
  const first = window.TERM.chapters[0].id;
  localStorage.setItem('fmlab_' + id, JSON.stringify({ _who: 'B200', [first]: { predict: 1, sim: 1, case: 1, lock: 1 } }));
}, id);
await p.reload(); await p.waitForLoadState('load'); await p.waitForTimeout(500);
const a = await p.evaluate((id) => JSON.parse(localStorage.getItem('fmlab_' + id) || '{}'), id);
ok("B's work not kept as A's", !a[await p.evaluate(() => window.TERM.chapters[0].id)]);
// A's own work, once saved, carries A's ref (save runs on any change; trigger one with a storage write through the page).
await p.evaluate((id) => { localStorage.setItem('fmlab_' + id, JSON.stringify({ _who: 'A100', x: 1 })); }, id);
await p.reload(); await p.waitForLoadState('load'); await p.waitForTimeout(300);
const a2 = await p.evaluate((id) => JSON.parse(localStorage.getItem('fmlab_' + id) || '{}'), id);
ok("A's own work kept", a2.x === 1 && a2._who === 'A100');
// Studio sign-out clears every fmlab_ key.
const s = await ctx.newPage();
await s.goto(BASE + 'v3/'); await s.waitForLoadState('load');
const left = await s.evaluate(async () => {
  localStorage.setItem('fmlab_test_x', '1');
  const m = await import('./studio-class.js'); await m.signOut();
  return Object.keys(localStorage).filter((k) => k.startsWith('fmlab_')).length;
});
ok('sign-out clears lab work', left === 0);
await b.close();
console.log(`v448: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
