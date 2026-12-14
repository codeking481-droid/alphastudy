import React from "react";
import { CheckCircle2, GraduationCap, Lock } from "lucide-react";
import { PrimaryButton, ProgressBar, StepHeader, weeksLabel } from "./shared.jsx";

export default function Roadmap({ profile, overall = 0, totals = {}, onChoose, onBack }) {
  const exam = profile?.exam || "WAEC";
  const hours = profile?.hoursPerWeek || 6;
  const waecLocked = false;
  const jambLocked = exam === "WAEC";
  const card = (path) => {
    const isWaec = path === "WAEC";
    const locked = isWaec ? waecLocked : jambLocked;
    const recommended = exam === path;
    const subjects = isWaec ? (profile?.subjects?.length || 8) : 4;
    const total = isWaec ? (totals["WAEC"] || 300) : (totals["JAMB"] || 180);
    return (
      <button type="button" disabled={locked} onClick={() => onChoose(path)}
        aria-label={locked ? `${path} Path locked. Unlock after WAEC foundation` : `Choose ${path} Path`}
        className={`relative min-h-52 rounded-3xl border p-6 text-left transition active:scale-[0.99] ${locked
          ? "cursor-not-allowed border-white/5 bg-[#111714] opacity-70"
          : recommended ? "border-emerald-500 bg-emerald-600/10 hover:bg-emerald-600/15"
          : "border-white/5 bg-[#151D1A] hover:border-emerald-500/50"}`}>
        {recommended && !locked && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-game-gradient px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" /> Recommended
          </span>
        )}
        {locked && (
          <span className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-gray-600" aria-hidden="true">
            <Lock className="h-5 w-5" />
          </span>
        )}
        <span className="mt-3 block text-2xl font-extrabold text-white">{path} Path</span>
        <span className="mt-1 block text-gray-400">
          {isWaec ? `${subjects} subjects · Exam-focused` : "UTME focused · English + 3 subjects"}
        </span>
        <span className="mt-1 block font-semibold text-gray-600">{weeksLabel(total, hours)} at {hours} hrs/week</span>
        <span className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${locked ? "bg-white/10 text-gray-600" : "bg-emerald-600/20 text-emerald-800"}`}>
          {locked ? <><Lock className="h-3.5 w-3.5" aria-hidden="true" /> Locked · Unlock after WAEC foundation</>
            : <><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Unlocked</>}
        </span>
      </button>
    );
  };
  return (
    <div>
      <StepHeader step={5} total={9} title="Choose Your Path" onBack={onBack} />
      <div className="game-card mb-5 p-5">
        <ProgressBar pct={overall} label="Your overall 0 → 100 progress" precise />
        <p className="mt-2 text-sm text-gray-400">
          {overall > 0 ? "Every gate you pass moves this bar. Finish the path to unlock the final exam."
            : "You are at the starting line. Every topic you master moves this bar toward 100."}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {card("WAEC")}
        {card("JAMB")}
      </div>
      <p className="mt-5 text-center text-gray-400">
        You selected: <strong className="text-emerald-400">{exam} Path</strong>
        {exam === "WAEC" && " — JAMB unlocks once your WAEC foundation is built."}
      </p>
      <div className="mt-5">
        <PrimaryButton onClick={() => onChoose(exam)}>Start my {exam} path</PrimaryButton>
      </div>
    </div>
  );
}
