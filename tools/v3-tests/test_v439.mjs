// 4.39 views: teacher opens one student (all chapters, build logs) and removes them from a class; school admin deletes
// a student's data; the student's own "My progress" page. Real local class server (as test_admin.mjs) + real pages.
//   node tools/v3-tests/test_v439.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
async function call(method, p, body, key) {
  const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
// ---------- set-up through the real API ----------
const code = 'V' + Math.random().toString(36).slice(2, 6).toUpperCase();
const ak = (await call('POST', '/v2/school/signup', { code, name: 'Views Test School' })).j.admin_key;
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Mr Tane' }, ak)).j.teacher_key;
const cid = (await call('POST', '/v2/teacher/class', { name: '9V', year_level: 9 }, tk)).j.class_id;
const add = await call('POST', '/v2/teacher/students', { class_id: cid, students: [{ ref: code + '01', name: 'Mia K' }, { ref: code + '02', name: 'Leo P' }] }, tk);
ok('setup: two students made', add.s === 201 && add.j.created.length === 2, JSON.stringify(add.j));
const [a, b] = add.j.created;
const login = await call('POST', '/v2/student/login', { school: code, ref: a.ref, pin: a.pin });
const st = login.j.token;
await call('POST', '/v2/teacher/class/terms', { class_id: cid, set: [{ unit: 'y9t1', open: true }] }, tk);
await call('POST', '/v2/student/progress', { unit: 'y9t1', items: [{ mission: 'm1', step: '*' }, { mission: 'm2', step: '*' }] }, st);
await call('POST', '/v2/student/submit', { unit: 'y9t1', mission: 'm2', body: 'My crossing works: 5 s green, then red.' }, st);
const aId = (await call('GET', '/v2/teacher/progress?class_id=' + cid + '&unit=y9t1', null, tk)).j.students.find((x) => x.student_ref === a.ref).student_id;
const bId = (await call('GET', '/v2/teacher/progress?class_id=' + cid + '&unit=y9t1', null, tk)).j.students.find((x) => x.student_ref === b.ref).student_id;

// ---------- API rules ----------
let r = await call('GET', '/v2/teacher/student?student_id=' + aId, null, tk);
ok('api: teacher sees one student: 2 chapters and the build log', r.s === 200 && r.j.done.length === 2 && r.j.logs[0].log.includes('crossing'));
const other = 'W' + Math.random().toString(36).slice(2, 6).toUpperCase();
const ak2 = (await call('POST', '/v2/school/signup', { code: other, name: 'Other School' })).j.admin_key;
const sid2 = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === other)?.id;
if (sid2) await call('POST', '/v2/owner/school/status', { school_id: sid2, status: 'active' }, owner);
const tk2 = ak2 ? (await call('POST', '/v2/admin/teacher', { name: 'Ms Other' }, ak2)).j.teacher_key : null;
ok('api: another school\'s teacher cannot see the student', !tk2 || (await call('GET', '/v2/teacher/student?student_id=' + aId, null, tk2)).s === 404);
ok('api: another school\'s admin cannot delete the student', !ak2 || (await call('POST', '/v2/admin/student/delete', { student_id: aId }, ak2)).s === 404);
ok('api: a student cannot use teacher routes', (await call('GET', '/v2/teacher/student?student_id=' + aId, null, st)).s === 403);
r = await call('GET', '/v2/student/summary', null, st);
ok('api: student summary: own name, 2 chapters in y9t1, y9t1 open', r.s === 200 && r.j.me.display_name === 'Mia K' && r.j.units[0].unit === 'y9t1' && r.j.units[0].chapters === 2 && r.j.open.includes('y9t1'));
ok('api: summary needs a student session', (await call('GET', '/v2/student/summary', null, tk)).s === 401 && (await call('GET', '/v2/student/summary')).s === 401);
ok('api: admin finds students by ID start', (await call('GET', '/v2/admin/students?q=' + code, null, ak)).j.students.length === 2);

// ---------- pages ----------
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
await ctx.addInitScript((x) => { window.FMS_API = x; }, api);
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (401|403|404|409|429)/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.type() === 'prompt' ? d.accept(p.__answer || '') : d.accept()); };
// My progress page
const me = await ctx.newPage(); watch(me);
await me.goto(base + 'me/', { waitUntil: 'load' });
ok('me: signed out, it says how to sign in', await me.waitForSelector('#out:not([hidden])', { timeout: 8000 }).then(() => true, () => false));
await me.evaluate((x) => localStorage.setItem('fm_class', JSON.stringify(x)), { token: st, school: code, ref: a.ref, name: 'Mia K' });
await me.reload({ waitUntil: 'load' });
ok('me: signed in shows Kia ora and the school', await me.waitForSelector('#app:not([hidden])', { timeout: 8000 }).then(() => true, () => false) && /Kia ora Mia K, Views Test School/.test(await me.textContent('#hi')));
ok('me: Year 9 Term 1 shows 2 of 6 and Continue chapter 3', /2 of 6 chapters/.test(await me.textContent('#terms')) && /#ch-3$/.test(await me.getAttribute('#terms a.btn', 'href')));
ok('me: latest chapters lists the titles', (await me.locator('#recent li').count()) === 2);
ok('me: noindex', (await me.getAttribute('meta[name=robots]', 'content')) === 'noindex');
// Teacher: open one student, then remove the other from the class
const tp = await ctx.newPage(); watch(tp);
await tp.goto(base + 'teach/', { waitUntil: 'load' }); await tp.fill('#key', tk); await tp.click('#sform button');
await tp.waitForSelector('#app:not([hidden])', { timeout: 10000 });
await tp.click('#clist button'); await tp.waitForSelector('#slist [data-one]', { timeout: 10000 });
await tp.click('#slist [data-one="' + aId + '"]');
ok('teacher: one student shows chapters by term and the build log', await tp.waitForFunction(() => /2 of 6/.test(document.querySelector('#one')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false) && /crossing works/.test(await tp.textContent('#one')));
await tp.click('#oneX');
await tp.click('#slist [data-one="' + bId + '"]'); await tp.waitForSelector('#oneRm');
await tp.click('#oneRm');
ok('teacher: Remove from class takes the student out (account stays)', await tp.waitForFunction((x) => /removed from the class/.test(document.querySelector('#smsg2')?.textContent || '') && !document.querySelector('#slist [data-one="' + x + '"]'), bId, { timeout: 8000 }).then(() => true, () => false)
  && (await call('GET', '/v2/admin/students?q=' + b.ref, null, ak)).j.students.length === 1);
// School admin: delete a student's data (wrong ID typed first, then the right one)
const sp = await ctx.newPage(); watch(sp);
await sp.goto(base + 'school/', { waitUntil: 'load' }); await sp.fill('#key', ak); await sp.click('#sform button');
await sp.waitForSelector('#app:not([hidden])', { timeout: 10000 });
await sp.fill('#dq', a.ref); await sp.click('#dform button'); await sp.waitForSelector('#dlist [data-del]');
sp.__answer = 'WRONG'; await sp.click('#dlist [data-del]');
ok('admin: a wrong ID typed deletes nothing', await sp.waitForFunction(() => /did not match/.test(document.querySelector('#dmsg')?.textContent || ''), null, { timeout: 5000 }).then(() => true, () => false) && (await call('GET', '/v2/student/summary', null, st)).s === 200);
sp.__answer = a.ref; await sp.click('#dlist [data-del]');
ok('admin: the right ID deletes the student and their data', await sp.waitForFunction(() => /all their data were deleted/.test(document.querySelector('#dmsg')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false));
ok('api: after delete the session, chapters and build log are gone', (await call('GET', '/v2/student/summary', null, st)).s === 401 && (await call('GET', '/v2/teacher/student?student_id=' + aId, null, tk)).s === 404 && (await call('GET', '/v2/admin/students?q=' + a.ref, null, ak)).j.students.length === 0);
await me.reload({ waitUntil: 'load' });
ok('me: a deleted student is signed out on this device', await me.waitForSelector('#out:not([hidden])', { timeout: 8000 }).then(() => true, () => false) && (await me.evaluate(() => localStorage.getItem('fm_class'))) === null);
ok('a11y: new buttons are at least 40 px tall', await sp.$$eval('#dlist button', (x) => x.every((e) => e.getBoundingClientRect().height >= 40)));
ok('pages: no errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log((fail ? 'FAILED ' : '') + 'v439: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
