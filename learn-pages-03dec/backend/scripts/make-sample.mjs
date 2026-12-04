// Makes SAMPLE data for testing: 2 schools, 2 teachers each, 2 classes each, 30 sample students each.
// Writes seed-sample.sql (load it into the local database) and sample-logins.csv (keys and PINs for testing).
// Everything here is fake. Real student IDs arrive later through the school admin page.
// Usage: node scripts/make-sample.mjs [outDir]
import { randomBytes, randomInt, createHash, pbkdf2Sync } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || '.';
mkdirSync(out, { recursive: true });
const sha = (s) => createHash('sha256').update(s).digest('hex');
const key = (prefix) => prefix + randomBytes(24).toString('hex');
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const now = Math.floor(Date.now() / 1000);

// Class join code: 6 characters, no look-alikes (no 0/O, 1/I/L).
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function joinCode() {
  let c = '';
  for (let i = 0; i < 6; i++) c += CODE_CHARS[randomInt(0, CODE_CHARS.length)];
  return c;
}

// Same parameters the Worker will use (WebCrypto PBKDF2, SHA-256, 100000 iterations).
function pinHash(pin) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, 100000, 32, 'sha256');
  return { hash: hash.toString('hex'), salt: salt.toString('hex') };
}

const schools = [
  { code: 'HCSTEST', name: 'Sample School A', prefix: 'A', teachers: ['Sample Teacher A1', 'Sample Teacher A2'] },
  { code: 'SAMPLEB', name: 'Sample School B', prefix: 'B', teachers: ['Sample Teacher B1', 'Sample Teacher B2'] },
];
const FIRST = ['Aroha', 'Ben', 'Chloe', 'Dev', 'Eli', 'Fia', 'Gia', 'Hemi', 'Isla', 'Jai', 'Kai', 'Lia', 'Mia', 'Noa', 'Ollie'];
const MISSIONS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'];

const sql = ['PRAGMA foreign_keys = ON;'];
const csv = ['school_code,role,name_or_id,secret'];

schools.forEach((s, si) => {
  const sid = si + 1;
  const adminKey = key('ak_');
  sql.push(`INSERT INTO schools (id, code, name, status, admin_hash, contact_email, created_at, approved_at) VALUES (${sid}, ${q(s.code)}, ${q(s.name)}, 'active', ${q(sha(adminKey))}, ${q('admin@' + s.code.toLowerCase() + '.example')}, ${now}, ${now});`);
  csv.push(`${s.code},school_admin,${s.name},${adminKey}`);

  s.teachers.forEach((t, ti) => {
    const tid = si * 2 + ti + 1;
    const tk = key('tk_');
    sql.push(`INSERT INTO teachers (id, school_id, name, key_hash, created_at) VALUES (${tid}, ${sid}, ${q(t)}, ${q(sha(tk))}, ${now});`);
    csv.push(`${s.code},teacher,${t},${tk}`);
    const cid = tid; // one class per teacher
    const jc = joinCode();
    sql.push(`INSERT INTO classes (id, school_id, teacher_id, name, year_level, join_code, created_at) VALUES (${cid}, ${sid}, ${tid}, ${q('9' + 'AB'[ti] + ' Electronics')}, 9, ${q(jc)}, ${now});`);
    csv.push(`${s.code},class_join_code,${'9' + 'AB'[ti] + ' Electronics'},${jc}`);
  });

  // Two students per school who asked to join class 1 themselves and wait for the teacher.
  for (let k = 1; k <= 2; k++) {
    const stuId = 100 + si * 10 + k;
    const ref = `${s.prefix}2026${String(900 + k)}`;
    const pin = String(randomInt(0, 10000)).padStart(4, '0');
    const { hash, salt } = pinHash(pin);
    sql.push(`INSERT INTO students (id, school_id, student_ref, display_name, source, pin_hash, pin_salt, created_at) VALUES (${stuId}, ${sid}, ${q(ref)}, ${q('Waiting ' + k)}, 'self', ${q(hash)}, ${q(salt)}, ${now});`);
    sql.push(`INSERT INTO class_students (class_id, student_id, school_id, status, requested_at) VALUES (${si * 2 + 1}, ${stuId}, ${sid}, 'pending', ${now});`);
    csv.push(`${s.code},student_pending,${ref},${pin}`);
  }

  for (let n = 1; n <= 30; n++) {
    const stuId = si * 30 + n;
    const ref = `${s.prefix}2026${String(n).padStart(3, '0')}`;
    const pin = String(randomInt(0, 10000)).padStart(4, '0');
    const { hash, salt } = pinHash(pin);
    const name = FIRST[(n - 1) % FIRST.length] + ' ' + String.fromCharCode(64 + ((n * 7) % 26 || 26)) + '.';
    sql.push(`INSERT INTO students (id, school_id, student_ref, display_name, pin_hash, pin_salt, created_at) VALUES (${stuId}, ${sid}, ${q(ref)}, ${q(name)}, ${q(hash)}, ${q(salt)}, ${now});`);
    const classId = si * 2 + (n <= 15 ? 1 : 2);
    sql.push(`INSERT INTO class_students (class_id, student_id, school_id) VALUES (${classId}, ${stuId}, ${sid});`);
    csv.push(`${s.code},student,${ref},${pin}`);
    // some sample progress so the teacher page has something to show
    const done = randomInt(0, 7);
    for (let m = 0; m < done; m++) {
      sql.push(`INSERT INTO progress (student_id, unit, mission, step, done_at) VALUES (${stuId}, 'y9t1', ${q(MISSIONS[m])}, '*', ${now - randomInt(0, 86400 * 5)});`);
    }
    if (done < 6 && n % 3 === 0) {
      sql.push(`INSERT INTO progress (student_id, unit, mission, step, done_at) VALUES (${stuId}, 'y9t1', ${q(MISSIONS[done])}, 'build', ${now - randomInt(0, 3600)});`);
    }
  }
});

writeFileSync(join(out, 'seed-sample.sql'), sql.join('\n') + '\n');
writeFileSync(join(out, 'sample-logins.csv'), csv.join('\n') + '\n');
console.log(`Wrote ${join(out, 'seed-sample.sql')} (${sql.length} statements) and ${join(out, 'sample-logins.csv')} (${csv.length - 1} logins).`);
