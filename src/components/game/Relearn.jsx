import React from "react";
import { AlertTriangle, CheckCircle2, Lock, XCircle } from "lucide-react";
import { GATE_PASS_PCT, PrimaryButton } from "./shared.jsx";

/**
 * Gate failure screen (reference Step 8): red result banner, per-question
 * correct/incorrect with explanations, relearn required before retry.
 * The next topic stays locked until the gate is passed.
 */
export default function Relearn({ node, topic, result, onRelearn, onBack }) {
  const rows = result?.rows || [];
  return (
    <div>
      <p className="mb-3 text-sm font-bold uppercase tracking-widest text-gray-500">Step 8 · Gate result</p>
      <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Quiz: {node.name}</h1>
      <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-center font-extrabold text-white" role="alert">
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        Result: {result.correct}/{result.total} correct · {result.pct}% · Failed
      </div>
      <p className="mt-3 text-center text-sm text-gray-400">
        You need {GATE_PASS_PCT}% to pass. This is not failure — it&apos;s a map of exactly what to fix.
      </p>

      <div className="mt-5 grid gap-3">
        {rows.map((r, i) => (
          <article key={i} className={`game-card p-5 ${r.isCorrect ? "border-emerald-500/40" : "border-rose-500/40"}`}>
            <p className="flex items-start gap-2.5 font-semibold text-white">
              {r.isCorrect
                ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />}
              <span>{r.question.question_text}</span>
            </p>
            <p className={`mt-2 pl-8 font-bold ${r.isCorrect ? "text-emerald-400" : "text-rose-400"}`}>
              {r.isCorrect ? "Correct" : `Incorrect${r.student != null ? ` — you chose “${r.question.options[r.student]}”` : " — no answer"}`}
            </p>
            {!r.isCorrect && (
              <p className="mt-1 pl-8 text-sm text-gray-600">
                Correct answer: <strong className="text-white">{r.question.options[r.question.correct_index]}</strong>
              </p>
            )}
            {r.question.explanation && <p className="mt-2 pl-8 text-sm leading-relaxed text-gray-400">{r.question.explanation}</p>}
          </article>
        ))}
      </div>

      <div className="mt-6 rounded-3xl border border-white/5 bg-[#101915] p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
          <Lock className="h-5 w-5 text-amber-400" aria-hidden="true" />
          Relearn required to unlock the next topic
        </h2>
        <p className="mt-2 text-gray-400">
          Review the lesson on <strong className="text-white">{node.name}</strong>
          {topic ? <> in {topic.name}</> : null}, practise again, then retake the gate.
          The next topic stays locked until you pass.
        </p>
        <div className="mt-5">
          <PrimaryButton onClick={onRelearn}>Relearn now</PrimaryButton>
        </div>
        <button type="button" onClick={onBack} className="game-btn-ghost mt-3 w-full">
          Back to subtopics
        </button>
      </div>
    </div>
  );
}
