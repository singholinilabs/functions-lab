import { V, VRE } from './studio-version.mjs';
// Version 4.28 checks: three sign-in doors on Home (Student, Teacher, School admin), only where a class server exists.
//   node tools/v3-tests/test_v428.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
async function open(store = {}, api = 'http://127.0.0.1:9911', viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(([a, x]) => { window.FMS_API = a; try { if (!sessionStorage.getItem('s')) { localStorage.clear(); Object.entries(x).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('s', '1'); } } catch (e) {} }, [api, store]);
  await p.route('http://127.0.0.1:9911/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"units":["y9t1"]}' }));
  await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 }); await p.waitForTimeout(1000);
  return { ctx, p };
}
let { ctx, p } = await open();
ok('page: version ' + V + '', VRE.test(await p.textContent('#homeScreen')));
ok('doors: three sign-in doors shown', await p.isVisible('#homeDoors') && (await p.$$eval('#homeDoors .hdoor b', (b) => b.map((x) => x.textContent).join())) === 'Student,Teacher,School admin');
ok('doors: Teacher and School admin go to their pages', (await p.getAttribute('#homeDoors a.hdoor:nth-of-type(1)', 'href')) === '../teach/' && (await p.getAttribute('#homeDoors a.hdoor:nth-of-type(2)', 'href')) === '../school/');
ok('doors: no owner door on the public Home', !(await p.$('#homeDoors a[href*="owner"]')));
ok('doors: at least 44 px tall', await p.$$eval('#homeDoors .hdoor', (d) => d.every((x) => x.getBoundingClientRect().height >= 44)));
await p.click('#homeDoors [data-home="signin"]');
const ready = await p.waitForFunction(() => { const d = document.querySelector('#storyLabs .lh-cls-box'); return d && d.open && document.activeElement && document.activeElement.name === 'school'; }, null, { timeout: 15000 }).then(() => true, () => false);
ok('student door: opens Lessons with the sign-in form open and the school code box ready to type', ready);
await ctx.close();
({ ctx, p } = await open({ fm_class: JSON.stringify({ token: 'st_x', school: 'HCS', ref: 'S2026001', name: 'Aroha K' }) }));
ok('student door: says who is signed in', /Signed in as Aroha K/.test(await p.textContent('#hdStu')));
await ctx.close();
({ ctx, p } = await open({}, ''));
ok('no class server: no sign-in doors', await p.isHidden('#homeDoors'));
await ctx.close();
({ ctx, p } = await open({}, 'http://127.0.0.1:9911', { width: 390, height: 844 }));
ok('phone: doors stack in one column', await p.$eval('#homeDoors .hdoor-row', (r) => getComputedStyle(r).gridTemplateColumns.split(' ').length === 1));
await ctx.close();
ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
