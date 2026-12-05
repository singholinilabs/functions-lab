// Review 5 Dec, findings 16 and 18: a paused (suspended) school cannot switch teachers on or hand out new PINs, but can
// still list students, switch teachers off and delete data; a large body without Content-Length is refused.
//   OWNER_SECRET=<the ADMIN_SECRET in .dev.vars> node scripts/test-review-lows.mjs [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
import http from 'node:http';
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'L' + Math.random().toString(36).slice(2, 7).toUpperCase();
const ak = (await call('POST', '/v2/school/signup', { code, name: 'Lows School' })).j.admin_key;
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools?.find(s => s.code === code)?.id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms L' }, ak)).j.teacher_key;
const tid = (await call('GET', '/v2/admin/teachers', null, ak)).j.teachers?.[0]?.id;
const cid = (await call('POST', '/v2/teacher/class', { name: 'L class', year_level: 9 }, tk)).j.class_id;
await call('POST', '/v2/teacher/students', { class_id: cid, students: [{ ref: code + '01' }] }, tk);
const stid = (await call('GET', '/v2/admin/students?q=', null, ak)).j.students?.[0]?.id;
ok(!!tid && !!stid, 'set up: one teacher and one student');
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'suspended' }, owner);
let r = await call('POST', '/v2/admin/student/pin', { student_id: stid }, ak); ok(r.s === 403 && r.j.error === 'school_suspended', 'paused: no new student PIN');
r = await call('POST', '/v2/admin/teacher/active', { teacher_id: tid, active: false }, ak); ok(r.s === 200, 'paused: can still switch a teacher off');
r = await call('POST', '/v2/admin/teacher/active', { teacher_id: tid, active: true }, ak); ok(r.s === 403 && r.j.error === 'school_suspended', 'paused: cannot switch a teacher back on');
r = await call('GET', '/v2/admin/students?q=', null, ak); ok(r.s === 200, 'paused: can still list students (to delete data on request)');
// a 200 KB body sent in chunks, with no Content-Length
const big = await new Promise((res) => { const u = new URL(base + '/v2/school/signup');
  const q = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' } }, (s) => { let d = ''; s.on('data', (c) => d += c); s.on('end', () => res({ s: s.statusCode, d })); });
  q.on('error', (e) => res({ s: 0, d: String(e) })); q.write('{"code":"X","name":"'); for (let i = 0; i < 50; i++) q.write('a'.repeat(4096)); q.end('"}'); });
ok(big.s === 413, 'a chunked 200 KB body without Content-Length is refused (got ' + big.s + ')');
r = await call('POST', '/v2/admin/teacher/active', { teacher_id: tid, active: false }, ak); ok(r.s === 200, 'normal small bodies still work');
console.log(`\nreview-lows: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
