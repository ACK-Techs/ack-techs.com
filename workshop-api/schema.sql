BEGIN IMMEDIATE;

CREATE TABLE IF NOT EXISTS workshop_sessions (
  token_hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'instructor')),
  name TEXT NOT NULL,
  credential_version TEXT,
  expires_at INTEGER NOT NULL,
  CHECK ((role = 'instructor') = (credential_version IS NOT NULL))
) STRICT;

CREATE TABLE IF NOT EXISTS workshop_questions (
  id TEXT PRIMARY KEY,
  prompt TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('choice', 'text')),
  options TEXT NOT NULL CHECK (json_type(options) = 'array'),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK ((kind = 'choice' AND json_array_length(options) BETWEEN 2 AND 10)
      OR (kind = 'text' AND json_array_length(options) = 0))
) STRICT;

CREATE TABLE IF NOT EXISTS workshop_answers (
  question_id TEXT NOT NULL REFERENCES workshop_questions(id),
  student_session TEXT NOT NULL REFERENCES workshop_sessions(token_hash),
  choice_index INTEGER CHECK (choice_index >= 0),
  answer_text TEXT,
  PRIMARY KEY (question_id, student_session),
  CHECK ((choice_index IS NULL) <> (answer_text IS NULL))
) STRICT;

CREATE INDEX IF NOT EXISTS workshop_answers_student_idx
  ON workshop_answers (student_session, question_id);

CREATE TABLE IF NOT EXISTS workshop_login_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  resets_at INTEGER NOT NULL
) STRICT;

COMMIT;
