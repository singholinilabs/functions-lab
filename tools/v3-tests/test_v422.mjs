import { V, VRE } from './studio-version.mjs';
// Version 4.22 checks: Learn home (Today, 10-week wire path, whole-term planner, term access), the 3D bench,
// and the story labs' new Term map (#plan) and Design project (#project) pages.
//   Part 1 runs the hub rules in Node. Part 2 opens the real Studio and Learn pages.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ copied to /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v422.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const H = await import(pathToFileURL(path.join(root, 'site/v3/studio-learnhub.js')).href);
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- Part 1: rules ----------
const cur = JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8'));
const full = { predict: 1, sim: 1, case: 1, lock: 1 };
store.fmlab_y9t1 = JSON.stringify({ c1: full, c2: full, c3: { predict: 1 } });
let rows = H.hubTerms(cur, '../learn/');
const y9t1 = rows.find((r) => r.unit === 'y9t1');
ok('rules: no teacher list means every ready term is open', rows.filter((r) => r.url).every((r) => r.open && !r.locked));
ok('rules: chapter by chapter progress', JSON.stringify(y9t1.doneList) === JSON.stringify([true, true, false, false, false, false]));
const W = H.termWeeks(y9t1);
ok('rules: a term has exactly 10 weeks', W.length === 10, W.length);
ok('rules: each week has 3 lessons (30 in all)', W.every((w) => w.lessons.length === 3));
ok('rules: week 1 launch, weeks 2 to 7 chapters, 8 to 9 design project, 10 share', W[0].kind === 'launch' && W.slice(1, 7).every((w) => w.kind === 'chapter') && W[7].kind === 'project' && W[8].kind === 'project' && W[9].kind === 'share');
ok('rules: with chapters 1 and 2 done, week 4 (chapter 3) is now', W.filter((w) => w.now).length === 1 && W[3].now && W[3].href.endsWith('#ch-3'), W.findIndex((w) => w.now));
ok('rules: the design project weeks link to the Design project page', W[7].href.endsWith('#project') && W[8].lessons.every((l) => l[2].endsWith('#project')));
store.fm_term_access = JSON.stringify(['y9t1']);
rows = H.hubTerms(cur, '../learn/');
ok('rules: with a teacher list, only listed terms open', rows.filter((r) => r.open).map((r) => r.unit).join() === 'y9t1' && rows.filter((r) => r.locked).length === rows.filter((r) => r.url).length - 1);
ok('rules: Today picks an open term', H.currentTerm(rows).unit === 'y9t1');
store.fm_hub_term = 'y9t2';
ok('rules: a locked term is never picked even if it was last opened', H.currentTerm(rows).unit === 'y9t1');
store.fm_term_access = '{broken';
ok('rules: a broken teacher list counts as no list', H.termAccess() === null);
delete store.fm_term_access; delete store.fm_hub_term;
store.fm_term_access = '[]';
ok('rules: an empty teacher list means no term yet', H.currentTerm(H.hubTerms(cur, '../learn/')) === null);
delete store.fm_term_access;

// ---------- Part 2: the real pages ----------
const browser = await chromium.launch(Object.assign(process.env.CHROME ? { executablePath: process.env.CHROME } : {}, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of 501/.test(m.text())) errs.push(m.text()); }); };
const seed = (extra) => ({ content: '(' + ((x) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('fms-skip-home', '1');
  const f = { predict: 1, sim: 1, case: 1, lock: 1 }; localStorage.setItem('fmlab_y9t1', JSON.stringify({ c1: f, c2: f })); if (x) localStorage.setItem('fm_term_access', x); sessionStorage.setItem('seeded', '1'); } } catch (e) {} }).toString() + ')(' + JSON.stringify(extra || '') + ')' });

let ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
let page = await ctx.newPage(); watch(page); await page.addInitScript(seed());
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1200);
ok('page: version ' + V + ' in the footer and on Home', VRE.test(await page.textContent('#appVersion')) && VRE.test(await page.textContent('#homeScreen')));
await page.click('nav.tabs button[data-tab="lessons"]');
const loaded = await page.waitForFunction(() => !!document.querySelector('#storyLabs .lh-today'), null, { timeout: 15000 }).then(() => true, () => false);
ok('today: the Learn home loads', loaded);
ok('today: says the next step is chapter 3', /Next up: Teach the street to see/.test(await page.textContent('#storyLabs .lh-h')) && /Chapter 3 of 6, week 4 of 10/.test(await page.textContent('#storyLabs .lh-where')));
ok('today: progress meter is labelled', (await page.getAttribute('#storyLabs .lh-meter', 'aria-label')) === '2 of 6 chapters done');
ok('today: main button continues chapter 3', /Continue chapter 3/.test(await page.textContent('#storyLabs .lh-go')) && /#ch-3$/.test(await page.getAttribute('#storyLabs .lh-go', 'data-slopen')));
ok('path: 10 weeks with week 4 marked as now', (await page.locator('#storyLabs .lh-wk').count()) === 10 && (await page.getAttribute('#storyLabs .lh-wk:nth-child(4)', 'aria-current')) === 'step');
ok('path: desktop shows the weeks in one row', await page.$eval('#storyLabs .lh-path', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length === 10));
ok('planner: hidden until asked', await page.isHidden('#lhPlan'));
await page.click('#storyLabs [data-lhview="plan"]'); await page.waitForTimeout(400);
ok('planner: opens with 30 lessons and a colour key', await page.isVisible('#lhPlan') && (await page.locator('#lhPlan .lh-les').count()) === 30 && /Saboteur case/.test(await page.textContent('#lhPlan .lh-key')));
ok('planner: the button says what it does now', /Hide the whole term/.test(await page.textContent('[data-lhview="plan"]')) && (await page.getAttribute('[data-lhview="plan"]', 'aria-expanded')) === 'true');
ok('buttons: all Learn home buttons are at least 40 px tall', await page.$$eval('#storyLabs .lh-go, #storyLabs .lh-link, #storyLabs .lh-wk button, #storyLabs .lh-les', (b) => b.every((x) => x.getBoundingClientRect().height >= 40)));
await page.click('#storyLabs .lh-go');
const shown = await page.waitForFunction(() => { const f = document.getElementById('lessonFrame'); const d = f.contentDocument; return !document.getElementById('lessonView').hidden && /#ch-3$/.test(f.src) && !!d && !!d.body && /Teach the street to see/.test(d.body.textContent || ''); }, null, { timeout: 15000 }).then(() => true, () => false);
ok('continue: chapter 3 opens inside the Studio', shown);
await page.click('#lessonBack'); await page.waitForTimeout(800);
await page.click('#storyLabs [data-lh3d]');
const bench = await page.waitForFunction(() => { const f = document.getElementById('lessonFrame'); const d = f.contentDocument; return /bench\/index\.html$/.test(f.src) && !!d && !!d.querySelector('.tag'); }, null, { timeout: 30000 }).then(() => true, () => false);
ok('3D bench: opens inside the Studio with term labels', bench);
const tags = bench ? await page.frameLocator('#lessonFrame').locator('.tag').allTextContents() : [];
ok('3D bench: uses the real curriculum (Kōwhai Street open)', tags.some((t) => /● Kōwhai Street/.test(t)), tags.join(' | '));
await page.click('#lessonBack'); await page.waitForTimeout(500);
await ctx.close();

// Teacher term list on this device: only Year 9 Term 1 open.
ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
page = await ctx.newPage(); watch(page); await page.addInitScript(seed('["y9t1"]'));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1000);
await page.click('nav.tabs button[data-tab="lessons"]');
await page.waitForFunction(() => !!document.querySelector('#storyLabs .lh-terms'), null, { timeout: 15000 }).catch(() => {});
ok('access: other ready terms show as locked by the teacher', (await page.locator('#storyLabs .slcard.locked').count()) >= 5 && /Your teacher opens this term/.test(await page.textContent('#storyLabs [data-unit="y9t2"]')));
ok('access: locked terms have no open button', (await page.locator('#storyLabs .slcard.locked [data-slopen]').count()) === 0);
await ctx.close();

// Phone: the 10 weeks become a vertical wire path.
ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page = await ctx.newPage(); watch(page); await page.addInitScript(seed());
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1000);
await page.evaluate(() => { const b = document.querySelector('nav.tabs button[data-tab="lessons"]'); if (b) b.click(); });
await page.waitForFunction(() => !!document.querySelector('#storyLabs .lh-path'), null, { timeout: 15000 }).catch(() => {});
ok('phone: the weeks become one column (wire path)', await page.$eval('#storyLabs .lh-path', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length === 1));
ok('phone: week lights are at least 44 px', await page.$$eval('#storyLabs .lh-wk .lh-dot', (d) => d.every((x) => x.getBoundingClientRect().width >= 44)));
ok('phone: no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
await ctx.close();

// Story lab: Term map and Design project pages.
ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
page = await ctx.newPage(); watch(page);
await page.goto(base + 'learn/y9t1-kowhai-street/index.html#plan', { waitUntil: 'load' }); await page.waitForTimeout(500);
ok('term map: 10 weeks listed', /Your 10 weeks/.test(await page.textContent('h1')) && (await page.locator('table.plan tbody tr').count()) === 10);
ok('term map: the 8 design steps are listed', (await page.locator('ol.edp li').count()) === 8);
await page.goto(base + 'learn/y9t1-kowhai-street/index.html#project', { waitUntil: 'load' }); await page.waitForTimeout(500);
ok('project: brief, 8 journal boxes and a test table', /Light up a dark spot/.test(await page.textContent('h1')) && (await page.locator('textarea[data-j]').count()) === 8 && (await page.locator('input[data-t]').count()) === 15);
await page.fill('#j0', 'The bike shed path by the gym'); await page.fill('input[data-t="0,0"]', 'Cover the LDR');
await page.reload(); await page.waitForTimeout(500);
ok('project: journal and test table are saved on this device', (await page.inputValue('#j0')) === 'The bike shed path by the gym' && (await page.inputValue('input[data-t="0,0"]')) === 'Cover the LDR');
ok('project: home page links to the Term map and the project', await (async () => { await page.goto(base + 'learn/y9t1-kowhai-street/index.html', { waitUntil: 'load' }); await page.waitForTimeout(400); return (await page.locator('a[href="#plan"]').count()) > 0 && (await page.locator('a[href="#project"]').count()) > 0; })());
await ctx.close();

ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
