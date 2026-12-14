import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({ getDb: () => ({}) }));
vi.mock('../src/db/schema/index.js', () => ({ users: { id: 'id', email: 'email' } }));
import Fastify from 'fastify';
import jwt from 'jsonwebtoken';

// WAEC v1 track: per-exam snapshot routes (?exam=), exam-scoped
// serverNextConcept evidence, and exam-aware question dedup.

describe('WAEC track API', () => {
  let app: any;
  const token = () => jwt.sign(
    { userId: 'u1', email: 'a@test.com', role: 'user' }, 'test-secret');
  const get = (url: string) => app.inject({
    method: 'GET', url, headers: { authorization: `Bearer ${token()}` },
  });

  beforeEach(async () => {
    const { curriculumRoutes } = await import('../src/routes/curriculum.js');
    app = Fastify();
    await app.register(curriculumRoutes);
    await app.ready();
  });
  afterEach(async () => { await app.close(); });

  it('WAEC topics include essay/practical gaps; JAMB default unchanged', async () => {
    const waec = JSON.parse(
      (await get('/api/curriculum/subjects/Use%20of%20English/topics?exam=WAEC')).body).data;
    expect(waec.exam).toBe('WAEC');
    expect(waec.topics.some((t: any) => /WAEC Essay/.test(t.name))).toBe(true);
    expect(waec.stats.total).toBeGreaterThanOrEqual(79);
    const jamb = JSON.parse(
      (await get('/api/curriculum/subjects/Use%20of%20English/topics')).body).data;
    expect(jamb.exam).toBe('JAMB');
    expect(jamb.topics.some((t: any) => /WAEC Essay/.test(t.name))).toBe(false);
    expect(jamb.stats.total).toBe(67); // JAMB English regression: unchanged
  });

  it('Biology/Economics serve on both tracks; WAEC concept lookup is exam-scoped', async () => {
    for (const exam of ['JAMB', 'WAEC']) {
      const bio = JSON.parse(
        (await get(`/api/curriculum/subjects/Biology/concepts?exam=${exam}`)).body).data;
      expect(bio.count).toBeGreaterThanOrEqual(60);
      const econ = JSON.parse(
        (await get(`/api/curriculum/subjects/Economics/concepts?exam=${exam}`)).body).data;
      expect(econ.count).toBeGreaterThanOrEqual(50);
    }
    const essayWaec = await get('/api/curriculum/concepts/eng.waec-letter-writing?exam=WAEC');
    expect(essayWaec.statusCode).toBe(200);
    const essayJamb = await get('/api/curriculum/concepts/eng.waec-letter-writing');
    expect(essayJamb.statusCode).toBe(404);
    const novelWaec = await get('/api/curriculum/concepts/eng.prescribed-novel?exam=WAEC');
    expect(novelWaec.statusCode).toBe(404);
  });

  it('path endpoint honours exam; WAEC path has no JAMB-only nodes', async () => {
    const waec = JSON.parse(
      (await get('/api/curriculum/path?exam=WAEC&subjects=Biology')).body).data;
    expect(waec.exam).toBe('WAEC');
    expect(waec.count).toBeGreaterThanOrEqual(70);
    expect(waec.path[0].concept).toBe('Characteristics of living things');
  });

  it('serverNextConcept: JAMB evidence does not unlock WAEC nodes', async () => {
    const { serverNextConcept } = await import('../src/routes/curriculum.js');
    const jambRecord = [{
      exam: 'JAMB', subject: 'Biology',
      concept: 'Characteristics of living things',
      status: 'mastered', mastery_score: 99,
    }];
    const waecNext: any = serverNextConcept(jambRecord as any, ['Biology'], 'WAEC');
    expect(waecNext.concept).toBe('Characteristics of living things');
    expect(waecNext.mastery).toBe(0);
    const jambNext: any = serverNextConcept(jambRecord as any, ['Biology'], 'JAMB');
    expect(jambNext.concept).not.toBe('Characteristics of living things');
  });

  it('question dedup key separates tracks', async () => {
    const { questionDedupKey } = await import('../src/services/aloc.js');
    const jamb = questionDedupKey('What is 2+2?', 'Mathematics', 'JAMB');
    const waec = questionDedupKey('What is 2+2?', 'Mathematics', 'WAEC');
    expect(jamb).not.toBe(waec);
    expect(questionDedupKey('What is 2+2?', 'Mathematics')).toBe(jamb);
  });
});
