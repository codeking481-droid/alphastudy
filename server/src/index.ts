import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import compress from '@fastify/compress';
import { getEnv } from './config/env.js';
import { closeDb, getPglite, isEmbeddedDb } from './db/index.js';
import { autoMigrate } from './db/automigrate.js';
import { errorHandler } from './middleware/errors.js';
import { cacheControlFor } from './cacheHeaders.js';
import { healthRoutes } from './routes/health.js';
import { llmRoutes } from './routes/llm.js';
import { authRoutes } from './routes/auth.js';
import { alocRoutes } from './routes/aloc.js';
import { curriculumRoutes } from './routes/curriculum.js';
import { leagueRoutes } from './routes/league.js';
import { reportRoutes } from './routes/reports.js';
import { registerEntityRoutes } from './routes/entity.js';
import {
  conversationMessages, learningRecords, mistakes, missions,
  notes, questions, portalSessions, concepts, users, reasoningTranscripts,
} from './repositories/index.js';
import { EntityService } from './services/entity.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function buildServer() {
  const env = getEnv();
  const app = Fastify({
    trustProxy: true,
    logger: {
      level: env.LOG_LEVEL,
      transport: env.APP_ENV === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  });

  // Security headers (OWASP 2026) — must be first
  await app.register(helmet, {
    contentSecurityPolicy: false, // Vite inline scripts need unsafe-inline; keep false until strict CSP
    crossOriginEmbedderPolicy: false,
  });
  // Compression — must be before static
  await app.register(compress, { global: true, threshold: 1024 });
  // Global rate limit: 200 req / 15min per IP
  await app.register(rateLimit, { max: 200, timeWindow: '15 minutes', addHeaders: { 'x-ratelimit-remaining': true } });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  });
  await app.register(errorHandler);
  await app.register(healthRoutes);
  await app.register(llmRoutes);
  await app.register(authRoutes);
  await app.register(alocRoutes);
  await app.register(curriculumRoutes);
  await app.register(leagueRoutes);
  await app.register(reportRoutes);

  // Entity routes. Private user-owned records are user-scoped (another
  // user's record 404s on get/update/delete — IDOR protection). Question and
  // Concept are shared/global content (synced past questions, curriculum
  // nodes) with no owner: readable by any authenticated user, but writes
  // are admin-only (writeAccess) so no student can poison the shared bank.
  // ALOC sync and seed tooling write server-side directly to the DB and
  // are not affected. User is self-owned (ownerField 'id'); entity-API
  // creation is admin-only because registration is the public create path,
  // and role/password fields are never client-writable (routes/entity.ts).
  const entityRoutes: Array<{
    path: string; name: string; service: EntityService; userScoped: boolean;
    ownerField?: string; writeAccess?: 'authenticated' | 'admin';
    createAccess?: 'authenticated' | 'admin';
  }> = [
    { path: '/api/entities/conversation-messages', name: 'ConversationMessage', service: new EntityService(conversationMessages), userScoped: true },
    { path: '/api/entities/learning-records', name: 'LearningRecord', service: new EntityService(learningRecords), userScoped: true },
    { path: '/api/entities/mistakes', name: 'Mistake', service: new EntityService(mistakes), userScoped: true },
    { path: '/api/entities/missions', name: 'Mission', service: new EntityService(missions), userScoped: true },
    { path: '/api/entities/notes', name: 'Note', service: new EntityService(notes), userScoped: true },
    { path: '/api/entities/questions', name: 'Question', service: new EntityService(questions), userScoped: false, writeAccess: 'admin' },
    { path: '/api/entities/portal-sessions', name: 'PortalSession', service: new EntityService(portalSessions), userScoped: true },
    { path: '/api/entities/concepts', name: 'Concept', service: new EntityService(concepts), userScoped: false, writeAccess: 'admin' },
    { path: '/api/entities/users', name: 'User', service: new EntityService(users), userScoped: true, ownerField: 'id', createAccess: 'admin' },
    { path: '/api/entities/reasoning-transcripts', name: 'ReasoningTranscript', service: new EntityService(reasoningTranscripts), userScoped: true },
  ];

  for (const route of entityRoutes) {
    await app.register(async (instance) => {
      await registerEntityRoutes(instance, {
        basePath: '', entityName: route.name, service: route.service,
        userScoped: route.userScoped, ownerField: route.ownerField,
        writeAccess: route.writeAccess, createAccess: route.createAccess,
      });
    }, { prefix: route.path });
  }

  // Serve frontend — look in multiple locations for the built SPA
  const possibleDistPaths = [
    path.join(__dirname, '../public'),     // production: server/public/
    path.join(__dirname, '../../dist'),    // dev: project root dist/
    path.join(__dirname, '../dist'),       // legacy: server/dist/
    path.join(process.cwd(), 'dist'),     // fallback: cwd dist/
  ];
  const distPath = possibleDistPaths.find(p => fs.existsSync(path.join(p, 'index.html')));
  if (distPath) {
    app.log.info(`Serving frontend from ${distPath}`);
    await app.register(fastifyStatic, {
      root: distPath,
      prefix: '/',
      decorateReply: true,
      // Shell/worker/manifest must revalidate (no-cache) or browsers
      // heuristically cache an old bundle across deploys; hashed
      // /assets/* are immutable. See cacheHeaders.ts.
      setHeaders: (reply, filePath) => {
        reply.header('Cache-Control', cacheControlFor(filePath));
      },
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.status(404).send({ success: false, error: 'Not found' });
      }
      return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
    });
  } else {
    app.log.warn('No frontend dist/ found — API-only mode');
  }

  return app;
}

async function start() {
  const env = getEnv();
  if (isEmbeddedDb()) {
    console.log('ℹ️  DATABASE_URL not set — running with embedded Postgres (PGlite)');
  }

  // Auto-migrate database on first boot
  try {
    await autoMigrate(env.DATABASE_URL ?? (await getPglite()));
  } catch (err) {
    console.error('⚠️  Auto-migration failed — server will start but some features may not work:', err);
  }

  const app = await buildServer();
  try {
    await app.listen({ port: env.API_PORT, host: '0.0.0.0' });
    console.log(`\n🚀 Alpha Study running on http://localhost:${env.API_PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
  const shutdown = async () => { await app.close(); await closeDb(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
