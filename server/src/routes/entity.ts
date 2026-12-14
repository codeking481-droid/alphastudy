import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authMiddleware } from './auth.js';

interface EntityRouteOptions {
  basePath: string;
  entityName: string;
  service: any;
  /**
   * true  = private, user-owned records (LearningRecord, Mistake, Note,
   *         Mission, PortalSession, ConversationMessage,
   *         ReasoningTranscript, and User itself): list/filter/get/update/
   *         delete are all scoped to the authenticated user, and another
   *         user's record returns 404 (existence is never leaked).
   * false = shared/global content with no owner (Question, Concept):
   *         any authenticated user may read it.
   */
  userScoped?: boolean;
  /** Field holding the owner's user id. 'userId' normally; 'id' for User. */
  ownerField?: string;
  /**
   * Who may create/update/delete through the HTTP entity API.
   * 'authenticated' (default): any signed-in user, still owner-scoped when
   *   userScoped is true.
   * 'admin': only JWTs carrying role 'admin'. Used for shared/global
   *   content (Question, Concept): every student may READ the question
   *   bank, but no student may write, edit or delete shared questions or
   *   curriculum nodes — one bad write would poison every student's exam.
   *   Server-side system paths (ALOC sync, seed scripts) write directly
   *   to the database and never go through this API, so they are
   *   unaffected.
   */
  writeAccess?: 'authenticated' | 'admin';
  /** Override writeAccess for POST only (e.g. User: registration is the
   *  public create path, so entity-API creation is admin-only while a
   *  user may still update their own profile fields). */
  createAccess?: 'authenticated' | 'admin';
}

// Fields that must never leave the server, even to the record's owner.
const SENSITIVE_FIELDS: Record<string, string[]> = {
  User: ['passwordHash', 'resetToken', 'resetTokenExpires'],
};

// Fields a client may never set through the entity API, even on its own
// record. Without this, PUT /users/:own-id { role: 'admin' } would be a
// one-request privilege escalation into shared-content writes, and a
// client-set passwordHash/resetToken would bypass the auth flows.
const PROTECTED_WRITE_FIELDS: Record<string, string[]> = {
  User: ['role', 'passwordHash', 'resetToken', 'resetTokenExpires'],
};

/**
 * Minimal shape validation for shared-content writes. Admin/system writes
 * still must not store a question that cannot be graded honestly
 * (empty text, fewer than 2 options, answer key outside the options).
 * Returns an error message, or null when the payload is acceptable.
 * Partial updates only validate the fields they carry.
 */
function validateSharedWrite(entityName: string, data: any, partial: boolean): string | null {
  if (!data || typeof data !== 'object') return 'Invalid data';
  if (entityName === 'Question') {
    if (!partial || data.questionText !== undefined) {
      if (typeof data.questionText !== 'string' || !data.questionText.trim()) {
        return 'Question.questionText must be a non-empty string';
      }
    }
    if (!partial || data.options !== undefined) {
      if (!Array.isArray(data.options) || data.options.length < 2 ||
          data.options.some((o: unknown) => typeof o !== 'string' || !o.trim())) {
        return 'Question.options must be an array of at least 2 non-empty strings';
      }
    }
    if (!partial || data.correctIndex !== undefined) {
      const optionCount = Array.isArray(data.options) ? data.options.length : null;
      if (!Number.isInteger(data.correctIndex) || data.correctIndex < 0 ||
          (optionCount !== null && data.correctIndex >= optionCount)) {
        return 'Question.correctIndex must be an integer index into options';
      }
    }
    if (!partial && (typeof data.concept !== 'string' || !data.concept.trim())) {
      return 'Question.concept must be a non-empty string';
    }
  }
  if (entityName === 'Concept') {
    if (!partial || data.concept !== undefined) {
      if (typeof data.concept !== 'string' || !data.concept.trim()) {
        return 'Concept.concept must be a non-empty string';
      }
    }
  }
  return null;
}


// ── Query-param hardening ───────────────────────────────────────────
// limit is clamped to 1..200 (a client asking for limit=1000000 or
// limit=-1 must not turn into an unbounded/negative SQL LIMIT), and
// sort must look like a plain field name. The repository additionally
// validates the sort field against the table's real columns and falls
// back to created_at for anything unknown.
export const ENTITY_MAX_LIMIT = 200;

export function parseEntityLimit(raw: unknown, fallback: number): number {
  const n = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw);
  if (!Number.isFinite(n)) return Math.min(Math.max(fallback, 1), ENTITY_MAX_LIMIT);
  return Math.min(Math.max(Math.floor(n), 1), ENTITY_MAX_LIMIT);
}

const SORT_RE = /^-?[A-Za-z][A-Za-z0-9_]*$/;
export function sanitizeSort(raw: unknown): string {
  return typeof raw === 'string' && SORT_RE.test(raw) ? raw : '-created_at';
}

// Errors safe to show clients verbatim; everything else (DB/driver
// messages with table/column/constraint detail) becomes generic.
const SAFE_ERRORS = new Set(['Invalid data', 'Invalid ID']);
function clientError(error: any, fallback: string): string {
  return SAFE_ERRORS.has(error?.message) ? error.message : fallback;
}

export async function registerEntityRoutes(
  app: FastifyInstance,
  options: EntityRouteOptions
) {
  const {
    basePath, entityName, service, userScoped = true, ownerField = 'userId',
    writeAccess = 'authenticated', createAccess,
  } = options;

  const sanitize = (data: any): any => {
    const fields = SENSITIVE_FIELDS[entityName];
    if (!fields || !data || typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map(sanitize);
    const copy = { ...data };
    for (const field of fields) delete copy[field];
    return copy;
  };

  // Authenticated user id to scope by, or undefined for shared entities.
  const scopeUserId = (request: FastifyRequest): string | undefined =>
    userScoped ? (request as any).user?.userId : undefined;

  const isAdmin = (request: FastifyRequest): boolean =>
    (request as any).user?.role === 'admin';

  // Returns true when the write may proceed; otherwise sends 403.
  const guardWrite = (
    request: FastifyRequest, reply: FastifyReply,
    access: 'authenticated' | 'admin',
  ): boolean => {
    if (access === 'admin' && !isAdmin(request)) {
      reply.status(403).send({
        success: false,
        error: `${entityName} records are shared content and can only be changed by an admin`,
      });
      return false;
    }
    return true;
  };

  const stripProtected = (data: any): any => {
    const fields = PROTECTED_WRITE_FIELDS[entityName];
    if (!fields || !data || typeof data !== 'object') return data;
    const copy = { ...data };
    for (const field of fields) delete copy[field];
    return copy;
  };

  // All entity routes require auth
  app.addHook('preHandler', authMiddleware);

  // ── LIST ──────────────────────────────────────────────────────────
  app.get(`${basePath}/list`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { sort, limit } = request.query as { sort?: string; limit?: string };
      const userId = (request as any).user?.userId;

      let result;
      if (userScoped && userId) {
        result = await service.listByUser(userId, sanitizeSort(sort), parseEntityLimit(limit, 200), ownerField);
      } else {
        result = await service.list(sanitizeSort(sort), parseEntityLimit(limit, 200));
      }
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      console.error(`${entityName} list failed:`, error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  });

  // ── FILTER ────────────────────────────────────────────────────────
  app.get(`${basePath}/filter`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = request.query as Record<string, string>;
      const { sort, limit, ...filters } = query;
      const userId = (request as any).user?.userId;

      const parsedFilters: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(filters)) {
        if (key === 'sort' || key === 'limit') continue;
        if (value === 'true') parsedFilters[key] = true;
        else if (value === 'false') parsedFilters[key] = false;
        else if (!isNaN(Number(value))) parsedFilters[key] = Number(value);
        else parsedFilters[key] = value;
      }

      let result;
      if (userScoped && userId) {
        result = await service.filterByUser(userId, parsedFilters, sanitizeSort(sort), parseEntityLimit(limit, 100), ownerField);
      } else {
        result = await service.filter(parsedFilters, sanitizeSort(sort), parseEntityLimit(limit, 100));
      }
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      console.error(`${entityName} filter failed:`, error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  });

  // ── GET BY ID ─────────────────────────────────────────────────────
  app.get(`${basePath}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { id } = request.params as { id: string };
      const result = await service.get(id, scopeUserId(request), ownerField);
      if (!result) {
        return reply.status(404).send({ success: false, error: `${entityName} not found` });
      }
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      console.error(`${entityName} get failed:`, error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  });

  // ── CREATE ────────────────────────────────────────────────────────
  app.post(`${basePath}`, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!guardWrite(request, reply, createAccess ?? writeAccess)) return;
    try {
      const data = stripProtected(request.body as any);
      const invalid = validateSharedWrite(entityName, data, false);
      if (invalid) return reply.status(400).send({ success: false, error: invalid });
      const userId = (request as any).user?.userId;

      if (userScoped && userId && ownerField === 'userId') {
        data.userId = userId;
      }

      const result = await service.create(data);
      return reply.status(201).send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      console.error(`${entityName} create failed:`, error);
      return reply.status(400).send({ success: false, error: clientError(error, 'Could not create record') });
    }
  });

  // ── UPDATE ────────────────────────────────────────────────────────
  app.put(`${basePath}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!guardWrite(request, reply, writeAccess)) return;
    try {
      const { id } = request.params as { id: string };
      const data = stripProtected(request.body as any);
      const invalid = validateSharedWrite(entityName, data, true);
      if (invalid) return reply.status(400).send({ success: false, error: invalid });
      const result = await service.update(id, data, scopeUserId(request), ownerField);
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      if (error.message?.includes('not found')) {
        return reply.status(404).send({ success: false, error: `${entityName} not found` });
      }
      console.error(`${entityName} update failed:`, error);
      return reply.status(400).send({ success: false, error: clientError(error, 'Could not update record') });
    }
  });

  // ── DELETE ────────────────────────────────────────────────────────
  app.delete(`${basePath}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!guardWrite(request, reply, writeAccess)) return;
    try {
      const { id } = request.params as { id: string };
      await service.delete(id, scopeUserId(request), ownerField);
      return reply.send({ success: true });
    } catch (error: any) {
      if (error.message?.includes('not found')) {
        return reply.status(404).send({ success: false, error: `${entityName} not found` });
      }
      console.error(`${entityName} delete failed:`, error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  });
}
