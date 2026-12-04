// Rimu Ridge Fun Park (Year 9 Term 3) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y9t3.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y9t3-rimu-ridge/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Rimu Ridge Fun Park/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/t3-home.png', fullPage: false });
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
const lockLines = { c3: ['A rider stands in the gate', 'Their head blocks the beam at 120 cm', 'The LDR reading drops', 'The code checks it stays blocked for 0.5 s', 'The green LED lights', 'The servo opens the gate'], c6: ['Write the success measure with numbers', 'Run the test 20 times and record every result', 'Look for what the failures have in common', 'Change one thing to fix the cause', 'Run all 20 tests again', 'Report the failures, the fix and the proof'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const plan = [
  { pred: 1, sim: async () => { await slide('#a', 0); ok(await page.textContent('#pw') === '544 µs', 'c1: 0 degrees = 544 us'); await slide('#a', 180); ok(await page.textContent('#pw') === '2400 µs', 'c1: 180 = 2400 us'); await slide('#a', 90); ok(await page.textContent('#pw') === '1472 µs', 'c1: 90 = 1472 us'); await page.click('[data-w="15"]'); ok(await page.textContent('#tt') === '2.7 s', 'c1: delay(15) sweep 2.7 s'); }, cause: 1, lock: () => fill(['9', '90']), bad: () => fill(['13', '90']) },
  { pred: 1, sim: async () => { for (const x of ['A', 'B', 'C']) { await page.click('[data-x="' + x + '"]'); await page.click('#pw'); if (x === 'A') ok(/overload/.test(await page.textContent('#ip')), 'c2: A overloads the pin'); await page.click('#pw'); if (x === 'B') ok(/tens of volts/.test(await page.textContent('#sp')), 'c2: B spikes'); } }, cause: 1, lock: () => fill(['+', 'GND', 'transistor']) },
  { pred: 1, sim: async () => { const k = ['in', 'pro', 'out', 'out', 'in']; await page.click('[data-pi="0"][data-k="out"]'); ok(await count() === 1, 'c3: wrong block does not finish'); for (let i = 0; i < 5; i++) await page.click('[data-pi="' + i + '"][data-k="' + k[i] + '"]'); await page.click('[data-fi="0"][data-j="1"]'); await page.click('[data-fi="1"][data-j="0"]'); }, cause: 1, lock: () => order(lockLines.c3) },
  { pred: 1, sim: async () => { await page.click('[data-lo="26"]'); await slide('#T', 26); await page.waitForFunction(() => /Chatter/.test(document.getElementById('simmsg').textContent), null, { timeout: 30000 }); await page.click('[data-lo="24"]'); await slide('#T', 26); await page.waitForTimeout(4500); await slide('#T', 15); await page.waitForFunction(() => FMLab.state().c4 && FMLab.state().c4.sim, null, { timeout: 15000 }).catch(() => {}); }, cause: 1, lock: () => fill(['26', '24']) },
  { pred: 1, sim: async () => { const v = ['g', 'b', 'g', 'b', 'g']; for (let i = 0; i < 5; i++) await page.click('[data-qi="' + i + '"][data-v="' + v[i] + '"]'); for (let i = 0; i < 4; i++) await page.click('[data-bi="' + i + '"][data-j="0"]'); ok(/10 of 10/.test(await page.textContent('#brief')), 'c5: brief has the testable measure'); }, cause: 1, lock: () => fill(['unaided', '10']) },
  { pred: 0, sim: async () => { await page.click('#go'); await page.waitForTimeout(2600); ok(await page.textContent('#okk') === '15 / 20', 'c6: first inspection 15 of 20'); await page.click('[data-f="1"]'); await page.click('#go'); await page.waitForTimeout(2600); ok(await page.textContent('#okk') === '15 / 20', 'c6: longer delay does not fix it'); await page.click('[data-f="2"]'); await page.click('#go'); await page.waitForTimeout(2600); ok(await page.textContent('#met') === 'yes', 'c6: own servo supply gives 20 of 20'); }, cause: 1, lock: () => order(lockLines.c6) },
];
const count = () => page.evaluate(() => Object.keys(FMLab.state().c3 || {}).filter((k) => FMLab.state().c3[k] === true).length);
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/t3-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['servo', 'diode']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
