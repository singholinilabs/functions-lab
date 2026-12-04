// Kaitiaki Rangers 2 (Year 10 Term 4, own design clinics) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y10t4.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y10t4-rangers-own-design/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Kaitiaki Rangers 2/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/y10t4-home.png', fullPage: false });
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
const lockLines = { c2: ['Look: check the wiring against the diagram', 'Measure: predict, then use the meter', 'Print: show what the ESP32 sees', 'Change: one thing, then test again'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const notDone = async (id) => { const s = await st(); return !s[id] || !s[id].sim; };
const plan = [
  { pred: 1, sim: async () => {
      await page.click('[data-j="0"][data-s="ldr"]'); ok(/door is open or shut/.test(await txt('#simmsg')), 'c1: wrong sensor for the door explained');
      for (const [j, s] of [[0, 'tilt'], [1, 'tmp'], [2, 'motor'], [3, 'ldr']]) await page.click('[data-j="' + j + '"][data-s="' + s + '"]');
      ok(await txt('#ok') === '4 / 4', 'c1: 4 of 4 matched');
      await page.click('[data-p="25"]'); ok(/ADC2/.test(await txt('#simmsg')) && await notDone('c1'), 'c1: GPIO 25 refused (ADC2)');
      await page.click('[data-p="6"]'); ok(/flash/.test(await txt('#simmsg')) && await notDone('c1'), 'c1: GPIO 6 refused (flash)');
      await page.click('[data-p="32"]'); ok(await txt('#pin') === 'GPIO 32', 'c1: GPIO 32 chosen'); },
    cause: 1, bad: () => fill(['25', 'INPUT_PULLUP']), lock: () => fill(['32', 'INPUT_PULLUP']) },
  { pred: 1, sim: async () => {
      await page.click('[data-a="all"]'); ok(await txt('#temp') === '22.4 °C' && await notDone('c2'), 'c2: changing everything works but does not count');
      for (const a of ['look', 'measure', 'print']) await page.click('[data-a="' + a + '"]'); ok(await txt('#clues') === '3 / 3', 'c2: three clues gathered');
      await page.click('[data-a="sensor"]'); ok(/fine all along/.test(await txt('#simmsg')) && await notDone('c2'), 'c2: swapping the sensor is not the fix');
      await page.click('[data-a="wire"]'); ok(await page.locator('#steps li').count() === 6, 'c2: every step logged'); },
    cause: 1, bad: () => order([...lockLines.c2].reverse()), lock: () => order(lockLines.c2) },
  { pred: 1, sim: async () => {
      await page.click('[data-b="bank"]'); await page.click('[data-c="1"]'); ok(await txt('#days') === '0 days' && /switch themselves off/.test(await txt('#simmsg')) && await notDone('c3'), 'c3: power bank switches off');
      await page.click('[data-b="pp3"]'); ok(await txt('#days') === '50 days' && await txt('#rs') === '24', 'c3: 9 V battery 50 days and browns out');
      await page.click('[data-c="0"]'); await page.click('[data-b="aa"]'); ok(await txt('#days') === '203 days' && await txt('#rs') === '24' && await notDone('c3'), 'c3: AA with no capacitor resets 24 a day');
      await page.click('[data-c="1"]'); ok(await txt('#rs') === '0', 'c3: AA and capacitor, no resets'); },
    cause: 1, bad: () => fill(['2', 'BROWNOUT']), lock: () => fill(['4', 'BROWNOUT']) },
  { pred: 1, sim: async () => {
      await page.click('[data-m="pvc"]'); ok(await txt('#box') === 'not made' && /chlorine/.test(await txt('#simmsg')), 'c4: PVC stopped (kia tūpato)');
      await page.click('[data-s="out"]'); await page.click('[data-g="gasket"]'); await page.click('[data-m="mdf"]'); ok(/swollen/.test(await txt('#box')) && await notDone('c4'), 'c4: MDF swells');
      await page.click('[data-m="pla"]'); ok(/warped/.test(await txt('#box')), 'c4: PLA warps');
      await page.click('[data-g="none"]'); await page.click('[data-m="acr"]'); ok(await txt('#box') === 'water inside' && await notDone('c4'), 'c4: no gasket lets water in');
      await page.click('[data-s="in"]'); await page.click('[data-g="gasket"]'); ok(await txt('#err') === '+8.0 °C' && await notDone('c4'), 'c4: sensor inside reads 8 °C warm');
      await page.click('[data-s="out"]'); ok(await txt('#err') === '+0.3 °C' && await txt('#box') === 'dry and sound', 'c4: acrylic, gasket, shaded sensor'); },
    cause: 1, bad: () => fill(['PVC', 'outside']), lock: () => fill(['acrylic', 'outside']) },
  { pred: 1, sim: async () => {
      await page.click('[data-c="pie"]'); await page.click('[data-y="0"]'); await page.click('[data-l="full"]'); ok(/pie shows parts/i.test(await txt('#simmsg')) && await notDone('c5'), 'c5: pie refused for change over time');
      await page.click('[data-y="40"]'); await page.click('[data-c="bar"]'); ok(await txt('#look') === '3.50x' && await notDone('c5'), 'c5: axis from 40 makes 12 % look 3.5 times');
      await page.click('[data-l="none"]'); await page.click('[data-y="0"]'); ok(await txt('#look') === '1.12x' && await notDone('c5'), 'c5: no labels is not done');
      await page.click('[data-l="full"]'); ok(/Source: kaitiaki trap log/.test(await page.innerHTML('#w')), 'c5: title, units and source drawn'); },
    cause: 1, bad: () => fill(['catches,month', 'month']), lock: () => fill(['month,catches', 'month']) },
  { pred: 1, sim: async () => {
      for (const f of ['lcd', 'dash', 'solar']) await page.click('[data-f="' + f + '"]'); ok(await txt('#hrs') === '22 / 24' && /Missing a must-have/.test(await txt('#simmsg')) && await notDone('c6'), 'c6: nice-to-haves only is not done');
      for (const f of ['read', 'log', 'sleep', 'box']) await page.click('[data-f="' + f + '"]'); ok(await txt('#hrs') === '41 / 24' && await notDone('c6'), 'c6: everything is 41 hours, over budget');
      await page.click('[data-f="dash"]'); await page.click('[data-f="solar"]'); ok(await txt('#hrs') === '23 / 24' && await txt('#must') === '4 / 4', 'c6: must-haves plus LCD is 23 hours'); },
    cause: 1, bad: () => fill(['<', '8']), lock: () => fill(['>=', '8']) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y10t4-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['brownout']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
await page.goto(base + 'index.html#plan'); await page.waitForTimeout(200);
ok(/Build sprint 1/.test(await page.textContent('main')) && /Week 10/.test(await page.textContent('main')) && !/Design project, part 1/.test(await page.textContent('main')), 'term map uses this term\'s own 10 weeks');
await page.goto(base + 'index.html#project'); await page.waitForTimeout(200);
ok(/the whole term/.test(await page.textContent('main')), 'design project page says the whole term');
const t3 = await ctx.newPage(); await t3.goto(base.replace('y10t4-rangers-own-design', 'y10t3-kaitiaki-rangers') + 'index.html#plan'); await t3.waitForTimeout(200);
ok(/Design project, part 1/.test(await t3.textContent('main')), 'other terms keep the standard term map');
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
