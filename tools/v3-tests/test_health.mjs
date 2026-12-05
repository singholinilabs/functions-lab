// Class server health and the plain-words note on Home (Studio 4.34), against a REAL local class server on 8799.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_health.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, d); } };
const h = await (await fetch(api + '/v2/health')).json();
ok('health: up, current database, a version, nothing else', h.ok === true && h.db === 'current' && /^\d{4}-\d\d-\d\d/.test(h.version) && Object.keys(h).sort().join() === 'api,db,ok,version');
const wf = fs.readFileSync('.github/workflows/deploy-servers.yml', 'utf8');
ok('workflow: manual run only, read-only repo token, needs the two secrets', /workflow_dispatch/.test(wf) && /contents: read/.test(wf) && /CLOUDFLARE_API_TOKEN/.test(wf) && /CLOUDFLARE_ACCOUNT_ID/.test(wf) && !/push:/.test(wf));
ok('workflow: checks health after deploy', /\/v2\/health/.test(wf) && /db":"current/.test(wf));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [label, server, want] of [['server up', api, null], ['server missing', 'http://127.0.0.1:8798', /not reachable/]]) {
  const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.addInitScript((a) => { window.FMS_API = a; }, server);
  const p = await ctx.newPage(); await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on');
  await p.waitForSelector('#homeDoors:not([hidden])', { timeout: 10000 }); await p.waitForTimeout(5000);
  const note = await p.$('#hdNote');
  if (!want) ok(`home (${label}): no warning when the server is healthy`, !note);
  else ok(`home (${label}): says plainly that sign-in is not reachable`, !!note && want.test(await note.textContent()));
  await ctx.close();
}
{ const ctx = await b.newContext(); await ctx.addInitScript((a) => { window.FMS_API = a; }, api); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base + 'owner/'); await p.waitForFunction(() => /Class server: up/.test(document.getElementById('srv').textContent), null, { timeout: 8000 }).catch(() => {});
  ok('owner: shows server version and database state before sign-in', /Class server: up, version .* database current/.test(await p.textContent('#srv')), await p.textContent('#srv'));
  ok('owner: no CSP or script errors', errs.length === 0, errs.join(' | ')); await ctx.close(); }
await b.close();
console.log(`health: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
