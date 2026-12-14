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

// In-memory repository with the BaseRepository interface.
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

const tokenFor = (userId: string) =>
  jwt.sign({ userId, email: `${userId}@test.com`, role: 'user' }, 'test-secret');
const asA = { authorization: `Bearer ${tokenFor('user-a')}` };
const asB = { authorization: `Bearer ${tokenFor('user-b')}` };

describe('entity IDOR protection', () => {
  let app: any;
  let notesRepo: any;

  beforeEach(async () => {
    notesRepo = fakeRepo([
      { id: 'note-1', userId: 'user-a', title: 'A private note', content: 'secret' },
    ]);
    const questionsRepo = fakeRepo([
      { id: 'q-1', concept: 'Algebra', questionText: 'Shared?', options: ['1', '2', '3', '4'], correctIndex: 0 },
    ]);
    const usersRepo = fakeRepo([
      { id: 'user-a', email: 'a@test.com', passwordHash: 'hash-a', resetToken: 'tok' },
      { id: 'user-b', email: 'b@test.com', passwordHash: 'hash-b' },
    ]);

    app = Fastify();
    // Private user-owned entity
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'Note',
        service: new EntityService(notesRepo as any), userScoped: true,
      });
    }, { prefix: '/api/entities/notes' });
    // Shared/global entity
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'Question',
        service: new EntityService(questionsRepo as any), userScoped: false,
      });
    }, { prefix: '/api/entities/questions' });
    // Self-owned entity
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'User',
        service: new EntityService(usersRepo as any), userScoped: true, ownerField: 'id',
      });
    }, { prefix: '/api/entities/users' });
    await app.ready();
  });

  afterEach(async () => { await app.close(); });

  it('owner can get/update/delete own record', async () => {
    const get = await app.inject({ method: 'GET', url: '/api/entities/notes/note-1', headers: asA });
    expect(get.statusCode).toBe(200);
    expect(JSON.parse(get.body).data.title).toBe('A private note');

    const put = await app.inject({
      method: 'PUT', url: '/api/entities/notes/note-1', headers: asA,
      payload: { title: 'Renamed' },
    });
    expect(put.statusCode).toBe(200);
    expect(notesRepo.store.get('note-1').title).toBe('Renamed');

    const del = await app.inject({ method: 'DELETE', url: '/api/entities/notes/note-1', headers: asA });
    expect(del.statusCode).toBe(200);
    expect(notesRepo.store.has('note-1')).toBe(false);
  });

  it('another user cannot get/update/delete the record (404, no existence leak)', async () => {
    const get = await app.inject({ method: 'GET', url: '/api/entities/notes/note-1', headers: asB });
    expect(get.statusCode).toBe(404);
    expect(JSON.parse(get.body)).toEqual({ success: false, error: 'Note not found' });

    const put = await app.inject({
      method: 'PUT', url: '/api/entities/notes/note-1', headers: asB,
      payload: { title: 'Hijacked' },
    });
    expect(put.statusCode).toBe(404);
    expect(notesRepo.store.get('note-1').title).toBe('A private note');

    const del = await app.inject({ method: 'DELETE', url: '/api/entities/notes/note-1', headers: asB });
    expect(del.statusCode).toBe(404);
    expect(notesRepo.store.has('note-1')).toBe(true);
  });

  it('list/filter stay scoped to the caller', async () => {
    const list = await app.inject({ method: 'GET', url: '/api/entities/notes/list', headers: asB });
    expect(JSON.parse(list.body).data).toEqual([]);
    // Even explicitly filtering by the victim's userId cannot widen scope.
    const filter = await app.inject({
      method: 'GET', url: '/api/entities/notes/filter?userId=user-a', headers: asB,
    });
    expect(JSON.parse(filter.body).data).toEqual([]);
  });

  it('update cannot transfer ownership via userId in payload', async () => {
    const put = await app.inject({
      method: 'PUT', url: '/api/entities/notes/note-1', headers: asA,
      payload: { title: 'Still mine', userId: 'user-b' },
    });
    expect(put.statusCode).toBe(200);
    expect(notesRepo.store.get('note-1').userId).toBe('user-a');
  });

  it('shared Question records are readable by any authenticated user', async () => {
    const get = await app.inject({ method: 'GET', url: '/api/entities/questions/q-1', headers: asB });
    expect(get.statusCode).toBe(200);
    expect(JSON.parse(get.body).data.id).toBe('q-1');
  });

  it('User entity is self-only and never exposes passwordHash/resetToken', async () => {
    const other = await app.inject({ method: 'GET', url: '/api/entities/users/user-b', headers: asA });
    expect(other.statusCode).toBe(404);

    const own = await app.inject({ method: 'GET', url: '/api/entities/users/user-a', headers: asA });
    expect(own.statusCode).toBe(200);
    const data = JSON.parse(own.body).data;
    expect(data.email).toBe('a@test.com');
    expect(data.passwordHash).toBeUndefined();
    expect(data.resetToken).toBeUndefined();

    const list = await app.inject({ method: 'GET', url: '/api/entities/users/list', headers: asA });
    const rows = JSON.parse(list.body).data;
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('user-a');
    expect(rows[0].passwordHash).toBeUndefined();
  });

  it('unauthenticated entity access -> 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/entities/notes/note-1' });
    expect(res.statusCode).toBe(401);
  });
});
