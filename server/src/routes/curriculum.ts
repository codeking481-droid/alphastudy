import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authMiddleware } from './auth.js';
import { CURRICULUM_DATA } from './curriculum-data.js';

// ============================================================================
// EXAM CURRICULUM API
// ============================================================================
// Phase 2: the full syllabus-aligned curriculum (300+ sub-skill nodes over
// Mathematics, Physics, Chemistry, Use of English, plus foundation tiers
// and cross-subject prerequisites) is served from CURRICULUM_DATA, a
// generated snapshot of the client source of truth
// (src/lib/curriculum.js + src/lib/curriculum/*.js). Regenerate with
// `node src/lib/curriculum/sync-server.mjs`; a test fails on drift.
// "Syllabus-aligned" — never present this as an official JAMB/WAEC
// document. JAMB + WAEC tracks share one subject graph with per-exam
// overlays; WAEC v1 = journey + lessons + objective practice +
// theory/practical preparation (no grade prediction/mock/past-question
// claim). NECO remains unsupported. Routes accept ?exam=JAMB|WAEC
// (default JAMB, so existing clients keep working).
// ============================================================================

export const UTME_GEOMETRY = {
  englishSubject: 'Use of English',
  englishQuestions: 60,
  otherSubjectQuestions: 40,
  subjectsPerCandidate: 4,
  totalQuestions: 180,
  durationMinutes: 120,
  maxScorePerSubject: 100,
  maxTotalScore: 400,
} as const;

/** Questions for a UTME subject: 60 for Use of English, 40 for all others. */
export function utmeQuestionsForSubject(subject: string): number {
  const normalized = (subject || '').trim().toLowerCase();
  return normalized === 'use of english' || normalized === 'english' ||
    normalized === 'english language'
    ? UTME_GEOMETRY.englishQuestions
    : UTME_GEOMETRY.otherSubjectQuestions;
}

export const JAMB_TARGET_BANDS = [
  { label: '200+', minScore: 200, description: 'University admission baseline' },
  { label: '250+', minScore: 250, description: 'Competitive university admission' },
  { label: '300+', minScore: 300, description: 'Top university programs' },
  { label: '350+', minScore: 350, description: 'Elite scholarship tier' },
  { label: '380+', minScore: 380, description: 'Near-perfect readiness' },
  { label: '390+', minScore: 390, description: 'Elite near-perfection (97.5/subject)' },
  { label: '398', minScore: 398, description: 'Maximum readiness target (99.5/subject)' },
];

type ConceptNode = {
  id: string; name: string; subject: string; topic: string;
  tier: string; exams?: readonly string[]; format?: string;
  prerequisites: readonly string[];
  prerequisiteNames: readonly string[]; examWeight: number; order: number;
};
type SubjectGraph = Record<string, { topics: { name: string; tier: string; exams?: readonly string[]; format?: string; concepts: ConceptNode[] }[] }>;
type ExamStats = { total: number; foundation: number; jamb: number; examTier?: number; focusTotal: number;
  subjects: Record<string, { total: number; foundation: number; jamb: number; topics: number; focus: boolean }> };

const DATA = CURRICULUM_DATA as unknown as {
  version: string;
  label: string;
  focusSubjects: string[];
  supportedSubjects?: string[];
  exams: Record<string, Record<string, unknown>>;
  subjects: Record<string, SubjectGraph>; // per exam: { JAMB: {...}, WAEC: {...} }
  stats: Record<string, ExamStats>; // per exam
};

export function normalizeExam(exam?: string | null): string {
  return String(exam || 'JAMB').toUpperCase() === 'WAEC' ? 'WAEC' : 'JAMB';
}
function subjectsOf(exam: string): SubjectGraph {
  return DATA.subjects[normalizeExam(exam)] || {};
}
function statsOf(exam: string): ExamStats {
  return DATA.stats[normalizeExam(exam)] || DATA.stats.JAMB;
}

const SUBJECT_ALIASES: Record<string, string> = {
  English: 'Use of English',
  'English Language': 'Use of English',
  Literature: 'Literature in English',
  Maths: 'Mathematics',
  Math: 'Mathematics',
};

export function resolveSubjectName(subject: string, exam = 'JAMB'): string {
  const decoded = decodeURIComponent(subject || '').trim();
  const subjects = subjectsOf(exam);
  if (subjects[decoded]) return decoded;
  if (SUBJECT_ALIASES[decoded]) return SUBJECT_ALIASES[decoded];
  const ci = Object.keys(subjects)
    .find((s) => s.toLowerCase() === decoded.toLowerCase());
  return ci || decoded;
}

export function allConceptNodes(exam = 'JAMB'): ConceptNode[] {
  const out: ConceptNode[] = [];
  for (const subject of Object.values(subjectsOf(exam))) {
    for (const topic of subject.topics) out.push(...topic.concepts);
  }
  return out.sort((a, b) => a.order - b.order);
}

const NODE_BY_ID = new Map<string, ConceptNode>();
for (const exam of Object.keys(DATA.subjects)) {
  for (const n of allConceptNodes(exam)) NODE_BY_ID.set(`${exam}:${n.id}`, n);
}
function nodeById(id: string, exam = 'JAMB'): ConceptNode | undefined {
  return NODE_BY_ID.get(`${normalizeExam(exam)}:${id}`);
}

/** Topological order (prerequisites first, cross-subject included). */
export function topologicalNodes(subjects?: string[], exam = 'JAMB'): ConceptNode[] {
  const wanted = subjects?.length
    ? new Set(subjects.map((x) => resolveSubjectName(x, exam)))
    : null;
  const nodes = allConceptNodes(exam).filter((n) => !wanted || wanted.has(n.subject));
  const inSet = new Set(nodes.map((n) => n.id));
  const remaining = new Map(nodes.map((n) => [n.id, n]));
  const emitted = new Set<string>();
  const out: ConceptNode[] = [];
  const rank = (n: ConceptNode) => (n.tier === 'foundation' ? 0 : 1) * 100000 + n.order;
  while (remaining.size) {
    const ready = [...remaining.values()]
      .filter((n) => n.prerequisites.every((id) => !inSet.has(id) || emitted.has(id)))
      .sort((a, b) => rank(a) - rank(b));
    if (!ready.length) break;
    out.push(ready[0]);
    emitted.add(ready[0].id);
    remaining.delete(ready[0].id);
  }
  return out;
}

export type PathRecord = {
  subject?: string; concept?: string; conceptId?: string; exam?: string;
  status?: string; mastery_score?: number; masteryScore?: number;
};

/**
 * Prerequisite-gated weakest-first next concept from posted records.
 * Mirrors src/lib/path.js semantics with the evidence the API carries
 * (status + mastery score; untouched = 0). Unlock bar: proficient/
 * mastered status or mastery >= 65 on every prerequisite.
 */
export function serverNextConcept(records: PathRecord[] = [], subjects?: string[], exam = 'JAMB') {
  const track = normalizeExam(exam);
  const defaultSubjects = track === 'WAEC'
    ? (DATA.exams.WAEC.subjects as string[]) : DATA.focusSubjects;
  const wanted = (subjects?.length ? subjects : defaultSubjects)
    .map((x) => resolveSubjectName(x, track));
  const byId = new Map<string, PathRecord>();
  const byName = new Map<string, PathRecord>();
  for (const r of records || []) {
    // Exam-scoped evidence: other-track records never count here.
    if ((r.exam || 'JAMB') !== track) continue;
    if (r.conceptId) byId.set(r.conceptId, r);
    if (r.subject && r.concept) byName.set(`${resolveSubjectName(r.subject, track)}::${r.concept}`, r);
  }
  const recordOf = (n: ConceptNode) => byId.get(n.id) || byName.get(`${n.subject}::${n.name}`);
  const masteryOf = (n: ConceptNode) => {
    const r = recordOf(n);
    return r ? Number(r.mastery_score ?? r.masteryScore ?? 0) : 0;
  };
  const statusOf = (n: ConceptNode) => recordOf(n)?.status || 'not_started';
  const unlocked = (n: ConceptNode) => n.prerequisites.every((id) => {
    const pre = nodeById(id, track);
    if (!pre) return false;
    const st = statusOf(pre);
    return st === 'mastered' || st === 'proficient' || masteryOf(pre) >= 65;
  });

  const nodes = allConceptNodes(track)
    .filter((n) => wanted.includes(n.subject))
    .map((n) => ({ node: n, mastery: masteryOf(n), status: statusOf(n), unlocked: unlocked(n) }));
  const unmastered = nodes.filter((x) => x.status !== 'mastered');
  if (!unmastered.length) return { type: 'complete', reason: 'all_mastered', exam: track, subjects: wanted };
  const candidates = unmastered.filter((x) => x.unlocked).sort((a, b) =>
    (a.mastery - b.mastery)
    || ((a.node.tier === 'foundation' ? 0 : 1) - (b.node.tier === 'foundation' ? 0 : 1))
    || (b.node.examWeight - a.node.examWeight)
    || (a.node.order - b.node.order));
  if (!candidates.length) {
    // Chosen subjects are gated by other subjects' foundations: the next
    // step is the weakest unlocked blocking ancestor, never a dead end.
    const ancestorIds = new Set<string>();
    const stack = unmastered.flatMap((x) => x.node.prerequisites);
    while (stack.length) {
      const id = stack.pop() as string;
      if (ancestorIds.has(id)) continue;
      ancestorIds.add(id);
      const pre = nodeById(id, track);
      if (pre) stack.push(...pre.prerequisites);
    }
    const ancestors = [...ancestorIds]
      .map((id) => nodeById(id, track))
      .filter((n): n is ConceptNode => Boolean(n))
      .map((n) => ({ node: n, mastery: masteryOf(n), status: statusOf(n), unlocked: unlocked(n) }))
      .filter((x) => x.status !== 'mastered' && x.unlocked)
      .sort((a, b) => (a.mastery - b.mastery)
        || ((a.node.tier === 'foundation' ? 0 : 1) - (b.node.tier === 'foundation' ? 0 : 1))
        || (a.node.order - b.node.order));
    if (!ancestors.length) {
      return { type: 'locked', reason: 'prerequisites_blocking', subjects: wanted };
    }
    const pick = ancestors[0];
    return {
      type: 'learn', reason: 'prerequisite_foundation', exam: track,
      subject: pick.node.subject, concept: pick.node.name, conceptId: pick.node.id,
      topic: pick.node.topic, tier: pick.node.tier, mastery: pick.mastery,
      status: pick.status, prerequisites: pick.node.prerequisiteNames,
      forSubjects: wanted,
    };
  }
  const pick = candidates[0];
  return {
    type: 'learn', exam: track,
    reason: pick.mastery === 0 ? 'weakest_unlocked_untouched' : 'weakest_unlocked',
    subject: pick.node.subject,
    concept: pick.node.name,
    conceptId: pick.node.id,
    topic: pick.node.topic,
    tier: pick.node.tier,
    mastery: pick.mastery,
    status: pick.status,
    prerequisites: pick.node.prerequisiteNames,
  };
}

// ============================================================================
// ROUTES
// ============================================================================

export async function curriculumRoutes(app: FastifyInstance) {
  const auth = { preHandler: [authMiddleware] };

  // GET /api/curriculum/exams — exams with honest support flags + counts
  app.get('/api/curriculum/exams', auth, async (_request: FastifyRequest, reply: FastifyReply) => {
    const exams = Object.values(DATA.exams).map((e) => ({
      code: e.code,
      name: e.name,
      type: e.type,
      supported: e.supported,
      supportNote: e.supportNote ?? null,
      curriculumAvailable: e.curriculumAvailable,
      subjects: e.subjects,
      subjectCount: (e.subjects as string[]).length,
      conceptCount: DATA.stats[e.code as string]?.total ?? 0,
      focusConceptCount: DATA.stats[e.code as string]?.focusTotal ?? 0,
      subjectLabels: e.subjectLabels ?? null,
      maxScore: e.maxScore ?? null,
      targetBands: e.targetBands ?? null,
      gradeScale: e.gradeScale ?? null,
    }));
    return reply.send({ success: true, data: exams, version: DATA.version, label: DATA.label });
  });

  // GET /api/curriculum/exams/:code
  app.get('/api/curriculum/exams/:code', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const { code } = request.params as { code: string };
    const exam = DATA.exams[code.toUpperCase()];
    if (!exam) return reply.status(404).send({ success: false, error: 'Exam not found' });
    return reply.send({
      success: true,
      data: {
        ...exam,
        // UTME geometry fields (kept explicit for existing clients).
        ...(code.toUpperCase() === 'JAMB' ? {
          englishQuestions: UTME_GEOMETRY.englishQuestions,
          questionsPerSubject: UTME_GEOMETRY.otherSubjectQuestions,
          totalQuestions: UTME_GEOMETRY.totalQuestions,
          durationMinutes: UTME_GEOMETRY.durationMinutes,
          maxScorePerSubject: UTME_GEOMETRY.maxScorePerSubject,
          maxScore: UTME_GEOMETRY.maxTotalScore,
          targetBands: JAMB_TARGET_BANDS,
          stats: statsOf('JAMB'),
        } : { stats: statsOf(code) }),
      },
    });
  });

  // GET /api/curriculum/exams/:code/subjects — only subjects with curriculum
  app.get('/api/curriculum/exams/:code/subjects', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const { code } = request.params as { code: string };
    const exam = DATA.exams[code.toUpperCase()];
    if (!exam) return reply.status(404).send({ success: false, error: 'Exam not found' });
    return reply.send({ success: true, data: exam.subjects });
  });

  // GET /api/curriculum/subjects/:subject/topics
  app.get('/api/curriculum/subjects/:subject/topics', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const exam = normalizeExam((request.query as { exam?: string }).exam);
    const subject = resolveSubjectName((request.params as { subject: string }).subject, exam);
    const data = subjectsOf(exam)[subject];
    if (!data) return reply.status(404).send({ success: false, error: 'Subject not found' });
    return reply.send({
      success: true,
      data: {
        subject,
        exam,
        stats: statsOf(exam).subjects[subject] || null,
        topics: data.topics.map((t) => ({
          name: t.name, tier: t.tier, format: t.format || 'objective',
          conceptCount: t.concepts.length,
          concepts: t.concepts,
        })),
      },
    });
  });

  // GET /api/curriculum/subjects/:subject/concepts?tier=foundation|jamb
  app.get('/api/curriculum/subjects/:subject/concepts', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const { tier, exam: examQuery } = request.query as { tier?: string; exam?: string };
    const exam = normalizeExam(examQuery);
    const subject = resolveSubjectName((request.params as { subject: string }).subject, exam);
    const data = subjectsOf(exam)[subject];
    if (!data) return reply.status(404).send({ success: false, error: 'Subject not found' });
    const concepts = data.topics.flatMap((t) => t.concepts)
      .filter((c) => !tier || c.tier === tier);
    return reply.send({ success: true, data: { subject, exam, tier: tier || 'all', count: concepts.length, concepts } });
  });

  // GET /api/curriculum/concepts/:id — one node + resolved prerequisites
  app.get('/api/curriculum/concepts/:id', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const exam = normalizeExam((request.query as { exam?: string }).exam);
    const node = nodeById(id, exam);
    if (!node) return reply.status(404).send({ success: false, error: 'Concept not found' });
    return reply.send({
      success: true,
      data: {
        ...node,
        exam,
        prerequisiteNodes: node.prerequisites.map((pid) => nodeById(pid, exam)).filter(Boolean),
        dependents: allConceptNodes(exam).filter((n) => n.prerequisites.includes(id))
          .map((n) => ({ id: n.id, name: n.name, subject: n.subject })),
      },
    });
  });

  // GET /api/curriculum/path?subjects=Mathematics,Physics — ordered path
  app.get('/api/curriculum/path', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const { subjects, exam: examQuery } = request.query as { subjects?: string; exam?: string };
    const exam = normalizeExam(examQuery);
    const list = subjects ? subjects.split(',').map((s) => s.trim()).filter(Boolean)
      : exam === 'WAEC' ? (DATA.exams.WAEC.subjects as string[]) : DATA.focusSubjects;
    const nodes = topologicalNodes(list, exam);
    return reply.send({
      success: true,
      data: {
        exam,
        subjects: list.map((x) => resolveSubjectName(x, exam)),
        count: nodes.length,
        path: nodes.map((n) => ({
          conceptId: n.id, concept: n.name, subject: n.subject, topic: n.topic,
          tier: n.tier, examWeight: n.examWeight, prerequisites: n.prerequisiteNames,
        })),
      },
    });
  });

  // POST /api/curriculum/path { records, subjects } — next concept
  app.post('/api/curriculum/path', auth, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = (request.body || {}) as { records?: PathRecord[]; subjects?: string[]; exam?: string };
    const next = serverNextConcept(body.records || [], body.subjects, body.exam);
    return reply.send({ success: true, data: next });
  });

  // GET /api/curriculum/health
  app.get('/api/curriculum/health', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      success: true,
      data: {
        status: 'ok',
        version: DATA.version,
        exams: Object.keys(DATA.exams),
        supportedExams: Object.values(DATA.exams).filter((e) => e.supported).map((e) => e.code),
        conceptCount: statsOf('JAMB').total,
        waecConceptCount: statsOf('WAEC').total,
        focusConceptCount: statsOf('JAMB').focusTotal,
      },
    });
  });
}
