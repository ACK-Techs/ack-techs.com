import { database } from './db';
import type { InstructorQuestion, Question, QuestionKind, StudentQuestion } from './types';

export async function studentQuestions(student: string, selected: string | null) {
  const { rows } = await database().query<StudentQuestion>(
    `SELECT q.id, q.prompt, q.kind, q.options, q.status, a.question_id IS NOT NULL AS answered
     FROM workshop_questions q
     LEFT JOIN workshop_answers a ON a.question_id = q.id AND a.student_session = $1
     WHERE q.status = 'open' OR (q.id = $2 AND q.status = 'closed')
     ORDER BY q.created_at, q.id`, [student, selected],
  );
  return {
    questions: rows.filter((question) => question.status === 'open'),
    selected: rows.find((question) => question.id === selected) ?? null,
  };
}

export async function instructorQuestions() {
  const { rows } = await database().query<InstructorQuestion>(
    `SELECT q.id, q.prompt, q.kind, q.options, q.status, results.total, results.responses,
       ARRAY(SELECT COALESCE((results.votes ->> (option.ordinal - 1)::text)::int, 0)
             FROM unnest(q.options) WITH ORDINALITY AS option(label, ordinal)
             ORDER BY option.ordinal) AS votes
     FROM workshop_questions q
     CROSS JOIN LATERAL (
       SELECT count(*)::int AS total,
         COALESCE(jsonb_agg(jsonb_build_object('name', s.name, 'text', a.answer_text)
           ORDER BY a.submitted_at, a.student_session) FILTER (WHERE a.answer_text IS NOT NULL), '[]') AS responses,
         (SELECT jsonb_object_agg(choice_index, tally) FROM (
           SELECT choice_index, count(*) AS tally FROM workshop_answers
           WHERE question_id = q.id AND choice_index IS NOT NULL GROUP BY choice_index
         ) counts) AS votes
       FROM workshop_answers a
       JOIN workshop_sessions s ON s.token_hash = a.student_session
       WHERE a.question_id = q.id
     ) results
     ORDER BY q.created_at DESC, q.id`,
  );
  return rows;
}

export async function createQuestion(prompt: string, kind: QuestionKind, options: string[]) {
  const { rows: [question] } = await database().query<Question>(
    `INSERT INTO workshop_questions (prompt, kind, options) VALUES ($1, $2, $3)
     RETURNING id, prompt, kind, options, status`, [prompt, kind, options],
  );
  return question;
}

export async function setQuestionStatus(id: string, status: 'open' | 'closed') {
  const { rows: [question] } = await database().query<Question>(
    `UPDATE workshop_questions SET status = $2
     WHERE id = $1 AND (status <> 'draft' OR $2 = 'open')
     RETURNING id, prompt, kind, options, status`, [id, status],
  );
  return question;
}

export async function saveAnswer(id: string, student: string, choice: unknown, text: string | null) {
  const client = await database().connect();

  let discardConnection = false;
  try {
    await client.query('BEGIN');
    // Share locks let students submit together and serialize submissions against closing.
    const { rows: [question] } = await client.query<Question>(
      'SELECT kind, options, status FROM workshop_questions WHERE id = $1 FOR SHARE', [id],
    );

    let outcome: 'missing' | 'closed' | 'invalid' | 'duplicate' | 'saved';
    if (!question || question.status === 'draft') {
      outcome = 'missing';
    } else if (question.status === 'closed') {
      outcome = 'closed';
    } else if (question.kind === 'choice'
      ? typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length || text !== null
      : !text || choice !== undefined) {
      outcome = 'invalid';
    } else {
      const result = await client.query(
        `INSERT INTO workshop_answers (question_id, student_session, choice_index, answer_text)
         VALUES ($1, $2, $3, $4) ON CONFLICT (question_id, student_session) DO NOTHING`,
        [id, student, question.kind === 'choice' ? choice : null, text],
      );
      outcome = result.rowCount ? 'saved' : 'duplicate';
    }
    await client.query('COMMIT');
    return outcome;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discardConnection = true;
    }
    throw error;
  } finally {
    client.release(discardConnection);
  }
}
