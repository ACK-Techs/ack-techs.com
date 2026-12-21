BEGIN;

CREATE TABLE IF NOT EXISTS workshop_sessions (
  token_hash text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('student', 'instructor')),
  name text NOT NULL,
  credential_version text,
  expires_at timestamptz NOT NULL,
  CHECK ((role = 'instructor') = (credential_version IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS workshop_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('choice', 'text')),
  options text[] NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'choice' AND cardinality(options) BETWEEN 2 AND 10)
      OR (kind = 'text' AND cardinality(options) = 0))
);

CREATE TABLE IF NOT EXISTS workshop_answers (
  question_id uuid NOT NULL REFERENCES workshop_questions(id),
  student_session text NOT NULL REFERENCES workshop_sessions(token_hash),
  choice_index integer CHECK (choice_index >= 0),
  answer_text text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, student_session),
  CHECK ((choice_index IS NULL) <> (answer_text IS NULL))
);

CREATE INDEX IF NOT EXISTS workshop_answers_student_idx
  ON workshop_answers (student_session, question_id);

CREATE TABLE IF NOT EXISTS workshop_login_limits (
  bucket text PRIMARY KEY,
  attempts integer NOT NULL,
  resets_at timestamptz NOT NULL
);

COMMIT;
