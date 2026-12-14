import React, { useState } from "react";
import { Check, ChevronDown, Lock, Play } from "lucide-react";
import { ProgressBar, displaySubject, formatProgressPct, gateKey } from "./shared.jsx";

/** Topic state with gate-pass overlay: a passed gate completes its node
 *  even before mastery evidence catches up (finishable by design). */
export function topicState(topic, journey, gatesPassed = {}) {
  const nodes = topic.nodes || [];
  const done = nodes.filter((n) => ["proficient", "mastered"].includes(n.state)
    || gatesPassed[gateKey(journey.exam, journey.subject, n.name)]).length;
  const started = nodes.some((n) => n.state !== "locked" && n.state !== "available") || done > 0;
  return {
    done, total: nodes.length,
    pct: nodes.length ? Math.round((done / nodes.length) * 100) : 0,
    complete: nodes.length > 0 && done === nodes.length,
    started,
  };
}

export default function TopicPath({ journeys = [], gatesPassed = {}, overall = 0, onOpenTopic, onBack }) {
  const [openSubject, setOpenSubject] = useState(journeys[0]?.subject || null);
  const totalTopics = journeys.reduce((a, j) => a + (j.topics?.length || 0), 0);
  const doneTopics = journeys.reduce((a, j) => a + (j.topics || []).filter((t) => topicState(t, j, gatesPassed).complete).length, 0);
  return (
    <div>
      <div className="mb-1 flex items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back to home"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white">
            <ChevronDown className="h-5 w-5 rotate-90" aria-hidden="true" />
          </button>
        )}
        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
          {journeys[0]?.exam || "WAEC"} Path — Topics
        </h1>
      </div>
      <p className="mb-2 text-sm font-semibold text-emerald-400">
        Topic {Math.min(doneTopics + 1, Math.max(totalTopics, 1))}/{totalTopics} · {formatProgressPct(overall)}% progress
      </p>
      <ProgressBar pct={overall} />
      <p className="mb-5 mt-2 text-sm text-gray-400">Locked topics unlock once the previous topic is completed. Pass each gate quiz at 70%+ to move on.</p>

      <div className="grid gap-4">
        {journeys.map((journey) => {
          const open = openSubject === journey.subject;
          const jDone = (journey.topics || []).filter((t) => topicState(t, journey, gatesPassed).complete).length;
          // Sequential lock: first incomplete topic is current; later ones
          // stay locked unless the student already has evidence in them.
          let currentSeen = false;
          const rows = (journey.topics || []).map((topic) => {
            const st = topicState(topic, journey, gatesPassed);
            let state;
            if (st.complete) state = "completed";
            else if (!currentSeen) { state = "current"; currentSeen = true; }
            else state = st.started ? "current" : "locked";
            return { topic, st, state };
          });
          return (
            <section key={journey.subject} className="game-card overflow-hidden" aria-label={displaySubject(journey.exam, journey.subject)}>
              <button type="button" onClick={() => setOpenSubject(open ? null : journey.subject)}
                aria-expanded={open}
                className="flex min-h-16 w-full items-center gap-3 px-5 py-4 text-left">
                <span className="flex-1">
                  <span className="block text-lg font-extrabold text-white">{displaySubject(journey.exam, journey.subject)}</span>
                  <span className="text-sm text-gray-400">
                    {journey.topics?.length ? `Topic ${jDone}/${journey.topics.length} complete` : "Curriculum for this subject is being added — check back soon."}
                  </span>
                </span>
                <span className="text-sm font-extrabold text-emerald-400">{journey.totals?.progressPct ?? 0}%</span>
                <ChevronDown className={`h-5 w-5 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {open && (
                <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
                  {rows.map(({ topic, st, state }, i) => (
                    <button key={topic.name} type="button" disabled={state === "locked"}
                      onClick={() => onOpenTopic(journey, topic)}
                      aria-label={state === "locked"
                        ? `Topic ${i + 1}: ${topic.name}, locked. Complete previous topic to unlock`
                        : `Topic ${i + 1}: ${topic.name}, ${state}, ${st.pct} percent`}
                      className={`relative min-h-36 rounded-3xl border p-5 text-left transition active:scale-[0.99] ${state === "completed"
                        ? "border-emerald-500/60 bg-game-gradient text-white"
                        : state === "current" ? "border-emerald-500 bg-[#1A2420] hover:bg-[#1E2A24]"
                        : "cursor-not-allowed border-white/5 bg-[#101915] opacity-75"}`}>
                      <span className="absolute right-4 top-4" aria-hidden="true">
                        {state === "completed" ? <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25"><Check className="h-5 w-5" /></span>
                          : state === "locked" ? <Lock className="h-6 w-6 text-gray-400" />
                          : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600/25 text-emerald-800"><Play className="h-4 w-4" /></span>}
                      </span>
                      <span className={`block pr-10 font-extrabold leading-snug ${state === "completed" ? "text-white" : "text-white"}`}>
                        Topic {i + 1}: {topic.name}
                      </span>
                      <span className={`mt-1 block text-xs font-extrabold uppercase tracking-wide ${state === "completed" ? "text-emerald-50" : state === "current" ? "text-emerald-400" : "text-gray-400"}`}>
                        {state === "completed" ? "Completed ✓" : state === "current" ? `In progress · ${st.done}/${st.total} subtopics · ${st.pct}%` : "Locked"}
                      </span>
                      <span className={`mt-2 block text-sm ${state === "completed" ? "text-emerald-50/90" : "text-gray-400"}`}>
                        {state === "locked" ? "Complete previous topic to unlock"
                          : (topic.nodes || []).slice(0, 3).map((n) => n.name).join(" · ")}
                      </span>
                    </button>
                  ))}
                  {!rows.length && (
                    <p className="px-1 pb-2 text-sm text-gray-400">
                      No topics loaded for this subject yet. Your other subjects are ready — start there and this one joins your path as its curriculum lands.
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
