// Version 4.35 checks: the old lab's offline copy (site/sw.js) never answers pages in sub folders.
// Bug (5 Dec, his Android Chrome): /functions-lab/owner/ showed the OLD lab, because the 4.34 root service worker
// answered every page in its scope with its saved main page. This test starts a small server of its own, installs the
// 4.34 service worker exactly as a phone has it, shows the bug, then serves the new one and checks every folder.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_swfix.mjs
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = path.join(root, 'site');
let pass = 0, fail = 0;
const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m + (d ? '  :: ' + d : '')); } };

// the 4.34 service worker, from git (the copy phones still have)
const OLD_SW = execFileSync('git', ['-C', root, 'show', '7424c1b:site/sw.js']).toString();
const NEW_SW = fs.readFileSync(path.join(site, 'sw.js'), 'utf8');
ok('old service worker found in git', /fms-1efaecf287/.test(OLD_SW));
let serveOld = true, offline = false;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  if (offline) { req.socket.destroy(); return; }
  const u = new URL(req.url, 'http://x'); if (!u.pathname.startsWith('/functions-lab/')) { res.writeHead(404); res.end(); return; }
  let p = decodeURIComponent(u.pathname.slice('/functions-lab/'.length)); if (p === '' || p.endsWith('/')) p += 'index.html';
  if (p === 'sw.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }); res.end(serveOld ? OLD_SW : NEW_SW); return; }
  const f = path.join(site, p); if (!f.startsWith(site) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('missing'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/functions-lab/`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const isOldLab = (p) => p.evaluate(() => /Learn Arduino by watching it think/.test(document.title) && !document.getElementById('homeScreen'));
const keys = (p) => p.evaluate(() => caches.keys());
async function installOld(ctx) {
  serveOld = true; const p = await ctx.newPage(); await p.goto(base, { waitUntil: 'load' });
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller); return p;
}
// Chrome checks for a new sw.js on navigation, but on its own schedule; ask now, as the lab page itself does on load.
async function waitNew(p) { await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}));
  for (let i = 0; i < 50; i++) { const k = await keys(p); if (k.includes('fms-root-2026-12-05a') && !k.includes('fms-1efaecf287')) return; await p.waitForTimeout(200); } }

// ---------- 1. the bug, with the 4.34 service worker ----------
{
  const ctx = await browser.newContext(); const p = await installOld(ctx);
  await p.goto(base + 'owner/', { waitUntil: 'load' });
  ok('bug shown with the 4.34 copy: /owner/ opens the old lab', await isOldLab(p), await p.title());
  await ctx.close();
}
// ---------- 2. phone updates to the new service worker (visits the lab first) ----------
{
  const ctx = await browser.newContext(); const p = await installOld(ctx);
  serveOld = false; await p.goto(base, { waitUntil: 'load' }); await waitNew(p);
  const k = await keys(p);
  ok('new cache in place', k.includes('fms-root-2026-12-05a'), k.join());
  ok('old saved copy deleted on activate', !k.includes('fms-1efaecf287'), k.join());
  const want = [['owner/', (t) => /^Owner/.test(t)], ['teach/', (t) => /^Teacher portal/.test(t)], ['school/', (t) => /^School admin/.test(t)], ['kits/', (t) => /kit to buy/.test(t)], ['learn/', (t) => /^Learn/.test(t)]];
  for (const [dir, test] of want) { await p.goto(base + dir, { waitUntil: 'load' }); const t = await p.title(); ok(`/${dir} opens its own page`, test(t), t); }
  await p.goto(base + 'v3/', { waitUntil: 'load' }); ok('/v3/ opens the Studio, not the old lab', !!(await p.$('#homeScreen')));
  await p.goto(base + 'owner/index.html', { waitUntil: 'load' }); ok('/owner/index.html opens the owner page', /^Owner/.test(await p.title()));
  await p.goto(base, { waitUntil: 'load' }); ok('old lab still opens at the root', await isOldLab(p));
  offline = true; await p.goto(base, { waitUntil: 'load' }).catch(() => {});
  ok('old lab still opens with no internet', await isOldLab(p).catch(() => false)); offline = false;
  await ctx.close();
}
// ---------- 3. phone opens /owner/ straight away after the update is published (worst case) ----------
{
  const ctx = await browser.newContext(); const p = await installOld(ctx);
  serveOld = false; await p.goto(base + 'owner/', { waitUntil: 'load' });
  // the old copy answers this one visit with the lab page; the lab page sees it is at /owner/, fetches the new
  // service worker, waits for it, and reloads by itself (no tap needed)
  await p.waitForFunction(() => /^Owner/.test(document.title), null, { timeout: 15000 }).catch(() => {});
  ok('worst case: the page fixes itself (one automatic reload), then /owner/ is the owner page', /^Owner/.test(await p.title()), await p.title());
  await p.goto(base + 'teach/', { waitUntil: 'load' }); ok('worst case: /teach/ then opens straight away', /^Teacher portal/.test(await p.title()));
  await ctx.close();
}
// ---------- 4. new phone, never had the old copy ----------
{
  serveOld = false; const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.goto(base, { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' });
  await p.goto(base + 'school/', { waitUntil: 'load' }); ok('fresh phone: /school/ opens its own page', /^School admin/.test(await p.title()));
  const k = await keys(p); ok('fresh phone: only the new root cache (and none called fms-1ef...)', k.includes('fms-root-2026-12-05a') && !k.some((x) => x.startsWith('fms-1')), k.join());
  await ctx.close();
}
// ---------- 5. the file itself ----------
ok('sw.js: skipWaiting and clients.claim', /skipWaiting\(\)/.test(NEW_SW) && /clients\.claim\(\)/.test(NEW_SW));
ok('sw.js: never deletes the Studio caches (fms3-)', /!k\.startsWith\('fms3-'\)/.test(NEW_SW));
await browser.close(); server.close();
console.log(`swfix: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
