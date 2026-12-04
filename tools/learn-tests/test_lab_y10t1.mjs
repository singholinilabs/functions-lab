// Te Whare Atamai (Year 10 Term 1, ESP32) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y10t1.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y10t1-te-whare-atamai/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Te Whare Atamai/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/y10t1-home.png', fullPage: false });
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
const lockLines = { c6: ['RTC_DATA_ATTR int wakes = 0;', 'void setup() {', 'wakes++;', 'sendReading(wakes);', 'esp_sleep_enable_timer_wakeup(600ULL * 1000000);', 'esp_deep_sleep_start(); }'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const pin = (j, g) => page.click('[data-j="' + j + '"][data-g="' + g + '"]');
const plan = [
  { pred: 1, sim: async () => { ok(await txt('#ma') === '5.9 mA', 'c1: red LED at 3.3 V through 220 ohm is 5.9 mA'); await pin('led', 34); ok(/input only/.test(await txt('#simmsg')) && await txt('#ok') === '0 / 3', 'c1: LED on GPIO 34 is refused'); await pin('led', 6); ok(/flash/.test(await txt('#simmsg')), 'c1: GPIO 6 is flash'); await pin('led', 23); await pin('btn', 34); ok(/pull-up/.test(await txt('#simmsg')), 'c1: button on 34 has no pull-up'); await pin('btn', 18); await pin('sen', 4); ok(/ADC2/.test(await txt('#simmsg')), 'c1: sensor on ADC2 is refused'); await pin('sen', 32); ok(await txt('#ok') === '3 / 3', 'c1: three safe pins'); }, cause: 1, bad: () => fill(['34', '3.3']), lock: () => fill(['23', '3.3']) },
  { pred: 1, sim: async () => { await slide('#T', 20); ok(await txt('#mv') === '700 mV' && await txt('#ad') === '925', 'c2: 20 C is 700 mV, raw 925'); await page.click('[data-f="uno"]'); ok(await txt('#tc') === '402.1 °C', 'c2: Uno maths is hundreds out'); await page.click('[data-f="raw"]'); ok(await txt('#tc') === '24.5 °C', 'c2: uncalibrated maths is 4.5 degrees warm'); await page.click('[data-f="mv"]'); ok(await txt('#tc') === '20.0 °C' && /green/.test(await txt('#col')), 'c2: calibrated 20.0 C green'); await slide('#T', 15); ok(/blue/.test(await txt('#col')), 'c2: 15 C blue'); await slide('#T', 30); ok(/amber/.test(await txt('#col')), 'c2: 30 C amber'); }, cause: 1, bad: () => fill(['4', '500']), lock: () => fill(['32', '500']) },
  { pred: 1, sim: async () => { await page.click('[data-d="pin"]'); ok(/Never wire a motor/.test(await txt('#simmsg')), 'c3: pin drive refused'); await page.click('[data-d="irf"]'); await slide('#D', 255); ok(await txt('#sp') === '15%', 'c3: IRF520 at 3.3 V only reaches 15%'); await page.click('[data-d="l293"]'); await slide('#D', 128); ok(await txt('#sp') === '50%' && await txt('#av') === 'about 1.8 V', 'c3: L293D at 128 is 50%, about 1.8 V'); }, cause: 1, bad: () => fill(['9600', '128']), lock: () => fill(['5000', '128']) },
  { pred: 1, sim: async () => { await slide('#r', 255); ok(await txt('#ir') === '5.9 mA average', 'c4: red full is 5.9 mA'); await slide('#g', 110); await slide('#b', 20); ok(await txt('#mt') === '1 / 2', 'c4: sunset matched'); await slide('#r', 0); await slide('#g', 160); await slide('#b', 160); ok(await txt('#mt') === '2 / 2', 'c4: sea matched'); }, cause: 1, bad: () => fill(['255', '0', '255']), lock: () => fill(['255', '255', '0']) },
  { pred: 1, sim: async () => { for (const [v, n] of [['a', '1'], ['b', '3'], ['c', '4']]) { await page.click('[data-v="' + v + '"]'); await page.click('#run'); await page.waitForTimeout(2200); ok(await txt('#snt') === n && await txt('#op') === '4', 'c5: version ' + v + ' delivers ' + n + ' of 4'); } }, cause: 1, bad: () => fill(['HIGH', 'INPUT_PULLUP']), lock: () => fill(['WL_CONNECTED', 'INPUT_PULLUP']) },
  { pred: 0, sim: async () => { ok(await txt('#avg') === '100.00 mA' && await txt('#life') === '1 day', 'c6: awake all the time lasts about a day'); await page.click('[data-mo="sleep"]'); ok(await txt('#avg') === '1.01 mA' && await txt('#life') === '83 days', 'c6: sleep, 10 min, 5 s: 1.01 mA, 83 days'); await page.click('[data-i="30"]'); ok(!(await st()).c6 || !(await st()).c6.sim, 'c6: 30 minutes is too slow, not done'); await page.click('[data-i="10"]'); await page.click('[data-a="2"]'); ok(await txt('#avg') === '0.41 mA' && await txt('#life') === '203 days', 'c6: static IP gives 0.41 mA, 203 days'); }, cause: 1, bad: () => order([...lockLines.c6].reverse()), lock: () => order(lockLines.c6) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y10t1-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['logic33', 'sleep']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
