// Function Machines v2 API: multi-school. Cloudflare Worker + D1. Schema: schema-v2.sql.
// Levels: owner (ADMIN_SECRET) > school admin (ak_ key) > teacher (tk_ key) > student (session token st_).
// Keys and PINs are never stored, only hashes. No student emails. All routes live under /v2/.
const ITER = 100000;                       // PBKDF2 iterations (Workers WebCrypto maximum, confirmed by running it)
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const SESSION_SECS = 14 * 86400, LOCK_AFTER = 5, LOCK_SECS = 900, MAX_ADD = 30;
const RE = { school: /^[A-Z0-9]{3,12}$/, ref: /^[A-Za-z0-9._-]{3,32}$/, pin: /^[0-9]{4,8}$/, unit: /^y[0-9]{1,2}t[0-9]$/,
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
function code(n) { const a = rand(n); let s = ''; for (let i = 0; i < n; i++) s += ALPHA[a[i] % 32]; return s; }
function newPin() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); }
async function readBody(req) { const t = await req.text(); if (t.length > 20000) throw new Error('big'); try { return JSON.parse(t || '{}'); } catch { return {}; } }
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

async function limit(env, bucket, max, windowSecs) {          // fixed-window counter; true = allowed
  const t = now(), row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE bucket=?').bind(bucket).first();
  if (!row || t - row.window_start >= windowSecs) {
    await env.DB.prepare('INSERT INTO rate_limits(bucket,window_start,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET window_start=?, count=1').bind(bucket, t, t).run();
    return true;
  }
  if (row.count >= max) return false;
  await env.DB.prepare('UPDATE rate_limits SET count=count+1 WHERE bucket=?').bind(bucket).run();
  return true;
}
const audit = (env, school, type, actor, action, target) =>
  env.DB.prepare('INSERT INTO audit_log(at,school_id,actor_type,actor_id,action,target) VALUES(?,?,?,?,?,?)').bind(now(), school ?? null, type, actor ?? null, action, target ?? null).run();
const ipKey = async req => (await sha(req.headers.get('CF-Connecting-IP') || 'local')).slice(0, 16);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = { 'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : 'null',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Vary': 'Origin', 'Cache-Control': 'no-store' };
    const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const key = req.method + ' ' + url.pathname;
      const route = ROUTES[key];
      if (!route) return out({ error: 'not_found' }, 404);
      return await route(req, env, out, url);
    } catch (e) { return out({ error: 'server_error' }, 500); }
  }
};

// ---------- auth ----------
async function asOwner(req, env) { return !!env.ADMIN_SECRET && safeEq(await sha(bearer(req)), await sha(env.ADMIN_SECRET)); }
async function asSchoolAdmin(req, env) {
  const k = bearer(req); if (!k.startsWith('ak_')) return null;
  return await env.DB.prepare('SELECT * FROM schools WHERE admin_hash=?').bind(await sha(k)).first();
}
async function asTeacher(req, env) {
  const k = bearer(req); if (!k.startsWith('tk_')) return null;
  const t = await env.DB.prepare(`SELECT t.id, t.name, t.school_id, s.status AS school_status FROM teachers t JOIN schools s ON s.id=t.school_id WHERE t.key_hash=? AND t.active=1`).bind(await sha(k)).first();
  if (t && t.school_status === 'active') env.DB.prepare('UPDATE teachers SET last_seen=? WHERE id=?').bind(now(), t.id).run();
  return t && t.school_status === 'active' ? t : null;
}
async function asStudent(req, env) {
  const k = bearer(req); if (!k.startsWith('st_')) return null;
  return await env.DB.prepare(`SELECT st.id, st.school_id FROM sessions se JOIN students st ON st.id=se.student_id JOIN schools s ON s.id=st.school_id
    WHERE se.token_hash=? AND se.expires_at>? AND st.active=1 AND s.status='active'`).bind(await sha(k), now()).first();
}

// ---------- routes ----------
const ROUTES = {
  // public: a school registers and waits for the owner to approve
  async 'POST /v2/school/signup'(req, env, out) {
    if (!(await limit(env, 'signup:' + await ipKey(req), 3, 86400))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), c = String(b.code || '').toUpperCase().trim(), name = clean(b.name, 80), email = clean(b.contact_email, 120);
    if (!RE.school.test(c) || !name) return out({ error: 'bad_input' }, 400);
    const adminKey = 'ak_' + hex(24);
    try {
      await env.DB.prepare('INSERT INTO schools(code,name,status,admin_hash,contact_email,created_at) VALUES(?,?,?,?,?,?)').bind(c, name, 'pending', await sha(adminKey), email || null, now()).run();
    } catch { return out({ error: 'code_taken' }, 409); }
    await audit(env, null, 'system', null, 'school.signup', 'code:' + c);
    return out({ school_code: c, admin_key: adminKey, status: 'pending', note: 'Save this key now. It is shown once. Your school is active after the owner approves it.' }, 201);
  },

  // owner
  async 'GET /v2/owner/schools'(req, env, out) {
    if (!(await asOwner(req, env))) return out({ error: 'forbidden' }, 403);
    const r = await env.DB.prepare(`SELECT s.id, s.code, s.name, s.status, s.contact_email, s.created_at, s.approved_at,
      (SELECT COUNT(*) FROM teachers WHERE school_id=s.id) AS teachers, (SELECT COUNT(*) FROM students WHERE school_id=s.id) AS students
      FROM schools s ORDER BY s.created_at DESC`).all();
    return out({ schools: r.results });
  },
  async 'POST /v2/owner/school/status'(req, env, out) {
    if (!(await asOwner(req, env))) return out({ error: 'forbidden' }, 403);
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
  async 'POST /v2/admin/teacher/active'(req, env, out) {
    const s = await asSchoolAdmin(req, env); if (!s) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), id = Number(b.teacher_id), on = b.active ? 1 : 0;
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
  async 'POST /v2/teacher/students'(req, env, out) {                // add students by school ID; new ones get a PIN shown once
    const t = await asTeacher(req, env); if (!t) return out({ error: 'forbidden' }, 403);
    const b = await readBody(req), cid = Number(b.class_id), list = Array.isArray(b.students) ? b.students : [];
    if (!list.length || list.length > MAX_ADD) return out({ error: 'bad_input', max: MAX_ADD }, 400);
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
    const sid = Number((await readBody(req)).student_id);
    const ok = await env.DB.prepare(`SELECT 1 AS x FROM class_students cs JOIN classes c ON c.id=cs.class_id WHERE cs.student_id=? AND c.teacher_id=? AND cs.status='approved'`).bind(sid, t.id).first();
    if (!ok) return out({ error: 'not_found' }, 404);
    const pin = newPin(), salt = hex(16);
    await env.DB.prepare('UPDATE students SET pin_hash=?, pin_salt=?, failed_count=0, locked_until=0 WHERE id=?').bind(await pinHash(pin, salt), salt, sid).run();
    await env.DB.prepare('DELETE FROM sessions WHERE student_id=?').bind(sid).run();
    await audit(env, t.school_id, 'teacher', t.id, 'pin.reset', 'student:' + sid);
    return out({ pin, note: 'Shown once.' });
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

  // student
  async 'POST /v2/student/login'(req, env, out) {
    const b = await readBody(req), sc = String(b.school || '').toUpperCase().trim(), ref = clean(b.ref, 32), pin = String(b.pin || '');
    if (!RE.school.test(sc) || !RE.ref.test(ref) || !RE.pin.test(pin)) return out({ error: 'invalid_login' }, 401);
    const ip = await ipKey(req);
    if (!(await limit(env, 'login-ip:' + ip, 30, 600)) || !(await limit(env, `login-id:${sc}:${ref}`, 15, 600))) return out({ error: 'slow_down' }, 429);
    const st = await env.DB.prepare(`SELECT st.*, s.status AS school_status FROM students st JOIN schools s ON s.id=st.school_id WHERE s.code=? AND st.student_ref=?`).bind(sc, ref).first();
    if (!st) { await pinHash(pin, '00'.repeat(16)); return out({ error: 'invalid_login' }, 401); }   // same work either way, so timing does not reveal IDs
    if (st.locked_until > now()) return out({ error: 'locked', retry_after: st.locked_until - now() }, 429);
    const good = safeEq(await pinHash(pin, st.pin_salt), st.pin_hash);
    if (!good) {
      const f = st.failed_count + 1;
      await env.DB.prepare('UPDATE students SET failed_count=?, locked_until=? WHERE id=?').bind(f >= LOCK_AFTER ? 0 : f, f >= LOCK_AFTER ? now() + LOCK_SECS : 0, st.id).run();
      return out({ error: 'invalid_login' }, 401);
    }
    if (!st.active || st.school_status !== 'active') return out({ error: 'account_off' }, 403);
    const ok = await env.DB.prepare(`SELECT 1 AS x FROM class_students WHERE student_id=? AND status='approved' LIMIT 1`).bind(st.id).first();
    if (!ok) return out({ error: 'waiting_for_teacher' }, 403);        // only said after the right PIN
    const tok = 'st_' + hex(24), t = now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO sessions(token_hash,student_id,created_at,expires_at) VALUES(?,?,?,?)').bind(await sha(tok), st.id, t, t + SESSION_SECS),
      env.DB.prepare('UPDATE students SET failed_count=0, locked_until=0, last_login=? WHERE id=?').bind(t, st.id),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at<?').bind(t)]);
    return out({ token: tok, display_name: st.display_name, expires_in: SESSION_SECS });
  },
  async 'POST /v2/student/join'(req, env, out) {                    // self-join request, waits for the teacher
    const ip = await ipKey(req);
    if (!(await limit(env, 'join-ip:' + ip, 10, 3600))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), sc = String(b.school || '').toUpperCase().trim(), jc = String(b.join_code || '').toUpperCase().replace(/[\s-]/g, ''),
      ref = clean(b.ref, 32), pin = String(b.pin || ''), dn = clean(b.name, 40) || null;
    if (!RE.school.test(sc) || !RE.join.test(jc) || !RE.ref.test(ref) || !RE.pin.test(pin)) return out({ error: 'bad_input' }, 400);
    const c = await env.DB.prepare(`SELECT c.id, c.school_id, s.max_pending, s.max_students FROM classes c JOIN schools s ON s.id=c.school_id
      WHERE s.code=? AND s.status='active' AND c.join_code=?`).bind(sc, jc).first();
    if (!c) return out({ error: 'no_such_class' }, 404);             // same answer for wrong school code or wrong class code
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
    const b = await readBody(req), unit = b.unit || 'y9t1', items = Array.isArray(b.items) ? b.items.slice(0, 20) : [];
    if (!RE.unit.test(unit)) return out({ error: 'bad_input' }, 400);
    const stmts = items.filter(i => RE.mission.test(i.mission) && RE.step.test(i.step))
      .map(i => env.DB.prepare('INSERT OR IGNORE INTO progress(student_id,unit,mission,step,done_at) VALUES(?,?,?,?,?)').bind(s.id, unit, i.mission, i.step, now()));
    if (stmts.length) await env.DB.batch(stmts);
    return out({ saved: stmts.length });
  },
  async 'GET /v2/student/progress'(req, env, out, url) {
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    const unit = url.searchParams.get('unit') || 'y9t1'; if (!RE.unit.test(unit)) return out({ error: 'bad_input' }, 400);
    const r = await env.DB.prepare('SELECT mission, step, done_at FROM progress WHERE student_id=? AND unit=?').bind(s.id, unit).all();
    return out({ unit, rows: r.results });
  },
  async 'POST /v2/student/submit'(req, env, out) {                  // optional build log, only when the student presses send
    const s = await asStudent(req, env); if (!s) return out({ error: 'forbidden' }, 401);
    const b = await readBody(req), unit = b.unit || 'y9t1', text = String(b.body || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 2000);
    if (!RE.unit.test(unit) || !RE.mission.test(b.mission) || !text.trim()) return out({ error: 'bad_input' }, 400);
    await env.DB.prepare('INSERT INTO submissions(student_id,unit,mission,body,submitted_at) VALUES(?,?,?,?,?) ON CONFLICT(student_id,unit,mission) DO UPDATE SET body=excluded.body, submitted_at=excluded.submitted_at')
      .bind(s.id, unit, b.mission, text, now()).run();
    return out({ ok: true });
  },

  // usage events: event names only, no free text, no names
  async 'POST /v2/event'(req, env, out) {
    if (!(await limit(env, 'event:' + await ipKey(req), 120, 60))) return out({ error: 'slow_down' }, 429);
    const b = await readBody(req), s = await asStudent(req, env);
    if (!RE.event.test(b.event || '')) return out({ error: 'bad_input' }, 400);
    const unit = RE.unit.test(b.unit || '') ? b.unit : null, mission = RE.mission.test(b.mission || '') ? b.mission : null, step = RE.step.test(b.step || '') ? b.step : null;
    const device = ['phone', 'tablet', 'desktop'].includes(b.device) ? b.device : null, ver = /^[0-9A-Za-z._-]{1,16}$/.test(b.app_version || '') ? b.app_version : null;
    await env.DB.prepare('INSERT INTO usage_events(at,school_id,student_id,event,unit,mission,step,device,app_version) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(now(), s?.school_id ?? null, s?.id ?? null, b.event, unit, mission, step, device, ver).run();
    return out({ ok: true });
  }
};
