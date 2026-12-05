// 4.42 deleting a whole class: the teacher (own classes only) and the school admin (own school only), the class name typed
// again to confirm. Students keep their accounts. Real local class server (as test_admin.mjs) and the real pages.
//   node tools/v3-tests/test_v442.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
async function call(method, p, body, key) { const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j }; }
const school = async (name) => { const code = 'K' + Math.random().toString(36).slice(2, 6).toUpperCase(); const ak = (await call('POST', '/v2/school/signup', { code, name })).j.admin_key;
  const id = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id; await call('POST', '/v2/owner/school/status', { school_id: id, status: 'active' }, owner); return { code, ak }; };
const A = await school('Class Delete School'), B = await school('Other School');
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms Aroha' }, A.ak)).j.teacher_key, tk2 = (await call('POST', '/v2/admin/teacher', { name: 'Mr Lee' }, A.ak)).j.teacher_key;
const tkB = (await call('POST', '/v2/admin/teacher', { name: 'Ms Other' }, B.ak)).j.teacher_key;
const c1 = (await call('POST', '/v2/teacher/class', { name: '9X Old', year_level: 9 }, tk)).j.class_id, c2 = (await call('POST', '/v2/teacher/class', { name: '10Y Spare', year_level: 10 }, tk2)).j.class_id;
await call('POST', '/v2/teacher/students', { class_id: c1, students: [{ ref: A.code + '01', name: 'Kai' }, { ref: A.code + '02', name: 'Ana' }] }, tk);
ok('api: another teacher cannot delete the class', (await call('POST', '/v2/teacher/class/delete', { class_id: c1, name: '9X Old' }, tk2)).s === 404);
ok('api: another school\'s teacher and admin cannot delete it', (await call('POST', '/v2/teacher/class/delete', { class_id: c1, name: '9X Old' }, tkB)).s === 404 && (await call('POST', '/v2/admin/class/delete', { class_id: c1, name: '9X Old' }, B.ak)).s === 404);
ok('api: a wrong name deletes nothing', (await call('POST', '/v2/teacher/class/delete', { class_id: c1, name: '9X old' }, tk)).j.error === 'name_mismatch');
ok('api: admin lists both classes with teacher and size', (await call('GET', '/v2/admin/classes', null, A.ak)).j.classes.length === 2);

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } }); await ctx.addInitScript((x) => { window.FMS_API = x; }, api);
const errs = []; const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409|429)/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.type() === 'prompt' ? d.accept(p.__answer || '') : d.accept()); };
const tp = await ctx.newPage(); watch(tp);
await tp.goto(base + 'teach/', { waitUntil: 'load' }); await tp.fill('#key', tk); await tp.click('#sform button'); await tp.waitForSelector('#app:not([hidden])');
await tp.click('#clist button'); await tp.waitForSelector('#xdel');
tp.__answer = 'nope'; await tp.click('#xdel');
ok('teacher: a wrong name is refused on the page', await tp.waitForFunction(() => /did not match/.test(document.querySelector('#xmsg')?.textContent || ''), null, { timeout: 5000 }).then(() => true, () => false));
tp.__answer = '9X Old'; await tp.click('#xdel');
ok('teacher: the right name deletes the class and says so', await tp.waitForFunction(() => /9X Old was deleted/.test(document.querySelector('#cmsg')?.textContent || '') && document.getElementById('cls').hidden, null, { timeout: 8000 }).then(() => true, () => false));
ok('api: the class is gone; its students still exist', (await call('GET', '/v2/teacher/classes', null, tk)).j.classes.length === 0 && (await call('GET', '/v2/admin/students?q=' + A.code, null, A.ak)).j.students.length === 2);
const sp = await ctx.newPage(); watch(sp);
await sp.goto(base + 'school/', { waitUntil: 'load' }); await sp.fill('#key', A.ak); await sp.click('#sform button'); await sp.waitForSelector('#klist [data-kdel]');
ok('admin: the Classes card lists the remaining class', /10Y Spare/.test(await sp.textContent('#klist')) && !/9X Old/.test(await sp.textContent('#klist')));
sp.__answer = '10Y Spare'; await sp.click('#klist [data-kdel]');
ok('admin: deletes a class after the name is typed', await sp.waitForFunction(() => /10Y Spare was deleted/.test(document.querySelector('#kmsg')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false) && (await call('GET', '/v2/admin/classes', null, A.ak)).j.classes.length === 0);
ok('pages: no errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log((fail ? 'FAILED ' : '') + 'v442: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
