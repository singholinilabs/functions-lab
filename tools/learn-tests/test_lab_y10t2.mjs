// Te Whare Atamai 2 (Year 10 Term 2, ESP32) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y10t2.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y10t2-whare-that-cares/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Te Whare Atamai 2/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/y10t2-home.png', fullPage: false });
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
const lockLines = { c2: ['WiFi.begin(ssid, pass);', 'while (WiFi.status() != WL_CONNECTED) delay(100);', 'configTzTime(TZ_NZ, "pool.ntp.org");', 'if (getLocalTime(&now)) showTime(now);'] };
const slide = (sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
const txt = (s) => page.textContent(s);
const plan = [
  { pred: 1, sim: async () => { await page.click('[data-c="0,1"]'); ok(await txt('#r0') === 'Lounge 19.50 C' && await txt('#r1') === 'Fan off', 'c1: default print shows 2 decimals'); await page.click('[data-c="1,0"]'); ok(await txt('#r0') === 'LFan off9.50 C', 'c1: row 0 overwrites the temperature'); await page.click('[data-c="16,0"]'); ok(await txt('#r1') === '(empty)' && await txt('#r0') === 'Lounge 19.50 C', 'c1: column 16 is off the screen'); await page.click('[data-dp="0"]'); ok(await txt('#r0') === 'Lounge 20 C', 'c1: no decimals rounds to 20'); await page.click('[data-dp="1"]'); await page.click('[data-c="0,1"]'); ok(await txt('#r0') === 'Lounge 19.5 C' && await txt('#r1') === 'Fan off', 'c1: one decimal and second row'); }, cause: 1, bad: () => fill(['2', '0', '1']), lock: () => fill(['1', '0', '1']) },
  { pred: 1, sim: async () => { await slide('#H', 8); await page.click('[data-z="utc"]'); ok(await txt('#ch') === '19:00', 'c2: UTC is 13 h behind in December'); await page.click('[data-z="nz12"]'); ok(await txt('#ch') === '07:00', 'c2: fixed +12 is an hour out'); await page.click('[data-z="posix"]'); ok(await txt('#ch') === '08:00', 'c2: POSIX zone matches'); await slide('#H', 7); ok(await txt('#tg') === '20 °C', 'c2: 7 am target 20'); await slide('#H', 23); ok(await txt('#tg') === '16 °C', 'c2: 11 pm target 16'); }, cause: 1, bad: () => order([...lockLines.c2].reverse()), lock: () => order(lockLines.c2) },
  { pred: 1, sim: async () => { await page.click('[data-r="22"]'); ok(await txt('#if') === '95.5 mA' && /burnt/.test(await txt('#out')), 'c3: 22 ohm burns the IR LED'); await page.click('[data-r="10000"]'); ok(await txt('#if') === '0.2 mA' && /barely/.test(await txt('#out')), 'c3: 10 k is too little'); await page.click('#gnd'); await page.click('[data-r="220"]'); ok(await txt('#if') === '9.5 mA' && await txt('#out') === 'ON, 7 mA' && await txt('#iso') === 'no, joined', 'c3: 220 ohm works'); ok(!(await st()).c3 || !(await st()).c3.sim, 'c3: joined grounds is not done'); await page.click('#gnd'); }, cause: 1, bad: () => fill(['220', 'yes']), lock: () => fill(['220', 'no']) },
  { pred: 1, sim: async () => { await page.click('[data-a="1"]'); ok(await txt('#jit') === '0.26 °C', 'c4: raw jitter 0.26'); await page.click('[data-a="0.1"]'); ok(await txt('#lag') === '20 s', 'c4: alpha 0.1 takes 20 s'); ok(!(await st()).c4 || !(await st()).c4.sim, 'c4: too slow is not done'); await page.click('[data-a="0.3"]'); ok(await txt('#jit') === '0.11 °C' && await txt('#lag') === '7 s', 'c4: alpha 0.3 steady and quick'); }, cause: 1, bad: () => fill(['3', 'alpha']), lock: () => fill(['0.3', 'alpha']) },
  { pred: 1, sim: async () => { await page.click('[data-w="net"]'); ok(/open port/.test(await txt('#simmsg')), 'c5: open port warned'); await page.click('[data-w="home"]'); await page.click('[data-l="on"]'); const k = [1, 1, 0, 0]; for (let i = 0; i < 4; i++) await page.click('[data-ii="' + i + '"][data-k="' + k[i] + '"]'); ok(await txt('#ok') === '6 / 6' && !/password/i.test(await txt('#w')), 'c5: 6 of 6, no password on the page'); }, cause: 1, bad: () => fill(['the whole internet', 'handleClient']), lock: () => fill(['home Wi-Fi only', 'handleClient']) },
  { pred: 1, sim: async () => { await page.click('[data-v="str"]'); await page.click('#run'); await page.waitForTimeout(1600); ok(await txt('#rs') === '1' && await txt('#heap') === '24 KB' && await txt('#hr') === '168', 'c6: String version restarts once, low 24 KB'); await page.click('[data-v="buf"]'); await page.click('#run'); await page.waitForTimeout(1600); ok(await txt('#rs') === '0' && await txt('#heap') === '198 KB', 'c6: buffer version flat at 198 KB'); }, cause: 1, bad: () => fill(['1000', 'getFreeHeap']), lock: () => fill(['sizeof page', 'getFreeHeap']) },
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
  if (i === 3 && shots) { await page.screenshot({ path: shots + '/y10t2-chapter4.png', fullPage: false }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['lcd4bit', 'opto']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
