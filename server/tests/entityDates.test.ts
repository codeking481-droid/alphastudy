import { describe, it, expect, vi } from 'vitest';
import { EntityService, coerceDateFields } from '../src/services/entity.js';

describe('entity date coercion (recordAttempt ISO timestamps)', () => {
  it('converts ISO strings for date fields to Date, leaves others alone', () => {
    const out = coerceDateFields({
      concept: 'Polynomials',
      nextReview: '2026-12-15T00:00:00.000Z',
      lastReviewed: '2026-12-14T10:00:00.000Z',
      masteryScore: 42,
    });
    expect(out.nextReview).toBeInstanceOf(Date);
    expect(out.lastReviewed).toBeInstanceOf(Date);
    expect(out.concept).toBe('Polynomials');
    expect(out.masteryScore).toBe(42);
  });
  it('drops unparseable dates instead of crashing the write', () => {
    const out = coerceDateFields({ nextReview: 'not-a-date' });
    expect(out.nextReview).toBeUndefined();
  });
  it('create passes coerced dates to the repository', async () => {
    const repo: any = { create: vi.fn(async (d: any) => d) };
    const svc = new EntityService(repo);
    const saved: any = await svc.create({ concept: 'X', nextReview: '2026-12-15T00:00:00.000Z' });
    expect(saved.nextReview).toBeInstanceOf(Date);
  });
});
