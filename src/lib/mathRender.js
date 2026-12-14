// KaTeX rendering — kept in its own module so the (large) KaTeX bundle is
// only loaded with the lazy portal chunks, not the initial app bundle.
import katex from 'katex';

/**
 * Render one TeX fragment to HTML with KaTeX. Returns null on any parse
 * failure so callers fall back to the literal source text — a broken formula
 * must never blank a lesson. `trust:false` keeps \href etc. inert.
 */
export function renderMathHtml(tex, { displayMode = false } = {}) {
  try {
    return katex.renderToString(String(tex ?? ''), {
      displayMode,
      throwOnError: true,
      trust: false,
      strict: 'ignore',
    });
  } catch {
    return null;
  }
}
