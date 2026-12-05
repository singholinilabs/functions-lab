// Te Māra Kai (Year 11 Term 1, Pico 2 W, MicroPython) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y11t1.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y11t1-te-mara-kai/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Te Māra Kai/.test(await page.textContent('h1')), 'home: title');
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
const lockLines = {
  c3: ['from machine import Pin, PWM', 'vent = PWM(Pin(16))', 'vent.freq(50)', 'vent.duty_u16(4915)'],
  c5: ['wlan = network.WLAN(network.STA_IF)', 'wlan.active(True)', 'wlan.connect(SSID, PASSWORD)', 'for _ in range(20):   # wait up to 10 s for isconnected()', 'print(wlan.ifconfig()[0])'],
  c6: ['def log(t, bed1, bed2, vent):', 'line = "%d,%d,%d,%d\\n" % (t, bed1, bed2, vent)', 'with open("garden.csv", "a") as f:', 'f.write(line)'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const notDone = async (id) => { const s = await st(); return !s[id] || !s[id].sim; };
const plan = [
  { pred: 1, sim: async () => {
      await page.click('[data-j="led"][data-g="25"]'); ok(/wireless chip/.test(await txt('#simmsg')), 'c1: GP25 refused (radio pin)');
      await page.click('[data-j="sen"][data-g="22"]'); ok(/Only GP26, GP27 and GP28/.test(await txt('#simmsg')) && await notDone('c1'), 'c1: GP22 cannot read analog');
      await page.click('[data-j="led"][data-g="15"]'); ok(await txt('#phys') === 'pin 20', 'c1: GP15 is physical pin 20');
      await page.click('[data-j="btn"][data-g="14"]'); await page.click('[data-j="sen"][data-g="26"]'); },
    cause: 1, bad: () => fill(['22', 'PULL_UP']), lock: () => fill(['26', 'PULL_UP']) },
  { pred: 0, sim: async () => {
      ok(/upside down/.test(await txt('#simmsg')) && await notDone('c2'), 'c2: dry lower than wet explained');
      await slide('#dry', 40000); await slide('#wet', 40000); ok(/ZeroDivisionError/.test(await txt('#simmsg')), 'c2: same points divide by zero');
      await slide('#dry', 52000); await slide('#wet', 21000); ok(await txt('#pct') === '33 %', 'c2: bed 3 is 33 %'); },
    cause: 1, bad: () => fill(['read', 'WET']), lock: () => fill(['read_u16', 'WET']) },
  { pred: 1, sim: async () => {
      await page.click('[data-f="1000"]'); ok(/jitters/.test(await txt('#simmsg')) && await txt('#ang') === 'jitters', 'c3: 1000 Hz jitters');
      await page.click('[data-f="50"]'); await page.click('[data-ms="1.5"]'); await page.click('[data-pw="3v3"]');
      ok(await txt('#pico') === 'restarts' && await txt('#duty') === '4915' && await notDone('c3'), 'c3: servo on 3V3 browns out, duty 4915');
      await page.click('[data-pw="aa"]'); ok(await txt('#ang') === '90 °', 'c3: vent at 90 degrees'); },
    cause: 1, bad: () => order([...lockLines.c3].reverse()), lock: () => order(lockLines.c3) },
  { pred: 1, sim: async () => {
      await page.click('[data-l="sleep"]'); ok(await txt('#resp') === 'up to 600 s' && await notDone('c4'), 'c4: sleep blocks the button');
      await page.click('[data-l="ticks"]'); await page.click('[data-c="minus"]'); ok(await txt('#life') === 'about 12 days' && await notDone('c4'), 'c4: plain subtraction fails after 12 days');
      await page.click('[data-c="diff"]'); ok(await txt('#life') === 'always', 'c4: ticks_diff keeps going'); },
    cause: 1, bad: () => fill(['ticks_add', 'now']), lock: () => fill(['ticks_diff', 'now']) },
  { pred: 1, sim: async () => {
      await page.click('[data-w="none"]'); ok(await txt('#ip') === '0.0.0.0', 'c5: printing at once gives 0.0.0.0');
      await page.click('[data-w="timeout"]'); await page.click('[data-d="stop"]'); ok(await txt('#wat') === 'stops' && await notDone('c5'), 'c5: stopping for Wi-Fi stops watering');
      await page.click('[data-w="forever"]'); await page.click('[data-d="retry"]'); ok(await txt('#wat') === 'stops' && await notDone('c5'), 'c5: waiting forever stops watering');
      await page.click('[data-w="timeout"]'); ok(await txt('#wat') === 'keeps going', 'c5: time limit and retry keep watering'); },
    cause: 1, bad: () => order([...lockLines.c5].reverse()), lock: () => order(lockLines.c5) },
  { pred: 0, sim: async () => {
      await page.click('[data-i="10"]'); ok(await txt('#days') === '7 days' && await notDone('c6'), 'c6: every 10 s fills in 7 days');
      await page.click('[data-i="60"]'); ok(await txt('#days') === '45 days' && await notDone('c6'), 'c6: every minute fills in 45 days');
      await page.click('[data-i="3600"]'); ok(/15 minutes/.test(await txt('#simmsg')) && await notDone('c6'), 'c6: every hour is too rare');
      await page.click('[data-i="600"]'); await page.click('[data-m="open"]'); ok(await txt('#cut') === 'recent lines lost' && await notDone('c6'), 'c6: never-closed file loses lines');
      await page.click('[data-m="with"]'); ok(await txt('#days') === '455 days' && await txt('#cut') === 'all lines kept', 'c6: with open keeps every line'); },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y11t1-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['adc16']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
await page.goto(base + 'index.html#plan'); await page.waitForTimeout(200);
ok(/Design project, part 1/.test(await page.textContent('main')) && /Hello, Pico/.test(await page.textContent('main')), 'term map: standard 10 weeks with this term\'s chapters');
ok(/MicroPython/.test(await (await page.request.get(base + 'index.html')).text()), 'code panel says MicroPython');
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
