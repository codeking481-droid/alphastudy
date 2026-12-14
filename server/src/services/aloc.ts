// ============================================================================
// ALOC question normalizer
// ----------------------------------------------------------------------------
// ALOC's live payload shape is UNVERIFIED (no API key available when this was
// written), so this normalizer is deliberately defensive: it accepts every
// plausible shape and REJECTS anything it cannot parse unambiguously.
// It must NEVER guess an answer key — the previous implementation defaulted
// to option A (index 0) whenever the answer field was missing or a letter
// like "B", which would silently corrupt grading for every synced question.
//
// Accepted shapes:
//   text:    question | question_text | questionText | text
//   options: options/choices as array ["..","..","..",".."]
//            options/choices as object { a, b, c, d } (or A..D)
//            option_a..option_d fields (or optionA..optionD)
//            array entries may be strings, numbers, or { text|label|value }
//   answer:  correct_index | correctIndex | correct_option | correctOption |
//            answer | correct_answer | correctAnswer, where the value is
//              - a letter "A".."D" (any case, optional punctuation / "Option B")
//              - a 0-based index 0..3 (number or numeric string)
//              - the exact text of the correct option
//            Numeric answers are treated as 0-based indices (consistent with
//            correct_index); a value of 4 is rejected rather than guessed as
//            1-based, because 1..3 would be ambiguous.
//
// Validation: non-empty text, exactly 4 non-empty distinct options,
// correct index within 0..3. Anything else returns null (skip the row).
// ============================================================================

export interface AlocNormalizeContext {
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/search term the sync was requested for; wins over subject. */
  search?: string;
}

export interface NormalizedQuestion {
  concept: string;
  /** Precise topic/concept tag inferred from the question text (or search). */
  topic: string;
  exam: string;
  subject: string;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
  provenance: string;
  sourceLabel: string;
}

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'exam', 'challenge'];

function asCleanString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function extractOptions(q: any): string[] | null {
  const raw = q.options ?? q.choices;

  let list: unknown[] | null = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    // { a, b, c, d } or { A, B, C, D }
    list = ['a', 'b', 'c', 'd'].map(
      (letter) => raw[letter] ?? raw[letter.toUpperCase()],
    );
    if (list.every((v) => v === undefined)) list = null;
  }

  if (!list) {
    // option_a..option_d / optionA..optionD fields
    const fields = ['a', 'b', 'c', 'd'].map(
      (letter) => q[`option_${letter}`] ?? q[`option${letter.toUpperCase()}`],
    );
    if (fields.some((v) => v !== undefined)) list = fields;
  }

  if (!list || list.length !== 4) return null;

  const options: string[] = [];
  for (const entry of list) {
    const entryObj = entry as any;
    const value =
      entryObj && typeof entryObj === 'object'
        ? asCleanString(entryObj.text ?? entryObj.label ?? entryObj.value ?? entryObj.option)
        : asCleanString(entry);
    if (!value) return null; // empty/missing option -> reject whole question
    options.push(value);
  }

  // Options must be distinct (case/whitespace-insensitive); duplicates make
  // the answer key ambiguous.
  const seen = new Set(options.map((o) => o.toLowerCase().replace(/\s+/g, ' ')));
  if (seen.size !== 4) return null;

  return options;
}

function parseAnswerIndex(value: unknown, options: string[]): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 && value <= 3 ? value : null;
  }
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  // Letter answer: "B", "b", "(B)", "B.", "Option B"
  const letterMatch = trimmed.match(/^(?:option\s*)?[[(]?([A-Da-d])[\]).:]?$/i);
  if (letterMatch) {
    return letterMatch[1].toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0);
  }

  // Numeric string index: "0".."3" (0-based; "4" is ambiguous -> reject)
  if (/^\d+$/.test(trimmed)) {
    const n = parseInt(trimmed, 10);
    return n >= 0 && n <= 3 ? n : null;
  }

  // Exact option-text answer, e.g. answer: "42" matching options[2] === "42"
  // (checked after numeric-index so a bare "2" stays an index, not text).
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ');
  const textIndex = options.findIndex(
    (o) => o.toLowerCase().replace(/\s+/g, ' ') === normalized,
  );
  return textIndex >= 0 ? textIndex : null;
}

function extractCorrectIndex(q: any, options: string[]): number | null {
  const candidates = [
    q.correct_index,
    q.correctIndex,
    q.correct_option,
    q.correctOption,
    q.answer,
    q.correct_answer,
    q.correctAnswer,
  ];
  // Answer verification: EVERY present answer field must parse, and all must
  // agree. A payload carrying e.g. answer:"B" and correct_index:0 is corrupt
  // or mis-mapped — reject it rather than guess which field to trust.
  let agreed: number | null = null;
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === '') continue;
    const parsed = parseAnswerIndex(candidate, options);
    if (parsed === null) return null;
    if (agreed === null) agreed = parsed;
    else if (parsed !== agreed) return null;
  }
  return agreed;
}

// ---------------------------------------------------------------------------
// Concept tagging. ALOC rows arrive untagged (or tagged only by the search
// term used to fetch them). Keyword rules map question text onto the concept
// names in src/lib/curriculum.js (JAMB) so concept-filtered practice can find
// synced rows. Rules are ordered specific-first; no match -> fall back to the
// search term / subject, never to a guessed concept.
// ---------------------------------------------------------------------------

const CONCEPT_RULES: Array<{ subject?: string; concept: string; patterns: RegExp[] }> = [
  { subject: 'Mathematics', concept: 'Indices and logarithms', patterns: [/log(arithm)?\b/i, /\bindices\b/i, /\bsurd/i] },
  { subject: 'Mathematics', concept: 'Sets', patterns: [/\bsets?\b.*\b(union|intersection|subset|elements?)\b/i, /\bvenn\b/i] },
  { subject: 'Mathematics', concept: 'Progression (sequences & series)', patterns: [/arithmetic progression|geometric progression|\bAP\b|\bGP\b|nth term|sum to infinity/i] },
  { subject: 'Mathematics', concept: 'Matrices & determinants', patterns: [/matri(x|ces)|determinant/i] },
  { subject: 'Mathematics', concept: 'Differentiation', patterns: [/differentiat|dy\/dx|gradient of the curve|stationary point/i] },
  { subject: 'Mathematics', concept: 'Integration', patterns: [/integrat|∫|area under the curve/i] },
  { subject: 'Mathematics', concept: 'Probability', patterns: [/probabilit|dice|coin.*toss|picked at random/i] },
  { subject: 'Mathematics', concept: 'Trigonometry', patterns: [/\b(sin|cos|tan)\b|sine rule|cosine rule|angle of elevation/i] },
  { subject: 'Mathematics', concept: 'Circle geometry', patterns: [/circle|chord|tangent to|circumference|arc\b/i] },
  { subject: 'Mathematics', concept: 'Polynomials', patterns: [/quadratic|polynomial|factoris|roots? of the equation|simultaneous/i] },
  { subject: 'Mathematics', concept: 'Number bases', patterns: [/base\s*\d|binary|in base/i] },
  { subject: 'Mathematics', concept: 'Fractions, decimals, percentages', patterns: [/percent|fraction|decimal/i] },
  { subject: 'Physics', concept: 'Current electricity', patterns: [/resistor|ohm|current.*(amp|circuit)|voltage|resistance/i] },
  { subject: 'Physics', concept: 'Capacitance', patterns: [/capacitor|capacitance/i] },
  { subject: 'Physics', concept: 'Wave motion', patterns: [/wavelength|frequency.*wave|wave.*speed/i] },
  { subject: 'Physics', concept: 'Light and optical instruments', patterns: [/lens|mirror|refract|focal length|image formed/i] },
  { subject: 'Physics', concept: 'Work, energy and power', patterns: [/kinetic energy|potential energy|work done|power.*watt/i] },
  { subject: 'Physics', concept: "Newton's laws of motion", patterns: [/momentum|friction|net force|newton/i] },
  { subject: 'Physics', concept: 'Motion in one dimension', patterns: [/accelerat|velocity|displacement|projectile/i] },
  { subject: 'Physics', concept: 'Ideal gas laws', patterns: [/boyle|charles|gas.*(pressure|volume|temperature)/i] },
  { subject: 'Physics', concept: 'Nuclear physics', patterns: [/half-life|radioactiv|alpha particle|beta|gamma ray|nuclear/i] },
  { subject: 'Chemistry', concept: 'Electrochemistry', patterns: [/electrolysis|electrode|cathode|anode|faraday/i] },
  { subject: 'Chemistry', concept: 'Chemical equilibrium', patterns: [/equilibrium|le chatelier|kc\b/i] },
  { subject: 'Chemistry', concept: 'Reaction kinetics', patterns: [/rate of reaction|catalyst|activation energy/i] },
  { subject: 'Chemistry', concept: 'Acids, bases & salts', patterns: [/\bacid\b|\balkali\b|titration|\bph\b|neutralis/i] },
  { subject: 'Chemistry', concept: 'Hydrocarbons', patterns: [/alkane|alkene|alkyne|hydrocarbon|crude oil|cracking/i] },
  { subject: 'Chemistry', concept: 'Alcohols, aldehydes, ketones', patterns: [/ethanol|alcohol|aldehyde|ketone|fermentation/i] },
  { subject: 'Chemistry', concept: 'Carboxylic acids & esters', patterns: [/ester|carboxylic|ethanoic/i] },
  { subject: 'Chemistry', concept: 'Chemical bonding', patterns: [/ionic bond|covalent|bonding|electronegativ/i] },
  { subject: 'Chemistry', concept: 'Atomic structure & periodicity', patterns: [/atomic number|electronic configuration|isotope|periodic/i] },
  { subject: 'Use of English', concept: 'Reading comprehension', patterns: [/passage|according to the (passage|writer)/i] },
  { subject: 'Use of English', concept: 'Synonyms & antonyms', patterns: [/nearest in meaning|opposite in meaning|synonym|antonym/i] },
  { subject: 'Use of English', concept: 'Idioms & figurative language', patterns: [/idiom|proverb|figurative/i] },
  { subject: 'Use of English', concept: 'Stress patterns', patterns: [/stress.*syllable|syllable.*stress/i] },
  { subject: 'Use of English', concept: 'Subject-verb agreement', patterns: [/neither.*nor|each of the/i] },
];

/** Infer a curriculum concept tag from question text; null when unsure. */
export function tagAlocConcept(subject: string, questionText: string): string | null {
  const text = String(questionText || '');
  for (const rule of CONCEPT_RULES) {
    if (rule.subject && subject && rule.subject.toLowerCase() !== subject.toLowerCase()) {
      // Allow English aliases to match Use of English rules.
      const englishAlias = /english/i.test(subject) && rule.subject === 'Use of English';
      if (!englishAlias) continue;
    }
    if (rule.patterns.some((re) => re.test(text))) return rule.concept;
  }
  return null;
}

/**
 * Normalize one raw ALOC question. Returns null when the question is
 * invalid or its answer key cannot be determined unambiguously.
 */
export function normalizeAlocQuestion(
  raw: unknown,
  context: AlocNormalizeContext = {},
): NormalizedQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as any;

  const questionText = asCleanString(
    q.question ?? q.question_text ?? q.questionText ?? q.text,
  );
  if (!questionText) return null;

  const options = extractOptions(q);
  if (!options) return null;

  const correctIndex = extractCorrectIndex(q, options);
  if (correctIndex === null) return null;

  const subject = asCleanString(q.subject) || context.subject || 'General';
  const exam = asCleanString(q.examType ?? q.exam_type ?? q.exam) || context.examType || 'JAMB';
  const year = q.year ?? context.year;

  // Concept tagging: the search/concept term the sync was requested for wins,
  // then any tag on the row, then a keyword-inferred curriculum concept,
  // then the subject. Previously concept was always stored as the subject,
  // making targeting impossible. `topic` keeps the most precise label.
  const inferred = tagAlocConcept(subject, questionText);
  const concept =
    asCleanString(context.search) ||
    asCleanString(q.concept ?? q.topic) ||
    inferred ||
    subject;
  const topic = asCleanString(q.topic) || inferred || concept;

  const difficultyRaw = asCleanString(q.difficulty)?.toLowerCase();
  const difficulty =
    difficultyRaw && DIFFICULTIES.includes(difficultyRaw)
      ? difficultyRaw
      : 'intermediate';

  return {
    concept,
    topic,
    exam,
    subject,
    questionText,
    options,
    correctIndex,
    explanation: asCleanString(q.explanation ?? q.solution) || '',
    difficulty,
    provenance: 'third_party_sourced',
    sourceLabel: `ALOC API (${exam}${year ? ` ${year}` : ''})`,
  };
}

/** Dedup key: normalized question text + subject. */
export function questionDedupKey(questionText: string, subject: string): string {
  const normalizedText = questionText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  return `${subject.toLowerCase().trim()}::${normalizedText}`;
}

export interface NormalizeBatchResult {
  questions: NormalizedQuestion[];
  /** Rows rejected as invalid/unparseable. */
  skippedInvalid: number;
  /** Rows dropped as duplicates (within batch or against `existingKeys`). */
  skippedDuplicates: number;
}

/**
 * Normalize a batch, dropping invalid rows and duplicates.
 * `existingKeys` holds dedup keys already stored in the DB.
 */
export function normalizeAlocQuestions(
  rawList: unknown[],
  context: AlocNormalizeContext = {},
  existingKeys: Set<string> = new Set(),
): NormalizeBatchResult {
  const questions: NormalizedQuestion[] = [];
  const seen = new Set(existingKeys);
  let skippedInvalid = 0;
  let skippedDuplicates = 0;

  for (const raw of rawList) {
    const normalized = normalizeAlocQuestion(raw, context);
    if (!normalized) {
      skippedInvalid++;
      continue;
    }
    const key = questionDedupKey(normalized.questionText, normalized.subject);
    if (seen.has(key)) {
      skippedDuplicates++;
      continue;
    }
    seen.add(key);
    questions.push(normalized);
  }

  return { questions, skippedInvalid, skippedDuplicates };
}
