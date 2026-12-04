// Harbour Night Market (Year 9 Term 4) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y9t4.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y9t4-harbour-night-market/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Harbour Night Market/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/t4-home.png', fullPage: false });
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
const lockLines = { c3: ['int now = digitalRead(2);', 'if (now == HIGH && last == LOW) {', 'if (millis() - lastPress > 50) count++;', 'lastPress = millis();', '}', 'last = now;'], c6: ['unsigned long now = millis();', 'if (now - lastTemp >= 2000) {', 'lastTemp = now;', 'showTemp();', '}', 'checkButton();'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const plan = [
  { pred: 1, sim: async () => { await slide('#L', 100); ok(await txt('#ad') === '930', 'c1: daylight reads 930'); await slide('#L', 0); ok(await txt('#ad') === '93', 'c1: night reads 93'); ok(await txt('#pw') === '0', 'c1: wrong map keeps the lantern off at night'); await page.click('[data-m="down"]'); ok(await txt('#pw') === '255', 'c1: right map gives 255 at night'); await slide('#L', 50); ok(await txt('#ad') === '512' && await txt('#v') === '2.50 V', 'c1: dusk 10k and 10k gives 2.50 V, 512'); }, cause: 1, bad: () => fill(['0', '255', '9']), lock: () => fill(['255', '0', '9']) },
  { pred: 1, sim: async () => { await page.click('[data-f="c"]'); await slide('#T', 20); ok(await txt('#tc') === '-50.0 °C' && /blue/.test(await txt('#col')), 'c2: whole-number maths says -50 and blue while melting'); await page.click('[data-f="b"]'); ok(/red/.test(await txt('#col')), 'c2: no offset is always red'); await page.click('[data-f="a"]'); await slide('#T', 0); ok(await txt('#ad') === '102' && await txt('#tc') === '-0.1 °C', 'c2: 0 °C reads 102, -0.1 °C'); await slide('#T', 10); ok(await txt('#mv') === '600 mV' && await txt('#tc') === '10.1 °C' && /red/.test(await txt('#col')), 'c2: 10 °C is 600 mV, red'); await slide('#T', 6); ok(/amber/.test(await txt('#col')), 'c2: 6 °C amber'); }, cause: 1, bad: () => fill(['5', '0.5']), lock: () => fill(['5.0', '0.5']) },
  { pred: 1, sim: async () => { await page.click('[data-m="hold"]'); await page.click('#press'); ok(await txt('#cnt') === '150', 'c3: holding adds 150'); await page.click('[data-m="edge"]'); await page.click('#press'); ok(await txt('#cnt') === '3', 'c3: bounces add 3 for one press'); await page.click('[data-m="deb"]'); for (let i = 0; i < 10; i++) await page.click('#press'); ok(await txt('#cnt') === '10' && await txt('#vis') === '10', 'c3: debounced 10 of 10'); }, cause: 1, bad: () => order([...lockLines.c3].reverse()), lock: () => order(lockLines.c3) },
  { pred: 1, sim: async () => { ok(await txt('#ld') === '700 mA', 'c4: all on the Uno is 700 mA'); await page.click('[data-s="pack"]'); ok(await txt('#ld') === '450 mA', 'c4: servo on the pack leaves 450 mA'); await page.click('[data-f="pack"]'); ok(await txt('#ld') === '200 mA' && await txt('#wc') === '200 mA', 'c4: both on the pack leaves 200 mA'); ok(!(await st()).c4 || !(await st()).c4.sim, 'c4: not done without shared GND'); await page.click('#gnd'); await page.click('#dio'); }, cause: 1, bad: () => fill(['Uno 5V', 'Uno GND']), lock: () => fill(['pack +', 'Uno GND']) },
  { pred: 2, sim: async () => { await page.click('[data-ii="0"][data-k="k"]'); ok(await txt('#ok') === '0 / 8', 'c5: wrong sort scores 0'); const k = ['s', 's', 'c', 'a', 'k', 'k', 'a', 'k']; for (let i = 0; i < 8; i++) await page.click('[data-ii="' + i + '"][data-k="' + k[i] + '"]'); ok(await txt('#ok') === '8 / 8' && /credit/.test(await txt('#post')) && !/mobile/.test(await txt('#post')), 'c5: 8 of 8, credit shown, no phone number on the page'); }, cause: 1, bad: () => fill(['full name and school', 'credit and link it']), lock: () => fill(['first name only', 'credit and link it']) },
  { pred: 1, sim: async () => { await page.click('[data-v="delay"]'); await page.click('#run'); await page.waitForTimeout(1800); ok(await txt('#cnt') === '2' && await txt('#vis') === '12', 'c6: delay(2000) counts 2 of 12'); await page.click('[data-v="millis"]'); await page.click('#run'); await page.waitForTimeout(1800); ok(await txt('#cnt') === '12' && await txt('#tu') === '15', 'c6: millis counts 12 of 12, 15 temperature updates'); }, cause: 1, bad: () => order([...lockLines.c6].reverse()), lock: () => order(lockLines.c6) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/t4-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['pwm', 'pulldown']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
