import React, { useEffect, useState } from "react";
import { ChevronLeft, Trophy } from "lucide-react";
import { PrimaryButton, QuizRunner, displaySubject, gradeOf, normalizeQ, pickSeed } from "./shared.jsx";
import { fetchQuestions } from "../../lib/questions.js";

/**
 * Final exam across the student's subjects (8 for WAEC). Objective,
 * timed. Questions: past-question/local bank via fetchQuestions
 * (allowAi off — a final is never AI-invented), topped up from the
 * labelled seed bank. Shortfalls are reported honestly.
 */
export default function FinalExam({ profile, onDone, onBack }) {
  const subjects = profile?.subjects?.length ? profile.subjects : [];
  const exam = profile?.pathExam || profile?.exam || "WAEC";
  const perSubject = 5;
  const [phase, setPhase] = useState("intro"); // intro|loading|running
  const [questions, setQuestions] = useState([]);
  const [coverage, setCoverage] = useState([]);

  const assemble = async () => {
    setPhase("loading");
    const all = []; const cov = [];
    for (const subject of subjects) {
      let picked = [];
      try {
        const fetched = await fetchQuestions({
          subject, exam, count: perSubject, difficulty: "exam", allowAi: false,
        });
        picked = (fetched || []).map((q) => normalizeQ(q, subject));
      } catch { picked = []; }
      if (picked.length < perSubject) {
        const seed = pickSeed({ subject, count: perSubject, exam }).questions
          .map((q) => normalizeQ(q, subject));
        const seen = new Set(picked.map((q) => q.question_text));
        picked = [...picked, ...seed.filter((q) => !seen.has(q.question_text))].slice(0, perSubject);
      }
      cov.push({ subject, count: picked.length });
      all.push(...picked);
    }
    setCoverage(cov);
    setQuestions(all);
    setPhase("running");
  };

  useEffect(() => { /* assembled on demand from intro */ }, []);

  if (phase === "intro" || phase === "loading") {
    return (
      <div>
        <div className="mb-4 flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="text-sm font-bold uppercase tracking-widest text-gray-500">Step 9 · Final exam</p>
        </div>
        <div className="game-card p-6 sm:p-8">
          <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-emerald-600/15 text-emerald-400" aria-hidden="true">
            <Trophy className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold text-white">{exam} Final Exam</h1>
          <p className="mt-2 leading-relaxed text-gray-400">
            {perSubject} objective questions from each of your {subjects.length} subjects
            ({subjects.map((s) => displaySubject(exam, s)).join(", ")}), timed at exam pace.
            Questions come from the past-question and Alpha Study practice banks — every
            question is labelled with its source. Your grades are earned, never inflated.
          </p>
          <div className="mt-6">
            <PrimaryButton onClick={assemble} disabled={phase === "loading" || !subjects.length}>
              {phase === "loading" ? "Assembling your exam…" : "Start final exam"}
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  if (!questions.length) {
    return (
      <div className="game-card p-6 text-center">
        <p className="font-bold text-white">No final-exam questions could be assembled for your subjects yet.</p>
        <p className="mt-2 text-sm text-gray-400">Keep climbing your path — the final opens as the bank covers your subjects.</p>
        <button type="button" onClick={onBack} className="game-btn mt-5">Back to my path</button>
      </div>
    );
  }

  const short = coverage.filter((c) => c.count < perSubject);
  return (
    <div>
      <p className="mb-3 text-sm font-bold uppercase tracking-widest text-gray-500">Step 9 · Final exam</p>
      {short.length > 0 && (
        <p className="mb-4 rounded-2xl bg-[#1A2420] px-4 py-3 text-sm text-gray-400">
          Honest coverage note: {short.map((c) => `${displaySubject(exam, c.subject)} has ${c.count}/${perSubject} questions in the bank`).join("; ")}.
          Your result is scored on the {questions.length} questions served.
        </p>
      )}
      <QuizRunner questions={questions} secondsPerQuestion={60}
        title={`${exam} Final Exam`} subtitle={`${questions.length} questions · ${subjects.length} subjects`}
        onFinish={({ rows, correct, total }) => {
          const byMap = {};
          for (const s of subjects) byMap[s] = { subject: s, correct: 0, total: 0 };
          for (const r of rows) {
            const s = r.question.subject;
            byMap[s] = byMap[s] || { subject: s, correct: 0, total: 0 };
            byMap[s].total += 1;
            if (r.isCorrect) byMap[s].correct += 1;
          }
          const bySubject = Object.values(byMap).map((r) => ({
            ...r,
            pct: r.total ? Math.round((r.correct / r.total) * 100) : 0,
            grade: r.total ? gradeOf((r.correct / r.total) * 100) : "—",
          }));
          const pct = total ? Math.round((correct / total) * 100) : 0;
          onDone({
            exam, correct, total, pct, level: pct, bySubject,
            takenAt: new Date().toISOString(),
          });
        }} />
    </div>
  );
}
