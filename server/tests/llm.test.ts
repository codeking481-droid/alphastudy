import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock env/DB so authMiddleware works without a database or real secrets.
vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({ getDb: () => ({}) }));
vi.mock('../src/db/schema/index.js', () => ({ users: { id: 'id', email: 'email' } }));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { llmRoutes, resetLlmRateLimiter } from '../src/routes/llm.js';

const tokenFor = (userId: string) =>
  jwt.sign({ userId, email: `${userId}@test.com`, role: 'user' }, 'test-secret');

describe('/api/llm/invoke security', () => {
  let app: any;

  beforeEach(async () => {
    resetLlmRateLimiter();
    process.env.GROQ_API_KEY = 'test-key-not-real';
    delete process.env.LLM_RATE_LIMIT_MAX;
    delete process.env.LLM_RATE_LIMIT_WINDOW_MS;
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({ choices: [{ message: { content: 'hello' } }] }),
    })));
    app = Fastify();
    await app.register(llmRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
    delete process.env.LLM_RATE_LIMIT_MAX;
  });

  const invoke = (headers: Record<string, string> = {}) =>
    app.inject({
      method: 'POST',
      url: '/api/llm/invoke',
      headers,
      payload: { prompt: 'hi' },
    });

  it('unauthenticated -> 401 with standard error shape', async () => {
    const res = await invoke();
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body)).toEqual({
      success: false,
      error: 'Authentication required',
    });
  });

  it('invalid token -> 401', async () => {
    const res = await invoke({ authorization: 'Bearer not-a-real-token' });
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body).success).toBe(false);
  });

  it('authenticated request succeeds (mocked Groq)', async () => {
    const res = await invoke({ authorization: `Bearer ${tokenFor('user-1')}` });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ success: true, data: 'hello' });
  });

  it('rate limit -> 429 after threshold (env-configurable)', async () => {
    process.env.LLM_RATE_LIMIT_MAX = '3';
    const headers = { authorization: `Bearer ${tokenFor('user-1')}` };
    for (let i = 0; i < 3; i++) {
      expect((await invoke(headers)).statusCode).toBe(200);
    }
    const res = await invoke(headers);
    expect(res.statusCode).toBe(429);
    const body = JSON.parse(res.body);
    expect(body.success).toBe(false);
    expect(body.error).toMatch(/too many/i);
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('rate limit is per-user: another user is unaffected', async () => {
    process.env.LLM_RATE_LIMIT_MAX = '2';
    const a = { authorization: `Bearer ${tokenFor('user-a')}` };
    const b = { authorization: `Bearer ${tokenFor('user-b')}` };
    await invoke(a);
    await invoke(a);
    expect((await invoke(a)).statusCode).toBe(429);
    expect((await invoke(b)).statusCode).toBe(200);
  });
});
