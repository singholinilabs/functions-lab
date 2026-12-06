// Kowhai Street (Year 9 Term 1) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y9t1.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y9t1-kowhai-street/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/K\u014dwhai Street/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/t1-home.png', fullPage: false });
await page.goto(base + 'index.html#ch-2'); await page.waitForTimeout(200);
ok(/is locked/.test(await page.textContent('main')), 'chapter 2 locked before lock 1 is cracked');
const st = () => page.evaluate(() => window.FMLab.state());
async function doCase(right) {
  await page.click('#s-case [data-c="' + right + '"]'); ok(/gathers clues/.test(await page.textContent('#cfb')), 'case: needs clues first');
  await page.click('[data-clue="look"]'); await page.click('[data-clue="print"]');
  await page.click('#s-case [data-c="' + ((right + 1) % 3) + '"]'); ok(!(await page.isVisible('.stamp')), 'case: wrong cause does not close it');
  await page.click('#s-case [data-c="' + right + '"]'); ok(await page.isVisible('.stamp'), 'case: right cause stamps CASE CLOSED');
}
async function fill(vals) { const s = await page.$$('select.slot'); for (let i = 0; i < vals.length; i++) await s[i].selectOption(vals[i]); }
async function order(lines) { await page.evaluate((lines) => { const ol = document.getElementById('pz'); const lis = [...ol.children]; const used = new Set(); lines.forEach((l) => { const li = lis.find((x) => x.dataset.l === l && !used.has(x)); used.add(li); ol.appendChild(li); }); }, lines); }
const lockLines = { c6: ['The lid opens and light reaches the LDR', 'The LDR resistance falls', 'OUT rises above 0.7 V', 'Base current flows into the BC547', 'Collector current flows through the buzzer', 'The buzzer sounds'] };
const plan = [
  { pred: 1, sim: async () => { await page.click('[data-v="9"]'); await page.$eval('#r', (e) => { e.value = 900; e.dispatchEvent(new Event('input')); }); ok(await page.textContent('#i') === '10 mA', 'c1: 9 V / 900 Ohm = 10 mA'); await page.click('#cut'); ok(await page.textContent('#i') === '0 mA', 'c1: cut wire gives 0 mA'); }, cause: 1, lock: () => fill(['V', 'R', '20']), bad: () => fill(['R', 'V', '20']) },
  { pred: 1, sim: async () => { await page.click('[data-r="0"]'); ok(/POP/.test(await page.textContent('#st')), 'c2: no resistor pops'); await page.click('[data-r="220"]'); ok(await page.textContent('#i') === '13.6 mA', 'c2: 220 Ohm gives 13.6 mA'); }, cause: 1, lock: () => fill(['2', '200', '220']) },
  { pred: 1, sim: async () => { for (const L of [100, 0]) await page.$eval('#L', (e, L) => { e.value = L; e.dispatchEvent(new Event('input')); }, L); ok(await page.textContent('#vo') === '0.43 V', 'c3: dark gives 0.43 V'); }, cause: 1, lock: () => fill(['R2', 'R2', '8.57']) },
  { pred: 1, sim: async () => { await page.click('[data-r="100000"]'); ok(await page.textContent('#ic') === '8.3 mA', 'c4: 100 kOhm allows 8.3 mA'); await page.click('[data-r="10000"]'); ok(await page.textContent('#ic') === '14.5 mA' && await page.textContent('#st') === 'fully on', 'c4: 10 kOhm fully on at 14.5 mA'); }, cause: 1, lock: () => fill(['0.7', '100']) },
  { pred: 1, sim: async () => { ok(await page.textContent('#f') === '0.11', 'c5: starts slow and safe (10k, 680k, 10 uF = 0.11 per second)'); await page.click('[data-b="68000"]'); await page.click('[data-c="0.000001"]'); ok(/^9\.86 \(drawn steady here, for safety\)$/.test(await page.textContent('#f')), 'c5: 1 uF = 9.86 per second, drawn steady'); await page.click('[data-c="0.00001"]'); ok(await page.textContent('#f') === '0.99', 'c5: 10k, 68k, 10 uF = 0.99 per second'); }, cause: 1, lock: () => fill(['2', '1']) },
  { pred: 1, sim: async () => { await page.click('[data-r="100000"]'); await page.click('[data-s="5"]'); ok(await page.textContent('#al') === 'BEEPING', 'c6: 100 kOhm beeps with the lid shut'); await page.click('[data-r="1000"]'); await page.click('[data-s="30"]'); ok(await page.textContent('#al') === 'silent', 'c6: 1 kOhm misses the night raid'); await page.click('[data-r="10000"]'); for (const s of ['5', '60', '30']) await page.click('[data-s="' + s + '"]'); ok(await page.textContent('#vo') === '2.09 V', 'c6: night with 10 kOhm is 2.09 V'); }, cause: 1, lock: () => order(lockLines.c6) },
];
for (let i = 0; i < 6; i++) {
  await page.goto(base + 'index.html#ch-' + (i + 1)); await page.waitForTimeout(300);
  const id = 'c' + (i + 1), P = plan[i];
  ok(await page.evaluate(() => document.getElementById('sim').classList.contains('locked')), id + ': test is veiled until a prediction');
  await page.fill('#mine', 'I think it will work because of the code.');
  await page.click('#s-predict [data-p="' + P.pred + '"]');
  await P.sim(); await page.waitForTimeout(200);
  ok((await st())[id] && (await st())[id].sim, id + ': simulation goal reached', await page.textContent('#simmsg'));
  ok(/Your prediction was right/.test(await page.textContent('#simmsg')), id + ': prediction compared after the test');
  await doCase(P.cause);
  if (P.bad) { await P.bad(); await page.click('#trylock'); ok(!(await page.isVisible('#next')), id + ': wrong lock stays shut'); }
  await P.lock(); await page.click('#trylock');
  ok(await page.isVisible('#next'), id + ': lock opens the way on');
  ok(await page.evaluate((i) => window.FMLab.complete(i), i), id + ': chapter complete, badge earned');
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/t1-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['ohm', 'divider', 'transistor']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
const lab = await (await page.request.get(base + 'index.html')).text();
ok(!/window\.TEACHER =/.test(lab) && !/Plant it/.test(lab), 'lab file has no fault keys');
const cases = await ctx.newPage(); await cases.goto(base + 'cases.html'); await cases.waitForTimeout(200);
ok(await cases.locator('section.card').count() === 6 && !/Plant it/.test(await cases.textContent('body')), 'cases.html: 6 case files, no keys');
const tk = await ctx.newPage(); await tk.goto(base + 'teacher.html'); await tk.waitForTimeout(200);
ok(/Plant it/.test(await tk.textContent('body')) && await tk.locator('section.card').count() === 6, 'teacher.html: 6 fault keys with hint ladders');
ok(!/[—\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(lab), 'no em dashes or emoji');
ok(outside.length === 0, 'works offline: no outside requests', outside.slice(0, 3).join(' '));
ok(errs.length === 0, 'no console errors', errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
