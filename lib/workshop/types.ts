export const limits = {
  name: 60,
  prompt: 600,
  option: 160,
  options: 10,
  answer: 2000,
};

export type Role = 'student' | 'instructor';
export type QuestionKind = 'choice' | 'text';
export type QuestionStatus = 'draft' | 'open' | 'closed';

export type Question = {
  id: string;
  prompt: string;
  kind: QuestionKind;
  options: string[];
  status: QuestionStatus;
};

export type StudentQuestion = Question & { answered: boolean };
export type InstructorQuestion = Question & {
  total: number;
  votes: number[];
  responses: { name: string; text: string }[];
};
