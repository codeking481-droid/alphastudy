// Phase 3 teaching core — pure, deterministic, testable helpers.
//
// Everything here works WITHOUT an AI key: hint ladders and Socratic prompts
// are derived from the stored explanation, English item shapes are validated
// and graded locally, and the prompt builders are plain string functions the
// AI layer (alphaEngine.js) wraps. AI output is an enhancement, never a
// requirement, and hint-assisted success is never labelled independent.


// ============================================================================
// MODES — tutoring (hints / Socratic / immediate feedback) is a PRACTICE tool.
// Exam, mastery_check, quiz and diagnostic measure the student, so they stay
// strict: no hints, no interruptions, no answer reveals mid-set.
// ============================================================================

export const TUTOR_MODES = ['practice', 'review', 'mistake_clinic'];

export function isTutorMode(mode) {
  return TUTOR_MODES.includes(mode);
}

export function isStrictMode(mode) {
  return mode === 'exam' || mode === 'mastery_check';
}

// ============================================================================
// MATHS RENDERING — $inline$ and $$block$$ TeX, safe plain-text fallback.
// Currency ("$5 and $10") and unmatched dollars stay literal text.
// ============================================================================

function looksLikeMath(content) {
  const c = content.trim();
  if (!c) return false;
  // Pure money / numbers with commas are not maths: "$5", "$1,000".
  if (/^[\d,]+(\.\d+)?$/.test(c)) return false;
  // TeX commands, variables, operators or grouping => maths.
  return /[\\^_={}]/.test(c) || /[a-zA-Z]/.test(c) || /\d\s*[+\-*/<>]/.test(c) || /[+\-*/<>]/.test(c);
}

/**
 * Split text into [{type:'text'|'inline'|'block', value}] segments.
 * `\$` is an escaped literal dollar. Unmatched `$` stays literal.
 */
export function splitMathSegments(text) {
  const src = String(text ?? '');
  const segments = [];
  let buf = '';
  let i = 0;
  const flush = () => {
    if (buf) segments.push({ type: 'text', value: buf });
    buf = '';
  };
  while (i < src.length) {
    if (src[i] === '\\' && src[i + 1] === '$') {
      buf += '$';
      i += 2;
      continue;
    }
    if (src[i] === '$' && src[i + 1] === '$') {
      const end = src.indexOf('$$', i + 2);
      if (end > i + 2) {
        const content = src.slice(i + 2, end);
        if (looksLikeMath(content)) {
          flush();
          segments.push({ type: 'block', value: content.trim() });
          i = end + 2;
          continue;
        }
      }
      buf += '$$';
      i += 2;
      continue;
    }
    if (src[i] === '$') {
      // Inline maths: closing $ on the same line, no space hugging either side.
      const lineEnd = src.indexOf('\n', i + 1);
      const limit = lineEnd === -1 ? src.length : lineEnd;
      let end = -1;
      for (let j = i + 1; j < limit; j++) {
        if (src[j] === '$' && src[j - 1] !== '\\') { end = j; break; }
      }
      if (end > i + 1) {
        const content = src.slice(i + 1, end);
        if (!content.startsWith(' ') && !content.endsWith(' ') && looksLikeMath(content)) {
          flush();
          segments.push({ type: 'inline', value: content.trim() });
          i = end + 1;
          continue;
        }
      }
      buf += '$';
      i += 1;
      continue;
    }
    buf += src[i];
    i += 1;
  }
  flush();
  return segments;
}

export function hasMath(text) {
  return splitMathSegments(text).some((s) => s.type !== 'text');
}

// ============================================================================
// QUESTION SHAPES — standard MCQ plus the English formats JAMB actually uses.
//
// Every item is still ONE graded MCQ (4 options, correct_index 0-3), so
// answering/grading/mastery plumbing is unchanged. English context rides
// alongside:
//   format: 'standard' | 'passage' | 'cloze' | 'novel' | 'registers'
//   passage: { id, title, text }        (shared by a set of questions)
//            — or flat passage_text / passage_id / passage_title
//   cloze_text: passage with numbered gaps, e.g. "She {{1}} to school and
//               {{2}} her bag."  (also accepts ___1___ style)
//   gap_number: which gap THIS question asks about
//   novel: { title, author, chapter }   — or flat novel_title etc.
//   register: 'law' | 'medicine' | 'sport' | ... (vocabulary of a field)
//   context: free-text stem context (sentence, register passage, ...)
// ============================================================================

export const QUESTION_FORMATS = ['standard', 'passage', 'cloze', 'novel', 'registers'];

export function normalizeEnglishFields(q = {}) {
  const out = {};
  const format = QUESTION_FORMATS.includes(q.format) ? q.format : null;

  const passageText = q.passage?.text || q.passage_text || q.passageText || '';
  if (passageText) {
    out.passage = {
      id: String(q.passage?.id || q.passage_id || q.passageId || ''),
      title: String(q.passage?.title || q.passage_title || ''),
      text: String(passageText),
    };
  }
  const clozeText = q.cloze_text || q.clozeText || q.cloze?.text || '';
  if (clozeText) out.cloze_text = String(clozeText);
  const gap = q.gap_number ?? q.gapNumber ?? q.cloze?.gap_number;
  if (Number.isInteger(gap) && gap > 0) out.gap_number = gap;

  const novelTitle = q.novel?.title || q.novel_title || q.novelTitle || '';
  if (novelTitle) {
    out.novel = {
      title: String(novelTitle),
      author: String(q.novel?.author || q.novel_author || ''),
      chapter: String(q.novel?.chapter || q.novel_chapter || ''),
    };
  }
  if (q.register) out.register = String(q.register);
  if (q.context) out.context = String(q.context);

  out.format =
    format ||
    (out.cloze_text ? 'cloze'
      : out.passage ? 'passage'
      : out.novel ? 'novel'
      : out.register ? 'registers'
      : 'standard');
  return out;
}

/**
 * Validate + normalize one item of any format. Returns null when unusable
 * (same bar as questions.js: 4 distinct non-empty options, index 0-3).
 * Cloze items must name a gap that exists in the cloze text; passage items
 * must carry the passage so the runner can show it.
 */
export function normalizeQuestionItem(raw, fallback = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const question_text = String(raw.question_text || raw.question || raw.text || '').trim();
  if (!question_text) return null;
  const rawOptions = Array.isArray(raw.options)
    ? raw.options
    : raw.options && typeof raw.options === 'object'
      ? ['a', 'b', 'c', 'd'].map((k) => raw.options[k])
      : null;
  if (!rawOptions || rawOptions.length !== 4) return null;
  const options = rawOptions.map((o) => String(o ?? '').trim());
  if (options.some((o) => !o)) return null;
  if (new Set(options.map((o) => o.toLowerCase())).size !== 4) return null;

  let correct_index = raw.correct_index ?? raw.correctIndex;
  if (typeof correct_index === 'string' && /^[a-dA-D]$/.test(correct_index.trim())) {
    correct_index = correct_index.trim().toUpperCase().charCodeAt(0) - 65;
  }
  if (!Number.isInteger(correct_index) || correct_index < 0 || correct_index > 3) return null;

  const english = normalizeEnglishFields(raw);
  if (english.format === 'cloze') {
    if (!english.cloze_text || !english.gap_number) return null;
    if (!clozeGapNumbers(english.cloze_text).includes(english.gap_number)) return null;
  }
  if (english.format === 'passage' && !english.passage?.text) return null;

  return {
    ...(raw.id !== undefined ? { id: raw.id } : {}),
    question_text,
    options,
    correct_index,
    explanation:
      String(raw.explanation || raw.solution || '').trim() ||
      `The correct answer is ${String.fromCharCode(65 + correct_index)}. ${options[correct_index]}`,
    concept: raw.concept || fallback.concept,
    subject: raw.subject || fallback.subject || 'General',
    exam: raw.exam || raw.examType || fallback.exam || 'JAMB',
    difficulty: raw.difficulty || fallback.difficulty || 'intermediate',
    provenance: raw.provenance || fallback.provenance || 'practice',
    source_label: raw.source_label || fallback.source_label || '',
    ...(Array.isArray(raw.hints) && raw.hints.length ? { hints: raw.hints.map(String) } : {}),
    ...english,
  };
}

/** Gap numbers present in a cloze text, in order of appearance. */
export function clozeGapNumbers(clozeText) {
  const nums = [];
  const re = /\{\{(\d+)\}\}|___(\d+)___/g;
  let m;
  while ((m = re.exec(String(clozeText ?? ''))) !== null) {
    const n = Number(m[1] || m[2]);
    if (!nums.includes(n)) nums.push(n);
  }
  return nums;
}

/**
 * Split cloze text into [{type:'text',value}|{type:'gap',number,active}]
 * so the runner can highlight the gap being asked about.
 */
export function parseClozeSegments(clozeText, activeGap = null) {
  const src = String(clozeText ?? '');
  const segments = [];
  const re = /\{\{(\d+)\}\}|___(\d+)___/g;
  let last = 0;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) segments.push({ type: 'text', value: src.slice(last, m.index) });
    const number = Number(m[1] || m[2]);
    segments.push({ type: 'gap', number, active: number === activeGap });
    last = m.index + m[0].length;
  }
  if (last < src.length) segments.push({ type: 'text', value: src.slice(last) });
  return segments;
}

/**
 * Flatten a grouped English set into runner-ready items:
 *   { passage:{id,title,text}, questions:[{...mcq}] }          -> passage items
 *   { cloze_text, gaps:[{gap_number,...mcq}] }                  -> cloze items
 *   { questions:[...] } / [...]                                 -> normalized
 * Invalid items are dropped, never repaired into a guess.
 */
export function flattenEnglishSet(set, fallback = {}) {
  if (Array.isArray(set)) {
    return set.map((q) => normalizeQuestionItem(q, fallback)).filter(Boolean);
  }
  if (!set || typeof set !== 'object') return [];
  if (Array.isArray(set.gaps) && (set.cloze_text || set.clozeText)) {
    const cloze_text = set.cloze_text || set.clozeText;
    return set.gaps
      .map((g) =>
        normalizeQuestionItem(
          {
            ...g,
            format: 'cloze',
            cloze_text,
            gap_number: g.gap_number ?? g.gapNumber,
            question_text:
              g.question_text || g.question || `Choose the word that best fills gap ${g.gap_number ?? g.gapNumber}.`,
          },
          fallback
        )
      )
      .filter(Boolean);
  }
  if (Array.isArray(set.questions)) {
    const passage = set.passage || (set.passage_text
      ? { id: set.passage_id || '', title: set.passage_title || '', text: set.passage_text }
      : null);
    return set.questions
      .map((q) =>
        normalizeQuestionItem(
          passage && !q.passage && !q.passage_text
            ? { ...q, format: q.format || 'passage', passage }
            : q,
          fallback
        )
      )
      .filter(Boolean);
  }
  const single = normalizeQuestionItem(set, fallback);
  return single ? [single] : [];
}

/**
 * Grade a set (any mix of formats). Same headline shape as assessment.js
 * scoreAttempt, plus a per-format breakdown so English weakness is visible
 * by format (passage vs cloze vs registers...), not just as one number.
 */
export function gradeQuestionSet(questions, answers) {
  let correct = 0;
  let answered = 0;
  const mistakes = [];
  const byFormat = {};
  (questions || []).forEach((q, i) => {
    const format = q.format || 'standard';
    byFormat[format] = byFormat[format] || { total: 0, correct: 0, answered: 0 };
    byFormat[format].total += 1;
    const a = answers?.[i];
    if (a !== undefined && a !== null) {
      answered += 1;
      byFormat[format].answered += 1;
      if (a === q.correct_index) {
        correct += 1;
        byFormat[format].correct += 1;
      } else {
        mistakes.push({ question: q, student: a, correct: q.correct_index });
      }
    }
  });
  const total = (questions || []).length;
  return {
    total,
    correct,
    answered,
    unanswered: total - answered,
    score: total ? Math.round((correct / total) * 100) : 0,
    mistakes,
    by_format: byFormat,
  };
}

// ============================================================================
// HINT LADDER — nudge -> method -> partial step -> full worked solution.
// Deterministic derivation from the stored explanation; levels 1-3 are
// scrubbed so they never state the correct option. AI hints (alphaEngine)
// may replace levels 1-3 when available; level 4 is always the real
// explanation + answer, so it can never disagree with grading.
// ============================================================================

export const HINT_LEVELS = [
  { level: 1, key: 'nudge', label: 'Nudge' },
  { level: 2, key: 'method', label: 'Method' },
  { level: 3, key: 'partial', label: 'Partial step' },
  { level: 4, key: 'solution', label: 'Worked solution' },
];

const FORMAT_NUDGES = {
  passage: 'Go back to the passage. Find the exact line this question is testing before you look at the options again — the answer must be supported by the text, not by what sounds true.',
  cloze: 'Read the whole sentence, plus the one before and after the gap. Decide what word class (verb, noun, preposition...) and what meaning the gap needs, then test each option in the gap.',
  novel: 'Think about the scene, not just the words: who is speaking, what just happened, and what the character wants. Eliminate options that belong to a different part of the story.',
  registers: 'This is register vocabulary — words of a particular field. Ask: which option belongs to that field, and which are everyday words dressed up?',
};

function splitSteps(explanation) {
  return String(explanation || '')
    .split(/\n+|(?<=[.;])\s+(?=[A-Z0-9$])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Remove anything that directly states the answer from a hint fragment. */
export function scrubAnswerLeak(text, question) {
  let out = String(text || '');
  // Drop sentences that announce the answer.
  out = splitSteps(out)
    .filter((s) => !/correct (answer|option) is|answer is [a-d]\b/i.test(s))
    .join(' ');
  const correctOption = question?.options?.[question.correct_index];
  if (correctOption && correctOption.trim().length > 2) {
    const escaped = correctOption.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), 'the right option');
  }
  return out.trim();
}

export function buildHintLadder(question) {
  const q = question || {};
  const explanation = String(q.explanation || '').trim();
  const steps = splitSteps(explanation);
  const stored = Array.isArray(q.hints) ? q.hints.map(String).filter((h) => h.trim()) : [];

  const nudge =
    stored[0] ||
    FORMAT_NUDGES[q.format] ||
    `Slow down and name what the question is really asking${q.concept ? ` about ${q.concept}` : ''}. What do you know, and what exactly must you find? Cross out any option that cannot possibly fit.`;

  const methodStep = steps.find((s) => scrubAnswerLeak(s, q).length > 15);
  const method =
    stored[1] ||
    (methodStep
      ? `Start here: ${scrubAnswerLeak(methodStep, q)}`
      : 'Pick the method first, numbers second: write the rule/formula this topic uses, list the given values, and only then substitute.');

  let partial = stored[2] || '';
  if (!partial && steps.length > 1) {
    const take = Math.max(1, Math.ceil(steps.length * 0.6));
    partial = scrubAnswerLeak(steps.slice(0, take).join(' '), q);
  }
  if (!partial || partial === method) {
    partial = 'Work it halfway: do the first substitution/step on paper and simplify before touching the options. The option your working points to is usually still standing after elimination.';
  }

  const answerLine = q.options?.[q.correct_index]
    ? `Answer: ${String.fromCharCode(65 + q.correct_index)}. ${q.options[q.correct_index]}`
    : '';
  const solution = [explanation, answerLine].filter(Boolean).join('\n');

  return [
    { level: 1, key: 'nudge', label: 'Nudge', text: scrubAnswerLeak(nudge, q) || nudge, source: stored[0] ? 'stored' : 'derived' },
    { level: 2, key: 'method', label: 'Method', text: scrubAnswerLeak(method, q) || method, source: stored[1] ? 'stored' : 'derived' },
    { level: 3, key: 'partial', label: 'Partial step', text: scrubAnswerLeak(partial, q) || partial, source: stored[2] ? 'stored' : 'derived' },
    { level: 4, key: 'solution', label: 'Worked solution', text: solution, source: 'explanation' },
  ];
}

/**
 * Honest assistance accounting for a finished set. A question counts as
 * INDEPENDENT only when it was answered correctly with no hints, no retry
 * after a wrong check, and no revealed solution. Everything else that ended
 * correct is assisted — useful learning, but not mastery evidence.
 *
 * assistance: { [index]: { hintLevel, retries, revealed } }
 */
export function summarizeAssistance(questions, answers, assistance = {}) {
  const perQuestion = (questions || []).map((q, i) => {
    const a = assistance[i] || {};
    const hintLevel = a.hintLevel || 0;
    const retries = a.retries || 0;
    const revealed = Boolean(a.revealed) || hintLevel >= 4;
    const answered = answers?.[i] !== undefined && answers?.[i] !== null;
    const correct = answered && answers[i] === q.correct_index;
    const assisted = hintLevel > 0 || retries > 0 || revealed;
    return {
      index: i,
      format: q.format || 'standard',
      answered,
      correct,
      hint_level: hintLevel,
      retries,
      revealed,
      assisted,
      independent_correct: correct && !assisted,
    };
  });
  const count = (fn) => perQuestion.filter(fn).length;
  const independentTotal = count((p) => p.answered && !p.assisted);
  const independentCorrect = count((p) => p.independent_correct);
  return {
    per_question: perQuestion,
    hint_assisted_count: count((p) => p.hint_level > 0),
    hint_assisted_correct: count((p) => p.correct && p.hint_level > 0),
    assisted_correct: count((p) => p.correct && p.assisted),
    revealed_count: count((p) => p.revealed),
    independent_correct: independentCorrect,
    independent_total: independentTotal,
    independent_score: independentTotal
      ? Math.round((independentCorrect / independentTotal) * 100)
      : null,
    max_hint_level: perQuestion.reduce((m, p) => Math.max(m, p.hint_level), 0),
  };
}

// ============================================================================
// SOCRATIC CHECKS — guided questions after a wrong answer (practice only).
// The student is led to find the error; the answer is revealed only when
// they ask for the worked solution or exhaust the prompts.
// ============================================================================

export function socraticPrompts(question, chosenIndex = null) {
  const q = question || {};
  const chosen = chosenIndex !== null && chosenIndex !== undefined ? q.options?.[chosenIndex] : null;
  const prompts = [];
  if (chosen) {
    prompts.push(`You chose "${chosen}". In one line: why did that option look right to you?`);
  }
  switch (q.format) {
    case 'passage':
      prompts.push('Which line or phrase in the passage does this question point at? Read it again slowly — what does it actually say, word for word?');
      prompts.push('Now test your option against that line. Does the passage support it, or did it just sound reasonable?');
      break;
    case 'cloze':
      prompts.push(`Read the sentence with gap ${q.gap_number || ''} out loud, skipping the gap. What kind of word must fit there — and what meaning does the sentence need?`);
      prompts.push('Put each remaining option into the gap one by one. Which ones break the grammar or the meaning? Cross those out first.');
      break;
    case 'novel':
      prompts.push('Picture the scene: where are we in the story, who is involved, and what has just happened before this moment?');
      prompts.push('Which options belong to a different scene or a different character? Eliminate those before choosing.');
      break;
    case 'registers':
      prompts.push(`This question is testing the register of ${q.register || 'a particular field'}. Which words here belong to that field, and which are general English?`);
      prompts.push('Say the sentence with each option. Which one would a professional in that field actually use?');
      break;
    default:
      prompts.push(`What is the question really asking you to find${q.concept ? ` in ${q.concept}` : ''}? Say it in your own words before calculating anything.`);
      prompts.push('What do you know for certain from the question, and which rule/formula connects those facts to what you must find?');
      prompts.push('Check the trap: did you use every given value correctly — units, signs, and what the options are trying to catch you on?');
  }
  prompts.push('With that in mind, which option can you now eliminate for sure — and what is your new best answer?');
  return prompts;
}

// ============================================================================
// PROMPT BUILDERS — persona + student evidence + speed techniques.
// Pure strings; alphaEngine sends them. Every teaching prompt demands:
// worked examples WITH NUMBERS, a topic-specific shortcut/elimination
// technique, KaTeX notation for maths, and honesty about hint assistance.
// ============================================================================

function asList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => (typeof v === 'string' ? v : v?.concept || v?.pattern || v?.question_text || JSON.stringify(v))).filter(Boolean);
  return [String(value)];
}

/** Compact student-evidence block for teaching prompts. */
export function formatStudentEvidence(config = {}) {
  const lines = [];
  const level = config.level || config.difficulty || config.studentLevel;
  if (level) lines.push(`Student level: ${level}`);
  if (config.mastery !== undefined && config.mastery !== null) lines.push(`Current mastery on this concept: ${config.mastery}%`);
  const prereqs = asList(config.prerequisites);
  if (prereqs.length) lines.push(`Prerequisites for this concept: ${prereqs.join(', ')}`);
  const weak = asList(config.weakPatterns || config.weak_patterns || config.pattern);
  if (weak.length) lines.push(`Known weak patterns / mistake patterns: ${weak.join(', ')}`);
  const mistakes = asList(config.pastMistakes || config.mistakes).slice(0, 5);
  if (mistakes.length) lines.push(`Recent mistakes to repair:\n${mistakes.map((m) => `- ${m}`).join('\n')}`);
  const pace = config.targetPaceSeconds || config.paceSecondsPerQuestion || 40;
  lines.push(`Target pace: ~${pace} seconds per question (real UTME pace is ~40s/question; 180 questions / 120 minutes)`);
  if (config.targetScore) lines.push(`Target score: ${config.targetScore} (train toward it, never promise it)`);
  if (config.evidence) {
    lines.push(`Student evidence: ${typeof config.evidence === 'string' ? config.evidence : JSON.stringify(config.evidence)}`);
  }
  if (!lines.length || (lines.length === 1 && lines[0].startsWith('Target pace'))) {
    lines.unshift('Student level: unknown — assume a true beginner (0%) and build from foundations, checking prerequisites as you go.');
  }
  return lines.join('\n');
}

export const MATH_NOTATION_RULE =
  'Write ALL mathematics/science notation in TeX: inline as $...$ and displayed equations as $$...$$ (e.g. $x^2+5x+6=0$, $$\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}$$). Never write raw ^, sqrt() or fraction slashes outside TeX.';

export function buildLessonPrompt(config = {}) {
  const concept = config.concept || 'general knowledge';
  const subject = config.subject || '';
  const exam = config.exam || 'JAMB';
  const isEnglish = /english/i.test(subject);
  return `Teach ONE structured interactive lesson on "${concept}"${subject ? ` in ${subject}` : ''} for ${exam}. Be vivid and Nigerian in your analogies (Danfo routes, Jollof rice, market, football, Nollywood), but keep every fact exam-accurate.

STUDENT EVIDENCE (tailor level, examples and pace to THIS student — never teach generic):
${formatStudentEvidence(config)}

Return JSON: { title, sections: [{kind, heading, body}], check_question: {question, options (exactly 4), correct_index (0-3), explanation} }.

Sections MUST appear in this exact teaching order:
1. kind "analogy" — a vivid everyday analogy that makes the idea click, pitched at the student's level above.
2. kind "explanation" — the core idea, precise and exam-accurate, key formula/rule stated plainly. Name any prerequisite the student must already hold, and repair it in one line if their evidence shows it is weak.
3. kind "example" — a fully WORKED example WITH REAL NUMBERS (or a real sentence/passage extract for English): show every line of working, the substitution, and the final answer. Mandatory, never skip, never use placeholder letters where numbers belong.
4. kind "trap" — the common trap / mistake on this concept in ${exam}${config.pattern ? `, especially this student's pattern: ${config.pattern}` : ''}, and how to spot it in the options.
5. kind "shortcut" — the shortcut / elimination technique SPECIFIC to "${concept}": how to kill wrong options fast and solve in under 40 seconds in the exam hall (pattern, estimation, substitution check, option-testing, sign/unit check...). Name the technique, show it on the worked example's numbers, and say when NOT to use it. Mandatory.
Optionally add kind "memory" (mnemonic) and/or kind "exam" (how ${exam} loves to ask this) after the shortcut.
${isEnglish ? `\nENGLISH-SPECIFIC: teach the format technique explicitly — passage questions (scan for the tested line, answer from the text), cloze (word class + collocation, test every option in the gap), registers (field vocabulary), novel (scene/character tracking) — whichever fits "${concept}", with a worked mini-example and an elimination routine.\n` : ''}
${MATH_NOTATION_RULE}

Then check_question: one exam-style MCQ that tests whether they truly got it (include TeX if mathematical), with an explanation that shows the working and why each tempting wrong option fails.`;
}

/** Teaching rules appended to the chat system prompt. */
export function buildChatTeachingRules() {
  return `
TEACHING RULES (chat + lessons):
- ${MATH_NOTATION_RULE}
- Every explanation that involves a method MUST include a worked example with real numbers (or a real sentence for English), not letters alone.
- Always teach the speed layer: name a shortcut or elimination technique for the topic (option-testing, estimation, sign/unit checks, scanning the passage for the tested line, word-class checks for cloze) and how it gets the student under ~40 seconds/question.
- In practice, be Socratic before revealing: ask one guiding question that leads the student to spot their own error. Reveal the full worked solution only after they try again or ask. In exam/mastery mode: no hints, no interruptions, ever.
- Hint honesty: a correct answer reached with hints or retries is learning, not independent mastery evidence. Never describe hint-assisted success as mastery; schedule an unaided retest instead.
- Tailor to the student evidence: level, prerequisites, past mistakes and weak patterns, and target pace. If a prerequisite is shaky, repair it first.`;
}

export function buildHintPrompt(question, config = {}) {
  const q = question || {};
  return `You are Alpha, a JAMB tutor. Write a 3-step hint ladder for this practice question. Hints must GUIDE, never state or imply which option is correct.

Question: ${q.question_text || ''}
Options: ${(q.options || []).map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join(' | ')}
${q.passage?.text ? `Passage: ${q.passage.text}\n` : ''}${q.cloze_text ? `Cloze text: ${q.cloze_text} (gap ${q.gap_number})\n` : ''}Concept: ${q.concept || config.concept || ''} ${config.subject ? `(${config.subject})` : ''}
Worked explanation (for YOUR eyes only — do not copy its conclusion into hints): ${q.explanation || ''}

${formatStudentEvidence(config)}
${MATH_NOTATION_RULE}

Return JSON: { "hints": ["nudge", "method", "partial"] } where:
- nudge: one Socratic question or observation that points at what to notice. No method, no answer.
- method: the rule/formula/technique to use, named, without plugging in the final numbers.
- partial: the first worked step with numbers substituted, stopping before the final answer.
None of the three may name the correct option or its value.`;
}

/** @param {any} args */
export function buildSocraticPrompt({ question, chosenIndex, thinking, step = 0, config = {} } = {}) {
  const q = question || {};
  const chosen = chosenIndex !== null && chosenIndex !== undefined ? q.options?.[chosenIndex] : null;
  return `You are Alpha, a JAMB tutor running a Socratic check in PRACTICE mode. The student answered wrongly. Do NOT reveal the correct answer or option. Ask ONE guiding question that helps them find their own error, then stop.

Question: ${q.question_text || ''}
Options: ${(q.options || []).map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join(' | ')}
${q.passage?.text ? `Passage: ${q.passage.text}\n` : ''}${q.cloze_text ? `Cloze text: ${q.cloze_text} (gap ${q.gap_number})\n` : ''}Student chose: ${chosen ?? 'nothing'}
Student's thinking: ${thinking || '(not shared yet)'}
Socratic step: ${step + 1} (later steps may get more specific, still without revealing the answer)
${formatStudentEvidence(config)}
${MATH_NOTATION_RULE}

Return JSON: { "reply": "one short encouraging line + ONE guiding question", "ready_to_retry": true/false } — ready_to_retry is true only when the student has clearly spotted the error themselves.`;
}

export const ENGLISH_FORMAT_GUIDE = `ENGLISH FORMATS (Use of English is 60 of the 180 UTME questions — generate the real formats, each item still 4 options + correct_index 0-3 + explanation):
- passage: ONE shared passage (120-220 words) with 4-6 questions on it. Every question carries format:"passage", the SAME passage_id, passage_title and full passage_text, so each item stands alone in the runner. Test main idea, detail, inference, vocabulary-in-context and writer's attitude. The answer must be provable from the passage.
- cloze: ONE cloze_text passage with numbered gaps written {{1}} {{2}} ... (8-12 gaps). One question per gap: format:"cloze", the same cloze_text, gap_number, question_text naming the gap (e.g. "Choose the word that best fills gap 3."). Options must be the same word class so grammar alone cannot eliminate three of them; test collocation and meaning.
- registers: format:"registers", register naming the field (law, medicine, sport, religion, commerce, science...), question_text embedding the word in a sentence from that field. Distractors: everyday meanings of the same word.
- novel: format:"novel", novel_title (and novel_author if certain) for the prescribed-text style; test plot, character, theme and setting. NEVER invent plot facts about a real prescribed novel you are unsure of — if unsure, write a short original extract in context and test comprehension of that extract instead, labelled honestly.
Every explanation must show the elimination: why the correct option wins AND why the most tempting wrong option fails.`;

/**
 * Generation prompt for English sets. Returns the prompt text; the caller
 * supplies the JSON schema. `format` pins one format, otherwise a mix.
 */
/** @param {any} args */
export function buildEnglishGenerationPrompt({ concept, count, exam = 'JAMB', difficulty = 'intermediate', format = null } = {}) {
  return `Generate exactly ${count} original Use of English MCQ practice questions on "${concept || 'Use of English'}" for ${exam} at ${difficulty} difficulty${format ? `, ALL in "${format}" format` : ', mixing the formats below as the concept allows'}.

${ENGLISH_FORMAT_GUIDE}

Rules:
- Each question: question_text, exactly 4 options, correct_index (0-3), explanation with elimination reasoning, plus the format fields above (format, passage_id/passage_title/passage_text, cloze_text/gap_number, register, novel_title as applicable).
- Exactly ONE option correct; distractors plausible but unambiguously wrong. Verify your own answer before writing it.
- Vary the correct option position; do not favour option A. No duplicate question_text (cloze items differ by gap number).
- Original passages only — never reproduce copyrighted text.

Return JSON: { "questions": [ ... ] }`;
}
