// 6 Dec ideas 1 and 4: GET /v2/teacher/class/insights. Who may call it, and what it counts.
//   cd tools/learn-backend && node scripts/test-review-ideas.mjs [http://127.0.0.1:8799]
// © 2026 Parminder Singh. All rights reserved.
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
async function school(tag) {
  const code = tag + Math.random().toString(36).slice(2, 6).toUpperCase();
  const ak = (await call('POST', '/v2/school/signup', { code, name: 'School ' + code })).j.admin_key;
  const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
  await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
  const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms I' }, ak)).j.teacher_key;
  const cl = (await call('POST', '/v2/teacher/class', { name: 'I1', year_level: 9 }, tk)).j;
  const made = (await call('POST', '/v2/teacher/students', { class_id: cl.class_id, students: [{ ref: 'I2026001' }, { ref: 'I2026002' }, { ref: 'I2026003' }] }, tk)).j.created;
  await call('POST', '/v2/teacher/class/terms', { class_id: cl.class_id, set: [{ unit: 'y9t1', open: true }] }, tk);
  const toks = [];
  for (const m of made) toks.push((await call('POST', '/v2/student/login', { school: code, ref: m.ref || m.student_ref, pin: m.pin })).j.token);
  return { code, tk, cid: cl.class_id, toks };
}
const A = await school('IA'), B = await school('IB');
const ev = (tok, event, mission, step) => call('POST', '/v2/event', { event, unit: 'y9t1', mission, step }, tok);
await ev(A.toks[0], 'chapter_open', 'm1'); await ev(A.toks[1], 'chapter_open', 'm1'); await ev(A.toks[2], 'chapter_open', 'm1');
await ev(A.toks[0], 'predict_wrong', 'm1', 'o0'); await ev(A.toks[1], 'predict_wrong', 'm1', 'o0'); await ev(A.toks[2], 'predict_wrong', 'm1', 'o2');
await ev(A.toks[0], 'board_pass', 'm1');
await call('POST', '/v2/student/progress', { unit: 'y9t1', items: [{ mission: 'm1', step: '*' }] }, A.toks[0]);
let r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=y9t1`, null, A.tk);
ok(r.s === 200 && r.j.students === 3, 'teacher sees insights for own class (3 students)');
const c1 = (r.j.chapters || []).find((c) => c.mission === 'm1') || {};
ok(c1.opened === 3 && c1.done === 1 && c1.stuck === 2 && c1.board === 1, 'chapter 1: 3 opened, 1 done, 2 stuck, 1 proved on a board');
ok(r.j.mistakes?.[0]?.mission === 'm1' && r.j.mistakes[0].pick === 0 && r.j.mistakes[0].students === 2, 'top shared wrong prediction: option 0 by 2 students');
ok((r.j.days || []).some((d) => d.active === 3 && d.done === 1), 'today: 3 working, 1 chapter finished');
const ids = (await call('GET', `/v2/teacher/progress?class_id=${A.cid}&unit=y9t1`, null, A.tk)).j.students.map((s) => s.student_id);
r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=y9t1&ids=${ids[0]}`, null, A.tk);
ok(r.s === 200 && r.j.students === 1 && (r.j.chapters.find((c) => c.mission === 'm1') || {}).stuck === 0, 'pilot group of 1: only that student counts');
r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=y9t1`, null, B.tk);
ok(r.s === 404, 'a teacher from another school gets not found');
r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=y9t1`, null, A.toks[0]);
ok(r.s === 403, 'a student gets forbidden');
r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=bad`, null, A.tk);
ok(r.s === 400, 'a bad unit is refused');
r = await call('GET', `/v2/teacher/class/insights?class_id=${A.cid}&unit=y9t1&ids=${ids[0]},999999`, null, A.tk);
ok(r.s === 200 && r.j.students === 1, 'ids outside the class are ignored');
console.log(`review-ideas: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
