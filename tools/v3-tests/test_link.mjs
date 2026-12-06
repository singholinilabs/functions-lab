import { V, VRE } from './studio-version.mjs';
// Board Talk checks (Studio 4.31): the rules in Node, then the real page in Chrome.
//   python3 -m http.server 8795 --directory /tmp/pages   (site/ linked as /tmp/pages/functions-lab)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_link.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import * as L from '../../site/v3/link/link-logic.js';
let pass = 0, fail = 0;
const ok = (m, c) => { if (c) { pass++; } else { fail++; console.log('FAIL', m); } };
const codes = (an) => an.problems.map((p) => p.code);
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';

// ---- rules ----
{ const w = L.preset('uart', false);
  const an = L.analyse(w, 'uno', 'esp32');
  ok('raw Uno to ESP32 serial flags 5 V into 3.3 V as danger', an.problems[0].level === 'danger' && an.problems[0].code === 'over-volt' && !an.ok);
  ok('3.3 V into the Uno is info, not an error', codes(an).includes('low-high'));
  const r = L.send('a', 'hi', w, 'uno', 'esp32'); ok('danger send still arrives but is flagged', r.got === 'hi' && r.level === 'danger');
  const r2 = L.send('b', 'yo', w, 'uno', 'esp32'); ok('ESP32 to Uno arrives ok', r2.got === 'yo' && r2.level === 'ok' && r2.to === 'a'); }
{ const w = L.settle(L.preset('uart'), 'uno', 'esp32');
  ok('safe preset puts a divider only on the 5 V TX wire', w[0].via === 'divider' && w[1].via === '' && w[2].via === '');
  ok('safe Uno to ESP32 serial is ok', L.analyse(w, 'uno', 'esp32').ok);
  ok('message path uses TX wire and GND', JSON.stringify(L.send('a', 'hi', w, 'uno', 'esp32').path) === '[0,2]'); }
{ const w = L.settle(L.preset('uart'), 'esp32', 'pico');
  ok('two 3.3 V boards need no parts', w.every((x) => x.via === '') && L.analyse(w, 'esp32', 'pico').ok);
  ok('baud mismatch garbles text', (() => { const s = { baud: { a: 9600, b: 115200 } }; const r = L.send('a', 'hello', w, 'esp32', 'pico', s); return r.got && r.got !== 'hello' && r.got.length === 5 && codes(L.analyse(w, 'esp32', 'pico', s)).includes('baud'); })());
  ok('garble is the same every time', L.garble('abc') === L.garble('abc'));
  const noG = w.filter((x) => x.a !== 'a.gnd');
  ok('missing GND is an error and nothing readable arrives', codes(L.analyse(noG, 'esp32', 'pico')).includes('no-gnd') && L.send('a', 'x', noG, 'esp32', 'pico').got === null);
  const div = L.setVia(w, 0, 'divider');
  ok('divider on a 3.3 V signal warns', codes(L.analyse(div, 'esp32', 'pico')).includes('divider-low')); }
{ let w = []; w = L.addWire(w, 'a.tx', 'b.tx').wires; w = L.addWire(w, 'a.gnd', 'b.gnd').wires;
  ok('TX to TX is an error', codes(L.analyse(w, 'esp32', 'pico')).includes('tx-tx'));
  ok('same-board wire refused', L.addWire([], 'a.tx', 'a.rx').why.startsWith('Both ends'));
  ok('duplicate wire refused', L.addWire(w, 'b.tx', 'a.tx').why.includes('already'));
  ok('bad pin refused', L.addWire([], 'a.vin', 'b.rx').why === 'unknown pin');
  ok('remove wire', L.removeWire(w, 0).length === 1);
  const p = L.addWire([], 'a.pwr', 'b.pwr').wires; ok('5V to 3V3 power is danger', L.analyse(p, 'uno', 'pico').problems[0].code === 'power-mix');
  ok('Uno SoftwareSerial above 57600 warns', codes(L.analyse(L.settle(L.preset('uart'), 'uno', 'pico'), 'uno', 'pico', { baud: { a: 115200, b: 115200 } })).includes('soft-fast')); }
{ const w = L.settle(L.preset('i2c'), 'uno', 'esp32');
  ok('mixed I2C safe preset uses shifters on SDA and SCL', w[0].via === 'shifter' && w[1].via === 'shifter');
  ok('safe mixed I2C is ok', L.analyse(w, 'uno', 'esp32', { pullups: true }).ok);
  const raw = L.preset('i2c', false);
  ok('mixed I2C without shifter warns', codes(L.analyse(raw, 'uno', 'esp32', { pullups: true })).includes('i2c-mix'));
  ok('target cannot start a message', L.send('b', 'x', w, 'uno', 'esp32', { controller: 'a', pullups: true }).got === null);
  ok('controller message arrives', L.send('a', 'x', w, 'uno', 'esp32', { controller: 'a', pullups: true }).got === 'x');
  ok('Pico as I2C target is refused', codes(L.analyse(L.preset('i2c'), 'esp32', 'pico', { controller: 'a' })).includes('pico-target'));
  ok('no pull-ups warns', codes(L.analyse(L.preset('i2c'), 'esp32', 'pico', { controller: 'b' })).includes('pullups'));
  const cross = [{ a: 'a.sda', b: 'b.scl', via: '' }, { a: 'a.gnd', b: 'b.gnd', via: '' }];
  ok('SDA to SCL is an error', codes(L.analyse(cross, 'esp32', 'pico')).includes('i2c-cross'));
  ok('divider on I2C is an error', codes(L.analyse(L.setVia(w, 0, 'divider'), 'uno', 'esp32', { pullups: true })).includes('i2c-divider')); }
{ const w = L.settle(L.preset('uart'), 'uno', 'pico');
  ok('Uno code uses SoftwareSerial on 10 and 11', /SoftwareSerial link\(10, 11\)/.test(L.codeFor('a', w, 'uno', 'pico').text));
  ok('Pico code is MicroPython UART0 on GP0 and GP1', /UART\(0, baudrate=9600, tx=Pin\(0\), rx=Pin\(1\)\)/.test(L.codeFor('b', w, 'uno', 'pico').text));
  ok('ESP32 code uses Serial2 on 16 and 17', /Serial2\.begin\(9600, SERIAL_8N1, 16, 17\)/.test(L.codeFor('a', w, 'esp32', 'pico').text));
  const i = L.preset('i2c'); ok('Pico I2C controller code writes to address 8', /writeto\(8/.test(L.codeFor('b', i, 'esp32', 'pico', { controller: 'b' }).text));
  ok('ESP32 I2C target code', /Wire\.begin\(\(uint8_t\)8, 21, 22/.test(L.codeFor('a', i, 'esp32', 'pico', { controller: 'b' }).text)); }
const src = fs.readFileSync('site/v3/link/index.html', 'utf8') + fs.readFileSync('site/v3/link/link-logic.js', 'utf8');
ok('no em dash in page or rules', !src.includes('—'));
ok('licence line present', src.includes('© 2026 Parminder Singh. All rights reserved.'));

// ---- page ----
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const motion of ['no-preference', 'reduce']) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, reducedMotion: motion });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base + 'v3/link/index.html'); await p.waitForSelector('#bench .pin');
  ok(`[${motion}] 12 pins drawn`, (await p.locator('#bench .pin').count()) === 12);
  ok(`[${motion}] starts with no wires`, await p.isVisible('#noWires'));
  // keyboard wiring: Uno TX then ESP32 RX
  await p.locator('#bench .pin[aria-label^="Arduino Uno pin D11"]').focus(); await p.keyboard.press('Enter');
  await p.locator('#bench .pin[aria-label^="ESP32 DevKit pin GPIO16"]').focus(); await p.keyboard.press('Enter');
  ok(`[${motion}] keyboard adds a wire`, (await p.locator('#wires li').count()) === 1);
  ok(`[${motion}] danger shown for 5 V into ESP32`, (await p.locator('#probs li[data-level=danger]').count()) === 1);
  await p.click('[data-preset=uart]');
  ok(`[${motion}] safe preset: ready`, /Safe and ready/.test(await p.textContent('#verdict')));
  await p.fill('#txtA', 'kia ora'); await p.click('#sendA button');
  await p.waitForFunction(() => /got: kia ora/.test(document.getElementById('monB').textContent), null, { timeout: 5000 });
  ok(`[${motion}] message arrives on the right board`, true);
  ok(`[${motion}] character bubble shows it`, (await p.textContent('#whoB .bubble')) === 'kia ora');
  await p.selectOption('#baudB', '115200'); await p.fill('#txtA', 'abc'); await p.click('#sendA button');
  await p.waitForFunction(() => (document.getElementById('monB').textContent.match(/got:/g) || []).length === 2, null, { timeout: 5000 });
  ok(`[${motion}] different baud garbles`, !/got: abc/.test(await p.textContent('#monB')));
  await p.click('[data-preset=i2c]');
  ok(`[${motion}] I2C settings shown`, await p.isVisible('#i2cSet'));
  await p.selectOption('#selB', 'pico');
  ok(`[${motion}] code panels update for Pico`, /MicroPython|from machine/.test(await p.textContent('#codeB')));
  ok(`[${motion}] back link shown when not in a frame`, await p.isVisible('#back'));
  ok(`[${motion}] no console errors`, errs.length === 0); if (errs.length) console.log(errs);
  await ctx.close();
}
{ // inside the Studio Lessons tab: the button exists in the built learnhub
  const lh = fs.readFileSync('site/v3/studio-learnhub.js', 'utf8'); ok('Learn hub has the Board Talk button', lh.includes('data-lhlink') && lh.includes('link/index.html'));
  const sw = fs.readFileSync('site/v3/sw.js', 'utf8'); ok('offline cache has the page', sw.includes('./link/index.html') && sw.includes('./link/link-logic.js'));
  const ctx = await browser.newContext(); const p = await ctx.newPage(); await p.goto(base + 'v3/index.html');
  ok('studio: version ' + V + '', VRE.test(await p.textContent('#appVersion'))); await ctx.close(); }
await browser.close();
console.log(`link: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
