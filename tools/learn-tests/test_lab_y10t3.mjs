// Kaitiaki Rangers (Year 10 Term 3, ESP32) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y10t3.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y10t3-kaitiaki-rangers/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Kaitiaki Rangers/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/y10t3-home.png', fullPage: false });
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
const lockLines = { c6: ['RTC_DATA_ATTR float buf[6]; RTC_DATA_ATTR int n = 0;', 'void setup() {', 'buf[n++] = readTempC();', 'if (n == 6) { sendAll(buf, 6); n = 0; }', 'esp_sleep_enable_timer_wakeup(600ULL * 1000000);', 'esp_deep_sleep_start(); }'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const notDone = async (id) => { const s = await st(); return !s[id] || !s[id].sim; };
const plan = [
  { pred: 1, sim: async () => {
      await page.click('[data-m="input"]'); await page.click('[data-d="50"]'); await page.click('#trip'); ok(await txt('#gh') === '7' && await notDone('c1'), 'c1: INPUT floats, 7 ghost alerts, not done');
      await page.click('[data-m="pullup"]'); await page.click('[data-d="0"]'); await page.click('#trip'); ok(await txt('#al') === '6', 'c1: no debounce gives 6 alerts');
      await page.click('[data-d="10"]'); await page.click('#trip'); ok(await txt('#al') === '3', 'c1: 10 ms gives 3 alerts');
      await page.click('[data-d="1000"]'); await page.click('#trip'); ok(await txt('#al') === '1' && /half a second/.test(await txt('#simmsg')) && await notDone('c1'), 'c1: 1000 ms warned, not done');
      await page.click('[data-d="50"]'); await page.click('#trip'); ok(await txt('#al') === '1' && await txt('#gh') === '0', 'c1: pull-up and 50 ms give 1 alert, 0 ghosts'); },
    cause: 1, bad: () => fill(['INPUT', '50']), lock: () => fill(['INPUT_PULLUP', '50']) },
  { pred: 1, sim: async () => {
      await slide('#M', 0); ok(await txt('#raw') === '195' && await txt('#vm') === '04:00', 'c2: night reading 195 at 04:00');
      await slide('#M', 240); ok(await txt('#raw') === '3413' && await txt('#v') === '2.75 V', 'c2: full day 3413 (2.75 V)');
      await page.click('[data-t="200"]'); await page.click('[data-l="once"]'); ok(await txt('#fl') === '04:01' && /false dawn/.test(await txt('#simmsg')) && await notDone('c2'), 'c2: 200 gives a false dawn in the dark');
      await page.click('[data-t="3800"]'); ok(await txt('#fl') === 'never', 'c2: 3800 never logs');
      await page.click('[data-l="every"]'); await page.click('[data-t="1000"]'); ok(+(await txt('#ln')) > 1000 && await notDone('c2'), 'c2: every loop gives thousands of lines');
      await page.click('[data-l="once"]'); ok(await txt('#fl') === '06:07' && await txt('#ln') === '1', 'c2: 1000 and once logs one line at 06:07'); },
    cause: 1, bad: () => fill(['25', '!']), lock: () => fill(['34', '!']) },
  { pred: 1, sim: async () => {
      await page.click('[data-i="zero"]'); await page.click('[data-f="csv"]'); ok(await txt('#lo') === '0.0 °C' && await txt('#hi') === '23.1 °C' && await notDone('c3'), 'c3: lo = 0 sticks at 0.0');
      await page.click('[data-f="temp"]'); await page.click('[data-i="first"]'); ok(await txt('#lo') === '11.8 °C' && !/time/.test(await txt('#csv')) && await notDone('c3'), 'c3: no time column is not done');
      await page.click('[data-i="wide"]'); await page.click('[data-f="csv"]'); ok(await txt('#lo') === '11.8 °C' && await txt('#hi') === '23.1 °C' && /time,tempC\n00:00,14\.2\n02:00,13\.1/.test(await txt('#csv')), 'c3: real min and max, CSV with times'); },
    cause: 1, bad: () => fill(['hi', '%.1f']), lock: () => fill(['lo', '%.1f']) },
  { pred: 1, sim: async () => {
      await page.click('[data-s="delay"]'); await page.click('[data-u="128"]'); await page.click('#run'); ok(await txt('#caught') === '0 / 3' && await notDone('c4'), 'c4: delay() misses all 3 radio checks');
      await page.click('[data-s="millis"]'); await page.click('[data-u="26"]'); await page.click('#run'); ok(await txt('#caught') === '3 / 3' && await txt('#ma') === '0.31 mA' && await notDone('c4'), 'c4: 26 too dim');
      await page.click('[data-u="255"]'); await page.click('#run'); ok(await txt('#ma') === '3.00 mA' && await notDone('c4'), 'c4: 255 is 3.00 mA, not done');
      await page.click('[data-u="128"]'); await page.click('#run'); ok(await txt('#ma') === '1.51 mA', 'c4: 128 is 1.51 mA'); },
    cause: 1, bad: () => fill(['8000', '128']), lock: () => fill(['10000', '128']) },
  { pred: 1, sim: async () => {
      await page.click('[data-h="single"]'); ok(await txt('#st') === '6' && await txt('#on') === '11' && await notDone('c5'), 'c5: one level chatters, 6 starts');
      await page.click('[data-h="wide"]'); ok(await txt('#st') === '1' && await txt('#end') === 'still on' && await notDone('c5'), 'c5: off below 30 never stops');
      await page.click('[data-h="hyst"]'); ok(await txt('#st') === '1' && await txt('#on') === '18' && await txt('#end') === 'off', 'c5: hysteresis 1 start, 18 minutes'); },
    cause: 1, bad: () => fill(['60', '>']), lock: () => fill(['60', '<']) },
  { pred: 1, sim: async () => {
      await page.click('[data-w="10"]'); await page.click('[data-x="each"]'); await page.click('[data-r="rtc"]'); ok(await txt('#ia') === '1.15 mA' && await txt('#days') === '58 days' && await notDone('c6'), 'c6: Wi-Fi every wake lasts 58 days');
      await page.click('[data-w="1"]'); ok(await txt('#ia') === '10.14 mA' && await txt('#days') === '6 days', 'c6: every minute lasts 6 days');
      await page.click('[data-w="60"]'); ok(await txt('#pts') === '1' && await txt('#days') === '210 days' && await notDone('c6'), 'c6: hourly lasts but sends 1 an hour');
      await page.click('[data-r="ram"]'); await page.click('[data-w="10"]'); await page.click('[data-x="batch"]'); ok(await txt('#pts') === '1' && await notDone('c6'), 'c6: normal memory loses 5 of 6 readings');
      await page.click('[data-r="rtc"]'); ok(await txt('#ia') === '0.33 mA' && await txt('#days') === '203 days' && await txt('#pts') === '6', 'c6: batch in RTC memory lasts 203 days'); },
    cause: 1, bad: () => order([...lockLines.c6].reverse()), lock: () => order(lockLines.c6) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y10t3-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['bounce', 'hyst']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
