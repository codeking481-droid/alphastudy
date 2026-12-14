import { FastifyInstance } from 'fastify';
import { testConnection } from '../db/index.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/api/health', async (_, reply) => {
    const dbOk = await testConnection();
    // Same body shape either way; the STATUS carries the signal so load
    // balancers / uptime checks see a DB outage as unhealthy (503),
    // not as a healthy 200 with "degraded" buried in the body.
    return reply.status(dbOk ? 200 : 503).send({
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health/ready', async (_, reply) => {
    const dbOk = await testConnection();
    if (!dbOk) {
      return reply.status(503).send({ status: 'not ready' });
    }
    return { status: 'ready' };
  });
}
