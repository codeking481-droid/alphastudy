import { getToken } from './authStore';
import { API_BASE } from './apiConfig.js';
import { selectSeedQuestions } from './seedBank/index.js';
import { normalizeEnglishFields, ENGLISH_FORMAT_GUIDE, MATH_NOTATION_RULE } from './teaching';

function safeToken() {
  try { return getToken() || ''; } catch { return ''; }
}

async function invokeLLM(opts) {
  const token = safeToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const body = {
    messages: opts.messages,
    prompt: opts.prompt,
    response_json_schema: opts.response_json_schema,
  };
  if (opts.temperature !== undefined) body.temperature = opts.temperature;
  if (opts.max_tokens !== undefined) body.max_tokens = opts.max_tokens;
  const res = await fetch(`${API_BASE}/api/llm/invoke`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Server error: ${res.status}`);
  }
  const json = await res.json();
  return json.data;
}

function authHeaders() {
  const token = safeToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Proper Fisher-Yates shuffle (the old sort-based shuffle was biased). */
export function shuffleQuestions(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Normalized question text, for dedup and seen-question exclusion. */
export function normalizeQuestionText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractOptions(q) {
  if (Array.isArray(q.options)) return q.options;
  if (Array.isArray(q.choices)) return q.choices;
  if (q.options && typeof q.options === 'object') {
    const o = q.options;
    return [o.a ?? o.A, o.b ?? o.B, o.c ?? o.C, o.d ?? o.D];
  }
  return [q.option_a, q.option_b, q.option_c, q.option_d];
}

function extractCorrectIndex(q, options) {
  // Index fields: a number, or a numeric string, is an index.
  const indexRaw = q.correct_index ?? q.correctIndex ?? q.answer_index ?? q.answerIndex;
  if (typeof indexRaw === 'number' && Number.isInteger(indexRaw)) return indexRaw;
  if (typeof indexRaw === 'string' && /^[0-3]$/.test(indexRaw.trim())) {
    return parseInt(indexRaw.trim(), 10);
  }
  // Answer fields: a letter ("B"), an index number, or the option text itself.
  const raw = q.correct_option ?? q.correctOption ?? q.answer ?? q.correctAnswer ?? q.correct_answer;
  if (typeof raw === 'number' && Number.isInteger(raw)) return raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (/^[a-dA-D]$/.test(t)) return t.toUpperCase().charCodeAt(0) - 65;
    const idx = options.findIndex(
      (o) => normalizeQuestionText(o) === normalizeQuestionText(t)
    );
    if (idx !== -1) return idx;
    if (/^[0-3]$/.test(t)) return parseInt(t, 10);
  }
  return null;
}

/**
 * Validate + normalize one question from any source (ALOC, local DB, AI).
 * Returns null for anything unusable: empty text, not exactly 4 non-empty
 * distinct options, or a correct index outside 0-3. A missing explanation
 * is defaulted, never left blank. Letter answers ("B") and options-as-object
 * ({a,b,c,d}) are handled instead of silently defaulting to option A.
 */
export function validateQuestion(q, fallback = {}) {
  if (!q || typeof q !== 'object') return null;
  const question_text = String(q.question_text || q.question || q.text || '').trim();
  if (!question_text) return null;
  const rawOptions = extractOptions(q);
  if (!Array.isArray(rawOptions) || rawOptions.length !== 4) return null;
  const options = rawOptions.map((o) => String(o ?? '').trim());
  if (options.some((o) => !o)) return null;
  // Distinctness keeps symbols: "x > 5" vs "x < 5" and "3" vs "-3" differ.
  const optionKey = (o) => o.toLowerCase().replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  if (new Set(options.map(optionKey)).size !== 4) return null;
  const correct_index = extractCorrectIndex(q, options);
  if (correct_index === null || correct_index < 0 || correct_index > 3) return null;
  return {
    ...(q.id !== undefined ? { id: q.id } : {}),
    question_text,
    options,
    correct_index,
    explanation:
      String(q.explanation || q.solution || '').trim() ||
      `The correct answer is ${String.fromCharCode(65 + correct_index)}. ${options[correct_index]}`,
    concept: q.concept || fallback.concept,
    subject: q.subject || fallback.subject || 'General',
    exam: q.exam || q.examType || fallback.exam || 'JAMB',
    difficulty: q.difficulty || fallback.difficulty || 'intermediate',
    provenance: q.provenance || fallback.provenance || 'practice',
    source_label: q.source_label || fallback.source_label || '',
    ...(q.topic ? { topic: q.topic } : {}),
    ...(q.curriculum_concept ? { curriculum_concept: q.curriculum_concept } : {}),
    ...(q.curriculum_topic ? { curriculum_topic: q.curriculum_topic } : {}),
    // NOTE: internal seed-bank `verify` blocks are deliberately NOT copied
    // here — they encode the answer key and must never reach the student.
    ...(q.year !== undefined ? { year: q.year } : {}),
    ...(Array.isArray(q.hints) && q.hints.length ? { hints: q.hints.map(String) } : {}),
    // English formats ride alongside the MCQ so the runner can render the
    // shared passage / cloze gaps / novel / register context.
    ...normalizeEnglishFields(q),
  };
}

/** Validate a list and drop duplicates (by normalized text), keeping order. */
export function dedupQuestions(list, fallback = {}) {
  const seen = new Set();
  const out = [];
  for (const raw of list || []) {
    const q = validateQuestion(raw, fallback);
    if (!q) continue;
    const key = normalizeQuestionText(q.question_text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

// Seen/exclude list: ids (string/number), question texts, or question objects.
function buildExcludeSets(exclude) {
  const ids = new Set();
  const texts = new Set();
  for (const item of exclude || []) {
    if (item === null || item === undefined) continue;
    if (typeof item === 'object') {
      if (item.id !== undefined) ids.add(String(item.id));
      const t = item.question_text || item.question || item.text;
      if (t) texts.add(normalizeQuestionText(t));
    } else if (typeof item === 'number') {
      ids.add(String(item));
    } else {
      const s = String(item).trim();
      if (!s) continue;
      ids.add(s);
      texts.add(normalizeQuestionText(s));
    }
  }
  return { ids, texts };
}

function isExcluded(q, sets) {
  if (q.id !== undefined && sets.ids.has(String(q.id))) return true;
  return sets.texts.has(normalizeQuestionText(q.question_text));
}

const ALOC_SLUG_TO_APP_SUBJECT = {
  mathematics: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  english: 'Use of English',
  biology: 'Biology',
  economics: 'Economics',
  government: 'Government',
  literature: 'Literature in English',
};

function normalizeAlocQuestions(raw, fallback = {}) {
  const list = raw?.data || raw?.questions || raw || [];
  if (!Array.isArray(list)) return [];
  return dedupQuestions(
    list.map((q) => ({
      ...q,
      // Station v1 slugs ('chemistry', 'english') -> app subject names.
      subject:
        ALOC_SLUG_TO_APP_SUBJECT[String(q.subject || '').toLowerCase()] ||
        q.subject ||
        fallback.subject,
      provenance: 'aloc_sourced',
      source_label:
        q.source_label ||
        `${String(q.examType || fallback.exam || 'JAMB').toUpperCase()}${q.year ? ` ${q.year}` : ''} past question (ALOC)`,
    })),
    fallback
  );
}

const QUESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question_text: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correct_index: { type: 'integer' },
          explanation: { type: 'string' },
          format: { type: 'string', enum: ['standard', 'passage', 'cloze', 'novel', 'registers'] },
          passage_id: { type: 'string' },
          passage_title: { type: 'string' },
          passage_text: { type: 'string' },
          cloze_text: { type: 'string' },
          gap_number: { type: 'integer' },
          register: { type: 'string' },
          novel_title: { type: 'string' },
          novel_author: { type: 'string' },
          context: { type: 'string' },
        },
        required: ['question_text', 'options', 'correct_index', 'explanation'],
      },
    },
  },
  required: ['questions'],
};

const AI_BATCH_SIZE = 20; // larger single generations truncate at max_tokens

/**
 * Strict validation for AI-generated questions, beyond validateQuestion:
 * a real worked explanation is required (not the defaulted one-liner), and
 * the question must not leak its own answer ("the answer is B" in the stem).
 * Anything failing is rejected, never repaired by guessing.
 */
export function validateAiQuestions(rawList, fallback = {}) {
  const out = [];
  const seen = new Set();
  for (const raw of rawList || []) {
    const explanation = String(raw?.explanation || raw?.solution || '').trim();
    if (explanation.length < 40) continue;
    const q = validateQuestion(raw, {
      ...fallback,
      provenance: 'ai_generated',
      source_label: 'AI-generated practice — not an official exam question',
    });
    if (!q) continue;
    if (/correct answer is|answer:\s*[a-d]\b/i.test(q.question_text)) continue;
    const key = normalizeQuestionText(q.question_text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

/**
 * Second-pass solve check: keep only questions where an independent solver
 * (which never sees the generator's key) agrees with the generator's key.
 * Missing/invalid verdicts reject the question — unverified AI questions are
 * never served or stored.
 */
export function applySolverVerdicts(questions, verdicts) {
  const byIndex = new Map();
  for (const v of verdicts || []) {
    if (v && Number.isInteger(v.index) && Number.isInteger(v.correct_index)) {
      byIndex.set(v.index, v.correct_index);
    }
  }
  return (questions || []).filter((q, i) => byIndex.get(i) === q.correct_index);
}

const SOLVER_SCHEMA = {
  type: 'object',
  properties: {
    answers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer' },
          correct_index: { type: 'integer' },
        },
        required: ['index', 'correct_index'],
      },
    },
  },
  required: ['answers'],
};

/** Independent solve pass at temperature 0; keys are withheld from the solver. */
async function solveCheckBatch(questions) {
  if (!questions.length) return [];
  const listing = questions
    .map(
      (q, i) =>
        `${i}. ${q.question_text}\n${q.options.map((o, j) => `   ${j}: ${o}`).join('\n')}`
    )
    .join('\n\n');
  const result = await invokeLLM({
    temperature: 0,
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `Solve each multiple-choice question independently and carefully. Work out the answer yourself; do not guess. If a question is ambiguous or has no correct option, use correct_index -1 for it.

${listing}

Return JSON: { "answers": [ { "index": 0, "correct_index": 0 }, ... ] } with one entry per question, in order.`,
      },
    ],
    response_json_schema: SOLVER_SCHEMA,
  });
  const verdicts = Array.isArray(result) ? result : result?.answers;
  if (!Array.isArray(verdicts)) return []; // unparseable solver output: reject all
  return applySolverVerdicts(questions, verdicts);
}

async function generateBatch({ concept, difficulty, count, exam, subject, avoidTexts }) {
  const diff = difficulty || 'intermediate';
  const avoid = (avoidTexts || []).slice(0, 30);
  const result = await invokeLLM({
    // Low temperature: question correctness matters more than creativity.
    temperature: 0.2,
    max_tokens: Math.min(8192, 512 + count * 384),
    messages: [
      {
        role: 'user',
        content: `Generate exactly ${count} original MCQ practice questions on "${concept || subject || 'the JAMB syllabus'}"${subject ? ` in ${subject}` : ''}${exam ? ` for ${exam}` : ''} at ${diff} difficulty.

Rules:
- Each question: question_text, exactly 4 options, correct_index (0-3), and a worked explanation showing the steps and why the correct option wins.
- Exactly ONE option must be correct; the other three must be plausible traps a student might genuinely pick, but unambiguously wrong.
- Verify your own answer before writing it — no question whose correct answer you are unsure of.
- Vary the position of the correct option across questions; do not favour option A.
- No duplicate or near-duplicate questions.
- ${MATH_NOTATION_RULE}
${/english/i.test(subject || '') ? `- ${ENGLISH_FORMAT_GUIDE}` : ''}${avoid.length ? `\n- Do NOT repeat these already-seen questions:\n${avoid.map((t) => `  - ${t}`).join('\n')}` : ''}

Return JSON: { "questions": [ ... ] }`,
      },
    ],
    response_json_schema: QUESTIONS_SCHEMA,
  });
  const questions = Array.isArray(result) ? result : result?.questions || [];
  const candidates = validateAiQuestions(questions, {
    concept,
    subject,
    exam,
    difficulty: diff,
  });
  // Hardening: schema-valid is not enough. A second, independent solve pass
  // (temperature 0, keys withheld) must agree with every key we serve.
  // If the solver call fails, the batch is rejected rather than served
  // unverified; generateQuestions may retry, and fetchQuestions still has
  // the ALOC/local/seed tiers to fall back on.
  try {
    return await solveCheckBatch(candidates);
  } catch {
    return [];
  }
}

/**
 * AI-generated questions, validated and deduped. Large counts are generated
 * in batches so they don't truncate; a failed batch keeps whatever valid
 * questions earlier batches produced (throws only if nothing was produced).
 */
/** @param {any} args */
export async function generateQuestions({ concept, difficulty, count, exam, subject, exclude, seenQuestions }) {
  const wanted = Math.max(0, count || 0);
  if (!wanted) return [];
  const sets = buildExcludeSets(exclude || seenQuestions);
  const collected = [];
  const seenTexts = new Set();
  let lastError = null;

  const addBatch = (batch) => {
    for (const q of batch) {
      const key = normalizeQuestionText(q.question_text);
      if (seenTexts.has(key) || isExcluded(q, sets)) continue;
      seenTexts.add(key);
      collected.push(q);
    }
  };

  // One pass of batches, then one top-up pass if validation/dedup left us short.
  for (let pass = 0; pass < 2 && collected.length < wanted; pass++) {
    let remaining = wanted - collected.length;
    while (remaining > 0) {
      const batchCount = Math.min(AI_BATCH_SIZE, remaining);
      try {
        addBatch(
          await generateBatch({
            concept,
            difficulty,
            count: batchCount,
            exam,
            subject,
            avoidTexts: collected.map((q) => q.question_text).slice(-30),
          })
        );
      } catch (e) {
        lastError = e;
        break;
      }
      remaining = wanted - collected.length;
      // A batch that produced nothing new will not improve by looping.
      if (pass === 1 && remaining > 0) break;
    }
    if (lastError) break;
  }

  if (!collected.length && lastError) throw lastError;
  return collected.slice(0, wanted);
}

/**
 * Fetch questions: ALOC past questions -> local DB -> bundled seed bank of
 * ORIGINAL practice questions (offline, zero keys) -> AI generation
 * (schema-validated + second-pass solve-checked).
 *
 * Contract: resolves to an ARRAY of questions (backward compatible), with
 * honest metadata attached as `array.meta`:
 *   { requested, delivered, shortfall, complete, sources }
 * A short set is never passed off as a full one: tiers top each other up
 * until `count` is reached, and if that proves impossible `meta.shortfall`
 * is true and `meta.delivered < meta.requested`. Partial results survive a
 * later tier throwing. Use fetchQuestionsWithMeta() for { questions, ...meta }.
 *
 * `exclude` / `seenQuestions` / `seen`: ids, texts, or question objects the
 * student has already seen — filtered out of every tier.
 */
/** @param {any} args */
export async function fetchQuestions({
  concept,
  difficulty,
  count,
  exam,
  subject,
  exclude,
  seenQuestions,
  seen,
  allowAi = true,
}) {
  const requested = Math.max(0, count || 0);
  const sets = buildExcludeSets(exclude || seenQuestions || seen);
  const pool = [];
  const poolTexts = new Set();
  const sources = {};
  let lastError = null;

  const addToPool = (questions, source) => {
    for (const q of questions) {
      if (pool.length >= requested) break;
      const key = normalizeQuestionText(q.question_text);
      if (poolTexts.has(key) || isExcluded(q, sets)) continue;
      poolTexts.add(key);
      pool.push(q);
      sources[source] = (sources[source] || 0) + 1;
    }
  };

  // 1) ALOC real past questions first (ALOC_API_KEY on server).
  //    Request the full count (plus headroom for dedup/seen filtering) —
  //    the old min(count, 20) cap made a 40-question exam impossible.
  //    WAEC is excluded: ALOC WAEC coverage is unverified, credits are
  //    scarce, and WAEC v1 makes no past-question claim — WAEC practice
  //    serves local DB + original seed questions instead.
  if (pool.length < requested && exam !== 'WAEC') {
    try {
      const params = new URLSearchParams();
      if (subject) params.set('subject', subject);
      if (concept && !subject) params.set('subject', concept);
      if (exam) params.set('examType', exam);
      if (concept) {
        params.set('search', concept);
        params.set('concept', concept);
      }
      params.set('limit', String(requested + 20));
      const res = await fetch(`${API_BASE}/api/aloc/questions?${params}`, { headers: authHeaders(), signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const json = await res.json();
        addToPool(
          shuffleQuestions(normalizeAlocQuestions(json.data, { concept, subject, exam, difficulty })),
          'aloc_sourced'
        );
      }
    } catch (e) {
      lastError = e;
    }
  }

  // 2) Local curated questions (synced from ALOC or manual) — tops up tier 1.
  if (pool.length < requested) {
    try {
      const params = new URLSearchParams({
        sort: '-created_at',
        limit: String(Math.max(100, requested * 2)),
      });
      if (concept) params.set('concept', concept);
      if (subject) params.set('subject', subject);
      if (exam) params.set('exam', exam);
      const res = await fetch(`${API_BASE}/api/entities/questions/filter?${params}`, { headers: authHeaders(), signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const rows = (await res.json()).data || [];
        let qs = dedupQuestions(rows, { concept, subject, exam, difficulty, provenance: 'local_db' });
        let preferred = qs;
        if (difficulty && difficulty !== 'exam' && difficulty !== 'challenge') {
          preferred = qs.filter((q) => !q.difficulty || q.difficulty === difficulty);
        } else if (difficulty === 'challenge') {
          preferred = qs.filter((q) => ['challenge', 'advanced', 'exam'].includes(q.difficulty));
        }
        addToPool(shuffleQuestions(preferred), 'local_db');
        // Relax the difficulty filter rather than return a short set.
        if (pool.length < requested && preferred.length < qs.length) {
          addToPool(shuffleQuestions(qs), 'local_db');
        }
      }
    } catch (e) {
      lastError = e;
    }
  }

  // 3) Bundled seed bank: original authored practice, clearly labelled,
  //    available offline with no ALOC/Groq keys. Concept-filtered strictly
  //    (no off-concept filler); seen-exclusion and dedup still apply, and
  //    validateQuestion strips the internal verify/answer-key blocks.
  if (pool.length < requested) {
    const seed = selectSeedQuestions({ subject, concept, difficulty, exam });
    addToPool(shuffleQuestions(dedupQuestions(seed, { exam })), 'seed_original');
  }

  // 4) AI generation tops up whatever is still missing. If it throws, the
  //    partial pool from tiers 1-2 is returned (with shortfall flagged)
  //    instead of being discarded.
  if (pool.length < requested && allowAi) {
    try {
      const aiQs = await generateQuestions({
        concept,
        difficulty,
        count: requested - pool.length,
        exam,
        subject,
        exclude: [...pool.map((q) => q.question_text)],
      });
      addToPool(aiQs, 'ai_generated');
    } catch (e) {
      lastError = e;
    }
  }

  if (!pool.length && lastError && requested > 0) throw lastError;

  const delivered = /** @type {any} */ (shuffleQuestions(pool).slice(0, requested));
  delivered.meta = {
    requested,
    delivered: delivered.length,
    shortfall: delivered.length < requested,
    complete: delivered.length >= requested,
    sources,
  };
  return delivered;
}

/** Same as fetchQuestions, but returns { questions, requested, delivered, shortfall, complete, sources }. */
export async function fetchQuestionsWithMeta(args) {
  const questions = /** @type {any} */ (await fetchQuestions(args));
  return { questions, ...questions.meta };
}
