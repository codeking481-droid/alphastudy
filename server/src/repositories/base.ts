import { eq, desc, asc, and, getTableColumns, SQL } from 'drizzle-orm';
import { getDb } from '../db/index.js';

// ============================================================================
// Base Repository — generic CRUD matching Base44 SDK patterns
// ============================================================================

export type SortDirection = 'asc' | 'desc';

function parseSort(sortStr: string): { field: string; direction: SortDirection } {
  if (sortStr.startsWith('-')) {
    return { field: sortStr.slice(1), direction: 'desc' };
  }
  return { field: sortStr, direction: 'asc' };
}

/** Hard cap for list/filter page sizes, whatever the caller asks for. */
export const MAX_ENTITY_LIMIT = 200;

export function clampLimit(limit: unknown, fallback = 100): number {
  const n = typeof limit === 'string' ? parseInt(limit, 10) : Number(limit);
  if (!Number.isFinite(n)) return Math.min(Math.max(fallback, 1), MAX_ENTITY_LIMIT);
  return Math.min(Math.max(Math.floor(n), 1), MAX_ENTITY_LIMIT);
}

// Client/Base44-style sort names -> Drizzle (JS) column property names.
const SORT_FIELD_ALIASES: Record<string, string> = {
  created_date: 'createdAt',
  updated_date: 'updatedAt',
  created_at: 'createdAt',
  updated_at: 'updatedAt',
  createdDate: 'createdAt',
  updatedDate: 'updatedAt',
};

/**
 * Resolve a client-supplied sort field to a real table column.
 * Allowlist = the table's actual Drizzle columns (plus date aliases);
 * anything else falls back to createdAt (or id) instead of reaching SQL.
 */
function resolveSortColumn(
  table: any,
  sort: unknown,
): { column: any; direction: SortDirection } {
  const { field, direction } = parseSort(
    typeof sort === 'string' && sort ? sort : '-created_at',
  );
  const columns = getTableColumns(table) as Record<string, any>;
  const key = SORT_FIELD_ALIASES[field] || field;
  const column = columns[key] || columns.createdAt || columns.id;
  return { column, direction };
}

export class BaseRepository {
  protected table: any;
  protected tableName: string;

  constructor(table: any, tableName: string) {
    this.table = table;
    this.tableName = tableName;
  }

  async list(sort: string = '-created_at', limit: number = 100): Promise<any[]> {
    const db = getDb();
    const { column, direction } = resolveSortColumn(this.table, sort);
    const orderFn = direction === 'desc' ? desc : asc;
    return db.select().from(this.table).orderBy(orderFn(column)).limit(clampLimit(limit)) as any;
  }

  async get(id: string): Promise<any | null> {
    const db = getDb();
    const result = await db.select().from(this.table).where(eq(this.table.id, id)).limit(1) as any;
    return result[0] || null;
  }

  async filter(
    query: Record<string, unknown>,
    sort: string = '-created_at',
    limit: number = 100
  ): Promise<any[]> {
    const db = getDb();
    const columns = getTableColumns(this.table) as Record<string, any>;
    const conditions: SQL[] = [];

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        // Only real columns may be filtered on; unknown keys are ignored.
        const column = columns[key];
        if (column) {
          conditions.push(eq(column, value as any));
        }
      }
    }

    const { column, direction } = resolveSortColumn(this.table, sort);
    const orderFn = direction === 'desc' ? desc : asc;

    let q = db.select().from(this.table) as any;

    if (conditions.length > 0) {
      // Drizzle's .where() REPLACES the previous condition, so chaining
      // .where(a).where(b) silently dropped every filter but the last
      // (e.g. concept+subject+owner collapsed to owner-only). Combine
      // all conditions into a single AND.
      q = q.where(and(...conditions));
    }

    return q.orderBy(orderFn(column)).limit(clampLimit(limit));
  }

  async create(data: any): Promise<any> {
    const db = getDb();
    const result = await db.insert(this.table).values(data).returning() as any;
    return result[0];
  }

  async update(id: string, data: any): Promise<any> {
    const db = getDb();
    const result = await db
      .update(this.table)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(this.table.id, id))
      .returning() as any;
    return result[0];
  }

  async delete(id: string): Promise<void> {
    const db = getDb();
    await db.delete(this.table).where(eq(this.table.id, id));
  }
}
