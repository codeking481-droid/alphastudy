import React from "react";
import { GraduationCap, Lock, Map, Trophy } from "lucide-react";
import { PrimaryButton, StepHeader } from "./shared.jsx";

export default function Welcome({ onStart, onLogin }) {
  return (
    <div>
      <StepHeader step={1} total={9} />
      <div className="game-card overflow-hidden">
        <div className="flex items-center gap-2.5 bg-[#101915] px-6 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-game-gradient text-white" aria-hidden="true">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-lg font-extrabold text-white">Alpha Study</span>
          <span className="ml-auto rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-800">0 → 100</span>
        </div>
        <div className="px-6 py-8 sm:px-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Are you ready to reach your breakthrough?
          </h1>
          <p className="mt-3 text-base leading-relaxed text-gray-400">
            Master WAEC &amp; JAMB. Build from 0 to 100 as you complete every step —
            your success, mapped and trackable. One topic at a time, each gate
            unlocks the next.
          </p>
          <div className="mt-6 grid gap-3 text-sm text-gray-600">
            {[
              [Map, "A clear roadmap — see exactly what to learn next"],
              [Lock, "Pass each gate quiz (70%+) to unlock the next topic"],
              [Trophy, "Finish the path, sit the final exam, earn your certificate"],
            ].map(([Icon, text]) => { const I = /** @type {any} */ (Icon); const t = /** @type {string} */ (text); return (
              <p key={t} className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-400" aria-hidden="true"><I className="h-5 w-5" /></span>
                {t}
              </p>
            ); })}
          </div>
          <div className="mt-8">
            <PrimaryButton onClick={onStart}>Yes, let&apos;s start</PrimaryButton>
          </div>
          <p className="mt-4 text-center text-sm text-gray-500">No pressure · Learn at your pace · Honest scores always</p>
          {onLogin && (
            <p className="mt-2 text-center text-sm text-gray-400">
              Already have an account?{" "}
              <button type="button" onClick={onLogin} className="font-bold text-emerald-400 underline-offset-2 hover:underline">Log in and continue</button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
