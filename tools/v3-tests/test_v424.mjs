import { V, VRE } from './studio-version.mjs';
// Version 4.24 checks: Home makeover step 1 (breadboard look, Today strip, cards in three groups).
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v424.mjs [http://127.0.0.1:8795/functions-lab/] [shots-folder]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', shots = process.argv[3];
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of 501/.test(m.text())) errs.push(m.text()); }); };
const seed = (store) => ({ content: '(' + ((x) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); Object.entries(x).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1'); } } catch (e) {} }).toString() + ')(' + JSON.stringify(store) + ')' });
const f = { predict: 1, sim: 1, case: 1, lock: 1 };
async function home(store, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); watch(p); await p.addInitScript(seed(store));
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 }); await p.waitForTimeout(900);
  return p;
}

let p = await home({ fmlab_y9t1: JSON.stringify({ c1: f, c2: f }) });
ok('page: version ' + V + ' in the footer and on Home', VRE.test(await p.textContent('#appVersion')) && VRE.test(await p.textContent('#homeScreen')));
ok('groups: three groups named Learn, Build and Connect', (await p.$$eval('#homeScreen .hgrp h3', (h) => h.map((x) => x.childNodes[0].textContent.trim()).join(','))) === 'Learn,Build,Connect');
ok('groups: all nine cards kept, with the same buttons', (await p.$$eval('#homeScreen .hgrp .hc[data-home]', (b) => b.map((x) => x.dataset.home).sort().join(','))) === 'bench,build,game,kit,lessons,missions,specs,storylabs,usb');
ok('groups: the 4.42 kit guide link opens ../kits/', (await p.$$eval('#homeScreen .hgrp a.hc:not([data-home])', (a) => a.map((x) => x.getAttribute('href')).join(','))) === '../kits/');
ok('groups: at most 4 cards in a group', await p.$$eval('#homeScreen .hgrp', (g) => g.every((x) => x.querySelectorAll('.hc').length <= 4)));
ok('today: shows the next chapter of the term in progress', await p.isVisible('#homeToday') && /Next up: Teach the street to see/.test(await p.textContent('#homeToday')) && /chapter 3 of 6/.test(await p.textContent('#homeToday')));
ok('today: its button says Carry on and is a real button', /Carry on/.test(await p.textContent('#homeToday .big')) && (await p.getAttribute('#homeToday .big', 'type')) === 'button');
const contrast = await p.evaluate(() => {
  const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number), lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bg = getComputedStyle(document.getElementById('homeScreen')).backgroundColor, card = getComputedStyle(document.querySelector('#homeScreen .hc')).backgroundColor;
  return { title: ratio(getComputedStyle(document.getElementById('homeTitle')).color, bg), sub: ratio(getComputedStyle(document.querySelector('#homeScreen .hs')).color, bg),
    card: ratio(getComputedStyle(document.querySelector('#homeScreen .hc small')).color, card), big: ratio(getComputedStyle(document.querySelector('#homeScreen .big')).color, getComputedStyle(document.querySelector('#homeScreen .big')).backgroundColor) };
});
ok('contrast: title, subtitle, card text and main button all 4.5:1 or more', Object.values(contrast).every((v) => v >= 4.5), JSON.stringify(contrast));
ok('buttons: Home buttons at least 44 px tall', await p.$$eval('#homeScreen .hc, #homeScreen .big, #homeScreen .ghost', (b) => b.filter((x) => x.offsetParent).every((x) => x.getBoundingClientRect().height >= 44)));
ok('feedback: cards lift on hover and press in (transform transition, 120 ms)', await p.$eval('#homeScreen .hc', (c) => /transform/.test(getComputedStyle(c).transitionProperty) && /0\.12s/.test(getComputedStyle(c).transitionDuration)));
if (shots) await p.screenshot({ path: shots + '/v424-home.png' });
await p.click('#homeToday .big');
ok('today: the button opens the Lessons tab with the Today card', await p.waitForFunction(() => !document.getElementById('homeScreen').classList.contains('on') && !!document.querySelector('#storyLabs .lh-today'), null, { timeout: 15000 }).then(() => true, () => false));
await p.evaluate(() => document.body.classList.add('dark'));
ok('dark mode: Home switches to the dark board', await p.$eval('#homeScreen', (h) => getComputedStyle(h).backgroundColor === 'rgb(18, 24, 33)'));
await p.context().close();

p = await home({});
ok('today: a new student is told where to start', /Start here: /.test(await p.textContent('#homeToday')) && /Start/.test(await p.textContent('#homeToday .big')));
await p.context().close();
p = await home({ fm_term_access: '[]' });
ok('today: hidden when the teacher has opened no term', await p.isHidden('#homeToday'));
await p.context().close();
p = await home({}, { reduced: true });
ok('reduced motion: no movement on the cards', await p.$eval('#homeScreen .hc', (c) => !/transform/.test(getComputedStyle(c).transitionProperty)));
await p.context().close();
p = await home({}, { viewport: { width: 390, height: 844 } });
ok('phone: Home has no sideways scrolling', await p.$eval('#homeScreen', (h) => h.scrollWidth <= h.clientWidth + 1));
if (shots) await p.screenshot({ path: shots + '/v424-phone.png' });
await p.context().close();
ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
