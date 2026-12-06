import { V, VRE } from './studio-version.mjs';
// Student home bench checks (Studio 4.29, version check 4.30): the rules in Node, then the real page in Chrome.
//   python3 -m http.server 8795 --directory /tmp/pages   (site/ linked as /tmp/pages/functions-lab)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_home.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const L = await import(pathToFileURL(path.join(root, 'site/v3/home/bench-logic.js')).href);
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const cur = JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8'));
const NCH = 6 * cur.years.flatMap((y) => y.terms).filter((t) => t.folder).length;
const map = JSON.parse(fs.readFileSync(path.join(root, 'site/v3/home/bench-map.json'), 'utf8'));
const parts = JSON.parse(fs.readFileSync(path.join(root, 'site/v3/parts/parts.json'), 'utf8')).parts;
const mk = (o = {}) => { const s = { ...o }; return { getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); } }; };
const full = { predict: 1, sim: 1, case: 1, lock: 1 };

// ---------- Part 1: rules ----------
const ms = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }];
ok('rules: a chapter is done only when all four steps are done', JSON.stringify(L.localDoneIds('u', ms, mk({ fmlab_u: JSON.stringify({ c1: full, c2: { predict: 1, sim: 1, case: 1 } }) }))) === '["c1"]');
ok('rules: broken saved progress counts as nothing done', L.localDoneIds('u', ms, mk({ fmlab_u: '{oops' })).length === 0);
ok('rules: server done rows need step *', JSON.stringify(L.serverDoneIds([{ mission: 'c2', step: '*' }, { mission: 'c3', step: 'sim' }, null])) === '["c2"]');
ok('rules: device and server progress are joined', JSON.stringify(L.mergeDone(ms, ['c1'], ['c3'])) === '[true,false,true]');
ok('rules: closed term is locked', L.chapterState(false, [true, false], 0) === 'locked');
ok('rules: first not done chapter is next, later ones are todo', ['done', 'next', 'todo'].join() === [0, 1, 2].map((i) => L.chapterState(true, [true, false, false], i)).join());
ok('rules: a broken teacher list counts as no list', L.termAccess(mk({ fm_term_access: '{x' })) === null);
const rows = L.benchTerms(cur, map, ['y9t1']);
ok('rules: every ready term are on the bench with 6 chapters each', rows.length === cur.years.flatMap((y) => y.terms).filter((t) => t.folder).length && rows.every((r) => r.ready && r.chapters.length === 6), rows.length);
ok('rules: only the teacher\'s open terms are open', rows.filter((r) => r.open).map((r) => r.unit).join() === 'y9t1');
const ids = new Set(parts.map((p) => p.id));
ok('map: every chapter has a real part id from parts.json', rows.every((r) => r.chapters.every((c) => c.part && ids.has(c.part))), JSON.stringify(rows.flatMap((r) => r.chapters).filter((c) => !c.part || !ids.has(c.part)).map((c) => c.part)));
ok('map: every part file exists', rows.every((r) => r.chapters.every((c) => fs.existsSync(path.join(root, 'site/v3/parts', parts.find((p) => p.id === c.part).file)))));
ok('map: every part has sizes for scaling', rows.every((r) => r.chapters.every((c) => Array.isArray(parts.find((p) => p.id === c.part).sizeMm))));
ok('map: no term repeats a part more than twice', Object.values(map.units).every((a) => Math.max(...Object.values(a.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {}))) <= 2));
const dd = Object.fromEntries(rows.map((r) => [r.unit, [true, true, true, true, true, true]]));
dd.y9t1 = [true, true, false, false, false, false];
const rows2 = L.benchTerms(cur, map, null);
ok('rules: start term is the saved one if open', L.startTerm(rows2, dd, 'y9t2').unit === 'y9t2');
ok('rules: otherwise the first open term not finished', L.startTerm(rows2, dd, '').unit === 'y9t1');
ok('rules: a locked saved term is never picked', L.startTerm(L.benchTerms(cur, map, ['y9t1']), dd, 'y9t2').unit === 'y9t1');
ok('rules: scale fits a big board and a small part to the same size', Math.abs(68.6 * L.fitScale([68.6, 20, 53], 5.2) - 5.2) < 0.01 && 6 * L.fitScale([6, 2, 2], 5.2) <= 3.7);
ok('rules: slots are three across, two rows, centred', L.slot(0).x < 0 && L.slot(1).x === 0 && L.slot(2).x > 0 && L.slot(0).z < L.slot(3).z);
ok('rules: 3D starts unless off, no WebGL, or reduced motion', L.wants3d({ saved: null, webgl: true, reduced: false }) && !L.wants3d({ saved: '0', webgl: true, reduced: false }) && !L.wants3d({ saved: null, webgl: false, reduced: false }) && !L.wants3d({ saved: null, webgl: true, reduced: true }));
ok('rules: the student can turn 3D on even with reduced motion', L.wants3d({ saved: '1', webgl: true, reduced: true }) && L.wants3d({ saved: null, webgl: true, reduced: true, override: true }));

// ---------- Part 2: the page ----------
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const url = base + 'v3/home/index.html';
async function open(init = {}, ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, ...ctxOpts });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript((i) => { for (const k in i.ls) localStorage.setItem(k, i.ls[k]); if (i.nogl) { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; } if (i.api) window.FMS_API = i.api; }, { ls: init.ls || {}, nogl: !!init.nogl, api: init.api || null });
  await p.goto(url); await p.waitForFunction(() => document.body.dataset.mode && document.body.dataset.mode !== 'loading', null, { timeout: 20000 });
  return { ctx, p, errs };
}
const states = (p) => p.$$eval('#labels .tag', (e) => e.map((x) => x.dataset.state));
const dn = { y9t1: JSON.stringify({ c1: full, c2: full, c3: { predict: 1 } }) };

// A: signed out, progress on this device, 3D on
{
  const { ctx, p, errs } = await open({ ls: { fmlab_y9t1: dn.y9t1 } });
  ok('3D: mode is 3d and the stage shows', await p.getAttribute('body', 'data-mode') === '3d' && await p.isVisible('#stage'));
  ok('3D: the plain list is hidden while 3D is on', !(await p.isVisible('#plain')));
  ok('3D: six chapter buttons with done, done, next, todo...', (await states(p)).join() === 'done,done,next,todo,todo,todo', (await states(p)).join());
  await p.waitForFunction(() => { const i = window.__home.info(); return i && i.render.triangles > 0; }, null, { timeout: 25000 }).catch(() => {});
  const inf = await p.evaluate(() => { const i = window.__home.info(); return i && { tri: i.render.triangles, calls: i.render.calls, geo: i.memory.geometries }; });
  ok('3D: the scene drew parts (triangles > 0)', !!inf && inf.tri > 0, JSON.stringify(inf));
  ok('3D: draw calls stay under 50', !!inf && inf.calls < 50, JSON.stringify(inf));
  ok('3D: no page errors', errs.length === 0, errs.join(' | '));
  ok('3D: done chapter label carries a tick and a spoken state', /✓/.test(await p.textContent('#labels .tag[data-i="0"]')) && /done/.test(await p.getAttribute('#labels .tag[data-i="0"]', 'aria-label')));
  ok('3D: the summary says 2 of 6', /2 of 6 chapters done/.test(await p.textContent('#sum')));
  const href = await p.getAttribute('#labels .tag[data-i="2"]', 'href');
  ok('3D: a chapter button links to its lab chapter', /learn\/y9t1-kowhai-street\/index\.html#ch-3$/.test(href), href);
  // memory: switch terms back and forth, geometry count must not keep growing
  const geoAfter = async () => { await p.waitForTimeout(900); return p.evaluate(() => window.__home.info().memory.geometries); };
  await p.click('#tabs button[data-unit="y9t2"]'); const g1 = await geoAfter();
  await p.click('#tabs button[data-unit="y9t1"]'); await geoAfter();
  await p.click('#tabs button[data-unit="y9t2"]'); const g2 = await geoAfter();
  await p.click('#tabs button[data-unit="y9t1"]'); await geoAfter();
  await p.click('#tabs button[data-unit="y9t2"]'); const g3 = await geoAfter();
  ok('3D: switching terms does not leak geometry (same count on the 3rd visit)', g3 === g2, g1 + ' ' + g2 + ' ' + g3);
  // clicking the part itself (not its button) opens the chapter
  await p.click('#tabs button[data-unit="y9t1"]'); await p.waitForTimeout(1500);
  await p.screenshot({ path: (process.argv[3] || '/tmp') + '/home-3d.png' });
  const pt = await p.evaluate(() => window.__home.project(2));
  await p.mouse.click(pt.x, pt.y); await p.waitForURL(/learn\/y9t1-kowhai-street\/index\.html#ch-3/, { timeout: 8000 }).then(() => ok('3D: clicking the part opens its chapter', true), () => ok('3D: clicking the part opens its chapter', false, p.url() + ' at ' + JSON.stringify(pt)));
  await ctx.close();
}
// B: 3D turned off: plain list only, no canvas work
{
  const { ctx, p, errs } = await open({ ls: { fm_home3d: '0', fmlab_y9t1: dn.y9t1 } });
  ok('list: mode is list, list shows, stage hidden', await p.getAttribute('body', 'data-mode') === 'list' && await p.isVisible('#plain') && !(await p.isVisible('#stage')));
  ok('list: every chapter is a link (6 per ready term)', (await p.$$eval('#plain li a', (e) => e.length)) === NCH);
  ok('list: states are spoken in words (Done, Next, To do)', (await p.$$eval('#plain ol[data-unit="y9t1"] li .st', (e) => e.slice(0, 4).map((x) => x.textContent))).join() === 'Done,Done,Next,To do');
  ok('list: no 3D code was started (no renderer)', await p.evaluate(() => window.__home.info() === null));
  ok('list: the button offers to turn 3D on', /Turn 3D on/.test(await p.textContent('#mode')));
  ok('list: no page errors', errs.length === 0, errs.join(' | '));
  await p.click('#mode'); await p.waitForFunction(() => document.body.dataset.mode === '3d');
  ok('list: turning 3D on hides the list and remembers it', !(await p.isVisible('#plain')) && await p.evaluate(() => localStorage.getItem('fm_home3d')) === '1');
  await ctx.close();
}
// C: reduced motion starts with the list; D: no WebGL starts with the list and hides the switch
{
  const { ctx, p } = await open({}, { reducedMotion: 'reduce' });
  ok('reduced motion: starts with the plain list', await p.getAttribute('body', 'data-mode') === 'list' && await p.isVisible('#plain'));
  await ctx.close();
  const d = await open({ nogl: true });
  ok('no WebGL: plain list shows and the 3D switch is hidden', await d.p.getAttribute('body', 'data-mode') === 'list' && await d.p.isVisible('#plain') && !(await d.p.isVisible('#mode')));
  await d.ctx.close();
}
// E: teacher locks: only y9t1 is open
{
  const { ctx, p } = await open({ ls: { fm_term_access: '["y9t1"]' } });
  await p.click('#tabs button[data-unit="y9t3"]');
  ok('locked: the tab says locked', /locked/.test(await p.textContent('#tabs button[data-unit="y9t3"]')));
  ok('locked: chapter buttons are not links and read locked', (await p.$$eval('#labels .tag', (e) => e.every((x) => x.tagName === 'BUTTON' && x.dataset.state === 'locked'))));
  // the labels follow the 3D bench every frame (and are rebuilt when data arrives), so a click at screen coordinates can
  // land beside the moving label: flaky. Click the element itself, then wait for the message.
  await p.evaluate(() => document.querySelector('#labels .tag[data-i="0"]').click());
  const said = await p.waitForFunction(() => /teacher opens this term/.test(document.getElementById('msg')?.textContent || ''), null, { timeout: 5000 }).then(() => true, () => false);
  ok('locked: tapping one explains, and stays on the page', said && /home\/index\.html/.test(p.url()));
  await ctx.close();
}
// F: signed in: the class server's done chapters join this device's
{
  const api = 'http://127.0.0.1:9';
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  await ctx.route(api + '/**', (r) => {
    const u = new URL(r.request().url()); const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.pathname === '/v2/student/progress' && u.searchParams.get('unit') === 'y9t1') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ unit: 'y9t1', rows: [{ mission: 'c5', step: '*', done_at: 1 }, { mission: 'c4', step: 'sim', done_at: 1 }] }) });
    return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ unit: 'x', rows: [] }) });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript((a) => { window.FMS_API = a; localStorage.setItem('fm_class', JSON.stringify({ token: 'st_test', school: 'ABC', ref: 's1', name: 'Test' })); localStorage.setItem('fm_home3d', '0'); localStorage.setItem('fmlab_y9t1', '{"c1":{"predict":1,"sim":1,"case":1,"lock":1}}'); }, api);
  await p.goto(url); await p.waitForFunction(() => document.querySelectorAll('#plain ol[data-unit="y9t1"] li[data-state=done]').length >= 2, null, { timeout: 15000 }).catch(() => {});
  const st = await p.$$eval('#plain ol[data-unit="y9t1"] li', (e) => e.slice(0, 6).map((x) => x.dataset.state));
  ok('signed in: chapter 5 from the server and chapter 1 from this device are done; a non-* row is not', st.join() === 'done,next,todo,todo,done,todo', st.join());
  ok('signed in: no page errors', errs.length === 0, errs.join(' | '));
  await ctx.close();
}
// G: the Studio's Lessons tab opens the home bench
{
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('fms-skip-home', '1'); localStorage.setItem('fmlab_y9t1', '{"c1":{"predict":1,"sim":1,"case":1,"lock":1}}'); localStorage.setItem('fm_home3d', '0'); });
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  ok('studio: version ' + V + '', VRE.test(await p.textContent('#appVersion')));
  await p.click('nav.tabs button[data-tab="lessons"]');
  await p.waitForFunction(() => !!document.querySelector('#storyLabs .lh-today'), null, { timeout: 15000 });
  ok('studio: Lessons has a "My home bench" button at least 40 px tall', await p.$eval('#storyLabs [data-lhhome]', (b) => b.getBoundingClientRect().height >= 40));
  await p.click('#storyLabs [data-lhhome]');
  const shown = await p.waitForFunction((n) => { const f = document.getElementById('lessonFrame'); const d = f.contentDocument; return /home\/index\.html$/.test(f.src) && !!d && d.querySelectorAll('#plain li').length === n; }, NCH, { timeout: 15000 }).then(() => true, () => false);
  ok('studio: the home bench opens inside the Studio (list view, 3D off)', shown);
  ok('studio: no page errors', errs.length === 0, errs.join(' | '));
  await ctx.close();
}
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
