// Story dashboards (5 Dec 2026): owner business page, school benefit story, teacher class story, against a REAL local
// class server loaded with DEMO data. Set-up: fresh local database, schema-v2.sql, then seed-demo.sql from
// scripts/make-demo.mjs, wrangler dev on 8799 allowing http://127.0.0.1:8795.
//   node tools/v3-tests/test_dashboards.mjs <demo-logins.csv> [http://127.0.0.1:8795/functions-lab/] [http://127.0.0.1:8799]
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const csv = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const base = process.argv[3] || 'http://127.0.0.1:8795/functions-lab/', api = process.argv[4] || 'http://127.0.0.1:8799';
const owner = process.env.OWNER_SECRET || 'local-test-owner-secret';
const ak = csv.find((r) => r[0] === 'school_admin' && r[1] === 'DEMOHV')[3], tk = csv.find((r) => r[0] === 'teacher' && r[1] === 'DEMOHV')[3];
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('securitypolicyviolation', () => {}); };
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
await ctx.addInitScript((a) => { window.FMS_API = a; document.addEventListener('securitypolicyviolation', (e) => console.error('CSP ' + e.violatedDirective)); }, api);
const waitTxt = (p, sel, re, ms = 10000) => p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], { timeout: ms }).then(() => true, () => false);

// ---------- owner ----------
const op = await ctx.newPage(); watch(op);
await op.goto(base + 'owner/', { waitUntil: 'load' }); await op.fill('#key', owner); await op.click('#sform button');
ok('owner: business headline names schools, students and money', await waitTxt(op, '#bhead', /5 active schools, 300 students, about NZ\$[0-9,.]+ a month/), await op.textContent('#bhead'));
ok('owner: 8 money and usage tiles', (await op.locator('#btiles .tile').count()) === 8);
ok('owner: demo schools are marked DEMO', (await op.locator('#blist .demo').count()) === 5);
ok('owner: 30-day chart has 30 bars and a table view', (await op.locator('#bchart g[role=listitem]').count()) === 30 && (await op.locator('#bchart details tr').count()) === 30);
ok('owner: device chart drawn', (await op.locator('#dchart g[role=listitem]').count()) >= 2);
const rev0 = await op.textContent('#btiles .tile:nth-child(5) b');
await op.fill('[data-price="9004"]', '15'); await op.selectOption('[data-plan="9004"]', 'standard'); await op.click('[data-save="9004"]');
ok('owner: plan and price save and revenue changes', await waitTxt(op, '#bmsg', /DEMOPN plan saved/) && await op.waitForFunction((r) => document.querySelector('#btiles .tile:nth-child(5) b').textContent !== r, rev0, { timeout: 5000 }).then(() => true, () => false));
await op.fill('#citem', 'Test cost'); await op.fill('#ccost', '12.50'); await op.click('#cform button');
ok('owner: a cost is added and listed', await waitTxt(op, '#cmsg', /Cost saved/) && await waitTxt(op, '#clist', /Test cost.*NZ\$12\.50/));
await op.locator('#clist [data-del="Test cost"]').click();
ok('owner: a cost is removed', await waitTxt(op, '#cmsg', /Cost removed/) && await op.waitForFunction(() => !/Test cost/.test(document.querySelector('#clist').textContent), null, { timeout: 5000 }).then(() => true, () => false));
await op.locator('#bchart g[role=listitem]').last().focus();
ok('owner: keyboard focus on a bar shows its value', await op.isVisible('#bchart .tip') && /chapters/.test(await op.textContent('#bchart .tip')));

// ---------- school admin ----------
const sp = await ctx.newPage(); watch(sp);
await sp.goto(base + 'school/', { waitUntil: 'load' }); await sp.fill('#key', ak); await sp.click('#sform button');
ok('school: benefit headline with chapters and students', await waitTxt(sp, '#bhead', /chapters finished by \d+ of your 60 students/), await sp.textContent('#bhead'));
ok('school: three story points', (await sp.locator('#bpoints li').count()) === 3);
ok('school: 8-week chart and units table', (await sp.locator('#bchart g[role=listitem]').count()) === 8 && (await sp.locator('#bunits tbody tr').count()) >= 2);
ok('school: no student names on the story', !/Aroha|Mia|Tama/.test(await sp.textContent('#bH ~ *, section[aria-labelledby=bH]')));

// ---------- teacher ----------
const tp = await ctx.newPage(); watch(tp);
await tp.goto(base + 'teach/', { waitUntil: 'load' }); await tp.fill('#key', tk); await tp.click('#sform button');
await tp.waitForSelector('#clist [data-cid]', { timeout: 10000 }); await tp.click('#clist [data-cid]');
ok('teacher: class story headline', await waitTxt(tp, '#chead', /(Going well|Mixed|Needs a look): \d+ of 30 students are moving/), await tp.textContent('#chead'));
const counts = await tp.$$eval('#ctiles .tile b', (b) => b.slice(0, 5).map((x) => Number(x.textContent)));
ok('teacher: the five states add up to 30', counts.reduce((a, b) => a + b, 0) === 30, JSON.stringify(counts));
ok('teacher: states have a label, not colour alone', (await tp.locator('#ctiles .st').count()) === 5 && /Stuck/.test(await tp.textContent('#ctiles')));
ok('teacher: weekly chart with 6 bars', (await tp.locator('#cchart g[role=listitem]').count()) === 6);
ok('teacher: focus goes to the class story heading', await tp.evaluate(() => document.activeElement?.id === 'csH'));

// ---------- phone width ----------
await op.setViewportSize({ width: 380, height: 800 }); await op.waitForTimeout(300);
ok('phone: owner page does not scroll sideways', await op.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
await op.emulateMedia({ forcedColors: 'active' });
ok('no page errors or CSP blocks', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
