import { V, VRE } from './studio-version.mjs';
// Version 4.26 checks: buttons are switches (press, LED states) and circuit sounds for real moments only, with one
// remembered mute switch shared by the Studio and the story labs.
//   node tools/v3-tests/test_v426.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); };
const fresh = { content: '(' + (() => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); sessionStorage.setItem('s', '1'); } } catch (e) {} }).toString() + ')()' };

let ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
let p = await ctx.newPage(); watch(p); await p.addInitScript(fresh);
await p.addInitScript(() => { window.FMS_API = 'http://127.0.0.1:9911'; });
await p.route('http://127.0.0.1:9911/**', (r) => r.fulfill({ status: 401, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"invalid_login"}' }));
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 }); await p.waitForTimeout(800);
ok('page: version ' + V + '', VRE.test(await p.textContent('#homeScreen')));
ok('sound: Home has one sound switch, on by default', (await p.getAttribute('#homeScreen [data-sound-toggle]', 'aria-pressed')) === 'true' && /Sound on/.test(await p.textContent('#homeScreen [data-sound-toggle]')));
await p.click('#homeScreen [data-sound-toggle]');
ok('sound: the switch mutes and remembers it', (await p.getAttribute('#homeScreen [data-sound-toggle]', 'aria-pressed')) === 'false' && (await p.evaluate(() => localStorage.getItem('fm-sound'))) === 'off' && !(await p.evaluate(() => window.FMSwitch.soundOn())));
await p.click('#homeScreen [data-sound-toggle]');
ok('sound: switching back on plays one confirming tone', (await p.evaluate(() => localStorage.getItem('fm-sound'))) === 'on' && (await p.evaluate(() => window.FMSwitch.heard.join())) === 'ok');
ok('press: buttons click down (transform, 120 ms)', await p.$eval('#homeScreen .hc', (b) => /transform/.test(getComputedStyle(b).transitionProperty) && /0\.12s/.test(getComputedStyle(b).transitionDuration)));
await (async (pg) => { if (await pg.$('#homeWorkshop[hidden]')) await pg.click('#homeWorkBtn'); })(p); await p.click('#homeScreen .hero [data-home="missions"]'); await p.waitForTimeout(300);
await p.$eval('nav.tabs button[data-tab="lessons"]', (b) => b.click());
await p.waitForSelector('#storyLabs .lh-class', { timeout: 15000 });
await p.click('#storyLabs .lh-cls-box summary');
await p.fill('input[name=school]', 'TEST'); await p.fill('input[name=ref]', 'S2026001'); await p.fill('input[name=pin]', '1234');
await p.click('.lh-cls-form button[type=submit]');
await p.waitForFunction(() => /did not match/.test(document.querySelector('.lh-cls-err')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
ok('sign-in: a wrong PIN flashes the button LED red', (await p.getAttribute('.lh-cls-form button[type=submit]', 'data-led')) === 'err');
ok('sign-in: and plays the low "try again" buzz once', (await p.evaluate(() => window.FMSwitch.heard.filter((x) => x === 'no').length)) === 1);
ok('sign-in: no sound on ordinary clicks (only 2 sounds so far)', (await p.evaluate(() => window.FMSwitch.heard.length)) === 2, await p.evaluate(() => window.FMSwitch.heard.join()));
await p.waitForTimeout(1600);
ok('sign-in: the LED goes off by itself', (await p.getAttribute('.lh-cls-form button[type=submit]', 'data-led')) === null);

// story lab: same switch, sounds for real moments
const lab = base + 'learn/y9t1-kowhai-street/index.html';
await p.goto(lab + '#ch-1'); await p.waitForTimeout(400);
ok('lab: the sound switch shows the shared setting (on)', /Sound on/.test(await p.textContent('#sbtn')) && (await p.getAttribute('#sbtn', 'aria-pressed')) === 'true');
await p.evaluate(() => { const f = { predict: 1, sim: 1, case: 1 }; localStorage.setItem('fmlab_y9t1', JSON.stringify({ c1: f })); });
await p.reload(); await p.waitForTimeout(400);
const sel = await p.$$('select.slot');
for (const s of sel) { const opts = await s.$$eval('option', (o) => o.map((x) => x.value)); await s.selectOption(opts[opts.length - 1]); }
await p.click('#trylock');
const s1 = await p.evaluate(() => window.FMLab.sounds.slice());
const wrong = s1.includes('no');
ok('lab: a wrong lock buzzes and flashes red (or the guess happened to be right)', wrong ? (await p.getAttribute('#trylock', 'data-led')) === 'err' : s1.includes('badge'), s1.join());
await p.click('#sbtn');
ok('lab: muting in the lab mutes the Studio too (same switch)', (await p.evaluate(() => localStorage.getItem('fm-sound'))) === 'off' && /Sound off/.test(await p.textContent('#sbtn')));
await ctx.close();

ctx = await browser.newContext({ reducedMotion: 'reduce' }); p = await ctx.newPage(); watch(p); await p.addInitScript(fresh);
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 });
ok('reduced motion: no press movement and no shake', await p.evaluate(() => { const b = document.createElement('button'); b.className = 'btn'; b.dataset.led = 'err'; document.body.appendChild(b); const cs = getComputedStyle(b); return cs.animationName === 'none' && !/transform/.test(cs.transitionProperty); }));
await ctx.close();
ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
