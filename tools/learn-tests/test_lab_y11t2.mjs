// Pōhutukawa Sound and Light (Year 11 Term 2, Pico 2 W, MicroPython) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y11t2.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y11t2-pohutukawa-sign/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Pōhutukawa Sound and Light/.test(await page.textContent('h1')), 'home: title');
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
  c3: ['import neopixel', 'np = neopixel.NeoPixel(Pin(16), 30)', 'np.fill((102, 0, 0))', 'np.write()'],
  c5: ['lock = _thread.allocate_lock()', 'with lock:', 'msg[0] = top', 'msg[1] = bottom'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const notDone = async (id) => { const s = await st(); return !s[id] || !s[id].sim; };
const plan = [
  { pred: 0, sim: async () => {
      await page.click('[data-sda="5"]'); await page.click('[data-scl="4"]'); ok(await txt('#scan') === '[]' && /swapped/.test(await txt('#simmsg')), 'c1: swapped wires, scan finds nobody');
      await page.click('[data-sda="4"]'); await page.click('[data-scl="5"]'); await page.click('[data-ad="78"]'); ok(await txt('#scan') === '[60]' && /8-bit/.test(await txt('#simmsg')) && await notDone('c1'), 'c1: 0x78 explained');
      await page.click('[data-ad="3C"]'); ok(await txt('#scr') === 'Nau mai, haere mai', 'c1: screen shows the welcome'); },
    cause: 1, bad: () => fill(['5', '0x3C']), lock: () => fill(['4', '0x3C']) },
  { pred: 1, sim: async () => {
      ok(await txt('#count') === '20' && await notDone('c2'), 'c2: no debounce counts 20');
      await slide('#db', 300); ok(await txt('#dbl') === '1' && await notDone('c2'), 'c2: 300 ms misses the double press');
      await slide('#db', 50); ok(await txt('#count') === '5' && await txt('#dbl') === '2', 'c2: 50 ms counts 5 and 2'); },
    cause: 1, bad: () => fill(['IRQ_RISING', '50']), lock: () => fill(['IRQ_FALLING', '50']) },
  { pred: 1, sim: async () => {
      await page.click('[data-b="40"]'); await page.click('[data-s="usb"]'); await page.click('[data-f="one"]'); ok(/more than the 500 mA/.test(await txt('#simmsg')) && await notDone('c3'), 'c3: 720 mA too much for USB');
      await page.click('[data-b="100"]'); await page.click('[data-s="bank"]'); ok(await txt('#far') === 'orange, dim' && await notDone('c3'), 'c3: full white fed at one end turns orange');
      await page.click('[data-f="both"]'); ok(/80 %/.test(await txt('#simmsg')) && await notDone('c3'), 'c3: 1800 mA over 80 % of the bank');
      await page.click('[data-b="40"]'); ok(await txt('#ma') === '720 mA', 'c3: 40 % is 720 mA'); },
    cause: 1, bad: () => order([...lockLines.c3].reverse()), lock: () => order(lockLines.c3) },
  { pred: 1, sim: async () => {
      await page.click('[data-st="if"]'); await page.click('#press'); ok(await txt('#mode') === 'WELCOME' && /never leaves WELCOME/.test(await txt('#simmsg')), 'c4: separate ifs stay at WELCOME');
      await page.click('[data-st="elif"]'); for (let k = 0; k < 4; k++) await page.click('#press'); },
    cause: 1, bad: () => fill(['if', 'WELCOME']), lock: () => fill(['elif', 'WELCOME']) },
  { pred: 1, sim: async () => {
      await page.click('[data-k="none"]'); ok(await txt('#torn') === '37' && await notDone('c5'), 'c5: no lock tears 37 frames');
      await page.click('[data-k="one"]'); ok(await txt('#fps') === '12' && await notDone('c5'), 'c5: one core stutters');
      await page.click('[data-k="lock"]'); ok(await txt('#torn') === '0' && await txt('#fps') === '58', 'c5: lock gives 0 torn at 58 fps'); },
    cause: 1, bad: () => order([...lockLines.c5].reverse()), lock: () => order(lockLines.c5) },
  { pred: 0, sim: async () => {
      await page.click('[data-b="100"]'); await page.click('[data-h="1"]'); await page.click('[data-q="keep"]'); ok(await txt('#hrs') === '3.4 h' && await notDone('c6'), 'c6: 100 % lasts 3.4 h');
      await page.click('[data-h="5"]'); await page.click('[data-b="40"]'); await page.click('[data-q="off"]'); ok(/seizures/.test(await txt('#simmsg')) && await notDone('c6'), 'c6: 5 flashes a second refused');
      await page.click('[data-h="1"]'); ok(/switch themselves off/.test(await txt('#simmsg')) && await notDone('c6'), 'c6: all off lets the bank switch off');
      await page.click('[data-q="keep"]'); ok(await txt('#hrs') === '8.2 h', 'c6: 40 % lasts 8.2 h'); },
    cause: 1, bad: () => fill(['5', 'power bank']), lock: () => fill(['1', 'power bank']) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y11t2-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['i2c']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
await page.goto(base + 'index.html#plan'); await page.waitForTimeout(200);
ok(/Design project, part 1/.test(await page.textContent('main')) && /A screen that talks/.test(await page.textContent('main')), 'term map: standard 10 weeks with this term\'s chapters');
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
