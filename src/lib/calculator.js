// ============================================================================
// ON-SCREEN SCIENTIFIC CALCULATOR (Phase 4) — safe expression evaluator
// ============================================================================
// Mirrors the basic scientific calculator allowed in UTME CBT: arithmetic,
// powers/roots, trig (DEGREES, like the exam calculator), log/ln, pi/e,
// factorial. Implemented as a tokenizer + recursive-descent parser — never
// eval(), so nothing typed or pasted can execute code.
//
// Grammar:
//   expr    := term (('+' | '-') term)*
//   term    := factor (('*' | '/' | '×' | '÷' | implicit) factor)*
//   factor  := unary ('^' factor)?          (power, right-associative)
//   unary   := ('-' | '+') unary | postfix
//   postfix := primary ('!' | '%')*
//   primary := number | constant | function '(' expr ')' | '(' expr ')'
// Implicit multiplication (2pi, 3(1+2), 2sin(30)) is supported because
// students type it that way under time pressure.
// ============================================================================

const CONSTANTS = { pi: Math.PI, 'π': Math.PI, e: Math.E };
const FUNCTIONS = {
  sin: (x) => Math.sin((x * Math.PI) / 180),
  cos: (x) => Math.cos((x * Math.PI) / 180),
  tan: (x) => Math.tan((x * Math.PI) / 180),
  asin: (x) => (Math.asin(x) * 180) / Math.PI,
  acos: (x) => (Math.acos(x) * 180) / Math.PI,
  atan: (x) => (Math.atan(x) * 180) / Math.PI,
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  sqrt: (x) => Math.sqrt(x),
  '√': (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
};

function tokenize(input) {
  const tokens = [];
  const s = String(input || '');
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dots = 0;
      while (j < s.length && /[0-9.]/.test(s[j])) {
        if (s[j] === '.') dots++;
        j++;
      }
      // Scientific notation: 1.5e3 / 2E-4 (only when digits follow the e).
      if ((s[j] === 'e' || s[j] === 'E') && /[0-9]/.test(s[j + 1] || '') ||
          ((s[j] === 'e' || s[j] === 'E') && (s[j + 1] === '-' || s[j + 1] === '+') && /[0-9]/.test(s[j + 2] || ''))) {
        j++;
        if (s[j] === '-' || s[j] === '+') j++;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
      }
      const text = s.slice(i, j);
      const value = Number(text);
      if (dots > 1 || !Number.isFinite(value)) throw new Error(`Bad number: ${text}`);
      tokens.push({ type: 'number', value });
      i = j;
      continue;
    }
    if (/[a-zA-Zπ√]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      const word = j > i ? s.slice(i, j).toLowerCase() : ch;
      if (j === i) j = i + 1;
      if (word in FUNCTIONS) tokens.push({ type: 'function', value: word });
      else if (word in CONSTANTS) tokens.push({ type: 'number', value: CONSTANTS[word] });
      else throw new Error(`Unknown name: ${word}`);
      i = j;
      continue;
    }
    if ('+-*/^()%!'.includes(ch)) { tokens.push({ type: ch }); i++; continue; }
    if (ch === '×') { tokens.push({ type: '*' }); i++; continue; }
    if (ch === '÷') { tokens.push({ type: '/' }); i++; continue; }
    if (ch === '−') { tokens.push({ type: '-' }); i++; continue; }
    throw new Error(`Unexpected character: ${ch}`);
  }
  return tokens;
}

function factorial(n) {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Factorial needs a whole number 0–170');
  let result = 1;
  for (let k = 2; k <= n; k++) result *= k;
  return result;
}

/**
 * Evaluate an arithmetic expression. Returns a finite number or throws
 * Error with a student-readable message. Trig is in degrees.
 */
export function evaluateExpression(input) {
  const tokens = tokenize(input);
  if (!tokens.length) throw new Error('Nothing to calculate');
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr() {
    let value = parseTerm();
    while (peek()?.type === '+' || peek()?.type === '-') {
      const op = next().type;
      const rhs = parseTerm();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }
  function startsFactor(token) {
    return token && (token.type === 'number' || token.type === 'function' || token.type === '(');
  }
  function parseTerm() {
    let value = parseFactor();
    for (;;) {
      const token = peek();
      if (token?.type === '*' || token?.type === '/') {
        next();
        const rhs = parseFactor();
        if (token.type === '/' && rhs === 0) throw new Error('Division by zero');
        value = token.type === '*' ? value * rhs : value / rhs;
      } else if (startsFactor(token)) {
        value *= parseFactor(); // implicit multiplication: 2pi, 3(1+2)
      } else {
        return value;
      }
    }
  }
  function parseFactor() {
    // Unary minus binds looser than power: -2^2 = -(2^2) = -4, while
    // 2^-2 still works because the exponent is itself a factor.
    if (peek()?.type === '-') { next(); return -parseFactor(); }
    if (peek()?.type === '+') { next(); return parseFactor(); }
    const base = parsePostfix();
    if (peek()?.type === '^') {
      next();
      return Math.pow(base, parseFactor()); // right-associative
    }
    return base;
  }
  function parsePostfix() {
    let value = parsePrimary();
    while (peek()?.type === '!' || peek()?.type === '%') {
      const op = next().type;
      value = op === '!' ? factorial(value) : value / 100;
    }
    return value;
  }
  function parsePrimary() {
    const token = next();
    if (!token) throw new Error('Expression ends too soon');
    if (token.type === 'number') return token.value;
    if (token.type === 'function') {
      if (peek()?.type !== '(') throw new Error(`${token.value} needs ( ... )`);
      next();
      const arg = parseExpr();
      if (peek()?.type !== ')') throw new Error('Missing closing bracket');
      next();
      const value = FUNCTIONS[token.value](arg);
      if (!Number.isFinite(value)) throw new Error(`${token.value}(${arg}) is undefined`);
      return value;
    }
    if (token.type === '(') {
      const value = parseExpr();
      if (peek()?.type !== ')') throw new Error('Missing closing bracket');
      next();
      return value;
    }
    throw new Error(`Unexpected "${token.type}"`);
  }

  const result = parseExpr();
  if (pos < tokens.length) throw new Error('Could not read the whole expression');
  if (!Number.isFinite(result)) throw new Error('Result is undefined');
  return result;
}

/** Display formatting: trim float noise, keep useful precision. */
export function formatCalcResult(value) {
  if (!Number.isFinite(value)) return 'Error';
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
  const rounded = Math.round(value * 1e10) / 1e10;
  if (Math.abs(rounded) >= 1e12 || (rounded !== 0 && Math.abs(rounded) < 1e-9)) {
    return rounded.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return String(rounded);
}
