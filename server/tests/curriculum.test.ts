import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({ getDb: () => ({}) }));
vi.mock('../src/db/schema/index.js', () => ({ users: { id: 'id', email: 'email' } }));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import {
  UTME_GEOMETRY,
  JAMB_TARGET_BANDS,
  utmeQuestionsForSubject,
  curriculumRoutes,
} from '../src/routes/curriculum.js';

describe('UTME geometry', () => {
  it('English 60, others 40, total 180, 120 min, /100 per subject, /400 total', () => {
    expect(UTME_GEOMETRY.englishQuestions).toBe(60);
    expect(UTME_GEOMETRY.otherSubjectQuestions).toBe(40);
    expect(UTME_GEOMETRY.totalQuestions).toBe(180);
    expect(UTME_GEOMETRY.durationMinutes).toBe(120);
    expect(UTME_GEOMETRY.maxScorePerSubject).toBe(100);
    expect(UTME_GEOMETRY.maxTotalScore).toBe(400);
    // 60 + 3 x 40 = 180
    expect(
      UTME_GEOMETRY.englishQuestions + 3 * UTME_GEOMETRY.otherSubjectQuestions,
    ).toBe(UTME_GEOMETRY.totalQuestions);
  });

  it('utmeQuestionsForSubject resolves English variants', () => {
    expect(utmeQuestionsForSubject('Use of English')).toBe(60);
    expect(utmeQuestionsForSubject('english')).toBe(60);
    expect(utmeQuestionsForSubject('Mathematics')).toBe(40);
    expect(utmeQuestionsForSubject('Physics')).toBe(40);
    expect(utmeQuestionsForSubject('Chemistry')).toBe(40);
  });

  it('target bands include the exact 398 band', () => {
    expect(JAMB_TARGET_BANDS.some((b) => b.minScore === 398)).toBe(true);
  });

  describe('route payload', () => {
    let app: any;
    beforeEach(async () => {
      app = Fastify();
      await app.register(curriculumRoutes);
      await app.ready();
    });
    afterEach(async () => { await app.close(); });

    it('GET /api/curriculum/exams/JAMB serves corrected geometry', async () => {
      const token = jwt.sign({ userId: 'u1', email: 'a@test.com', role: 'user' }, 'test-secret');
      const res = await app.inject({
        method: 'GET',
        url: '/api/curriculum/exams/JAMB',
        headers: { authorization: `Bearer ${token}` },
      });
      expect(res.statusCode).toBe(200);
      const exam = JSON.parse(res.body).data;
      expect(exam.englishQuestions).toBe(60);
      expect(exam.questionsPerSubject).toBe(40);
      expect(exam.totalQuestions).toBe(180);
      expect(exam.durationMinutes).toBe(120);
      expect(exam.maxScorePerSubject).toBe(100);
      expect(exam.maxScore).toBe(400);
    });
  });
});

describe('exam support honesty + Literature naming', () => {
  it('API flags JAMB+WAEC supported and NECO unsupported (honest WAEC scope)', async () => {
    const app: any = Fastify();
    await app.register(curriculumRoutes);
    await app.ready();
    const token = jwt.sign({ userId: 'u1', email: 'a@test.com', role: 'user' }, 'test-secret');
    const headers = { authorization: `Bearer ${token}` };
    const res = await app.inject({ method: 'GET', url: '/api/curriculum/exams', headers });
    expect(res.statusCode).toBe(200);
    const exams = JSON.parse(res.body).data;
    const byCode = Object.fromEntries(exams.map((e: any) => [e.code, e]));
    expect(byCode.JAMB.supported).toBe(true);
    expect(byCode.WAEC.supported).toBe(true);
    expect(byCode.WAEC.subjects).toEqual(['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science']);
    expect(byCode.WAEC.conceptCount).toBeGreaterThanOrEqual(470);
    expect(byCode.NECO.supported).toBe(false);
    expect(byCode.WAEC.supportNote).toMatch(/No grade prediction, mock exam or past-question claim/);
    await app.close();
  });

  it('Literature resolves under its canonical name and alias (no [] lookup)', async () => {
    // @ts-expect-error plain-JS client module, no type declarations
    const { EXAMS, CURRICULUM, getConceptsForSubject, resolveSubjectName } =
      await import('../../src/lib/curriculum.js');
    expect(EXAMS.JAMB.subjects).toContain('Literature in English');
    expect(EXAMS.JAMB.supported).toBe(true);
    expect(EXAMS.WAEC.supported).toBe(true);
    expect(EXAMS.NECO.supported).toBe(false);
    expect(CURRICULUM.JAMB['Literature in English']).toBeDefined();
    expect(CURRICULUM.JAMB.Literature).toBeUndefined();
    expect(resolveSubjectName('Literature')).toBe('Literature in English');
    expect(getConceptsForSubject('JAMB', 'Literature').length).toBeGreaterThan(0);
    expect(getConceptsForSubject('JAMB', 'Literature in English').length).toBeGreaterThan(0);
  });
});
