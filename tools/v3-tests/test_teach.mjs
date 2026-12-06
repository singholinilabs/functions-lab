// Teacher portal (site/teach/) and story-lab progress sync, end to end against a REAL local class server.
// Same set-up as test_v423.mjs (fresh local database, wrangler dev on 8799 allowing http://127.0.0.1:8795):
//   node tools/v3-tests/test_teach.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
async function call(method, p, body, key) {
  const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'P' + Math.random().toString(36).slice(2, 6).toUpperCase();
const su = await call('POST', '/v2/school/signup', { code, name: 'Portal Test School' });
if (su.s !== 201) { console.log('FAIL setup: school sign-up refused. Start the class server on a fresh local database.'); process.exit(1); }
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Mr Portal' }, su.j.admin_key)).j.teacher_key;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (401|403|404|429)/.test(m.text())) errs.push(m.text()); }); };
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
await ctx.addInitScript((a) => { window.FMS_API = a; }, api);
const page = await ctx.newPage(); watch(page);
const txt = (s) => page.textContent(s);
const waitTxt = (sel, re, ms = 10000) => page.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], { timeout: ms }).then(() => true, () => false);

await page.goto(base + 'teach/', { waitUntil: 'load' });
ok('portal: loads with the sign-in form and licence footer', await page.isVisible('#key') && /All rights reserved/.test(await txt('footer')));
ok('portal: not indexed by search engines', (await page.getAttribute('meta[name=robots]', 'content')) === 'noindex');
await page.fill('#key', 'hello'); await page.click('#sform button');
ok('sign-in: a key in the wrong shape is caught', /starts with tk_/.test(await txt('#smsg')));
await page.fill('#key', 'tk_' + 'x'.repeat(40)); await page.click('#sform button');
ok('sign-in: an unknown key is refused in plain words', await waitTxt('#smsg', /did not work/));
await page.fill('#key', tk); await page.click('#sform button');
ok('sign-in: the right key opens the portal', await page.waitForSelector('#app:not([hidden])', { timeout: 10000 }).then(() => true, () => false) && /No classes yet/.test(await txt('#clist')));
await page.waitForFunction(() => document.querySelectorAll('#keys a').length > 0, null, { timeout: 10000 }).catch(() => {});
const keys = await page.$$eval('#keys a', (a) => a.map((x) => x.getAttribute('href')));
ok('fault keys card lists a teacher page for all 28 story-lab terms (review 5 Dec)', keys.length === 28 && keys.every((h) => /^\.\.\/learn\/[a-z0-9-]+\/teacher\.html$/.test(h)), keys.length + ' links');
ok('sign-in: 4.38 keep-me-signed-in (ticked by default) keeps the key on this device', (await page.evaluate(() => localStorage.getItem('fm_teacher_key'))) === tk);
// 4.38: a network blip on reload must not sign the teacher out
await page.route(api + '/**', (r) => r.abort());
await page.reload({ waitUntil: 'load' });
ok('sign-in: 4.38 server unreachable on reload: still signed in, told plainly', await page.waitForFunction(() => /still signed in/.test(document.querySelector('#smsg')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false) && (await page.evaluate(() => localStorage.getItem('fm_teacher_key'))) === tk);
await page.unroute(api + '/**');
for (let i = errs.length - 1; i >= 0; i--) if (/ERR_FAILED/.test(errs[i])) errs.splice(i, 1);   // the blip we made on purpose
ok('sign-in: 4.38 it tries again by itself and the classes come back', await page.waitForSelector('#app:not([hidden])', { timeout: 15000 }).then(() => true, () => false));
ok('sign-in: the key box is emptied', (await page.inputValue('#key')) === '');

await page.click('#nform summary, details summary'); await page.fill('#nname', '9T Electronics'); await page.click('#nform button');
ok('class: made, selected, join code shown', await page.waitForSelector('#cls:not([hidden])', { timeout: 10000 }).then(() => true, () => false) && /^[A-Z0-9]{6}$/.test((await txt('#jcode')).trim()) && /9T Electronics/.test(await txt('#tH')));
const cid = (await call('GET', '/v2/teacher/classes', null, tk)).j.classes[0].id, jc = (await txt('#jcode')).trim();
await page.waitForSelector('#tlist .term');
ok('terms: every ready term listed, all closed at the start', (await page.locator('#tlist .term').count()) >= 8 && (await page.locator('#tlist .term[aria-pressed=true]').count()) === 0 && await page.isDisabled('#tsave'));
await page.click('#tlist [data-u="y9t1"]'); await page.click('#tlist [data-u="y10t3"]');
ok('terms: tapping marks them open and offers to save', (await page.locator('#tlist .term[aria-pressed=true]').count()) === 2 && !(await page.isDisabled('#tsave')) && /Not saved/.test(await txt('#tmsg')));
await page.click('#tsave');
ok('terms: saved to the class server', await waitTxt('#tmsg', /Saved\. 2 terms are open/) && (await call('GET', `/v2/teacher/class/terms?class_id=${cid}`, null, tk)).j.open.join() === 'y10t3,y9t1');
await page.click('#tlist [data-u="y10t3"]'); await page.click('#tsave');
ok('terms: closing one saves too', await waitTxt('#tmsg', /1 term is open/) && (await call('GET', `/v2/teacher/class/terms?class_id=${cid}`, null, tk)).j.open.join() === 'y9t1');

const roster = 'Student ID,Name\n' + Array.from({ length: 12 }, (_, i) => 'P20260' + String(i + 10) + ', "Kid ' + i + '"').join('\n') + '\nx, too short\nP2026010, Duplicate';
await page.fill('#roster', roster); await page.click('#imp');
ok('roster: 12 students added in batches of 10, bad line skipped, header and duplicate ignored', await waitTxt('#amsg', /12 new students added, 0 already at your school linked to this class, 1 skipped/, 20000), await txt('#amsg'));
ok('roster: 12 PINs shown once with print and copy', (await page.locator('#ptable tbody tr').count()) === 12 && await page.isVisible('#print') && /^\d{6}$/.test((await txt('#ptable tbody tr:first-child td:last-child')).trim()));
ok('roster: printable slips made for every student', (await page.locator('#slips .slip').count()) === 12);
ok('roster: the box is empty when everything was added', (await page.inputValue('#roster')) === '');
ok('students: the class list shows all 12', await page.waitForFunction(() => document.querySelectorAll('#slist tbody tr').length === 12, null, { timeout: 10000 }).then(() => true, () => false));
await page.click('#slist [data-pin]');
ok('students: New PIN gives a 6-digit PIN once', await waitTxt('#smsg2', /New PIN for P2026010: \d{6}/));
await page.click('#slist [data-unl]');
ok('students: Unlock works', await waitTxt('#smsg2', /Unlocked/));

const firstPin = (await call('POST', '/v2/teacher/student/pin', { student_id: (await call('GET', `/v2/teacher/progress?class_id=${cid}`, null, tk)).j.students.find((s) => s.student_ref === 'P2026011').student_id }, tk)).j.pin;
const join = await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'P2026099', pin: '583016', name: 'Late K' });
await page.reload({ waitUntil: 'load' });
ok('pending: a join request appears after reload (key kept for the tab)', join.s === 201 && await page.waitForSelector('#pending:not([hidden])', { timeout: 10000 }).then(() => true, () => false) && /P2026099/.test(await txt('#plist')));
await page.click('#plist [data-ok]');
ok('pending: approve works and the box disappears', await waitTxt('#pmsg', /Approved/) && await page.waitForSelector('#pending[hidden]', { state: 'attached', timeout: 10000 }).then(() => true, () => false));
ok('pending: the approved student can sign in', (await call('POST', '/v2/student/login', { school: code, ref: 'P2026099', pin: '583016' })).s === 200);

// story lab progress sync: a signed-in student finishes 2 chapters of Year 9 Term 1 on the same site
const st = (await call('POST', '/v2/student/login', { school: code, ref: 'P2026011', pin: firstPin })).j.token;
const lab = await ctx.newPage(); watch(lab);
await lab.addInitScript(([t, c]) => { const f = { predict: 1, sim: 1, case: 1, lock: 1 }; localStorage.setItem('fm_class', JSON.stringify({ token: t, school: c, ref: 'P2026011', name: null })); localStorage.setItem('fmlab_y9t1', JSON.stringify({ c1: f, c2: f, c3: { predict: 1 } })); }, [st, code]);
const sent = [];
lab.on('request', (r) => { if (r.url().endsWith('/v2/student/progress')) sent.push(r.postData()); });
await lab.goto(base + 'learn/y9t1-kowhai-street/index.html', { waitUntil: 'load' }); await lab.waitForTimeout(1500);
ok('sync: the lab sends the 2 finished chapters once', sent.length === 1 && /"m1"/.test(sent[0]) && /"m2"/.test(sent[0]) && !/"m3"/.test(sent[0]), JSON.stringify(sent));
await lab.reload({ waitUntil: 'load' }); await lab.waitForTimeout(1000);
ok('sync: nothing is sent again on the next visit', sent.length === 1);
await lab.close();
const quiet = await ctx.newPage(); const q = []; quiet.on('request', (r) => { if (r.url().startsWith(api)) q.push(r.url()); });
await quiet.addInitScript(() => { localStorage.removeItem('fm_class'); });
await quiet.goto(base + 'learn/y9t1-kowhai-street/index.html', { waitUntil: 'load' }); await quiet.waitForTimeout(1000);
ok('sync: nothing is sent when no student is signed in', q.length === 0); await quiet.close();
await page.selectOption('#unit', 'y9t1');
ok('progress: the teacher sees 2 chapters done for that student', await page.waitForFunction(() => [...document.querySelectorAll('#slist tbody tr')].some((tr) => /P2026011/.test(tr.textContent) && tr.children[3].textContent === '2'), null, { timeout: 10000 }).then(() => true, () => false));

await page.click('#jclose');
ok('join code: closing works', await waitTxt('#jmsg', /Joining is closed/) && (await txt('#jcode')).trim() === 'closed' && (await call('POST', '/v2/student/join', { school: code, join_code: jc, ref: 'P2026098', pin: '583016' })).s === 404);
ok('a11y: every field has a label', await page.$$eval('#main input:not([type=hidden]), #main select, #main textarea', (els) => els.every((e) => !!e.closest('label'))));
ok('a11y: buttons are at least 40 px tall', await page.$$eval('#main button:not([hidden])', (b) => b.filter((x) => x.offsetParent).every((x) => x.getBoundingClientRect().height >= 40)));
ok('safety: names from the class list are shown as text, not code', await page.evaluate(() => !document.querySelector('#slist script, #ptable script')));
await page.click('#out');
ok('sign-out: the key is gone from this device', (await page.evaluate(() => sessionStorage.getItem('fm_teacher_key') || localStorage.getItem('fm_teacher_key'))) === null && await page.isVisible('#key') && /no longer in this browser/.test(await txt('#smsg')));

const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage(); watch(phone);
await phone.addInitScript((a) => { window.FMS_API = a; }, api);
await phone.goto(base + 'teach/'); await phone.fill('#key', tk); await phone.click('#sform button'); await phone.waitForSelector('#app:not([hidden])');
ok('phone: no sideways scrolling', await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const none = await (await browser.newContext()).newPage(); await none.goto(base + 'teach/');
ok('no server: says so instead of showing the form', await none.isVisible('#noapi') && !(await none.isVisible('#sform')));

ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
