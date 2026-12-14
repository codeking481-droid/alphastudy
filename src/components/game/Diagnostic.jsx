import React, { useEffect, useMemo, useState } from "react";
import { PrimaryButton, ProgressBar, QuizRunner, Ring, StepHeader, displaySubject, levelLabel, normalizeQ, pickSeed, scrollGameToTop } from "./shared.jsx";

/**
 * Quick baseline: 2 real seed-bank questions per chosen subject.
 * Subjects with no bank coverage yet are named honestly, never faked.
 */
export default function Diagnostic({ profile, onDone, onBack }) {
  const subjects = profile?.subjects?.length ? profile.subjects : ["Mathematics", "Use of English"];
  const exam = profile?.exam || "WAEC";
  const { questions, missing } = useMemo(() => {
    const qs = []; const miss = [];
    for (const s of subjects) {
      const { questions: picked } = pickSeed({ subject: s, count: 2, exam });
      if (!picked.length) miss.push(s);
      qs.push(...picked.map((q) => normalizeQ(q, s)));
    }
    return { questions: qs, missing: miss };
  }, [subjects.join("|"), exam]); // eslint-disable-line react-hooks/exhaustive-deps
  const [result, setResult] = useState(null);
  // Result view replaces the quiz in-place: start it at the top.
  useEffect(() => { if (result) scrollGameToTop(); }, [result]);

  if (result) {
    const pct = result.total ? Math.round((result.correct / result.total) * 100) : 0;
    return (
      <div>
        <StepHeader step={3} total={9} title="Diagnostic Test" onBack={onBack} />
        <p className="-mt-2 mb-6 text-center text-gray-400">Your honest baseline — this is where your 0 → 100 climb starts.</p>
        <div className="flex justify-center">
          <Ring pct={pct} size={180} stroke={12}>
            <span className="text-sm text-gray-400">Level:</span>
            <span className="text-xl font-extrabold text-white">{levelLabel(pct)}</span>
            <span className="text-3xl font-extrabold text-emerald-400">{pct}%</span>
            <span className="text-sm text-gray-400">{result.correct}/{result.total} correct</span>
          </Ring>
        </div>
        <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wider text-gray-400">Subject breakdown</h2>
        <div className="grid gap-3">
          {result.bySubject.map((r) => (
            <div key={r.subject} className="game-card px-5 py-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold text-white">{displaySubject(exam, r.subject)}</span>
                <span className="text-lg font-extrabold text-emerald-400">{r.correct}/{r.total}</span>
              </div>
              <ProgressBar pct={r.pct} />
            </div>
          ))}
        </div>
        {missing.length > 0 && (
          <p className="mt-4 rounded-2xl bg-[#1A2420] px-4 py-3 text-sm text-gray-400">
            No diagnostic questions in the bank yet for {missing.map((s) => displaySubject(exam, s)).join(", ")} —
            those subjects start from their first topic instead. We won&apos;t fake a score.
          </p>
        )}
        <div className="mt-7">
          <PrimaryButton onClick={() => onDone(result)}>See your diagnosis</PrimaryButton>
        </div>
        <p className="mt-4 text-center text-sm text-gray-500">Results are based on your answers · Retake anytime from Tools</p>
      </div>
    );
  }

  return (
    <div>
      <StepHeader step={3} total={9} title="Diagnostic Test" onBack={onBack} />
      <p className="-mt-2 mb-6 text-center text-gray-400">
        Quick assessment to map your baseline — {questions.length} questions across your subjects.
        No teaching, no hints: just show us where you are.
      </p>
      {questions.length ? (
        <QuizRunner questions={questions} secondsPerQuestion={60}
          title="See your level" subtitle="Answer honestly — guessing only fools your roadmap"
          onFinish={({ rows, correct, total }) => {
            const byMap = {};
            for (const r of rows) {
              const s = r.question.subject;
              byMap[s] = byMap[s] || { subject: s, correct: 0, total: 0 };
              byMap[s].total += 1;
              if (r.isCorrect) byMap[s].correct += 1;
            }
            const bySubject = Object.values(byMap).map((r) => ({ ...r, pct: r.total ? Math.round((r.correct / r.total) * 100) : 0 }));
            setResult({
              correct, total, pct: total ? Math.round((correct / total) * 100) : 0,
              level: levelLabel(total ? (correct / total) * 100 : 0),
              bySubject, missing, takenAt: new Date().toISOString(),
              rows: rows.map((r) => ({ subject: r.question.subject, topic: r.question.topic, concept: r.question.concept, isCorrect: r.isCorrect })),
            });
          }} />
      ) : (
        <div className="game-card p-6 text-center text-gray-600">
          <p>No diagnostic questions are available for your chosen subjects yet.</p>
          <div className="mt-5"><PrimaryButton onClick={() => onDone({ correct: 0, total: 0, pct: 0, level: levelLabel(0), bySubject: [], missing, takenAt: new Date().toISOString(), rows: [] })}>Continue to your roadmap</PrimaryButton></div>
        </div>
      )}
    </div>
  );
}
