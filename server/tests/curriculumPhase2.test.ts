import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({ JWT_SECRET: 'test-secret', APP_ENV: 'test' }),
}));
vi.mock('../src/db/index.js', () => ({ getDb: () => ({}) }));
vi.mock('../src/db/schema/index.js', () => ({ users: { id: 'id', email: 'email' } }));

import Fastify from 'fastify';
import jwt from 'jsonwebtoken';

// Phase 2: comprehensive syllabus-aligned curriculum + foundation tiers,
// cross-subject prerequisites, prerequisite-gated weakest-first path,
// sampled adaptive diagnostic, honest readiness/coverage, server sync.

const FOCUS = ['Mathematics', 'Physics', 'Chemistry', 'Use of English'];

function strongRecord(subject: string, concept: string, extra: any = {}) {
  return {
    exam: 'JAMB', subject, concept,
    attempts: 40, questions_attempted: 40, correct: 39,
    sessions: 4, streak: 4, last_score: 100, weak_patterns: [],
    mastery_score: 97, status: 'mastered', ...extra,
  };
}

describe('Curriculum integrity & counts', () => {
  it('focus subjects total 300+ nodes with foundation + JAMB tiers', async () => {
    const { curriculumStats } = await import('../../src/lib/curriculum.js');
    const stats = curriculumStats('JAMB');
    expect(stats.focusTotal).toBeGreaterThanOrEqual(300);
    for (const subject of FOCUS) {
      expect(stats.subjects[subject].total).toBeGreaterThanOrEqual(60);
      expect(stats.subjects[subject].foundation).toBeGreaterThanOrEqual(8);
      expect(stats.subjects[subject].jamb).toBeGreaterThanOrEqual(50);
    }
  });

  it('no cycles, no dangling prerequisites, unique ids/names, foundation roots', async () => {
    const { validateCurriculum } = await import('../../src/lib/curriculum.js');
    const check = validateCurriculum('JAMB');
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
    expect(check.nodeCount).toBeGreaterThanOrEqual(300);
  });

  it('audit missing topics are now present', async () => {
    const { getAllConcepts } = await import('../../src/lib/curriculum.js');
    const names = new Set(getAllConcepts('JAMB').map((c: any) => c.name));
    const required = [
      // Maths
      'Quadratic equations', 'Simultaneous linear equations',
      'Variation (direct, inverse, joint & partial)', 'Coordinate geometry (distance, midpoint, gradient)',
      'Functions & mappings', 'Limits of functions', 'Permutations', 'Combinations',
      // Physics
      'Measurements & units', 'Dimensions of physical quantities', 'Scalars & vectors',
      'Gravitational field & gravitation', 'Equilibrium of forces', 'Friction',
      'Pressure', 'Liquids at rest (pressure in fluids)', 'Elasticity (Hooke’s law & Young’s modulus)',
      'Heat transfer (conduction, convection & radiation)', 'Magnets & magnetic fields',
      'Photoelectric effect', 'Transistors & introductory electronics',
      // Chemistry
      'The mole concept', 'Stoichiometry & reacting masses', 'Balancing simple chemical equations',
      'Separation techniques', 'Oxidation & reduction (redox)', 'Gas laws & molar volume',
      'Metals: properties & reactivity series', 'Halogens & their compounds',
      'Alkanes', 'Alkenes', 'Alkynes', 'Isomerism', 'Amines', 'Amides, amino acids & proteins',
      // English
      'Cloze passage', 'Registers (vocabulary of fields & professions)', 'Prepositions',
      'Phrasal verbs', 'Sentence interpretation', 'Sentence completion',
      'Summary (synthesis of ideas)', 'Prescribed novel (approved reading text)',
      'Vowel sounds: monophthongs', 'Emphatic stress', 'Rhymes & homophones (oral)',
    ];
    for (const name of required) expect(names.has(name), name).toBe(true);
  });

  it('cross-subject prerequisites exist and resolve', async () => {
    const { getAllConcepts, getConceptById } = await import('../../src/lib/curriculum.js');
    const cross = getAllConcepts('JAMB').filter((c: any) =>
      c.prerequisites.some((id: string) => getConceptById(id)?.subject !== c.subject));
    expect(cross.length).toBeGreaterThanOrEqual(10);
    // Maths → Physics and Maths/Physics → Chemistry edges specifically.
    const pairs = new Set(cross.flatMap((c: any) => c.prerequisites
      .map((id: string) => `${getConceptById(id)?.subject}->${c.subject}`)));
    expect(pairs.has('Mathematics->Physics')).toBe(true);
    expect(pairs.has('Mathematics->Chemistry')).toBe(true);
    expect(pairs.has('Physics->Chemistry')).toBe(true);
  });

  it('Literature name mismatch fixed; WAEC advertised honestly, NECO not', async () => {
    const { getConceptsForSubject, getSubjectsForExam, EXAMS } =
      await import('../../src/lib/curriculum.js');
    expect(getConceptsForSubject('JAMB', 'Literature').length).toBeGreaterThan(0);
    expect(getConceptsForSubject('JAMB', 'Literature in English').length)
      .toBe(getConceptsForSubject('JAMB', 'Literature').length);
    expect(getSubjectsForExam('WAEC')).toEqual(
      ['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science']);
    expect(getSubjectsForExam('NECO')).toEqual([]);
    expect(EXAMS.WAEC.supported).toBe(true);
    expect(EXAMS.WAEC.supportNote).toMatch(/No grade prediction/);
    expect(EXAMS.NECO.curriculumAvailable).toBe(false);
    expect(getSubjectsForExam('JAMB')).toContain('Mathematics');
  });
});

describe('Path engine — gating & weakest-first', () => {
  it('a true 0% student starts at a foundation root', async () => {
    const { nextConcept } = await import('../../src/lib/path.js');
    const next = nextConcept([]);
    expect(next.type).toBe('learn');
    expect(next.tier).toBe('foundation');
    expect(next.mastery).toBe(0);
    for (const subject of FOCUS) {
      const perSubject = nextConcept([], { subjects: [subject] });
      expect(perSubject.type).toBe('learn');
      expect(perSubject.tier).toBe('foundation');
    }
  });

  it('locked concepts are never chosen before prerequisites are in place', async () => {
    const { nextConcept, isUnlocked, indexRecords } = await import('../../src/lib/path.js');
    const { getConceptById } = await import('../../src/lib/curriculum.js');
    const differentiation = getConceptById('math.differentiation');
    expect(isUnlocked(differentiation, indexRecords([]))).toBe(false);
    // Master everything except Differentiation's prerequisites chain roots:
    // the pick must still be an unlocked node, never Differentiation itself.
    const next = nextConcept([], { subjects: ['Mathematics'] });
    expect(next.conceptId).not.toBe('math.differentiation');
    expect(next.concept).toBe('Integers & order of operations (BODMAS)');
  });

  it('weakest unlocked wins; mastering roots advances the path', async () => {
    const { nextConcept } = await import('../../src/lib/path.js');
    const { getConceptsForSubject } = await import('../../src/lib/curriculum.js');
    const roots = getConceptsForSubject('JAMB', 'Mathematics')
      .filter((c: any) => c.prerequisites.length === 0);
    const records = roots.map((c: any) => strongRecord('Mathematics', c.name));
    const next = nextConcept(records, { subjects: ['Mathematics'] });
    expect(next.type).toBe('learn');
    expect(roots.map((c: any) => c.name)).not.toContain(next.concept);
    // A weak attempted unlocked concept (mastery > 0 but below untouched
    // peers' priority is by mastery asc, so untouched 0 still wins) —
    // verify ordering explicitly with two unlocked nodes.
    const { learningPath } = await import('../../src/lib/path.js');
    const path = learningPath(records, { subjects: ['Mathematics'], limit: 5 });
    expect(path[0].unlocked).toBe(true);
    expect(path[0].mastery).toBe(0);
  });

  it('cross-subject gating: Physics vectors wait for Maths trigonometry', async () => {
    const { isUnlocked, indexRecords, blockersOf } = await import('../../src/lib/path.js');
    const { getConceptById } = await import('../../src/lib/curriculum.js');
    const vectors = getConceptById('phys.scalars-vectors');
    const empty = indexRecords([]);
    expect(isUnlocked(vectors, empty)).toBe(false);
    expect(blockersOf(vectors, empty).map((b: any) => b.subject)).toContain('Mathematics');
    const ready = indexRecords([
      strongRecord('Physics', 'Scalars & vectors basics'),
      strongRecord('Mathematics', 'Trigonometry'),
    ]);
    expect(isUnlocked(vectors, ready)).toBe(true);
  });

  it('due weak reviews gate new content', async () => {
    const { nextConcept } = await import('../../src/lib/path.js');
    const records = [{
      exam: 'JAMB', subject: 'Mathematics', concept: 'Polynomials',
      status: 'needs_review', mastery_score: 35, weak_patterns: ['sign_error'],
      next_review: '2026-12-10T09:00:00Z',
    }];
    const next = nextConcept(records, { now: new Date('2026-12-14T09:00:00Z') });
    expect(next.type).toBe('review');
    expect(next.reason).toBe('overdue_weak');
    expect(next.concept).toBe('Polynomials');
  });

  it('topological order respects every prerequisite edge', async () => {
    const { topologicalOrder } = await import('../../src/lib/path.js');
    const topo = topologicalOrder('JAMB');
    const pos = new Map(topo.map((n: any, i: number) => [n.id, i]));
    expect(topo.length).toBeGreaterThanOrEqual(300);
    for (const node of topo) {
      for (const pre of node.prerequisites) {
        expect(pos.get(pre)).toBeLessThan(pos.get(node.id));
      }
    }
  });

  it('path coverage counts untouched as 0', async () => {
    const { pathCoverage } = await import('../../src/lib/path.js');
    const empty = pathCoverage([]);
    expect(empty.averageMastery).toBe(0);
    expect(empty.masteredNodes).toBe(0);
    expect(empty.totalNodes).toBeGreaterThanOrEqual(300);
    const one = pathCoverage([strongRecord('Mathematics', 'Number bases')],
      { subjects: ['Mathematics'] });
    expect(one.subjects.Mathematics.jamb.untouched)
      .toBe(one.subjects.Mathematics.jamb.total - 1);
    expect(one.averageMastery).toBeLessThan(5);
  });
});

describe('Diagnostic — sampled & adaptive', () => {
  it('samples every topic, bounded questions, all four subjects', async () => {
    const { buildDiagnosticPlan, DIAGNOSTIC_CONFIG } = await import('../../src/lib/diagnostic.js');
    const { getTopicsForSubject } = await import('../../src/lib/curriculum.js');
    const plan = buildDiagnosticPlan('JAMB', FOCUS);
    expect(plan.totalEstimatedQuestions).toBeLessThanOrEqual(DIAGNOSTIC_CONFIG.totalMaxQuestions);
    expect(plan.totalEstimatedQuestions).toBeGreaterThan(20);
    for (const s of plan.subjects) {
      const sampledTopics = new Set(s.concepts.map((c: any) => c.topic));
      const allTopics = new Set(getTopicsForSubject('JAMB', s.subject).map((t: any) => t.name));
      expect(sampledTopics).toEqual(allTopics);
      // Sampling, not enumeration: far fewer concepts than the syllabus.
      expect(s.concepts.length).toBeLessThanOrEqual(8);
    }
  });

  it('miss → probes immediate prerequisites first, never repeats tested', async () => {
    const { planDiagnosticProbes } = await import('../../src/lib/diagnostic.js');
    const probes = planDiagnosticProbes([
      { concept: 'Differentiation', subject: 'Mathematics', result: { score: 0 } },
      { concept: 'Polynomials', subject: 'Mathematics', result: { score: 100 } },
    ]);
    const names = probes.map((p: any) => p.concept);
    expect(names).toContain('Trigonometry');
    expect(names).not.toContain('Polynomials'); // already tested strong
    expect(names).not.toContain('Differentiation');
    expect(probes[0].reason).toBe('prerequisite_probe');
    expect(probes.length).toBeLessThanOrEqual(8);
  });

  it('broad weakness → foundation probes prioritised', async () => {
    const { planDiagnosticProbes } = await import('../../src/lib/diagnostic.js');
    const probes = planDiagnosticProbes([
      { concept: 'Differentiation', subject: 'Mathematics', result: { score: 0 } },
      { concept: 'Quadratic equations', subject: 'Mathematics', result: { score: 10 } },
      { concept: 'Probability', subject: 'Mathematics', result: { score: 20 } },
      { concept: 'Trigonometry', subject: 'Mathematics', result: { score: 30 } },
    ]);
    expect(probes[0].tier).toBe('foundation');
  });

  it('analysis: cross-subject missing prerequisites + honest coverage', async () => {
    const { analyzeDiagnosticResults } = await import('../../src/lib/diagnostic.js');
    const analysis = analyzeDiagnosticResults([
      { concept: 'Scalars & vectors', subject: 'Physics', exam: 'JAMB', result: { score: 20, mistakes: [] } },
    ], 'JAMB');
    expect(analysis.missingPrerequisites[0].missing).toContain('Trigonometry');
    const trig = analysis.missingPrerequisites[0].missingDetail
      .find((m: any) => m.name === 'Trigonometry');
    expect(trig.subject).toBe('Mathematics');
    // One tested concept cannot look like readiness.
    expect(analysis.coverageReadiness).toBeLessThan(2);
    expect(analysis.conceptsTotal).toBeGreaterThan(50);
    expect(analysis.probes.length).toBeGreaterThan(0);
  });
});

describe('Readiness — untouched = 0, foundation separate', () => {
  it('one mastered concept is ~1% of a subject, not ready', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const records = [strongRecord('Mathematics', 'Number bases')];
    const maths = calculateExamReadiness('JAMB', records, { Mathematics: records })
      .subjectReadiness.Mathematics;
    expect(maths.totalConcepts).toBeGreaterThanOrEqual(50);
    expect(maths.untouchedCount).toBe(maths.totalConcepts - 1);
    expect(maths.avgScore).toBeLessThan(5);
    expect(maths.level).toBe('NOT_READY');
    expect(maths.foundation.total).toBeGreaterThanOrEqual(8);
    expect(maths.foundation.touched).toBe(0);
  });

  it('foundation mastery alone does not inflate exam readiness', async () => {
    const { calculateExamReadiness } = await import('../../src/lib/readiness.js');
    const { getConceptsForSubject } = await import('../../src/lib/curriculum.js');
    const foundation = getConceptsForSubject('JAMB', 'Mathematics', { tier: 'foundation' });
    const records = foundation.map((c: any) => strongRecord('Mathematics', c.name));
    const maths = calculateExamReadiness('JAMB', records, { Mathematics: records })
      .subjectReadiness.Mathematics;
    expect(maths.avgScore).toBe(0);
    expect(maths.coverage).toBe(0);
    expect(maths.foundation.coverage).toBe(100);
  });
});

describe('Server curriculum sync & API', () => {
  it('server snapshot deep-equals client curriculum snapshot', async () => {
    const { curriculumSnapshot } = await import('../../src/lib/curriculum.js');
    const { CURRICULUM_DATA } = await import('../src/routes/curriculum-data.js');
    expect(JSON.parse(JSON.stringify(CURRICULUM_DATA)))
      .toEqual(JSON.parse(JSON.stringify(curriculumSnapshot())));
  });

  describe('routes', () => {
    let app: any;
    const token = () => jwt.sign(
      { userId: 'u1', email: 'a@test.com', role: 'user' }, 'test-secret');
    const get = (url: string) => app.inject({
      method: 'GET', url, headers: { authorization: `Bearer ${token()}` },
    });
    beforeEach(async () => {
      const { curriculumRoutes } = await import('../src/routes/curriculum.js');
      app = Fastify();
      await app.register(curriculumRoutes);
      await app.ready();
    });
    afterEach(async () => { await app.close(); });

    it('exams endpoint reports WAEC supported with 9 subjects, NECO unsupported', async () => {
      const res = await get('/api/curriculum/exams');
      expect(res.statusCode).toBe(200);
      const exams = JSON.parse(res.body).data;
      const waec = exams.find((e: any) => e.code === 'WAEC');
      expect(waec.supported).toBe(true);
      expect(waec.subjects).toHaveLength(9);
      expect(waec.conceptCount).toBeGreaterThanOrEqual(470);
      const neco = exams.find((e: any) => e.code === 'NECO');
      expect(neco.supported).toBe(false);
      expect(neco.subjects).toEqual([]);
      const jamb = exams.find((e: any) => e.code === 'JAMB');
      expect(jamb.focusConceptCount).toBeGreaterThanOrEqual(300);
    });

    it('topics/concepts endpoints serve the expanded curriculum', async () => {
      const topics = JSON.parse((await get('/api/curriculum/subjects/Mathematics/topics')).body).data;
      expect(topics.stats.total).toBeGreaterThanOrEqual(60);
      expect(topics.topics.some((t: any) => t.tier === 'foundation')).toBe(true);
      const foundation = JSON.parse(
        (await get('/api/curriculum/subjects/Physics/concepts?tier=foundation')).body).data;
      expect(foundation.count).toBeGreaterThanOrEqual(8);
      expect(foundation.concepts.every((c: any) => c.tier === 'foundation')).toBe(true);
      const lit = await get('/api/curriculum/subjects/Literature/topics');
      expect(lit.statusCode).toBe(200);
    });

    it('concept endpoint resolves cross-subject prerequisites', async () => {
      const res = await get('/api/curriculum/concepts/phys.scalars-vectors');
      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body).data;
      expect(data.prerequisiteNodes.map((n: any) => n.subject)).toContain('Mathematics');
    });

    it('path endpoint is topological; POST returns gated weakest-first next', async () => {
      const res = await get('/api/curriculum/path?subjects=Mathematics,Physics');
      const data = JSON.parse(res.body).data;
      expect(data.count).toBeGreaterThan(100);
      const names = data.path.map((p: any) => p.concept);
      expect(names.indexOf('Trigonometry')).toBeLessThan(names.indexOf('Scalars & vectors'));

      const post = await app.inject({
        method: 'POST', url: '/api/curriculum/path',
        headers: { authorization: `Bearer ${token()}` },
        payload: { records: [], subjects: ['Chemistry'] },
      });
      const next = JSON.parse(post.body).data;
      expect(next.type).toBe('learn');
      expect(next.tier).toBe('foundation');
    });
  });
});
