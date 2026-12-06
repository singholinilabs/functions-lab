import { V, VRE } from './studio-version.mjs';
// Version 4.23 checks: student sign-in on the Learn home ("Your class"), term access from the class server,
// sign-out, an expired sign-in and an unreachable server. Part 1 runs the rules in Node. Part 2 uses the REAL
// Studio page against a REAL local copy of the class server (wrangler dev), so nothing is mocked:
//   cd tools/learn-backend; npx wrangler d1 execute function-machines --local --persist-to .wrangler/v2 --config wrangler-v2.toml --file schema-v2.sql
//   npx wrangler dev --config wrangler-v2.toml --local --persist-to .wrangler/v2 --port 8799 --var ALLOWED_ORIGIN:http://127.0.0.1:8795
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ linked as /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v423.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
// Use a fresh local database for each run (the backend test needs one too).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- Part 1: rules ----------
globalThis.window = {}; globalThis.location = { hostname: 'singholinilabs.github.io' };
const C = await import(pathToFileURL(path.join(root, 'site/v3/studio-class.js')).href);
ok('rules: the public site uses the staging class server', C.apiBase() === C.STAGING_API);
globalThis.location = { hostname: '127.0.0.1' }; ok('rules: a local copy has no class server (card hidden)', C.apiBase() === null);
window.FMS_API = 'http://x.test/'; ok('rules: FMS_API overrides, trailing slash removed', C.apiBase() === 'http://x.test');
window.FMS_API = ''; ok('rules: FMS_API empty switches sign-in off', C.apiBase() === null);
ok('rules: wrong PIN message', /did not match/.test(C.signInMessage(401, { error: 'invalid_login' })));
ok('rules: lockout message gives whole minutes', /in 15 minutes/.test(C.signInMessage(429, { error: 'locked', retry_after: 850 })) && /in 1 minute,/.test(C.signInMessage(429, { error: 'locked', retry_after: 5 })));
ok('rules: waiting and switched-off messages', /not approved you yet/.test(C.signInMessage(403, { error: 'waiting_for_teacher' })) && /switched off/.test(C.signInMessage(403, { error: 'account_off' })));
ok('rules: busy and unknown messages', /Wait a minute/.test(C.signInMessage(429, { error: 'slow_down' })) && /went wrong/.test(C.signInMessage(500, {})));
const src = fs.readFileSync(path.join(root, 'site/v3/studio-class.js'), 'utf8');
ok('rules: no em dashes in the sign-in text', !/—/.test(src));

// ---------- set up a school, a teacher, a class and two students on the local class server ----------
async function call(method, p, body, key) {
  const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'S' + Math.random().toString(36).slice(2, 6).toUpperCase();
const su = await call('POST', '/v2/school/signup', { code, name: 'Sign-in Test School' });
if (su.s !== 201) { console.log('FAIL setup: school sign-up refused (' + su.s + ' ' + JSON.stringify(su.j) + '). Start the class server on a fresh local database.'); process.exit(1); }
const ak = su.j.admin_key;
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms Sign' }, ak)).j.teacher_key;
const cid = (await call('POST', '/v2/teacher/class', { name: '9S', year_level: 9 }, tk)).j.class_id;
const made = (await call('POST', '/v2/teacher/students', { class_id: cid, students: [{ ref: 'S2026001', name: 'Aroha K' }, { ref: 'S2026002' }] }, tk)).j.created;
const pin1 = made[0].pin;
await call('POST', '/v2/teacher/class/terms', { class_id: cid, set: [{ unit: 'y9t2', open: true }, { unit: 'y10t1', open: true }] }, tk);
ok('setup: local class server ready with 2 open terms', !!pin1 && (await call('GET', `/v2/teacher/class/terms?class_id=${cid}`, null, tk)).j.open?.join() === 'y10t1,y9t2');

// ---------- Part 2: the real Studio ----------
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (501|401|403|429)/.test(m.text())) errs.push(m.text()); }); };
const seed = (apiUrl, extra) => ({ content: '(' + ((a, x) => { window.FMS_API = a; try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('fms-skip-home', '1');
  Object.entries(x || {}).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1'); } } catch (e) {} }).toString() + ')(' + JSON.stringify(apiUrl) + ',' + JSON.stringify(extra || {}) + ')' });
const ls = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
async function lessons(p) {
  await p.$eval('nav.tabs button[data-tab="lessons"]', (b) => b.click());   // on phones the tab bar scrolls sideways
  return p.waitForFunction(() => !!document.querySelector('#storyLabs .lh') && !!document.querySelector('#storyLabs .lh-terms'), null, { timeout: 15000 }).then(() => true, () => false);
}
const readyTerms = JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8')).years.flatMap((y) => y.terms).filter((t) => t.folder && t.missions.length).length;

let ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
let page = await ctx.newPage(); watch(page); await page.addInitScript(seed(api));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(800);
ok('page: version ' + V + '', VRE.test(await page.textContent('#appVersion')));
ok('hub: Learn home loads with the class card', await lessons(page) && await page.isVisible('#storyLabs .lh-class'));
ok('hub: signed out, every ready term is open', (await page.locator('#storyLabs .slcard.locked').count()) === 0);
await page.click('#storyLabs .lh-cls-box summary');
ok('form: labelled fields, PIN hidden and not saved by the browser', await page.isVisible('input[name=school]') && (await page.getAttribute('input[name=pin]', 'type')) === 'password' && (await page.getAttribute('input[name=pin]', 'autocomplete')) === 'off');
ok('form: fields and button at least 44 px tall', await page.$$eval('.lh-cls-form input, .lh-cls-form button, .lh-cls-box summary', (b) => b.every((x) => x.getBoundingClientRect().height >= 44)));
await page.fill('input[name=school]', 'x'); await page.fill('input[name=ref]', 'S2026001'); await page.fill('input[name=pin]', '1234'); await page.click('.lh-cls-form button[type=submit]');
ok('form: a bad school code is caught before sending', /3 to 12 letters/.test(await page.textContent('.lh-cls-err')));
await page.fill('input[name=school]', code.toLowerCase()); await page.fill('input[name=pin]', pin1 === '000000' ? '111111' : '000000'); await page.click('.lh-cls-form button[type=submit]');
await page.waitForFunction(() => /did not match/.test(document.querySelector('.lh-cls-err')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
ok('sign-in: wrong PIN refused in plain words', /did not match/.test(await page.textContent('.lh-cls-err')));
ok('sign-in (4.44): the PIN box is marked invalid, focused, and points at the message', await page.evaluate(() => { const pin = document.querySelector('[data-clsform] input[name=pin]'); return pin.getAttribute('aria-invalid') === 'true' && document.activeElement === pin && pin.getAttribute('aria-describedby') === 'lhClsErr' && !!document.getElementById('lhClsErr'); }));
ok('sign-in: the PIN box is emptied after a failed try', (await page.inputValue('input[name=pin]')) === '' && (await ls(page, 'fm_class')) === null);
await page.fill('input[name=pin]', pin1); await page.click('.lh-cls-form button[type=submit]');
const signed = await page.waitForFunction(() => /Signed in as/.test(document.querySelector('#storyLabs .lh-cls-who')?.textContent || ''), null, { timeout: 15000 }).then(() => true, () => false);
ok('sign-in: right PIN (school code typed in lower case) signs in', signed);
ok('sign-in: shows the name the school gave and the ID', /Aroha K/.test(await page.textContent('.lh-cls-who')) && /S2026001/.test(await page.textContent('.lh-cls-who')) && /Signed in\./.test(await page.textContent('.lh-cls-note')));
const sess = JSON.parse(await ls(page, 'fm_class') || '{}');
ok('sign-in: a session token is kept, the PIN is not', /^st_/.test(sess.token || '') && !(await ls(page, 'fm_class')).includes(pin1));
ok('terms: the teacher\'s open terms are saved for the Learn home', (await ls(page, 'fm_term_access')) === JSON.stringify(['y10t1', 'y9t2']));
ok('terms: only those 2 terms are open, the rest locked', (await page.locator('#storyLabs .slcard.locked').count()) === readyTerms - 2
  && !(await page.locator('#storyLabs .slcard[data-unit="y9t2"]').getAttribute('class')).includes('locked') && !(await page.locator('#storyLabs .slcard[data-unit="y10t1"]').getAttribute('class')).includes('locked'));
await call('POST', '/v2/teacher/class/terms', { class_id: cid, set: [{ unit: 'y9t2', open: false }] }, tk);
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600); await lessons(page);
await page.waitForFunction(() => localStorage.getItem('fm_term_access') === '["y10t1"]', null, { timeout: 10000 }).catch(() => {});
ok('terms: teacher closes Term 2, the next visit locks it', (await ls(page, 'fm_term_access')) === '["y10t1"]' && (await page.locator('#storyLabs .slcard[data-unit="y9t2"]').getAttribute('class')).includes('locked'));
ok('terms: Today moves to the open term (Year 10 Term 1)', /Year 10, Term 1/.test(await page.textContent('#storyLabs .lh-hi')));
await page.click('#storyLabs [data-clsout]');
await page.waitForFunction(() => /Signed out/.test(document.querySelector('#storyLabs .lh-cls-note')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
ok('sign-out: says so and shows the sign-in form again', /Signed out/.test(await page.textContent('.lh-cls-note')) && await page.isVisible('.lh-cls-box summary'));
ok('sign-out: nothing from the class is left on this device', (await ls(page, 'fm_class')) === null && (await ls(page, 'fm_term_access')) === null && (await page.locator('#storyLabs .slcard.locked').count()) === 0);
ok('sign-out: the session is ended on the server too', (await call('GET', '/v2/student/terms', null, sess.token)).s === 401);
await ctx.close();

// expired sign-in: a token the server does not know
ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }); page = await ctx.newPage(); watch(page);
await page.addInitScript(seed(api, { fm_class: JSON.stringify({ token: 'st_expired_token', school: code, ref: 'S2026001', name: null }), fm_term_access: '["y9t1"]' }));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(600); await lessons(page);
ok('expired: says the sign-in ran out and clears it', /ran out/.test(await page.textContent('#storyLabs .lh-cls-note')) && (await ls(page, 'fm_class')) === null && (await ls(page, 'fm_term_access')) === null);
await ctx.close();

// class server unreachable: keep the last list the teacher opened
ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }); page = await ctx.newPage();
const offErrs = []; page.on('pageerror', (e) => offErrs.push(String(e)));
await page.addInitScript(seed('http://127.0.0.1:9', { fm_class: JSON.stringify({ token: 'st_any', school: code, ref: 'S2026001', name: null }), fm_term_access: '["y9t1"]' }));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(600); await lessons(page);
ok('offline: says it cannot reach the class and keeps the last terms', /Cannot reach your class/.test(await page.textContent('#storyLabs .lh-cls-note')) && (await ls(page, 'fm_term_access')) === '["y9t1"]' && (await ls(page, 'fm_class')) !== null);
ok('offline: no script errors', offErrs.length === 0, offErrs.join(' | '));
await ctx.close();

// phone
ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); page = await ctx.newPage(); watch(page); await page.addInitScript(seed(api));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(600); await lessons(page);
await page.click('#storyLabs .lh-cls-box summary');
ok('phone: the form is one column and fits the screen', await page.$eval('.lh-cls-form', (f) => getComputedStyle(f).gridTemplateColumns.split(' ').length === 1 && f.getBoundingClientRect().right <= innerWidth));
await ctx.close();

// no class server: no card at all (local copies, offline USB copies)
ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }); page = await ctx.newPage(); watch(page); await page.addInitScript(seed(''));
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(600); await lessons(page);
ok('no server: the class card is hidden', (await page.locator('#storyLabs .lh-class').count()) === 0);
await ctx.close();

ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
