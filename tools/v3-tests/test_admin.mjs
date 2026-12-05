// School admin page (site/school/) and owner page (site/owner/), end to end against a REAL local class server.
// Same set-up as test_v423.mjs (fresh local database, wrangler dev on 8799 allowing http://127.0.0.1:8795):
//   node tools/v3-tests/test_admin.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
async function call(method, p, body, key) {
  const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (401|403|404|409|429)/.test(m.text())) errs.push(m.text()); }); };
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
await ctx.addInitScript((a) => { window.FMS_API = a; }, api);
const sp = await ctx.newPage(); watch(sp);
const waitTxt = (p, sel, re, ms = 10000) => p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], { timeout: ms }).then(() => true, () => false);
const code = 'A' + Math.random().toString(36).slice(2, 6).toUpperCase();

// ---------- school sign-up and admin ----------
await sp.goto(base + 'school/', { waitUntil: 'load' });
ok('school: page loads, noindex, licence footer', await sp.isVisible('#key') && (await sp.getAttribute('meta[name=robots]', 'content')) === 'noindex' && /All rights reserved/.test(await sp.textContent('footer')));
await sp.click('details summary'); await sp.fill('#ucode', 'x'); await sp.fill('#uname', 'Test High'); await sp.click('#uform button');
ok('sign-up: a bad school code is caught', /3 to 12/.test(await sp.textContent('#umsg')));
await sp.fill('#ucode', code.toLowerCase()); await sp.fill('#umail', 'office@example.test'); await sp.click('#uform button');
ok('sign-up: works and shows the admin key once', await waitTxt(sp, '#umsg', /waiting for approval/) && /^ak_/.test(await sp.textContent('#ukeyv')) && await sp.isHidden('#uform'));
const ak = await sp.textContent('#ukeyv');
await sp.fill('#key', ak); await sp.click('#sform button');
ok('admin: signs in, school shown as waiting', await sp.waitForSelector('#app:not([hidden])', { timeout: 10000 }).then(() => true, () => false) && new RegExp(code).test(await sp.textContent('#sname')) && /Waiting for approval/.test(await sp.textContent('#statusT')));
ok('admin: 5 summary numbers', (await sp.locator('#nums .cls').count()) === 5);
await sp.fill('#aname', 'Ms Early'); await sp.click('#aform button');
ok('admin: cannot add teachers before approval, says why', await waitTxt(sp, '#tmsg', /waiting for approval/));
ok('admin: 4.38 keep-me-signed-in is ticked by default and keeps the key on this device', (await sp.evaluate(() => localStorage.getItem('fm_school_key'))) === ak && (await sp.evaluate(() => sessionStorage.getItem('fm_school_key'))) === null);
await sp.reload({ waitUntil: 'load' });
ok('admin: 4.38 a reload stays signed in', await sp.waitForSelector('#app:not([hidden])', { timeout: 10000 }).then(() => true, () => false));

// ---------- owner ----------
const op = await ctx.newPage(); watch(op); op.on('dialog', (d) => d.accept());
await op.goto(base + 'owner/', { waitUntil: 'load' });
await op.fill('#key', 'wrong-secret'); await op.click('#sform button');
ok('owner: a wrong secret is refused', await waitTxt(op, '#smsg', /did not work/));
await op.fill('#key', owner); await op.click('#sform button');
ok('owner: signs in and lists the new school as pending', await op.waitForSelector('#app:not([hidden])', { timeout: 10000 }).then(() => true, () => false) && new RegExp(code + '[\\s\\S]*pending').test(await op.textContent('#slist')));
await op.click('#slist [data-st="active"][data-code="' + code + '"]');
ok('owner: approves the school', await waitTxt(op, '#smsg2', new RegExp(code + ' approved')) && (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).status === 'active');
ok('owner: usage table for 7 days lists the school', await waitTxt(op, '#ulist', new RegExp(code)));
await op.click('[data-days="30"]');
ok('owner: 30-day view toggles', (await op.getAttribute('[data-days="30"]', 'aria-pressed')) === 'true' && (await op.getAttribute('[data-days="7"]', 'aria-pressed')) === 'false');

// ---------- admin after approval ----------
await sp.reload({ waitUntil: 'load' }); await sp.waitForSelector('#app:not([hidden])');
ok('admin: approval shows (banner gone), key kept for the tab', await sp.isHidden('#status'));
await sp.fill('#aname', 'Ms Singh'); await sp.click('#aform button');
ok('admin: adds a teacher, key shown once', await waitTxt(sp, '#tmsg', /Teacher added/) && /^tk_/.test(await sp.textContent('#akeyv')) && /Ms Singh/.test(await sp.textContent('#tlist')));
const tk1 = await sp.textContent('#akeyv');
ok('admin: the teacher key works in the teacher portal routes', (await call('GET', '/v2/teacher/classes', null, tk1)).s === 200);
await sp.click('#tlist [data-key]');
ok('admin: New key replaces the old one', await waitTxt(sp, '#tmsg', /old key no longer works/) && /New key for Ms Singh/.test(await sp.textContent('#akeyH')));
const tk2 = await sp.textContent('#akeyv');
ok('admin: old key stops, new key works', tk2 !== tk1 && (await call('GET', '/v2/teacher/classes', null, tk1)).s === 403 && (await call('GET', '/v2/teacher/classes', null, tk2)).s === 200);
await sp.click('#tlist [data-tog]');
ok('admin: switching a teacher off blocks their key', await waitTxt(sp, '#tlist', /Switched off/) && (await call('GET', '/v2/teacher/classes', null, tk2)).s === 403);
await sp.click('#tlist [data-tog]');
ok('admin: switching back on restores it', await sp.waitForFunction(() => document.querySelector('#tlist tbody td:nth-child(2)')?.textContent === 'On', null, { timeout: 10000 }).then(() => true, () => false) && (await call('GET', '/v2/teacher/classes', null, tk2)).s === 200);
ok('admin: the summary counts the teacher', /Teachers\s*1/.test(await sp.textContent('#nums')));

// ---------- owner pause ----------
await op.reload({ waitUntil: 'load' }); await op.waitForSelector('#app:not([hidden])');
await op.click('#slist [data-st="suspended"][data-code="' + code + '"]');
ok('owner: pausing asks first, then blocks the school', await waitTxt(op, '#smsg2', new RegExp(code + ' paused')) && (await call('GET', '/v2/teacher/classes', null, tk2)).s === 403);
await sp.reload({ waitUntil: 'load' }); await sp.waitForSelector('#app:not([hidden])');
ok('admin: a paused school is told so', /paused/.test(await sp.textContent('#statusT')) && await sp.isVisible('#status'));

ok('a11y: every field has a label', await sp.$$eval('#main input, #main select', (els) => els.every((e) => !!e.closest('label'))) && await op.$$eval('#main input', (els) => els.every((e) => !!e.closest('label') || !!e.getAttribute('aria-label'))));
ok('a11y: buttons at least 40 px tall', await sp.$$eval('#main button', (b) => b.filter((x) => x.offsetParent).every((x) => x.getBoundingClientRect().height >= 40)) && await op.$$eval('#main button', (b) => b.filter((x) => x.offsetParent).every((x) => x.getBoundingClientRect().height >= 40)));
await op.click('#out');
ok('owner: sign out forgets the secret', (await op.evaluate(() => sessionStorage.getItem('fm_owner_secret') || localStorage.getItem('fm_owner_secret'))) === null && await op.isVisible('#key'));
await sp.click('#out');
ok('admin: sign out forgets the key', (await sp.evaluate(() => sessionStorage.getItem('fm_school_key') || localStorage.getItem('fm_school_key'))) === null);

const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage(); watch(phone);
await phone.addInitScript((a) => { window.FMS_API = a; }, api);
await phone.goto(base + 'owner/'); await phone.fill('#key', owner); await phone.click('#sform button'); await phone.waitForSelector('#app:not([hidden])');
ok('phone: owner page has no sideways page scroll (tables scroll in their box)', await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const none = await (await browser.newContext()).newPage(); await none.goto(base + 'school/');
ok('no server: the school page says so', await none.isVisible('#noapi'));

ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
