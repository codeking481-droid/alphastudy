// ============================================================================
// Seed-bank validation + independent solve-check.
//
// Two layers, deliberately independent of how the data files were authored:
//  1. Schema/provenance checks on every item (4 distinct options, valid key,
//     worked explanation incl. why distractors fail, original-practice label,
//     no duplicate ids or question texts, difficulty/subject/tag present).
//  2. Solve-check: numeric items carry verify.expr, an arithmetic expression
//     encoding the *method* (e.g. "2*3^4", "(920-800)/800*100"). This module
//     evaluates it with its own parser and requires the keyed option — and
//     only the keyed option — to match the re-derived value. Conceptual items
//     carry verify.answer, the answer key from a second-pass review; the
//     check requires the keyed option to be exactly that text, which catches
//     option-placement/index errors. (Conceptual correctness itself rests on
//     the explanations + review; when in doubt an item was dropped, not kept.)
//
// Used by scripts/verify-seed-bank.mjs and server/tests/seedBank.test.ts.
// `verify` blocks are internal: questions.js strips them before serving.
// ============================================================================

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'exam'];
export const SEED_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Use of English', 'Biology', 'Economics', 'Government', 'Geography', 'Agricultural Science'];

// --- tiny arithmetic evaluator (no eval): + - * / ^ ( ) sqrt() unary - ----
export function evaluateExpr(expr) {
  const src = String(expr).replace(/\s+/g, '');
  let pos = 0;
  const peek = () => src[pos];
  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = src[pos++];
      const rhs = parseTerm();
      v = op === '+' ? v + rhs : v - rhs;
    }
    return v;
  }
  function parseTerm() {
    let v = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = src[pos++];
      const rhs = parseFactor();
      v = op === '*' ? v * rhs : v / rhs;
    }
    return v;
  }
  function parseFactor() {
    let base = parseUnary();
    if (peek() === '^') {
      pos++;
      base = Math.pow(base, parseFactor()); // right-associative
    }
    return base;
  }
  function parseUnary() {
    if (peek() === '-') { pos++; return -parseUnary(); }
    if (peek() === '+') { pos++; return parseUnary(); }
    return parseAtom();
  }
  function parseAtom() {
    if (src.startsWith('sqrt(', pos)) {
      pos += 5;
      const v = parseExpr();
      if (peek() !== ')') throw new Error(`expected ) in ${expr}`);
      pos++;
      return Math.sqrt(v);
    }
    if (peek() === '(') {
      pos++;
      const v = parseExpr();
      if (peek() !== ')') throw new Error(`expected ) in ${expr}`);
      pos++;
      return v;
    }
    const m = src.slice(pos).match(/^\d+(\.\d+)?([eE][+-]?\d+)?/);
    if (!m) throw new Error(`bad token at ${pos} in ${expr}`);
    pos += m[0].length;
    return parseFloat(m[0]);
  }
  const value = parseExpr();
  if (pos !== src.length) throw new Error(`trailing characters in ${expr}`);
  if (!Number.isFinite(value)) throw new Error(`non-finite result for ${expr}`);
  return value;
}

/** Leading numeric value of an option: "19/12", "-185 kJ/mol", "15%", "8.66 m". */
export function extractOptionNumber(option) {
  const s = String(option).trim().replace(/,/g, '');
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?![\d.])/);
  if (frac) return parseFloat(frac[1]) / parseFloat(frac[2]);
  const num = s.match(/^-?\d+(?:\.\d+)?([eE][+-]?\d+)?/);
  return num ? parseFloat(num[0]) : null;
}

function normalizeText(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Option distinctness must keep symbols: "x > 5" vs "x < 5", "3" vs "-3" and
// "x⁴ + C" vs "x³ + C" are different options that alphanumeric-only
// normalisation would wrongly collapse into duplicates.
function normalizeOption(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\.$/, '');
}

/**
 * Validate a seed bank. Returns { ok, errors, stats } — never throws on bad
 * data, so callers can report every problem at once.
 */
export function validateSeedBank(items, curriculumConcepts = null) {
  const errors = [];
  const stats = { total: 0, bySubject: {}, byDifficulty: {}, numericChecked: 0, keyChecked: 0 };
  if (!Array.isArray(items)) return { ok: false, errors: ['seed bank is not an array'], stats };

  const ids = new Set();
  const texts = new Set();
  for (const q of items) {
    const id = q?.id || '(missing id)';
    const fail = (msg) => errors.push(`${id}: ${msg}`);
    stats.total++;
    if (!q || typeof q !== 'object') { fail('not an object'); continue; }
    if (!q.id || ids.has(q.id)) fail('missing or duplicate id');
    ids.add(q.id);
    if (!SEED_SUBJECTS.includes(q.subject)) fail(`unknown subject "${q.subject}"`);
    if (q.exams !== undefined && (!Array.isArray(q.exams) || !q.exams.length
      || q.exams.some((e) => !['JAMB', 'WAEC'].includes(e)))) {
      fail(`bad exams tag ${JSON.stringify(q.exams)}`);
    }
    if (curriculumConcepts && q.curriculum_concept
      && !curriculumConcepts.has(`${q.subject}::${q.curriculum_concept}`)) {
      fail(`curriculum_concept "${q.curriculum_concept}" not in ${q.subject} curriculum`);
    }
    stats.bySubject[q.subject] = (stats.bySubject[q.subject] || 0) + 1;
    if (!DIFFICULTIES.includes(q.difficulty)) fail(`unknown difficulty "${q.difficulty}"`);
    stats.byDifficulty[q.difficulty] = (stats.byDifficulty[q.difficulty] || 0) + 1;
    for (const field of ['topic', 'concept', 'curriculum_topic', 'curriculum_concept']) {
      if (!String(q[field] || '').trim()) fail(`missing ${field} tag`);
    }
    if (q.provenance !== 'authored_practice') fail(`provenance must be authored_practice, got "${q.provenance}"`);
    if (!/original/i.test(q.source_label || '') || !/not a past question/i.test(q.source_label || '')) {
      fail('source_label must state original practice / not a past question');
    }
    const text = String(q.question_text || '').trim();
    if (text.length < 10) fail('question_text too short');
    const textKey = normalizeText(text);
    if (texts.has(textKey)) fail('duplicate question text');
    texts.add(textKey);
    if (!Array.isArray(q.options) || q.options.length !== 4) { fail('must have exactly 4 options'); continue; }
    const opts = q.options.map((o) => String(o ?? '').trim());
    if (opts.some((o) => !o)) fail('empty option');
    if (new Set(opts.map(normalizeOption)).size !== 4) fail('options are not distinct');
    if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index > 3) {
      fail('correct_index outside 0-3');
      continue;
    }
    const explanation = String(q.explanation || '');
    if (explanation.length < 80) fail('explanation too short to be a worked solution');
    if (!explanation.includes('Why the others fail:')) fail('explanation lacks why-distractors-fail section');

    // Independent solve-check.
    const verify = q.verify;
    if (!verify || (verify.kind !== 'numeric' && verify.kind !== 'key')) {
      fail('missing verify block');
    } else if (verify.kind === 'key') {
      stats.keyChecked++;
      if (opts[q.correct_index] !== verify.answer) {
        fail(`keyed option "${opts[q.correct_index]}" != reviewed answer "${verify.answer}"`);
      }
    } else {
      stats.numericChecked++;
      let expected;
      try {
        expected = evaluateExpr(verify.expr);
      } catch (e) {
        fail(`verify.expr "${verify.expr}" does not evaluate: ${e.message}`);
        continue;
      }
      const tol = Math.max(0.01, Math.abs(expected) * 0.005);
      const values = opts.map(extractOptionNumber);
      if (values.some((v) => v === null)) {
        fail('numeric item has a non-numeric option');
        continue;
      }
      if (Math.abs(values[q.correct_index] - expected) > tol) {
        fail(`keyed option ${values[q.correct_index]} != re-derived ${expected} from "${verify.expr}"`);
      }
      values.forEach((v, i) => {
        if (i !== q.correct_index && Math.abs(v - expected) <= tol) {
          fail(`distractor ${i} ("${opts[i]}") also matches re-derived answer ${expected}`);
        }
      });
    }
  }

  // Answer-position balance: no letter should dominate (students spot patterns).
  if (stats.total >= 40) {
    const counts = [0, 0, 0, 0];
    for (const q of items) if (Number.isInteger(q?.correct_index)) counts[q.correct_index]++;
    counts.forEach((c, i) => {
      if (c / stats.total > 0.4) errors.push(`answer position ${'ABCD'[i]} holds ${c}/${stats.total} keys (>40%)`);
    });
    stats.byCorrectIndex = counts;
  }
  return { ok: errors.length === 0, errors, stats };
}
