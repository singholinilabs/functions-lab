-- Function Machines: class progress store (Cloudflare D1 / SQLite)
-- Privacy: nicknames only, no emails, no real names. Tokens are stored as SHA-256 hashes.
CREATE TABLE IF NOT EXISTS classes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,          -- e.g. K7M4-9QXT, given to students
  name        TEXT NOT NULL,
  teacher_hash TEXT NOT NULL,                -- SHA-256 of the teacher key (shown once)
  created_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS students (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  nickname    TEXT NOT NULL,
  token_hash  TEXT NOT NULL UNIQUE,
  created_at  INTEGER NOT NULL,
  UNIQUE (class_id, nickname)
);
CREATE TABLE IF NOT EXISTS progress (
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  mission     TEXT NOT NULL,                 -- e.g. m3
  step        TEXT NOT NULL,                 -- e.g. swap, or '*' when the mission is done
  done_at     INTEGER NOT NULL,
  PRIMARY KEY (student_id, mission, step)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);

-- Optional: a student can choose to send their build log to the teacher. Nothing is sent unless they press the button.
CREATE TABLE IF NOT EXISTS submissions (
  student_id   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  mission      TEXT NOT NULL,
  body         TEXT NOT NULL,               -- build log text, max 2000 characters
  submitted_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, mission)         -- one per mission; sending again replaces it
) WITHOUT ROWID;
