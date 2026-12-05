// Checks for the class server fixes from the 5 Dec review (findings 6, 7, 15, 17). Start the Worker first (README v2),
// clear rate limits (DELETE FROM rate_limits), then:
//   OWNER_SECRET=<the ADMIN_SECRET in .dev.vars> node scripts/test-review-0512.mjs [http://127.0.0.1:8799]
// The owner burst runs last and leaves this network slowed for an hour: clear rate_limits again after it.
// © 2026 Parminder Singh. All rights reserved.
const base = process.argv[2] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function call(method, path, body, key) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}

// Finding 7: school codes starting DEMO are kept for the demo data
let r = await call('POST', '/v2/school/signup', { code: 'DEMOX' + Math.floor(Math.random() * 900 + 100), name: 'Not a demo' });
ok(r.s === 409 && r.j.error === 'code_reserved', 'sign-up refuses a code starting DEMO (the school page says the code is taken)');

// A real school for the next checks
const code = 'R' + Math.random().toString(36).slice(2, 7).toUpperCase();
r = await call('POST', '/v2/school/signup', { code, name: 'Review School' }); const ak = r.j.admin_key;
ok(r.s === 201, 'a normal school code still signs up');
r = await call('GET', '/v2/owner/schools', null, owner); const sid = r.j.schools?.find(s => s.code === code)?.id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms Review' }, ak)).j.teacher_key;

// Finding 15: join codes use only the 31 letters, never "undefined"
const codes = [];
for (let i = 0; i < 12; i++) { r = await call('POST', '/v2/teacher/class', { name: 'Class ' + i, year_level: 9 }, tk); codes.push(r.j.join_code || ''); }
ok(codes.every(c => /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(c)), '12 join codes, all 6 letters from the safe set: ' + codes.slice(0, 3).join(' '));

// Finding 17: a student taken out of their only class is signed out (the account stays)
r = await call('POST', '/v2/teacher/class', { name: 'Only class', year_level: 9 }, tk); const cid = r.j.class_id;
r = await call('POST', '/v2/teacher/students', { class_id: cid, students: [{ ref: code + '01' }] }, tk); const pin = r.j.created?.[0]?.pin;
r = await call('POST', '/v2/student/login', { school: code, ref: code + '01', pin }); const st = r.j.token;
r = await call('GET', '/v2/student/summary', null, st); ok(r.s === 200, 'student signed in sees their summary');
const stid = (await call('GET', `/v2/teacher/progress?class_id=${cid}`, null, tk)).j.students?.[0]?.student_id;
r = await call('POST', '/v2/teacher/student/remove', { class_id: cid, student_id: stid }, tk); ok(r.s === 200, 'teacher removes the student from the class');
r = await call('GET', '/v2/student/summary', null, st); ok(r.s === 401, 'the removed student is signed out (got ' + r.s + ')');
r = await call('POST', '/v2/student/login', { school: code, ref: code + '01', pin }); ok(r.s === 403 && r.j.error === 'waiting_for_teacher', 'the account and PIN stay; sign-in waits for a class, as it always did (got ' + r.s + ' ' + (r.j.error || '') + ')');

// Finding 6: a right owner secret never uses up tries; many wrong guesses sent at once get at most 10 answers
let good = 0; for (let i = 0; i < 12; i++) if ((await call('GET', '/v2/owner/schools', null, owner)).s === 200) good++;
ok(good === 12, 'owner signs in 12 times in a row (right secret gives its try back)');
const burst = await Promise.all(Array.from({ length: 25 }, () => call('GET', '/v2/owner/schools', null, 'wrong-guess-' + Math.random())));
const f403 = burst.filter(x => x.s === 403).length, f429 = burst.filter(x => x.s === 429).length;
ok(f403 <= 10 && f403 + f429 === 25, `25 wrong guesses at once: ${f403} compared, ${f429} slowed (at most 10 compared)`);
r = await call('GET', '/v2/owner/schools', null, owner); ok(r.s === 429, 'after that, even the right secret waits from this network');

console.log(`\nreview-0512: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
