import type { BaseRepository } from '../repositories/base.js';

// ============================================================================
// EntityService — business-logic layer over BaseRepository.
//
// Ownership (IDOR protection):
//   User-owned entities (LearningRecord, Mistake, Note, Mission,
//   PortalSession, ConversationMessage, ReasoningTranscript) carry a
//   `userId`; the User entity is self-owned (`id` is the owner field).
//   When a caller passes `userId` (the authenticated user) plus the entity's
//   `ownerField`, get/update/delete only succeed for records that user owns.
//   Another user's record is indistinguishable from a missing one
//   (null / "Record not found" -> HTTP 404), so record existence never leaks.
//   Shared/global entities (Question, Concept — synced/authored content with
//   no owner) are registered without user scoping and pass no userId.
// ============================================================================


// JSON clients send timestamps as ISO strings; Drizzle timestamp columns
// expect Date objects (a string crashes with "value.toISOString is not a
// function" — found in live Phase 0+1 verification when recordAttempt sent
// nextReview/lastReviewed). Coerce known date fields on write.
const DATE_FIELDS = new Set([
  'createdAt', 'updatedAt', 'lastReviewed', 'nextReview',
  'resetTokenExpires', 'deadline', 'dueDate', 'scheduledAt', 'completedAt',
]);
export function coerceDateFields<T extends Record<string, any>>(data: T): T {
  if (!data || typeof data !== 'object') return data;
  const out: Record<string, any> = { ...data };
  for (const key of Object.keys(out)) {
    if (!DATE_FIELDS.has(key)) continue;
    const v = out[key];
    if (typeof v === 'string' && v) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) out[key] = d;
      else delete out[key]; // unparseable date: drop rather than crash the write
    }
  }
  return out as T;
}

export class EntityService {
  private repo: BaseRepository;

  constructor(repo: BaseRepository) {
    this.repo = repo;
  }

  async list(sort: string = '-created_at', limit: number = 100): Promise<any[]> {
    return this.repo.list(sort, limit);
  }

  async listByUser(
    userId: string,
    sort: string = '-created_at',
    limit: number = 200,
    ownerField: string = 'userId',
  ): Promise<any[]> {
    return this.repo.filter({ [ownerField]: userId }, sort, limit);
  }

  async get(
    id: string,
    userId?: string,
    ownerField: string = 'userId',
  ): Promise<any | null> {
    if (!id || typeof id !== 'string') throw new Error('Invalid ID');
    const record = await this.repo.get(id);
    if (!record) return null;
    if (userId && record[ownerField] !== userId) return null; // not yours == not found
    return record;
  }

  async filter(query: Record<string, unknown>, sort: string = '-created_at', limit: number = 100): Promise<any[]> {
    return this.repo.filter(query, sort, limit);
  }

  async filterByUser(
    userId: string,
    query: Record<string, unknown>,
    sort: string = '-created_at',
    limit: number = 100,
    ownerField: string = 'userId',
  ): Promise<any[]> {
    // Owner condition is applied last so a client-supplied owner filter
    // (e.g. ?userId=<someone else>) can never widen the scope.
    return this.repo.filter({ ...query, [ownerField]: userId }, sort, limit);
  }

  async create(data: any): Promise<any> {
    if (!data || typeof data !== 'object') throw new Error('Invalid data');
    return this.repo.create(coerceDateFields(data));
  }

  async update(
    id: string,
    data: any,
    userId?: string,
    ownerField: string = 'userId',
  ): Promise<any> {
    if (!id || typeof id !== 'string') throw new Error('Invalid ID');
    if (!data || typeof data !== 'object') throw new Error('Invalid data');
    const existing = await this.repo.get(id);
    if (!existing || (userId && existing[ownerField] !== userId)) {
      throw new Error('Record not found');
    }
    // Ownership/identity fields are never client-writable: a user must not
    // be able to transfer a record to (or steal one from) another account.
    const { id: _id, userId: _userId, ...safeData } = data;
    return this.repo.update(id, coerceDateFields(safeData));
  }

  async delete(
    id: string,
    userId?: string,
    ownerField: string = 'userId',
  ): Promise<void> {
    if (!id || typeof id !== 'string') throw new Error('Invalid ID');
    const existing = await this.repo.get(id);
    if (!existing || (userId && existing[ownerField] !== userId)) {
      throw new Error('Record not found');
    }
    await this.repo.delete(id);
  }
}
