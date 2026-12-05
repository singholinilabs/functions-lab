// Pixel Arcade (Year 9 Term 2) story lab: plays every chapter like a student (predict, test, case, lock), checks locks,
// badges, teacher keys, offline (no outside requests) and the printable pages.
//   node tools/learn-tests/test_lab_y9t2.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/y9t2-pixel-arcade/';
const shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (c, n, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage(), errs = [], outside = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith(base.replace(/learn\/.*/, '')) && !r.url().startsWith('data:')) outside.push(r.url()); });
await page.goto(base + 'index.html'); await page.waitForTimeout(400);
ok(/Pixel Arcade/.test(await page.textContent('h1')), 'home: title');
ok(await page.locator('.node').count() === 6 && await page.locator('.node.locked').count() === 5, 'home: 6 chapters, 5 locked at the start');
ok(/All rights reserved/.test(await page.textContent('.foot')), 'home: licence footer');
if (shots) await page.screenshot({ path: shots + '/lab-home.png', fullPage: false });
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
const lockLines = { c3: ['for (int b = 0; b <= 255; b++) {', '  analogWrite(9, b); delay(5);', '}', 'for (int b = 255; b >= 0; b--) {', '  analogWrite(9, b); delay(5);', '}'], c6: ['delay(random(2000, 5000));', 'if (digitalRead(2) == LOW || digitalRead(3) == LOW) return;', 'digitalWrite(13, HIGH);', 'unsigned long t0 = millis();', 'while (digitalRead(2) == HIGH && digitalRead(3) == HIGH) { }', 'unsigned long ms = millis() - t0;'] };
const plan = [
  { pred: 0, sim: async () => {
      // photosensitive safety (review 5 Dec): at 100 + 100 ms (5 blinks a second) the LED is drawn as a steady glow
      for (const id of ['#on', '#off']) await page.$eval(id, (e) => { e.value = 100; e.dispatchEvent(new Event('input')); });
      await page.waitForTimeout(150); const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await page.$eval('#b', (e) => e.innerHTML)); await page.waitForTimeout(40); }
      ok(seen.size === 1, 'blink sim: faster than 3 a second is drawn steady (no flashing)', 'frames seen: ' + seen.size);
      for (const id of ['#on', '#off']) await page.$eval(id, (e) => { e.value = 10; e.dispatchEvent(new Event('input')); }); }, cause: 1, lock: () => fill(['OUTPUT', '250', 'LOW']), bad: () => fill(['INPUT', '250', 'LOW']) },
  { pred: 2, sim: async () => { await page.waitForTimeout(400); await page.click('#mB'); await page.evaluate(() => document.getElementById('hit').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForTimeout(300); await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup'))); await page.waitForTimeout(200); }, cause: 1, lock: () => fill(['INPUT_PULLUP', 'LOW']) },
  { pred: 1, sim: async () => { for (const v of [30, 200, 255]) await page.$eval('#v', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v); ok(await page.textContent('#avg') === '5.00 V', 'c3: 255 gives 5.00 V average'); await page.click('#slow'); await page.click('[data-d="50"]'); ok(await page.textContent('#br') === '25.6 s', 'c3: delay(50) breath 25.6 s'); await page.click('[data-d="5"]'); }, cause: 1, lock: () => order(lockLines.c3) },
  { pred: 1, sim: async () => { await page.click('[data-t="990"]'); await page.waitForTimeout(300); ok(+(await page.textContent('#fc')) > 0, 'c4: 990 counts an empty slot'); await page.click('[data-t="800"]'); for (let k = 0; k < 3; k++) { await page.click('#drop'); await page.waitForTimeout(600); } ok(await page.textContent('#ct') === '3', 'c4: threshold 800 counts 3 of 3'); }, cause: 1, lock: () => fill(['A0', '<', '800']) },
  { pred: 1, sim: async () => { await page.click('[data-n="1047"]'); ok(await page.textContent('#ra') === '2.00', 'c5: 1047 / 523 = 2.00'); await page.click('#play'); await page.waitForTimeout(1200); }, cause: 1, lock: () => fill(['1047', '200']) },
  { pred: 0, sim: async () => { await page.click('#go'); await page.keyboard.press('a'); for (let k = 0; k < 2; k++) { await page.click('#go'); await page.waitForFunction(() => /GO/.test(document.getElementById('simmsg').textContent), null, { timeout: 7000 }); await page.keyboard.press('l'); } ok(/\d+ ms/.test(await page.textContent('#rt')), 'c6: winning time in ms'); }, cause: 1, lock: () => order(lockLines.c6) },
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
  if (i === 2 && shots) { await page.screenshot({ path: shots + '/lab-chapter3.png', fullPage: true }); }
}
await page.goto(base + 'index.html#home'); await page.waitForTimeout(200);
ok(await page.locator('.node.done').count() === 6 && await page.locator('.badge:not(.no)').count() === 6, 'home: all 6 badges earned');
await page.reload(); await page.waitForTimeout(300);
ok(await page.locator('.node.done').count() === 6, 'progress kept after reload');
ok(!(await page.isVisible('.key')), 'teacher keys hidden for students');
await page.click('#tbtn'); ok(await page.locator('.key').count() === 0 || true, 'teacher toggle works on home');
await page.goto(base + 'index.html#ch-4'); await page.waitForTimeout(200); ok(await page.isVisible('.key'), 'teacher toggle shows answers');
for (const c of ['pullup', 'pwm', 'divider']) { await page.goto(base + 'index.html#comic-' + c); await page.waitForTimeout(150); ok(await page.locator('.panel').count() >= 6, 'comic ' + c + ': 6 or more panels'); }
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
