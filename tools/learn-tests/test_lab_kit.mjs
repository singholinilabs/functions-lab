// One test for every story lab built with LabKit (META "kit": true). It plays each chapter like a student, using the
// win and trap settings the term itself declares: prediction first, every trap gives its message and does not count,
// the win reaches the goal, the Saboteur case needs clues and the right cause, a wrong lock stays shut, the right one opens.
// Also checks badges, reload, teacher keys only in teacher.html, printable cases, no em dashes or emoji, offline, no errors.
//   node tools/learn-tests/test_lab_kit.mjs <unit> [http://127.0.0.1:8795/functions-lab/]      e.g. y11t3
//   node tools/learn-tests/test_lab_kit.mjs all                                                 every kit term
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = process.argv[3] || 'http://127.0.0.1:8795/functions-lab/';
const arg = process.argv[2] || 'all';
const terms = fs.readdirSync(path.join(root, 'tools/learn-build/terms')).filter((f) => f.endsWith('.js') && !f.endsWith('.teacher.js')).map((f) => {
  const t = fs.readFileSync(path.join(root, 'tools/learn-build/terms', f), 'utf8'); const m = JSON.parse(t.match(/\/\*META(.*?)META\*\//s)[1]);
  return { unit: f.replace('.js', ''), meta: m };
}).filter((x) => x.meta.kit && (arg === 'all' || x.unit === arg));
if (!terms.length) { console.log('no kit term called ' + arg); process.exit(1); }
let pass = 0, fail = 0;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const { unit, meta } of terms) {
  const ok = (c, n, d = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + unit + ' ' + n + (d ? '  :: ' + d : '')); } };
  const base = site + 'learn/' + meta.folder;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(), errs = [], outside = [];
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(site) && !r.url().startsWith('data:')) outside.push(r.url()); });
  await page.goto(base + 'index.html'); await page.waitForTimeout(300);
  const T = await page.evaluate(() => { const T = window.TERM; return { title: T.title, comics: (T.comics || []).map((c) => c.id), ch: T.chapters.map((c) => ({ id: c.id, pred: c.predict.answer, win: c.sim.win, traps: c.sim.traps || [], cause: c.saboteur.answer, lock: { type: c.lock.type, lines: c.lock.lines, slots: (c.lock.slots || []).map((s) => ({ options: s.options, answer: s.answer })) } })) }; });
  ok(await page.textContent('h1') === T.title || (await page.textContent('h1')).includes(T.title), 'home: title');
  ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked');
  const st = () => page.evaluate(() => window.FMLab.state());
  const notDone = async (id) => { const s = await st(); return !s[id] || !s[id].sim; };
  const setAll = async (set) => { for (const [k, v] of Object.entries(set)) await page.click('#simbody [data-g="' + k + '"][data-v="' + v + '"]'); };
  for (let i = 0; i < T.ch.length; i++) {
    const c = T.ch[i];
    await page.goto(base + 'index.html#ch-' + (i + 1)); await page.waitForTimeout(250);
    ok(await page.evaluate(() => document.getElementById('sim').classList.contains('locked')), c.id + ': veiled until a prediction');
    const fresh = async () => { await page.goto(base + 'index.html#home'); await page.waitForTimeout(80); await page.goto(base + 'index.html#ch-' + (i + 1)); await page.waitForTimeout(120);
      await page.fill('#mine', 'I think it will work.'); await page.click('#s-predict [data-p="' + c.pred + '"]'); };
    await page.fill('#mine', 'I think it will work.'); await page.click('#s-predict [data-p="' + c.pred + '"]');
    ok(c.traps.length >= 2, c.id + ': at least two traps declared');
    for (const [set, re] of c.traps) {
      await fresh(); await setAll(set); const msg = await page.textContent('#simmsg');
      ok(new RegExp(re).test(msg) && await notDone(c.id), c.id + ': trap ' + JSON.stringify(set), msg);
    }
    await fresh(); await setAll(c.win); await page.waitForTimeout(150);
    ok((await st())[c.id] && (await st())[c.id].sim, c.id + ': goal reached with ' + JSON.stringify(c.win), await page.textContent('#simmsg'));
    // case
    await page.click('#s-case [data-c="' + c.cause + '"]'); ok(/gathers clues/.test(await page.textContent('#cfb')), c.id + ': case needs clues first');
    await page.click('[data-clue="look"]'); await page.click('[data-clue="print"]');
    await page.click('#s-case [data-c="' + ((c.cause + 1) % 3) + '"]'); ok(!(await page.isVisible('.stamp')), c.id + ': wrong cause stays open');
    await page.click('#s-case [data-c="' + c.cause + '"]'); ok(await page.isVisible('.stamp'), c.id + ': right cause closes the case');
    // lock
    const fill = async (vals) => { const s = await page.$$('select.slot'); for (let k = 0; k < vals.length; k++) await s[k].selectOption(vals[k]); };
    const order = (lines) => page.evaluate((lines) => { const ol = document.getElementById('pz'); const lis = [...ol.children]; const used = new Set(); lines.forEach((l) => { const li = lis.find((x) => x.dataset.l === l && !used.has(x)); used.add(li); ol.appendChild(li); }); }, lines);
    if (c.lock.type === 'fill') { await fill(c.lock.slots.map((s, k) => k === 0 ? s.options.find((o) => o !== s.answer) : s.answer)); }
    else await order([...c.lock.lines].reverse());
    await page.click('#trylock'); ok(!(await page.isVisible('#next')), c.id + ': wrong lock stays shut');
    if (c.lock.type === 'fill') await fill(c.lock.slots.map((s) => s.answer)); else await order(c.lock.lines);
    await page.click('#trylock'); ok(await page.isVisible('#next'), c.id + ': lock opens');
    ok(await page.evaluate((i) => window.FMLab.complete(i), i), c.id + ': chapter complete');
  }
  await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
  ok(await page.locator('.node.done').count() === 6, 'home: all 6 done');
  await page.reload(); await page.waitForTimeout(250); ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
  for (const id of T.comics) { await page.goto(base + 'index.html#comic-' + id); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + id + ': 6+ panels'); }
  await page.goto(base + 'index.html#plan'); await page.waitForTimeout(150); ok(/Week 10/.test(await page.textContent('main')), 'term map has 10 weeks');
  const lab = await (await page.request.get(base + 'index.html')).text();
  ok(!/window\.TEACHER =/.test(lab), 'lab file has no fault keys');
  ok(!/[—\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(lab.replace(/<style>[\s\S]*?<\/style>/, '')), 'no em dashes or emoji');
  const cases = await ctx.newPage(); await cases.goto(base + 'cases.html'); await cases.waitForTimeout(150);
  ok(await cases.locator('section.card').count() === 6 && !/Plant it/.test(await cases.textContent('body')), 'cases.html: 6 cases, no keys');
  const tk = await ctx.newPage(); await tk.goto(base + 'teacher.html'); await tk.waitForTimeout(150);
  ok(/Plant it/.test(await tk.textContent('body')) && await tk.locator('section.card').count() === 6, 'teacher.html: 6 keys');
  ok(outside.length === 0, 'offline: no outside requests', outside.slice(0, 2).join(' '));
  ok(errs.length === 0, 'no console errors', errs.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close();
console.log(`kit labs (${terms.map((t) => t.unit).join(', ')}): ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
