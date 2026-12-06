import { V, VRE } from './studio-version.mjs';
// Version 4.27 checks: power-on start (first paint, once per session, shorter on return, skippable, never with reduced
// motion) and "raise your hand": the Home cast wave when a hand appears after 3 s with none.
//   node tools/v3-tests/test_v427.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(Object.assign(process.env.CHROME ? { executablePath: process.env.CHROME } : {}, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); };
const seed = (store) => ({ content: '(' + ((x) => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); Object.entries(x).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('s', '1'); } } catch (e) {} }).toString() + ')(' + JSON.stringify(store) + ')' });
async function open(store = {}, opts = {}) { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' }); const p = await ctx.newPage(); watch(p); await p.addInitScript(seed(store)); return { ctx, p }; }
// gone = removed, or faded out (the fade runs as a CSS animation even while scripts load)
const gone = (p, ms) => p.waitForFunction(() => { const o = document.getElementById('powerOn'); return !o || getComputedStyle(o).visibility === 'hidden'; }, null, { polling: 50, timeout: ms }).then(() => true, () => false);

let { ctx, p } = await open();
await p.goto(base + 'v3/', { waitUntil: 'commit' });
const shown = await p.waitForSelector('#powerOn', { state: 'attached', timeout: 3000 }).then(() => true, () => false);
ok('power-on: shows with the first paint on a first visit', shown);
ok('power-on: decorative only (hidden from screen readers)', shown && (await p.getAttribute('#powerOn', 'aria-hidden')) === 'true');
ok('power-on: designed as about 2 s of power-on then a 0.54 s fade, about 2.5 s in all (4.38; CSS, runs even while scripts load)', await p.$eval('#powerOn', (o) => getComputedStyle(o).animationDelay === '1.98s' && getComputedStyle(o).animationDuration === '0.54s'));
const g1 = await gone(p, 6000);
ok('power-on: gone once the Studio has started, then Home is ready', g1 && await p.isVisible('#homeScreen.on'));
// The Studio keeps the main thread busy for about 2.5 s after load on this machine, so the fade can only finish then (written down as a speed job).
const pw = await p.evaluate(() => window.FMPower); console.log('  measured: power-on ended ' + Math.round(pw.end - pw.start) + ' ms after it started');
ok('page: version ' + V + '', VRE.test(await p.textContent('#homeScreen')));
await p.reload({ waitUntil: 'load' });
ok('power-on: only once per browser session', (await p.$('#powerOn')) === null);
// raise your hand
const stage = await p.waitForFunction(() => !!(window.FMCast && window.FMCast.stage) && !!document.querySelector('#homeStage.live'), null, { timeout: 30000 }).then(() => true, () => false);
ok('wave: the Home stage is ready', stage);
await p.evaluate(() => { window.__hellos = []; const s = window.FMCast.stage, h = s.hello.bind(s); s.hello = (id) => { window.__hellos.push(id); h(id); }; });
const hand = () => p.evaluate(() => window.dispatchEvent(new CustomEvent('fms-hands', { detail: { right: { pointer: { x: 0.5, y: 0.5 }, palm: { x: 0.5, y: 0.5 } }, left: null, source: 'camera' } })));
await hand(); await p.waitForTimeout(800);
ok('wave: a hand appearing makes the three cast members wave, one after another', (await p.evaluate(() => window.__hellos.join())) === 'watt,ohm,zip', await p.evaluate(() => window.__hellos.join()));
ok('wave: the speech bubble says it sees you', /I see you! Kia ora/.test(await p.textContent('#homeBubble')));
await hand(); await p.waitForTimeout(400);
ok('wave: a hand that stays in view does not keep waving', (await p.evaluate(() => window.FMWave)) === 1);
await p.waitForTimeout(3200); await hand(); await p.waitForTimeout(800);
ok('wave: after 3 s with no hand, raising it again waves again', (await p.evaluate(() => window.FMWave)) === 2);
await p.evaluate(() => window.dispatchEvent(new CustomEvent('fms-hands', { detail: { right: { pointer: { x: 0.5, y: 0.5 } }, left: null, source: 'body' } })));
ok('wave: body pointing alone does not count as a raised hand', (await p.evaluate(() => window.FMWave)) === 2);
await ctx.close();

({ ctx, p } = await open({ 'fm-poweron-seen': '1' }));
await p.goto(base + 'v3/', { waitUntil: 'commit' }); await p.waitForSelector('#powerOn', { state: 'attached', timeout: 3000 }).catch(() => {});
ok('power-on: half as long on a return visit (0.99 s then a 0.27 s fade)', await p.$eval('#powerOn', (o) => getComputedStyle(o).animationDelay === '0.99s' && getComputedStyle(o).animationDuration === '0.27s'));
ok('power-on: gone on a return visit too', await gone(p, 6000));
await ctx.close();
({ ctx, p } = await open());
await p.goto(base + 'v3/', { waitUntil: 'commit' }); await p.waitForSelector('#powerOn', { state: 'attached', timeout: 3000 });
await p.mouse.down(); await p.mouse.up();
ok('power-on: a tap skips it (0.15 s fade as soon as the page can respond)', await gone(p, 4000) && (await p.evaluate(() => { const o = document.getElementById('powerOn'); return !o || o.classList.contains('off'); })));
ok('power-on: the element is tidied away afterwards', await p.waitForFunction(() => !document.getElementById('powerOn'), null, { timeout: 3000 }).then(() => true, () => false));
await ctx.close();
({ ctx, p } = await open({}, { reduced: true }));
await p.goto(base + 'v3/', { waitUntil: 'load' });
ok('power-on: never with reduced motion', (await p.$('#powerOn')) === null);
await ctx.close();
({ ctx, p } = await open({ 'fms-skip-home': '1' }));
await p.goto(base + 'v3/', { waitUntil: 'load' });
ok('power-on: never when Home is skipped', (await p.$('#powerOn')) === null);
await ctx.close();
ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
