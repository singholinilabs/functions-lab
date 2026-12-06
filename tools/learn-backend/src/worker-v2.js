// Function Machines v2 API: multi-school. Cloudflare Worker + D1. Schema: schema-v2.sql.
// Levels: owner (ADMIN_SECRET) > school admin (ak_ key) > teacher (tk_ key) > student (session token st_).
// Keys and PINs are never stored, only hashes. No student emails. All routes live under /v2/.
const ITER = 100000;                       // PBKDF2 iterations (Workers WebCrypto maximum, confirmed by running it)
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const SESSION_SECS = 14 * 86400, MAX_ADD = 10, MAX_TERMS = 16;           // MAX_ADD: each new student costs one PBKDF2 hash (review 4 Dec, finding 2)
// Sign-in attempt rules (review finding 3, second review 5 Dec): every attempt on a school code + ID is counted BEFORE the
// PIN is hashed, in one atomic statement, so parallel requests cannot slip past. 5 attempts from one network per 15 min,
// 20 from anywhere per hour. Unknown IDs are counted the same way, so 'locked' does not reveal which IDs exist.
// A good login, a teacher unlock or a teacher PIN reset clears the counts.
const TRY_PER_NET = 5, TRY_NET_SECS = 900, TRY_ALL = 20, TRY_ALL_SECS = 3600, GOODNET_SECS = 86400;
// Rate limits (review finding 1): a whole school shares one public IP, so per-IP limits are high and the tighter limits are per school.
const LIM = { loginIp: [300, 600], schoolFails: [600, 600], teacherHash: [100, 3600], eventAnon: [120, 60], joinIp: [60, 3600], joinClass: [40, 3600], eventIp: [1200, 60], eventStudent: [60, 60], progressStudent: [120, 3600], submitStudent: [30, 3600] };
// 6 Dec review M1, M2: progress rows per student, and wrong PINs in a row before the account waits for the teacher.
const PROGRESS_CAP = 3000, PIN_LOCK_FAILS = 10, LOCKED_TILL_TEACHER = 4102444800;
const RE = { school: /^[A-Z0-9]{3,12}$/, ref: /^[A-Za-z0-9._-]{3,32}$/, pin: /^[0-9]{4,8}$/, joinPin: /^[0-9]{6,8}$/, unit: /^y[0-9]{1,2}t[0-9]$/,
  mission: /^m[0-9]{1,2}$/, step: /^(\*|[a-z0-9_-]{1,24})$/, event: /^[a-z0-9_.-]{2,40}$/, join: /^[A-Z0-9]{4,12}$/ };

const enc = new TextEncoder();
const toHex = u8 => [...u8].map(x => x.toString(16).padStart(2, '0')).join('');
const fromHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const hex = n => toHex(rand(n));
const now = () => Math.floor(Date.now() / 1000);
async function sha(s) { return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))); }
async function pinHash(pin, saltHex) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return toHex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITER }, k, 256)));
}
function safeEq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const bearer = r => { const h = r.headers.get('Authorization') || ''; return h.startsWith('Bearer ') ? h.slice(7).trim() : ''; };
function code(n) {                       // review 5 Dec: ALPHA has 31 letters, so take only bytes below 248 (8 x 31): no bias, never 'undefined'
  let s = ''; while (s.length < n) for (const x of rand(n)) if (x < 248 && s.length < n) s += ALPHA[x % 31];
  return s;
}
function newPin() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); }
class TooBig extends Error {}
// Review 5 Dec: the body is read in pieces and refused past 80 KB, so a request without Content-Length (chunked) cannot make us read it all.
async function readText(req, max) {
  if (!req.body) return '';
  const rd = req.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.byteLength; if (n > max) { try { await rd.cancel(); } catch {} throw new TooBig(); } parts.push(value); }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.byteLength; } return new TextDecoder().decode(all);
}
async function readBody(req) { if (Number(req.headers.get('Content-Length') || 0) > 80000) throw new TooBig(); const t = await readText(req, 80000); if (t.length > 20000) throw new TooBig(); try { return JSON.parse(t || '{}'); } catch { return {}; } }
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

// Fixed-window counter in ONE statement, so a burst cannot slip past between a read and a write. true = allowed.
async function limit(env, bucket, max, windowSecs) {
  const t = now(), row = await env.DB.prepare(`INSERT INTO rate_limits(bucket,window_start,count) VALUES(?1,?2,1)
    ON CONFLICT(bucket) DO UPDATE SET count = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE count + 1 END,
      window_start = CASE WHEN ?2 - window_start >= ?3 THEN ?2 ELSE window_start END RETURNING count`).bind(bucket, t, windowSecs).first();
  return row.count <= max;
}
async function peek(env, bucket, windowSecs) {                 // { count, left } without adding one
  const row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE bucket=?').bind(bucket).first();
  return row && now() - row.window_start < windowSecs ? { count: row.count, left: windowSecs - (now() - row.window_start) } : { count: 0, left: 0 };
}
// Range delete uses the primary-key index (LIKE would scan the whole table). ';' sorts right after ':'.
const dropPrefix = (env, p) => env.DB.prepare('DELETE FROM rate_limits WHERE bucket >= ? AND bucket < ?').bind(p + ':', p + ';');
const clearTries = (env, sc, ref) => [dropPrefix(env, `try:${sc}:${ref}`), env.DB.prepare('DELETE FROM rate_limits WHERE bucket=?').bind(`tryall:${sc}:${ref}`)];
const str = (re, v) => typeof v === 'string' && re.test(v);     // arrays would pass re.test after String(), so check the type
const lim = (env, bucket, [max, secs]) => limit(env, bucket, max, secs);
const audit = (env, school, type, actor, action, target) =>
  env.DB.prepare('INSERT INTO audit_log(at,school_id,actor_type,actor_id,action,target) VALUES(?,?,?,?,?,?)').bind(now(), school ?? null, type, actor ?? null, action, target ?? null).run();
// IPv6 users often get a whole /64 block, so treat the block as one network.
const ipKey = async req => { const ip = req.headers.get('CF-Connecting-IP') || 'local'; return (await sha(ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip)).slice(0, 16); };

export default {
  async scheduled(event, env) {                               // daily clean-up (cron in wrangler-v2.toml); longest window is 1 day
    await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now() - 2 * 86400).run();
  },
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
    // Review finding 5: no Allow-Origin at all for unknown origins ('null' would match sandboxed and file pages).
    const cors = { ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Vary': 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const key = req.method + ' ' + url.pathname;
      const route = ROUTES[key];
      if (!route) return out({ error: 'not_found' }, 404);
      return await route(req, env, out, url);
    } catch (e) { return e instanceof TooBig ? out({ error: 'too_large' }, 413) : out({ error: 'server_error' }, 500); }
  }
};

// ---------- auth ----------
async function asOwner(req, env) { return !!env.ADMIN_SECRET && safeEq(await sha(bearer(req)), await sha(env.ADMIN_SECRET)); }
// The owner secret is a passphrase a person chose, so failed owner sign-ins are limited: 10 per network per hour (security pass 5 Dec).
// Review 5 Dec: a try is counted BEFORE the secret is compared (one atomic step), so many requests sent at once cannot all
// get through; a right secret gives its try back. There is also a cap for all networks together (100 an hour).
async function ownerGate(req, env, out) {
  const ip = await ipKey(req), bucket = 'owner-fail:' + ip, all = 'owner-fail-all';
  // 6 Dec review M3: a network where the owner signed in during the last 30 days skips the cap for all networks, so a
  // flood from elsewhere cannot lock the real owner out. Its own 10-an-hour limit still applies.
  const trusted = (await peek(env, 'owner-good:' + ip, 30 * 86400)).count > 0;
  const mine = await limit(env, bucket, 10, 3600), total = trusted || await limit(env, all, 100, 3600);
  const right = mine && total && await asOwner(req, env);
  if (right || !mine || !total) await env.DB.batch([bucket, ...(trusted ? [] : [all])].map(b => env.DB.prepare('UPDATE rate_limits SET count = MAX(count - 1, 0) WHERE bucket=?').bind(b)));
  if (right) { await env.DB.prepare(`INSERT INTO rate_limits(bucket,window_start,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET window_start=excluded.window_start, count=1`).bind('owner-good:' + ip, now()).run(); return null; }
  return !mine || !total ? out({ error: 'slow_down' }, 429) : out({ error: 'forbidden' }, 403);
}
async function asSchoolAdmin(req, env) {
  const k = bearer(req); if (!k.startsWith('ak_')) return null;
  return await env.DB.prepare('SELECT * FROM schools WHERE admin_hash=?').bind(await sha(k)).first();
}
async function asTeacher(req, env) {
  const k = bearer(req); if (!k.startsWith('tk_')) return null;
  const t = await env.DB.prepare(`SELECT t.id, t.name, t.school_id, t.last_seen, s.status AS school_status FROM teachers t JOIN schools s ON s.id=t.school_id WHERE t.key_hash=? AND t.active=1`).bind(await sha(k)).first();
  // Review finding 4: awaited, and written at most once every 10 minutes.
  if (t && t.school_status === 'active' && now() - (t.last_seen || 0) >= 600) await env.DB.prepare('UPDATE teachers SET last_seen=? WHERE id=?').bind(now(), t.id).run();
  return t && t.school_status === 'active' ? t : null;
}
async function asStudent(req, env) {
  const k = bearer(req); if (!k.startsWith('st_')) return null;
  return await env.DB.prepare(`SELECT st.id, st.school_id FROM sessions se JOIN students st ON st.id=se.student_id JOIN schools s ON s.id=st.school_id
    WHERE se.token_hash=? AND se.expires_at>? AND st.active=1 AND s.status='active'`).bind(await sha(k), now()).first();
}

// a student in one of this teacher's classes (approved), with the school code for the attempt counters
const myStudent = (env, t, sid) => env.DB.prepare(`SELECT st.student_ref, s.code FROM class_students cs JOIN classes c ON c.id=cs.class_id
  JOIN students st ON st.id=cs.student_id JOIN schools s ON s.id=st.school_id WHERE cs.student_id=? AND c.teacher_id=? AND cs.status='approved'`).bind(sid, t.id).first();

import { DATE_KEYS, isDay, nzDay, ownerAlerts } from './owner-dates.js';

// 6 Dec review M1: a student only saves work for a term that a teacher opened for one of their classes.
const termOpen = async (env, sid, unit) => !!(await env.DB.prepare(`SELECT 1 AS x FROM class_terms ct JOIN class_students cs ON cs.class_id=ct.class_id
  WHERE cs.student_id=? AND cs.status='approved' AND ct.unit=? AND ct.is_open=1 LIMIT 1`).bind(sid, unit).first());
// 6 Dec review M2: self-join PINs refuse all one digit (111111) and runs up or down (123456, 987654).
const easyPin = (p) => /^(\d)\1+$/.test(p) || [1, -1].some((d) => [...p].every((c, i) => i === 0 || +c === (+p[i - 1] + d + 10) % 10));

// 4.42 a class and everything that hangs off it: memberships and term settings. Student accounts, their PINs and their
// chapters stay (a student can be in another class, and the school decides about deleting a student separately).
async function deleteClass(env, cid, schoolId) {
  await env.DB.batch([
    // 6 Dec review L1: students left in no class at all are signed out (account, PIN and chapters stay)
    env.DB.prepare(`DELETE FROM sessions WHERE student_id IN (SELECT student_id FROM class_students WHERE class_id=?1 AND school_id=?2)
      AND NOT EXISTS (SELECT 1 FROM class_students o WHERE o.student_id=sessions.student_id AND o.status='approved' AND o.class_id<>?1)`).bind(cid, schoolId),
    env.DB.prepare('DELETE FROM class_terms WHERE class_id=? AND school_id=?').bind(cid, schoolId),
    env.DB.prepare('DELETE FROM class_students WHERE class_id=? AND school_id=?').bind(cid, schoolId),
    env.DB.prepare('DELETE FROM classes WHERE id=? AND school_id=?').bind(cid, schoolId)]);
}


// ---------- routes ----------
// Bump when the routes or the database change, so the owner page and the Studio can tell an old deploy from a new one.
const API_VERSION = '2026-12-06.5';
const ROUTES = {
  // public: is the server up, and is its database the current shape? (the newest tables answer). No data is returned.
  async 'GET /v2/health'(req, env, out) {
    let db = 'current';
    try { await env.DB.prepare('SELECT 1 FROM school_dates LIMIT 1').first(); await env.DB.prepare('SELECT 1 FROM school_plans LIMIT 1').first(); await env.DB.prepare('SELECT 1 FROM class_terms LIMIT 1').first(); const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('students') WHERE name='locked_until'").first(); if (!c || !c.n) db = 'old'; }
    catch { db = 'old'; }
    return out({ ok: true, api: 'v2', version: API_VERSION, db });
  },
  // public: a school registers and waits for the owner to approve
  async 'POST /v2/school/signup'(req, env, out) {
    if (!(await limit(env, 'signup:' + await ipKey(req), 3, 86400))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), c = String(b.code || '').toUpperCase().trim(), name = clean(b.name, 80), email = clean(b.contact_email, 120);
    if (!RE.school.test(c) || !name) return out({ error: 'bad_input' }, 400);
    if (c.startsWith('DEMO')) return out({ error: 'code_reserved' }, 409);   // review 5 Dec: the demo action deletes every DEMO% school
    const adminKey = 'ak_' + hex(24);
    try {
      await env.DB.prepare('INSERT INTO schools(code,name,status,admin_hash,contact_email,created_at) VALUES(?,?,?,?,?,?)').bind(c, name, 'pending', await sha(adminKey), email || null, now()).run();
    } catch { return out({ error: 'code_taken' }, 409); }
    await audit(env, null, 'system', null, 'school.signup', 'code:' + c);
    return out({ school_code: c, admin_key: adminKey, status: 'pending', note: 'Save this key now. It is shown once. Your school is active after the owner approves it.' }, 201);
  },

  // owner
  // Demo logins (5 Dec, his 17:07 ask). Owner only. For DEMO schools only (code starts with DEMO), makes NEW admin and
  // teacher keys, saves only their hashes, and returns the keys to the owner once. The demo data itself is loaded by the
  // Deploy servers action, which never prints keys (the repo and its logs are public). Older demo keys stop working.
  async 'POST /v2/owner/demo-logins'(req, env, out) {
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const schools = (await env.DB.prepare(`SELECT id, code, name FROM schools WHERE code LIKE 'DEMO%' ORDER BY id`).all()).results || [];
    if (!schools.length) return out({ error: 'no_demo_data', note: 'No demo schools yet. Run Actions > Deploy servers with demo = add.' }, 404);
    const rows = [];
    for (const s of schools) {
      const ak = 'ak_' + hex(24);
      await env.DB.prepare('UPDATE schools SET admin_hash=? WHERE id=?').bind(await sha(ak), s.id).run();
      rows.push({ kind: 'school_admin', school: s.code, name: s.name, key: ak });
      const ts = (await env.DB.prepare('SELECT id, name FROM teachers WHERE school_id=? ORDER BY id').bind(s.id).all()).results || [];
      for (const t of ts) {
        const tk = 'tk_' + hex(24);
        await env.DB.prepare('UPDATE teachers SET key_hash=?, active=1 WHERE id=?').bind(await sha(tk), t.id).run();
        rows.push({ kind: 'teacher', school: s.code, name: t.name, key: tk });
      }
      const st = (await env.DB.prepare(`SELECT st.student_ref, st.display_name, c.name AS class_name FROM class_students cs JOIN students st ON st.id=cs.student_id JOIN classes c ON c.id=cs.class_id
        WHERE cs.school_id=? AND cs.status='approved' AND st.student_ref IN (SELECT MIN(s2.student_ref) FROM class_students c2 JOIN students s2 ON s2.id=c2.student_id WHERE c2.school_id=? GROUP BY c2.class_id) ORDER BY st.student_ref`).bind(s.id, s.id).all()).results || [];
      for (const x of st) rows.push({ kind: 'student', school: s.code, name: x.display_name + ' (' + x.class_name + ')', key: x.student_ref, pin: '2468' });
      await audit(env, s.id, 'owner', null, 'demo.logins', 'school:' + s.id);
    }
    return out({ logins: rows, note: 'Demo only. Keys are shown once; pressing the button again makes new ones. Student PIN for every demo student: 2468.' });
  },

  async 'GET /v2/owner/schools'(req, env, out) {
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const r = await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status, s.contact_email, s.created_at, s.approved_at,
      (SELECT COUNT(*) FROM teachers WHERE school_id=s.id) AS teachers, (SELECT COUNT(*) FROM students WHERE school_id=s.id) AS students
      FROM schools s ORDER BY s.created_at DESC`).all();
    return out({ schools: r.results });
  },
  async 'GET /v2/owner/usage'(req, env, out, url) {                 // owner view: per school, last 7 or 30 days; counts only
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const days = url.searchParams.get('days') === '30' ? 30 : 7, since = now() - days * 86400;
    const per = await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status,
      (SELECT COUNT(*) FROM students st WHERE st.school_id=s.id AND st.last_login > ?1) AS active_students,
      (SELECT COUNT(*) FROM progress p JOIN students st ON st.id=p.student_id WHERE st.school_id=s.id AND p.step='*' AND p.done_at > ?1) AS chapters_done,
      (SELECT COUNT(*) FROM usage_events e WHERE e.school_id=s.id AND e.at > ?1) AS events
      FROM schools s ORDER BY s.code`).bind(since).all();
    const top = await env.DB.prepare('SELECT event, COUNT(*) AS n FROM usage_events WHERE at > ? GROUP BY event ORDER BY n DESC LIMIT 10').bind(since).all();
    return out({ days, schools: per.results, events: top.results });
  },
  // ---- owner business view (5 Dec 2026): counts and money only, no student names ----
  async 'GET /v2/owner/business'(req, env, out) {
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const t = now(), month = new Date().toISOString().slice(0, 7);
    const sc = await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status, s.created_at, COALESCE(p.plan, 'pilot') AS plan, COALESCE(p.price_cents, 0) AS price_cents, d.plan_start, d.plan_end, d.trial_end, d.invoice_due, COALESCE(d.invoice_paid, 0) AS invoice_paid,
      (SELECT COUNT(*) FROM students st WHERE st.school_id=s.id) AS students,
      (SELECT COUNT(*) FROM students st WHERE st.school_id=s.id AND st.last_login > ?1) AS active_7d,
      (SELECT COUNT(*) FROM progress pr JOIN students st ON st.id=pr.student_id WHERE st.school_id=s.id AND pr.step='*' AND pr.done_at > ?2) AS chapters_30d
      FROM schools s LEFT JOIN school_plans p ON p.school_id=s.id LEFT JOIN school_dates d ON d.school_id=s.id ORDER BY s.created_at`).bind(t - 7 * 86400, t - 30 * 86400).all();
    const schools = sc.results.map((x) => ({ ...x, demo: /^DEMO/.test(x.code), revenue_year_cents: x.status === 'active' ? x.students * x.price_cents : 0 }));
    const costs = (await env.DB.prepare('SELECT item, cents FROM owner_costs WHERE month=? ORDER BY item').bind(month).all()).results;
    const sum = (a, f) => a.reduce((n, x) => n + f(x), 0), yearRev = sum(schools, (x) => x.revenue_year_cents), monthCost = sum(costs, (x) => x.cents);
    const signups = (await env.DB.prepare("SELECT strftime('%Y-%m', created_at, 'unixepoch') AS month, COUNT(*) AS n FROM schools GROUP BY month ORDER BY month DESC LIMIT 12").all()).results;
    return out({ month, schools, costs, signups, totals: {
      schools: schools.length, active: schools.filter((x) => x.status === 'active').length, pending: schools.filter((x) => x.status === 'pending').length, paused: schools.filter((x) => x.status === 'suspended').length,
      students: sum(schools, (x) => x.students), active_7d: sum(schools, (x) => x.active_7d), revenue_year_cents: yearRev, revenue_month_cents: Math.round(yearRev / 12),
      costs_month_cents: monthCost, profit_month_cents: Math.round(yearRev / 12) - monthCost } });
  },
  async 'POST /v2/owner/school/plan'(req, env, out) {
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const b = await readBody(req), id = Number(b.school_id), price = Number(b.price_cents);
    if (!Number.isInteger(id) || !['pilot', 'standard', 'premium'].includes(b.plan) || !Number.isInteger(price) || price < 0 || price > 1000000) return out({ error: 'bad_input' }, 400);
    const r = await env.DB.prepare('INSERT INTO school_plans(school_id,plan,price_cents,updated_at) SELECT id,?,?,? FROM schools WHERE id=? ON CONFLICT(school_id) DO UPDATE SET plan=excluded.plan, price_cents=excluded.price_cents, updated_at=excluded.updated_at')
      .bind(b.plan, price, now(), id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    await audit(env, id, 'owner', null, 'school.plan', b.plan + ':' + price);
    return out({ ok: true });
  },
  async 'POST /v2/owner/costs'(req, env, out) {                     // { month: '2026-12', item, cents } ; cents 0 removes the line
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const b = await readBody(req), item = clean(b.item, 40), cents = Number(b.cents);
    if (!str(/^20[0-9]{2}-(0[1-9]|1[0-2])$/, b.month) || !item || !Number.isInteger(cents) || cents < 0 || cents > 100000000) return out({ error: 'bad_input' }, 400);
    if (!cents) await env.DB.prepare('DELETE FROM owner_costs WHERE month=? AND item=?').bind(b.month, item).run();
    else await env.DB.prepare('INSERT INTO owner_costs(month,item,cents) VALUES(?,?,?) ON CONFLICT(month,item) DO UPDATE SET cents=excluded.cents').bind(b.month, item, cents).run();
    return out({ ok: true });
  },
  async 'GET /v2/owner/daily'(req, env, out, url) {                 // the last 30 days: chapters done, students active, app events
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const since = now() - 30 * 86400;
    const ch = (await env.DB.prepare("SELECT date(done_at,'unixepoch') AS day, COUNT(*) AS chapters, COUNT(DISTINCT student_id) AS students FROM progress WHERE step='*' AND done_at > ? GROUP BY day ORDER BY day").bind(since).all()).results;
    const ev = (await env.DB.prepare("SELECT date(at,'unixepoch') AS day, COUNT(*) AS events FROM usage_events WHERE at > ? GROUP BY day ORDER BY day").bind(since).all()).results;
    const dev = (await env.DB.prepare('SELECT COALESCE(device, \'unknown\') AS device, COUNT(*) AS n FROM usage_events WHERE at > ? GROUP BY device ORDER BY n DESC').bind(since).all()).results;
    return out({ chapters: ch, events: ev, devices: dev });
  },
  // ---- owner renewals, alerts and one-school view (4.38). Counts and dates only: no student names. ----
  async 'POST /v2/owner/school/dates'(req, env, out) {      // { school_id, plan_start, plan_end, trial_end, invoice_due: 'YYYY-MM-DD' or '', invoice_paid }
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const b = await readBody(req), id = Number(b.school_id), v = {};
    if (!Number.isInteger(id)) return out({ error: 'bad_input' }, 400);
    for (const k of DATE_KEYS) { const d = b[k] == null ? '' : String(b[k]); if (d && !isDay(d)) return out({ error: 'bad_input', field: k }, 400); v[k] = d || null; }
    const paid = b.invoice_paid ? 1 : 0;
    const r = await env.DB.prepare(`INSERT INTO school_dates(school_id,plan_start,plan_end,trial_end,invoice_due,invoice_paid,updated_at) SELECT id,?,?,?,?,?,? FROM schools WHERE id=?
      ON CONFLICT(school_id) DO UPDATE SET plan_start=excluded.plan_start, plan_end=excluded.plan_end, trial_end=excluded.trial_end, invoice_due=excluded.invoice_due, invoice_paid=excluded.invoice_paid, updated_at=excluded.updated_at`)
      .bind(v.plan_start, v.plan_end, v.trial_end, v.invoice_due, paid, now(), id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    await audit(env, id, 'owner', null, 'school.dates', DATE_KEYS.map((k) => v[k] || '-').join(',') + ',' + paid);
    return out({ ok: true });
  },
  async 'GET /v2/owner/alerts'(req, env, out) {             // things that need the owner, and every date in the next year
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const rows = (await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status, s.created_at, d.plan_start, d.plan_end, d.trial_end, d.invoice_due, COALESCE(d.invoice_paid, 0) AS invoice_paid,
      (SELECT MAX(st.last_login) FROM students st WHERE st.school_id=s.id) AS last_login
      FROM schools s LEFT JOIN school_dates d ON d.school_id=s.id ORDER BY s.code`).all()).results;
    return out(ownerAlerts(rows, nzDay(now()), now()));
  },
  async 'GET /v2/owner/school'(req, env, out, url) {        // one school: classes, teachers, activity, dates and recent owner/admin actions
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const id = Number(url.searchParams.get('id')), t = now();
    if (!Number.isInteger(id) || id < 1) return out({ error: 'bad_input' }, 400);
    const s = await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status, s.contact_email, s.created_at, s.approved_at, s.max_students,
      COALESCE(p.plan, 'pilot') AS plan, COALESCE(p.price_cents, 0) AS price_cents, d.plan_start, d.plan_end, d.trial_end, d.invoice_due, COALESCE(d.invoice_paid, 0) AS invoice_paid
      FROM schools s LEFT JOIN school_plans p ON p.school_id=s.id LEFT JOIN school_dates d ON d.school_id=s.id WHERE s.id=?`).bind(id).first();
    if (!s) return out({ error: 'not_found' }, 404);
    const classes = (await env.DB.prepare(`SELECT c.id, c.name, c.year_level, t.name AS teacher,
      (SELECT COUNT(*) FROM class_students cs WHERE cs.class_id=c.id AND cs.status='approved') AS students,
      (SELECT COUNT(*) FROM class_students cs JOIN students st ON st.id=cs.student_id WHERE cs.class_id=c.id AND cs.status='approved' AND st.last_login > ?2) AS active_7d,
      (SELECT COUNT(*) FROM progress pr JOIN class_students cs ON cs.student_id=pr.student_id WHERE cs.class_id=c.id AND cs.status='approved' AND pr.step='*' AND pr.done_at > ?3) AS chapters_30d,
      (SELECT COUNT(*) FROM class_terms ct WHERE ct.class_id=c.id AND ct.is_open=1) AS open_terms
      FROM classes c JOIN teachers t ON t.id=c.teacher_id WHERE c.school_id=?1 ORDER BY c.year_level, c.name`).bind(id, t - 7 * 86400, t - 30 * 86400).all()).results;
    const teachers = (await env.DB.prepare('SELECT name, active, last_seen FROM teachers WHERE school_id=? ORDER BY name').bind(id).all()).results;
    const weeks = (await env.DB.prepare(`SELECT CAST((?1 - pr.done_at) / 604800 AS INTEGER) AS ago, COUNT(*) AS chapters FROM progress pr JOIN students st ON st.id=pr.student_id
      WHERE st.school_id=?2 AND pr.step='*' AND pr.done_at > ?1 - 8 * 604800 GROUP BY ago`).bind(t, id).all()).results;
    const log = (await env.DB.prepare('SELECT at, actor_type AS actor, action FROM audit_log WHERE school_id=? ORDER BY at DESC LIMIT 15').bind(id).all()).results;
    return out({ school: s, classes, teachers, weeks, log });
  },
  async 'POST /v2/owner/school/status'(req, env, out) {
    { const g = await ownerGate(req, env, out); if (g) return g; }
    const b = await readBody(req), id = Number(b.school_id), st = b.status;
    if (!Number.isInteger(id) || !['active', 'suspended', 'pending'].includes(st)) return out({ error: 'bad_input' }, 400);
    const r = await env.DB.prepare('UPDATE schools SET status=?, approved_at=CASE WHEN ?=\'active\' AND approved_at IS NULL THEN ? ELSE approved_at END WHERE id=?').bind(st, st, now(), id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    await audit(env, id, 'owner', null, 'school.' + st, 'school:' + id);
    return out({ ok: true });
  },

  // school admin
  async 'POST /v2/admin/teacher'(req, env, out) {
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    if (s.status !== 'active') return out({ error: 'school_' + s.status }, 403);
    const name = clean((await readBody(req)).name, 60); if (!name) return out({ error: 'bad_input' }, 400);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM teachers WHERE school_id=?').bind(s.id).first();
    if (n.n >= s.max_teachers) return out({ error: 'teacher_cap' }, 403);
    const tk = 'tk_' + hex(24);
    const r = await env.DB.prepare('INSERT INTO teachers(school_id,name,key_hash,created_at) VALUES(?,?,?,?)').bind(s.id, name, await sha(tk), now()).run();
    await audit(env, s.id, 'school_admin', null, 'teacher.add', 'teacher:' + r.meta.last_row_id);
    return out({ teacher_id: r.meta.last_row_id, name, teacher_key: tk, note: 'Give this key to the teacher. It is shown once.' }, 201);
  },
  async 'GET /v2/admin/teachers'(req, env, out) {
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const r = await env.DB.prepare('SELECT id, name, active, created_at, last_seen FROM teachers WHERE school_id=? ORDER BY name').bind(s.id).all();
    return out({ school: { code: s.code, name: s.name, status: s.status }, teachers: r.results });
  },
  async 'POST /v2/admin/teacher/key'(req, env, out) {               // a teacher lost their key: make a new one, the old one stops working
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    if (s.status !== 'active') return out({ error: 'school_' + s.status }, 403);
    const id = Number((await readBody(req)).teacher_id); if (!Number.isInteger(id)) return out({ error: 'bad_input' }, 400);
    const tk = 'tk_' + hex(24);
    const r = await env.DB.prepare('UPDATE teachers SET key_hash=? WHERE id=? AND school_id=?').bind(await sha(tk), id, s.id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    await audit(env, s.id, 'school_admin', null, 'teacher.key', 'teacher:' + id);
    return out({ teacher_key: tk, note: 'Give this key to the teacher. It is shown once. The old key no longer works.' });
  },
  async 'GET /v2/admin/story'(req, env, out) {                     // the school's benefit story: counts only, no student names
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const t = now(), WEEK = 7 * 86400;
    const tot = await env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM students WHERE school_id=?1) AS students,
      (SELECT COUNT(*) FROM students WHERE school_id=?1 AND last_login > ?2) AS active_7d,
      (SELECT COUNT(*) FROM students WHERE school_id=?1 AND last_login IS NOT NULL) AS ever_signed_in,
      (SELECT COUNT(*) FROM progress p JOIN students st ON st.id=p.student_id WHERE st.school_id=?1 AND p.step='*') AS chapters,
      (SELECT COUNT(DISTINCT p.student_id) FROM progress p JOIN students st ON st.id=p.student_id WHERE st.school_id=?1 AND p.step='*') AS students_with_chapters,
      (SELECT COUNT(*) FROM classes WHERE school_id=?1) AS classes,
      (SELECT COUNT(*) FROM teachers WHERE school_id=?1 AND active=1) AS teachers`).bind(s.id, t - WEEK).first();
    const weeks = (await env.DB.prepare(`SELECT CAST((?2 - p.done_at) / ?3 AS INTEGER) AS ago, COUNT(*) AS chapters, COUNT(DISTINCT p.student_id) AS students
      FROM progress p JOIN students st ON st.id=p.student_id WHERE st.school_id=?1 AND p.step='*' AND p.done_at > ?2 - 8 * ?3 GROUP BY ago ORDER BY ago DESC`).bind(s.id, t, WEEK).all()).results;
    const units = (await env.DB.prepare(`SELECT p.unit, COUNT(*) AS chapters, COUNT(DISTINCT p.student_id) AS students FROM progress p JOIN students st ON st.id=p.student_id
      WHERE st.school_id=? AND p.step='*' GROUP BY p.unit ORDER BY p.unit`).bind(s.id).all()).results;
    return out({ school: { code: s.code, name: s.name, status: s.status }, totals: tot, weeks, units });
  },
  async 'GET /v2/admin/summary'(req, env, out) {                     // numbers for the school admin page; counts only, no names
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const t = now(), r = await env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM teachers WHERE school_id=?1 AND active=1) AS teachers,
      (SELECT COUNT(*) FROM classes WHERE school_id=?1) AS classes,
      (SELECT COUNT(*) FROM students WHERE school_id=?1) AS students,
      (SELECT COUNT(*) FROM students WHERE school_id=?1 AND last_login > ?2) AS active_7d,
      (SELECT COUNT(*) FROM progress p JOIN students st ON st.id=p.student_id WHERE st.school_id=?1 AND p.step='*' AND p.done_at > ?3) AS chapters_30d`)
      .bind(s.id, t - 7 * 86400, t - 30 * 86400).first();
    return out({ school: { code: s.code, name: s.name, status: s.status }, ...r });
  },
  async 'POST /v2/admin/teacher/active'(req, env, out) {
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), id = Number(b.teacher_id), on = b.active ? 1 : 0;
    if (on && s.status !== 'active') return out({ error: 'school_' + s.status }, 403);   // review 5 Dec: a paused school can switch teachers off, not on
    const r = await env.DB.prepare('UPDATE teachers SET active=? WHERE id=? AND school_id=?').bind(on, id, s.id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    await audit(env, s.id, 'school_admin', null, on ? 'teacher.enable' : 'teacher.disable', 'teacher:' + id);
    return out({ ok: true });
  },

  // teacher
  async 'POST /v2/teacher/class'(req, env, out) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), name = clean(b.name, 60), yl = b.year_level == null ? null : Number(b.year_level);
    if (!name || (yl !== null && !(yl >= 7 && yl <= 13))) return out({ error: 'bad_input' }, 400);
    for (let i = 0; i < 5; i++) {
      const jc = b.open_join === false ? null : code(6);
      try {
        const r = await env.DB.prepare('INSERT INTO classes(school_id,teacher_id,name,year_level,join_code,created_at) VALUES(?,?,?,?,?,?)').bind(t.school_id, t.id, name, yl, jc, now()).run();
        await audit(env, t.school_id, 'teacher', t.id, 'class.create', 'class:' + r.meta.last_row_id);
        return out({ class_id: r.meta.last_row_id, name, join_code: jc }, 201);
      } catch (e) { if (/classes\.school_id, classes\.name|school_id, name/.test(String(e.message))) return out({ error: 'class_name_taken' }, 409); }
    }
    return out({ error: 'try_again' }, 500);
  },
  async 'GET /v2/teacher/classes'(req, env, out) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const r = await env.DB.prepare(`SELECT c.id, c.name, c.year_level, c.join_code,
      (SELECT COUNT(*) FROM class_students WHERE class_id=c.id AND status='approved') AS students,
      (SELECT COUNT(*) FROM class_students WHERE class_id=c.id AND status='pending') AS pending
      FROM classes c WHERE c.teacher_id=? ORDER BY c.name`).bind(t.id).all();
    return out({ classes: r.results });
  },
  async 'POST /v2/teacher/class/joincode'(req, env, out) {          // open (new code), or close
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), id = Number(b.class_id), open = !!b.open;
    for (let i = 0; i < 5; i++) {
      const jc = open ? code(6) : null;
      try {
        const r = await env.DB.prepare('UPDATE classes SET join_code=? WHERE id=? AND teacher_id=?').bind(jc, id, t.id).run();
        if (!r.meta.changes) return out({ error: 'not_found' }, 404);
        return out({ join_code: jc });
      } catch { /* code clash, try another */ }
    }
    return out({ error: 'try_again' }, 500);
  },
  // term access (5 Dec 2026): which story-lab terms a class may open. Closed unless the teacher opens it.
  async 'GET /v2/teacher/class/terms'(req, env, out, url) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const id = Number(url.searchParams.get('class_id'));
    const c = await env.DB.prepare('SELECT id FROM classes WHERE id=? AND teacher_id=?').bind(id, t.id).first();
    if (!c) return out({ error: 'not_found' }, 404);
    const r = await env.DB.prepare('SELECT unit, is_open, updated_at FROM class_terms WHERE class_id=? ORDER BY unit').bind(id).all();
    return out({ class_id: id, open: r.results.filter(x => x.is_open).map(x => x.unit), terms: r.results });
  },
  async 'GET /v2/teacher/class/story'(req, env, out, url) {          // the class's story: who is flying, who is stuck, how the term is going
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const id = Number(url.searchParams.get('class_id'));
    const c = await env.DB.prepare('SELECT id, name, year_level FROM classes WHERE id=? AND teacher_id=?').bind(id, t.id).first();
    if (!c) return out({ error: 'not_found' }, 404);
    const units = (await env.DB.prepare('SELECT unit FROM class_terms WHERE class_id=? AND is_open=1 ORDER BY unit').bind(id).all()).results.map((x) => x.unit);
    const tnow = now(), WEEK = 7 * 86400;
    const rows = (await env.DB.prepare(`SELECT st.id, st.student_ref, st.display_name, st.last_login,
      (SELECT COUNT(*) FROM progress p WHERE p.student_id=st.id AND p.step='*') AS chapters,
      (SELECT MAX(p.done_at) FROM progress p WHERE p.student_id=st.id AND p.step='*') AS last_done
      FROM class_students cs JOIN students st ON st.id=cs.student_id WHERE cs.class_id=? AND cs.status='approved' ORDER BY st.student_ref`).bind(id).all()).results;
    const target = units.length * 6, sorted = rows.map((r) => r.chapters).sort((a, b) => a - b), median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    const students = rows.map((r) => ({ ...r, state: !r.chapters ? 'not_started' : r.chapters >= target && target ? 'finished'
      : (tnow - (r.last_done || 0) > WEEK ? 'stuck' : r.chapters >= median + 2 ? 'flying' : 'on_track') }));
    const weeks = (await env.DB.prepare(`SELECT CAST((?2 - p.done_at) / ?3 AS INTEGER) AS ago, COUNT(*) AS chapters FROM progress p JOIN class_students cs ON cs.student_id=p.student_id
      WHERE cs.class_id=?1 AND cs.status='approved' AND p.step='*' AND p.done_at > ?2 - 6 * ?3 GROUP BY ago ORDER BY ago DESC`).bind(id, tnow, WEEK).all()).results;
    const chapterCounts = units.length ? (await env.DB.prepare(`SELECT p.unit, p.mission, COUNT(*) AS n FROM progress p JOIN class_students cs ON cs.student_id=p.student_id
      WHERE cs.class_id=? AND cs.status='approved' AND p.step='*' GROUP BY p.unit, p.mission`).bind(id).all()).results : [];
    const count = (k) => students.filter((x) => x.state === k).length;
    return out({ class: c, units, median, target, students, weeks, chapters: chapterCounts, counts: { flying: count('flying'), on_track: count('on_track'), stuck: count('stuck'), not_started: count('not_started'), finished: count('finished'), active_7d: rows.filter((r) => (r.last_login || 0) > tnow - WEEK).length } });
  },
  async 'POST /v2/teacher/class/terms'(req, env, out) {             // { class_id, set: [{ unit: 'y9t1', open: true }, ...] }
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), id = Number(b.class_id), set = Array.isArray(b.set) ? b.set : null;
    if (!set || !set.length || set.length > MAX_TERMS) return out({ error: 'bad_input', max: MAX_TERMS }, 400);
    const items = set.filter(x => x && typeof x === 'object' && str(RE.unit, x.unit) && typeof x.open === 'boolean');
    if (items.length !== set.length) return out({ error: 'bad_input' }, 400);
    const c = await env.DB.prepare('SELECT id, school_id FROM classes WHERE id=? AND teacher_id=?').bind(id, t.id).first();
    if (!c) return out({ error: 'not_found' }, 404);
    const at = now();
    await env.DB.batch(items.map(x => env.DB.prepare(`INSERT INTO class_terms(class_id,school_id,unit,is_open,updated_at,updated_by) VALUES(?,?,?,?,?,?)
      ON CONFLICT(class_id,unit) DO UPDATE SET is_open=excluded.is_open, updated_at=excluded.updated_at, updated_by=excluded.updated_by`)
      .bind(c.id, c.school_id, x.unit, x.open ? 1 : 0, at, t.id)));
    await audit(env, t.school_id, 'teacher', t.id, 'class.terms', 'class:' + c.id + ' ' + items.map(x => x.unit + (x.open ? '+' : '-')).join(',').slice(0, 180));
    const r = await env.DB.prepare('SELECT unit FROM class_terms WHERE class_id=? AND is_open=1 ORDER BY unit').bind(c.id).all();
    return out({ class_id: c.id, open: r.results.map(x => x.unit) });
  },
  async 'POST /v2/teacher/students'(req, env, out) {                // add students by school ID; new ones get a PIN shown once
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id), list = Array.isArray(b.students) ? b.students : [];
    if (!list.length || list.length > MAX_ADD) return out({ error: 'bad_input', max: MAX_ADD }, 400);
    if (!(await limit(env, 'thash:' + t.id, LIM.teacherHash[0], LIM.teacherHash[1]))) return out({ error: 'slow_down' }, 429);
    const cls = await env.DB.prepare('SELECT id FROM classes WHERE id=? AND teacher_id=?').bind(cid, t.id).first();
    if (!cls) return out({ error: 'not_found' }, 404);
    const sc = await env.DB.prepare('SELECT max_students FROM schools WHERE id=?').bind(t.school_id).first();
    let total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM students WHERE school_id=?').bind(t.school_id).first()).n;
    const created = [], linked = [], skipped = [];
    for (const it of list) {
      const ref = clean(it.ref, 32), dn = clean(it.name, 40) || null;
      if (!RE.ref.test(ref)) { skipped.push({ ref, why: 'bad_id' }); continue; }
      let st = await env.DB.prepare('SELECT id FROM students WHERE school_id=? AND student_ref=?').bind(t.school_id, ref).first();
      if (!st) {
        if (total >= sc.max_students) { skipped.push({ ref, why: 'student_cap' }); continue; }
        const pin = newPin(), salt = hex(16);
        const r = await env.DB.prepare('INSERT INTO students(school_id,student_ref,display_name,source,pin_hash,pin_salt,created_at) VALUES(?,?,?,?,?,?,?)')
          .bind(t.school_id, ref, dn, 'import', await pinHash(pin, salt), salt, now()).run();
        st = { id: r.meta.last_row_id }; total++; created.push({ ref, pin });
      } else linked.push(ref);
      await env.DB.prepare(`INSERT INTO class_students(class_id,student_id,school_id,status,requested_at) VALUES(?,?,?,'approved',?) ON CONFLICT(class_id,student_id) DO UPDATE SET status='approved'`)
        .bind(cid, st.id, t.school_id, now()).run();
    }
    await audit(env, t.school_id, 'teacher', t.id, 'students.add', `class:${cid} new:${created.length} existing:${linked.length}`);
    return out({ created, already_in_school: linked, skipped, note: 'PINs are shown once. Print or copy them now.' }, 201);
  },
  async 'GET /v2/teacher/pending'(req, env, out) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const r = await env.DB.prepare(`SELECT cs.class_id, c.name AS class_name, st.id AS student_id, st.student_ref, st.display_name, cs.requested_at
      FROM class_students cs JOIN classes c ON c.id=cs.class_id JOIN students st ON st.id=cs.student_id
      WHERE c.teacher_id=? AND cs.status='pending' ORDER BY cs.requested_at`).bind(t.id).all();
    return out({ pending: r.results });
  },
  async 'POST /v2/teacher/join/decide'(req, env, out) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id), sid = Number(b.student_id), act = b.action;
    if (!['approve', 'reject'].includes(act)) return out({ error: 'bad_input' }, 400);
    const link = await env.DB.prepare(`SELECT cs.status, st.source FROM class_students cs JOIN classes c ON c.id=cs.class_id JOIN students st ON st.id=cs.student_id
      WHERE cs.class_id=? AND cs.student_id=? AND c.teacher_id=?`).bind(cid, sid, t.id).first();
    if (!link || link.status !== 'pending') return out({ error: 'not_found' }, 404);
    if (act === 'approve') await env.DB.prepare(`UPDATE class_students SET status='approved' WHERE class_id=? AND student_id=?`).bind(cid, sid).run();
    else {
      await env.DB.prepare('DELETE FROM class_students WHERE class_id=? AND student_id=?').bind(cid, sid).run();
      await env.DB.prepare(`DELETE FROM students WHERE id=? AND source='self' AND NOT EXISTS (SELECT 1 FROM class_students WHERE student_id=?)`).bind(sid, sid).run();
    }
    await audit(env, t.school_id, 'teacher', t.id, 'join.' + act, `student:${sid} class:${cid}`);
    return out({ ok: true });
  },
  async 'POST /v2/teacher/student/pin'(req, env, out) {             // reset a PIN; shown once
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    if (!(await lim(env, 'thash:' + t.id, LIM.teacherHash))) return out({ error: 'slow_down' }, 429);
    const sid = Number((await readBody(req)).student_id), who = await myStudent(env, t, sid);
    if (!who) return out({ error: 'not_found' }, 404);
    // Review 5 Dec (finding 8): a student who is also in another teacher's class gets a new PIN from the school admin,
    // so no teacher can add a student by ID and then take over their sign-in.
    const other = await env.DB.prepare(`SELECT 1 AS x FROM class_students cs JOIN classes c ON c.id=cs.class_id
      WHERE cs.student_id=? AND cs.status='approved' AND c.teacher_id<>? LIMIT 1`).bind(sid, t.id).first();
    if (other) return out({ error: 'ask_admin' }, 409);
    const pin = newPin(), salt = hex(16);
    await env.DB.prepare('UPDATE students SET pin_hash=?, pin_salt=?, failed_count=0, locked_until=0 WHERE id=?').bind(await pinHash(pin, salt), salt, sid).run();
    await env.DB.prepare('DELETE FROM sessions WHERE student_id=?').bind(sid).run();
    await env.DB.batch(clearTries(env, who.code, who.student_ref));
    await audit(env, t.school_id, 'teacher', t.id, 'pin.reset', 'student:' + sid);
    return out({ pin, note: 'Shown once.' });
  },
  async 'POST /v2/teacher/student/unlock'(req, env, out) {          // clear sign-in attempt counts, PIN unchanged
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const sid = Number((await readBody(req)).student_id), who = await myStudent(env, t, sid);
    if (!who) return out({ error: 'not_found' }, 404);
    await env.DB.batch([...clearTries(env, who.code, who.student_ref), env.DB.prepare('UPDATE students SET failed_count=0, locked_until=0 WHERE id=?').bind(sid)]);
    await audit(env, t.school_id, 'teacher', t.id, 'student.unlock', 'student:' + sid);
    return out({ ok: true });
  },
  async 'GET /v2/teacher/progress'(req, env, out, url) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const cid = Number(url.searchParams.get('class_id')), unit = url.searchParams.get('unit') || 'y9t1';
    if (!RE.unit.test(unit)) return out({ error: 'bad_input' }, 400);
    const own = await env.DB.prepare('SELECT 1 AS x FROM classes WHERE id=? AND teacher_id=?').bind(cid, t.id).first();
    if (!own) return out({ error: 'not_found' }, 404);
    const r = await env.DB.prepare(`SELECT st.id AS student_id, st.student_ref, st.display_name, st.last_login,
      (SELECT COUNT(*) FROM progress p WHERE p.student_id=st.id AND p.unit=? AND p.step='*') AS missions_done,
      (SELECT COUNT(*) FROM submissions s WHERE s.student_id=st.id AND s.unit=?) AS logs
      FROM class_students cs JOIN students st ON st.id=cs.student_id WHERE cs.class_id=? AND cs.status='approved' ORDER BY st.student_ref`).bind(unit, unit, cid).all();
    return out({ unit, students: r.results });
  },

  // 6 Dec ideas 1 and 4: "How did it go" for a pilot or a whole class, and the wrong predictions a class shares.
  // Only the teacher who owns the class; only approved students of that class; only this school's events; last 14 days.
  async 'GET /v2/teacher/class/insights'(req, env, out, url) {
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const cid = Number(url.searchParams.get('class_id')), unit = url.searchParams.get('unit') || '';
    if (!Number.isInteger(cid) || !RE.unit.test(unit)) return out({ error: 'bad_input' }, 400);
    const own = await env.DB.prepare('SELECT 1 AS x FROM classes WHERE id=? AND teacher_id=? AND school_id=?').bind(cid, t.id, t.school_id).first();
    if (!own) return out({ error: 'not_found' }, 404);
    const want = String(url.searchParams.get('ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 35);
    const roster = (await env.DB.prepare(`SELECT cs.student_id AS id FROM class_students cs WHERE cs.class_id=? AND cs.status='approved'`).bind(cid).all()).results.map((r) => r.id);
    const ids = new Set(want.length ? roster.filter((id) => want.includes(id)) : roster);
    const since = now() - 14 * 86400;
    const ev = (await env.DB.prepare(`SELECT e.student_id AS sid, e.at, e.event, e.mission, e.step FROM usage_events e
      JOIN class_students cs ON cs.student_id=e.student_id AND cs.class_id=? AND cs.status='approved'
      WHERE e.school_id=? AND e.unit=? AND e.at>=? AND e.event IN ('chapter_open','predict_wrong','board_pass') ORDER BY e.at LIMIT 8000`)
      .bind(cid, t.school_id, unit, since).all()).results.filter((r) => ids.has(r.sid));
    const done = (await env.DB.prepare(`SELECT p.student_id AS sid, p.mission, p.done_at FROM progress p
      JOIN class_students cs ON cs.student_id=p.student_id AND cs.class_id=? AND cs.status='approved'
      WHERE p.unit=? AND p.step='*'`).bind(cid, unit).all()).results.filter((r) => ids.has(r.sid));
    const days = {}, day = (k) => (days[k] = days[k] || { day: k, active: new Set(), done: 0 });
    for (const e of ev) day(nzDay(e.at)).active.add(e.sid);
    for (const d of done) if (d.done_at >= since) { const x = day(nzDay(d.done_at)); x.done++; x.active.add(d.sid); }
    const opened = {}, finished = {}, wrong = {}, board = {};
    const add = (o, k, sid) => { (o[k] = o[k] || new Set()).add(sid); };
    for (const e of ev) {
      if (!e.mission) continue;
      if (e.event === 'chapter_open') add(opened, e.mission, e.sid);
      else if (e.event === 'board_pass') add(board, e.mission, e.sid);
      else if (e.event === 'predict_wrong' && /^o[0-9]$/.test(e.step || '')) add(wrong, e.mission + ':' + e.step, e.sid);
    }
    for (const d of done) add(finished, d.mission, d.sid);
    const missions = [...new Set([...Object.keys(opened), ...Object.keys(finished)])].sort((a, b) => +a.slice(1) - +b.slice(1));
    return out({ unit, students: ids.size,
      days: Object.values(days).sort((a, b) => a.day < b.day ? -1 : 1).map((d) => ({ day: d.day, active: d.active.size, done: d.done })),
      chapters: missions.map((m) => ({ mission: m, opened: (opened[m] || new Set()).size, done: (finished[m] || new Set()).size, board: (board[m] || new Set()).size,
        stuck: [...(opened[m] || [])].filter((sid) => !(finished[m] || new Set()).has(sid)).length })),
      mistakes: Object.entries(wrong).map(([k, v]) => ({ mission: k.split(':')[0], pick: +k.split(':')[1].slice(1), students: v.size }))
        .sort((a, b) => b.students - a.students).slice(0, 3) });
  },

  // student
  async 'POST /v2/student/login'(req, env, out) {
    const b = await readBody(req), sc = String(b.school || '').toUpperCase().trim(), ref = clean(b.ref, 32), pin = String(b.pin || '');
    if (!RE.school.test(sc) || !RE.ref.test(ref) || !RE.pin.test(pin)) return out({ error: 'invalid_login' }, 401);
    const ip = await ipKey(req);
    if (!(await lim(env, 'login-ip:' + ip, LIM.loginIp))) return out({ error: 'slow_down' }, 429);
    // School-wide cap counts FAILED attempts only, and skips networks that had a good login at this school in the last day,
    // so an outsider cannot shut a whole school out by flooding it (second review, high 2).
    const school = await env.DB.prepare('SELECT id FROM schools WHERE code=?').bind(sc).first();
    if (school && (await peek(env, `goodnet:${sc}:${ip}`, GOODNET_SECS)).count === 0
      && (await peek(env, 'school-fails:' + sc, LIM.schoolFails[1])).count >= LIM.schoolFails[0]) return out({ error: 'slow_down' }, 429);
    const netB = `try:${sc}:${ref}:${ip}`, allB = `tryall:${sc}:${ref}`;
    const netOk = await limit(env, netB, TRY_PER_NET, TRY_NET_SECS), allOk = await limit(env, allB, TRY_ALL, TRY_ALL_SECS);
    if (!netOk || !allOk) {
      const left = Math.max((await peek(env, netB, TRY_NET_SECS)).left * !netOk, (await peek(env, allB, TRY_ALL_SECS)).left * !allOk);
      return out({ error: 'locked', retry_after: left }, 429);
    }
    const fail = async () => { if (school) await limit(env, 'school-fails:' + sc, LIM.schoolFails[0], LIM.schoolFails[1]); return out({ error: 'invalid_login' }, 401); };
    const st = await env.DB.prepare(`SELECT st.*, s.status AS school_status FROM students st JOIN schools s ON s.id=st.school_id WHERE s.code=? AND st.student_ref=?`).bind(sc, ref).first();
    if (!st) { await pinHash(pin, '00'.repeat(16)); return fail(); }   // same work either way, so timing does not reveal IDs
    // 6 Dec review M2: after 10 wrong PINs in a row the account waits until a teacher unlocks it or gives a new PIN
    if ((st.locked_until || 0) > now()) return out({ error: 'locked_ask_teacher' }, 423);
    if (!safeEq(await pinHash(pin, st.pin_salt), st.pin_hash)) {
      await env.DB.prepare('UPDATE students SET failed_count=failed_count+1, locked_until=CASE WHEN failed_count+1>=? THEN ? ELSE locked_until END WHERE id=?').bind(PIN_LOCK_FAILS, LOCKED_TILL_TEACHER, st.id).run();
      return fail();
    }
    if (!st.active || st.school_status !== 'active') return out({ error: 'account_off' }, 403);
    const ok = await env.DB.prepare(`SELECT 1 AS x FROM class_students WHERE student_id=? AND status='approved' LIMIT 1`).bind(st.id).first();
    if (!ok) return out({ error: 'waiting_for_teacher' }, 403);        // only said after the right PIN
    const tok = 'st_' + hex(24), t = now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO sessions(token_hash,student_id,created_at,expires_at) VALUES(?,?,?,?)').bind(await sha(tok), st.id, t, t + SESSION_SECS),
      env.DB.prepare('UPDATE students SET failed_count=0, locked_until=0, last_login=? WHERE id=?').bind(t, st.id),
      ...clearTries(env, sc, ref),
      env.DB.prepare(`INSERT INTO rate_limits(bucket,window_start,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET window_start=excluded.window_start`).bind(`goodnet:${sc}:${ip}`, t),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at<?').bind(t)]);
    return out({ token: tok, display_name: st.display_name, expires_in: SESSION_SECS });
  },
  async 'POST /v2/student/join'(req, env, out) {                    // self-join request, waits for the teacher
    const ip = await ipKey(req);
    if (!(await lim(env, 'join-ip:' + ip, LIM.joinIp))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), sc = String(b.school || '').toUpperCase().trim(), jc = String(b.join_code || '').toUpperCase().replace(/[\s-]/g, ''),
      ref = clean(b.ref, 32), pin = String(b.pin || ''), dn = clean(b.name, 40) || null;
    if (!RE.school.test(sc) || !RE.join.test(jc) || !RE.ref.test(ref)) return out({ error: 'bad_input' }, 400);
    if (!RE.joinPin.test(pin) || easyPin(pin)) return out({ error: 'pin_too_easy', note: 'Pick 6 to 8 numbers, not all the same and not in a row.' }, 400);
    const c = await env.DB.prepare(`SELECT c.id, c.school_id, s.max_pending, s.max_students FROM classes c JOIN schools s ON s.id=c.school_id
      WHERE s.code=? AND s.status='active' AND c.join_code=?`).bind(sc, jc).first();
    if (!c) return out({ error: 'no_such_class' }, 404);             // same answer for wrong school code or wrong class code
    if (!(await lim(env, 'join-class:' + c.id, LIM.joinClass))) return out({ error: 'slow_down' }, 429);
    if ((await env.DB.prepare('SELECT 1 AS x FROM students WHERE school_id=? AND student_ref=?').bind(c.school_id, ref).first())) return out({ error: 'id_taken' }, 409);
    const pend = await env.DB.prepare(`SELECT COUNT(*) AS n FROM class_students WHERE school_id=? AND status='pending'`).bind(c.school_id).first();
    if (pend.n >= c.max_pending) return out({ error: 'too_many_requests_waiting' }, 429);
    const tot = await env.DB.prepare('SELECT COUNT(*) AS n FROM students WHERE school_id=?').bind(c.school_id).first();
    if (tot.n >= c.max_students) return out({ error: 'student_cap' }, 403);
    const salt = hex(16), t = now();
    const r = await env.DB.prepare('INSERT INTO students(school_id,student_ref,display_name,source,pin_hash,pin_salt,created_at) VALUES(?,?,?,?,?,?,?)')
      .bind(c.school_id, ref, dn, 'self', await pinHash(pin, salt), salt, t).run();
    await env.DB.prepare(`INSERT INTO class_students(class_id,student_id,school_id,status,requested_at) VALUES(?,?,?,'pending',?)`).bind(c.id, r.meta.last_row_id, c.school_id, t).run();
    await audit(env, c.school_id, 'student', r.meta.last_row_id, 'join.request', 'class:' + c.id);
    return out({ ok: true, status: 'waiting_for_teacher' }, 201);
  },
  async 'POST /v2/student/progress'(req, env, out) {
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    if (!(await lim(env, 'prog-st:' + s.id, LIM.progressStudent))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), unit = b.unit || 'y9t1', items = Array.isArray(b.items) ? b.items.slice(0, 20) : [];
    if (!str(RE.unit, unit)) return out({ error: 'bad_input' }, 400);
    if (!(await termOpen(env, s.id, unit))) return out({ error: 'term_closed' }, 403);
    if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM progress WHERE student_id=?').bind(s.id).first()).n >= PROGRESS_CAP) return out({ error: 'too_many_rows' }, 403);
    const stmts = items.filter(i => i && typeof i === 'object' && str(RE.mission, i.mission) && str(RE.step, i.step))
      .map(i => env.DB.prepare('INSERT OR IGNORE INTO progress(student_id,unit,mission,step,done_at) VALUES(?,?,?,?,?)').bind(s.id, unit, i.mission, i.step, now()));
    if (stmts.length) await env.DB.batch(stmts);
    return out({ saved: stmts.length });
  },
  // ---- 4.39: one student for their teacher, removing and deleting (privacy), and the student's own summary ----
  async 'GET /v2/teacher/student'(req, env, out, url) {           // one student in one of this teacher's classes: every chapter done, and build logs
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const sid = Number(url.searchParams.get('student_id')); if (!Number.isInteger(sid)) return out({ error: 'bad_input' }, 400);
    const st = await env.DB.prepare(`SELECT st.id, st.student_ref, st.display_name, st.last_login, st.active FROM class_students cs JOIN classes c ON c.id=cs.class_id
      JOIN students st ON st.id=cs.student_id WHERE cs.student_id=? AND c.teacher_id=? AND cs.status='approved' LIMIT 1`).bind(sid, t.id).first();
    if (!st) return out({ error: 'not_found' }, 404);
    const done = (await env.DB.prepare("SELECT unit, mission, done_at FROM progress WHERE student_id=? AND step='*' ORDER BY done_at DESC LIMIT 400").bind(sid).all()).results;
    const logs = (await env.DB.prepare('SELECT unit, mission, submitted_at AS at, substr(body, 1, 300) AS log FROM submissions WHERE student_id=? ORDER BY submitted_at DESC LIMIT 20').bind(sid).all()).results;
    return out({ student: st, done, logs });
  },
  async 'POST /v2/teacher/student/remove'(req, env, out) {        // take a student out of this teacher's class (the student's account stays with the school)
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id), sid = Number(b.student_id);
    if (!Number.isInteger(cid) || !Number.isInteger(sid)) return out({ error: 'bad_input' }, 400);
    const r = await env.DB.prepare('DELETE FROM class_students WHERE class_id=? AND student_id=? AND class_id IN (SELECT id FROM classes WHERE teacher_id=?)').bind(cid, sid, t.id).run();
    if (!r.meta.changes) return out({ error: 'not_found' }, 404);
    // review 5 Dec: a student left in no class at all is signed out (their account, PIN and chapters stay)
    await env.DB.prepare("DELETE FROM sessions WHERE student_id=? AND NOT EXISTS (SELECT 1 FROM class_students WHERE student_id=? AND status='approved')").bind(sid, sid).run();
    await audit(env, t.school_id, 'teacher', t.id, 'student.remove', 'class:' + cid + ' student:' + sid);
    return out({ ok: true });
  },
  async 'GET /v2/admin/students'(req, env, out, url) {           // the school's students (IDs and names) so the admin can delete one on request
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const q = String(url.searchParams.get('q') || '').replace(/[^A-Za-z0-9.-]/g, '').slice(0, 32);
    const r = await env.DB.prepare(`SELECT st.id, st.student_ref, st.display_name, st.last_login, (SELECT COUNT(*) FROM class_students cs WHERE cs.student_id=st.id AND cs.status='approved') AS classes
      FROM students st WHERE st.school_id=? AND (?='' OR st.student_ref LIKE ? || '%') ORDER BY st.student_ref LIMIT 50`).bind(s.id, q, q).all();
    return out({ students: r.results });
  },
  async 'POST /v2/admin/student/pin'(req, env, out) {            // review 5 Dec: the school admin gives any student of the school a new PIN; shown once
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    if (s.status !== 'active') return out({ error: 'school_' + s.status }, 403);         // review 5 Dec: no new sign-ins while paused
    if (!(await limit(env, 'apin:' + s.id, 60, 3600))) return out({ error: 'slow_down' }, 429);
    const sid = Number((await readBody(req)).student_id); if (!Number.isInteger(sid)) return out({ error: 'bad_input' }, 400);
    const st = await env.DB.prepare('SELECT id, student_ref FROM students WHERE id=? AND school_id=?').bind(sid, s.id).first();
    if (!st) return out({ error: 'not_found' }, 404);
    const pin = newPin(), salt = hex(16);
    await env.DB.prepare('UPDATE students SET pin_hash=?, pin_salt=?, failed_count=0, locked_until=0 WHERE id=? AND school_id=?').bind(await pinHash(pin, salt), salt, sid, s.id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE student_id=?').bind(sid).run();
    await env.DB.batch(clearTries(env, s.code, st.student_ref));
    await audit(env, s.id, 'school_admin', null, 'pin.reset', 'student:' + sid);
    return out({ pin, note: 'Shown once.' });
  },
  async 'POST /v2/admin/student/delete'(req, env, out) {         // delete a student and everything about them (Privacy Act request, or a student who left)
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), sid = Number(b.student_id); if (!Number.isInteger(sid)) return out({ error: 'bad_input' }, 400);
    const st = await env.DB.prepare('SELECT id FROM students WHERE id=? AND school_id=?').bind(sid, s.id).first();
    if (!st) return out({ error: 'not_found' }, 404);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE student_id=?').bind(sid), env.DB.prepare('DELETE FROM progress WHERE student_id=?').bind(sid),
      env.DB.prepare('DELETE FROM submissions WHERE student_id=?').bind(sid), env.DB.prepare('DELETE FROM class_students WHERE student_id=?').bind(sid),
      env.DB.prepare('UPDATE usage_events SET student_id=NULL WHERE student_id=?').bind(sid), env.DB.prepare('DELETE FROM students WHERE id=? AND school_id=?').bind(sid, s.id)]);
    await audit(env, s.id, 'school_admin', null, 'student.delete', 'student:' + sid);
    return out({ ok: true });
  },
  // ---- 4.42: deleting a whole class (the end of a year or a class made by mistake). Student accounts stay with the school. ----
  async 'POST /v2/teacher/class/delete'(req, env, out) {          // { class_id, name } ; the class name typed again confirms it
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id); if (!Number.isInteger(cid)) return out({ error: 'bad_input' }, 400);
    const c = await env.DB.prepare('SELECT id, name FROM classes WHERE id=? AND teacher_id=?').bind(cid, t.id).first();
    if (!c) return out({ error: 'not_found' }, 404);
    if (String(b.name || '').trim() !== c.name) return out({ error: 'name_mismatch' }, 400);
    await deleteClass(env, cid, t.school_id);
    await audit(env, t.school_id, 'teacher', t.id, 'class.delete', 'class:' + cid);
    return out({ ok: true });
  },
  async 'GET /v2/admin/classes'(req, env, out) {                 // every class in the school, with its teacher and size
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const r = await env.DB.prepare(`SELECT c.id, c.name, c.year_level, t.name AS teacher, (SELECT COUNT(*) FROM class_students cs WHERE cs.class_id=c.id AND cs.status='approved') AS students
      FROM classes c JOIN teachers t ON t.id=c.teacher_id WHERE c.school_id=? ORDER BY c.year_level, c.name`).bind(s.id).all();
    return out({ classes: r.results });
  },
  async 'POST /v2/admin/class/delete'(req, env, out) {           // { class_id, name }
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id); if (!Number.isInteger(cid)) return out({ error: 'bad_input' }, 400);
    const c = await env.DB.prepare('SELECT id, name FROM classes WHERE id=? AND school_id=?').bind(cid, s.id).first();
    if (!c) return out({ error: 'not_found' }, 404);
    if (String(b.name || '').trim() !== c.name) return out({ error: 'name_mismatch' }, 400);
    await deleteClass(env, cid, s.id);
    await audit(env, s.id, 'school_admin', null, 'class.delete', 'class:' + cid);
    return out({ ok: true });
  },
  async 'GET /v2/student/summary'(req, env, out) {               // the student's own page: chapters done per term, and the latest ones
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    const me = await env.DB.prepare('SELECT st.student_ref, st.display_name, sc.code AS school, sc.name AS school_name FROM students st JOIN schools sc ON sc.id=st.school_id WHERE st.id=?').bind(s.id).first();
    const units = (await env.DB.prepare("SELECT unit, COUNT(*) AS chapters, MAX(done_at) AS last FROM progress WHERE student_id=? AND step='*' GROUP BY unit ORDER BY last DESC").bind(s.id).all()).results;
    const recent = (await env.DB.prepare("SELECT unit, mission, done_at FROM progress WHERE student_id=? AND step='*' ORDER BY done_at DESC LIMIT 10").bind(s.id).all()).results;
    const open = (await env.DB.prepare(`SELECT DISTINCT ct.unit FROM class_terms ct JOIN class_students cs ON cs.class_id=ct.class_id WHERE cs.student_id=? AND cs.status='approved' AND ct.is_open=1`).bind(s.id).all()).results.map((x) => x.unit);
    return out({ me, units, recent, open });
  },
  async 'GET /v2/student/progress'(req, env, out, url) {
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    const unit = url.searchParams.get('unit') || 'y9t1'; if (!RE.unit.test(unit)) return out({ error: 'bad_input' }, 400);
    const r = await env.DB.prepare('SELECT mission, step, done_at FROM progress WHERE student_id=? AND unit=?').bind(s.id, unit).all();
    return out({ unit, rows: r.results });
  },
  async 'GET /v2/student/terms'(req, env, out) {                    // open terms across the student's approved classes, for fm_term_access
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    const r = await env.DB.prepare(`SELECT DISTINCT ct.unit FROM class_students cs JOIN class_terms ct ON ct.class_id=cs.class_id
      WHERE cs.student_id=? AND cs.status='approved' AND ct.is_open=1 ORDER BY ct.unit`).bind(s.id).all();
    return out({ units: r.results.map(x => x.unit) });
  },
  async 'POST /v2/student/logout'(req, env, out) {                  // ends this device's session (4.23 Studio sign-out)
    const k = bearer(req);
    if (k.startsWith('st_')) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(k)).run();
    return out({ ok: true });
  },
  async 'POST /v2/student/submit'(req, env, out) {                  // optional build log, only when the student presses send
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    if (!(await lim(env, 'sub-st:' + s.id, LIM.submitStudent))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), unit = b.unit || 'y9t1', text = String(b.body || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 2000);
    if (!str(RE.unit, unit) || !str(RE.mission, b.mission) || !text.trim()) return out({ error: 'bad_input' }, 400);
    if (!(await termOpen(env, s.id, unit))) return out({ error: 'term_closed' }, 403);
    await env.DB.prepare('INSERT INTO submissions(student_id,unit,mission,body,submitted_at) VALUES(?,?,?,?,?) ON CONFLICT(student_id,unit,mission) DO UPDATE SET body=excluded.body, submitted_at=excluded.submitted_at')
      .bind(s.id, unit, b.mission, text, now()).run();
    return out({ ok: true });
  },

  // usage events: event names only, no free text, no names
  async 'POST /v2/event'(req, env, out) {
    if (!(await lim(env, 'event-ip:' + await ipKey(req), LIM.eventIp))) return out({ error: 'slow_down' }, 429);
    const s = await asStudent(req, env);
    if (s ? !(await lim(env, 'event-st:' + s.id, LIM.eventStudent)) : !(await lim(env, 'event-anon:' + await ipKey(req), LIM.eventAnon))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req);
    if (!str(RE.event, b.event)) return out({ error: 'bad_input' }, 400);
    const unit = str(RE.unit, b.unit) ? b.unit : null, mission = str(RE.mission, b.mission) ? b.mission : null, step = str(RE.step, b.step) ? b.step : null;
    const device = ['phone', 'tablet', 'desktop'].includes(b.device) ? b.device : null, ver = str(/^[0-9A-Za-z._-]{1,16}$/, b.app_version) ? b.app_version : null;
    await env.DB.prepare('INSERT INTO usage_events(at,school_id,student_id,event,unit,mission,step,device,app_version) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(now(), s?.school_id ?? null, s?.id ?? null, b.event, unit, mission, step, device, ver).run();
    return out({ ok: true });
  }
};
