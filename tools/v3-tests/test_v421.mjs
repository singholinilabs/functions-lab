import { V, VRE } from './studio-version.mjs';
// Version 4.21 checks: Story labs hub in the Lessons tab and the Story labs card on Home.
//   Part 1 runs the hub rules in Node (progress counting, planned terms).
//   Part 2 opens the real studio and the real Learn pages (site/ served like GitHub Pages).
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ copied to /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v421.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const H = await import(pathToFileURL(path.join(root, 'site/v3/studio-learnhub.js')).href);
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- Part 1: rules ----------
const cur = JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8'));
const full = { predict: 1, sim: 1, case: 1, lock: 1 };
store.fmlab_y9t1 = JSON.stringify({ c1: full, c2: full, c3: { predict: 1, sim: 1 } });
const rows = H.hubTerms(cur, '../learn/');
const ready = rows.filter((r) => r.url), soon = rows.filter((r) => !r.url);
ok('rules: one row per term in curriculum.json', rows.length === cur.years.reduce((n, y) => n + y.terms.length, 0), rows.length);
ok('rules: ready terms have a lab address, planned ones none', ready.every((r) => /^\.\.\/learn\/.+\/index\.html$/.test(r.url)) && soon.every((r) => r.chapters === 0 && r.done === 0));
ok('rules: Year 9 Term 1 shows 2 done (a half-done chapter does not count)', rows.find((r) => r.unit === 'y9t1').done === 2);
ok('rules: untouched terms show 0 done', rows.filter((r) => r.unit !== 'y9t1' && r.url).every((r) => r.done === 0));
store.fmlab_y9t2 = '{not json';
ok('rules: broken saved progress counts as 0, no crash', H.doneCount('y9t2', [{ id: 'c1' }]) === 0);

// ---------- Part 2: the real page ----------
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/status of 501/.test(m.text())) errs.push(m.text()); });   // 501: the activity log only POSTs on 127.0.0.1, and the test server cannot take a POST
await page.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('fms-skip-home', '1');
  const f = { predict: 1, sim: 1, case: 1, lock: 1 }; localStorage.setItem('fmlab_y9t1', JSON.stringify({ c1: f, c2: f })); sessionStorage.setItem('seeded', '1'); } } catch (e) {} });
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
ok('page: version ' + V + ' in the footer', VRE.test(await page.textContent('#appVersion')));
await page.click('nav.tabs button[data-tab="lessons"]');
const loaded = await page.waitForFunction(() => document.querySelectorAll('#storyLabs .slcard').length > 0, null, { timeout: 15000 }).then(() => true, () => false);
ok('lessons tab: story lab cards load', loaded);
const nReady = await page.locator('#storyLabs .slcard:not(.soon)').count(), nSoon = await page.locator('#storyLabs .slcard.soon').count();
ok('lessons tab: every ready term has a card, planned terms say coming soon', nReady === ready.length && nSoon === soon.length, nReady + ' ready, ' + nSoon + ' soon');
ok('lessons tab: Year 9 and Year 10 headings', /Year 9/.test(await page.textContent('#storyLabs')) && /Year 10/.test(await page.textContent('#storyLabs')));
ok('lessons tab: this device\'s progress shows on Year 9 Term 1', /2 of 6 chapters done/.test(await page.textContent('#storyLabs [data-unit="y9t1"]')) && /Carry on/.test(await page.textContent('#storyLabs [data-unit="y9t1"]')));
ok('lessons tab: progress bars are labelled for screen readers', await page.$$eval('#storyLabs .slbar', (b) => b.length > 0 && b.every((x) => /chapters done/.test(x.getAttribute('aria-label') || ''))));
ok('lessons tab: buttons are at least 44 px tall', await page.$$eval('#storyLabs .slbtns .btn', (b) => b.every((x) => x.getBoundingClientRect().height >= 44)));
ok('lessons tab: full page links open the lab', await page.$$eval('#storyLabs a.btn', (a) => a.length > 0 && a.every((x) => /\/learn\/.+\/index\.html$/.test(x.href))));
await page.click('#storyLabs [data-unit="y10t1"] [data-slopen]');
const shown = await page.waitForFunction(() => { const f = document.getElementById('lessonFrame'); const d = f.contentDocument; return !document.getElementById('lessonView').hidden && !!d && !!d.body && /Te Whare Atamai/.test(d.body.textContent || ''); }, null, { timeout: 15000 }).then(() => true, () => false);
ok('open: the Year 10 Term 1 lab opens inside the Studio', shown);
ok('open: title shows the term', /Te Whare Atamai/.test(await page.textContent('#lessonTitle')));
await page.click('#lessonBack');
ok('back: the list comes back', await page.isVisible('#storyLabs') && await page.isHidden('#lessonView'));
await page.evaluate(() => window.FMHome && window.FMHome.open()); await page.waitForTimeout(300);
await (async (page) => { if (await page.$('#homeWorkshop[hidden]')) await page.click('#homeWorkBtn'); })(page);
ok('home: Story labs card present', await page.isVisible('#homeScreen [data-home="storylabs"]'));
await page.click('#homeScreen [data-home="storylabs"]'); await page.waitForTimeout(600);
ok('home: Story labs card opens the Lessons tab', await page.isVisible('#lessonsTab') && await page.isVisible('#storyLabsPanel'));
ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
