import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import MathText from "./MathText";
import { parseClozeSegments } from "@/lib/teaching";

const FORMAT_LABELS = {
  passage: "Comprehension passage",
  cloze: "Cloze passage",
  novel: "Prescribed novel",
  registers: "Registers",
};

/**
 * English format context above the question stem: shared comprehension
 * passage (collapsible, stays available across its questions), cloze text
 * with the active gap highlighted, novel/register context lines.
 * Renders nothing for standard items.
 *
 * @param {{question:any}} props
 */
export default function EnglishContext({ question: q }) {
  const [open, setOpen] = useState(true);
  if (!q || !q.format || q.format === "standard") {
    return q?.context ? (
      <div className="mb-4 rounded-xl border bg-muted/40 px-4 py-3 text-sm leading-relaxed">
        <MathText text={q.context} />
      </div>
    ) : null;
  }

  return (
    <div className="mb-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 mb-1.5">
        {FORMAT_LABELS[q.format] || q.format}
        {q.format === "registers" && q.register ? ` · ${q.register}` : ""}
        {q.format === "cloze" && q.gap_number ? ` · gap ${q.gap_number}` : ""}
      </div>

      {q.format === "passage" && q.passage?.text && (
        <div className="rounded-xl border bg-muted/40">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium"
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            {q.passage.title || "Read the passage and answer the questions that follow"}
            {open ? <ChevronUp className="w-4 h-4 ml-auto" /> : <ChevronDown className="w-4 h-4 ml-auto" />}
          </button>
          {open && (
            <div className="max-h-64 overflow-y-auto px-4 pb-4 text-sm leading-relaxed whitespace-pre-line">
              <MathText text={q.passage.text} />
            </div>
          )}
        </div>
      )}

      {q.format === "cloze" && q.cloze_text && (
        <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm leading-loose">
          {parseClozeSegments(q.cloze_text, q.gap_number).map((seg, i) =>
            seg.type === "text" ? (
              <MathText key={i} text={seg.value} />
            ) : (
              <span
                key={i}
                className={`mx-0.5 inline-block min-w-10 rounded px-1 text-center font-mono text-xs align-middle ${
                  seg.active
                    ? "bg-indigo-600 text-white font-bold"
                    : "bg-muted text-muted-foreground border"
                }`}
              >
                {seg.number}
              </span>
            )
          )}
        </div>
      )}

      {q.format === "novel" && q.novel?.title && (
        <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm">
          <span className="font-medium">{q.novel.title}</span>
          {q.novel.author ? <span className="text-muted-foreground"> — {q.novel.author}</span> : null}
          {q.novel.chapter ? <span className="text-muted-foreground"> · {q.novel.chapter}</span> : null}
          {q.context ? <MathText text={q.context} className="block mt-2 leading-relaxed" as="div" /> : null}
        </div>
      )}

      {q.format === "registers" && q.context && (
        <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm leading-relaxed">
          <MathText text={q.context} />
        </div>
      )}
    </div>
  );
}
