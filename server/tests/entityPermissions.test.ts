import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock env/DB so authMiddleware works without a database or real secrets.
vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({ getDb: () => ({}) }));
vi.mock('../src/db/schema/index.js', () => ({ users: { id: 'id', email: 'email' } }));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { registerEntityRoutes } from '../src/routes/entity.js';
import { EntityService } from '../src/services/entity.js';

// Shared Question/Concept permissions: any authenticated student may read
// the shared bank, but only an admin JWT may write it through the HTTP
// entity API. Server-side system paths (ALOC sync, seed scripts) insert
// directly into the database and never use this API.

function fakeRepo(seed: any[] = []) {
  const store = new Map(seed.map((r) => [r.id, { ...r }]));
  return {
    store,
    list: async () => [...store.values()],
    get: async (id: string) => store.get(id) ?? null,
    filter: async (query: Record<string, unknown>) =>
      [...store.values()].filter((r) =>
        Object.entries(query).every(([k, v]) => r[k] === v),
      ),
    create: async (data: any) => {
      const record = { id: `id-${store.size + 1}`, ...data };
      store.set(record.id, record);
      return record;
    },
    update: async (id: string, data: any) => {
      const record = { ...store.get(id), ...data };
      store.set(id, record);
      return record;
    },
    delete: async (id: string) => { store.delete(id); },
  };
}

const tokenFor = (userId: string, role: string) =>
  jwt.sign({ userId, email: `${userId}@test.com`, role }, 'test-secret');
const asStudent = { authorization: `Bearer ${tokenFor('student-1', 'user')}` };
const asAdmin = { authorization: `Bearer ${tokenFor('admin-1', 'admin')}` };

const validQuestion = {
  concept: 'Quadratic Equations',
  subject: 'Mathematics',
  exam: 'JAMB',
  questionText: 'What are the roots of x^2 - 5x + 6 = 0?',
  options: ['2 and 3', '1 and 6', '-2 and -3', '5 and 6'],
  correctIndex: 0,
};

describe('shared entity (Question/Concept) permissions', () => {
  let app: any;
  let questionsRepo: any;
  let conceptsRepo: any;
  let usersRepo: any;

  beforeEach(async () => {
    questionsRepo = fakeRepo([{ id: 'q-1', ...validQuestion }]);
    conceptsRepo = fakeRepo([
      { id: 'c-1', concept: 'Quadratic Equations', subject: 'Mathematics', exam: 'JAMB' },
    ]);
    usersRepo = fakeRepo([
      { id: 'student-1', email: 'student-1@test.com', role: 'user', passwordHash: 'h' },
    ]);

    app = Fastify();
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'Question',
        service: new EntityService(questionsRepo as any),
        userScoped: false, writeAccess: 'admin',
      });
    }, { prefix: '/api/entities/questions' });
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'Concept',
        service: new EntityService(conceptsRepo as any),
        userScoped: false, writeAccess: 'admin',
      });
    }, { prefix: '/api/entities/concepts' });
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'User',
        service: new EntityService(usersRepo as any),
        userScoped: true, ownerField: 'id', createAccess: 'admin',
      });
    }, { prefix: '/api/entities/users' });
    await app.ready();
  });

  afterEach(async () => { await app.close(); });

  it('normal users can read shared questions and concepts', async () => {
    for (const url of [
      '/api/entities/questions/list',
      '/api/entities/questions/filter?subject=Mathematics',
      '/api/entities/questions/q-1',
      '/api/entities/concepts/list',
      '/api/entities/concepts/c-1',
    ]) {
      const res = await app.inject({ method: 'GET', url, headers: asStudent });
      expect(res.statusCode, url).toBe(200);
    }
  });

  it('normal users cannot create/update/delete shared entities (403, no write)', async () => {
    const create = await app.inject({
      method: 'POST', url: '/api/entities/questions',
      headers: asStudent, payload: validQuestion,
    });
    expect(create.statusCode).toBe(403);
    expect(questionsRepo.store.size).toBe(1);

    const update = await app.inject({
      method: 'PUT', url: '/api/entities/questions/q-1',
      headers: asStudent, payload: { correctIndex: 3 },
    });
    expect(update.statusCode).toBe(403);
    expect(questionsRepo.store.get('q-1').correctIndex).toBe(0);

    const del = await app.inject({
      method: 'DELETE', url: '/api/entities/questions/q-1', headers: asStudent,
    });
    expect(del.statusCode).toBe(403);
    expect(questionsRepo.store.has('q-1')).toBe(true);

    const conceptCreate = await app.inject({
      method: 'POST', url: '/api/entities/concepts',
      headers: asStudent, payload: { concept: 'Fake concept' },
    });
    expect(conceptCreate.statusCode).toBe(403);
    const conceptDelete = await app.inject({
      method: 'DELETE', url: '/api/entities/concepts/c-1', headers: asStudent,
    });
    expect(conceptDelete.statusCode).toBe(403);
    expect(conceptsRepo.store.has('c-1')).toBe(true);
  });

  it('unauthenticated writes are 401, not 403', async () => {
    const res = await app.inject({
      method: 'POST', url: '/api/entities/questions', payload: validQuestion,
    });
    expect(res.statusCode).toBe(401);
  });

  it('admin can create/update/delete shared entities', async () => {
    const create = await app.inject({
      method: 'POST', url: '/api/entities/questions',
      headers: asAdmin, payload: validQuestion,
    });
    expect(create.statusCode).toBe(201);
    const createdId = JSON.parse(create.body).data.id;

    const update = await app.inject({
      method: 'PUT', url: `/api/entities/questions/${createdId}`,
      headers: asAdmin, payload: { explanation: 'Factorise: (x-2)(x-3).' },
    });
    expect(update.statusCode).toBe(200);
    expect(questionsRepo.store.get(createdId).explanation).toMatch(/Factorise/);

    const del = await app.inject({
      method: 'DELETE', url: `/api/entities/questions/${createdId}`, headers: asAdmin,
    });
    expect(del.statusCode).toBe(200);
    expect(questionsRepo.store.has(createdId)).toBe(false);

    const concept = await app.inject({
      method: 'POST', url: '/api/entities/concepts',
      headers: asAdmin,
      payload: { concept: 'Surds', subject: 'Mathematics', exam: 'JAMB' },
    });
    expect(concept.statusCode).toBe(201);
  });

  it('admin writes are still validated (ungradeable questions rejected)', async () => {
    for (const payload of [
      { ...validQuestion, questionText: '  ' },
      { ...validQuestion, options: ['only one'] },
      { ...validQuestion, options: ['a', ''] },
      { ...validQuestion, correctIndex: 4 },
      { ...validQuestion, correctIndex: -1 },
      { ...validQuestion, correctIndex: 1.5 },
      { ...validQuestion, concept: '' },
    ]) {
      const res = await app.inject({
        method: 'POST', url: '/api/entities/questions',
        headers: asAdmin, payload,
      });
      expect(res.statusCode, JSON.stringify(payload)).toBe(400);
    }
    expect(questionsRepo.store.size).toBe(1);

    const badConcept = await app.inject({
      method: 'POST', url: '/api/entities/concepts',
      headers: asAdmin, payload: { concept: '' },
    });
    expect(badConcept.statusCode).toBe(400);
  });

  it('system path still works: direct service/DB writes bypass the HTTP guard', async () => {
    // ALOC sync (routes/aloc.ts) and seed tooling insert server-side
    // directly into the database; they never present a student JWT to the
    // entity API. The service layer therefore remains callable in-process.
    const service = new EntityService(questionsRepo as any);
    const created = await service.create({ ...validQuestion, sourceLabel: 'ALOC sync' });
    expect(created.id).toBeTruthy();
    expect(questionsRepo.store.size).toBe(2);
  });

  it('a student cannot escalate to admin via the User entity', async () => {
    const res = await app.inject({
      method: 'PUT', url: '/api/entities/users/student-1',
      headers: asStudent,
      payload: { role: 'admin', passwordHash: 'known', firstName: 'New' },
    });
    expect(res.statusCode).toBe(200);
    const stored = usersRepo.store.get('student-1');
    expect(stored.role).toBe('user');
    expect(stored.passwordHash).toBe('h');
    expect(stored.firstName).toBe('New'); // ordinary profile fields still work
  });

  it('entity-API user creation is admin-only (registration is the public path)', async () => {
    const res = await app.inject({
      method: 'POST', url: '/api/entities/users',
      headers: asStudent,
      payload: { email: 'evil@test.com', role: 'admin', passwordHash: 'known' },
    });
    expect(res.statusCode).toBe(403);
    expect(usersRepo.store.size).toBe(1);
  });
});
