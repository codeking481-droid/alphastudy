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
}

// Fields that must never leave the server, even to the record's owner.
const SENSITIVE_FIELDS: Record<string, string[]> = {
  User: ['passwordHash', 'resetToken', 'resetTokenExpires'],
};

export async function registerEntityRoutes(
  app: FastifyInstance,
  options: EntityRouteOptions
) {
  const { basePath, entityName, service, userScoped = true, ownerField = 'userId' } = options;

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

  // All entity routes require auth
  app.addHook('preHandler', authMiddleware);

  // ── LIST ──────────────────────────────────────────────────────────
  app.get(`${basePath}/list`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { sort, limit } = request.query as { sort?: string; limit?: string };
      const userId = (request as any).user?.userId;

      let result;
      if (userScoped && userId) {
        result = await service.listByUser(userId, sort || '-created_at', limit ? parseInt(limit, 10) : 200, ownerField);
      } else {
        result = await service.list(sort || '-created_at', limit ? parseInt(limit, 10) : 200);
      }
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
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
        result = await service.filterByUser(userId, parsedFilters, sort || '-created_at', limit ? parseInt(limit, 10) : 100, ownerField);
      } else {
        result = await service.filter(parsedFilters, sort || '-created_at', limit ? parseInt(limit, 10) : 100);
      }
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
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
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  // ── CREATE ────────────────────────────────────────────────────────
  app.post(`${basePath}`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = request.body as any;
      const userId = (request as any).user?.userId;

      if (userScoped && userId && ownerField === 'userId') {
        data.userId = userId;
      }

      const result = await service.create(data);
      return reply.status(201).send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      return reply.status(400).send({ success: false, error: error.message });
    }
  });

  // ── UPDATE ────────────────────────────────────────────────────────
  app.put(`${basePath}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { id } = request.params as { id: string };
      const data = request.body as any;
      const result = await service.update(id, data, scopeUserId(request), ownerField);
      return reply.send({ success: true, data: sanitize(result) });
    } catch (error: any) {
      if (error.message?.includes('not found')) {
        return reply.status(404).send({ success: false, error: error.message });
      }
      return reply.status(400).send({ success: false, error: error.message });
    }
  });

  // ── DELETE ────────────────────────────────────────────────────────
  app.delete(`${basePath}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { id } = request.params as { id: string };
      await service.delete(id, scopeUserId(request), ownerField);
      return reply.send({ success: true });
    } catch (error: any) {
      if (error.message?.includes('not found')) {
        return reply.status(404).send({ success: false, error: error.message });
      }
      return reply.status(500).send({ success: false, error: error.message });
    }
  });
}
