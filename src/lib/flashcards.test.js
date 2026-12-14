import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCard, gradeCard, previewIntervals, retrievability, intervalForRetention,
  formatInterval, isDue, dueQueue, mistakeToCard, buildDeck, deckStats,
  summarizeSession, loadFlashcardState, saveFlashcardState, FLASHCARDS_STORAGE_KEY,
  MAX_INTERVAL_DAYS,
} from './flashcards.js';

const NOW = new Date('2026-12-14T08:00:00Z');
const DAY = 86400000;
const newCard = (over = {}) => createCard({
  id: 'c1', front: 'Q?', back: 'A.', subject: 'Physics', concept: 'Mechanics',
  source: 'formula', now: NOW, ...over,
});
const reviewedCard = (over = {}, srsOver = {}) => {
  const c = newCard(over);
  c.srs = {
    stability: 10, difficulty: 5, ease: 2.2, reps: 4, lapses: 0, state: 'review',
    lastReview: new Date(NOW.getTime() - 10 * DAY).toISOString(),
    due: NOW.toISOString(), intervalDays: 10, ...srsOver,
  };
  return c;
};

test('new card grades order intervals again < hard < good < easy', () => {
  const p = previewIntervals(newCard(), { now: NOW });
  assert.ok(p.again < 1, `again should be same-session, got ${p.again}`);
  assert.ok(p.hard >= 1 && p.hard < p.good && p.good < p.easy, JSON.stringify(p));
});

test('gradeCard is pure and records reps/state/due', () => {
  const card = newCard();
  const graded = gradeCard(card, 'good', { now: NOW });
  assert.equal(card.srs.reps, 0, 'input must not mutate');
  assert.equal(graded.srs.reps, 1);
  assert.equal(graded.srs.state, 'review');
  assert.ok(new Date(graded.srs.due).getTime() > NOW.getTime());
  const again = gradeCard(card, 'again', { now: NOW });
  assert.equal(again.srs.state, 'learning');
  assert.ok(again.srs.intervalDays < 1);
  assert.equal(again.srs.lapses, 0, 'first-ever again is not a lapse');
});

test('retrievability: ~0.9 at t = stability, decays with time, 0 for new', () => {
  const card = reviewedCard(); // stability 10, reviewed 10 days ago
  assert.ok(Math.abs(retrievability(card, NOW) - 0.9) < 0.01);
  const later = retrievability(card, new Date(NOW.getTime() + 30 * DAY));
  assert.ok(later < 0.9 && later > 0);
  assert.equal(retrievability(newCard(), NOW), 0);
  assert.ok(Math.abs(intervalForRetention(10, 0.9) - 10) < 0.1);
  assert.ok(intervalForRetention(10, 0.8) > intervalForRetention(10, 0.9));
});

test('successful review grows stability; lapse shrinks it and counts', () => {
  const card = reviewedCard();
  const good = gradeCard(card, 'good', { now: NOW });
  assert.ok(good.srs.stability > card.srs.stability);
  const easy = gradeCard(card, 'easy', { now: NOW });
  assert.ok(easy.srs.stability > good.srs.stability);
  const hard = gradeCard(card, 'hard', { now: NOW });
  assert.ok(hard.srs.stability > card.srs.stability);
  assert.ok(hard.srs.intervalDays < good.srs.intervalDays);
  const again = gradeCard(card, 'again', { now: NOW });
  assert.ok(again.srs.stability < card.srs.stability);
  assert.equal(again.srs.lapses, 1);
  assert.equal(again.srs.state, 'learning');
});

test('difficulty and ease stay in bounds under repeated grades', () => {
  let card = newCard();
  for (let i = 0; i < 30; i++) card = gradeCard(card, 'again', { now: NOW });
  assert.ok(card.srs.difficulty >= 1 && card.srs.difficulty <= 10);
  assert.ok(card.srs.ease >= 1.3 && card.srs.ease <= 2.8);
  let easy = newCard();
  for (let i = 0; i < 30; i++) {
    easy = gradeCard(easy, 'easy', { now: new Date(NOW.getTime() + i * 30 * DAY) });
  }
  assert.ok(easy.srs.difficulty >= 1 && easy.srs.intervalDays <= MAX_INTERVAL_DAYS);
});

test('intervals are capped and never scheduled past the exam date', () => {
  const strong = reviewedCard({}, { stability: 500 });
  const graded = gradeCard(strong, 'easy', { now: NOW });
  assert.ok(graded.srs.intervalDays <= MAX_INTERVAL_DAYS);

  const examDate = new Date(NOW.getTime() + 5 * DAY);
  const capped = gradeCard(newCard(), 'easy', { now: NOW, examDate });
  assert.ok(new Date(capped.srs.due).getTime() <= examDate.getTime(),
    `due ${capped.srs.due} past exam ${examDate.toISOString()}`);

  const pastExam = gradeCard(newCard(), 'good', {
    now: NOW, examDate: new Date(NOW.getTime() - DAY),
  });
  assert.equal(new Date(pastExam.srs.due).getTime(), NOW.getTime());
});

test('formatInterval labels minutes, days, months', () => {
  assert.equal(formatInterval(10 / 1440), '10m');
  assert.equal(formatInterval(1), '1d');
  assert.equal(formatInterval(3.1), '3d');
  assert.equal(formatInterval(60), '2mo');
});

test('dueQueue: overdue weakest first, new cards after reviews, cap applied', () => {
  const overdueWeak = reviewedCard({ id: 'weak' }, {
    due: new Date(NOW.getTime() - 5 * DAY).toISOString(), lapses: 3, difficulty: 8,
    lastReview: new Date(NOW.getTime() - 30 * DAY).toISOString(),
  });
  const overdueMild = reviewedCard({ id: 'mild' }, {
    due: new Date(NOW.getTime() - 1 * DAY).toISOString(),
  });
  const fresh = newCard({ id: 'fresh' });
  const future = reviewedCard({ id: 'future' }, {
    due: new Date(NOW.getTime() + 3 * DAY).toISOString(),
  });
  const queue = dueQueue([fresh, future, overdueMild, overdueWeak], { now: NOW });
  assert.deepEqual(queue.map((c) => c.id), ['weak', 'mild', 'fresh']);
  assert.equal(dueQueue([fresh, overdueMild, overdueWeak], { now: NOW, cap: 2 }).length, 2);
  assert.ok(isDue(fresh, NOW) && !isDue(future, NOW));
});

const mistake = (over = {}) => ({
  concept: 'Quadratic equations', subject: 'Mathematics', exam: 'JAMB',
  question_text: 'Solve x^2 - 5x + 6 = 0', student_answer: 'x = 1 or 6',
  correct_answer: 'x = 2 or 3', pattern: 'sign_error',
  date: NOW.toISOString(), ...over,
});

test('mistakeToCard: front is the question, back carries answer + concept', () => {
  const card = mistakeToCard(mistake(), NOW);
  assert.equal(card.front, 'Solve x^2 - 5x + 6 = 0');
  assert.match(card.back, /Correct answer: x = 2 or 3/);
  assert.match(card.back, /You chose: x = 1 or 6/);
  assert.match(card.back, /Concept: Quadratic equations/);
  assert.equal(card.source, 'mistake');
  // Stable id: same mistake regenerates the same card.
  assert.equal(mistakeToCard(mistake(), NOW).id, card.id);
  assert.equal(mistakeToCard({ question_text: '', correct_answer: '' }), null);
  // camelCase API shape tolerated.
  const camel = mistakeToCard({ questionText: 'Q', correctAnswer: 'A', subject: 'Physics' }, NOW);
  assert.equal(camel.front, 'Q');
});

test('buildDeck: mistakes first, deduped, subject filter, daily cap', () => {
  const deck = buildDeck({
    mistakes: [mistake(), mistake(), mistake({
      question_text: 'Factorise x^2 - 9', correct_answer: '(x-3)(x+3)', student_answer: '(x-9)(x+1)',
    })],
    records: [], subject: 'Mathematics', now: NOW, dailyCap: 10,
  });
  assert.equal(deck.length, 10, 'cap applied');
  assert.ok(deck.every((c) => c.subject === 'Mathematics'));
  assert.equal(deck.filter((c) => c.source === 'mistake').length, 2, 'duplicate mistake deduped');
  assert.equal(deck[0].source, 'mistake', 'own mistakes lead the deck');
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, deck.length);
});

test('buildDeck: formula and vocab cards included; weak subject boosted', () => {
  // Cap above the full sheet bank (275 cards incl. Gov/Geo/Agric) so vocab is not crowded out.
  const deck = buildDeck({ mistakes: [], records: [], now: NOW, dailyCap: 300 });
  assert.ok(deck.some((c) => c.source === 'formula'));
  assert.ok(deck.some((c) => c.source === 'vocab'));
  assert.ok(deck.length >= 100, `expected full sheet deck, got ${deck.length}`);

  const weakPhysics = buildDeck({
    mistakes: [],
    records: [{ subject: 'Physics', concept: 'Mechanics', mastery_score: 30, status: 'needs_review' }],
    now: NOW, dailyCap: 5,
  });
  assert.ok(weakPhysics.every((c) => c.subject === 'Physics'),
    'weak-subject formula cards should fill the small cap first');
});

test('buildDeck: saved SRS state merges and future-due cards wait', () => {
  const first = buildDeck({ mistakes: [mistake()], records: [], now: NOW, dailyCap: 5 });
  const graded = gradeCard(first[0], 'easy', { now: NOW });
  const second = buildDeck({
    mistakes: [mistake()], records: [], now: NOW, dailyCap: 5, savedCards: [graded],
  });
  assert.ok(!second.some((c) => c.id === graded.id), 'graded card is not due again today');

  const overdueSaved = {
    ...graded,
    srs: { ...graded.srs, due: new Date(NOW.getTime() - 2 * DAY).toISOString() },
  };
  const third = buildDeck({
    mistakes: [mistake()], records: [], now: NOW, dailyCap: 5, savedCards: [overdueSaved],
  });
  assert.equal(third[0].id, graded.id, 'overdue review leads the queue');
  assert.equal(third[0].srs.reps, 1, 'saved state preserved through regeneration');
});

test('deckStats and summarizeSession are honest counts', () => {
  const stats = deckStats([newCard(), reviewedCard({ id: 'r' })], { now: NOW });
  assert.deepEqual(
    { total: stats.total, due: stats.due, newCards: stats.newCards, reviews: stats.reviews },
    { total: 2, due: 2, newCards: 1, reviews: 1 });
  const s = summarizeSession(['again', 'hard', 'good', 'easy', 'good']);
  assert.equal(s.total, 5);
  assert.equal(s.recalled, 3);
  assert.equal(s.recalledPercent, 60);
  assert.equal(summarizeSession([]).recalledPercent, 0);
});

test('persistence: round-trip, merge, corrupt data safe', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  assert.deepEqual(loadFlashcardState(storage), { cards: {}, list: [] });

  const card = gradeCard(newCard(), 'good', { now: NOW });
  saveFlashcardState([card], storage);
  const loaded = loadFlashcardState(storage);
  assert.equal(loaded.list.length, 1);
  assert.equal(loaded.cards[card.id].srs.reps, 1);

  // Saving another card merges instead of wiping.
  saveFlashcardState([newCard({ id: 'c2' })], storage);
  assert.equal(loadFlashcardState(storage).list.length, 2);

  store.set(FLASHCARDS_STORAGE_KEY, '{not json');
  assert.deepEqual(loadFlashcardState(storage), { cards: {}, list: [] });
  store.set(FLASHCARDS_STORAGE_KEY, JSON.stringify({ cards: { bad: { nope: 1 } } }));
  assert.deepEqual(loadFlashcardState(storage), { cards: {}, list: [] });
});
