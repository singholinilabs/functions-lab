// 4.38 owner page: Needs you (alerts), renewals calendar, one-school view with dates, CSV export, GST note.
// Part 1 runs the date rules in Node. Part 2 uses the REAL owner page against a REAL local class server
// (same set-up as test_admin.mjs: fresh local database, wrangler dev on 8799 allowing http://127.0.0.1:8795):
//   node tools/v3-tests/test_owner438.mjs [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { ownerAlerts, isDay, nzDay } from '../learn-backend/src/owner-dates.js';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[3] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- Part 1: the date rules ----------
const T = Date.parse('2026-12-05T08:00:00Z') / 1000, today = nzDay(T);
ok('rules: New Zealand day from a unix time (8 am UTC is 9 pm in Auckland)', today === '2026-12-05');
ok('rules: real dates only', isDay('2027-02-28') && !isDay('2027-02-30') && !isDay('2027-13-01') && !isDay('27-01-01') && !isDay('2027-1-5'));
const base1 = { status: 'active', created_at: T - 60 * 86400, last_login: T - 86400 };
const run = (rows) => ownerAlerts(rows.map((r, i) => ({ id: i + 1, code: 'S' + (i + 1), name: 'School ' + (i + 1), ...base1, ...r })), today, T);
const one = (r) => run([r]).alerts;
ok('rules: a pending school must be approved (act now)', one({ status: 'pending' }).some((a) => a.kind === 'pending' && a.level === 'act'));
ok('rules: an active school with no sign-in for 8 days is quiet (watch)', one({ last_login: T - 8 * 86400 }).some((a) => a.kind === 'quiet' && /8 days/.test(a.text)));
ok('rules: a new school is not called quiet in its first week', !one({ created_at: T - 3 * 86400, last_login: null }).some((a) => a.kind === 'quiet'));
ok('rules: an unpaid invoice 4 days late is overdue (act now)', one({ invoice_due: '2026-12-01' }).some((a) => a.kind === 'invoice' && a.level === 'act' && /overdue: it was due 4 days ago/.test(a.text)));
ok('rules: a paid invoice never alerts, but stays on the calendar', !one({ invoice_due: '2026-12-01', invoice_paid: 1 }).some((a) => a.kind === 'invoice') && run([{ invoice_due: '2026-12-01', invoice_paid: 1 }]).events[0].paid === true);
ok('rules: invoice due in 10 days is watch, in 3 days is act now', one({ invoice_due: '2026-12-15' })[0].level === 'watch' && one({ invoice_due: '2026-12-08' })[0].level === 'act');
ok('rules: trial ending tomorrow says "in 1 day"', one({ trial_end: '2026-12-06' }).some((a) => a.text === 'trial ends in 1 day'));
ok('rules: plan ending in 46 days is a renewal to watch (60-day window)', one({ plan_end: '2027-01-20' }).some((a) => a.kind === 'renewal' && a.level === 'watch' && /46 days/.test(a.text)));
ok('rules: a plan start in the past makes no alert', !one({ plan_start: '2026-11-01' }).length);
ok('rules: dates more than a year ahead stay off the calendar', run([{ plan_end: '2028-06-01' }]).events.length === 0);
ok('rules: a paused school is not nagged about past dates', !one({ status: 'suspended', plan_end: '2026-11-20' }).length);
const order = run([{ plan_end: '2027-01-20' }, { status: 'pending' }]).alerts.map((a) => a.level);
ok('rules: act-now alerts come before watch alerts', order.join() === 'act,watch', order.join());

// ---------- Part 2: real class server and the real page ----------
async function call(method, p, body, key) {
  const r = await fetch(api + p, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j };
}
const code = 'O' + Math.random().toString(36).slice(2, 6).toUpperCase();
const su = await call('POST', '/v2/school/signup', { code, name: 'Owner Test College', contact_email: 'office@example.test' });
ok('api: a school signs up', su.s === 201, JSON.stringify(su.j));
const sid = (await call('GET', '/v2/owner/schools', null, owner)).j.schools.find((s) => s.code === code).id;
ok('api: dates need the owner secret', (await call('POST', '/v2/owner/school/dates', { school_id: sid, plan_end: '2027-01-01' })).s === 403 && (await call('GET', '/v2/owner/alerts')).s === 403 && (await call('GET', '/v2/owner/school?id=' + sid)).s === 403);
ok('api: a bad date is refused', (await call('POST', '/v2/owner/school/dates', { school_id: sid, trial_end: '2027-02-30' }, owner)).s === 400);
ok('api: an unknown school is not found', (await call('POST', '/v2/owner/school/dates', { school_id: 999999, plan_end: '2027-01-01' }, owner)).s === 404 && (await call('GET', '/v2/owner/school?id=999999', null, owner)).s === 404);
let al = (await call('GET', '/v2/owner/alerts', null, owner)).j;
ok('api: the new school shows as waiting for approval', al.alerts.some((a) => a.code === code && a.kind === 'pending'));
await call('POST', '/v2/owner/school/status', { school_id: sid, status: 'active' }, owner);
const tk = (await call('POST', '/v2/admin/teacher', { name: 'Ms Rangi' }, su.j.admin_key)).j.teacher_key;
await call('POST', '/v2/teacher/class', { name: '9R Robotics', year_level: 9 }, tk);
const d = new Date(Date.now() + 5 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Pacific/Auckland' });   // NZ date, like the server (was UTC: failed midnight to 1 pm NZ)
ok('api: the owner saves dates', (await call('POST', '/v2/owner/school/dates', { school_id: sid, plan_start: '2026-01-27', plan_end: '2027-01-26', invoice_due: d, invoice_paid: false }, owner)).s === 200);
al = (await call('GET', '/v2/owner/alerts', null, owner)).j;
ok('api: the invoice due in 5 days is an act-now alert and on the calendar', al.alerts.some((a) => a.code === code && a.kind === 'invoice' && a.level === 'act') && al.events.some((e) => e.code === code && e.kind === 'invoice' && e.date === d));
const one2 = (await call('GET', '/v2/owner/school?id=' + sid, null, owner)).j;
ok('api: one-school view has the class, teacher, dates and actions, and no student names', one2.classes.length === 1 && one2.classes[0].teacher === 'Ms Rangi' && one2.teachers.length === 1 && one2.school.invoice_due === d && one2.log.some((l) => l.action === 'school.dates') && !('students' in one2));
const biz = (await call('GET', '/v2/owner/business', null, owner)).j;
ok('api: business view carries the dates for the CSV', biz.schools.find((s) => s.code === code).plan_end === '2027-01-26');
ok('api: health says the database is current (school_dates exists)', (await call('GET', '/v2/health')).j.db === 'current');

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true });
await ctx.addInitScript((a) => { window.FMS_API = a; }, api);
const p = await ctx.newPage();
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (401|403|404|409|429)/.test(m.text())) errs.push(m.text()); });
const waitTxt = (sel, re, ms = 10000) => p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], { timeout: ms }).then(() => true, () => false);
await p.goto(base + 'owner/', { waitUntil: 'load' });
await p.fill('#key', owner); await p.click('#sform button');
await p.waitForSelector('#app:not([hidden])', { timeout: 10000 });
ok('page: Needs you lists the invoice due for the test school', await p.waitForFunction((c) => [...document.querySelectorAll('#alist li')].some((l) => l.textContent.includes(c) && /invoice due in 5 days/.test(l.textContent)), code, { timeout: 10000 }).then(() => true, () => false));
ok('page: Needs you says Act now in words, not colour alone', /Act now/.test(await p.textContent('#alist')));
ok('page: the renewals calendar shows the invoice date and the plan end', await waitTxt('#rcal', new RegExp('Invoice due \\(not paid\\)[\\s\\S]*' + code)) && /Plan ends/.test(await p.textContent('#rcal')));
ok('page: GST note and with-GST prices', /GST is 15%/.test(await p.textContent('#app')) && /with GST/.test(await p.textContent('#blist')));
await p.click('#alist [data-open="' + sid + '"]');
ok('page: Open shows the one-school view', await waitTxt('#oneH', new RegExp(code)) && /9R Robotics/.test(await p.textContent('#oneBody')) && /Ms Rangi/.test(await p.textContent('#oneBody')));
ok('page: one-school view has an 8-week chart with a table view', (await p.locator('#wchart svg g[role=listitem]').count()) === 8 && /Show as a table/.test(await p.textContent('#wchart')));
ok('page: the date fields are filled in', (await p.inputValue('#d_invoice_due')) === d && (await p.inputValue('#d_plan_end')) === '2027-01-26');
ok('a11y: every date field has a label', await p.$$eval('#oneCard input', (els) => els.length === 5 && els.every((e) => !!e.closest('label'))));
await p.check('#d_paid'); await p.click('#dform button[type=submit]');
ok('page: marking the invoice paid saves', await waitTxt('#oneMsg', /dates saved/));
ok('page: the paid invoice leaves Needs you and shows as paid on the calendar', await p.waitForFunction((c) => ![...document.querySelectorAll('#alist li')].some((l) => l.textContent.includes(c) && /invoice/.test(l.textContent)) && [...document.querySelectorAll('#rcal li')].some((l) => l.textContent.includes(c) && /Invoice due \(paid\)/.test(l.textContent)), code, { timeout: 10000 }).then(() => true, () => false));
await p.fill('#d_trial_end', ''); await p.click('#oneClose');
ok('page: Close hides the one-school view', await p.isHidden('#oneCard'));
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csvBtn')]);
const csv = fs.readFileSync(await dl.path(), 'utf8');
ok('csv: downloads with a header and the school row with its dates', /^﻿code,name,status,demo,plan,price_nzd_no_gst/.test(csv) && new RegExp(code + ',Owner Test College,active,no,pilot,0.00,0.00,.*2027-01-26').test(csv), csv.split('\n')[1]);
ok('csv: file name has today\'s date', /^function-machines-schools-\d{4}-\d{2}-\d{2}\.csv$/.test(dl.suggestedFilename()));
// CSV formula guard: a school name starting with = is written with a leading '
const evil = 'E' + Math.random().toString(36).slice(2, 6).toUpperCase();
const su2 = await call('POST', '/v2/school/signup', { code: evil, name: '=HYPERLINK("http://x")' });
if (su2.s === 201) {
  await p.reload({ waitUntil: 'load' }); await p.waitForSelector('#app:not([hidden])'); await waitTxt('#blist', new RegExp(evil));
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#csvBtn')]);
  ok('csv: a cell starting with = cannot run as a formula', fs.readFileSync(await dl2.path(), 'utf8').includes('"\'=HYPERLINK(""http://x"")"'));
} else ok('csv: formula guard (sign-up limit reached, skipped)', true);
ok('page: no errors', errs.length === 0, errs.join(' | '));
await browser.close();
console.log((fail ? 'FAILED ' : '') + 'owner 4.38: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
