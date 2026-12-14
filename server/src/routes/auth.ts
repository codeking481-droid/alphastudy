import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { getEnv } from '../config/env.js';
import { getDb } from '../db/index.js';
import { users } from '../db/schema/index.js';
import { eq } from 'drizzle-orm';


// ---------------------------------------------------------------------------
// Input validation helpers.
// Bodies arrive as unknown JSON: a non-string email/password used to throw
// (e.g. password.length / bcrypt on an object) and surface as a 500.
// Every field is type-checked here so bad input is a clean 400.
// ---------------------------------------------------------------------------

/** New passwords (register + reset) need >= 8. Login is unaffected, so
 *  existing accounts with shorter passwords keep working. */
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Canonical email form used for storage and every lookup. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > 255 || !EMAIL_RE.test(email)) return null;
  return email;
}

function validPassword(value: unknown, enforceMin: boolean): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_PASSWORD_LENGTH &&
    (!enforceMin || value.length >= MIN_PASSWORD_LENGTH)
  );
}

function optionalName(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > 255) return undefined;
  return value.trim() || null;
}

function bodyObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

/** Reset tokens are stored only as a SHA-256 hash: a DB leak must not
 *  hand out live reset links. The raw token exists only in the email. */
export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function authRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------------------
  // Register — email + password + name fields
  // ---------------------------------------------------------------------------
  app.post('/api/auth/register', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = bodyObject(request.body);
    const email = normalizeEmail(body?.email);
    const password = body?.password;
    const firstName = optionalName(body?.firstName);
    const middleName = optionalName(body?.middleName);
    const lastName = optionalName(body?.lastName);

    if (!body || body.email === undefined || body.password === undefined) {
      return reply.status(400).send({ success: false, error: 'Email and password are required' });
    }
    if (!email) {
      return reply.status(400).send({ success: false, error: 'A valid email is required' });
    }
    if (!validPassword(password, true)) {
      return reply.status(400).send({ success: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }
    if (firstName === undefined || middleName === undefined || lastName === undefined) {
      return reply.status(400).send({ success: false, error: 'Name fields must be strings' });
    }

    const db = getDb();
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return reply.status(409).send({ success: false, error: 'Email already registered' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    // Guest claiming an account: convert guest row, progress preserved.
    let user: any;
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), getEnv().JWT_SECRET) as any;
        const [guestRow] = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
        if (guestRow && guestRow.email.endsWith('@guest.alphastudy.local')) {
          const [updated] = await db.update(users)
            .set({ email, passwordHash, firstName, middleName, lastName, updatedAt: new Date() })
            .where(eq(users.id, guestRow.id)).returning();
          user = updated;
        }
      } catch { /* invalid token: fall through to normal register */ }
    }
    if (!user) {
      const result = await db.insert(users)
        .values({ email, passwordHash, firstName, middleName, lastName }).returning();
      user = result[0];
    }

    const env = getEnv();
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '30d' },
    );

    return reply.status(201).send({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          middleName: user.middleName,
          lastName: user.lastName,
          role: user.role,
        },
      },
    });
  });


  // Guest start: signup must never block the game. Progress saved on guest
  // row; registering later with guest token converts it (see register).
  app.post('/api/auth/guest', async (_request: FastifyRequest, reply: FastifyReply) => {
    const db = getDb();
    const email = `guest-${crypto.randomUUID()}@guest.alphastudy.local`;
    const [user] = await db.insert(users).values({ email, passwordHash: null }).returning();
    const token = jwt.sign({ userId: user.id, email: user.email, role: user.role },
      getEnv().JWT_SECRET, { expiresIn: '30d' });
    return reply.status(201).send({ success: true, data: { token,
      user: { id: user.id, email: user.email, firstName: null, middleName: null, lastName: null, role: user.role, guest: true } } });
  });

  // ---------------------------------------------------------------------------
  // Login — email + password
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = bodyObject(request.body);
    const email = normalizeEmail(body?.email);
    const password = body?.password;
    if (!body || body.email === undefined || body.password === undefined) {
      return reply.status(400).send({ success: false, error: 'Email and password are required' });
    }
    // No minimum length on login: accounts created under the old >=6
    // rule (or any legacy rule) must still be able to sign in.
    if (!email || !validPassword(password, false) || !password) {
      return reply.status(400).send({ success: false, error: 'Email and password are required' });
    }

    const db = getDb();
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = result[0];
    if (!user || !user.passwordHash) {
      return reply.status(401).send({ success: false, error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.status(401).send({ success: false, error: 'Invalid email or password' });
    }

    const env = getEnv();
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '30d' },
    );

    return reply.send({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          middleName: user.middleName,
          lastName: user.lastName,
          role: user.role,
        },
      },
    });
  });

  // ---------------------------------------------------------------------------
  // Me — current authenticated user
  // ---------------------------------------------------------------------------
  app.get('/api/auth/me', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = (request as any).user;
    const db = getDb();
    const result = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        middleName: users.middleName,
        lastName: users.lastName,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, authUser.userId))
      .limit(1);

    if (result.length === 0) {
      return reply.status(404).send({ success: false, error: 'User not found' });
    }
    return reply.send({ success: true, data: result[0] });
  });

  // ---------------------------------------------------------------------------
  // Forgot Password — send reset email (stub: always returns success)
  // ---------------------------------------------------------------------------
  app.post('/api/auth/forgot-password', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = bodyObject(request.body);
    if (!body || body.email === undefined) {
      return reply.status(400).send({ success: false, error: 'Email is required' });
    }
    const email = normalizeEmail(body.email);

    // Always the same generic response — for unknown emails, malformed
    // emails, and even internal failures — so this endpoint can never
    // be used to enumerate accounts. Failures are logged server-side.
    try {
      if (email) {
        const db = getDb();
        const result = await db.select().from(users).where(eq(users.email, email)).limit(1);

        if (result.length > 0) {
          const resetToken = crypto.randomBytes(32).toString('hex');
          const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

          await db.update(users).set({
            // Hash at rest; the raw token only ever goes in the email
            // and is never written to logs.
            resetToken: hashResetToken(resetToken),
            resetTokenExpires: expiresAt,
            updatedAt: new Date(),
          }).where(eq(users.id, result[0].id));

          // TODO(production): send the reset email containing resetToken.
        }
      }
    } catch (error) {
      console.error('Forgot-password failed:', error);
    }

    return reply.send({
      success: true,
      data: { message: 'If an account exists with that email, a reset link has been sent.' },
    });
  });

  // ---------------------------------------------------------------------------
  // Reset Password — verify token and set new password
  // ---------------------------------------------------------------------------
  app.post('/api/auth/reset-password', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = bodyObject(request.body);
    const resetToken = body?.resetToken;
    const newPassword = body?.newPassword;
    if (!body || resetToken === undefined || newPassword === undefined) {
      return reply.status(400).send({ success: false, error: 'Reset token and new password are required' });
    }
    if (typeof resetToken !== 'string' || !resetToken || resetToken.length > 512) {
      return reply.status(400).send({ success: false, error: 'Invalid or expired reset token' });
    }
    if (!validPassword(newPassword, true)) {
      return reply.status(400).send({ success: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const db = getDb();
    // Stored value is the SHA-256 hash (see forgot-password).
    const result = await db.select().from(users).where(eq(users.resetToken, hashResetToken(resetToken))).limit(1);
    const user = result[0];

    if (!user || !user.resetTokenExpires) {
      return reply.status(400).send({ success: false, error: 'Invalid or expired reset token' });
    }

    if (new Date(user.resetTokenExpires) < new Date()) {
      return reply.status(400).send({ success: false, error: 'Invalid or expired reset token' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db.update(users).set({
      passwordHash,
      resetToken: null,
      resetTokenExpires: null,
      updatedAt: new Date(),
    }).where(eq(users.id, user.id));

    return reply.send({
      success: true,
      data: { message: 'Password has been reset successfully' },
    });
  });
}

// ---------------------------------------------------------------------------
// Auth middleware — exported for use in other route files
// ---------------------------------------------------------------------------
export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ success: false, error: 'Authentication required' });
  }
  const token = authHeader.slice(7);
  try {
    const env = getEnv();
    const decoded = jwt.verify(token, env.JWT_SECRET) as { userId: string; email: string; role: string };
    (request as any).user = decoded;
  } catch {
    return reply.status(401).send({ success: false, error: 'Invalid or expired token' });
  }
}

// Admin gate for shared-content/system operations (e.g. ALOC sync into the
// shared question bank). Runs after authMiddleware; role comes from the
// signed JWT, so promoting a user in the DB takes effect at next login.
export async function adminMiddleware(request: FastifyRequest, reply: FastifyReply) {
  if ((request as any).user?.role !== 'admin') {
    return reply.status(403).send({
      success: false,
      error: 'Admin access required for this operation',
    });
  }
}
