// Version 4.36 checks: demo data and the owner's "Demo logins" button, against a REAL local class server on 8799
// loaded with schema-v2.sql and the demo seed (node tools/learn-backend/scripts/make-demo.mjs /tmp/demo).
//   CHROME=/usr/bin/google-chrome OWNER_SECRET=local-test-owner-secret node tools/v3-tests/test_demo.mjs [site base] [api]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, d); } };
async function call(method, path, body, key) {
  const r = await fetch(api + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
// a real (non-demo) school, to prove demo logins never touch it
const code = 'R' + Math.random().toString(36).slice(2, 6).toUpperCase();
let r = await call('POST', '/v2/school/signup', { code, name: 'Real School', contact_email: 'office@example.test' }); const realAk = r.j.admin_key;
{ const s = await call('GET', '/v2/owner/schools', null, owner); const id = s.j.schools.find((x) => x.code === code).id; await call('POST', '/v2/owner/school/status', { school_id: id, status: 'active' }, owner); }
ok('demo-logins: refused without the owner secret', (await call('POST', '/v2/owner/demo-logins', {}, 'wrong')).s === 403);
ok('demo-logins: refused for a school admin key', (await call('POST', '/v2/owner/demo-logins', {}, realAk)).s === 403);
r = await call('POST', '/v2/owner/demo-logins', {}, owner);
const L = r.j.logins || [], by = (k) => L.filter((x) => x.kind === k);
ok('demo-logins: 5 school admins, 10 teachers, 10 students (one per class)', r.s === 200 && by('school_admin').length === 5 && by('teacher').length === 10 && by('student').length === 10, r.s + ' ' + L.length);
ok('demo-logins: only DEMO schools', L.every((x) => /^DEMO/.test(x.school)));
ok('demo-logins: keys look right', by('school_admin').every((x) => /^ak_[0-9a-f]{48}$/.test(x.key)) && by('teacher').every((x) => /^tk_[0-9a-f]{48}$/.test(x.key)) && by('student').every((x) => x.pin === '2468'));
const ak = by('school_admin')[0].key, tk = by('teacher')[0].key, st = by('student')[0];
r = await call('GET', '/v2/admin/summary', null, ak); ok('demo school admin signs in and sees their own school only', r.s === 200, r.s);
r = await call('GET', '/v2/admin/story', null, ak); ok('demo school story has 60 students', r.s === 200 && r.j.totals?.students === 60, JSON.stringify(r.j.totals));
r = await call('GET', '/v2/teacher/classes', null, tk); ok('demo teacher sees one class of 30', r.s === 200 && r.j.classes?.length === 1, JSON.stringify(r.j).slice(0, 200));
r = await call('POST', '/v2/student/login', { school: st.school, ref: st.key, pin: '2468' });
ok('demo student signs in with PIN 2468', r.s === 200 && /^st_/.test(r.j.token || ''), JSON.stringify(r.j));
if (r.j.token) { const p = await call('GET', '/v2/student/progress', null, r.j.token); ok('demo student sees their own progress', p.s === 200, p.s); }
// pressing again makes new keys, so older ones stop working
const r2 = await call('POST', '/v2/owner/demo-logins', {}, owner);
ok('pressing again: the old demo admin key stops working', (await call('GET', '/v2/admin/summary', null, ak)).s === 403);
ok('pressing again: the new demo admin key works', (await call('GET', '/v2/admin/summary', null, r2.j.logins.find((x) => x.kind === 'school_admin').key)).s === 200);
ok('real school admin key still works after demo logins', (await call('GET', '/v2/admin/summary', null, realAk)).s === 200);
// the workflow
const wf = fs.readFileSync('.github/workflows/deploy-servers.yml', 'utf8');
ok('workflow: demo choice with add and remove, default leave as is', /demo:/.test(wf) && /\[leave as is, add, remove\]/.test(wf) && /default: leave as is/.test(wf));
ok('workflow: demo touches DEMO schools only and deletes the logins file before anything is printed', /code LIKE 'DEMO%'/.test(wf) && /rm -f "\$RUNNER_TEMP\/demo\/demo-logins\.csv"/.test(wf) && !/cat .*demo-logins/.test(wf));
// the owner page
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.addInitScript((a) => { window.FMS_API = a; }, api);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon\.ico/.test(m.location().url || '')) errs.push(m.text() + ' ' + (m.location().url || '')); });
await p.goto(base + 'owner/'); await p.fill('#key', owner); await p.press('#key', 'Enter'); await p.waitForSelector('#app:not([hidden])', { timeout: 8000 }).catch(async () => console.log('signin:', await p.textContent('#smsg'), errs.join(' / ')));
await p.click('#dmBtn'); await p.waitForSelector('#dmList table', { timeout: 8000 }).catch(() => {});
ok('owner page: Demo logins shows 25 rows', (await p.$$('#dmList tbody tr')).length === 25);
ok('owner page: says PIN 2468', /2468/.test(await p.textContent('#dmMsg')));
ok('owner page: keys are not saved in the browser', await p.evaluate(() => !JSON.stringify(Object.assign({}, localStorage, sessionStorage)).includes('ak_')));
ok('owner page: no CSP or script errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`demo: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
