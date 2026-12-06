// Review 5 Dec, finding 5 (WCAG 2.4.3): while Home or another full-screen box is open, Tab stays inside it.
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_focus.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 800 } });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/index.html', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on');
await p.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
// after the last button, Tab goes to the browser's own bar (document.body here) and then back to the first button: that is fine
const inside = (sel) => p.evaluate((s) => !document.activeElement || document.activeElement === document.body || !!document.querySelector(s)?.contains(document.activeElement), sel);
let out = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (!(await inside('#homeScreen'))) out++; }
ok('Home: 40 presses of Tab never leave Home', out === 0, out + ' left');
ok('Home: the page behind is inert', await p.evaluate(() => [...document.body.children].filter((c) => !c.contains(document.getElementById('homeScreen')) && !['SCRIPT', 'STYLE'].includes(c.tagName) && c.id !== 'agreeGate' && c.id !== 'toast' && c.id !== 'dsiteTip').every((c) => c.inert)));
// close Home the normal way (a Workshop card), then the page works again
await p.evaluate(() => { const w = document.getElementById('homeWorkshop'); if (w && w.hidden) document.getElementById('homeWorkBtn').click(); });
await p.click('#homeScreen [data-home="build"]');
await p.waitForFunction(() => !document.getElementById('homeScreen').classList.contains('on'));
ok('Home closed: nothing left inert', await p.evaluate(() => [...document.body.children].every((c) => !c.inert)));
// a yes/no box (the same rule the confirm box, Dance party and Gesture school use)
await p.evaluate(() => { const m = document.getElementById('modal'); m.hidden = false; window.FMModal.open(m); document.getElementById('modalYes').focus(); });
out = 0; for (let i = 0; i < 10; i++) { await p.keyboard.press('Tab'); if (!(await inside('#modal'))) out++; }
ok('Yes/no box: 10 presses of Tab stay on Yes and No', out === 0, out + ' left');
await p.evaluate(() => { const m = document.getElementById('modal'); m.hidden = true; window.FMModal.close(m); });
ok('Yes/no box closed: nothing left inert', await p.evaluate(() => [...document.body.children].every((c) => !c.inert)));
// 6 Dec review M35: the real boxes use the same rule (not only the helper above): each opens and closes through FMModal
{
  const fs = await import('node:fs'), src = (f) => fs.readFileSync(new URL('../../src/v3/' + f, import.meta.url), 'utf8');
  for (const [f, what] of [['studio-app.ts', 'confirm box'], ['studio-page.ts', 'Home'], ['studio-dance.ts', 'Dance party'], ['studio-mirror.ts', 'Gesture school']]) {
    const s = src(f);
    ok(what + ' opens and closes through FMModal (' + f + ')', /FMModal[?!]?\.open\(/.test(s) && /FMModal[?!]?\.close\(/.test(s));
  }
}
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`focus: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
