import { randomUUID } from 'node:crypto';
import { db } from './db.ts';
import type { InstructorQuestion, Question, QuestionKind } from './contract.ts';

type StoredQuestion = Omit<Question, 'options'> & { options: string };
type StoredResults = StoredQuestion & { total: number; responses: string; option_votes: string };

function questionFromRow(row: StoredQuestion): Question {
  return { id: row.id, prompt: row.prompt, kind: row.kind, status: row.status, options: JSON.parse(row.options) };
}

const questionsForStudent = db.prepare(`
  SELECT q.id, q.prompt, q.kind, q.options, q.status, a.question_id IS NOT NULL AS answered
  FROM workshop_questions q
  LEFT JOIN workshop_answers a ON a.question_id = q.id AND a.student_session = ?
  WHERE q.status = 'open' OR (q.id = ? AND q.status = 'closed')
  ORDER BY q.created_at, q.rowid`);

export function studentQuestions(student: string, selected: string | null) {
  const rows = questionsForStudent.all(student, selected) as unknown as (StoredQuestion & { answered: number })[];
  const questions = rows.map((row) => ({ ...questionFromRow(row), answered: row.answered === 1 }));
  return {
    questions: questions.filter((question) => question.status === 'open'),
    selected: questions.find((question) => question.id === selected) ?? null,
  };
}

const resultsForInstructor = db.prepare(`
  SELECT q.id, q.prompt, q.kind, q.options, q.status,
    (SELECT count(*) FROM workshop_answers WHERE question_id = q.id) AS total,
    (SELECT json_group_object(choice_index, tally) FROM (
      SELECT choice_index, count(*) AS tally FROM workshop_answers
      WHERE question_id = q.id AND choice_index IS NOT NULL GROUP BY choice_index
    )) AS option_votes,
    (SELECT json_group_array(json_object('name', s.name, 'text', a.answer_text) ORDER BY a.rowid)
     FROM workshop_answers a
     JOIN workshop_sessions s ON s.token_hash = a.student_session
     WHERE a.question_id = q.id AND a.answer_text IS NOT NULL) AS responses
  FROM workshop_questions q
  ORDER BY q.created_at DESC, q.rowid DESC`);

export function instructorQuestions(): InstructorQuestion[] {
  const rows = resultsForInstructor.all() as unknown as StoredResults[];
  return rows.map((row) => {
    const question = questionFromRow(row);
    const counts = JSON.parse(row.option_votes) as Record<string, number>;
    return {
      ...question,
      total: row.total,
      votes: question.options.map((_, index) => counts[index] ?? 0),
      responses: JSON.parse(row.responses),
    };
  });
}

const insertQuestion = db.prepare(`
  INSERT INTO workshop_questions (id, prompt, kind, options, status) VALUES (?, ?, ?, ?, ?)
  RETURNING id, prompt, kind, options, status`);

export function createQuestion(prompt: string, kind: QuestionKind, options: string[], status: 'draft' | 'open') {
  return questionFromRow(insertQuestion.get(randomUUID(), prompt, kind, JSON.stringify(options), status) as StoredQuestion);
}

const updateStatus = db.prepare(`
  UPDATE workshop_questions SET status = $status
  WHERE id = $id AND (status <> 'draft' OR $status = 'open')
  RETURNING id, prompt, kind, options, status`);

export function setQuestionStatus(id: string, status: 'open' | 'closed') {
  const row = updateStatus.get({ $status: status, $id: id }) as StoredQuestion | undefined;
  return row && questionFromRow(row);
}

const answerableQuestion = db.prepare('SELECT id, prompt, kind, options, status FROM workshop_questions WHERE id = ?');
const insertAnswer = db.prepare(`
  INSERT INTO workshop_answers (question_id, student_session, choice_index, answer_text)
  VALUES (?, ?, ?, ?) ON CONFLICT (question_id, student_session) DO NOTHING`);

function recordAnswer(id: string, student: string, choice: unknown, text: string | null) {
  const row = answerableQuestion.get(id) as StoredQuestion | undefined;
  if (!row || row.status === 'draft') return 'missing';
  if (row.status === 'closed') return 'closed';
  const question = questionFromRow(row);

  let change;
  if (question.kind === 'choice') {
    if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length || text !== null) {
      return 'invalid';
    }
    change = insertAnswer.run(id, student, choice, null);
  } else {
    if (!text || choice !== undefined) return 'invalid';
    change = insertAnswer.run(id, student, null, text);
  }
  return change.changes ? 'saved' : 'duplicate';
}

export function saveAnswer(id: string, student: string, choice: unknown, text: string | null) {
  // The status read and answer insert share a write transaction with respect to closing.
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = recordAnswer(id, student, choice, text);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
