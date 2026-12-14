// Integration fixes after merging Phases 2-4 + fix sweep:
//  - legacy concept aliases resolve in readiness (old records not orphaned)
//  - small honest progress is not rounded to 0
//  - hint-assisted correct answers earn half mastery credit
import { describe, it, expect } from 'vitest';

// @ts-expect-error plain-JS client module
import { calculateExamReadiness } from '../../src/lib/readiness.js';
// @ts-expect-error plain-JS client module
import { recordAttempt } from '../../src/lib/learning.js';
// @ts-expect-error plain-JS client module
import { resolveConceptName } from '../../src/lib/curriculum.js';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('integration fixes', () => {
  it('resolves legacy concept names onto current nodes', () => {
    expect(resolveConceptName('Motion')).toBe('Motion in one dimension');
    expect(resolveConceptName('Hydrocarbons')).toBe('Alkanes');
    expect(resolveConceptName('Polynomials')).toBe('Polynomials');
  });

  it('readiness counts legacy-named records and keeps small progress visible', () => {
    const records = [
      { concept: 'Polynomials', exam: 'JAMB', subject: 'Mathematics', attempts: 5, correct: 4, mastery_score: 70, last_score: 80, streak: 2 },
      { concept: 'Motion', exam: 'JAMB', subject: 'Physics', attempts: 3, correct: 2, mastery_score: 50, last_score: 65, streak: 1 },
    ];
    const readiness = calculateExamReadiness('JAMB', records, {
      Mathematics: [records[0]],
      Physics: [records[1]],
    });
    expect(readiness.subjectReadiness.Physics.conceptCount).toBe(1);
    expect(readiness.overallScore).toBeGreaterThan(0);
    expect(readiness.overallScore).toBeLessThan(5); // untouched syllabus still drags it down
  });

  it('hint-assisted correct answers earn half mastery credit', async () => {
    const cfg = { exam: 'JAMB', subject: 'Mathematics', concept: 'Polynomials', portal: 'practice' };
    const independent = await recordAttempt(cfg,
      { total: 10, correct: 10, score: 100, mistakes: [] },
      { storage: memoryStorage(), portalType: 'practice' });
    const assisted = await recordAttempt(cfg,
      { total: 10, correct: 10, score: 100, mistakes: [], assisted_correct: 10, independent_correct: 0 },
      { storage: memoryStorage(), portalType: 'practice' });
    expect(assisted.record.correct).toBe(5);
    expect(assisted.record.mastery_score).toBeLessThan(independent.record.mastery_score);
  });
});
