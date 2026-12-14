import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareSummary, buildShareUrl, decodeShareHash,
  encodeShareSummary, shareReportText, whatsappShareUrl,
} from './shareReport.js';

const records = [
  {
    exam: 'JAMB', subject: 'Mathematics', concept: 'Number bases',
    attempts: 20, correct: 20, questions_attempted: 20, sessions: 3,
    last_score: 100, streak: 3, status: 'mastered', weak_patterns: [],
    last_reviewed: new Date().toISOString(),
  },
  {
    exam: 'JAMB', subject: 'Physics', concept: 'Motion',
    attempts: 10, correct: 4, questions_attempted: 10, sessions: 2,
    last_score: 40, streak: 0, status: 'needs_review', weak_patterns: [],
  },
];

test('buildShareSummary: honest snapshot, weakest + next target, no email', () => {
  const s = buildShareSummary({
    records,
    name: 'Ada',
    mockTrend: { fullMocks: 2, lastTotal400: 280, bestTotal400: 295, deltaFromPrevious: 15 },
  });
  assert.equal(s.name, 'Ada');
  assert.ok(s.xp > 0);
  assert.equal(s.mastered, 1);
  assert.equal(s.subjects.length, 4);
  assert.equal(s.mock.lastTotal400, 280);
  assert.equal(s.weakest.concept, 'Motion');
  assert.match(s.nextTarget, /Motion/);
  assert.ok(!JSON.stringify(s).includes('@'));
  // Email-shaped names are dropped, never shared.
  assert.equal(buildShareSummary({ records, name: 'ada@example.com' }).name, null);
});

test('share hash round-trips through the /share URL', () => {
  const s = buildShareSummary({ records, name: 'Adaeze' });
  const url = buildShareUrl('https://alphastudy.example', s);
  assert.ok(url.startsWith('https://alphastudy.example/share#r='));
  const decoded = decodeShareHash(new URL(url).hash);
  assert.equal(decoded.name, 'Adaeze');
  assert.equal(decoded.xp, s.xp);
  assert.equal(decoded.subjects.length, 4);
  assert.equal(decodeShareHash(`#r=${encodeShareSummary(s)}`).mastered, 1);
});

test('decodeShareHash rejects junk and clamps tampered numbers', () => {
  assert.equal(decodeShareHash(''), null);
  assert.equal(decodeShareHash('#r=not-base64!!'), null);
  assert.equal(decodeShareHash('#r=' + Buffer.from('{"v":99}').toString('base64url')), null);
  const tampered = { v: 1, xp: 999999999, level: 500, subjects: [{ subject: 'X', pctMastered: 5000 }], name: 'a@b.com' };
  const decoded = decodeShareHash('#r=' + Buffer.from(JSON.stringify(tampered)).toString('base64url'));
  assert.ok(decoded.xp <= 1000000);
  assert.equal(decoded.level, 99);
  assert.equal(decoded.subjects[0].pctMastered, 100);
  assert.equal(decoded.name, null);
});

test('share text + WhatsApp URL', () => {
  const s = buildShareSummary({ records, name: 'Ada' });
  assert.match(shareReportText(s), /Ada's Alpha Study progress/);
  const wa = whatsappShareUrl('hello world', 'https://x.example/share#r=1');
  assert.ok(wa.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(wa).includes('https://x.example/share#r=1'));
});
