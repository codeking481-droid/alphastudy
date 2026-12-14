import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FORMULA_SHEETS, FORMULA_SUBJECTS, ALL_FORMULAS,
  formulasForSubject, sheetSections, formulaFlashcards, formulaToCard,
} from './formulas.js';

test('every supported subject has at least 25 curated entries', () => {
  assert.deepEqual(FORMULA_SUBJECTS, ['Mathematics', 'Chemistry', 'Physics', 'Use of English', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science']);
  for (const subject of FORMULA_SUBJECTS) {
    assert.ok(FORMULA_SHEETS[subject].length >= 25,
      `${subject} has ${FORMULA_SHEETS[subject].length}, need >= 25`);
  }
});

test('ids are unique and every field is non-empty', () => {
  const ids = new Set();
  for (const e of ALL_FORMULAS) {
    assert.ok(!ids.has(e.id), `duplicate id ${e.id}`);
    ids.add(e.id);
    for (const field of ['id', 'subject', 'topic', 'name', 'formula', 'whenToUse', 'trap']) {
      assert.ok(typeof e[field] === 'string' && e[field].trim().length > 0,
        `${e.id} missing ${field}`);
    }
    assert.ok(FORMULA_SUBJECTS.includes(e.subject), `${e.id} bad subject`);
    assert.ok(['formula', 'vocab', 'concept'].includes(e.source), `${e.id} bad source`);
  }
});

test('English sheet covers vocab, idioms and concord', () => {
  const english = FORMULA_SHEETS['Use of English'];
  const kinds = new Set(english.map((e) => e.kind));
  assert.ok(kinds.has('vocab') && kinds.has('idiom') && kinds.has('rule'));
  const topics = new Set(english.map((e) => e.topic));
  assert.ok(topics.has('Vocabulary') && topics.has('Idioms') && topics.has('Concord'));
});

test('formulasForSubject filters and tolerates short names', () => {
  assert.equal(formulasForSubject('Physics').length, FORMULA_SHEETS.Physics.length);
  assert.equal(formulasForSubject('english').length, FORMULA_SHEETS['Use of English'].length);
  assert.equal(formulasForSubject('Maths').length, FORMULA_SHEETS.Mathematics.length);
  assert.equal(formulasForSubject().length, ALL_FORMULAS.length);
  assert.ok(formulasForSubject('Biology').length >= 30);
  assert.ok(formulasForSubject('Economics').length >= 30);
  assert.ok(formulasForSubject('Government').length >= 24);
  assert.ok(formulasForSubject('Geography').length >= 24);
  assert.ok(formulasForSubject('Agricultural Science').length >= 24);
  assert.deepEqual(formulasForSubject('French'), []);
});

test('sheetSections groups by topic without losing entries', () => {
  for (const subject of FORMULA_SUBJECTS) {
    const sections = sheetSections(subject);
    const total = sections.reduce((n, s) => n + s.entries.length, 0);
    assert.equal(total, FORMULA_SHEETS[subject].length);
    for (const s of sections) assert.ok(s.topic && s.entries.length > 0);
  }
});

test('entries convert to flashcard-compatible cards', () => {
  const cards = formulaFlashcards();
  assert.equal(cards.length, ALL_FORMULAS.length);
  const ids = new Set(cards.map((c) => c.id));
  assert.equal(ids.size, cards.length);
  for (const c of cards) {
    assert.ok(c.front.trim() && c.back.trim(), `${c.id} empty side`);
    assert.ok(c.back.includes('When to use:') && c.back.includes('Trap:'));
    assert.ok(['formula', 'vocab', 'concept'].includes(c.source));
  }
  const vocab = formulaToCard(FORMULA_SHEETS['Use of English'].find((e) => e.kind === 'vocab'));
  assert.match(vocab.front, /What does/);
  assert.equal(vocab.source, 'vocab');
});
