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


// ----------------------------------------------------------------------------
// Offline fallback lesson. When the AI response is unparsable/empty (or
// the AI is unreachable), relearn must still teach — never a dead-end
// "could not structure this lesson" card. This template is built only
// from the concept + subject, is honestly labelled an offline lesson,
// and carries fallback:true so finishing it never marks the concept
// learned (LessonPortal). Keyword snippets add real mini-content for
// common foundation concepts; everything else teaches the subject's
// method for attacking the concept, without inventing facts about it.
// ----------------------------------------------------------------------------

/** @type {Array<[RegExp, {analogy: string, method: string, trap: string, shortcut: string}]>} */
const OFFLINE_SUBJECT_METHOD = [
  [/english/i, {
    analogy: 'Think of a sentence like a Danfo: the subject is the driver, the verb is the engine, and everything else is passengers. If the driver and engine do not agree, the bus does not move.',
    method: 'Name the word class or structure being tested, find the subject and verb first, then test each option inside the sentence — the correct one keeps meaning, agreement and tense all working at once.',
    trap: 'The trap option usually sounds fine in everyday speech but breaks agreement, tense or collocation on paper. Read the full sentence with the option inserted, not the option alone.',
    shortcut: 'Kill options that break subject–verb agreement or tense first; between the survivors, pick the one that fits the meaning of the whole sentence.',
  }],
  [/math/i, {
    analogy: 'Think of it like balancing a market scale: whatever you do to one side, you must do to the other, or the balance (the equals sign) lies.',
    method: 'Write what is given, name the formula or rule that connects it to what is asked, substitute real numbers line by line, then check the answer by putting it back into the question.',
    trap: 'Sign errors and skipped steps. Most wrong options are built from one dropped minus sign or one step done in your head.',
    shortcut: 'Estimate the size of the answer first, then eliminate options that are the wrong size or sign before you finish the working.',
  }],
  [/physics/i, {
    analogy: 'Think of the formula as a recipe: each symbol is an ingredient with a unit, and the dish only works if every ingredient is measured in the right unit.',
    method: 'List given quantities with units, pick the law that links them, convert to SI units, substitute, and sanity-check the unit of your answer.',
    trap: 'Mixed units (cm vs m, minutes vs seconds) and using a formula outside the situation it describes.',
    shortcut: 'Check units first — options with the wrong unit or an impossible size can be eliminated without full working.',
  }],
  [/chem/i, {
    analogy: 'Think of a reaction like cooking Jollof: ingredients (reactants) become a dish (products), and nothing appears or disappears — it only changes form.',
    method: 'Identify the substances and what changes, balance atoms/charge, then work mole ratios before touching masses or volumes.',
    trap: 'Unbalanced equations and confusing moles with grams. Balance first, calculate second.',
    shortcut: 'Count atoms on both sides to kill unbalanced options instantly, then check mole ratios.',
  }],
  [/biolog/i, {
    analogy: 'Think of the organism like a city: every structure is a building with a job, and the exam asks what happens when one building stops working.',
    method: 'Link structure to function: name the part, state its job, then follow the process step by step in order.',
    trap: 'Options that name the right structure but the wrong function, or the right process in the wrong order.',
    shortcut: 'Eliminate any option whose structure–function pairing is wrong; the survivor usually tells the process in the right order.',
  }],
  [/econ/i, {
    analogy: 'Think of the market like a busy Lagos market day: price is where buyers willing to pay meet sellers willing to sell — move either crowd and the price moves.',
    method: 'Name the variable that changed, trace cause → effect step by step, and say which curve/quantity shifts and in which direction.',
    trap: 'Confusing a movement along a curve with a shift of the whole curve, and reversing cause and effect.',
    shortcut: 'Ask "what changed first?" — options that start from the wrong cause can be eliminated immediately.',
  }],
];

/** @type {Array<[RegExp, string]>} */
const OFFLINE_CONCEPT_SNIPPETS = [
  [/sentence construction|sentence.*basics/i,
    'A complete sentence needs a subject (who/what) and a finite verb (the action/state), and it must express a complete thought. "The student reads." is complete; "Because the student reads" is a fragment waiting for its main clause. Build in order: subject → verb → object/complement, then add describing words.'],
  [/word class|parts of speech/i,
    'Word classes are jobs words do in a sentence: noun (names), pronoun (replaces a noun), verb (action/state), adjective (describes a noun), adverb (describes a verb/adjective), preposition (shows relation), conjunction (joins), interjection (exclaims). The same word can change job: "run" is a verb in "I run" and a noun in "a long run" — judge by the job in THIS sentence.'],
  [/verb|tense/i,
    'The verb carries the time of the sentence. Present simple for habits/facts ("She reads daily"), past simple for finished time ("She read yesterday"), present perfect for past with present link ("She has read it"). Time markers (yesterday, always, since, already) are your clues — match the verb form to the marker.'],
  [/subject.{0,3}verb agreement|concord/i,
    'A singular subject takes a singular verb ("The boy runs"), a plural subject a plural verb ("The boys run"). Ignore words between subject and verb: "The box of books is heavy" — the subject is box, not books.'],
  [/punctuation/i,
    'Punctuation is traffic control for meaning: full stop ends, comma separates, apostrophe shows possession or omission ("student\'s book", "don\'t"), colon introduces a list/explanation, semicolon joins two complete thoughts. Read the sentence aloud in your head — pauses that change meaning need marks.'],
  [/vocabular|synonym|antonym/i,
    'Vocabulary questions test meaning in context, not dictionary memory alone: read the whole sentence, guess the meaning from clues around the word, then test each option in the gap. Synonym = nearest meaning here; antonym = opposite meaning here.'],
  [/fraction/i,
    'A fraction is parts of a whole: denominator = how many equal parts, numerator = how many you take. To add/subtract, first make denominators equal (common denominator); to multiply, multiply straight across; to divide, flip the second fraction and multiply.'],
  [/quadratic/i,
    'A quadratic is ax² + bx + c = 0. Try factorising first (two numbers that multiply to c and add to b); if that fails, use x = [-b ± √(b² - 4ac)] / 2a. Check answers by substituting back.'],
  [/photosynthesis/i,
    'Photosynthesis: 6CO₂ + 6H₂O —(light, chlorophyll)→ C₆H₁₂O₆ + 6O₂. It needs light, chlorophyll, carbon dioxide and water; it produces glucose (food/energy store) and releases oxygen. Rate rises with light intensity and CO₂ until another factor limits it.'],
];

/**
 * Robust local fallback lesson from concept + subject. Always returns
 * analogy/explanation/example/trap/shortcut sections, honestly
 * labelled "offline lesson", with fallback/offline flags set.
 * @param {{concept?: string, subject?: string, exam?: string, topic?: string}} [config]
 */
export function buildOfflineLesson(config = {}) {
  const concept = String(config.concept || 'this topic').trim() || 'this topic';
  const subject = String(config.subject || '').trim();
  const exam = config.exam || 'WAEC/JAMB';
  const [, method] = OFFLINE_SUBJECT_METHOD.find(([re]) => re.test(subject)) || [null, {
    analogy: `Think of ${concept} like learning a route through a new town: first the landmarks (key terms), then how the roads connect (the rule/process), then driving it yourself (practice).`,
    method: `Break ${concept} into three parts: the key terms and what each means, the rule or process that connects them, and one example you can work through slowly. If you can explain each part aloud in your own words, you own it.`,
    trap: 'Memorising words without the process: options often use the right terms in the wrong relationship or wrong order.',
    shortcut: 'Eliminate options that contradict the definition or reverse the process; then choose the one that matches your worked example.',
  }];
  const snippet = (OFFLINE_CONCEPT_SNIPPETS.find(([re]) => re.test(concept)) || [])[1];
  const where = subject ? ` in ${subject}` : '';
  return {
    title: `${concept} — offline lesson`,
    fallback: true,
    offline: true,
    sections: [
      {
        kind: 'analogy',
        heading: 'Offline lesson — think of it like this',
        body: `Alpha AI could not structure a live lesson just now, so this is an honest offline lesson on **${concept}**${where} — real teaching, built into the app. Retry later for the full AI lesson; nothing here marks ${concept} as learned by itself.

${method.analogy}`,
      },
      {
        kind: 'explanation',
        heading: 'The core idea',
        body: snippet || `**${concept}**${where} for ${exam}: first be able to say, in one sentence, what it is and what it is used for. Then learn the rule/process that governs it — examiners test applying that rule to new examples, not reciting a definition. ${method.method}`,
      },
      {
        kind: 'example',
        heading: 'Worked example — do it with me',
        body: snippet
          ? `Take the core idea above and apply it once, slowly, out loud: (1) spot which part of ${concept} the question is testing, (2) state the rule in your own words, (3) apply it step by step, (4) check the result against the rule. Saying the steps aloud is what turns reading into learning.`
          : `Work one example of ${concept} slowly on paper: write the given information, write the rule you are using, apply it one step per line, and check the final answer against the question. If a step feels like magic, that step is the gap — relearn exactly that step.`,
      },
      {
        kind: 'trap',
        heading: 'Common trap',
        body: method.trap,
      },
      {
        kind: 'shortcut',
        heading: 'Fast method — under 40 seconds',
        body: method.shortcut,
      },
      {
        kind: 'memory',
        heading: 'Self-check before the gate',
        body: `Close this lesson and answer from memory: What is ${concept}? What is the rule/process? What trap will the options try? If any answer is fuzzy, reread that card — then take the gate. That honest check is how gaps actually close.`,
      },
    ],
    check_question: null,
  };
}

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
export function normalizeLesson(result, config = {}) {
  const cfg = typeof config === 'string' ? { concept: config } : (config || {});
  const concept = cfg.concept || 'Lesson';
  if (!result || typeof result !== 'object') {
    if (typeof result === 'string' && result.trim().length >= 200) {
      return { title: concept, sections: [{ kind: 'explanation', heading: 'Overview', body: result }], check_question: null };
    }
    return buildOfflineLesson(cfg);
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
  // A single thin section is not a lesson — relearn must teach.
  if (sections.length < 2) return buildOfflineLesson(cfg);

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
  const cfg = { ...config, concept };
  // Persona + student evidence (level, prerequisites, past mistakes/weak
  // patterns, target pace) ride in BOTH the system evidence slot and the
  // lesson prompt; buildLessonPrompt mandates a worked example with real
  // numbers and a topic-specific shortcut/elimination technique.
  try {
    const result = await invokeLLM({
      messages: [
        systemMessage(formatStudentEvidence(config)),
        { role: 'user', content: buildLessonPrompt(config) },
      ],
      response_json_schema: LESSON_SCHEMA,
    });
    const lesson = normalizeLesson(result, cfg);
    if (!lesson.fallback) return lesson;
    // AI answered but unparsably/thinly (QA: relearn showed a dead-end
    // card). Retry ONCE with a much simpler prompt before falling back.
    try {
      const retry = await invokeLLM({
        temperature: 0.3,
        messages: [{
          role: 'user',
          content: `Teach "${concept}"${config.subject ? ` in ${config.subject}` : ''} for ${config.exam || 'WAEC/JAMB'} in simple words for a beginner. Return JSON {title, sections:[{kind,heading,body}], check_question:{question,options,correct_index,explanation}}. Use exactly 5 sections in order: analogy, explanation, example (worked, real numbers or a real sentence), trap, shortcut. Keep each body under 120 words.`,
        }],
        response_json_schema: LESSON_SCHEMA,
      });
      const retryLesson = normalizeLesson(retry, cfg);
      if (!retryLesson.fallback) return retryLesson;
    } catch { /* offline lesson below */ }
    return lesson; // honest offline lesson — relearn still teaches
  } catch {
    // AI unreachable: offline lesson instead of throwing, so the
    // relearn loop always teaches something real.
    return buildOfflineLesson(cfg);
  }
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
