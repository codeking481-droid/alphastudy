import React, { useEffect } from "react";
import { CheckCircle2, Trophy } from "lucide-react";
import { PrimaryButton, Ring, certData, displaySubject } from "./shared.jsx";
import Certificate from "./Certificate.jsx";
import { celebrate } from "../../lib/fun.js";

export default function Results({ profile, result, name, onHome, onRetake }) {
  const exam = result?.exam || profile?.pathExam || profile?.exam || "WAEC";
  const pct = result?.pct ?? 0;
  const cert = certData({
    exam, results: (result?.bySubject || []).filter((r) => r.total > 0)
      .map((r) => ({ subject: r.subject, pct: r.pct })),
  });
  const level100 = cert.level100 === true;
  const level = level100 ? 100 : pct;
  const gold = level100;
  const complete = level >= 50;
  useEffect(() => { if (complete) celebrate("levelup"); }, [complete]);
  const rows = (result?.bySubject || []);
  return (
    <div>
      <p className="mb-3 text-sm font-bold uppercase tracking-widest text-gray-500">Step 9 · Results &amp; completion</p>
      <div className="game-card p-6 sm:p-8">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${gold ? "bg-[#D4AF37]/15" : "bg-emerald-600/15"}`} aria-hidden="true">
            <Trophy className={`h-6 w-6 ${gold ? "text-[#D4AF37]" : "text-emerald-400"}`} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-extrabold leading-tight text-white sm:text-2xl">{exam} Final Exam — Completed ✓</h1>
            <p className="mt-1 text-sm text-gray-400">
              Final results: {rows.filter((r) => r.grade === "A1").length} A1{rows.filter((r) => r.grade === "A1").length === 1 ? "" : "s"} in {rows.length} subjects · {result.correct}/{result.total} correct
            </p>
          </div>
          <div className="shrink-0">
          <Ring pct={level} size={92} stroke={8} gold={gold}>
            <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Level</span>
            <span className={`text-xl font-extrabold ${gold ? "text-[#D4AF37]" : "text-white"}`}>{level}/100</span>
            <span className="text-[11px] text-gray-400">{level100 ? "Level 100 tier" : `${exam} progress`}</span>
          </Ring>
          </div>
        </div>

        <div className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.subject} className="flex items-center gap-2.5 border-b border-white/5 pb-2.5">
              <CheckCircle2 className={`h-5 w-5 shrink-0 ${r.total ? "text-emerald-400" : "text-gray-600"}`} aria-hidden="true" />
              <span className="flex-1 font-semibold text-white">{displaySubject(exam, r.subject)}</span>
              <span className="text-sm text-gray-400">{r.total ? `${r.correct}/${r.total} · ${r.pct}%` : "no questions served"}</span>
              <span className={`w-10 text-right text-lg font-extrabold ${r.grade === "A1" && gold ? "text-[#D4AF37]" : "text-emerald-400"}`}>{r.grade}</span>
            </div>
          ))}
        </div>

        <div className={`mt-6 rounded-2xl px-5 py-3.5 text-center font-extrabold text-white ${complete ? "bg-game-gradient" : "bg-[#1A2420]"}`} role="status">
          {level100 ? "Achievement Unlocked: 0 → 100 Complete — Level 100 tier!"
            : complete ? `Achievement Unlocked: ${exam} path final passed at Level ${level}/100`
            : `Level ${level}/100 — honest result. Relearn your weakest subjects and retake to climb.`}
        </div>
        <p className="mt-3 text-center text-sm text-gray-400">
          {complete ? `You've mastered the ${exam} path. Certificate ready to download.`
            : "Your certificate records exactly what you earned today — retake the final after more gates to raise it."}
        </p>
        <div className="mt-5 grid gap-3">
          <Certificate name={name} exam={exam} result={result} />
          {onRetake && (
            <button type="button" onClick={onRetake} className="game-btn-ghost w-full">Retake final exam</button>
          )}
          <PrimaryButton onClick={onHome}>Back to my path</PrimaryButton>
        </div>
      </div>
    </div>
  );
}
