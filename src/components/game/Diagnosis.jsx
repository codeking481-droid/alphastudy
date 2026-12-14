import React from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { PrimaryButton, StepHeader, displaySubject, focusList } from "./shared.jsx";

export default function Diagnosis({ profile, onRoadmap, onBack, ctaLabel = "View your roadmap" }) {
  const diag = profile?.diagnostic || {};
  const exam = profile?.exam || "WAEC";
  const focus = focusList(diag.bySubject || []);
  const missedTopics = [...new Set((diag.rows || []).filter((r) => !r.isCorrect && (r.topic || r.concept))
    .map((r) => `${displaySubject(exam, r.subject)}: ${r.topic || r.concept}`))].slice(0, 4);
  const strong = (diag.bySubject || []).filter((r) => r.pct >= 100);
  return (
    <div>
      <StepHeader step={4} total={9} title="We identified focus areas" onBack={onBack} />
      <div className="game-card border-emerald-500/30 p-6">
        <h2 className="text-xl font-extrabold text-white">
          Diagnosis: {focus.some((f) => f.pct < 50) ? "Core gaps detected" : "Solid base — now sharpen it"}
        </h2>
        <ul className="mt-4 grid gap-3 text-gray-700">
          {focus.map((f) => (
            <li key={f.subject} className="flex items-start gap-2.5">
              {f.pct < 50
                ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                : <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />}
              <span><strong className="text-white">{displaySubject(exam, f.subject)}</strong> needs strengthening — {f.correct}/{f.total} on the diagnostic ({f.pct}%).</span>
            </li>
          ))}
          {missedTopics.map((t) => (
            <li key={t} className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Gap spotted in <strong className="text-white">{t}</strong>.</span>
            </li>
          ))}
          {strong.map((s) => (
            <li key={s.subject} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span><strong className="text-white">{displaySubject(exam, s.subject)}</strong> looks strong already — we&apos;ll keep it warm while fixing gaps.</span>
            </li>
          ))}
          {!focus.length && <li className="text-gray-600">Your path starts at the first topic of each subject — foundations first, then we climb.</li>}
        </ul>
      </div>
      <div className="mt-4 rounded-3xl bg-[#101915] p-6">
        <p className="text-sm font-semibold text-gray-400">Recommended focus:</p>
        <p className="mt-1 text-lg font-extrabold text-white">
          {exam === "JAMB" ? "Start with your JAMB combination, weakest subject first" : "Start with the WAEC Foundation Path"}
          {focus[0] ? ` — ${displaySubject(exam, focus[0].subject)} first` : ""}
        </p>
        <div className="mt-5">
          <PrimaryButton onClick={onRoadmap}>{ctaLabel}</PrimaryButton>
        </div>
      </div>
    </div>
  );
}
