// ============================================================================
// ALOC Station v1 question normalizer
// ----------------------------------------------------------------------------
// Verified live payload (2026-12-14, dev.aloc.com.ng/api/v1):
//   { id, text, options: {A,B,C,D}, correctAnswer: 'C', examType: 'jamb',
//     subject: 'chemistry', year, questionNumber, imageUrl,
//     metadata: { topic, subtopic, difficultyScore (1-5), tags } }
// Older/alternate shapes are still accepted defensively, and anything that
// cannot be parsed unambiguously is REJECTED — the answer key is never
// guessed (a previous implementation defaulted to option A).
//
// Station v1 rules:
//   - Subject slugs ('chemistry', 'english') normalize to app subject names
//     ('Chemistry', 'Use of English'); examType 'jamb' -> 'JAMB', matching
//     how practice/mock filter the questions table.
//   - metadata.topic/subtopic/tags map onto 302-node curriculum concepts
//     only on confident matches; otherwise concept = the subject name
//     (subject-level pool served by mock/subject practice, never mis-mapped
//     into a concept a student is drilling).
//   - Questions needing an image/diagram (imageUrl set, or text referencing
//     a figure) are skipped: QuestionRunner/mock do not render images.
//   - Passage/novel/cloze-extract-dependent questions are skipped: the
//     stimulus is not in the payload, so they would be orphaned.
//   - Synthetic (AI-generated) content is skipped when the payload says so;
//     historical past questions are the default and what we want.
//   - ALOC id is kept as externalId (questions.external_id) for dedup.
// ============================================================================

import { CURRICULUM_DATA } from '../routes/curriculum-data.js';

export interface AlocNormalizeContext {
  subject?: string;
  examType?: string;
  year?: string | number;
  /** Concept/search term the sync was requested for; wins over subject. */
  search?: string;
}

export interface NormalizedQuestion {
  concept: string;
  /** Precise topic label: metadata subtopic/topic, else inferred concept. */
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
  /** ALOC question id ('aloc:<id>'), for dedup; null when payload has none. */
  externalId: string | null;
  /** True when concept is a real curriculum node (not the subject pool). */
  conceptMapped: boolean;
}

export type AlocSkipReason = 'invalid' | 'image' | 'passage' | 'synthetic';

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'exam', 'challenge'];

// ---------------------------------------------------------------------------
// Subject / exam naming: app <-> ALOC slug
// ---------------------------------------------------------------------------

const APP_TO_ALOC_SLUG: Record<string, string> = {
  mathematics: 'mathematics',
  maths: 'mathematics',
  math: 'mathematics',
  physics: 'physics',
  chemistry: 'chemistry',
  english: 'english',
  'use of english': 'english',
  'english language': 'english',
  biology: 'biology',
  economics: 'economics',
  government: 'government',
  'literature in english': 'literature',
  literature: 'literature',
};

const SLUG_TO_APP: Record<string, string> = {
  mathematics: 'Mathematics',
  maths: 'Mathematics',
  math: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  english: 'Use of English',
  'use of english': 'Use of English',
  'english language': 'Use of English',
  biology: 'Biology',
  economics: 'Economics',
  government: 'Government',
  literature: 'Literature in English',
  'literature in english': 'Literature in English',
};

/** App subject name ('Use of English') -> ALOC slug ('english'). */
export function alocSubjectSlug(subject: string | undefined | null): string | undefined {
  if (!subject) return undefined;
  const key = subject.trim().toLowerCase();
  return APP_TO_ALOC_SLUG[key] || key.replace(/\s+/g, '-');
}

/** ALOC slug/alias ('english', 'Maths') -> app subject name. */
export function appSubjectName(subject: string | undefined | null): string | undefined {
  if (!subject) return undefined;
  const key = subject.trim().toLowerCase().replace(/[-_]+/g, ' ');
  if (SLUG_TO_APP[key]) return SLUG_TO_APP[key];
  // Unknown subject: title-case it rather than storing a raw slug.
  return key.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** 'jamb' -> 'JAMB' (how the app filters questions.exam). */
export function appExamName(exam: string | undefined | null): string {
  const key = (exam || 'JAMB').trim();
  return key.toUpperCase();
}

/** 'JAMB' -> 'jamb' for the ALOC query string. */
export function alocExamType(exam: string | undefined | null): string {
  return (exam || 'jamb').trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Curriculum concept index (302 nodes, from the generated snapshot)
// ---------------------------------------------------------------------------

function normalizeLabel(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[–—-]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_TOKENS = new Set(['and', 'of', 'the', 'in', 'to', 'a', 'an', 'for', 'with']);
function significantTokens(s: string): string[] {
  return normalizeLabel(s).split(' ').filter((t) => t && !STOP_TOKENS.has(t));
}

interface ConceptEntry { name: string; normalized: string; tokens: string[] }
let conceptIndex: Map<string, ConceptEntry[]> | null = null;

function getConceptIndex(): Map<string, ConceptEntry[]> {
  if (conceptIndex) return conceptIndex;
  conceptIndex = new Map();
  // Per-exam snapshot: union of JAMB + WAEC subject graphs for tagging.
  const byExam = (CURRICULUM_DATA as any)?.subjects || {};
  const subjects: Record<string, any> = {};
  for (const examSubjects of Object.values<any>(byExam)) {
    for (const [subject, data] of Object.entries<any>(examSubjects || {})) {
      if (!subjects[subject]) subjects[subject] = { topics: [] };
      subjects[subject].topics.push(...(data?.topics || []));
    }
  }
  for (const [subject, data] of Object.entries<any>(subjects)) {
    const entries: ConceptEntry[] = [];
    for (const topic of data?.topics || []) {
      for (const concept of topic?.concepts || []) {
        if (concept?.name) {
          entries.push({
            name: concept.name,
            normalized: normalizeLabel(concept.name),
            tokens: significantTokens(concept.name),
          });
        }
      }
    }
    conceptIndex.set(subject, entries);
  }
  return conceptIndex;
}

/** Exact (normalized) curriculum concept name for a label, or null. */
export function matchCurriculumConcept(subject: string, label: string): string | null {
  const entries = getConceptIndex().get(subject) || [];
  const normalized = normalizeLabel(label);
  const exact = entries.find((e) => e.normalized === normalized);
  return exact ? exact.name : null;
}

/**
 * Confident metadata -> concept mapping. Exact normalized match wins; else
 * a concept whose significant tokens (>=2, or a single distinctive token)
 * all appear in the label, longest match first. Anything weaker returns
 * null so the row lands in the subject pool instead of a wrong concept.
 */
export function mapMetadataToConcept(subject: string, labels: string[]): string | null {
  const entries = getConceptIndex().get(subject) || [];
  if (!entries.length) return null;
  for (const label of labels) {
    const exact = matchCurriculumConcept(subject, label);
    if (exact) return exact;
  }
  const labelTokens = new Set(labels.flatMap((l) => significantTokens(l)));
  if (!labelTokens.size) return null;
  let best: ConceptEntry | null = null;
  for (const entry of entries) {
    if (!entry.tokens.length) continue;
    // Single-token concepts (e.g. 'Sets', 'Probability') need the token to
    // be reasonably distinctive; two+ token concepts need full containment.
    if (entry.tokens.length === 1 && entry.tokens[0].length < 5) continue;
    if (entry.tokens.every((t) => labelTokens.has(t))) {
      if (!best || entry.tokens.length > best.tokens.length) best = entry;
    }
  }
  return best ? best.name : null;
}

// ---------------------------------------------------------------------------
// Field extraction (defensive, as before)
// ---------------------------------------------------------------------------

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
    list = ['a', 'b', 'c', 'd'].map(
      (letter) => raw[letter] ?? raw[letter.toUpperCase()],
    );
    if (list.every((v) => v === undefined)) list = null;
  }

  if (!list) {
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
    if (!value) return null;
    options.push(value);
  }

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

  const letterMatch = trimmed.match(/^(?:option\s*)?[[(]?([A-Da-d])[\]).:]?$/i);
  if (letterMatch) {
    return letterMatch[1].toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0);
  }

  if (/^\d+$/.test(trimmed)) {
    const n = parseInt(trimmed, 10);
    return n >= 0 && n <= 3 ? n : null;
  }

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
  // Every present answer field must parse and agree; disagreement = corrupt.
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
// Skip classification: image-dependent, passage-dependent, synthetic
// ---------------------------------------------------------------------------

const FIGURE_REFERENCE =
  /\b(diagram|figure|graph|table|chart|circuit) (above|below|shown)\b|\bshown in the (diagram|figure|graph|table|chart)\b|\bin the diagram\b|\bfrom the (diagram|figure|graph|table) (above|below)\b|\bthe (diagram|figure) (shows|below|above)\b/i;

const PASSAGE_REFERENCE =
  /\b(passage|extract)\b|\baccording to the (writer|author|text)\b|\bthe (writer|author) (says|states|implies|suggests|means|argues|believes)\b|\bprescribed (novel|text|book)\b|\bin the novel\b|\bthe novel\b|\bsummary of the\b|\bcloze\b|\bgap \d+\b/i;

/** True when the row needs a stimulus (passage/novel/extract) we don't have. */
export function isPassageDependent(text: string, metadataLabels: string[]): boolean {
  const haystack = `${text} ${metadataLabels.join(' ')}`;
  if (PASSAGE_REFERENCE.test(haystack)) return true;
  // "the underlined/italicised word" is orphaned unless the word is marked
  // in the text itself (JAMB transcriptions usually CAPITALISE it).
  if (/\b(underlined|italicised|italicized|capitalised|capitalized) word/i.test(text)) {
    if (!/\b[A-Z]{3,}\b/.test(text)) return true;
  }
  if (/word in capital letters/i.test(text) && !/\b[A-Z]{3,}\b/.test(text)) return true;
  return false;
}

function isSynthetic(q: any): boolean {
  const fields = [
    q.contentSource, q.content_source, q.sourceType, q.source_type,
    q.provenance, q.metadata?.contentSource, q.metadata?.content_source,
    q.metadata?.sourceType, q.metadata?.provenance,
  ];
  return fields.some(
    (f) => typeof f === 'string' && /synthetic|ai[-_ ]generated/i.test(f),
  );
}

function hasImage(q: any): boolean {
  const img = q.imageUrl ?? q.image_url ?? q.image ?? q.metadata?.imageUrl;
  return typeof img === 'string' && img.trim().length > 0;
}

// ---------------------------------------------------------------------------
// Keyword concept tagger (fallback when metadata doesn't map). Concept names
// are exact curriculum node names — keep in sync with src/lib/curriculum/*.
// ---------------------------------------------------------------------------

const CONCEPT_RULES: Array<{ subject: string; concept: string; patterns: RegExp[] }> = [
  { subject: 'Mathematics', concept: 'Logarithms', patterns: [/log(arithm)?\b/i] },
  { subject: 'Mathematics', concept: 'Indices (laws & equations)', patterns: [/\bindices\b/i] },
  { subject: 'Mathematics', concept: 'Surds', patterns: [/\bsurd/i] },
  { subject: 'Mathematics', concept: 'Sets', patterns: [/\bvenn\b/i, /\bsets?\b.*\b(union|intersection|subset)\b/i] },
  { subject: 'Mathematics', concept: 'Arithmetic progression (AP)', patterns: [/arithmetic progression/i] },
  { subject: 'Mathematics', concept: 'Geometric progression (GP)', patterns: [/geometric progression|sum to infinity/i] },
  { subject: 'Mathematics', concept: 'Matrices', patterns: [/matri(x|ces)/i] },
  { subject: 'Mathematics', concept: 'Determinants & inverse matrices', patterns: [/determinant/i] },
  { subject: 'Mathematics', concept: 'Differentiation', patterns: [/differentiat|dy\/dx|gradient of the curve/i] },
  { subject: 'Mathematics', concept: 'Integration', patterns: [/integrat|∫|area under the curve/i] },
  { subject: 'Mathematics', concept: 'Probability', patterns: [/probabilit|dice|picked at random/i] },
  { subject: 'Mathematics', concept: 'Trigonometry', patterns: [/\b(sin|cos|tan)\b/i] },
  { subject: 'Mathematics', concept: 'Angles of elevation, depression & bearings', patterns: [/angle of elevation|angle of depression|bearing/i] },
  { subject: 'Mathematics', concept: 'Circle geometry', patterns: [/chord|tangent to the circle|circumference/i] },
  { subject: 'Mathematics', concept: 'Quadratic equations', patterns: [/quadratic/i] },
  { subject: 'Mathematics', concept: 'Polynomials', patterns: [/polynomial|factor theorem|remainder theorem/i] },
  { subject: 'Mathematics', concept: 'Number bases', patterns: [/base\s*\d|binary|in base/i] },
  { subject: 'Mathematics', concept: 'Fractions, decimals, percentages', patterns: [/percent|fraction|decimal/i] },
  { subject: 'Physics', concept: 'Current electricity', patterns: [/resistor|ohm|voltage|resistance/i] },
  { subject: 'Physics', concept: 'Capacitance', patterns: [/capacitor|capacitance/i] },
  { subject: 'Physics', concept: 'Wave motion', patterns: [/wavelength/i] },
  { subject: 'Physics', concept: 'Lenses', patterns: [/lens|focal length/i] },
  { subject: 'Physics', concept: 'Reflection of light & mirrors', patterns: [/mirror|refraction|refract/i] },
  { subject: 'Physics', concept: 'Work, energy and power', patterns: [/kinetic energy|potential energy|work done/i] },
  { subject: 'Physics', concept: "Newton's laws of motion", patterns: [/momentum|friction|net force/i] },
  { subject: 'Physics', concept: 'Motion in one dimension', patterns: [/accelerat|velocity|displacement|projectile/i] },
  { subject: 'Physics', concept: 'Ideal gas laws', patterns: [/boyle|charles/i] },
  { subject: 'Physics', concept: 'Radioactivity', patterns: [/half-life|radioactiv/i] },
  { subject: 'Physics', concept: 'Nuclear physics', patterns: [/alpha particle|gamma ray|nuclear/i] },
  { subject: 'Chemistry', concept: 'Electrolysis', patterns: [/electrolysis|electrode|cathode|anode|faraday/i] },
  { subject: 'Chemistry', concept: 'Chemical equilibrium', patterns: [/equilibrium|le chatelier/i] },
  { subject: 'Chemistry', concept: 'Reaction kinetics', patterns: [/rate of reaction|catalyst|activation energy/i] },
  { subject: 'Chemistry', concept: 'Acids, bases & salts', patterns: [/\balkali\b|titration|neutralis/i] },
  { subject: 'Chemistry', concept: 'Alkanes', patterns: [/alkane/i] },
  { subject: 'Chemistry', concept: 'Alkenes', patterns: [/alkene/i] },
  { subject: 'Chemistry', concept: 'Alkynes', patterns: [/alkyne/i] },
  { subject: 'Chemistry', concept: 'Crude oil & fractional distillation', patterns: [/crude oil|cracking/i] },
  { subject: 'Chemistry', concept: 'Alcohols (alkanols)', patterns: [/ethanol|fermentation/i] },
  { subject: 'Chemistry', concept: 'Chemical bonding', patterns: [/ionic bond|covalent|electronegativ/i] },
  { subject: 'Chemistry', concept: 'Atomic structure & periodicity', patterns: [/atomic number|electronic configuration|isotope|periodic/i] },
  { subject: 'Use of English', concept: 'Synonyms', patterns: [/nearest in meaning|synonym/i] },
  { subject: 'Use of English', concept: 'Antonyms', patterns: [/opposite in meaning|antonym/i] },
  { subject: 'Use of English', concept: 'Idioms & figurative language', patterns: [/idiom|proverb|figurative/i] },
  { subject: 'Use of English', concept: 'Stress patterns', patterns: [/stress.*syllable|syllable.*stress/i] },
  { subject: 'Use of English', concept: 'Subject–verb agreement', patterns: [/neither.*nor|each of the/i] },
];

/** Infer a curriculum concept tag from question text; null when unsure. */
export function tagAlocConcept(subject: string, questionText: string): string | null {
  const appSubject = appSubjectName(subject) || subject;
  const text = String(questionText || '');
  for (const rule of CONCEPT_RULES) {
    if (rule.subject !== appSubject) continue;
    if (rule.patterns.some((re) => re.test(text))) return rule.concept;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Normalizer
// ---------------------------------------------------------------------------

function difficultyFromScore(score: unknown): string | null {
  const n = typeof score === 'string' ? parseFloat(score) : Number(score);
  if (!Number.isFinite(n)) return null;
  const clamped = Math.min(5, Math.max(1, Math.round(n)));
  return DIFFICULTIES[clamped - 1];
}

export type ClassifyResult =
  | { question: NormalizedQuestion; skip?: undefined }
  | { question?: undefined; skip: AlocSkipReason };

/** Normalize one raw ALOC row, or report why it was skipped. */
export function classifyAlocQuestion(
  raw: unknown,
  context: AlocNormalizeContext = {},
): ClassifyResult {
  if (!raw || typeof raw !== 'object') return { skip: 'invalid' };
  const q = raw as any;

  if (isSynthetic(q)) return { skip: 'synthetic' };

  const questionText = asCleanString(
    q.question ?? q.question_text ?? q.questionText ?? q.text,
  );
  if (!questionText) return { skip: 'invalid' };

  const metadata = q.metadata && typeof q.metadata === 'object' ? q.metadata : {};
  const metaTopic = asCleanString(metadata.topic ?? q.topic);
  const metaSubtopic = asCleanString(metadata.subtopic ?? q.subtopic);
  const metaTags: string[] = Array.isArray(metadata.tags)
    ? metadata.tags.map((t: unknown) => asCleanString(t)).filter(Boolean) as string[]
    : [];
  const metadataLabels = [metaTopic, metaSubtopic, ...metaTags].filter(Boolean) as string[];

  if (hasImage(q) || FIGURE_REFERENCE.test(questionText)) return { skip: 'image' };
  if (isPassageDependent(questionText, metadataLabels)) return { skip: 'passage' };

  const options = extractOptions(q);
  if (!options) return { skip: 'invalid' };

  const correctIndex = extractCorrectIndex(q, options);
  if (correctIndex === null) return { skip: 'invalid' };

  const subject =
    appSubjectName(asCleanString(q.subject) || context.subject) || 'General';
  const exam = appExamName(asCleanString(q.examType ?? q.exam_type ?? q.exam) || context.examType);
  const yearRaw = q.year ?? context.year;
  const year = yearRaw !== undefined && yearRaw !== null && String(yearRaw).trim()
    ? String(yearRaw).trim()
    : null;

  // Concept resolution, most-trusted first:
  //  1. explicit search term (canonicalized to a curriculum name if exact)
  //  2. metadata topic/subtopic/tags -> confident curriculum match
  //  3. keyword tagger on the question text
  //  4. subject-level pool (concept = subject; served by subject/mock,
  //     never presented as a specific concept)
  const search = asCleanString(context.search);
  const inferred = tagAlocConcept(subject, questionText);
  let concept: string;
  let conceptMapped = false;
  if (search) {
    concept = matchCurriculumConcept(subject, search) || search;
    conceptMapped = concept !== subject;
  } else {
    const mapped = mapMetadataToConcept(subject, metadataLabels) || inferred;
    if (mapped) {
      concept = mapped;
      conceptMapped = true;
    } else {
      concept = subject;
    }
  }

  const topic = (metaSubtopic || metaTopic || inferred || concept).slice(0, 255);

  const difficulty =
    difficultyFromScore(metadata.difficultyScore ?? q.difficultyScore) ||
    (DIFFICULTIES.includes(asCleanString(q.difficulty)?.toLowerCase() || '')
      ? (asCleanString(q.difficulty) as string).toLowerCase()
      : 'intermediate');

  const rawId = q.id ?? q.questionId ?? q.question_id;
  const externalId =
    rawId !== undefined && rawId !== null && String(rawId).trim()
      ? `aloc:${String(rawId).trim()}`
      : null;

  return {
    question: {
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
      sourceLabel: `${exam}${year ? ` ${year}` : ''} past question (ALOC)`,
      externalId,
      conceptMapped,
    },
  };
}

/** Normalize one raw ALOC question; null when skipped for any reason. */
export function normalizeAlocQuestion(
  raw: unknown,
  context: AlocNormalizeContext = {},
): NormalizedQuestion | null {
  return classifyAlocQuestion(raw, context).question ?? null;
}

/** Dedup key: exam + normalized question text + subject. Exam is part
 * of the key so the same text can exist once per track (JAMB/WAEC). */
export function questionDedupKey(questionText: string, subject: string, exam = 'JAMB'): string {
  const normalizedText = questionText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  return `${appExamName(exam).toLowerCase()}::${(appSubjectName(subject) || subject).toLowerCase().trim()}::${normalizedText}`;
}

export interface NormalizeBatchResult {
  questions: NormalizedQuestion[];
  skippedInvalid: number;
  skippedDuplicates: number;
  skippedImage: number;
  skippedPassage: number;
  skippedSynthetic: number;
}

/**
 * Normalize a batch, dropping invalid/image/passage/synthetic rows and
 * duplicates (by ALOC external id and by normalized text + subject).
 * `existingKeys` / `existingExternalIds` hold what is already stored.
 */
export function normalizeAlocQuestions(
  rawList: unknown[],
  context: AlocNormalizeContext = {},
  existingKeys: Set<string> = new Set(),
  existingExternalIds: Set<string> = new Set(),
): NormalizeBatchResult {
  const questions: NormalizedQuestion[] = [];
  const seen = new Set(existingKeys);
  const seenIds = new Set(existingExternalIds);
  let skippedInvalid = 0;
  let skippedDuplicates = 0;
  let skippedImage = 0;
  let skippedPassage = 0;
  let skippedSynthetic = 0;

  for (const raw of rawList) {
    const { question, skip } = classifyAlocQuestion(raw, context);
    if (!question) {
      if (skip === 'image') skippedImage++;
      else if (skip === 'passage') skippedPassage++;
      else if (skip === 'synthetic') skippedSynthetic++;
      else skippedInvalid++;
      continue;
    }
    if (question.externalId && seenIds.has(question.externalId)) {
      skippedDuplicates++;
      continue;
    }
    const key = questionDedupKey(question.questionText, question.subject, question.exam);
    if (seen.has(key)) {
      skippedDuplicates++;
      continue;
    }
    seen.add(key);
    if (question.externalId) seenIds.add(question.externalId);
    questions.push(question);
  }

  return {
    questions,
    skippedInvalid,
    skippedDuplicates,
    skippedImage,
    skippedPassage,
    skippedSynthetic,
  };
}
