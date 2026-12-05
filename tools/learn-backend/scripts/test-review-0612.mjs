// Review 5 Dec, finding 8: a teacher cannot take over a student who is also in another teacher's class (PIN reset goes
// to the school admin), and the school admin can give any of their own students a new PIN. Start the Worker first:
//   OWNER_SECRET=<the ADMIN_SECRET in .dev.vars> node scripts/test-review-0612.mjs [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
async function school(prefix) {
  const code = prefix + Math.random().toString(36).slice(2, 7).toUpperCase();
  const ak = (await call('POST', '/v2/school/signup', { code, name: 'School ' + code })).j.admin_key;
  const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools?.find(s => s.code === code)?.id;
  await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
  return { code, ak };
}
const A = await school('P'), B = await school('Q');
const tA = (await call('POST', '/v2/admin/teacher', { name: 'Ms A' }, A.ak)).j.teacher_key, tB = (await call('POST', '/v2/admin/teacher', { name: 'Mr B' }, A.ak)).j.teacher_key;
const cA = (await call('POST', '/v2/teacher/class', { name: 'A class', year_level: 9 }, tA)).j.class_id, cB = (await call('POST', '/v2/teacher/class', { name: 'B class', year_level: 9 }, tB)).j.class_id;
const ref = A.code + '07';
let r = await call('POST', '/v2/teacher/students', { class_id: cA, students: [{ ref }] }, tA); const pin0 = r.j.created?.[0]?.pin;
const stid = (await call('GET', `/v2/teacher/progress?class_id=${cA}`, null, tA)).j.students?.[0]?.student_id;
r = await call('POST', '/v2/teacher/student/pin', { student_id: stid }, tA); ok(r.s === 200 && /^\d{6}$/.test(r.j.pin || ''), 'a student in only my class: I can give a new PIN');
r = await call('POST', '/v2/teacher/students', { class_id: cB, students: [{ ref }] }, tB); ok(r.s < 300 && (r.j.already_in_school || r.j.linked || []).includes(ref), 'another teacher adds the same student ID to their class');
r = await call('POST', '/v2/teacher/student/pin', { student_id: stid }, tB); ok(r.s === 409 && r.j.error === 'ask_admin', 'that other teacher cannot reset the PIN (ask the school admin)');
r = await call('POST', '/v2/teacher/student/pin', { student_id: stid }, tA); ok(r.s === 409 && r.j.error === 'ask_admin', 'now the first teacher cannot either: the student is shared');
r = await call('POST', '/v2/admin/student/pin', { student_id: stid }, B.ak); ok(r.s === 404, "another school's admin cannot reset it");
r = await call('POST', '/v2/admin/student/pin', { student_id: stid }, tA); ok(r.s === 403, 'a teacher key cannot use the admin route');
r = await call('POST', '/v2/admin/student/pin', { student_id: stid }, A.ak); const pin = r.j.pin; ok(r.s === 200 && /^\d{6}$/.test(pin || ''), 'the school admin gives a new PIN, shown once');
r = await call('POST', '/v2/student/login', { school: A.code, ref, pin }); ok(r.s === 200 && r.j.token, 'the student signs in with the new PIN');
r = await call('POST', '/v2/student/login', { school: A.code, ref, pin: pin0 }); ok(r.s === 401, 'the old PIN no longer works');
console.log(`\nreview-0612: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
