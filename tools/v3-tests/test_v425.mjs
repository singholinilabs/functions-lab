import { V, VRE } from './studio-version.mjs';
// Version 4.25 checks: the Gesture school character picker never shows a different character silently.
// A cast model that fails to load is tried twice; then the first classic character is drawn, the picker moves to it,
// and a message says why. The next pick tries again. The picked button is scrolled into view on a phone.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v425.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
// ---------- Part 1: the low light boost stops re-testing (Doctor report from his Android phone, 5 Dec) ----------
const B = await import(pathToFileURL(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), 'site/v3/camera-boost.js')).href);
{
  const caps = { exposureMode: ['continuous', 'manual'], exposureTime: { min: 9.765625, max: 625, step: 9.765625 }, frameRate: { min: 0, max: 30 } };
  const cam = { mode: 'continuous', ms: null, calls: 0 };
  const track = { getCapabilities: () => caps, applyConstraints: async (c) => { const x = (c.advanced || [])[0] || {}; cam.calls++; cam.mode = x.exposureMode || cam.mode; cam.ms = x.exposureTime ? x.exposureTime / 10 : cam.ms; } };
  const sample = () => (cam.mode === 'manual' ? { fps: cam.ms <= 12 ? 29.8 : 15, luma: Math.round(cam.ms * 4 + 10) } : { fps: 10, luma: 95 });
  // the light reading keeps jumping (as a phone moved around a room would), so the watch wants to re-test again and again
  let flip = 0; const b = B.startBoost(track, { mode: 'auto', measure: async () => sample(), now: () => ({ fps: 29.8, luma: (flip++ % 2) ? 5 : 200 }), timing: { base: 5, settle: 5, trial: 5, watch: 10, cooldown: 20 } });
  await b.ready; await new Promise((r) => setTimeout(r, 1500));
  const st = b.state(); await b.stop();
  ok('boost: the light watch re-tests at most ' + B.WATCH_MAX + ' times in a session (was every 45 s, forever)', B.WATCH_MAX === 2 && st.probes === 1 + B.WATCH_MAX && st.watchProbes === B.WATCH_MAX, JSON.stringify({ probes: st.probes, watch: st.watchProbes }));
}

const browser = await chromium.launch(Object.assign(process.env.CHROME ? { executablePath: process.env.CHROME } : {}, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); };
async function game(viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);   // the offline cache would answer before the blocked route
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); sessionStorage.setItem('s', '1'); } } catch (e) {} });
  return { ctx, p };
}
const drawn = (p) => p.evaluate(() => { const m = window.FMMirror; const r = m && m.rig(); return { id: r && r.id, shown: m && m.shown() }; });

let { ctx, p } = await game({ width: 1280, height: 900 });
let zipTries = 0, block = true;
await p.route('**/cast/zip.glb', (r) => { zipTries++; return block ? r.abort() : r.continue(); });
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 });
ok('page: version ' + V + '', VRE.test(await p.textContent('#homeScreen')));
await (async (pg) => { if (await pg.$('#homeWorkshop[hidden]')) await pg.click('#homeWorkBtn'); })(p); await p.click('#homeScreen .hero [data-home="game"]');
const roster = await p.waitForFunction(() => window.FMMirror && window.FMMirror.roster().length > 10 && document.querySelectorAll('#mgWho button').length > 10, null, { timeout: 20000 }).then(() => true, () => false);
ok('picker: the game opens with the full roster', roster);
ok('picker: the label says how many characters and that there are more', /\(\d+ characters, scroll for more\)/.test(await p.textContent('#mgWhoL')));
ok('picker: the label is announced (live region)', (await p.getAttribute('#mgWhoL', 'aria-live')) === 'polite');
await p.waitForTimeout(2500); zipTries = 0;   // Home's character stage may already have tried zip.glb; count only this pick
await p.click('#mgWho button[data-id="zip"]');
await p.waitForFunction(() => /could not load/.test(document.getElementById('mgWhoL').textContent || ''), null, { timeout: 20000 }).catch(() => {});
const d1 = await drawn(p);
ok('fail: the model was tried twice before giving up', zipTries === 2, 'tries ' + zipTries);
ok('fail: the screen and the game agree on who is drawn (the plain Helper), not a silent swap', d1.id === 'plain' && d1.shown === 'plain', JSON.stringify(d1));
ok('fail: no picker button claims to be shown', (await p.getAttribute('#mgWho button[data-id="zip"]', 'aria-pressed')) === 'false');
ok('fail: a plain message says why and what to do', /Zip could not load \(check the internet\)\. Showing Helper for now\. Tap Zip to try again\./.test(await p.textContent('#mgWhoL')));
block = false;
await p.click('#mgWho button[data-id="zip"]');
const back = await p.waitForFunction(() => window.FMMirror.shown() === 'zip', null, { timeout: 20000 }).then(() => true, () => false);
const d2 = await drawn(p);
ok('retry: tapping Zip again loads it once the network is back (no stuck failure)', back && d2.id === 'zip', JSON.stringify(d2));
ok('retry: the message clears', /Pick who copies you/.test(await p.textContent('#mgWhoL')) && (await p.getAttribute('#mgWho button[data-id="zip"]', 'aria-pressed')) === 'true');
await ctx.close();

({ ctx, p } = await game({ width: 390, height: 844 }));
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 });
await p.$eval('#homeScreen .hero [data-home="game"]', (b) => b.click());
await p.waitForFunction(() => document.querySelectorAll('#mgWho button').length > 10, null, { timeout: 20000 });
const last = await p.$eval('#mgWho', (w) => w.lastElementChild.dataset.id);
await p.$eval('#mgWho button[data-id="' + last + '"]', (b) => b.click());
await p.waitForTimeout(800);
ok('phone: the picked character at the end of the strip is scrolled into view', await p.$eval('#mgWho', (w) => { const b = w.querySelector('[aria-pressed="true"]').getBoundingClientRect(), r = w.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; }));
ok('phone: the strip shows a fade at its edge so it looks scrollable', await p.$eval('#mgWho', (w) => /gradient/.test(getComputedStyle(w).maskImage || getComputedStyle(w).webkitMaskImage || '')));
await ctx.close();
ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
