// 6 Dec ideas 1 to 4 (pilot and "How did it go", real board check, Saboteur swap, ideas your class believes).
// Needs the static site on 8795 and a local class server (wrangler dev) on 8799.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_ideas.mjs [site] [api]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799', owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0; const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, d); } };
const call = async (method, p, body, key) => { const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j }; };
const code = 'ID' + Math.random().toString(36).slice(2, 6).toUpperCase();
const ak = (await call('POST', '/v2/school/signup', { code, name: 'Ideas ' + code })).j.admin_key;
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms Ideas' }, ak)).j.teacher_key;
const cl = (await call('POST', '/v2/teacher/class', { name: 'Ideas 9', year_level: 9 }, tk)).j;
const made = (await call('POST', '/v2/teacher/students', { class_id: cl.class_id, students: [{ ref: 'D2026001' }, { ref: 'D2026002' }] }, tk)).j.created;
await call('POST', '/v2/teacher/class/terms', { class_id: cl.class_id, set: [{ unit: 'y9t1', open: true }] }, tk);
const st = (await call('POST', '/v2/student/login', { school: code, ref: made[0].ref || made[0].student_ref, pin: made[0].pin })).j;

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ serviceWorkers: 'block' });
await ctx.addInitScript((a) => { window.FMS_API = a.api; try { localStorage.setItem('fm_class', JSON.stringify({ token: a.tok, ref: a.ref })); } catch (e) {} }, { api, tok: st.token, ref: 'D2026001' });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const sent = []; p.on('request', (r) => { if (r.url().endsWith('/v2/event') && r.method() === 'POST') sent.push(JSON.parse(r.postData() || '{}')); });
await p.goto(base + 'learn/y9t1-kowhai-street/#ch-1', { waitUntil: 'load' }); await p.waitForSelector('#s-predict');
await p.waitForTimeout(800);
ok('lab: chapter open is sent once for a signed-in student', sent.filter((e) => e.event === 'chapter_open' && e.mission === 'm1').length === 1, JSON.stringify(sent));
const wrongIdx = 0;   // y9t1 chapter 1: the answer is option 1 (20 mA), so option 0 is a wrong prediction
await p.click(`#s-predict [data-p="${wrongIdx}"]`); await p.waitForTimeout(500);
ok('lab: a first wrong prediction is sent (no text the student typed)', sent.some((e) => e.event === 'predict_wrong' && e.mission === 'm1' && e.step === 'o' + wrongIdx && !('mine' in e)), JSON.stringify(sent.slice(-1)));
await p.click('#s-predict [data-p="1"]'); await p.waitForTimeout(300);
ok('lab: changing the pick later sends nothing more', sent.filter((e) => e.event === 'predict_wrong').length === 1);
// real board check
ok('board: the card shows the PASS line for this chapter', /PASS c1/.test(await p.textContent('#s-board')));
ok('board: Chrome offers the Connect button', await p.isVisible('#bconn'));
// Saboteur swap
await p.check('#s-swap input[value="res"]');
await p.fill('#swapwhat', 'remove the resistor so the LED is brighter'); await p.fill('#swapsee', 'LED very bright');
await p.check('#swapok'); await p.click('#swapmake');
ok('swap: an unsafe change is refused', /Kia tūpato/.test(await p.textContent('#swapmsg')) && await p.isHidden('#swapcard'));
await p.fill('#swapwhat', 'the 220 ohm by the LED becomes 10 k ohm'); await p.fill('#swapsee', 'the LED is very dim'); await p.uncheck('#swapok'); await p.click('#swapmake');
ok('swap: no card until the teacher has checked it', /Show your teacher/.test(await p.textContent('#swapmsg')) && await p.isHidden('#swapcard'));
await p.check('#swapok'); await p.click('#swapmake');
ok('swap: a safe, checked change makes a card with the four steps and a folded answer', await p.isVisible('#swapcard') && /Look:.*Measure:.*Print:.*Change:/s.test(await p.textContent('#swapcard')) && /Fold here/.test(await p.textContent('#swapcard')));
ok('swap: what the student typed is shown as text, not HTML', await p.evaluate(() => !document.querySelector('#swapcard script, #swapcard img')));
// teacher portal: pilot and how did it go
await call('POST', '/v2/student/progress', { unit: 'y9t1', items: [{ mission: 'm1', step: '*' }] }, st.token);
const t = await ctx.newPage(); t.on('pageerror', (e) => errs.push(String(e)));
await t.goto(base + 'teach/', { waitUntil: 'load' }); await t.fill('#key', tk); await t.click('#sform button');
await t.waitForSelector('#clist [data-cid]', { timeout: 10000 }).catch(() => {});
await t.evaluate(() => { const x = document.querySelector('#clist [data-cid]'); if (x) x.click(); });
await t.waitForFunction(() => document.querySelectorAll('#ppick [data-pp]').length === 2, null, { timeout: 10000 }).catch(() => {});
ok('portal: the pilot box lists the class students', (await t.$$('#ppick [data-pp]')).length === 2);
await t.selectOption('#punit', 'y9t1'); await t.click('#pshow');
await t.waitForFunction(() => /Ideas your class believes/.test(document.getElementById('pview').textContent), null, { timeout: 10000 }).catch(() => {});
const view = await t.textContent('#pview');
ok('portal: how did it go shows days, stuck chapters and shared wrong ideas', /Whole class \(2\)/.test(view) && /Where they get stuck/.test(view) && /Ideas your class believes/.test(view), view.slice(0, 300));
ok('portal: the wrong idea shows the question from predicts.json', /Close the loop/.test(view) && /Right answer:/.test(view), view.slice(0, 400));
ok('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
console.log(`ideas: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
