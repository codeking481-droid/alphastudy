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
