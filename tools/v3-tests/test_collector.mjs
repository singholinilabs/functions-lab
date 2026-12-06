// Collector security checks (5 Dec 2026): limits per network and in total, issue cap, admin key in a header, no error detail.
// Runs worker.js in Node with an in-memory SQLite database. (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import worker from '../collector/worker.js';
let pass = 0, fail = 0;
const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../collector/schema.sql', import.meta.url), 'utf8'));
  const stmt = (sql, args = []) => ({ sql, args, bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null, run: async () => { db.prepare(sql).run(...args); return { success: true, meta: {} }; },
    all: async () => ({ results: db.prepare(sql).all(...args) }) });
  const DB = { prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) db.prepare(s.sql).run(...s.args); } };
  return { db, env: { DB, ALLOW_ORIGINS: 'https://singholinilabs.github.io', ADMIN_KEY: 'correct-horse-battery', GITHUB_TOKEN: 'fake', GITHUB_REPO: 'o/r', ...extra } };
}
const issues = [], titles = [], bodies = [];
globalThis.fetch = async (u, o) => {
  if (String(u).startsWith('https://api.github.com/')) { issues.push(String(u)); try { titles.push(JSON.parse(o.body).title || ''); bodies.push(JSON.parse(o.body).body || ''); } catch {} return new Response(JSON.stringify({ number: issues.length }), { status: 201 }); }
  if (String(u).startsWith('https://ai.test/')) return new Response(JSON.stringify({ choices: [{ message: { content: 'try again' } }] }), { status: 200 });
  throw new Error('unexpected fetch ' + u);
};
const ORIGIN = 'https://singholinilabs.github.io';
async function call(env, path, { method = 'POST', body, ip = '1.2.3.4', origin = ORIGIN, auth } = {}) {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin; if (auth) headers.Authorization = auth;
  const pending = [];
  const r = await worker.fetch(new Request('https://c.test' + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending); return { status: r.status, headers: r.headers, j: await r.json().catch(() => null) };
}
const report = (n = 1, extra = {}) => ({ app: 'fms-studio', device: 'dev' + Math.random().toString(36).slice(2, 8), v: '4.30', events: Array.from({ length: n }, (_, i) => ({ t: 'x', s: 's', type: 'click', what: 'b' + i, ...extra })) });

// 1. Normal report still works; unknown origin refused and gets no Allow-Origin header.
{ const { env, db } = makeEnv();
  const r = await call(env, '/collect', { body: report(3) });
  ok('normal report stored', r.status === 200 && r.j.stored === 3);
  ok('no raw address stored', !JSON.stringify(db.prepare('SELECT * FROM limits').all()).includes('1.2.3.4'));
  const bad = await call(env, '/collect', { body: report(1), origin: 'https://evil.example' });
  ok('unknown origin refused', bad.status === 403 && !bad.headers.get('Access-Control-Allow-Origin'));
  const local = await call(env, '/collect', { body: report(1), origin: 'http://localhost:5173' });
  ok('localhost refused unless ALLOW_LOCAL', local.status === 403);
  const { env: env2 } = makeEnv({ ALLOW_LOCAL: '1' });
  ok('localhost allowed with ALLOW_LOCAL=1', (await call(env2, '/collect', { body: report(1), origin: 'http://localhost:5173' })).status === 200); }

// 2. Per-network limit on /collect, other networks unaffected.
{ const { env } = makeEnv({ COLLECT_PER_NET_PER_HOUR: '5' });
  for (let i = 0; i < 5; i++) await call(env, '/collect', { body: report(1) });
  const r = await call(env, '/collect', { body: report(1) });
  ok('6th report from one network gets 429', r.status === 429 && r.headers.get('Retry-After'));
  ok('another network still accepted', (await call(env, '/collect', { body: report(1), ip: '5.6.7.8' })).status === 200); }

// 3. Daily row cap across all networks.
{ const { env, db } = makeEnv({ ROWS_PER_DAY: '10' });
  ok('8 rows fit', (await call(env, '/collect', { body: report(8), ip: '9.9.9.1' })).status === 200);
  ok('3 more rows refused (would pass 10)', (await call(env, '/collect', { body: report(3), ip: '9.9.9.2' })).status === 429);
  ok('refused rows not stored', db.prepare('SELECT COUNT(*) n FROM events').get().n === 8); }

// 4. New GitHub issues capped per hour; bug rows still kept.
{ issues.length = 0; const { env, db } = makeEnv({ ISSUES_PER_HOUR: '3' });
  for (let i = 0; i < 6; i++) await call(env, '/collect', { body: { app: 'fms-studio', device: 'd1', v: '4.30', events: [{ type: 'error', fp: 'fp' + i, what: 'boom ' + i }] }, ip: '7.7.7.' + i });
  ok('only 3 issues opened for 6 new bugs', issues.filter((u) => u.endsWith('/issues')).length === 3);
  ok('all 6 bug rows kept', db.prepare('SELECT COUNT(*) n FROM bugs').get().n === 6); }

// 4b. Review 5 Dec: many new bugs sent at once still open at most the cap, and titles keep no links or markup.
{ issues.length = 0; titles.length = 0; const { env } = makeEnv({ ISSUES_PER_HOUR: '3' });
  await Promise.all(Array.from({ length: 12 }, (_, i) => call(env, '/collect', { body: { app: 'fms-studio', device: 'p' + i, v: '4.42', events: [{ type: 'error', fp: 'par' + i, what: 'Spam <b>now</b> visit https://evil.example/x and www.bad.test ' + i }] }, ip: '8.8.8.' + i })));
  ok('12 new bugs at once open at most 3 issues (got ' + issues.filter((u) => u.endsWith('/issues')).length + ')', issues.filter((u) => u.endsWith('/issues')).length <= 3);
  ok('issue titles have no links or markup: ' + titles[0], titles.length > 0 && titles.every((t) => !/https?:|www\.|[<>]/.test(t))); }

// 5. /ask: changing the device code no longer escapes the limit.
{ const { env } = makeEnv({ AI_URL: 'https://ai.test/v1', AI_KEY: 'k', ASK_PER_NET_PER_DAY: '3', ASK_PER_DAY: '5' });
  const codes = []; for (let i = 0; i < 4; i++) codes.push((await call(env, '/ask', { body: { question: 'help', device: 'new' + i } })).status);
  ok('per-network ask limit holds across new device codes', codes.join() === '200,200,200,429');
  const more = []; for (let i = 0; i < 3; i++) more.push((await call(env, '/ask', { body: { question: 'help', device: 'x' + i }, ip: '8.8.8.' + i })).status);
  ok('global daily ask cap holds across networks', more.join() === '200,200,429'); }

// 6. Admin key: header only, wrong tries lock out, query key refused.
{ const { env } = makeEnv();
  ok('key in address refused', (await call(env, '/stats?key=correct-horse-battery', { method: 'GET' })).status === 400);
  ok('no header gives 401', (await call(env, '/stats', { method: 'GET' })).status === 401);
  ok('right header works', (await call(env, '/stats', { method: 'GET', auth: 'Bearer correct-horse-battery' })).status === 200);
  for (let i = 0; i < 9; i++) await call(env, '/stats', { method: 'GET', auth: 'Bearer wrong' + i, ip: '6.6.6.6' });
  ok('10th wrong try still 401', (await call(env, '/stats', { method: 'GET', auth: 'Bearer wrong', ip: '6.6.6.6' })).status === 401);
  ok('then locked out, even with the right key', (await call(env, '/stats', { method: 'GET', auth: 'Bearer correct-horse-battery', ip: '6.6.6.6' })).status === 429);
  ok('other network not locked', (await call(env, '/stats', { method: 'GET', auth: 'Bearer correct-horse-battery', ip: '6.6.6.7' })).status === 200);
  const f = await call(env, '/forget?device=abcdef12&dry=1', { auth: 'Bearer correct-horse-battery' });
  ok('forget dry run works with header', f.status === 200 && f.j.deleted === false); }

// 7. Server errors give no detail text.
{ const { env } = makeEnv(); env.DB = { prepare: () => { throw new Error('secret table name xyz'); } };
  const r = await call(env, '/collect', { body: report(1) }); const realErr = console.error;
  ok('500 without detail', r.status === 500 && !JSON.stringify(r.j).includes('xyz')); console.error = realErr; }

// 8. Prune clears old limit rows.
{ const { env, db } = makeEnv(); db.prepare("INSERT INTO limits (k, w, n) VALUES ('c:old', '2020-01-01T00', 5)").run();
  const p = []; await worker.scheduled({}, env, { waitUntil: (x) => p.push(x) }); await Promise.all(p);
  ok('prune removes old limit rows', db.prepare('SELECT COUNT(*) n FROM limits').get().n === 0); }

// 9. Review M6 and M7: issue text cannot carry live mentions or links outside code blocks; an oversized event keeps valid JSON.
{ const { env } = makeEnv(); const before = bodies.length;
  await call(env, '/collect', { body: { app: 'fms-studio', device: 'm6dev', v: '@owner see https://evil.example', events: [{ type: 'error', fp: 'm6code', what: 'x', where: 'a`\n@owner [click](https://evil.example)' }] }, ip: '9.9.9.1' });
  const b = bodies.slice(before).join('\n'); const outside = b.split(/```text[\s\S]*?```/).join('');
  ok('M6 issue opened', bodies.length === before + 1);
  ok('M6 no mention or link outside code blocks', !/@owner|evil\.example/.test(outside));
  ok('M6 bad version text replaced', b.includes('version unknown'));
  await call(env, '/collect', { body: { app: 'fms-studio', device: 'm6dev2', v: '4.47', events: [{ type: 'error', fp: '@owner', what: 'x' }] }, ip: '9.9.9.2' });
  ok('M6 odd bug code opens no issue', bodies.length === before + 1);
  const big = await call(env, '/collect', { body: { app: 'fms-studio', device: 'm7dev', v: '4.47', events: [{ type: 'speed', fps: 30, note: 'y'.repeat(3000) }] }, ip: '9.9.9.3' });
  ok('M7 oversized event stored', big.status < 300);
  const st = await call(env, '/stats', { method: 'GET', auth: 'Bearer correct-horse-battery', ip: '9.9.9.4' });
  ok('M7 stats still work', st.status === 200);
  const ex = await worker.fetch(new Request('https://c.test/export', { headers: { Authorization: 'Bearer correct-horse-battery', 'CF-Connecting-IP': '9.9.9.5' } }), env, { waitUntil() {} });
  const lines = (await ex.text()).trim().split('\n'); const cut = lines.map(l => JSON.parse(l)).find(x => x.device === 'm7dev');
  ok('M7 export works and marks the cut event', ex.status === 200 && cut && cut.data.cut === true && cut.data.fps === 30); }

console.log(`collector: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
