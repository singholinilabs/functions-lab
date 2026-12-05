-- Function Machines v2: multi-school store (Cloudflare D1 / SQLite)
-- Levels: owner (you, ADMIN_SECRET in the Worker, no table) > school admin > teacher > student.
-- Privacy: no student emails. A student is a school-issued ID plus an optional short display name
-- the school chooses. Keys and PINs are never stored, only hashes.
--   admin and teacher keys: SHA-256 of a long random key (shown once).
--   student PIN: PBKDF2-SHA256, 100000 iterations, 16-byte random salt per student (hex).
--   student session token: SHA-256 of a long random token.
-- Cross-school safety: composite foreign keys make it impossible to link a class, teacher or
-- student from one school to another school's records.

CREATE TABLE IF NOT EXISTS schools (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 3 AND 12),   -- public, typed by students, e.g. HCS
  name          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended')),
  admin_hash    TEXT NOT NULL UNIQUE,                  -- SHA-256 of the school admin key
  contact_email TEXT,                                  -- school staff contact, not a student
  max_teachers  INTEGER NOT NULL DEFAULT 30,
  max_students  INTEGER NOT NULL DEFAULT 600,
  max_pending   INTEGER NOT NULL DEFAULT 100,          -- cap on join requests waiting for a teacher (stops spam)
  created_at    INTEGER NOT NULL,
  approved_at   INTEGER
);

CREATE TABLE IF NOT EXISTS teachers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  key_hash    TEXT NOT NULL UNIQUE,                    -- SHA-256 of the teacher key
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER,
  UNIQUE (id, school_id)
);

CREATE TABLE IF NOT EXISTS classes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  teacher_id  INTEGER NOT NULL,
  name        TEXT NOT NULL,
  year_level  INTEGER CHECK (year_level IS NULL OR year_level BETWEEN 7 AND 13),
  join_code   TEXT UNIQUE CHECK (join_code IS NULL OR length(join_code) BETWEEN 4 AND 12),  -- students use it to ask to join; NULL = closed
  created_at  INTEGER NOT NULL,
  UNIQUE (id, school_id),
  UNIQUE (school_id, name),
  FOREIGN KEY (teacher_id, school_id) REFERENCES teachers(id, school_id)   -- same school only
);
CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes(teacher_id);

-- Which story-lab terms a class may open (5 Dec 2026). Closed by default: a term is open for a class only when a row
-- says is_open = 1. The teacher opens or closes terms; a student gets the union of the open terms of their approved
-- classes, which the Studio stores as localStorage fm_term_access. unit = y9t1, y10t3 ...
-- The composite key keeps a term setting inside the class's own school.
CREATE TABLE IF NOT EXISTS class_terms (
  class_id    INTEGER NOT NULL,
  school_id   INTEGER NOT NULL,
  unit        TEXT NOT NULL CHECK (length(unit) BETWEEN 4 AND 6),
  is_open     INTEGER NOT NULL DEFAULT 0 CHECK (is_open IN (0,1)),
  updated_at  INTEGER NOT NULL,
  updated_by  INTEGER,                                   -- teacher id (no foreign key, so a removed teacher keeps the history)
  PRIMARY KEY (class_id, unit),
  FOREIGN KEY (class_id, school_id) REFERENCES classes(id, school_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS students (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id     INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_ref   TEXT NOT NULL CHECK (length(student_ref) BETWEEN 3 AND 32),  -- the school's student ID
  display_name  TEXT,                                  -- optional (e.g. first name and initial), from the school or the student
  source        TEXT NOT NULL DEFAULT 'import' CHECK (source IN ('import','manual','self')),  -- self = the student asked to join
  pin_hash      TEXT NOT NULL,
  pin_salt      TEXT NOT NULL,
  failed_count  INTEGER NOT NULL DEFAULT 0,
  locked_until  INTEGER NOT NULL DEFAULT 0,            -- unix seconds; login refused until then
  active        INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at    INTEGER NOT NULL,
  last_login    INTEGER,
  UNIQUE (id, school_id),
  UNIQUE (school_id, student_ref)                      -- the same ID may exist in two different schools
);

-- A student can be in several classes (for example two subjects with two teachers).
-- Self-join: the student types school code + class join code + their ID and picks a PIN. A row is made with
-- status 'pending'. The student cannot log in until a teacher approves at least one class link.
-- Rejecting deletes the pending link (and the student row too if nothing else belongs to it).
CREATE TABLE IF NOT EXISTS class_students (
  class_id    INTEGER NOT NULL,
  student_id  INTEGER NOT NULL,
  school_id   INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved')),  -- pending = waiting for the teacher
  requested_at INTEGER,
  PRIMARY KEY (class_id, student_id),
  FOREIGN KEY (class_id, school_id)   REFERENCES classes(id, school_id)  ON DELETE CASCADE,
  FOREIGN KEY (student_id, school_id) REFERENCES students(id, school_id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_cs_student ON class_students(student_id);

-- Student login sessions (one row per device).
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_sessions_student ON sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

-- unit says which resource pack the row belongs to (y9t1, y9t2, y10t1 ...), so mission ids can repeat.
CREATE TABLE IF NOT EXISTS progress (
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  unit        TEXT NOT NULL DEFAULT 'y9t1',
  mission     TEXT NOT NULL,
  step        TEXT NOT NULL,                           -- a step name, or '*' when the mission is done
  done_at     INTEGER NOT NULL,
  PRIMARY KEY (student_id, unit, mission, step)
) WITHOUT ROWID;

-- Optional: a student may choose to send a build log. Nothing is sent unless they press the button.
CREATE TABLE IF NOT EXISTS submissions (
  student_id   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  unit         TEXT NOT NULL DEFAULT 'y9t1',
  mission      TEXT NOT NULL,
  body         TEXT NOT NULL,                          -- max 2000 characters, enforced by the Worker
  submitted_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, unit, mission)
) WITHOUT ROWID;

-- Fixed-window counters for login and join rate limits (bucket = action + hashed IP or ID).
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket        TEXT PRIMARY KEY,
  window_start  INTEGER NOT NULL,
  count         INTEGER NOT NULL
) WITHOUT ROWID;

-- Who did what. No personal data: targets are ids like student:12. school_id has no foreign key
-- so the record of a school deletion survives the deletion.
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  at          INTEGER NOT NULL,
  school_id   INTEGER,
  actor_type  TEXT NOT NULL CHECK (actor_type IN ('owner','school_admin','teacher','student','system')),
  actor_id    INTEGER,
  action      TEXT NOT NULL,
  target      TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_school ON audit_log(school_id, at);

-- How the app is used. Event names only: no names, no free text. student_id is the internal id (NULL when not signed in).
-- No foreign keys on purpose: events can be summarised later and deleted by age without touching students.
CREATE TABLE IF NOT EXISTS usage_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  at          INTEGER NOT NULL,
  school_id   INTEGER,
  student_id  INTEGER,
  event       TEXT NOT NULL,                           -- e.g. page_open, step_done, mission_done
  unit        TEXT,
  mission     TEXT,
  step        TEXT,
  device      TEXT CHECK (device IS NULL OR device IN ('phone','tablet','desktop')),
  app_version TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_school_time ON usage_events(school_id, at);
CREATE INDEX IF NOT EXISTS idx_events_event ON usage_events(event, at);

-- Business (owner only, 5 Dec 2026). The plan each school is on and the price the owner set (per student per year,
-- in NZ cents), and monthly running costs, so the owner page can show estimated revenue and profit.
-- Prices are the owner's decision; demo data uses clearly labelled sample prices.
CREATE TABLE IF NOT EXISTS school_plans (
  school_id   INTEGER PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  plan        TEXT NOT NULL DEFAULT 'pilot' CHECK (plan IN ('pilot','standard','premium')),
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0 AND price_cents <= 1000000),
  updated_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS owner_costs (
  month       TEXT NOT NULL CHECK (length(month) = 7),     -- e.g. 2026-12
  item        TEXT NOT NULL CHECK (length(item) BETWEEN 1 AND 40),
  cents       INTEGER NOT NULL CHECK (cents >= 0 AND cents <= 100000000),
  PRIMARY KEY (month, item)
);
CREATE INDEX IF NOT EXISTS idx_progress_done ON progress(done_at);

-- Renewals (owner only, 5 Dec 2026, 4.38). Dates are plain calendar days, YYYY-MM-DD in New Zealand time, or NULL.
-- A separate table (not new columns) so the Deploy servers action can add it with CREATE TABLE IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS school_dates (
  school_id    INTEGER PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  plan_start   TEXT CHECK (plan_start IS NULL OR length(plan_start) = 10),
  plan_end     TEXT CHECK (plan_end IS NULL OR length(plan_end) = 10),
  trial_end    TEXT CHECK (trial_end IS NULL OR length(trial_end) = 10),
  invoice_due  TEXT CHECK (invoice_due IS NULL OR length(invoice_due) = 10),
  invoice_paid INTEGER NOT NULL DEFAULT 0 CHECK (invoice_paid IN (0,1)),
  updated_at   INTEGER NOT NULL
);
