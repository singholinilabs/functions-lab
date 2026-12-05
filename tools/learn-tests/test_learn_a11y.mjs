// Review 5 Dec (findings 10, 13, 14): story-lab pages for students carry no fault-key link, the map text is not faded,
// predict buttons say which one is picked, and the order puzzle names each move and says where the line went.
//   CHROME=/usr/bin/google-chrome node tools/learn-tests/test_learn_a11y.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/';
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const cur = JSON.parse(fs.readFileSync('site/learn/curriculum.json', 'utf8'));
const units = cur.years.flatMap((y) => y.terms).filter((t) => t.teacher_page);
const linked = units.filter((t) => ['index.html', 'cases.html'].some((f) => /href="teacher\.html"/.test(fs.readFileSync('site/learn/' + t.folder + f, 'utf8'))));
ok(units.length === 28 && linked.length === 0, 'no student page (index or cases) links to teacher.html, all 28 terms', linked.map((t) => t.unit).join(' '));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(), errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'y10t1-te-whare-atamai/index.html'); await p.waitForTimeout(400);
const op = await p.$$eval('.node.locked .n, .badge.no', (e) => e.map((x) => getComputedStyle(x).opacity + '/' + getComputedStyle(x.closest('.node, .badge')).opacity));
ok(op.length > 0 && op.every((v) => v === '1/1'), 'map: locked chapter text and unearned badges are not faded (contrast)', op.slice(0, 3).join(' '));
await p.goto(base + 'y10t1-te-whare-atamai/index.html#ch-1'); await p.waitForTimeout(300);
ok(await p.$$eval('#s-predict [data-p]', (e) => e.every((x) => x.getAttribute('aria-pressed') === 'false')), 'predict: every choice starts aria-pressed false');
await p.click('#s-predict [data-p="1"]');
ok(await p.$$eval('#s-predict [data-p]', (e) => e.map((x) => x.getAttribute('aria-pressed')).join(',')) === 'false,true,false', 'predict: the picked choice is aria-pressed true, the others false');
// chapter 6 has an order lock: open it by marking chapter 5's lock as done (progress lives in localStorage)
await p.evaluate(() => localStorage.setItem('fmlab_' + window.TERM.id, JSON.stringify({ c5: { lock: true } })));
await p.goto(base + 'y10t1-te-whare-atamai/index.html#ch-6'); await p.reload(); await p.waitForTimeout(400);
const lab = await p.$$eval('#pz button', (e) => e.map((x) => x.getAttribute('aria-label')));
ok(lab.length > 0 && lab.every((l) => /^Move (up|down): \S/.test(l)), 'order puzzle: each button names its line', lab[0]);
if (lab.length) { await p.click('#pz li:nth-child(2) [data-up]'); ok(/is now number 1 of \d+\./.test(await p.textContent('#pzsay')), 'order puzzle: the move is announced', await p.textContent('#pzsay')); }
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close();
console.log(`learn_a11y: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
