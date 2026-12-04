"""Checks schema-v2.sql + seed-sample.sql: constraints, school isolation, cascades.
Usage: python3 scripts/check-v2.py   (run from the backend folder)"""
import sqlite3, sys

db = sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys = ON')
db.executescript(open('schema-v2.sql').read())
db.executescript(open('seed-sample.sql').read())
fails = []

def one(sql, *a):
    return db.execute(sql, a).fetchone()[0]

def check(name, ok):
    print(('PASS ' if ok else 'FAIL ') + name)
    if not ok:
        fails.append(name)

def rejects(name, sql, *a):
    try:
        db.execute(sql, a)
        db.rollback()
        check(name, False)
    except sqlite3.IntegrityError:
        check(name, True)

now = 1_800_000_000

# Seed shape
check('2 schools', one('select count(*) from schools') == 2)
check('4 teachers, 4 classes', one('select count(*) from teachers') == 4 and one('select count(*) from classes') == 4)
check('64 students (60 imported + 4 self-join), 64 class links',
      one('select count(*) from students') == 64 and one('select count(*) from class_students') == 64)
check('4 pending requests, 60 approved',
      one("select count(*) from class_students where status='pending'") == 4 and one("select count(*) from class_students where status='approved'") == 60)
check('every class has a join code, all different', one('select count(distinct join_code) from classes') == 4)
check('pending cap defaults to 100', one('select min(max_pending) from schools') == 100)
check('foreign key check clean', db.execute('PRAGMA foreign_key_check').fetchall() == [])

# Isolation between schools
rejects('class cannot use a teacher from another school',
        "insert into classes (school_id, teacher_id, name, created_at) values (1, 3, 'bad', ?)", now)
rejects('student cannot join a class in another school',
        "insert into class_students (class_id, student_id, school_id) values (3, 1, 1)")
rejects('student cannot join a class with the wrong school_id',
        "insert into class_students (class_id, student_id, school_id) values (3, 1, 2)")

# Uniqueness
rejects('same student ID twice in one school',
        "insert into students (school_id, student_ref, pin_hash, pin_salt, created_at) values (1, 'A2026001', 'h', 's', ?)", now)
db.execute("insert into students (school_id, student_ref, pin_hash, pin_salt, created_at) values (2, 'A2026001', 'h', 's', ?)", (now,))
check('same student ID allowed in a different school', True)
db.rollback()
rejects('duplicate school code', "insert into schools (code, name, admin_hash, created_at) values ('HCSTEST', 'x', 'zz', ?)", now)
rejects('duplicate teacher key hash',
        "insert into teachers (school_id, name, key_hash, created_at) select 1, 'x', key_hash, ? from teachers limit 1", now)
rejects('duplicate class name in a school',
        "insert into classes (school_id, teacher_id, name, created_at) values (1, 1, '9A Electronics', ?)", now)

# Value rules
rejects('bad school status', "insert into schools (code, name, status, admin_hash, created_at) values ('NEWSCH', 'x', 'bogus', 'q', ?)", now)
rejects('school code too short', "insert into schools (code, name, admin_hash, created_at) values ('AB', 'x', 'q2', ?)", now)
rejects('student ID too short', "insert into students (school_id, student_ref, pin_hash, pin_salt, created_at) values (1, 'ab', 'h', 's', ?)", now)
rejects('year level out of range', "insert into classes (school_id, teacher_id, name, year_level, created_at) values (1, 1, 'yr', 3, ?)", now)
rejects('bad actor type in audit log', "insert into audit_log (at, actor_type, action) values (?, 'hacker', 'x')", now)

# Self-join (students ask, teacher approves)
rejects('bad class link status', "update class_students set status='maybe' where student_id=101")
rejects('bad student source', "update students set source='web' where id=101")
rejects('two classes cannot share a join code',
        "update classes set join_code=(select join_code from classes where id=2) where id=1")
rejects('join code too short', "update classes set join_code='ab' where id=1")
db.execute('update classes set join_code=NULL where id in (3,4)')
check('several classes may have no join code (closed to self-join)', one('select count(*) from classes where join_code is null') == 2)
db.rollback()
rejects('self-join cannot take an ID that is already registered in that school',
        "insert into students (school_id, student_ref, source, pin_hash, pin_salt, created_at) values (1, 'A2026901', 'self', 'h', 's', ?)", now)
# approve one request, reject the other
db.execute("update class_students set status='approved' where student_id=101")
check('approving a request makes the link approved', one("select status from class_students where student_id=101") == 'approved')
db.execute('delete from class_students where student_id=102')
db.execute('delete from students where id=102')
check('rejecting a request leaves no student, link or progress behind',
      one('select count(*) from students where id=102') == 0 and one('select count(*) from class_students where student_id=102') == 0)
db.execute("insert into students (school_id, student_ref, source, pin_hash, pin_salt, created_at) values (1, 'A2026902', 'self', 'h', 's', ?)", (now,))
check('after a rejection the real student can ask with the same ID', True)
db.rollback()

# Progress and submissions
rejects('same progress row twice',
        "insert into progress (student_id, unit, mission, step, done_at) select student_id, unit, mission, step, done_at from progress limit 1")
db.execute("insert into progress (student_id, unit, mission, step, done_at) values (1, 'y9t2', 'm1', '*', ?)", (now,))
check('same mission id allowed in a different unit', True)
db.rollback()
db.execute("insert or replace into submissions (student_id, unit, mission, body, submitted_at) values (1, 'y9t1', 'm6', 'a', ?)", (now,))
db.execute("insert or replace into submissions (student_id, unit, mission, body, submitted_at) values (1, 'y9t1', 'm6', 'b', ?)", (now,))
check('sending a build log again replaces it', one("select count(*) from submissions where student_id=1 and mission='m6'") == 1)
db.rollback()

# Sessions and cascades
db.execute("insert into sessions (token_hash, student_id, created_at, expires_at) values ('t1', 1, ?, ?)", (now, now + 100))
db.execute("insert into progress (student_id, unit, mission, step, done_at) values (1, 'y9t1', 'm1', 'zz', ?)", (now,))
db.execute("insert into submissions (student_id, unit, mission, body, submitted_at) values (1, 'y9t1', 'm9', 'x', ?)", (now,))
db.execute('delete from students where id = 1')
check('deleting a student removes progress, submissions, sessions and class link',
      one('select count(*) from progress where student_id=1') == 0 and one('select count(*) from submissions where student_id=1') == 0
      and one('select count(*) from sessions where student_id=1') == 0 and one('select count(*) from class_students where student_id=1') == 0)
rejects('cannot delete a teacher who still has a class', 'delete from teachers where id = 1')
db.execute('delete from schools where id = 2')
rem = [one(f'select count(*) from {t} where school_id = 2') for t in ('teachers', 'classes', 'students', 'class_students')]
check('deleting a school removes its teachers, classes, students and links', rem == [0, 0, 0, 0])
check('school 1 untouched by deleting school 2', one('select count(*) from students where school_id=1') == 31)
check('no orphan progress after school delete', one('select count(*) from progress where student_id not in (select id from students)') == 0)
check('foreign key check clean at end', db.execute('PRAGMA foreign_key_check').fetchall() == [])

print(f'\n{len(fails)} failed')
sys.exit(1 if fails else 0)
