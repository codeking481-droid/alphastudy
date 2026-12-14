import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

// QA server fixes: multi-condition filter, bulk-sync admin gate, auth
// hardening, health status, LLM 503/caps/timeout, entity clamp/sort/
// generic errors, portal_type enum values, ALOC timeout/no-leak.

let mockDb: any;
let dbOk = true;

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({
  getDb: () => mockDb,
  testConnection: async () => dbOk,
}));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { autoMigrate } from '../src/db/automigrate.js';
import { learningRecords, portalSessions, users } from '../src/db/schema/index.js';
import { BaseRepository, clampLimit } from '../src/repositories/base.js';
import { alocRoutes } from '../src/routes/aloc.js';
import { authRoutes, hashResetToken, normalizeEmail } from '../src/routes/auth.js';
import { healthRoutes } from '../src/routes/health.js';
import { llmRoutes, resetLlmRateLimiter } from '../src/routes/llm.js';
import {
  registerEntityRoutes,
  parseEntityLimit,
  sanitizeSort,
} from '../src/routes/entity.js';

const tokenFor = (role: string) =>
  jwt.sign({ userId: `${role}-1`, email: `${role}@test.com`, role }, 'test-secret');
const asStudent = { authorization: `Bearer ${tokenFor('user')}` };
const asAdmin = { authorization: `Bearer ${tokenFor('admin')}` };

/** Collect every string reachable in a Drizzle SQL object (for eq values). */
function stringsIn(value: any, seen = new Set<any>(), out: string[] = []): string[] {
  if (typeof value === 'string') { out.push(value); return out; }
  if (!value || typeof value !== 'object' || seen.has(value)) return out;
  seen.add(value);
  for (const v of Object.values(value)) stringsIn(v, seen, out);
  return out;
}

describe('1. BaseRepository.filter combines ALL conditions (real PGlite)', () => {
  it('concept + subject + owner all apply; enum accepts mock_exam/speed_drill', async () => {
    const pg = new PGlite();
    await pg.waitReady;
    await autoMigrate(pg);
    await autoMigrate(pg); // additive enum migration is idempotent
    const db = drizzle(pg);
    mockDb = db;

    const [u1, u2] = await db.insert(users).values([
      { email: 'u1@test.com' },
      { email: 'u2@test.com' },
    ]).returning();
    await db.insert(learningRecords).values([
      { userId: u1.id, concept: 'Quadratics', subject: 'Mathematics' }, // match
      { userId: u1.id, concept: 'Quadratics', subject: 'Physics' },
      { userId: u1.id, concept: 'Algebra', subject: 'Mathematics' },
      { userId: u2.id, concept: 'Quadratics', subject: 'Mathematics' },
    ]);

    const repo = new BaseRepository(learningRecords, 'learning_records');
    const rows = await repo.filter(
      { concept: 'Quadratics', subject: 'Mathematics', userId: u1.id },
      '-created_at',
      100,
    );
    // The old chained-.where() code kept only the LAST condition
    // (userId) and would have returned 3 rows here.
    expect(rows).toHaveLength(1);
    expect(rows[0].concept).toBe('Quadratics');
    expect(rows[0].subject).toBe('Mathematics');
    expect(rows[0].userId).toBe(u1.id);

    // Sort allowlist + limit clamp at the repository layer.
    expect(await repo.list('-bogus; DROP TABLE users', 9999)).toHaveLength(4);
    expect(await repo.list('-updated_at', 0)).toHaveLength(1);
    expect(clampLimit(9999)).toBe(200);
    expect(clampLimit(-5)).toBe(1);
    expect(clampLimit('abc', 50)).toBe(50);

    // 7. New portal types are storable.
    const sessions = await db.insert(portalSessions).values([
      { userId: u1.id, portalType: 'mock_exam' as any },
      { userId: u1.id, portalType: 'speed_drill' as any },
    ]).returning();
    expect(sessions.map((s: any) => s.portalType).sort())
      .toEqual(['mock_exam', 'speed_drill']);

    await pg.close();
  }, 30000);
});

describe('2 + 8. ALOC bulk admin gate, timeout signal, no upstream leak', () => {
  let app: any;
  let fetchMock: any;

  beforeEach(async () => {
    process.env.ALOC_API_KEY = 'test-key';
    const chain: any = {
      from: () => chain,
      where: () => chain,
      then: (resolve: any) => resolve([]),
    };
    mockDb = {
      select: () => chain,
      insert: () => ({ values: async () => undefined }),
    };
    fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: [] }),
      text: async () => '',
    }));
    vi.stubGlobal('fetch', fetchMock);
    app = Fastify();
    await app.register(alocRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    delete process.env.ALOC_API_KEY;
  });

  it('student -> 403 on /sync/bulk (fetch never called), admin -> 200', async () => {
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/aloc/sync/bulk',
      headers: asStudent,
      payload: { subjects: ['Mathematics'], dryRun: true },
    });
    expect(forbidden.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();

    const ok = await app.inject({
      method: 'POST',
      url: '/api/aloc/sync/bulk',
      headers: asAdmin,
      payload: { subjects: ['Mathematics'], dryRun: true },
    });
    expect(ok.statusCode).toBe(200);
    // Fetch carries an abort/timeout signal.
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('upstream error body is not echoed to the client', async () => {
    fetchMock.mockImplementation(async () => ({
      ok: false,
      status: 500,
      headers: { get: () => null },
      json: async () => ({}),
      text: async () => 'SECRET upstream internals',
    }));
    const res = await app.inject({
      method: 'GET',
      url: '/api/aloc/questions?subject=Chemistry&search=LeakCheck',
      headers: asStudent,
    });
    expect(res.statusCode).toBe(502);
    expect(res.body).not.toContain('SECRET');
  });
});

describe('3. Auth hardening', () => {
  let app: any;
  let selectRows: any[];
  let inserted: any;
  let updated: any;
  let whereArgs: any[];

  beforeEach(async () => {
    selectRows = [];
    inserted = undefined;
    updated = undefined;
    whereArgs = [];
    mockDb = {
      select: () => ({
        from: () => ({
          where: (arg: any) => {
            whereArgs.push(arg);
            return { limit: async () => selectRows };
          },
        }),
      }),
      insert: () => ({
        values: (v: any) => {
          inserted = v;
          return {
            returning: async () => [{
              id: 'user-1', email: v.email, firstName: v.firstName,
              middleName: v.middleName, lastName: v.lastName, role: 'user',
            }],
          };
        },
      }),
      update: () => ({
        set: (v: any) => {
          updated = v;
          return { where: async () => undefined };
        },
      }),
    };
    app = Fastify();
    await app.register(authRoutes);
    await app.ready();
  });

  afterEach(async () => { await app.close(); });

  const post = (url: string, payload: any) =>
    app.inject({ method: 'POST', url, payload });

  it('normalizeEmail trims + lowercases, rejects non-strings/garbage', () => {
    expect(normalizeEmail('  Foo@Example.COM ')).toBe('foo@example.com');
    expect(normalizeEmail(42)).toBeNull();
    expect(normalizeEmail('not-an-email')).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });

  it('register stores the normalized email', async () => {
    const res = await post('/api/auth/register', {
      email: '  Foo@Example.COM ', password: 'password123', firstName: ' Foo ',
    });
    expect(res.statusCode).toBe(201);
    expect(inserted.email).toBe('foo@example.com');
    expect(inserted.firstName).toBe('Foo');
  });

  it('register rejects 7-char password (min 8) and non-string fields with 400', async () => {
    expect((await post('/api/auth/register',
      { email: 'a@test.com', password: '1234567' })).statusCode).toBe(400);
    expect((await post('/api/auth/register',
      { email: 42, password: 'password123' })).statusCode).toBe(400);
    expect((await post('/api/auth/register',
      { email: 'a@test.com', password: { x: 1 } })).statusCode).toBe(400);
    expect((await post('/api/auth/register',
      { email: 'a@test.com', password: 'password123', firstName: 7 })).statusCode).toBe(400);
    const stringBody = await app.inject({
      method: 'POST', url: '/api/auth/register',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify('nope'),
    });
    expect(stringBody.statusCode).toBe(400);
  });

  it('login looks up the normalized email; bad types -> 400 not 500', async () => {
    selectRows = [];
    const res = await post('/api/auth/login',
      { email: '  Foo@Example.COM ', password: 'whatever1' });
    expect(res.statusCode).toBe(401);
    expect(stringsIn(whereArgs[0])).toContain('foo@example.com');

    expect((await post('/api/auth/login',
      { email: ['a@test.com'], password: 'x' })).statusCode).toBe(400);
    expect((await post('/api/auth/login',
      { email: 'a@test.com', password: 123 })).statusCode).toBe(400);
  });

  it('forgot: generic response either way, token hashed at rest, never logged', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      selectRows = [{ id: 'user-1', email: 'a@test.com' }];
      const known = await post('/api/auth/forgot-password', { email: ' A@Test.com ' });
      expect(known.statusCode).toBe(200);
      // Stored value is a sha256 hex hash, not a raw usable token.
      expect(updated.resetToken).toMatch(/^[0-9a-f]{64}$/);
      expect(logSpy).not.toHaveBeenCalled();

      selectRows = [];
      const unknown = await post('/api/auth/forgot-password', { email: 'ghost@test.com' });
      expect(unknown.statusCode).toBe(200);
      expect(JSON.parse(unknown.body)).toEqual(JSON.parse(known.body));

      // Malformed email: still the same generic response (no enumeration).
      const malformed = await post('/api/auth/forgot-password', { email: 42 });
      expect(malformed.statusCode).toBe(200);
      expect(JSON.parse(malformed.body)).toEqual(JSON.parse(known.body));
    } finally {
      logSpy.mockRestore();
    }
  });

  it('reset looks up sha256(token), enforces min 8, type-checks', async () => {
    selectRows = [{
      id: 'user-1',
      resetTokenExpires: new Date(Date.now() + 60_000),
    }];
    const raw = 'raw-reset-token';
    const res = await post('/api/auth/reset-password',
      { resetToken: raw, newPassword: 'newpassword1' });
    expect(res.statusCode).toBe(200);
    const expectedHash = crypto.createHash('sha256').update(raw).digest('hex');
    expect(hashResetToken(raw)).toBe(expectedHash);
    expect(stringsIn(whereArgs[0])).toContain(expectedHash);
    expect(stringsIn(whereArgs[0])).not.toContain(raw);

    expect((await post('/api/auth/reset-password',
      { resetToken: raw, newPassword: '1234567' })).statusCode).toBe(400);
    expect((await post('/api/auth/reset-password',
      { resetToken: 42, newPassword: 'newpassword1' })).statusCode).toBe(400);
  });
});

describe('4. Health status reflects DB state', () => {
  it('200 when connected, 503 when disconnected, same body shape', async () => {
    const app = Fastify();
    await app.register(healthRoutes);
    await app.ready();

    dbOk = true;
    const ok = await app.inject({ method: 'GET', url: '/api/health' });
    expect(ok.statusCode).toBe(200);
    expect(JSON.parse(ok.body)).toMatchObject({ status: 'ok', database: 'connected' });

    dbOk = false;
    const bad = await app.inject({ method: 'GET', url: '/api/health' });
    expect(bad.statusCode).toBe(503);
    const body = JSON.parse(bad.body);
    expect(body).toMatchObject({ status: 'degraded', database: 'disconnected' });
    expect(body.timestamp).toBeDefined();

    dbOk = true;
    await app.close();
  });
});

describe('5. LLM invoke: 503 without key, caps, timeout signal', () => {
  let app: any;
  let fetchMock: any;

  beforeEach(async () => {
    resetLlmRateLimiter();
    delete process.env.GROQ_API_KEY;
    fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({ choices: [{ message: { content: 'hello' } }] }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    app = Fastify();
    await app.register(llmRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
  });

  const invoke = (payload: any) => app.inject({
    method: 'POST', url: '/api/llm/invoke', headers: asStudent, payload,
  });

  it('missing GROQ_API_KEY -> 503 with clear message (not 500)', async () => {
    const res = await invoke({ prompt: 'hi' });
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error).toMatch(/not configured/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('caps message count / size and validates shape', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    const many = Array.from({ length: 65 }, () => ({ role: 'user', content: 'hi' }));
    expect((await invoke({ messages: many })).statusCode).toBe(413);
    expect((await invoke({
      messages: [{ role: 'user', content: 'x'.repeat(32_001) }],
    })).statusCode).toBe(413);
    expect((await invoke({
      messages: [{ role: 'user', content: 42 }],
    })).statusCode).toBe(400);
    expect((await invoke({
      messages: [{ role: 'hacker', content: 'hi' }],
    })).statusCode).toBe(400);
    expect((await invoke({ prompt: 'x'.repeat(100_001) })).statusCode).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('valid request reaches Groq with an abort/timeout signal', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    const res = await invoke({ prompt: 'hi' });
    expect(res.statusCode).toBe(200);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});

describe('6. Entity routes: limit clamp, sort sanitize, generic 500', () => {
  it('parseEntityLimit clamps to 1..200; sanitizeSort rejects junk', () => {
    expect(parseEntityLimit('99999', 100)).toBe(200);
    expect(parseEntityLimit('-3', 100)).toBe(1);
    expect(parseEntityLimit('0', 100)).toBe(1);
    expect(parseEntityLimit('abc', 100)).toBe(100);
    expect(parseEntityLimit(undefined, 200)).toBe(200);
    expect(sanitizeSort('-created_at')).toBe('-created_at');
    expect(sanitizeSort('concept')).toBe('concept');
    expect(sanitizeSort('-x; DROP TABLE users')).toBe('-created_at');
    expect(sanitizeSort(42)).toBe('-created_at');
  });

  it('route passes clamped limit/sanitized sort; DB errors stay generic', async () => {
    const calls: any[] = [];
    const service = {
      list: async (sort: string, limit: number) => {
        calls.push({ sort, limit });
        return [];
      },
      filter: async () => { throw new Error('pg: relation "secret_table" exploded'); },
    };
    const app = Fastify();
    await app.register(async (instance: any) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: 'Question', service, userScoped: false,
      });
    }, { prefix: '/api/entities/questions' });
    await app.ready();

    const list = await app.inject({
      method: 'GET',
      url: '/api/entities/questions/list?limit=99999&sort=-x%3BDROP',
      headers: asStudent,
    });
    expect(list.statusCode).toBe(200);
    expect(calls[0]).toEqual({ sort: '-created_at', limit: 200 });

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const res = await app.inject({
        method: 'GET',
        url: '/api/entities/questions/filter?concept=X',
        headers: asStudent,
      });
      expect(res.statusCode).toBe(500);
      expect(JSON.parse(res.body).error).toBe('Internal server error');
      expect(res.body).not.toContain('secret_table');
    } finally {
      errSpy.mockRestore();
    }
    await app.close();
  });
});
