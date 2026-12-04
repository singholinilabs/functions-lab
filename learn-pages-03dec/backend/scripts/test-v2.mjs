// End-to-end test of the v2 Worker. Start the Worker first (see README v2 section), then:
//   OWNER_SECRET=<the ADMIN_SECRET in .dev.vars> node scripts/test-v2.mjs [http://127.0.0.1:8799]
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
let r = await call('POST', '/v2/school/signup', { code, name: 'Test School', contact_email: 'office@example.test' });
ok(r.s === 201 && r.j.admin_key?.startsWith('ak_') && r.j.status === 'pending', 'school signs up and is pending');
const ak = r.j.admin_key;
r = await call('POST', '/v2/school/signup', { code, name: 'Dup' }); ok(r.s === 409, 'duplicate school code refused');
r = await call('POST', '/v2/admin/teacher', { name: 'Ms Test' }, ak); ok(r.s === 403 && r.j.error === 'school_pending', 'pending school cannot add teachers');
r = await call('GET', '/v2/owner/schools', null, 'wrong'); ok(r.s === 403, 'owner route refuses a wrong secret');
r = await call('GET', '/v2/owner/schools', null, owner); const sid = r.j.schools?.find(s => s.code === code)?.id; ok(r.s === 200 && sid, 'owner lists the school');
r = await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner); ok(r.s === 200, 'owner approves the school');
r = await call('POST', '/v2/admin/teacher', { name: 'Ms Test' }, ak); ok(r.s === 201 && r.j.teacher_key?.startsWith('tk_'), 'school admin adds a teacher, key shown once');
const tk = r.j.teacher_key;
r = await call('GET', '/v2/admin/teachers', null, tk); ok(r.s === 403, 'a teacher key cannot use admin routes');
r = await call('POST', '/v2/teacher/class', { name: '9A Electronics', year_level: 9 }, tk); ok(r.s === 201 && r.j.join_code?.length === 6, 'teacher makes a class with a join code');
const cid = r.j.class_id, jc = r.j.join_code;
r = await call('POST', '/v2/teacher/class', { name: '9A Electronics' }, tk); ok(r.s === 409, 'duplicate class name refused');
r = await call('POST', '/v2/teacher/students', { class_id: cid, students: [{ ref: 'T2026001', name: 'Sam T' }, { ref: 'T2026002' }, { ref: 'x' }] }, tk);
ok(r.s === 201 && r.j.created.length === 2 && r.j.skipped.length === 1, 'teacher adds 2 students, 1 bad ID skipped');
const pin1 = r.j.created[0].pin;
r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026001', pin: pin1 }); ok(r.s === 200 && r.j.token?.startsWith('st_'), 'student logs in with school code, ID and PIN');
const st = r.j.token;
r = await call('POST', '/v2/student/progress', { unit: 'y9t1', items: [{ mission: 'm1', step: 'build' }, { mission: 'm1', step: '*' }, { mission: 'bad', step: '*' }] }, st); ok(r.s === 200 && r.j.saved === 2, 'progress saved, bad mission ignored');
r = await call('GET', '/v2/student/progress?unit=y9t1', null, st); ok(r.j.rows?.length === 2, 'progress read back');
r = await call('POST', '/v2/student/submit', { unit: 'y9t1', mission: 'm1', body: 'LED lit on the second try.' }, st); ok(r.s === 200, 'optional build log saved');
r = await call('POST', '/v2/event', { event: 'step_done', unit: 'y9t1', mission: 'm1', step: 'build', device: 'phone', app_version: '4.19' }, st); ok(r.s === 200, 'usage event recorded');
r = await call('POST', '/v2/event', { event: 'Bad Event!' }); ok(r.s === 400, 'bad event name refused');
r = await call('GET', `/v2/teacher/progress?class_id=${cid}&unit=y9t1`, null, tk); ok(r.j.students?.find(s => s.student_ref === 'T2026001')?.missions_done === 1, 'teacher sees mission count');
// wrong PIN lockout
for (let i = 0; i < 5; i++) r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026002', pin: '000000' });
r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026002', pin: '111111' }); ok(r.s === 429 && r.j.error === 'locked', 'five wrong PINs lock the account');
const pin2 = (await call('POST', '/v2/teacher/student/pin', { student_id: (await call('GET', `/v2/teacher/progress?class_id=${cid}`, null, tk)).j.students.find(s => s.student_ref === 'T2026002').student_id }, tk)).j.pin;
r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026002', pin: pin2 }); ok(r.s === 200, 'teacher PIN reset unlocks the student');
// self-join
r = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'T2026900', pin: '4242', name: 'Kiri' }); ok(r.s === 201, 'student asks to join with school code, class code and ID');
r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026900', pin: '4242' }); ok(r.s === 403 && r.j.error === 'waiting_for_teacher', 'pending student cannot log in yet');
r = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'T2026900', pin: '4242' }); ok(r.s === 409, 'duplicate ID refused');
r = await call('POST', '/v2/student/join', { school: code, join_code: 'ZZZZZZ', ref: 'T2026901', pin: '4242' }); ok(r.s === 404, 'wrong class code refused');
r = await call('GET', '/v2/teacher/pending', null, tk); const pend = r.j.pending?.[0]; ok(pend?.student_ref === 'T2026900', 'teacher sees the request');
r = await call('POST', '/v2/teacher/join/decide', { class_id: cid, student_id: pend.student_id, action: 'approve' }, tk); ok(r.s === 200, 'teacher approves');
r = await call('POST', '/v2/student/login', { school: code, ref: 'T2026900', pin: '4242' }); ok(r.s === 200, 'approved student logs in with the PIN they chose');
await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'T2026902', pin: '4242' });
const p2 = (await call('GET', '/v2/teacher/pending', null, tk)).j.pending[0];
r = await call('POST', '/v2/teacher/join/decide', { class_id: cid, student_id: p2.student_id, action: 'reject' }, tk); ok(r.s === 200, 'teacher rejects');
r = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'T2026902', pin: '4242' }); ok(r.s === 201, 'rejected ID can ask again (nothing left behind)');
// isolation and suspension
const code2 = 'U' + Math.random().toString(36).slice(2, 6).toUpperCase();
const s2 = await call('POST', '/v2/school/signup', { code: code2, name: 'Other School' });
const id2 = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find(s => s.code === code2).id;
await call('POST', '/v2/owner/school/status', { school_id: id2, status: 'active' }, owner);
const tk2 = (await call('POST', '/v2/admin/teacher', { name: 'Mr Other' }, s2.j.admin_key)).j.teacher_key;
r = await call('GET', `/v2/teacher/progress?class_id=${cid}`, null, tk2); ok(r.s === 404, 'teacher in school 2 cannot see school 1 class');
r = await call('POST', '/v2/student/login', { school: code2, ref: 'T2026001', pin: pin1 }); ok(r.s === 401, 'school 1 student ID does not work at school 2');
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'suspended' }, owner);
r = await call('GET', '/v2/teacher/classes', null, tk); ok(r.s === 403, 'suspended school: teacher blocked');
r = await call('POST', '/v2/student/progress', { items: [{ mission: 'm1', step: 'x' }] }, st); ok(r.s === 401, 'suspended school: student session blocked');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
