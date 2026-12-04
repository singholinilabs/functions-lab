// Function Machines class-progress API. Cloudflare Worker + D1.
// Endpoints: POST /api/class (admin) | POST /api/join | POST /api/progress | GET /api/progress | POST /api/submit (optional) | GET /api/teacher
const MAX_STUDENTS = 60, MAX_ROWS = 400, MAX_BATCH = 20;
const NICK = /^[A-Za-z0-9][A-Za-z0-9 _-]{1,19}$/, KEYID = /^m[0-9]{1,2}$/, STEP = /^(\*|[a-z0-9_-]{1,24})$/;
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const enc = new TextEncoder();
async function sha(s){ const b = await crypto.subtle.digest('SHA-256', enc.encode(s)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function rand(n){ const a=new Uint8Array(n); crypto.getRandomValues(a); return a; }
const hex = n => [...rand(n)].map(x=>x.toString(16).padStart(2,'0')).join('');
function classCode(){ const a=rand(8); let s=''; for(let i=0;i<8;i++){ s+=ALPHA[a[i]%32]; if(i===3) s+='-'; } return s; }
function safeEq(a,b){ if(a.length!==b.length) return false; let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0; }
const bearer = r => { const h=r.headers.get('Authorization')||''; return h.startsWith('Bearer ')?h.slice(7).trim():''; };

export default {
  async fetch(req, env){
    const url = new URL(req.url), origin = req.headers.get('Origin')||'';
    const cors = { 'Access-Control-Allow-Origin': origin && origin===env.ALLOWED_ORIGIN ? origin : 'null',
      'Access-Control-Allow-Headers':'Authorization, Content-Type', 'Access-Control-Allow-Methods':'GET, POST, OPTIONS', 'Vary':'Origin', 'Cache-Control':'no-store' };
    const out = (o, s=200) => new Response(JSON.stringify(o), { status:s, headers:{ ...cors, 'Content-Type':'application/json' } });
    if (req.method==='OPTIONS') return new Response(null, { status:204, headers:cors });
    try {
      const p = url.pathname;
      if (p==='/api/class' && req.method==='POST') return await createClass(req, env, out);
      if (p==='/api/join' && req.method==='POST') return await join(req, env, out);
      if (p==='/api/progress' && req.method==='POST') return await save(req, env, out);
      if (p==='/api/progress' && req.method==='GET') return await mine(req, env, out);
      if (p==='/api/submit' && req.method==='POST') return await submit(req, env, out);
      if (p==='/api/teacher' && req.method==='GET') return await teacher(req, env, out, url);
      return out({ error:'not_found' }, 404);
    } catch(e){ return out({ error:'server_error' }, 500); }
  }
};
async function body(req){ const t = await req.text(); if (t.length>8000) throw new Error('big'); try{ return JSON.parse(t||'{}'); }catch{ return {}; } }

async function createClass(req, env, out){
  if (!env.ADMIN_SECRET || !safeEq(await sha(bearer(req)), await sha(env.ADMIN_SECRET))) return out({ error:'forbidden' }, 403);
  const b = await body(req), name = String(b.name||'').trim().slice(0,60);
  if (!name) return out({ error:'name_required' }, 400);
  const teacherKey = 'tk_'+hex(24), th = await sha(teacherKey);
  for (let i=0;i<5;i++){
    const code = classCode();
    try { await env.DB.prepare('INSERT INTO classes (code,name,teacher_hash,created_at) VALUES (?,?,?,?)').bind(code,name,th,Date.now()).run(); return out({ code, name, teacherKey }, 201); }
    catch(e){ if(!String(e).includes('UNIQUE')) throw e; }
  }
  return out({ error:'try_again' }, 500);
}
async function join(req, env, out){
  const b = await body(req), code = String(b.code||'').toUpperCase().replace(/\s/g,''), nick = String(b.nickname||'').trim();
  if (!NICK.test(nick)) return out({ error:'bad_nickname' }, 400);
  const cls = await env.DB.prepare('SELECT id,name FROM classes WHERE code=?').bind(code).first();
  if (!cls) return out({ error:'unknown_class' }, 404);
  const n = await env.DB.prepare('SELECT COUNT(*) c FROM students WHERE class_id=?').bind(cls.id).first();
  if (n.c >= MAX_STUDENTS) return out({ error:'class_full' }, 409);
  const token = 'st_'+hex(24);
  try { await env.DB.prepare('INSERT INTO students (class_id,nickname,token_hash,created_at) VALUES (?,?,?,?)').bind(cls.id,nick,await sha(token),Date.now()).run(); }
  catch(e){ if(String(e).includes('UNIQUE')) return out({ error:'nickname_taken' }, 409); throw e; }
  return out({ token, className: cls.name, nickname: nick }, 201);
}
async function student(req, env){ const t=bearer(req); if(!t) return null; return await env.DB.prepare('SELECT id FROM students WHERE token_hash=?').bind(await sha(t)).first(); }
async function save(req, env, out){
  const s = await student(req, env); if(!s) return out({ error:'unauthorised' }, 401);
  const b = await body(req), items = Array.isArray(b.items)?b.items.slice(0,MAX_BATCH):[];
  const ok = items.filter(i=>i && KEYID.test(String(i.m)) && STEP.test(String(i.s)));
  if (!ok.length) return out({ saved:0 });
  const c = await env.DB.prepare('SELECT COUNT(*) c FROM progress WHERE student_id=?').bind(s.id).first();
  if (c.c + ok.length > MAX_ROWS) return out({ error:'too_many_rows' }, 429);
  const now = Date.now(), st = env.DB.prepare('INSERT OR IGNORE INTO progress (student_id,mission,step,done_at) VALUES (?,?,?,?)');
  await env.DB.batch(ok.map(i=>st.bind(s.id,String(i.m),String(i.s),now)));
  return out({ saved: ok.length });
}
async function submit(req, env, out){
  const s = await student(req, env); if(!s) return out({ error:'unauthorised' }, 401);
  const b = await body(req), m = String(b.m||''), text = String(b.text||'').trim().slice(0,2000);
  if (!KEYID.test(m) || !text) return out({ error:'bad_request' }, 400);
  await env.DB.prepare('INSERT INTO submissions (student_id,mission,body,submitted_at) VALUES (?,?,?,?) ON CONFLICT(student_id,mission) DO UPDATE SET body=excluded.body, submitted_at=excluded.submitted_at').bind(s.id,m,text,Date.now()).run();
  return out({ saved:1 });
}
async function mine(req, env, out){
  const s = await student(req, env); if(!s) return out({ error:'unauthorised' }, 401);
  const r = await env.DB.prepare('SELECT mission m, step s FROM progress WHERE student_id=?').bind(s.id).all();
  return out({ items: r.results });
}
async function teacher(req, env, out, url){
  const code = (url.searchParams.get('code')||'').toUpperCase(), key = bearer(req);
  const cls = await env.DB.prepare('SELECT id,name,teacher_hash FROM classes WHERE code=?').bind(code).first();
  if (!cls || !key || !safeEq(await sha(key), cls.teacher_hash)) return out({ error:'forbidden' }, 403);
  const rows = await env.DB.prepare(`SELECT st.nickname n, p.mission m, p.step s, p.done_at t FROM students st LEFT JOIN progress p ON p.student_id=st.id WHERE st.class_id=? ORDER BY st.nickname`).bind(cls.id).all();
  const by = {};
  for (const r of rows.results){ const o = by[r.n] ||= { nickname:r.n, missionsDone:[], steps:{}, last:0 }; if(r.m){ if(r.s==='*') o.missionsDone.push(r.m); else (o.steps[r.m] ||= []).push(r.s); o.last=Math.max(o.last,r.t); } }
  const subs = await env.DB.prepare('SELECT st.nickname n, sb.mission m, sb.body b, sb.submitted_at t FROM submissions sb JOIN students st ON st.id=sb.student_id WHERE st.class_id=? ORDER BY sb.submitted_at DESC').bind(cls.id).all();
  return out({ className: cls.name, students: Object.values(by), submissions: subs.results });
}
