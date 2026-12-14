import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authMiddleware } from './auth.js';

// ============================================================================
// EXAM CURRICULUM DATA — structured for API serving
// ============================================================================


// ============================================================================
// UTME (JAMB) EXAM GEOMETRY — single source of truth for the server.
// Real UTME: Use of English 60 questions + 3 other subjects x 40 = 180
// questions in 120 minutes (~40s/question). Each subject is scored /100,
// total /400. (Previously every subject was modelled as 40 questions, which
// under-weighted English and calibrated speed training far too generously.)
// ============================================================================

export const UTME_GEOMETRY = {
  englishSubject: 'Use of English',
  englishQuestions: 60,
  otherSubjectQuestions: 40,
  subjectsPerCandidate: 4,
  totalQuestions: 180,
  durationMinutes: 120,
  maxScorePerSubject: 100,
  maxTotalScore: 400,
} as const;

/** Questions for a UTME subject: 60 for Use of English, 40 for all others. */
export function utmeQuestionsForSubject(subject: string): number {
  const normalized = (subject || '').trim().toLowerCase();
  return normalized === 'use of english' || normalized === 'english' ||
    normalized === 'english language'
    ? UTME_GEOMETRY.englishQuestions
    : UTME_GEOMETRY.otherSubjectQuestions;
}

export const JAMB_TARGET_BANDS = [
  { label: '200+', minScore: 200, description: 'University admission baseline' },
  { label: '250+', minScore: 250, description: 'Competitive university admission' },
  { label: '300+', minScore: 300, description: 'Top university programs' },
  { label: '350+', minScore: 350, description: 'Elite scholarship tier' },
  { label: '380+', minScore: 380, description: 'Near-perfect readiness' },
  { label: '390+', minScore: 390, description: 'Elite near-perfection (97.5/subject)' },
  { label: '398', minScore: 398, description: 'Maximum readiness target (99.5/subject)' },
];

const EXAMS = {
  JAMB: {
    code: 'JAMB',
    name: 'Joint Admissions and Matriculation Board',
    type: 'university_entrance',
    subjects: ['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature in English', 'History', 'Geography', 'Agricultural Science', 'Computer Studies'],
    maxScore: UTME_GEOMETRY.maxTotalScore,
    maxScorePerSubject: UTME_GEOMETRY.maxScorePerSubject,
    questionFormat: 'MCQ',
    // Non-English subjects; Use of English has englishQuestions (60).
    questionsPerSubject: UTME_GEOMETRY.otherSubjectQuestions,
    englishQuestions: UTME_GEOMETRY.englishQuestions,
    totalQuestions: UTME_GEOMETRY.totalQuestions,
    totalSubjects: UTME_GEOMETRY.subjectsPerCandidate,
    durationMinutes: UTME_GEOMETRY.durationMinutes,
    targetBands: JAMB_TARGET_BANDS,
  },
  WAEC: {
    code: 'WAEC',
    name: 'West African Examinations Council',
    type: 'secondary_completion',
    subjects: ['Mathematics', 'English Language', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature in English', 'History', 'Geography', 'Further Mathematics', 'Agricultural Science', 'Computer Studies'],
    questionFormat: 'mixed',
    durationMinutes: 180,
    gradeScale: [
      { grade: 'A1', minPercent: 75, description: 'Excellent' },
      { grade: 'B2', minPercent: 70, description: 'Very Good' },
      { grade: 'B3', minPercent: 65, description: 'Good' },
      { grade: 'C4', minPercent: 60, description: 'Credit' },
      { grade: 'C5', minPercent: 55, description: 'Credit' },
      { grade: 'C6', minPercent: 50, description: 'Credit' },
      { grade: 'D7', minPercent: 45, description: 'Pass' },
      { grade: 'E8', minPercent: 40, description: 'Pass' },
      { grade: 'F9', minPercent: 0, description: 'Fail' },
    ],
  },
  NECO: {
    code: 'NECO',
    name: 'National Examinations Council',
    type: 'secondary_completion',
    subjects: ['Mathematics', 'English Language', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature in English', 'History', 'Geography', 'Agricultural Science', 'Computer Studies'],
    questionFormat: 'mixed',
    durationMinutes: 180,
    gradeScale: [
      { grade: 'A1', minPercent: 75, description: 'Excellent' },
      { grade: 'B2', minPercent: 70, description: 'Very Good' },
      { grade: 'B3', minPercent: 65, description: 'Good' },
      { grade: 'C4', minPercent: 60, description: 'Credit' },
      { grade: 'C5', minPercent: 55, description: 'Credit' },
      { grade: 'C6', minPercent: 50, description: 'Credit' },
      { grade: 'D7', minPercent: 45, description: 'Pass' },
      { grade: 'E8', minPercent: 40, description: 'Pass' },
      { grade: 'F9', minPercent: 0, description: 'Fail' },
    ],
  },
};

// ============================================================================
// ROUTES
// ============================================================================

export async function curriculumRoutes(app: FastifyInstance) {
  // GET /api/curriculum/exams — list all supported exams
  app.get('/api/curriculum/exams', { preHandler: [authMiddleware] }, async (_request: FastifyRequest, reply: FastifyReply) => {
    const exams = Object.values(EXAMS).map(e => ({
      code: e.code,
      name: e.name,
      type: e.type,
      subjectCount: e.subjects.length,
      maxScore: (e as any).maxScore || null,
      targetBands: (e as any).targetBands || null,
      gradeScale: (e as any).gradeScale || null,
    }));
    return reply.send({ success: true, data: exams });
  });

  // GET /api/curriculum/exams/:code — get exam details
  app.get('/api/curriculum/exams/:code', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { code } = request.params as { code: string };
    const exam = (EXAMS as Record<string, any>)[code.toUpperCase()];
    if (!exam) return reply.status(404).send({ success: false, error: 'Exam not found' });
    return reply.send({ success: true, data: exam });
  });

  // GET /api/curriculum/exams/:code/subjects — get subjects for an exam
  app.get('/api/curriculum/exams/:code/subjects', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { code } = request.params as { code: string };
    const exam = (EXAMS as Record<string, any>)[code.toUpperCase()];
    if (!exam) return reply.status(404).send({ success: false, error: 'Exam not found' });
    return reply.send({ success: true, data: exam.subjects });
  });

  // GET /api/curriculum/health — health check
  app.get('/api/curriculum/health', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ success: true, data: { status: 'ok', exams: Object.keys(EXAMS) } });
  });
}
