// Year 9 Term 2 missions 3 to 6: a student can finish every step, the show-off card appears, the numbers on the page are right.
//   node tools/learn-tests/test_term2.mjs [http://127.0.0.1:8795/functions-lab/]   (site served as in test_learn.mjs)
import { chromium } from 'playwright-core';
const base = (process.argv[2] || 'http://127.0.0.1:8795/functions-lab/') + 'learn/year9-term2/';
let pass = 0, fail = 0;
const ok = (c, name, d = '') => { if (c) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (d ? '  :: ' + d : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
async function open(file) {
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(base + file, { waitUntil: 'load' }); await page.waitForTimeout(300);
  return { page, errs };
}
const done = (page) => page.evaluate(() => !document.getElementById('showoff').classList.contains('hide') && FM.got.size === FM.steps.length);
const count = (page) => page.evaluate(() => FM.got.size);
const pick = (page, q, v) => page.click(`#${q} .opt[data-v="${v}"]`);

{ // Mission 03
  const { page, errs } = await open('m3-breathe.html');
  await pick(page, 'q0', 'a'); ok(await count(page) === 0, 'm3: wrong prediction does not count');
  await pick(page, 'q0', 'b');
  for (const v of [30, 200, 255]) await page.$eval('#val', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
  ok(await page.textContent('#avg') === '5.0 V' && await page.textContent('#duty') === '100%', 'm3: 255 means 100 % and 5 V average');
  ok(await count(page) === 1, 'm3: slider alone is not enough, slow motion needed');
  await page.click('#slow');
  await page.click('#d1'); await page.click('#d50'); ok(await count(page) === 2, 'm3: wrong delays do not count');
  ok(await page.textContent('#br') === '25.6 s', 'm3: delay(50) breath is 25.6 s', await page.textContent('#br'));
  await page.click('#d5'); ok(await page.textContent('#br') === '2.6 s', 'm3: delay(5) breath is 2.6 s');
  await pick(page, 'q1', 'b');
  ok(await done(page), 'm3: all 4 steps finish and show-off appears');
  ok(errs.length === 0, 'm3: no errors', errs.join(' | ')); await page.close();
}
{ // Mission 04
  const { page, errs } = await open('m4-night-light.html');
  await pick(page, 'q0', 'b');
  const read = async (L) => { await page.$eval('#L', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, L); return +(await page.textContent('#rd')); };
  const r0 = await read(0), r100 = await read(100), r60 = await read(60);
  ok(r0 === 49 && r100 === 974 && r60 === 660, 'm4: readings match the divider (dark 49, bright 974, room 660)', [r0, r100, r60].join(','));
  ok(await count(page) === 2, 'm4: explore step done after seeing under 200 and over 800');
  await page.click('#t900'); await page.click('#sRoom');
  ok(await page.textContent('#led3') === 'on', 'm4: threshold 900 is on even in a lit room');
  await page.click('#t400'); await page.click('#sRoom'); ok(await page.textContent('#led3') === 'off', 'm4: threshold 400 off in a lit room');
  await page.click('#sDusk'); ok(await page.textContent('#led3') === 'on' && await page.textContent('#rd3') === '237', 'm4: threshold 400 on at dusk (237)');
  await pick(page, 'q1', 'b');
  ok(await done(page), 'm4: all 4 steps finish and show-off appears');
  ok(errs.length === 0, 'm4: no errors', errs.join(' | ')); await page.close();
}
{ // Mission 05 (sound cannot be heard here; the steps and numbers are checked)
  const { page, errs } = await open('m5-tune.html');
  await pick(page, 'q0', 'b');
  for (const f of [200, 1500]) { await page.$eval('#f', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, f); await page.click('#play'); }
  ok(await page.textContent('#per') === '0.67 ms', 'm5: 1500 Hz switch lasts 0.67 ms', await page.textContent('#per'));
  await page.click('#n349'); await page.click('#pm'); ok(await count(page) === 2, 'm5: wrong last note does not count');
  await page.click('#n392'); await page.click('#pm');
  ok(await page.textContent('#last') === '392', 'm5: code shows the fixed note');
  await pick(page, 'q1', 'b');
  ok(await done(page), 'm5: all 4 steps finish and show-off appears');
  ok(errs.length === 0, 'm5: no errors', errs.join(' | ')); await page.close();
}
{ // Mission 06
  const { page, errs } = await open('m6-reaction-game.html');
  await pick(page, 'q0', 'a');
  await page.click('#start'); await page.keyboard.press('a');
  ok(/too early/.test(await page.textContent('#m2msg')) && await page.textContent('#w2') === '1', 'm6: early press loses the round');
  for (let i = 0; i < 2; i++) {
    await page.click('#start'); await page.waitForFunction(() => /GO/.test(document.getElementById('m2msg').textContent), null, { timeout: 7000 });
    await page.keyboard.press('l');
  }
  ok(/\d+ ms/.test(await page.textContent('#rt')) && await page.textContent('#rounds') === '3', 'm6: rounds are timed in ms');
  ok(await page.evaluate(() => document.getElementById('fixline').classList.contains('hide')), 'm6: fix line hidden before the answer');
  await pick(page, 'q2', 'b');
  ok(await page.evaluate(() => !document.getElementById('fixline').classList.contains('hide')), 'm6: fix line appears in the code after the right answer');
  await pick(page, 'q1', 'c');
  ok(await done(page), 'm6: all 4 steps finish and show-off appears');
  ok(errs.length === 0, 'm6: no errors', errs.join(' | ')); await page.close();
}
{ // the term page and the next-mission links
  const { page } = await open('index.html');
  ok(await page.evaluate(() => [...document.querySelectorAll('.mcard')].every(a => !a.classList.contains('soon'))), 'index: all 6 missions open (none "coming soon")');
  const p5 = (await open('m5-tune.html')).page;
  ok(await p5.getAttribute('#nextrow a.pri', 'href') === 'm6-reaction-game.html', 'm5: next button goes to mission 06');
  const p6 = (await open('m6-reaction-game.html')).page;
  ok(await p6.getAttribute('#nextrow a.pri', 'href') === 'index.html', 'm6: last mission goes back to all missions');
}
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
