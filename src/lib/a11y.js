// Accessibility preferences + read-aloud — local, private, no account.
//
// Toggles persist in localStorage and apply as classes on <html>
// (scoped CSS appended in src/index.css):
//   .a11y-large-text — bigger root font size
//   .a11y-dyslexia   — letter/word/line spacing + a plainer font stack
// Read-aloud uses the phone's built-in speechSynthesis when present and
// degrades to a plain `false` when it is not — never throws.

export const A11Y_STORAGE_KEY = 'alpha_a11y_prefs_v1';
export const A11Y_CLASSES = { largeText: 'a11y-large-text', dyslexia: 'a11y-dyslexia' };

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function normalizeA11yPrefs(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  return { largeText: p.largeText === true, dyslexia: p.dyslexia === true };
}

export function loadA11yPrefs(storage = defaultStorage()) {
  if (!storage) return normalizeA11yPrefs(null);
  try {
    return normalizeA11yPrefs(JSON.parse(storage.getItem(A11Y_STORAGE_KEY) || 'null'));
  } catch {
    return normalizeA11yPrefs(null);
  }
}

export function saveA11yPrefs(prefs, storage = defaultStorage()) {
  const clean = normalizeA11yPrefs(prefs);
  if (storage) {
    try { storage.setItem(A11Y_STORAGE_KEY, JSON.stringify(clean)); } catch { /* blocked storage */ }
  }
  return clean;
}

/** Apply prefs to a document (defaults to the real one). Returns prefs. */
export function applyA11yPrefs(prefs, doc = typeof document !== 'undefined' ? document : null) {
  const clean = normalizeA11yPrefs(prefs);
  const root = doc?.documentElement;
  if (root?.classList) {
    root.classList.toggle(A11Y_CLASSES.largeText, clean.largeText);
    root.classList.toggle(A11Y_CLASSES.dyslexia, clean.dyslexia);
  }
  return clean;
}

/** Load + apply in one call (app start / toggle mount).
 * @param {{ storage?: any, doc?: any }} [opts] */
export function initA11y({ storage = defaultStorage(), doc } = {}) {
  return applyA11yPrefs(loadA11yPrefs(storage), doc);
}

// ── Read aloud ──────────────────────────────────────────────────────────

export function speechSupported(synth = typeof window !== 'undefined' ? window.speechSynthesis : null) {
  return !!(synth && typeof synth.speak === 'function');
}

/** Strip markdown/maths markup so the voice reads words, not symbols. */
export function cleanForSpeech(text) {
  return String(text || '')
    .replace(/\$+([^$]*)\$+/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

/**
 * Speak text aloud. Returns true if speech started, false when
 * unsupported/empty. Injectable synth/utteranceCtor for tests.
 * @param {string} text
 * @param {{ synth?: any, utteranceCtor?: any, rate?: number }} [opts]
 */
export function speak(text, { synth, utteranceCtor, rate = 0.95 } = {}) {
  const engine = synth ?? (typeof window !== 'undefined' ? window.speechSynthesis : null);
  const Utterance = utteranceCtor
    ?? (typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null);
  const clean = cleanForSpeech(text);
  if (!clean || !speechSupported(engine) || typeof Utterance !== 'function') return false;
  try {
    engine.cancel?.();
    const utterance = new Utterance(clean);
    utterance.rate = Math.min(1.5, Math.max(0.5, Number(rate) || 0.95));
    utterance.lang = 'en-NG';
    engine.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(synth = typeof window !== 'undefined' ? window.speechSynthesis : null) {
  try {
    synth?.cancel?.();
    return true;
  } catch {
    return false;
  }
}
