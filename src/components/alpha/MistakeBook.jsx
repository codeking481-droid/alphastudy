import React, { useMemo } from "react";
import {
  NotebookPen, BookOpen, Route, Calculator, Eye, Timer, Dices,
  AlertTriangle, ArrowRight, CheckCircle2,
} from "lucide-react";
import { groupMistakes, mistakeInsight, buildRetryQueue, retryStep } from "@/lib/mistakeBook";

const TYPE_ICONS = {
  concept: BookOpen,
  method: Route,
  calculation: Calculator,
  misread: Eye,
  time: Timer,
  guess: Dices,
  confident: AlertTriangle,
};

/**
 * Mistake notebook v2: mistakes grouped by error type (concept / method /
 * calculation / misread / time / guess / confident-wrong), the top-leak
 * insight sentence, and retry launch buttons. Retry steps use the
 * DailyMission launch shape { kind:'practice', concept, subject, exam,
 * reason:'mistake_retry', errorType } via onRetry(step).
 *
 * Honest empty/small states: no mistakes says so plainly; the insight
 * refuses to name a pattern from fewer than 3 mistakes (mistakeBook.js).
 *
 * @param {{ mistakes?: any[], onRetry: (step: any) => void }} props
 */
export default function MistakeBook({ mistakes = [], onRetry }) {
  const { total, groups } = useMemo(() => groupMistakes(mistakes || []), [mistakes]);
  const insight = useMemo(() => mistakeInsight(mistakes || []), [mistakes]);
  const queue = useMemo(() => buildRetryQueue(mistakes || [], { limit: 10 }), [mistakes]);
  const dueCount = queue.filter((item) => item.due).length;

  return (
    <section
      aria-label="Mistake notebook"
      className="shrink-0 border-b bg-gradient-to-r from-rose-50/70 via-background to-amber-50/70"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <NotebookPen className="w-4 h-4 text-rose-600" />
            Mistake notebook
            {total > 0 && (
              <span className="text-[11px] font-medium text-muted-foreground">
                {total} mistake{total === 1 ? "" : "s"} logged
              </span>
            )}
          </h2>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => onRetry(queue[0].step)}
              className="ml-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-11 rounded-full bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98] transition shadow-sm max-w-full"
            >
              <span className="truncate">
                Retry {dueCount > 0 ? `${dueCount} due` : "mistakes"} — start with {queue[0].concept || "your top mistake"}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>

        {total === 0 ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            No mistakes logged yet. When you miss a question it lands here, sorted by
            why it happened — so you fix the real cause, not just the answer.
          </p>
        ) : (
          <>
            {insight && <p className="text-xs mt-1.5 leading-relaxed">{insight}</p>}
            <ul className="grid gap-1.5 mt-2.5">
              {groups.map((group) => {
                const Icon = TYPE_ICONS[group.type] || BookOpen;
                const step = retryStep(mistakes, { type: group.type });
                return (
                  <li key={group.type} className="rounded-xl border bg-card/80 px-2.5 py-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                        group.type === "confident"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-700"
                      }`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2">
                          <span className="text-xs font-semibold">{group.label}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {group.count} · {Math.round(group.share * 100)}%
                          </span>
                        </span>
                        <span
                          className="block h-1.5 rounded-full bg-muted mt-1 overflow-hidden"
                          role="img"
                          aria-label={`${group.label}: ${group.count} of ${total} mistakes`}
                        >
                          <span
                            className={`block h-full rounded-full ${group.type === "confident" ? "bg-rose-500" : "bg-amber-500"}`}
                            style={{ width: `${Math.max(4, Math.round(group.share * 100))}%` }}
                          />
                        </span>
                        <span className="block text-[11px] text-muted-foreground mt-1">{group.advice}</span>
                        {group.concepts.length > 0 && (
                          <span className="flex flex-wrap gap-1 mt-1">
                            {group.concepts.slice(0, 4).map((c) => (
                              <span
                                key={`${c.subject || ""}::${c.concept}`}
                                className="text-[10px] font-medium bg-muted rounded-full px-1.5 py-px truncate max-w-full"
                                title={c.concept}
                              >
                                {c.concept}{c.count > 1 ? ` ×${c.count}` : ""}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      {step && (
                        <button
                          type="button"
                          onClick={() => onRetry(step)}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 min-h-11 rounded-full border bg-background hover:border-rose-300 active:scale-[0.98] transition shrink-0"
                        >
                          Retry <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <details className="mt-1.5">
                      <summary className="text-[11px] font-medium text-muted-foreground cursor-pointer min-h-8 inline-flex items-center">
                        See recent {group.label.toLowerCase()} mistakes
                      </summary>
                      <ul className="grid gap-1 mt-1">
                        {group.mistakes.slice(-3).reverse().map((m, i) => (
                          <li key={i} className="text-[11px] rounded-lg bg-muted/50 px-2 py-1.5">
                            <span className="font-medium">{m.concept || "Mistake"}</span>
                            {m.questionText ? <span className="block truncate" title={m.questionText}>{m.questionText}</span> : null}
                            {(m.studentAnswer || m.correctAnswer) && (
                              <span className="block text-muted-foreground truncate">
                                You: {m.studentAnswer || "—"} · Correct: {m.correctAnswer || "—"}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
