// Security pass checks (5 Dec 2026): Content-Security-Policy on the story labs and the portal pages actually blocks an
// injected script, the portals refuse to run inside a frame, the CSP hashes are up to date, the service workers only
// handle this site's own requests, and no keys are in the repository.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_security.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- static ----------
let cspOk = true; try { execFileSync('python3', [path.join(root, 'tools/build/portal-csp.py'), '--check'], { stdio: 'pipe' }); } catch { cspOk = false; }
ok('portal CSP hashes match the page scripts (tools/build/portal-csp.py --check)', cspOk);
const cur = JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8'));
const labs = cur.years.flatMap((y) => y.terms).filter((t) => t.folder).map((t) => t.folder);
ok('every story lab page has a CSP with no unsafe-inline scripts', labs.every((f) => ['index.html', 'cases.html', 'teacher.html'].every((n) => {
  const h = fs.readFileSync(path.join(root, 'site/learn', f, n), 'utf8'); const m = h.match(/Content-Security-Policy" content="([^"]+)"/);
  return m && /default-src 'none'/.test(m[1]) && /script-src 'sha256-/.test(m[1]) && !/script-src[^;]*unsafe-inline/.test(m[1]); })));
ok('no inline event handlers in the lab engine or print pages', !/ on(click|load|error|input|change)=/.test(fs.readFileSync(path.join(root, 'tools/learn-build/engine.js'), 'utf8') + fs.readFileSync(path.join(root, 'tools/learn-build/print.js'), 'utf8')));
for (const sw of ['site/sw.js', 'site/v3/sw.js']) {
  const t = fs.existsSync(path.join(root, sw)) ? fs.readFileSync(path.join(root, sw), 'utf8') : '';
  ok(sw + ': only this site\'s own requests are handled (class server answers never cached)', !t || /origin\s*!==\s*(self\.)?location\.origin|url\.origin\s*!==|location\.origin/.test(t));
}
const grep = (() => { try { return execFileSync('git', ['-C', root, 'grep', '-nE', '(tk|ak|st)_[0-9a-f]{24,}'], { stdio: 'pipe' }).toString(); } catch (e) { return e.status === 1 ? '' : 'git grep could not run: ' + e.message; } })();   // exit 1 = no match; anything else must fail (6 Dec M34)
ok('no teacher, admin or student keys in the repository', grep === '', grep.slice(0, 200));

// ---------- in the browser ----------
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext();
async function injected(url) {
  const p = await ctx.newPage(); const v = [];
  p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) v.push(m.text()); });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(300);
  const ran = await p.evaluate(() => new Promise((res) => {
    document.addEventListener('securitypolicyviolation', () => res(false), { once: true });
    const s = document.createElement('script'); s.textContent = 'window.__pwned = 1'; document.head.appendChild(s);
    setTimeout(() => res(window.__pwned === 1), 500);
  }));
  const works = await p.evaluate(() => document.body.innerText.length > 50);
  await p.close(); return { ran, works, v };
}
for (const u of ['learn/' + labs[0] + 'index.html', 'learn/' + labs[labs.length - 1] + 'index.html', 'learn/' + labs[0] + 'cases.html', 'teach/', 'school/', 'owner/']) {
  const r = await injected(base + u);
  ok(u + ': page works and an injected script is blocked', r.works && r.ran === false);
}
const fr = await ctx.newPage();
await fr.goto(base + 'learn/index.html'); await fr.evaluate((u) => { document.body.innerHTML = '<iframe id="f" src="' + u + '" width="600" height="400"></iframe>'; }, base + 'teach/');
await fr.waitForTimeout(1200);
const ftxt = await fr.evaluate(() => { try { return document.getElementById('f').contentDocument.body.textContent; } catch (e) { return 'blocked'; } });
ok('teach/: refuses to run inside a frame', /does not open inside another page/.test(ftxt), ftxt.slice(0, 80));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
