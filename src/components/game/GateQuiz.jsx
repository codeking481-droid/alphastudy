import React, { useMemo } from "react";
import { ChevronLeft, Lock } from "lucide-react";
import { GATE_PASS_PCT, QuizRunner, displaySubject, gateOutcome, normalizeQ, pickSeed } from "./shared.jsx";

/**
 * Real-time timed gate for one subtopic node. Questions come from the
 * seed bank matched to the concept/topic, falling back to the subject
 * pool (labelled). Pass >= 70% unlocks the next subtopic.
 */
export default function GateQuiz({ journey, topic, node, onResult, onBack, onLesson }) {
  const { questions, scope } = useMemo(() => {
    const picked = pickSeed({
      subject: journey.subject, concept: node.name, topic: topic?.name,
      count: 5, exam: journey.exam,
      // Prefer short questions: long passages bury the options and
      // test reading stamina instead of this subtopic.
      preferShort: true,
    });
    return { questions: picked.questions.map((q) => normalizeQ(q, journey.subject)), scope: picked.scope };
  }, [journey.subject, journey.exam, node.name, topic?.name]);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back to subtopics"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="text-sm font-bold uppercase tracking-widest text-gray-500">Step 8 · Gate quiz</p>
      </div>
      <div className="mb-5 rounded-3xl border border-emerald-500/25 bg-emerald-600/10 px-5 py-4 text-sm text-gray-700">
        <p className="flex items-start gap-2">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>
            Score <strong className="text-white">{GATE_PASS_PCT}% or more</strong> to unlock the next subtopic.
            Below that, you relearn this one first — that&apos;s how gaps actually close.
            {scope === "subject" && " Questions are drawn from the wider subject bank for this gate."}
          </span>
        </p>
      </div>
      {questions.length ? (
        <QuizRunner questions={questions} secondsPerQuestion={60} instantFeedback
          title={`Quiz: ${node.name}`}
          subtitle={`${displaySubject(journey.exam, journey.subject)} · ${topic?.name || ""}`}
          onFinish={({ rows, correct, total }) => {
            const outcome = gateOutcome(correct, total);
            onResult({ ...outcome, rows, questions });
          }} />
      ) : (
        <div className="game-card p-6 text-center">
          <p className="font-bold text-white">No gate questions in the bank for this subtopic yet.</p>
          <p className="mt-2 text-sm text-gray-400">Learn it properly with the lesson and practice — the gate opens as questions land. We won&apos;t invent a pass.</p>
          <button type="button" onClick={() => onLesson?.(node)} className="game-btn mt-5">Open the lesson</button>
        </div>
      )}
    </div>
  );
}
