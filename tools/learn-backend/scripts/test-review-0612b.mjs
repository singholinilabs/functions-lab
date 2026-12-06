// Review 6 Dec, server hardening: M1 limits on student progress and submit (open term only, per-student cap),
// M2 PIN lock after 10 wrong tries and 6-digit self-join PINs, M3 owner network trust, L1 sign-out when a class is deleted.
// Start the Worker first:   OWNER_SECRET=<the ADMIN_SECRET in .dev.vars> node scripts/test-review-0612b.mjs [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key, ip) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}), ...(ip ? { 'CF-Connecting-IP': ip } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'R' + Math.random().toString(36).slice(2, 7).toUpperCase();
const ak = (await call('POST', '/v2/school/signup', { code, name: 'School ' + code })).j.admin_key;
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools?.find(s => s.code === code)?.id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms R' }, ak)).j.teacher_key;
const cl = (await call('POST', '/v2/teacher/class', { name: 'R1', year_level: 9 }, tk)).j;
const made = (await call('POST', '/v2/teacher/students', { class_id: cl.class_id, students: [{ ref: 'R2026001' }, { ref: 'R2026002' }] }, tk)).j.created;
const login = (ref, pin) => call('POST', '/v2/student/login', { school: code, ref, pin });
const st = (await login('R2026001', made[0].pin)).j.token;

// M1
let r = await call('POST', '/v2/student/progress', { unit: 'y9t2', items: [{ mission: 'm1', step: '*' }] }, st);
ok(r.s === 403 && r.j.error === 'term_closed', 'M1: progress for a term the teacher has not opened is refused');
r = await call('POST', '/v2/student/submit', { unit: 'y9t2', mission: 'm1', body: 'hi' }, st);
ok(r.s === 403 && r.j.error === 'term_closed', 'M1: build log for a closed term is refused');
await call('POST', '/v2/teacher/class/terms', { class_id: cl.class_id, set: [{ unit: 'y9t2', open: true }] }, tk);
r = await call('POST', '/v2/student/progress', { unit: 'y9t2', items: [{ mission: 'm1', step: '*' }] }, st);
ok(r.s === 200 && r.j.saved === 1, 'M1: progress saves once the term is open');
let lim = 0; for (let i = 0; i < 125; i++) { r = await call('POST', '/v2/student/progress', { unit: 'y9t2', items: [] }, st); if (r.s === 429) { lim = i; break; } }
ok(lim > 100, 'M1: progress posts are limited per student (refused after ' + lim + ')');

// M2 join PINs
const jc = cl.join_code;
for (const [pin, why] of [['4242', '4 digits'], ['111111', 'all the same'], ['123456', 'a run up'], ['987654', 'a run down']]) {
  r = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'R2026900', pin });
  ok(r.s === 400, 'M2: self-join PIN refused (' + why + ')');
}
r = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'R2026900', pin: '482917' });
ok(r.s === 201, 'M2: a 6-digit PIN that is not easy is accepted');

// M2 lock: 10 wrong PINs from 10 networks (so the per-network limit is not what stops it)
for (let i = 0; i < 10; i++) await call('POST', '/v2/student/login', { school: code, ref: 'R2026002', pin: '00000000' }, null, '10.9.0.' + i);
r = await call('POST', '/v2/student/login', { school: code, ref: 'R2026002', pin: made[1].pin }, null, '10.9.1.1');
ok(r.s === 423 && r.j.error === 'locked_ask_teacher', 'M2: after 10 wrong PINs even the right PIN waits for the teacher');
const sid2 = (await call('GET', '/v2/teacher/progress?class_id=' + cl.class_id, null, tk)).j.students?.find(x => x.student_ref === 'R2026002')?.student_id;
r = await call('POST', '/v2/teacher/student/unlock', { student_id: sid2 }, tk);
r = await call('POST', '/v2/student/login', { school: code, ref: 'R2026002', pin: made[1].pin }, null, '10.9.1.2');
ok(r.s === 200, 'M2: teacher unlock lets the right PIN in again');

// L1
r = await call('POST', '/v2/teacher/class/delete', { class_id: cl.class_id, name: 'R1' }, tk);
ok(r.s === 200, 'L1: class deleted');
r = await call('GET', '/v2/student/summary', null, st);
ok(r.s === 401, 'L1: a student left in no class is signed out');

// M3: a flood from other networks does not lock out a network where the owner signed in
await call('GET', '/v2/owner/schools', null, owner, '10.8.0.1');
for (let i = 0; i < 105; i++) await call('GET', '/v2/owner/schools', null, 'wrong-' + i, '10.7.' + Math.floor(i / 9) + '.' + i);
r = await call('GET', '/v2/owner/schools', null, owner, '10.8.0.1');
ok(r.s === 200, 'M3: owner on a known network still signs in after 100+ wrong tries elsewhere');

console.log(`review-0612b: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
