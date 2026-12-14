import React from "react";
import { Flame, Lock, Map, Sparkles, Trophy, Wrench } from "lucide-react";
import { PrimaryButton, ProgressBar, Ring, displaySubject, formatProgressPct } from "./shared.jsx";

export default function ContinueHome({
  name, profile, overall = 0, current, xp = 0, streak = 0,
  finalUnlocked = false, needsOnboarding = false,
  onContinue, onPath, onTools, onFinal, onOnboarding,
}) {
  const exam = profile?.pathExam || profile?.exam || "WAEC";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <div>
      <p className="text-gray-400">{greeting}{name ? `, ${name}` : ""} 👋</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
        Your 0 → 100 {exam} journey
      </h1>

      {needsOnboarding && (
        <div className="game-card mt-5 border-emerald-500/30 p-5">
          <p className="font-bold text-white">Welcome back — your progress is safe.</p>
          <p className="mt-1 text-sm text-gray-400">
            We&apos;ve rebuilt Alpha Study as a finishable path. Keep climbing from where you are,
            or take 1 minute to set up your personalised roadmap (nothing is wiped either way).
          </p>
          <button type="button" onClick={onOnboarding} className="game-btn-ghost mt-4">
            <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" /> Set up my roadmap
          </button>
        </div>
      )}

      <div className="game-card mt-5 flex flex-wrap items-center gap-5 p-6">
        <Ring pct={overall} size={128} stroke={11}>
          <span className="text-3xl font-extrabold text-white">{formatProgressPct(overall)}%</span>
          <span className="text-xs font-semibold text-gray-400">0 → 100</span>
        </Ring>
        <div className="min-w-52 flex-1">
          <ProgressBar pct={overall} label="Overall progress" precise />
          <div className="mt-4 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1A2420] px-3.5 py-2 text-sm font-bold text-white">
              <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" /> {streak} strong-session streak
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1A2420] px-3.5 py-2 text-sm font-bold text-white">
              <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" /> {xp} XP
            </span>
          </div>
          <p className="mt-3 text-sm text-gray-400">
            {overall >= 100 ? "Path complete — the final exam is yours to conquer."
              : overall >= 90 ? "Almost there — the final exam is unlocked."
              : "One subtopic at a time. Pass the gate, unlock the next."}
          </p>
        </div>
      </div>

      {current ? (
        <div className="game-card mt-4 border-emerald-500/40 p-6">
          <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-400">Continue where you left off</p>
          <h2 className="mt-2 text-2xl font-extrabold leading-snug text-white">{current.node.name}</h2>
          <p className="mt-1 text-gray-400">
            {displaySubject(current.journey.exam, current.journey.subject)} · {current.topic.name}
          </p>
          <div className="mt-5">
            <PrimaryButton onClick={() => onContinue(current)}>
              Continue — {current.node.state === "in_progress" ? "finish this subtopic" : "start this subtopic"}
            </PrimaryButton>
          </div>
        </div>
      ) : (
        <div className="game-card mt-4 p-6">
          <h2 className="text-xl font-extrabold text-white">Every topic on your path is complete 🎉</h2>
          <p className="mt-1 text-gray-400">Sit the final exam to earn your grades and certificate.</p>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={onPath} className="game-card flex min-h-24 flex-col items-start gap-2 p-5 text-left transition hover:border-emerald-500/50 active:scale-[0.99]">
          <Map className="h-6 w-6 text-emerald-400" aria-hidden="true" />
          <span className="font-extrabold text-white">My path</span>
          <span className="text-sm text-gray-400">All topics, locked and unlocked</span>
        </button>
        <button type="button" onClick={finalUnlocked ? onFinal : undefined} disabled={!finalUnlocked}
          aria-label={finalUnlocked ? "Open final exam" : "Final exam locked until 90 percent progress"}
          className={`game-card flex min-h-24 flex-col items-start gap-2 p-5 text-left transition ${finalUnlocked ? "hover:border-emerald-500/50 active:scale-[0.99]" : "cursor-not-allowed opacity-70"}`}>
          {finalUnlocked ? <Trophy className="h-6 w-6 text-emerald-400" aria-hidden="true" /> : <Lock className="h-6 w-6 text-gray-400" aria-hidden="true" />}
          <span className="font-extrabold text-white">Final exam</span>
          <span className="text-sm text-gray-400">{finalUnlocked ? "Unlocked — earn your certificate" : `Unlocks at 90% progress (you're at ${formatProgressPct(overall)}%)`}</span>
        </button>
        <button type="button" onClick={onTools} className="game-card flex min-h-24 flex-col items-start gap-2 p-5 text-left transition hover:border-emerald-500/50 active:scale-[0.99]">
          <Wrench className="h-6 w-6 text-emerald-400" aria-hidden="true" />
          <span className="font-extrabold text-white">Study tools</span>
          <span className="text-sm text-gray-400">Flashcards, plan, mocks &amp; more</span>
        </button>
      </div>
    </div>
  );
}
