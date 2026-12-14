// ============================================================================
// EXAM CURRICULUM — Exam → Subject → Topic → Concept (sub-skill nodes)
// ============================================================================
// Phase 2 (2026-12-14): the four focus subjects (Mathematics, Physics,
// Chemistry, Use of English) now carry a comprehensive, syllabus-ALIGNED
// curriculum at sub-skill granularity (300+ nodes) plus a pre-JAMB
// foundation tier per subject, so a true 0% beginner has a starting rung.
// "Syllabus-aligned" is deliberate wording: topic lists were grounded in
// JAMB's published UTME syllabuses (IBASS) via the sources cited in
// src/lib/curriculum/*.js, but this data is Alpha Study's own structuring
// and must never be presented as an official JAMB document.
//
// Node model: { id, name, subject, topic, tier: 'foundation'|'jamb',
//   prerequisites: [nodeIds] (may cross subjects, e.g. Maths → Physics),
//   prerequisiteNames: [display names], examWeight: 0..3 (internal
//   study-priority estimate, not an official weighting), order }
// Records elsewhere are still keyed by concept NAME + subject; ids are the
// stable graph identity and names are kept unique within a subject.
//
// Server sync: server/src/routes/curriculum-data.ts is a generated
// snapshot of curriculumSnapshot() below. Regenerate after editing data:
//   node src/lib/curriculum/sync-server.mjs
// A server test fails if the snapshot drifts from this source.
// ============================================================================

import { MATHEMATICS_TOPICS } from './curriculum/mathematics.js';
import { PHYSICS_TOPICS } from './curriculum/physics.js';
import { CHEMISTRY_TOPICS } from './curriculum/chemistry.js';
import { ENGLISH_TOPICS } from './curriculum/english.js';

export const CURRICULUM_VERSION = 'phase2-2026-12-14';
export const FOCUS_SUBJECTS = ['Use of English', 'Mathematics', 'Physics', 'Chemistry'];

const GRADE_SCALE = [
  { grade: 'A1', minPercent: 75, description: 'Excellent' },
  { grade: 'B2', minPercent: 70, description: 'Very Good' },
  { grade: 'B3', minPercent: 65, description: 'Good' },
  { grade: 'C4', minPercent: 60, description: 'Credit' },
  { grade: 'C5', minPercent: 55, description: 'Credit' },
  { grade: 'C6', minPercent: 50, description: 'Credit' },
  { grade: 'D7', minPercent: 45, description: 'Pass' },
  { grade: 'E8', minPercent: 40, description: 'Pass' },
  { grade: 'F9', minPercent: 0, description: 'Fail' },
];

export const EXAMS = {
  JAMB: {
    code: 'JAMB',
    // JAMB (UTME) is the supported exam: curriculum, diagnostics, pacing
    // and question sourcing are built for it. WAEC/NECO below are metadata
    // only (no curriculum/diagnostic yet) and must not be advertised as
    // supported until that work lands.
    supported: true,
    name: 'Joint Admissions and Matriculation Board',
    type: 'university_entrance',
    curriculumAvailable: true,
    // Only subjects that actually have curriculum data are listed here.
    // The first four are the fully-built focus subjects; the rest retain
    // coarse legacy skeletons. Other UTME subjects are NOT advertised
    // until they have real curriculum.
    subjects: [...FOCUS_SUBJECTS, 'Biology', 'Economics', 'Government', 'Literature in English'],
    focusSubjects: FOCUS_SUBJECTS,
    maxScore: 400,
    maxScorePerSubject: 100,
    questionFormat: 'MCQ',
    // Real UTME geometry: Use of English 60 questions, each other subject 40,
    // 180 questions total in 120 minutes (~40 seconds per question).
    englishSubject: 'Use of English',
    englishQuestions: 60,
    questionsPerOtherSubject: 40,
    questionsPerSubject: 40, // non-English subjects; English is 60 (see englishQuestions)
    totalQuestions: 180,
    totalSubjects: 4, // 3 subjects + English
    durationMinutes: 120,
    durationSeconds: 7200,
    secondsPerQuestion: 40,
    targetBands: [
      { label: '200+', minScore: 200, description: 'University admission baseline' },
      { label: '250+', minScore: 250, description: 'Competitive university admission' },
      { label: '300+', minScore: 300, description: 'Top university programs' },
      { label: '350+', minScore: 350, description: 'Elite scholarship tier' },
      { label: '380+', minScore: 380, description: 'Maximum readiness target' },
      { label: '390+', minScore: 390, description: 'Near-perfect — ~97.5 per subject' },
      { label: '398', minScore: 398, description: 'Exact 398 target — ~99.5 per subject, roughly 1-2 wrong answers in 180' },
    ],
  },
  // WAEC/NECO honesty (audit §2): these exams have ZERO curriculum in the
  // app, so they are marked unsupported and list no subjects. Grade-scale
  // metadata is retained only so grade lookups keep working; nothing here
  // should be presented to students as an offered exam until real WAEC/
  // NECO curriculum exists. (UI copy that still offers them must change —
  // flagged in the Phase 2 report.)
  WAEC: {
    code: 'WAEC',
    supported: false,
    supportNote: 'Not yet supported — Alpha Study is JAMB-first. No WAEC curriculum, diagnostic or grade prediction yet.',
    name: 'West African Examinations Council',
    type: 'secondary_completion',
    curriculumAvailable: false,
    subjects: [],
    questionFormat: 'mixed',
    durationMinutes: 180,
    gradeScale: GRADE_SCALE,
  },
  NECO: {
    code: 'NECO',
    supported: false,
    supportNote: 'Not yet supported — Alpha Study is JAMB-first. No NECO curriculum, diagnostic or grade prediction yet.',
    name: 'National Examinations Council',
    type: 'secondary_completion',
    curriculumAvailable: false,
    subjects: [],
    questionFormat: 'mixed',
    durationMinutes: 180,
    gradeScale: GRADE_SCALE,
  },
};


// Legacy concept names (pre-Phase-2 skeleton / seed-bank tags) mapped onto
// current node names so old learning records and tagged questions still
// resolve instead of silently counting as untouched.
export const LEGACY_CONCEPT_ALIASES = {
  'Indices and logarithms': 'Indices (laws & equations)',
  'Progression (sequences & series)': 'Arithmetic progression (AP)',
  'Mensuration (areas & volumes)': 'Mensuration: perimeter & area',
  'Construction & bearings': 'Construction',
  'Matrices & determinants': 'Matrices',
  Motion: 'Motion in one dimension',
  'Motion in two dimensions': 'Projectile motion',
  Hydrocarbons: 'Alkanes',
  'Alcohols, aldehydes, ketones': 'Alcohols (alkanols)',
  'Carboxylic acids & esters': 'Carboxylic acids',
  'Synonyms & antonyms': 'Synonyms',
};

export function resolveConceptName(name) {
  return LEGACY_CONCEPT_ALIASES[name] || name;
}

// ============================================================================
// SUBJECT CURRICULUM
// ============================================================================

// Legacy coarse skeletons for non-focus subjects (unchanged content, ids
// added). These are NOT syllabus-complete; they stay until/unless those
// subjects get the Phase 2 treatment.
function legacyTopics(prefix, topics) {
  return topics.map(([name, concepts]) => ({
    name,
    tier: 'jamb',
    concepts: concepts.map(([conceptName, prereqNames]) => [
      `${prefix}.${conceptName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      conceptName,
      prereqNames.map((p) => `${prefix}.${p.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
      2,
    ]),
  }));
}

const LEGACY_SUBJECTS = {
  Biology: legacyTopics('bio', [
    ['Cell Biology', [
      ['Cell structure & function', []],
      ['Cell division (mitosis & meiosis)', ['Cell structure & function']],
      ['Transport in living organisms', ['Cell structure & function']],
    ]],
    ['Genetics & Evolution', [
      ['Heredity & variation', ['Cell division (mitosis & meiosis)']],
      ['Mendelian genetics', ['Heredity & variation']],
      ['Evolution', ['Mendelian genetics']],
    ]],
    ['Ecology', [
      ['Ecosystems', []],
      ['Energy flow in ecosystems', ['Ecosystems']],
      ['Human impact on environment', ['Ecosystems']],
    ]],
    ['Plant Biology', [
      ['Plant structure & tissues', ['Cell structure & function']],
      ['Photosynthesis', ['Plant structure & tissues']],
      ['Plant nutrition & transport', ['Photosynthesis']],
    ]],
  ]),
  Economics: legacyTopics('econ', [
    ['Foundations', [
      ['Basic economic concepts', []],
      ['Factors of production', ['Basic economic concepts']],
      ['Demand & supply', ['Factors of production']],
    ]],
    ['Microeconomics', [
      ['Price determination', ['Demand & supply']],
      ['Market structures', ['Price determination']],
      ['Production & costs', ['Market structures']],
    ]],
    ['Macroeconomics', [
      ['National income accounting', []],
      ['Money & banking', ['National income accounting']],
      ['Inflation & deflation', ['Money & banking']],
      ['Government budget', ['National income accounting']],
      ['International trade', ['National income accounting']],
    ]],
  ]),
  Government: legacyTopics('gov', [
    ['Political Concepts', [
      ['Basic political concepts', []],
      ['Organs of government', ['Basic political concepts']],
      ['Separation of powers', ['Organs of government']],
    ]],
    ['Nigerian Government', [
      ['Constitutional development', ['Basic political concepts']],
      ['Federalism in Nigeria', ['Constitutional development']],
      ['Political parties & elections', ['Federalism in Nigeria']],
    ]],
  ]),
  // Canonical name matches EXAMS ('Literature in English'); the old
  // CURRICULUM key was 'Literature', so lookups silently returned []
  // (audit §2). resolveSubjectName maps the alias to this key.
  'Literature in English': legacyTopics('lit', [
    ['Drama', [
      ['Drama forms & techniques', []],
      ['Dramatic analysis', ['Drama forms & techniques']],
    ]],
    ['Prose', [
      ['Prose forms & elements', []],
      ['Prose analysis', ['Prose forms & elements']],
    ]],
    ['Poetry', [
      ['Poetic forms & devices', []],
      ['Poetry analysis', ['Poetic forms & devices']],
    ]],
  ]),
};

const RAW_SUBJECTS = {
  Mathematics: MATHEMATICS_TOPICS,
  Physics: PHYSICS_TOPICS,
  Chemistry: CHEMISTRY_TOPICS,
  'Use of English': ENGLISH_TOPICS,
  ...LEGACY_SUBJECTS,
};

function buildCurriculum() {
  const subjects = {};
  let order = 0;
  for (const [subject, topics] of Object.entries(RAW_SUBJECTS)) {
    subjects[subject] = {
      topics: topics.map((topic) => ({
        name: topic.name,
        tier: topic.tier || 'jamb',
        concepts: topic.concepts.map(([id, name, prerequisites, examWeight]) => ({
          id,
          name,
          subject,
          topic: topic.name,
          tier: topic.tier || 'jamb',
          prerequisites: [...(prerequisites || [])],
          examWeight: examWeight ?? 2,
          order: order++,
        })),
      })),
    };
  }
  // Resolve prerequisite display names (cross-subject aware).
  const byId = new Map();
  for (const { topics } of Object.values(subjects)) {
    for (const topic of topics) for (const c of topic.concepts) byId.set(c.id, c);
  }
  for (const concept of byId.values()) {
    concept.prerequisiteNames = concept.prerequisites.map(
      (id) => byId.get(id)?.name || id,
    );
  }
  return subjects;
}

export const CURRICULUM = { JAMB: buildCurriculum() };

// ============================================================================
// UTME GEOMETRY — single source of truth for exam shape and pacing
// ============================================================================

export const UTME_GEOMETRY = {
  exam: 'JAMB',
  englishSubject: 'Use of English',
  englishQuestions: 60,
  otherSubjectQuestions: 40,
  totalSubjects: 4,
  totalQuestions: 180,
  durationMinutes: 120,
  durationSeconds: 7200,
  maxScorePerSubject: 100,
  maxScore: 400,
  secondsPerQuestion: 40,
};

export const SUBJECT_ALIASES = {
  English: 'Use of English',
  'English Language': 'Use of English',
  Literature: 'Literature in English',
  Maths: 'Mathematics',
  Math: 'Mathematics',
};

/** Canonical subject name (resolves aliases like "Literature" / "English"). */
export function resolveSubjectName(subject) {
  if (!subject) return subject;
  return SUBJECT_ALIASES[subject] || subject;
}

/** True for the compulsory English paper (any alias of it). */
export function isEnglishSubject(subject) {
  return resolveSubjectName(subject) === UTME_GEOMETRY.englishSubject;
}

/**
 * Questions in one subject paper. JAMB: English 60, every other subject 40.
 * Returns null for exams whose paper size is not modelled here.
 */
export function questionsForSubject(subject, exam = 'JAMB') {
  if (exam !== 'JAMB') return null;
  return isEnglishSubject(subject)
    ? UTME_GEOMETRY.englishQuestions
    : UTME_GEOMETRY.otherSubjectQuestions;
}

/** Total questions in the full exam sitting (JAMB: 180). Null if unmodelled. */
export function totalQuestions(exam = 'JAMB') {
  return exam === 'JAMB' ? UTME_GEOMETRY.totalQuestions : null;
}

/** Average seconds available per question at real exam pace (JAMB: 40). */
export function secondsPerQuestion(exam = 'JAMB') {
  return exam === 'JAMB' ? UTME_GEOMETRY.secondsPerQuestion : null;
}

/** Seconds to allow for `count` questions at real exam pace. */
export function durationSecondsForQuestions(count, exam = 'JAMB') {
  const pace = secondsPerQuestion(exam);
  if (!pace || !count) return null;
  return Math.round(count * pace);
}

// ============================================================================
// GRAPH ACCESSORS
// ============================================================================

/** All concept nodes for an exam (every subject), in curriculum order. */
export function getAllConcepts(exam = 'JAMB') {
  const examCurriculum = CURRICULUM[exam];
  if (!examCurriculum) return [];
  const out = [];
  for (const [subject, { topics }] of Object.entries(examCurriculum)) {
    for (const topic of topics) {
      for (const concept of topic.concepts) out.push({ ...concept, subject, exam });
    }
  }
  return out;
}

const NODE_INDEX = new Map(getAllConcepts('JAMB').map((c) => [c.id, c]));

/** Concept node by stable id (e.g. 'math.quadratic-equations'), or null. */
export function getConceptById(id) {
  return NODE_INDEX.get(id) || null;
}

/** Concept node by subject + display name (records are keyed by name). */
export function getConceptByName(exam, subject, conceptName) {
  return getConceptsForSubject(exam, subject).find((c) => c.name === conceptName) || null;
}

/**
 * Concepts for a subject. Options: { tier: 'foundation'|'jamb' } filters;
 * default returns every node (foundation first, as authored).
 */
export function getConceptsForSubject(exam, subject, options = {}) {
  subject = resolveSubjectName(subject);
  const examCurriculum = CURRICULUM[exam];
  if (!examCurriculum || !examCurriculum[subject]) return [];
  const concepts = [];
  for (const topic of examCurriculum[subject].topics) {
    if (options.tier && (topic.tier || 'jamb') !== options.tier) continue;
    for (const concept of topic.concepts) {
      concepts.push({ ...concept, topic: topic.name, subject, exam });
    }
  }
  return concepts;
}

/** Topics (with tier + concept counts) for a subject. */
export function getTopicsForSubject(exam, subject) {
  subject = resolveSubjectName(subject);
  const examCurriculum = CURRICULUM[exam];
  if (!examCurriculum || !examCurriculum[subject]) return [];
  return examCurriculum[subject].topics.map((topic) => ({
    name: topic.name,
    tier: topic.tier || 'jamb',
    subject,
    exam,
    conceptCount: topic.concepts.length,
    concepts: topic.concepts.map((c) => ({ ...c, topic: topic.name, subject, exam })),
  }));
}

/** Subjects with real curriculum for an exam (never zero-curriculum exams). */
export function getSubjectsForExam(exam) {
  const examData = EXAMS[exam];
  if (!examData || !examData.curriculumAvailable) return [];
  return examData.subjects.filter((s) => CURRICULUM[exam]?.[s]);
}

/**
 * Prerequisite nodes for a concept (by name within subject, or by id).
 * Cross-subject prerequisites resolve to their own subject's node.
 */
export function getPrerequisites(exam, subject, conceptName) {
  const concept = getConceptById(conceptName) || getConceptByName(exam, subject, conceptName);
  if (!concept) return [];
  return concept.prerequisites
    .map((id) => NODE_INDEX.get(id))
    .filter(Boolean)
    .map((c) => ({ ...c, exam }));
}

/** Direct dependents: nodes that list this concept as a prerequisite. */
export function getDependents(exam, subject, conceptName) {
  const concept = getConceptById(conceptName) || getConceptByName(exam, subject, conceptName);
  if (!concept) return [];
  return getAllConcepts(exam).filter((c) => c.prerequisites.includes(concept.id));
}

/** All transitive prerequisite ancestors of a node id, nearest first. */
export function getAncestors(conceptId) {
  const seen = new Set();
  const out = [];
  const queue = [...(NODE_INDEX.get(conceptId)?.prerequisites || [])];
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = NODE_INDEX.get(id);
    if (!node) continue;
    out.push(node);
    queue.push(...node.prerequisites);
  }
  return out;
}

/** The topic containing a concept. */
export function getTopicForConcept(exam, subject, conceptName) {
  subject = resolveSubjectName(subject);
  const examCurriculum = CURRICULUM[exam];
  if (!examCurriculum || !examCurriculum[subject]) return null;
  for (const topic of examCurriculum[subject].topics) {
    if (topic.concepts.some((c) => c.name === conceptName || c.id === conceptName)) {
      return { name: topic.name, tier: topic.tier || 'jamb', concepts: topic.concepts };
    }
  }
  return null;
}

/**
 * Syllabus coverage from learning records. Headline total/percent count
 * JAMB-tier nodes only (foundation is reported separately) and untouched
 * concepts count as not covered — coverage can never be inflated by only
 * attempting a few concepts.
 */
export function getSyllabusCoverage(exam, subject, records = []) {
  subject = resolveSubjectName(subject);
  const all = getConceptsForSubject(exam, subject);
  const jamb = all.filter((c) => c.tier === 'jamb');
  const foundation = all.filter((c) => c.tier === 'foundation');
  const empty = { total: 0, covered: 0, mastered: 0, percent: 0, masteredPercent: 0 };
  if (!all.length) return { ...empty, foundation: { ...empty }, allTotal: 0 };

  const statusByName = {};
  for (const r of records || []) {
    if (r.concept && r.exam === exam && resolveSubjectName(r.subject) === subject) {
      statusByName[r.concept] = r.status;
    }
  }
  const tally = (nodes) => {
    let covered = 0;
    let mastered = 0;
    for (const c of nodes) {
      const status = statusByName[c.name];
      if (status === 'mastered') mastered++;
      if (status && status !== 'not_started') covered++;
    }
    return {
      total: nodes.length,
      covered,
      mastered,
      percent: nodes.length ? Math.round((covered / nodes.length) * 100) : 0,
      masteredPercent: nodes.length ? Math.round((mastered / nodes.length) * 100) : 0,
    };
  };
  // Subjects with no foundation tier (legacy skeletons) headline over all.
  const headline = tally(jamb.length ? jamb : all);
  return { ...headline, foundation: tally(foundation), allTotal: all.length };
}

/** Node counts per subject/tier + totals (focus subjects flagged). */
export function curriculumStats(exam = 'JAMB') {
  const subjects = {};
  let total = 0;
  let foundation = 0;
  let jamb = 0;
  for (const subject of getSubjectsForExam(exam)) {
    const nodes = getConceptsForSubject(exam, subject);
    const f = nodes.filter((c) => c.tier === 'foundation').length;
    const j = nodes.length - f;
    subjects[subject] = {
      total: nodes.length, foundation: f, jamb: j,
      topics: getTopicsForSubject(exam, subject).length,
      focus: FOCUS_SUBJECTS.includes(subject),
    };
    total += nodes.length; foundation += f; jamb += j;
  }
  const focusTotal = FOCUS_SUBJECTS.reduce((s, sub) => s + (subjects[sub]?.total || 0), 0);
  return { exam, version: CURRICULUM_VERSION, total, foundation, jamb, focusTotal, subjects };
}

/**
 * Structural integrity check: duplicate ids, duplicate names within a
 * subject, dangling prerequisites, prerequisite cycles, and foundation
 * roots per focus subject. Returns { ok, errors: [] }.
 */
export function validateCurriculum(exam = 'JAMB') {
  const errors = [];
  const nodes = getAllConcepts(exam);
  const ids = new Set();
  const namesBySubject = new Map();
  for (const node of nodes) {
    if (ids.has(node.id)) errors.push(`duplicate id: ${node.id}`);
    ids.add(node.id);
    const key = `${node.subject}::${node.name}`;
    if (namesBySubject.has(key)) errors.push(`duplicate name in subject: ${key}`);
    namesBySubject.set(key, node.id);
    if (!['foundation', 'jamb'].includes(node.tier)) errors.push(`bad tier: ${node.id}`);
  }
  for (const node of nodes) {
    for (const pre of node.prerequisites) {
      if (!ids.has(pre)) errors.push(`dangling prerequisite: ${node.id} -> ${pre}`);
      if (pre === node.id) errors.push(`self prerequisite: ${node.id}`);
    }
  }
  // Cycle detection (iterative DFS with colours).
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const colour = new Map(); // 1 = in stack, 2 = done
  const visit = (id, stack) => {
    colour.set(id, 1);
    for (const pre of byId.get(id)?.prerequisites || []) {
      if (!byId.has(pre)) continue;
      if (colour.get(pre) === 1) errors.push(`cycle: ${[...stack, id, pre].join(' -> ')}`);
      else if (!colour.has(pre)) visit(pre, [...stack, id]);
    }
    colour.set(id, 2);
  };
  for (const node of nodes) if (!colour.has(node.id)) visit(node.id, []);
  // Every focus subject needs a foundation tier with at least one entry
  // root: a foundation node with no same-subject prerequisites (cross-
  // subject prerequisites are allowed — e.g. Physics foundations enter
  // through Mathematics foundation roots), so a 0% student can start.
  for (const subject of FOCUS_SUBJECTS) {
    const foundation = getConceptsForSubject(exam, subject, { tier: 'foundation' });
    if (!foundation.length) errors.push(`no foundation tier: ${subject}`);
    else if (!foundation.some((c) => c.prerequisites.every(
      (id) => byId.get(id)?.subject !== subject,
    ))) {
      errors.push(`no foundation root: ${subject}`);
    }
  }
  return { ok: errors.length === 0, errors, nodeCount: nodes.length };
}

/**
 * JSON-serializable snapshot served by the API / written to the server
 * copy. Single source of truth is this module + src/lib/curriculum/*.js.
 */
export function curriculumSnapshot() {
  return {
    version: CURRICULUM_VERSION,
    label: 'syllabus-aligned (not an official JAMB document)',
    focusSubjects: FOCUS_SUBJECTS,
    exams: Object.fromEntries(
      Object.entries(EXAMS).map(([code, e]) => [code, {
        code: e.code, name: e.name, type: e.type,
        supported: e.supported, curriculumAvailable: e.curriculumAvailable,
        supportNote: e.supportNote ?? null,
        subjects: getSubjectsForExam(code),
        maxScore: e.maxScore ?? null,
        maxScorePerSubject: e.maxScorePerSubject ?? null,
        englishQuestions: e.englishQuestions ?? null,
        questionsPerSubject: e.questionsPerSubject ?? null,
        totalQuestions: e.totalQuestions ?? null,
        durationMinutes: e.durationMinutes,
        targetBands: e.targetBands ?? null,
        gradeScale: e.gradeScale ?? null,
      }]),
    ),
    subjects: Object.fromEntries(
      getSubjectsForExam('JAMB').map((subject) => [subject, {
        topics: getTopicsForSubject('JAMB', subject).map((topic) => ({
          name: topic.name,
          tier: topic.tier,
          concepts: topic.concepts.map((c) => ({
            id: c.id, name: c.name, subject: c.subject, topic: c.topic,
            tier: c.tier, prerequisites: c.prerequisites,
            prerequisiteNames: c.prerequisiteNames,
            examWeight: c.examWeight, order: c.order,
          })),
        })),
      }]),
    ),
    stats: curriculumStats('JAMB'),
  };
}

/** Subject priority: English is compulsory in JAMB; others are chosen. */
export function getSubjectPriority(exam, subject) {
  if (exam === 'JAMB') return isEnglishSubject(subject) ? 'required' : 'chosen';
  return 'required';
}

/** Exam metadata, or null. */
export function getExamInfo(exam) {
  return EXAMS[exam] || null;
}

/** JAMB score band label for a /400 score. */
export function getJambBandLabel(score) {
  const exam = EXAMS.JAMB;
  for (let i = exam.targetBands.length - 1; i >= 0; i--) {
    if (score >= exam.targetBands[i].minScore) return exam.targetBands[i].label;
  }
  return '< 200';
}

/** WAEC/NECO grade from a percentage (metadata lookup only). */
export function getGrade(exam, scorePercent) {
  const examData = EXAMS[exam];
  if (!examData || !examData.gradeScale) return null;
  for (const g of examData.gradeScale) {
    if (scorePercent >= g.minPercent) return g;
  }
  return examData.gradeScale[examData.gradeScale.length - 1];
}
