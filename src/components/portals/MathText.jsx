import React from "react";
import "katex/dist/katex.min.css";
import { splitMathSegments } from "@/lib/teaching";
import { renderMathHtml } from "@/lib/mathRender";

/**
 * Renders text with KaTeX maths: $inline$ and $$block$$ TeX become typeset
 * maths; everything else (including currency and broken TeX) stays readable
 * plain text. Only KaTeX's own output HTML is injected (trust:false in
 * renderMathHtml), never raw model/user HTML.
 *
 * @param {{text?: any, className?: string, as?: string}} props
 */
export default function MathText({ text, className, as: TagProp = "span" }) {
  const Tag = /** @type {any} */ (TagProp);
  const segments = splitMathSegments(text ?? "");
  if (!segments.some((s) => s.type !== "text")) {
    return <Tag className={className}>{String(text ?? "")}</Tag>;
  }
  return (
    <Tag className={className}>
      {segments.map((seg, i) => {
        if (seg.type === "text") return <React.Fragment key={i}>{seg.value}</React.Fragment>;
        const html = renderMathHtml(seg.value, { displayMode: seg.type === "block" });
        if (!html) {
          // Safe fallback: show the literal source rather than a blank.
          return (
            <React.Fragment key={i}>
              {seg.type === "block" ? `$$${seg.value}$$` : `$${seg.value}$`}
            </React.Fragment>
          );
        }
        return seg.type === "block" ? (
          <span
            key={i}
            className="block my-2 overflow-x-auto text-center"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
        );
      })}
    </Tag>
  );
}
