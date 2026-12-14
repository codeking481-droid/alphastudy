import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('drizzle-orm', () => ({
  eq: (a: unknown, b: unknown) => ({ eq: [a, b] }),
  gte: (a: unknown, b: unknown) => ({ gte: [a, b] }),
}));
vi.mock('../src/db/schema/index.js', () => ({
  users: { id: 'users.id', email: 'users.email', firstName: 'users.firstName', lastName: 'users.lastName' },
  learningRecords: {
    userId: 'lr.userId', correct: 'lr.correct', sessions: 'lr.sessions', updatedAt: 'lr.updatedAt',
  },
  notes: { id: 'notes.id' },
}));

let leagueRows: any[] = [];
let insertedNote: any = null;
vi.mock('../src/db/index.js', () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: async () => leagueRows,
        }),
      }),
    }),
    insert: () => ({
      values: (v: any) => {
        insertedNote = v;
        return { returning: async () => [{ id: 'note-1' }] };
      },
    }),
  }),
}));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import {
  activityPoints, maskDisplayName, weekWindow, rankLeague, leagueRoutes,
} from '../src/routes/league.js';
import { validateReportPayload, reportNoteValues, reportRoutes } from '../src/routes/reports.js';

const tokenFor = (userId: string) =>
  jwt.sign({ userId, email: 'hidden@example.com', role: 'user' }, 'test-secret');

describe('league pure logic', () => {
  it('activityPoints uses fun.js weights and never goes negative', () => {
    expect(activityPoints({ correct: 10, sessions: 2 })).toBe(140);
    expect(activityPoints({ correct: -5, sessions: null })).toBe(0);
    expect(activityPoints({})).toBe(0);
  });

  it('maskDisplayName: first name + initial, never an email', () => {
    expect(maskDisplayName('Ada', 'Okafor')).toBe('Ada O.');
    expect(maskDisplayName('ada', null)).toBe('Ada');
    expect(maskDisplayName(null, 'Okafor')).toBe('Student');
    expect(maskDisplayName('ada@example.com', 'Okafor')).toBe('Student');
    expect(maskDisplayName('', '')).toBe('Student');
    expect(maskDisplayName('Mary-Jane', "O'Brien")).toBe('Mary-Jane O.');
  });

  it('weekWindow starts Monday 00:00 Lagos (Sun 23:00 UTC)', () => {
    // 2026-12-14 is a Monday; 10:00 Lagos = 09:00 UTC.
    const { start, end, prevStart } = weekWindow(new Date('2026-12-14T09:00:00Z'));
    expect(start.toISOString()).toBe('2026-12-13T23:00:00.000Z');
    expect(end.getTime() - start.getTime()).toBe(7 * 86400000);
    expect(start.getTime() - prevStart.getTime()).toBe(7 * 86400000);
    // Sunday Lagos still belongs to the week that started the prior Monday.
    const sunday = weekWindow(new Date('2026-12-13T12:00:00Z'));
    expect(sunday.start.toISOString()).toBe('2026-12-06T23:00:00.000Z');
  });

  it('rankLeague: ranks, ties, caller outside top, improvement vs last week', () => {
    const now = new Date('2026-12-16T10:00:00Z'); // Wednesday
    const { start } = weekWindow(now);
    const thisWeek = new Date(start.getTime() + 86400000);
    const lastWeek = new Date(start.getTime() - 86400000);
    const rows = [
      { userId: 'u1', correct: 20, sessions: 2, updatedAt: thisWeek, firstName: 'Ada', lastName: 'Okafor' },
      { userId: 'u2', correct: 20, sessions: 2, updatedAt: thisWeek, firstName: 'Bola', lastName: 'Ade' },
      { userId: 'me', correct: 5, sessions: 1, updatedAt: thisWeek, firstName: 'Chidi', lastName: 'Eze' },
      { userId: 'me', correct: 2, sessions: 1, updatedAt: lastWeek, firstName: 'Chidi', lastName: 'Eze' },
      { userId: 'ghost', correct: 99, sessions: 9, updatedAt: lastWeek, firstName: 'Old', lastName: 'Timer' },
    ];
    const result = rankLeague(rows, 'me', { now });
    expect(result.cohortSize).toBe(3); // last-week-only student not in cohort
    expect(result.entries.map((e) => [e.displayName, e.rank])).toEqual([
      ['Ada O.', 1], ['Bola A.', 1], ['Chidi E.', 3],
    ]);
    expect(result.entries[2].isMe).toBe(true);
    expect(JSON.stringify(result)).not.toContain('@');
    expect(JSON.stringify(result)).not.toContain('u1');
    expect(result.me.points).toBe(70);
    expect(result.me.previousWeekPoints).toBe(40);
    expect(result.me.delta).toBe(30);
    expect(result.me.improvementLine).toMatch(/beating last-week you/);
  });

  it('rankLeague: inactive caller gets rank null + encouraging line', () => {
    const result = rankLeague([], 'me', { now: new Date('2026-12-16T10:00:00Z') });
    expect(result.cohortSize).toBe(0);
    expect(result.me.rank).toBeNull();
    expect(result.me.improvementLine).toMatch(/one session puts you on the board/);
  });
});

describe('league + reports routes', () => {
  beforeEach(() => { leagueRows = []; insertedNote = null; });

  async function buildApp() {
    const app = Fastify();
    await app.register(leagueRoutes);
    await app.register(reportRoutes);
    return app;
  }

  it('GET /api/league/weekly requires auth and never leaks emails', async () => {
    const app = await buildApp();
    const anon = await app.inject({ method: 'GET', url: '/api/league/weekly' });
    expect(anon.statusCode).toBe(401);

    leagueRows = [{
      userId: 'me', correct: 10, sessions: 1, updatedAt: new Date(),
      firstName: 'Ada', lastName: 'Okafor',
    }];
    const res = await app.inject({
      method: 'GET', url: '/api/league/weekly',
      headers: { authorization: `Bearer ${tokenFor('me')}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.pointsLabel).toBe('activity points');
    expect(body.data.entries[0]).toMatchObject({ displayName: 'Ada O.', points: 120, isMe: true });
    expect(res.body).not.toContain('hidden@example.com');
    await app.close();
  });

  it('POST /api/reports/question validates, then stores a tagged note', async () => {
    const app = await buildApp();
    const headers = { authorization: `Bearer ${tokenFor('me')}` };

    const anon = await app.inject({ method: 'POST', url: '/api/reports/question', payload: { questionText: 'x' } });
    expect(anon.statusCode).toBe(401);

    const bad = await app.inject({ method: 'POST', url: '/api/reports/question', headers, payload: { reason: 'wrong_answer' } });
    expect(bad.statusCode).toBe(400);
    const badReason = await app.inject({
      method: 'POST', url: '/api/reports/question', headers,
      payload: { questionText: '2+2?', reason: 'spam' },
    });
    expect(badReason.statusCode).toBe(400);

    const ok = await app.inject({
      method: 'POST', url: '/api/reports/question', headers,
      payload: {
        questionId: 'q9', questionText: '2+2?', reason: 'wrong_answer',
        subject: 'Mathematics', concept: 'Number bases', detail: 'Marked 5',
      },
    });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().data).toMatchObject({ id: 'note-1', stored: 'notes' });
    expect(insertedNote.userId).toBe('me');
    expect(insertedNote.tags).toEqual(['question-report', 'wrong_answer']);
    expect(insertedNote.content).toContain('2+2?');
    await app.close();
  });

  it('validateReportPayload + reportNoteValues pure contract', () => {
    expect(validateReportPayload(null)).toHaveProperty('error');
    expect(validateReportPayload({ questionText: '  ' })).toHaveProperty('error');
    const ok = validateReportPayload({ questionText: 'x'.repeat(5000) });
    if (!('report' in ok)) throw new Error('expected report');
    expect(ok.report.questionText).toHaveLength(2000);
    expect(ok.report.reason).toBe('other');
    const note = reportNoteValues('u1', ok.report);
    expect(note.title).toMatch(/Question report/);
    expect(note.tags[0]).toBe('question-report');
  });
});
