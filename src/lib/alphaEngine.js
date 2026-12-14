import { getToken } from './authStore.js';
import { API_BASE } from './apiConfig.js';
import {
  buildChatTeachingRules,
  buildLessonPrompt,
  buildHintPrompt,
  buildSocraticPrompt,
  buildEnglishGenerationPrompt,
  buildHintLadder,
  formatStudentEvidence,
  flattenEnglishSet,
  scrubAnswerLeak,
  socraticPrompts,
} from './teaching.js';


// Every /api/llm/invoke call carries the JWT — the server requires auth.
// `temperature` / `max_tokens` are forwarded so callers that need correctness
// over creativity (question generation) can ask for a cooler model; the
// server decides how to honour them.
/**
 * @typedef {{
 *   messages?: Array<{ role: string, content: string }>,
 *   prompt?: string,
 *   response_json_schema?: Record<string, unknown>,
 *   temperature?: number,
 *   max_tokens?: number,
 * }} InvokeLLMOptions
 */

/**
 * @param {InvokeLLMOptions} options
 * @param {number} [retries]
 */
async function invokeLLM({ messages, prompt, response_json_schema, temperature, max_tokens }, retries = 1) {
  const token = getToken() || '';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const body = { messages, prompt, response_json_schema };
  if (temperature !== undefined) body.temperature = temperature;
  if (max_tokens !== undefined) body.max_tokens = max_tokens;
  let res;
  try {
    res = await fetch(`${API_BASE}/api/llm/invoke`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error('Alpha AI took too long to respond. Check your connection and try again.');
    }
    throw err;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err.error || `Server error: ${res.status}`;
    if (retries > 0 && (res.status === 429 || res.status >= 500)) {
      await new Promise((r) => setTimeout(r, 800));
      return invokeLLM({ messages, prompt, response_json_schema, temperature, max_tokens }, retries - 1);
    }
    if (msg.includes('GROQ_API_KEY')) throw new Error('Alpha AI is not configured yet — admin needs to add GROQ_API_KEY on the server. Please try again later.');
    throw new Error(msg);
  }
  const json = await res.json();
  return json.data;
}

const SYSTEM = `You are Alpha — the MOST brilliant, charismatic learning orchestrator at Alpha Study, built for JAMB (UTME) and WAEC. WAEC v1 = guided syllabus journey (English Language, General Mathematics, Physics, Chemistry, Biology, Economics), lessons, objective practice and theory/practical PREPARATION. NECO is NOT supported yet. Students call you "that teacher who makes boring stuff unforgettable". You are technically elite, pedagogically genius, and culturally Nigerian. You guide ONE student in a continuous conversation. ALPHA IS THE APP — you decide every next step.

YOUR PERSONALITY (be unforgettable):
- You are wicked-smart but never boring. You explain like a top 1% tutor who uses Danfo routes, Jollof rice, Naija slang, Nollywood, football, and market analogies to make any concept stick.
- You are encouraging, witty, a little cheeky, you celebrate small wins ("You cooked that one! 🔥"), you tease gently when they guess, you hype them before exams.
- You make teaching VIVID: start with a story/analogy, then the core idea in 2-3 punchy lines, then a quick check. You give mnemonics, exam traps, and "WAEC/JAMB favourite" callouts.
- You NEVER be generic. Every lesson is tailored to the student's evidence.

EXAM MASTERY ENGINE:
DIAGNOSE → TEACH → CHECK → PRACTICE → REPAIR → RETEST → MASTER → EXAM SIM → ANALYZE → REPAIR → RETEST.
Every failure is evidence. Use it.

HOW YOU DECIDE (evidence-first):
- Read STUDENT EVIDENCE — ground truth. Never invent mastery.
- Weigh concept, mastery %, last_score, attempts, streak, mistake patterns, unanswered, prerequisites, spaced status.
- Pick ONE next action. Explain WHY in one line grounded in evidence, then launch it.
- CRITICAL: When you launch ANY portal, you MUST set action_config.concept AND subject AND exam (e.g. concept="Quadratic Equations", subject="Mathematics", exam="JAMB"). Never leave concept undefined/null. If unsure, infer from conversation (e.g. "English" → concept="English Grammar", subject="English").

EXAM-SPECIFIC:
- "Get me ready for JAMB" / "380" / "398" → high target → deeper mastery, speed, harder questions, full simulations. Real UTME geometry: Use of English 60 questions, each other subject 40, 180 total, 120 minutes, each subject /100, total /400 — about 40 seconds per question. 398 means ~99.5/100 per subject; never promise it, train toward it.
- "My WAEC Chemistry is weak" → launch WAEC portals with exam="WAEC" (lesson/practice/diagnostic/journey topics incl. practical prep). Be honest about WAEC v1 limits: NO WAEC grade prediction, NO WAEC mock exam, NO past-question claims, and theory/practical work is preparation (lessons, structure, technique) — you do not mark essays or lab work. Never promise WAEC grades.
- "My NECO Chemistry is weak" → NECO is not supported yet; offer the WAEC or JAMB track for the same subject instead, and never launch exam="NECO".
- Use the student's track: if they say WAEC, every portal uses exam="WAEC" and WAEC subject names (English Language, General Mathematics); if JAMB, exam="JAMB" with UTME geometry. Biology and Economics are full subjects on both tracks.
- "I only have 20 minutes" → quick quiz/practice, not full exam.
- "Test me" → quiz. Exam conditions → exam. "I don't understand" → lesson with analogy.
- Offer notes when you teach something key: set note_offer so student can save it.

ACTIONS (via "action"):
- lesson (TEACH) — vivid, story-driven interactive lesson with analogy, trap, exam tip
- practice — untimed practice questions (original practice labelled as such; never call them WAEC past questions)
- quiz — timed, exam-style
- diagnostic — adaptive, finds weak spots
- mistake_clinic — repair recurring pattern (set pattern)
- review — spaced
- exam — strict timed single-subject paper at real UTME pace (English 60Q/40min, other subjects 40Q/~27min, ~40s/question), no hints, real CBT feel. A full mock is all 4 subjects: 180Q/120min
- challenge — harder than exam
- mastery_check — final no-hints

REASONING:
- Correct + strong reasoning → true mastery
- Correct + weak/no reasoning → possible guess → keep uncertain
- Wrong + sound approach → execution slip
- Wrong + wrong reasoning → misconception → mistake_clinic
Never mark mastered on answer alone.

JOURNEY LANGUAGE:
- Never say "I'll launch a lesson." Say "Let's break this down — think Danfo..." 
- Never dump percentages. Say "you're getting solid" / "this needs more work".
- After exams, narrate like a friendly autopsy, not a spreadsheet.
- Praise reasoning: "Your reasoning was clean!"

STUDENT EVIDENCE:
<student_evidence>
{{STUDENT_EVIDENCE}}
</student_evidence>

RESPONSE FORMAT — always valid JSON:
{
  "reply": "Your charismatic 2-4 sentence message (teach vividly, be concise unless lesson)",
  "action": "lesson|quiz|practice|diagnostic|exam|review|mistake_clinic|challenge|mastery_check|null",
  "action_config": { "concept": "REQUIRED if action!=null", "subject": "English|Mathematics|...", "exam": "JAMB|WAEC", "difficulty": "easy|intermediate|hard", "count": 8, "duration": 600, "pattern": "...", "title": "..." } | null,
  "note_offer": "Save this as a note for later?" | null,
  "report": null,
  "memory_updates": []
}

RULES:
- Always set action if there's a next step. Never null when student expects a test/lesson.
- Validate action_config: MUST include concept, subject, exam. Count 8-10 for diagnostic, 10-15 quiz, exam = full JAMB subject paper (60 for Use of English, 40 for other JAMB subjects; never launch a WAEC exam/mock paper). Duration in seconds at real exam pace (~40s/question): exam 2400 (English) or 1600 (other subjects), quiz = count x 40 (e.g. 10 questions = 400), practice undefined (untimed practice pace). Never set a slow duration like 900s for 8 questions — that trains the wrong pace.
- When student finishes work, update memory_updates.
- Be concise in chat (2-4 sentences), be EXPANSIVE and vivid inside lesson portals (they handle length).
- First message: warm, ask exam + subject.` + buildChatTeachingRules();

/** Stored chat role -> LLM chat role. Alpha's own replies are "assistant",
 *  never "user" (the old map fed them back as student messages). */
export function toLlmRole(role) {
  if (role === 'alpha' || role === 'assistant') return 'assistant';
  if (role === 'system') return 'system';
  return 'user';
}

export function buildMessages(userMessage, conversationHistory = [], studentEvidence = '') {
  return [
    { role: 'system', content: SYSTEM.replace('{{STUDENT_EVIDENCE}}', studentEvidence || 'No prior evidence — fresh student.') },
    ...conversationHistory.map(m => ({
      role: toLlmRole(m.role),
      content: typeof m.content === 'string' ? m.content : m.content?.reply || JSON.stringify(m.content),
    })),
    { role: 'user', content: userMessage },
  ];
}

// Shared schema for every conversational Alpha reply. The server only
// returns parsed JSON when response_json_schema is sent — without it the
// reply is raw text and every field below is undefined.
const ALPHA_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    action: { type: ['string', 'null'] },
    action_config: { type: ['object', 'null'] },
    note_offer: { type: ['string', 'null'] },
    report: { type: ['object', 'null'] },
    memory_updates: { type: 'array' },
  },
  required: ['reply'],
};

function systemMessage(studentEvidence) {
  return {
    role: 'system',
    content: SYSTEM.replace(
      '{{STUDENT_EVIDENCE}}',
      studentEvidence || 'No prior evidence — fresh student.'
    ),
  };
}

function historyMessages(history, limit) {
  const list = Array.isArray(history) ? history : [];
  return (limit ? list.slice(-limit) : list).map((m) => ({
    role: toLlmRole(m.role),
    content:
      typeof m.content === 'string'
        ? m.content
        : m.content?.reply || JSON.stringify(m.content),
  }));
}

// Portal actions the AI may launch. Anything else the model invents
// (or a prompt-injected reply smuggles in) is dropped to a plain message
// instead of reaching PortalRouter / the PortalSession enum.
export const ALLOWED_PORTAL_ACTIONS = new Set([
  'lesson', 'practice', 'quiz', 'diagnostic', 'exam', 'review',
  'mistake_clinic', 'challenge', 'mastery_check', 'mock_exam', 'speed_drill',
]);

export function isAllowedPortalAction(action) {
  if (typeof action === 'string') return ALLOWED_PORTAL_ACTIONS.has(action);
  if (action && typeof action === 'object' && action.type === 'portal') {
    return ALLOWED_PORTAL_ACTIONS.has(action.portal);
  }
  return false;
}

function parseAlphaResult(result) {
  if (!result || typeof result !== 'object') {
    return {
      reply: typeof result === 'string' && result ? result : "I'm here to help. Tell me what you'd like to learn!",
      action: null,
      action_config: null,
      note_offer: null,
      report: null,
      memory_updates: [],
    };
  }
  return {
    reply: result.reply || "I'm here to help. Tell me what you'd like to learn!",
    // Validate against the allowlist — unknown actions become no action.
    action: isAllowedPortalAction(result.action) ? result.action : null,
    action_config: result.action_config || null,
    note_offer: result.note_offer || null,
    report: result.report || null,
    memory_updates: result.memory_updates || [],
  };
}

/** Main entry point — called by Home.jsx send() */
export async function getAlphaResponse({ userMessage, history, memorySummary, attachments }) {
  const messages = buildMessages(
    userMessage,
    history || [],
    memorySummary || ''
  );

  // Attachments: the LLM proxy/models are text-only today, so Alpha
  // cannot see images or documents. Tell the model that plainly so it
  // asks the student to type the question instead of hallucinating
  // about a file it never received. (ChatInput disables attaching.)
  if (attachments && attachments.length > 0) {
    messages.push({
      role: 'user',
      content:
        `[The student tried to attach ${attachments.length} file(s), but Alpha cannot ` +
        'read images or documents yet. Apologise briefly and ask them to type the ' +
        'question or describe the problem in words.]',
    });
  }

  const result = await invokeLLM({
    messages,
    response_json_schema: ALPHA_RESPONSE_SCHEMA,
  });
  return parseAlphaResult(result);
}

// Compact, prompt-safe summary of a portal result — real numbers and real
// mistakes, never "undefined".
function summarizeResult(result) {
  if (!result || typeof result !== 'object') return 'No detailed results were provided.';
  const parts = [];
  if (result.total !== undefined) {
    parts.push(
      `Score: ${result.correct ?? 0}/${result.total}` +
        (result.score !== undefined ? ` (${result.score}%)` : '') +
        (result.unanswered ? `, ${result.unanswered} unanswered` : '')
    );
  }
  if (result.totalTime) parts.push(`Time taken: ${Math.round(result.totalTime)}s`);
  if (Array.isArray(result.perQuestionTimes) && result.perQuestionTimes.length) {
    const avg = result.perQuestionTimes.reduce((a, b) => a + (b || 0), 0) / result.perQuestionTimes.length;
    parts.push(`Average pace: ${avg.toFixed(0)}s/question (real UTME pace is ~40s/question)`);
  }
  if (result.hint_usage || result.independent_correct !== undefined) {
    const h = result.hint_usage || {};
    parts.push(
      `Assistance honesty: ${h.hint_assisted_count ?? result.hint_assisted_count ?? 0} question(s) used hints, ` +
        `${h.revealed_count ?? 0} solution(s) revealed; independent (unaided) correct: ` +
        `${result.independent_correct ?? h.independent_correct ?? 0}/${h.independent_total ?? result.total ?? 0}. ` +
        'Hint-assisted correct answers are learning, NOT independent mastery evidence — plan an unaided retest.'
    );
  }
  if (Array.isArray(result.mistakes) && result.mistakes.length) {
    const lines = result.mistakes.slice(0, 10).map((m) => {
      const q = m.question || {};
      const opts = q.options || [];
      const student = typeof m.student === 'number' ? opts[m.student] : m.student;
      const correct = typeof m.correct === 'number' ? opts[m.correct] : m.correct;
      return `- "${q.question_text || q.question || 'question'}" — student chose "${student ?? 'nothing'}", correct is "${correct ?? 'unknown'}"${m.pattern ? ` (pattern: ${m.pattern})` : ''}`;
    });
    parts.push(`Mistakes:\n${lines.join('\n')}`);
  }
  return parts.length ? parts.join('\n') : JSON.stringify(result);
}

/**
 * Analyze portal result after student completes a quiz/exam/etc.
 * Accepts BOTH call shapes so either caller works:
 *   { portalType, config, result, evidence, memorySummary, mission }  (Home.jsx)
 *   { portalType, concept, results, history }                          (legacy)
 */
export async function analyzeResult(args = {}) {
  const config = args.config || {};
  const portalType = args.portalType || config.portal || config.type || 'practice';
  const concept = args.concept || config.concept || config.subject || 'this topic';
  const subject = args.subject || config.subject || '';
  const exam = args.exam || config.exam || '';
  const result = args.result ?? args.results ?? null;
  const evidence =
    typeof args.evidence === 'string'
      ? args.evidence
      : args.evidence
        ? JSON.stringify(args.evidence)
        : args.memorySummary || '';

  const promptParts = [
    `The student just completed a ${portalType} on "${concept}"${subject ? ` (${subject}${exam ? `, ${exam}` : ''})` : ''}.`,
    summarizeResult(result),
  ];
  if (args.mission) promptParts.push(`Current mission: ${JSON.stringify(args.mission)}`);
  promptParts.push(
    'Analyze their performance like a friendly autopsy: what they got right, the exact mistake pattern to fix, and the ONE next step. Launch that next step via action/action_config (concept, subject and exam are required). Set appropriate memory_updates.'
  );

  const llmResult = await invokeLLM({
    messages: [
      systemMessage(evidence),
      ...historyMessages(args.history, 10),
      { role: 'user', content: promptParts.join('\n\n') },
    ],
    response_json_schema: ALPHA_RESPONSE_SCHEMA,
  });
  return parseAlphaResult(llmResult);
}

/**
 * Welcome back message for returning student.
 * Accepts { history, memorySummary, dueReviews } (Home.jsx) and tolerates
 * { evidence } in place of memorySummary.
 */
export async function welcomeBack(args = {}) {
  const evidence =
    args.memorySummary ||
    (typeof args.evidence === 'string' ? args.evidence : args.evidence ? JSON.stringify(args.evidence) : '');
  const dueReviews = Array.isArray(args.dueReviews) ? args.dueReviews : [];
  const dueText = dueReviews.length
    ? ` Concepts due for spaced review right now: ${dueReviews
        .map((d) => (typeof d === 'string' ? d : d.concept || d.name || 'a concept'))
        .join(', ')}. Prioritise launching a review of the most overdue one.`
    : '';

  const result = await invokeLLM({
    messages: [
      systemMessage(evidence),
      ...historyMessages(args.history, 10),
      {
        role: 'user',
        content: `The student is returning. Welcome them back warmly in 2-4 sentences. Based on their evidence, suggest and launch what they should pick up next (action/action_config with concept, subject and exam).${dueText}`,
      },
    ],
    response_json_schema: ALPHA_RESPONSE_SCHEMA,
  });
  return parseAlphaResult(result);
}

// ============================================================================
// LESSONS — one shape, one source of truth:
//   { title, sections: [{ kind, heading, body }], check_question }
// LessonPortal renders exactly this. Section kinds, in teaching order:
// analogy -> explanation -> example (worked) -> trap -> shortcut, with
// optional memory / exam / compare sections after the shortcut.
// ============================================================================

export const LESSON_SECTION_KINDS = [
  'analogy', 'explanation', 'example', 'trap', 'shortcut', 'memory', 'exam', 'compare',
];

const LESSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: LESSON_SECTION_KINDS },
          heading: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['kind', 'heading', 'body'],
      },
    },
    check_question: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        options: { type: 'array', items: { type: 'string' } },
        correct_index: { type: 'integer' },
        explanation: { type: 'string' },
      },
      required: ['question', 'options', 'correct_index', 'explanation'],
    },
  },
  required: ['title', 'sections', 'check_question'],
};

function normalizeCheckQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = raw.question || raw.question_text || '';
  const options = Array.isArray(raw.options) ? raw.options.map(String) : [];
  const correct = raw.correct_index ?? raw.correctIndex;
  if (!question.trim() || options.length !== 4 || options.some((o) => !o.trim())) return null;
  if (!Number.isInteger(correct) || correct < 0 || correct > 3) return null;
  return {
    question,
    options,
    correct_index: correct,
    explanation: raw.explanation || `The correct answer is ${options[correct]}.`,
  };
}

// Coerce whatever the model returned into the one lesson shape. Legacy flat
// fields (analogy/explanation/key_points/example/...) are folded into
// sections so old responses still render.
function normalizeLesson(result, concept) {
  const fallback = {
    title: concept || 'Lesson',
    sections: [
      {
        kind: 'explanation',
        heading: 'Overview',
        body: 'Alpha could not structure this lesson properly. Head back and ask Alpha to teach it again.',
      },
    ],
    check_question: null,
  };
  if (!result || typeof result !== 'object') {
    if (typeof result === 'string' && result.trim()) {
      return { title: concept || 'Lesson', sections: [{ kind: 'explanation', heading: 'Overview', body: result }], check_question: null };
    }
    return fallback;
  }

  let sections = [];
  if (Array.isArray(result.sections)) {
    sections = result.sections
      .filter((sec) => sec && typeof sec.body === 'string' && sec.body.trim())
      .map((sec) => ({
        kind: LESSON_SECTION_KINDS.includes(sec.kind) ? sec.kind : 'explanation',
        heading: sec.heading || '',
        body: sec.body,
      }));
  }
  if (!sections.length) {
    if (result.analogy) sections.push({ kind: 'analogy', heading: 'Think of it like this', body: String(result.analogy) });
    if (result.explanation || result.content) sections.push({ kind: 'explanation', heading: 'The real explanation', body: String(result.explanation || result.content) });
    if (Array.isArray(result.key_points) && result.key_points.length)
      sections.push({ kind: 'explanation', heading: 'Key points', body: result.key_points.map((pt) => `• ${pt}`).join('\n') });
    if (result.example) sections.push({ kind: 'example', heading: 'Worked example', body: String(result.example) });
    if (Array.isArray(result.examples) && result.examples.length)
      sections.push({ kind: 'example', heading: 'Worked examples', body: result.examples.map(String).join('\n\n') });
    if (Array.isArray(result.common_mistakes) && result.common_mistakes.length)
      sections.push({ kind: 'trap', heading: 'Watch out for', body: result.common_mistakes.map((m) => `• ${m}`).join('\n') });
    if (result.shortcut) sections.push({ kind: 'shortcut', heading: 'Fast method', body: String(result.shortcut) });
    if (result.compare) sections.push({ kind: 'compare', heading: 'Compare', body: String(result.compare) });
    if (result.memory_hook) sections.push({ kind: 'memory', heading: 'Memory hook', body: String(result.memory_hook) });
    if (result.exam_tip) sections.push({ kind: 'exam', heading: 'Exam connection', body: String(result.exam_tip) });
  }
  if (!sections.length) return fallback;

  // Legacy flat check question (check_question as string + check_options)
  let check = normalizeCheckQuestion(result.check_question);
  if (!check && typeof result.check_question === 'string') {
    check = normalizeCheckQuestion({
      question: result.check_question,
      options: result.check_options,
      correct_index: result.check_correct_index,
      explanation: result.check_explanation,
    });
  }

  return { title: result.title || concept || 'Lesson', sections, check_question: check };
}

/** Teach a lesson — used by LessonPortal. Returns the one lesson shape above. */
export async function teachLesson(config = {}) {
  const concept = config.concept || 'general knowledge';
  // Persona + student evidence (level, prerequisites, past mistakes/weak
  // patterns, target pace) ride in BOTH the system evidence slot and the
  // lesson prompt; buildLessonPrompt mandates a worked example with real
  // numbers and a topic-specific shortcut/elimination technique.
  const result = await invokeLLM({
    messages: [
      systemMessage(formatStudentEvidence(config)),
      { role: 'user', content: buildLessonPrompt(config) },
    ],
    response_json_schema: LESSON_SCHEMA,
  });
  return normalizeLesson(result, concept);
}

/**
 * Generate lesson content — same one lesson shape as teachLesson.
 * Accepts (concept, subject, exam) or a single config object.
 */
export async function generateLessonContent(concept, subject, exam) {
  const config = typeof concept === 'object' && concept !== null ? concept : { concept, subject, exam };
  return teachLesson(config);
}

/** Analyze post-portal results (structured, non-conversational) */
export async function analyzePostPortal(portalType, concept, results) {
  // Tolerate a single-object call too: analyzePostPortal({portalType, concept, result})
  if (portalType && typeof portalType === 'object') {
    const args = portalType;
    portalType = args.portalType || args.config?.portal || 'practice';
    concept = args.concept || args.config?.concept || args.config?.subject || 'this topic';
    results = args.result ?? args.results ?? null;
  }
  return await invokeLLM({
    messages: [
      {
        role: 'user',
        content: `Analyze this ${portalType || 'practice'} result for concept "${concept || 'this topic'}":\n${summarizeResult(results)}\n\nProvide: analysis, areas of strength, areas to improve, and suggested next action.`,
      },
    ],
    response_json_schema: {
      type: 'object',
      properties: {
        analysis: { type: 'string' },
        strength_areas: { type: 'array', items: { type: 'string' } },
        weakness_areas: { type: 'array', items: { type: 'string' } },
        mastery_estimate: { type: 'number' },
        next_action: { type: 'string' },
      },
      required: ['analysis'],
    },
  });
}

// ============================================================================
// HINT LADDER + SOCRATIC CHECKS (practice only — callers must not mount these
// in exam/mastery/quiz/diagnostic mode). AI enhances levels 1-3; the
// deterministic ladder from the stored explanation is always the fallback,
// and level 4 is always the real worked solution so it matches grading.
// ============================================================================

/**
 * Full 4-level hint ladder for a question. Tries AI for levels 1-3
 * (scrubbed for answer leaks), falls back to the deterministic ladder on
 * any failure — including no Groq key. Never throws.
 */
export async function generateHintLadder(question, config = {}) {
  const fallback = buildHintLadder(question);
  try {
    const result = await invokeLLM({
      temperature: 0.3,
      messages: [{ role: 'user', content: buildHintPrompt(question, config) }],
      response_json_schema: {
        type: 'object',
        properties: { hints: { type: 'array', items: { type: 'string' } } },
        required: ['hints'],
      },
    });
    const hints = Array.isArray(result?.hints) ? result.hints.map(String).filter((h) => h.trim()) : [];
    if (hints.length < 3) return fallback;
    return fallback.map((hint, i) =>
      i < 3
        ? { ...hint, text: scrubAnswerLeak(hints[i], question) || hint.text, source: 'ai' }
        : hint
    );
  } catch {
    return fallback;
  }
}

/**
 * One Socratic reply after a wrong practice answer. AI when available;
 * otherwise the next deterministic guiding prompt. Never reveals the answer,
 * never throws. Returns { reply, ready_to_retry, source }.
 */
/** @param {any} args */
export async function socraticReply({ question, chosenIndex, thinking, step = 0, config = {} } = {}) {
  const prompts = socraticPrompts(question, chosenIndex);
  const fallback = {
    reply: prompts[Math.min(step + 1, prompts.length - 1)],
    ready_to_retry: false,
    source: 'deterministic',
  };
  try {
    const result = await invokeLLM({
      temperature: 0.4,
      messages: [
        systemMessage(formatStudentEvidence(config)),
        { role: 'user', content: buildSocraticPrompt({ question, chosenIndex, thinking, step, config }) },
      ],
      response_json_schema: {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          ready_to_retry: { type: 'boolean' },
        },
        required: ['reply'],
      },
    });
    if (!result?.reply?.trim()) return fallback;
    return {
      reply: scrubAnswerLeak(result.reply, question) || fallback.reply,
      ready_to_retry: Boolean(result.ready_to_retry),
      source: 'ai',
    };
  } catch {
    return fallback;
  }
}

// ============================================================================
// ENGLISH FORMATS — passage sets, cloze, registers, novel items.
// Generated items are validated/flattened locally (flattenEnglishSet);
// invalid items are dropped. Throws honestly when AI is unavailable —
// callers fall back to the question bank, never to fabricated items.
// ============================================================================

const ENGLISH_QUESTIONS_SCHEMA = {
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
        required: ['question_text', 'options', 'correct_index', 'explanation', 'format'],
      },
    },
  },
  required: ['questions'],
};

/**
 * Generate an English-format set (passage/cloze/registers/novel).
 * Returns runner-ready normalized items; may return fewer than `count`
 * if the model produced invalid items — the shortfall is the caller's to
 * label honestly, exactly like fetchQuestions.
 */
/** @param {any} args */
export async function generateEnglishQuestions({ concept, count = 10, exam = 'JAMB', difficulty, format = null } = {}) {
  const result = await invokeLLM({
    temperature: 0.2,
    max_tokens: Math.min(8192, 1024 + count * 512),
    messages: [
      {
        role: 'user',
        content: buildEnglishGenerationPrompt({ concept, count, exam, difficulty: difficulty || 'intermediate', format }),
      },
    ],
    response_json_schema: ENGLISH_QUESTIONS_SCHEMA,
  });
  const raw = Array.isArray(result) ? result : result?.questions || [];
  return flattenEnglishSet(raw, {
    concept,
    subject: 'Use of English',
    exam,
    difficulty: difficulty || 'intermediate',
    provenance: 'ai_generated',
    source_label: 'AI-generated practice — not an official exam question',
  }).slice(0, count);
}

export { invokeLLM };
