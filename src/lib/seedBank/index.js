// ============================================================================
// Alpha Study seed bank: ORIGINAL practice questions (authored_practice),
// bundled with the app so practice/mock works offline with zero API keys.
// These are not past questions and are labelled as such on every item.
//
// Tagging: each item has precise `topic`/`concept` labels plus
// `curriculum_topic`/`curriculum_concept` mapping onto the concept names in
// src/lib/curriculum.js (JAMB). Selection matches against all four fields, so
// items stay findable when the curriculum is expanded/renamed around them.
// ============================================================================

import { MATHEMATICS_SEED } from './mathematics.js';
import { PHYSICS_SEED } from './physics.js';
import { CHEMISTRY_SEED } from './chemistry.js';
import { ENGLISH_SEED } from './english.js';
import { BIOLOGY_SEED } from './biology.js';
import { ECONOMICS_SEED } from './economics.js';
import { WAEC_GAP_SEED } from './waecGaps.js';
import { GOVERNMENT_SEED } from './government.js';
import { GEOGRAPHY_SEED } from './geography.js';
import { AGRICULTURAL_SCIENCE_SEED } from './agric.js';

export const SEED_QUESTIONS = [
  ...MATHEMATICS_SEED,
  ...PHYSICS_SEED,
  ...CHEMISTRY_SEED,
  ...ENGLISH_SEED,
  ...BIOLOGY_SEED,
  ...ECONOMICS_SEED,
  ...WAEC_GAP_SEED,
  ...GOVERNMENT_SEED,
  ...GEOGRAPHY_SEED,
  ...AGRICULTURAL_SCIENCE_SEED,
];

export const SEED_BANK_META = {
  total: SEED_QUESTIONS.length,
  provenance: 'authored_practice',
  source_label: 'Alpha Study original practice — not a past question',
  bySubject: Object.fromEntries(
    ['Mathematics', 'Physics', 'Chemistry', 'Use of English', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science'].map((s) => [
      s,
      SEED_QUESTIONS.filter((q) => q.subject === s).length,
    ])
  ),
};

const SUBJECT_ALIASES = {
  maths: 'Mathematics',
  math: 'Mathematics',
  mathematics: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  english: 'Use of English',
  'use of english': 'Use of English',
  'english language': 'Use of English',
  biology: 'Biology',
  economics: 'Economics',
  econs: 'Economics',
  government: 'Government',
  govt: 'Government',
  geography: 'Geography',
  'agricultural science': 'Agricultural Science',
  agric: 'Agricultural Science',
};

export function canonicalSeedSubject(subject) {
  if (!subject) return null;
  return SUBJECT_ALIASES[String(subject).trim().toLowerCase()] || null;
}

function normalizeTag(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOP = new Set(['and', 'the', 'of', 'in', 'a', 'to', 'for']);

/** Does this seed item belong to the requested concept/topic? */
export function seedMatchesConcept(q, concept) {
  const wanted = normalizeTag(concept);
  if (!wanted) return true;
  const fields = [q.concept, q.curriculum_concept, q.topic, q.curriculum_topic].map(normalizeTag);
  if (fields.some((f) => f === wanted || f.includes(wanted) || wanted.includes(f))) return true;
  // Token overlap fallback, e.g. "Quadratic Equations" ~ concept "Quadratic equations"
  // is exact after normalising; "Gas laws (Boyle)" still overlaps "Gas laws".
  const wantedTokens = wanted.split(' ').filter((t) => t.length > 2 && !STOP.has(t));
  if (!wantedTokens.length) return false;
  return fields.some((f) => {
    const tokens = new Set(f.split(' '));
    const hits = wantedTokens.filter((t) => tokens.has(t)).length;
    return hits >= Math.ceil(wantedTokens.length / 2) && hits >= 1 && wantedTokens.length <= 3
      ? hits === wantedTokens.length || (wantedTokens.length > 1 && hits >= wantedTokens.length - 1)
      : false;
  });
}

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2, exam: 3, challenge: 3 };

/**
 * Select seed questions for a request. Pure and deterministic (the caller
 * shuffles). Rules:
 *  - subject (aliases resolved) filters hard when given;
 *  - concept filters hard when given and it is not just the subject name —
 *    off-concept filler is never passed off as concept practice;
 *  - difficulty only reorders (exact first, then nearest), never excludes,
 *    so a mock can always draw a full paper from the bank.
 * Returns raw seed items (including internal `verify`); questions.js strips
 * `verify` via validateQuestion before anything is served to a student.
 */
/** @param {any} args */
export function selectSeedQuestions({ subject, concept, difficulty, count, exam } = {}) {
  const canonical = canonicalSeedSubject(subject);
  let pool = SEED_QUESTIONS;
  // Exam filter: items without `exams` are shared original practice
  // (both tracks); WAEC-only gap items are never served on JAMB.
  if (exam) pool = pool.filter((q) => !q.exams || q.exams.includes(exam));
  if (canonical) pool = pool.filter((q) => q.subject === canonical);
  else if (subject) pool = []; // unknown subject: no seed coverage, say so via empty

  const conceptIsSubject =
    concept && canonicalSeedSubject(concept) && canonicalSeedSubject(concept) === canonical;
  if (concept && !conceptIsSubject) {
    pool = pool.filter((q) => seedMatchesConcept(q, concept));
  }

  if (difficulty && DIFFICULTY_RANK[difficulty] !== undefined) {
    const target = DIFFICULTY_RANK[difficulty];
    pool = [...pool].sort(
      (a, b) =>
        Math.abs(DIFFICULTY_RANK[a.difficulty] - target) -
        Math.abs(DIFFICULTY_RANK[b.difficulty] - target)
    );
  }
  return count ? pool.slice(0, Math.max(0, count)) : pool;
}
