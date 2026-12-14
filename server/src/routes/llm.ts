import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authMiddleware } from './auth.js';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// ============================================================================
// Per-user rate limiting for the LLM proxy.
// This endpoint spends real Groq quota, so it requires auth (see below) and
// is rate-limited per authenticated user (falling back to per-IP if a request
// somehow reaches the limiter without a user). Simple in-memory fixed-window
// limiter — adequate for a single-instance deployment; limits are
// env-configurable:
//   LLM_RATE_LIMIT_MAX        requests per window (default 30)
//   LLM_RATE_LIMIT_WINDOW_MS  window length in ms  (default 60000)
// Env is read per-request so limits can be tuned (and lowered in tests)
// without a restart of module state.
// ============================================================================

interface RateWindow {
  count: number;
  resetAt: number;
}

const rateWindows = new Map<string, RateWindow>();

export function llmRateLimitConfig(): { max: number; windowMs: number } {
  const max = parseInt(process.env.LLM_RATE_LIMIT_MAX || '', 10);
  const windowMs = parseInt(process.env.LLM_RATE_LIMIT_WINDOW_MS || '', 10);
  return {
    max: Number.isFinite(max) && max > 0 ? max : 30,
    windowMs: Number.isFinite(windowMs) && windowMs > 0 ? windowMs : 60_000,
  };
}

/** Test helper: clear all rate-limit windows. */
export function resetLlmRateLimiter(): void {
  rateWindows.clear();
}

export async function llmRateLimitMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const { max, windowMs } = llmRateLimitConfig();
  const userId = (request as any).user?.userId;
  const key = userId ? `user:${userId}` : `ip:${request.ip || 'unknown'}`;
  const now = Date.now();

  let window = rateWindows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 0, resetAt: now + windowMs };
    rateWindows.set(key, window);
  }
  window.count++;

  // Opportunistic cleanup so the map cannot grow unboundedly.
  if (rateWindows.size > 10_000) {
    for (const [k, w] of rateWindows) {
      if (w.resetAt <= now) rateWindows.delete(k);
    }
  }

  if (window.count > max) {
    const retryAfterSeconds = Math.max(1, Math.ceil((window.resetAt - now) / 1000));
    reply.header('Retry-After', String(retryAfterSeconds));
    return reply.status(429).send({
      success: false,
      error: `Too many AI requests. Please wait ${retryAfterSeconds}s and try again.`,
    });
  }
}
const PRIMARY_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
// Retired llama models 404 on free tier (2026-08); current free fallbacks:
const FALLBACK_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3-32b'];

export const LLM_FETCH_TIMEOUT_MS = 30_000;
// Input caps: a single invoke must not be able to spend unbounded quota.
export const LLM_MAX_MESSAGES = 64;
export const LLM_MAX_MESSAGE_CHARS = 32_000;
export const LLM_MAX_TOTAL_CHARS = 100_000;
const LLM_ROLES = new Set(['system', 'user', 'assistant']);

async function callGroq(model: string, body: any, apiKey: string) {
  const res = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, model }),
    signal: AbortSignal.timeout(LLM_FETCH_TIMEOUT_MS),
  });
  const text = await res.text();
  return { res, text };
}

export async function llmRoutes(app: FastifyInstance) {
  // Auth + per-user rate limit: previously this proxy was open to anyone,
  // who could burn the Groq quota and take the product down.
  app.post(
    '/api/llm/invoke',
    { preHandler: [authMiddleware, llmRateLimitMiddleware] },
    async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      // Missing server config is "service unavailable", not a 500 crash:
      // clients can show "AI is not set up yet" instead of an error.
      console.error('LLM proxy: GROQ_API_KEY not set');
      return reply.status(503).send({ success: false, error: 'AI is not configured on the server yet (missing GROQ_API_KEY).' });
    }

    const rawBody = request.body as any;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return reply.status(400).send({ success: false, error: 'prompt or messages array is required' });
    }
    const body = rawBody;
    const { prompt, messages, response_json_schema, temperature, max_tokens } = body;

    // Build messages array — accept either `messages` array or `prompt` string
    let chatMessages: any[] = [];
    if (messages !== undefined && messages !== null) {
      if (!Array.isArray(messages) || messages.length === 0) {
        return reply.status(400).send({ success: false, error: 'messages must be a non-empty array' });
      }
      if (messages.length > LLM_MAX_MESSAGES) {
        return reply.status(413).send({ success: false, error: `Too many messages (max ${LLM_MAX_MESSAGES})` });
      }
      let totalChars = 0;
      for (const m of messages) {
        if (!m || typeof m !== 'object' || typeof m.content !== 'string' ||
            (m.role !== undefined && !LLM_ROLES.has(m.role))) {
          return reply.status(400).send({ success: false, error: 'Each message needs a valid role and string content' });
        }
        if (m.content.length > LLM_MAX_MESSAGE_CHARS) {
          return reply.status(413).send({ success: false, error: `Message too long (max ${LLM_MAX_MESSAGE_CHARS} characters)` });
        }
        totalChars += m.content.length;
        chatMessages.push({ role: m.role || 'user', content: m.content });
      }
      if (totalChars > LLM_MAX_TOTAL_CHARS) {
        return reply.status(413).send({ success: false, error: `Request too large (max ${LLM_MAX_TOTAL_CHARS} characters)` });
      }
    } else if (typeof prompt === 'string' && prompt.trim()) {
      if (prompt.length > LLM_MAX_TOTAL_CHARS) {
        return reply.status(413).send({ success: false, error: `Prompt too long (max ${LLM_MAX_TOTAL_CHARS} characters)` });
      }
      // Parse formatted prompt like "[system]: ...\n\n[user]: ..."
      const parts = prompt.split(/\n\n(?=\[(?:system|user|assistant)\]:)/);
      if (parts.length > 1) {
        chatMessages = parts.map((part: string) => {
          const match = part.match(/^\[(system|user|assistant)\]:\s*([\s\S]*)$/);
          if (match) {
            return { role: match[1], content: match[2].trim() };
          }
          return { role: 'user', content: part.trim() };
        });
      } else {
        chatMessages = [{ role: 'user', content: prompt }];
      }
    } else {
      return reply.status(400).send({ success: false, error: 'prompt or messages array is required' });
    }

    // Build base request (without model). Callers may request a cooler
    // temperature / larger budget (e.g. question generation); clamp both
    // so a client cannot run up unbounded cost.
    const clampNumber = (value: unknown, fallback: number, min: number, max: number) => {
      const n = Number(value);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    const baseBody: any = {
      messages: chatMessages,
      temperature: clampNumber(temperature, 0.7, 0, 2),
      max_tokens: Math.floor(clampNumber(max_tokens, 4096, 1, 8192)),
    };
    if (response_json_schema) baseBody.response_format = { type: 'json_object' };

    const models = [PRIMARY_MODEL, ...FALLBACK_MODELS.filter(m => m !== PRIMARY_MODEL)];
    let lastError = '';
    for (const model of models) {
      try {
        const { res, text } = await callGroq(model, baseBody, apiKey);
        if (!res.ok) {
          lastError = text.substring(0, 500);
          console.error(`Groq ${model} error ${res.status}:`, lastError);
          if (res.status === 429 || res.status === 404 || res.status === 502 || res.status === 529) {
            if (model !== models[models.length - 1]) {
              console.log(`→ Retrying with fallback ${models[models.indexOf(model) + 1]}`);
              continue;
            }
            return reply.status(res.status === 429 ? 429 : 502).send({ success: false, error: res.status === 429 ? 'AI is busy right now. Wait small, then tap again.' : 'AI lesson failed. Tap again.' });
          }
          return reply.status(502).send({ success: false, error: `Groq API error: ${res.status}` });
        }
        let data: any;
        try { data = JSON.parse(text); } catch { return reply.status(502).send({ success: false, error: 'Groq returned invalid JSON' }); }
        const content = data.choices?.[0]?.message?.content || '';
        if (!content) {
          console.error(`Groq ${model} empty content`, JSON.stringify(data).substring(0, 500));
          continue;
        }
        if (model !== PRIMARY_MODEL) console.log(`✅ Groq fallback ${model} succeeded`);
        if (response_json_schema) {
          try {
            let jsonStr = content;
            const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
            if (jsonMatch) jsonStr = jsonMatch[1].trim();
            const firstBrace = jsonStr.indexOf('{');
            const lastBrace = jsonStr.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1) jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
            const parsed = JSON.parse(jsonStr);
            return reply.send({ success: true, data: parsed });
          } catch {
            return reply.send({ success: true, data: { reply: content } });
          }
        }
        return reply.send({ success: true, data: content });
      } catch (error: any) {
        lastError = error.message;
        console.error(`LLM proxy error on ${model}:`, error.message);
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
          return reply.status(504).send({ success: false, error: 'AI request timed out. Please try again.' });
        }
        if (model === models[models.length - 1]) {
          return reply.status(502).send({ success: false, error: 'AI request failed. Please try again.' });
        }
      }
    }
    void lastError;
    return reply.status(502).send({ success: false, error: 'AI request failed. Please try again.' });
    },
  );
}
