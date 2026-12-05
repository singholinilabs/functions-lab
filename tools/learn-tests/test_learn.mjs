// Headless checks for the Learn pages (site/learn). Usage, from the repo root:
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ copied to /tmp/pages/functions-lab/, like GitHub Pages)
//   node tools/learn-tests/test_learn.mjs [http://127.0.0.1:8795/functions-lab/]
// Needs playwright-core and a Chromium (set CHROME to its path if it is not found).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
const learnDir = path.resolve('site/learn');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };

// 1. curriculum.json agrees with each term's own mission list
const cur = JSON.parse(fs.readFileSync(path.join(learnDir, 'curriculum.json'), 'utf8'));
for (const y of cur.years) for (const t of y.terms) {
  if (!t.folder) { ok(t.missions.length === 0, `Y${y.year} T${t.term}: planned term has no missions`); continue; }
  const lab = !fs.existsSync(path.join(learnDir, t.folder, 'common.js'));
  if (lab) {
    // story lab term: one built file, chapters c1..cN, mission pages are index.html#ch-N
    const html = fs.readFileSync(path.join(learnDir, t.folder, 'index.html'), 'utf8');
    const ids = [...html.matchAll(/\{ id: '(c\d+)', title:/g)].map(m => m[1]);
    ok(JSON.stringify(ids.map((c, i) => c + ':index.html#ch-' + (i + 1))) === JSON.stringify(t.missions.map(m => m.id + ':' + m.page)), `Y${y.year} T${t.term}: curriculum.json matches the story lab chapters`);
    for (const f of ['cases.html', 'teacher.html']) ok(fs.existsSync(path.join(learnDir, t.folder, f)), `Y${y.year} T${t.term}: ${f} exists`);
    continue;
  }
  const js = fs.readFileSync(path.join(learnDir, t.folder, 'common.js'), 'utf8');
  const ids = [...js.matchAll(/\{id:'(m\d+)'[^}]*file:'([^']+)'/g)].map(m => m[1] + ':' + m[2]);
  ok(JSON.stringify(ids) === JSON.stringify(t.missions.map(m => m.id + ':' + m.page)), `Y${y.year} T${t.term}: curriculum.json matches common.js`);
  for (const m of t.missions.filter(m => m.ready)) ok(fs.existsSync(path.join(learnDir, t.folder, m.page)), `Y${y.year} T${t.term} ${m.id}: page file exists`);
}

// 2. text rules: no em dashes and no emoji in Learn pages
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name);
  if (f.isDirectory()) { if (f.name !== 'lib' && f.name !== 'models') walk(p); } else if (/\.(html|css|json|md)$|common\.js$|ard\.js$|viewer\.js$/.test(f.name)) files.push(p); } })(learnDir);
for (const f of files) { const t = fs.readFileSync(f, 'utf8'); ok(!t.includes('—') && !/(?![\u00a9\u00ae])\p{Extended_Pictographic}/u.test(t), 'no em dash or emoji: ' + path.relative(learnDir, f)); }

// 3. every page loads with no console errors and no failed files
const pages = ['index.html', ...files.filter(f => f.endsWith('.html')).map(f => path.relative(learnDir, f)).filter(p => p !== 'index.html')];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext();
for (const p of pages) {
  const page = await ctx.newPage(), errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('requestfailed', r => errs.push('failed ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await page.goto(base + 'learn/' + p.replaceAll(path.sep, '/'), { waitUntil: 'networkidle' });
  ok(errs.length === 0, `loads clean: ${p}${errs.length ? ' -> ' + errs.slice(0, 3).join(' | ') : ''}`);
  await page.close();
}
// 4. the Learn index lists every Year 9 term that has a page
const idx = await ctx.newPage(); await idx.goto(base + 'learn/index.html', { waitUntil: 'networkidle' });
ok((await idx.locator('a.term').count()) === cur.years.flatMap((y) => y.terms).filter((t) => t.folder).length, 'Learn index links every ready term');
await idx.keyboard.press('Tab'); ok(await idx.evaluate(() => /kits\/$/.test(document.activeElement?.getAttribute('href') || '')), 'keyboard Tab reaches the kit guide link first (4.42)');
await idx.keyboard.press('Tab'); ok(await idx.evaluate(() => document.activeElement?.classList.contains('term')), 'keyboard Tab then reaches the first term card');
// 5. the root offline copy must not answer Learn pages with the main page
const sw = await ctx.newPage(); await sw.goto(base, { waitUntil: 'networkidle' });
await sw.evaluate(() => navigator.serviceWorker?.ready); await sw.reload({ waitUntil: 'networkidle' });
await sw.goto(base + 'learn/year9-term1/index.html', { waitUntil: 'networkidle' });
ok((await sw.title()).startsWith('Year 9 Term 1'), 'with the site offline copy active, a Learn page still opens itself');
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
