// DEMO data for the dashboards (5 Dec 2026): 5 schools, each with 2 classes of 30 students, a term of progress,
// sign-ins and app usage, sample price plans and sample monthly costs. Every school code starts with DEMO and every
// name with "Demo:", so demo data is easy to see and to delete. Nothing here is real.
//   node scripts/make-demo.mjs [outDir]   writes seed-demo.sql and demo-logins.csv (both git-ignored)
//   load:  npx wrangler d1 execute <db> --local ... --file seed-demo.sql   (after schema-v2.sql)
//   remove: DELETE FROM schools WHERE code LIKE 'DEMO%';   (classes, students and progress go with it)
import { randomBytes, createHash, pbkdf2Sync } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || '.'; mkdirSync(out, { recursive: true });
let seed = 20261205; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);   // repeatable
const pickInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const sha = (s) => createHash('sha256').update(s).digest('hex');
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const now = Math.floor(Date.now() / 1000), DAY = 86400, TERM_START = now - 42 * DAY;   // term began 6 weeks ago
// One PIN for every demo student (2468), hashed once: 300 slow hashes would take minutes and add nothing for a demo.
const salt = randomBytes(16).toString('hex'), pinHash = pbkdf2Sync('2468', Buffer.from(salt, 'hex'), 100000, 32, 'sha256').toString('hex');
const SCHOOLS = [
  { code: 'DEMOHV', name: 'Demo: Harbour View College', plan: 'premium', price: 2000, mood: 1.25, joined: 120 },
  { code: 'DEMOKR', name: 'Demo: Kauri Ridge High', plan: 'standard', price: 1200, mood: 1.0, joined: 75 },
  { code: 'DEMOTM', name: 'Demo: Te Matau School', plan: 'standard', price: 1200, mood: 0.8, joined: 50 },
  { code: 'DEMOPN', name: 'Demo: Pukeko North College', plan: 'pilot', price: 0, mood: 0.6, joined: 21 },
  { code: 'DEMOWB', name: 'Demo: Westbay Academy', plan: 'premium', price: 2000, mood: 1.1, joined: 9 },
];
const FIRST = ['Aroha', 'Sam', 'Mia', 'Tama', 'Leilani', 'Noah', 'Priya', 'Hemi', 'Grace', 'Wiremu', 'Ava', 'Jayden', 'Sione', 'Ella', 'Kahu', 'Zoe', 'Mateo', 'Ruby', 'Tane', 'Isla', 'Arjun', 'Lucy', 'Manaia', 'Olivia', 'Ethan', 'Kiri', 'Jack', 'Hana', 'Leo', 'Anahera'];
const UNITS = { 9: ['y9t1', 'y9t2'], 10: ['y10t1'] };
const sql = ['-- DEMO data, made by scripts/make-demo.mjs. Remove: DELETE FROM schools WHERE code LIKE \'DEMO%\';'];
const logins = ['kind,school,name,key_or_id,pin'];
let sid = 9000, tid = 9000, cid = 9000, stu = 90000;
for (const s of SCHOOLS) {
  sid++; const ak = 'ak_' + randomBytes(24).toString('hex');
  sql.push(`INSERT INTO schools (id, code, name, status, admin_hash, contact_email, created_at, approved_at) VALUES (${sid}, ${q(s.code)}, ${q(s.name)}, 'active', ${q(sha(ak))}, ${q('office@' + s.code.toLowerCase() + '.demo')}, ${now - s.joined * DAY}, ${now - (s.joined - 1) * DAY});`);
  sql.push(`INSERT INTO school_plans (school_id, plan, price_cents, updated_at) VALUES (${sid}, ${q(s.plan)}, ${s.price}, ${now});`);
  // 4.38 sample renewal dates (one school each: invoice due soon, invoice overdue, trial ending, renewal coming, paid) so the calendar has something to show
  { const dd = (n) => new Date((now + n * DAY) * 1000).toISOString().slice(0, 10), k = SCHOOLS.indexOf(s);
    const set = [[dd(-300), dd(65), null, dd(5), 0], [dd(-330), dd(35), null, dd(-4), 0], [null, null, dd(9), null, 0], [dd(-200), dd(20), null, dd(40), 0], [dd(-100), dd(265), null, dd(-10), 1]][k % 5];
    sql.push(`INSERT INTO school_dates (school_id, plan_start, plan_end, trial_end, invoice_due, invoice_paid, updated_at) VALUES (${sid}, ${set.slice(0, 4).map((x) => x ? q(x) : 'NULL').join(', ')}, ${set[4]}, ${now});`); }
  logins.push(`school_admin,${s.code},${s.name},${ak},`);
  for (const [k, yl] of [[0, 9], [1, 10]]) {
    tid++; const tk = 'tk_' + randomBytes(24).toString('hex'), tname = ['Ms Patel', 'Mr Ngata', 'Mrs Lee', 'Mr Fa\'asavalu', 'Ms Brown', 'Mr Singh', 'Mrs Walker', 'Ms Tui', 'Mr Chen', 'Ms Rangi'][(sid - 9001) * 2 + k];
    sql.push(`INSERT INTO teachers (id, school_id, name, key_hash, created_at, last_seen) VALUES (${tid}, ${sid}, ${q(tname)}, ${q(sha(tk))}, ${now - s.joined * DAY}, ${now - pickInt(0, 3) * DAY});`);
    logins.push(`teacher,${s.code},${tname},${tk},`);
    cid++; const cname = yl === 9 ? '9A Electronics' : '10B Mechatronics';
    sql.push(`INSERT INTO classes (id, school_id, teacher_id, name, year_level, join_code, created_at) VALUES (${cid}, ${sid}, ${tid}, ${q(cname)}, ${yl}, NULL, ${now - 45 * DAY});`);
    const units = UNITS[yl];
    for (const u of units) sql.push(`INSERT INTO class_terms (class_id, school_id, unit, is_open, updated_at, updated_by) VALUES (${cid}, ${sid}, ${q(u)}, 1, ${TERM_START}, ${tid});`);
    for (let i = 0; i < 30; i++) {
      stu++; const ref = s.code.slice(4) + (yl === 9 ? '9' : '10') + String(i + 1).padStart(3, '0'), name = FIRST[i] + ' ' + 'ABCDEFGHKLMNPRSTW'[pickInt(0, 16)];
      // pace in chapters a week: fast, steady, slow, and some who stopped a while ago (stuck). Chapters are spread evenly
      // from the start of the term to today (or to the day they stopped), with a little jitter, so no day gets a pile-up.
      const r = rnd(), pace = (r < 0.2 ? 1.4 : r < 0.7 ? 0.95 : r < 0.9 ? 0.6 : 0.8) * s.mood, stoppedDays = r >= 0.9 ? pickInt(9, 20) : 0;
      const end = now - stoppedDays * DAY - 3600, weeks = (end - TERM_START) / (7 * DAY);
      const done = r < 0.03 ? 0 : Math.min(units.length * 6, Math.round(pace * weeks * (0.8 + rnd() * 0.4))), prog = []; let last = 0;
      for (let c = 0; c < done; c++) {
        const u = units[Math.floor(c / 6)], at = Math.min(end, Math.round(TERM_START + (end - TERM_START) * ((c + 0.5 + (rnd() - 0.5) * 0.6) / done)));
        last = Math.max(last, at);
        prog.push(`INSERT INTO progress (student_id, unit, mission, step, done_at) VALUES (${stu}, ${q(u)}, 'm${(c % 6) + 1}', '*', ${at});`);
      }
      const lastLogin = last ? last + pickInt(0, 2) * 3600 : (rnd() < 0.5 ? null : TERM_START + pickInt(1, 30) * DAY);
      sql.push(`INSERT INTO students (id, school_id, student_ref, display_name, source, pin_hash, pin_salt, created_at, last_login) VALUES (${stu}, ${sid}, ${q(ref)}, ${q(name)}, 'import', ${q(pinHash)}, ${q(salt)}, ${now - 45 * DAY}, ${lastLogin == null ? 'NULL' : lastLogin});`);
      sql.push(`INSERT INTO class_students (class_id, student_id, school_id, status, requested_at) VALUES (${cid}, ${stu}, ${sid}, 'approved', ${now - 45 * DAY});`);
      sql.push(...prog);
      if (i < 2) logins.push(`student,${s.code},${name},${ref},2468`);
      for (let e = 0; e < Math.round(done * 2.5); e++) {
        const at = Math.min(now - 60, TERM_START + pickInt(0, 41) * DAY + pickInt(0, 86399)), dev = rnd() < 0.55 ? 'desktop' : rnd() < 0.6 ? 'tablet' : 'phone';
        const ev = ['page_open', 'step_done', 'mission_done', 'lab_open'][pickInt(0, 3)];
        sql.push(`INSERT INTO usage_events (at, school_id, student_id, event, unit, mission, step, device, app_version) VALUES (${at}, ${sid}, ${stu}, ${q(ev)}, ${q(units[0])}, NULL, NULL, ${q(dev)}, '4.28');`);
      }
    }
  }
}
const month = new Date().toISOString().slice(0, 7);
for (const [item, cents] of [['SAMPLE Cloudflare Workers Paid', 850], ['SAMPLE AI tools', 4000], ['SAMPLE domain and email', 1500]])
  sql.push(`INSERT OR REPLACE INTO owner_costs (month, item, cents) VALUES (${q(month)}, ${q(item)}, ${cents});`);
writeFileSync(join(out, 'seed-demo.sql'), sql.join('\n') + '\n');
writeFileSync(join(out, 'demo-logins.csv'), logins.join('\n') + '\n');
console.log(`demo: ${SCHOOLS.length} schools, ${cid - 9000} classes, ${stu - 90000} students, ${sql.length} SQL lines -> ${join(out, 'seed-demo.sql')}`);
