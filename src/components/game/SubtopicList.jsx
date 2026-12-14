import React from "react";
import { Check, ChevronLeft, ChevronRight, Lightbulb, Lock, Play } from "lucide-react";
import { PrimaryButton, Ring, displaySubject, topicNodeRows } from "./shared.jsx";

// nodeState lives in shared.jsx so Continue home (findCurrentNode)
// and this list's "Now" can never disagree again.
export { nodeState } from "./shared.jsx";

export default function SubtopicList({ journey, topic, gatesPassed = {}, onStart, onGate, onBack }) {
  const rows = topicNodeRows(journey, topic, gatesPassed);
  const current = rows.find((r) => r.state === "in_progress" || r.state === "now") || rows[0];
  const doneCount = rows.filter((r) => r.state === "completed").length;
  const topicPct = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back to topics"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="flex flex-wrap items-center gap-1 text-sm font-semibold text-gray-400" aria-label="Breadcrumb">
          <span>{displaySubject(journey.exam, journey.subject)}</span>
          <ChevronRight className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span>{topic.name}</span>
          <ChevronRight className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span className="text-emerald-400">Subtopics</span>
        </p>
      </div>
      <h1 className="text-3xl font-extrabold text-emerald-400">Topic Deep Dive</h1>
      <p className="mt-1 text-sm font-bold uppercase tracking-widest text-gray-500">Step 7 · {topicPct}% of this topic complete</p>
      <h2 className="mb-4 mt-5 text-xl font-extrabold text-white">
        <span className="border-b-2 border-emerald-500 pb-1">{topic.name}</span> · Subtopics
      </h2>

      <div className="grid gap-3">
        {rows.map(({ node, state, pct }) => (
          <div key={node.id || node.name}
            className={`game-card flex items-center gap-4 px-5 py-4 ${state === "in_progress" || state === "now" ? "border-emerald-500/60" : ""} ${state === "locked" ? "opacity-70" : ""}`}>
            {state === "completed" ? (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-game-gradient text-white" aria-hidden="true"><Check className="h-6 w-6" /></span>
            ) : state === "locked" ? (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-gray-400" aria-hidden="true"><Lock className="h-5 w-5" /></span>
            ) : (
              <Ring pct={pct} size={52} stroke={5}><span className="text-[11px] font-extrabold text-emerald-400">{pct}%</span></Ring>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-snug text-white">{node.name}</p>
              <p className={`text-sm font-semibold ${state === "completed" ? "text-emerald-400" : "text-gray-400"}`}>
                {state === "completed" ? "Completed · 100%"
                  : state === "in_progress" ? `In Progress · ${pct}%`
                  : state === "now" ? "Now — your next step"
                  : "Locked · Complete previous to unlock"}
              </p>
              {(state === "now" || state === "in_progress") && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onStart(node)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-game-gradient px-4 py-2 text-sm font-bold text-white transition active:scale-[0.98]">
                    <Play className="h-4 w-4" aria-hidden="true" /> {state === "in_progress" ? "Continue lesson" : "Start lesson"}
                  </button>
                  <button type="button" onClick={() => onGate(node)}
                    className="inline-flex min-h-11 items-center rounded-full border border-emerald-500/60 px-4 py-2 text-sm font-bold text-emerald-800 transition hover:bg-emerald-600/15 active:scale-[0.98]">
                    Take gate quiz
                  </button>
                </div>
              )}
              {state === "completed" && (
                <button type="button" onClick={() => onStart(node)}
                  className="mt-2 text-sm font-bold text-emerald-400 underline-offset-2 hover:underline">
                  Review again
                </button>
              )}
            </div>
            {state === "completed" && <Ring pct={100} size={56} stroke={5}><span className="text-xs font-extrabold text-emerald-400">100%</span></Ring>}
            {state === "now" && <span className="shrink-0 rounded-full border border-emerald-500 px-3 py-1 text-xs font-extrabold text-emerald-800">Now</span>}
          </div>
        ))}
        {!rows.length && <p className="game-card p-6 text-gray-600">No subtopics loaded for this topic yet.</p>}
      </div>

      <p className="mt-4 flex items-start gap-2.5 rounded-3xl border border-emerald-500/20 bg-emerald-600/10 px-5 py-4 text-sm text-gray-700">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
        <span>Tip: learn the lesson, practise, then pass the gate quiz at 70%+ to unlock the next subtopic. Finish this to unlock the quiz.</span>
      </p>
      {current && (
        <div className="mt-5">
          <PrimaryButton onClick={() => onStart(current.node)}>
            {current.state === "completed" ? "Review" : "Start"} — {current.node.name}
          </PrimaryButton>
        </div>
      )}
    </div>
  );
}
