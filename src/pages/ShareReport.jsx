import React, { useEffect, useMemo } from "react";
import { Trophy, Flame, Target, TriangleAlert } from "lucide-react";
import { decodeShareHash, shareReportText } from "@/lib/shareReport";
import { initA11y } from "@/lib/a11y";
import A11yToggle from "@/components/alpha/A11yToggle";

/**
 * Public read-only progress snapshot — coordinator adds route /share.
 * Everything shown is decoded from the URL hash (#r=…) on this device:
 * no login, no server data, no email. A missing/tampered hash shows a
 * friendly dead-end instead of broken numbers.
 */
export default function ShareReport() {
  useEffect(() => { initA11y(); }, []);
  const summary = useMemo(
    () => (typeof window !== "undefined" ? decodeShareHash(window.location.hash) : null),
    [],
  );

  if (!summary) {
    return (
      <main className="min-h-screen bg-background text-foreground px-4 py-10">
        <div className="max-w-md mx-auto rounded-3xl border border-border bg-card shadow-soft p-5 text-center">
          <TriangleAlert className="w-8 h-8 mx-auto text-amber-500" aria-hidden="true" />
          <h1 className="text-lg font-semibold mt-2">This progress link isn't complete</h1>
          <p className="text-sm text-muted-foreground mt-1">
            The snapshot lives inside the link itself, and part of it seems to have been cut off.
            Ask the student to copy the full link and send it again.
          </p>
          <a href="/" className="inline-block mt-4 text-sm font-semibold px-4 py-2.5 rounded-full bg-indigo-600 text-white hover:bg-indigo-700">
            Open Alpha Study
          </a>
        </div>
      </main>
    );
  }

  const who = summary.name ? `${summary.name}'s` : "Student";
  return (
    <main className="min-h-screen bg-background text-foreground px-4 py-6 sm:py-10">
      <div className="max-w-md mx-auto space-y-3">
        <header className="rounded-3xl border border-border bg-card shadow-soft p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">Alpha Study · JAMB progress</p>
          <h1 className="text-xl font-bold mt-1">{who} progress snapshot</h1>
          {summary.generatedAt && (
            <p className="text-xs text-muted-foreground mt-0.5">Shared on {summary.generatedAt} · read-only snapshot</p>
          )}
          <p className="text-2xl font-bold mt-3">
            Level {summary.level} <span className="text-base font-semibold text-muted-foreground">{summary.rankTitle}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {summary.xp} XP
            {summary.nextRankTitle ? ` · ${summary.xpForNextLevel} XP to ${summary.nextRankTitle}` : " · top rank"}
            {" "}· {summary.correct} correct answers in {summary.sessions} sessions
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold px-2.5 py-1">
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              {summary.mastered} mastered · {summary.proficient} proficient
            </span>
            {summary.streak >= 2 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-semibold px-2.5 py-1">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                {summary.streak} strong sessions in a row
              </span>
            )}
          </div>
        </header>

        <section aria-label="Subject progress" className="rounded-3xl border border-border bg-card shadow-soft p-5">
          <h2 className="text-sm font-semibold">Subjects</h2>
          <ul className="mt-3 space-y-3">
            {summary.subjects.map((s) => (
              <li key={s.subject}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium">{s.subject}</span>
                  <span className="text-muted-foreground">
                    {s.mastered}/{s.total} mastered ({s.pctMastered}%) · {s.started} started
                  </span>
                </div>
                <div
                  className="h-2 rounded-full bg-muted overflow-hidden mt-1"
                  role="progressbar"
                  aria-valuenow={s.pctMastered}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${s.subject}: ${s.pctMastered}% of concepts mastered`}
                >
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${s.pctMastered}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {summary.mock?.lastTotal400 != null && (
            <p className="text-sm mt-4">
              Latest full mock exam: <span className="font-bold">{summary.mock.lastTotal400}/400</span>
              {summary.mock.bestTotal400 != null && summary.mock.bestTotal400 !== summary.mock.lastTotal400
                ? ` · best ${summary.mock.bestTotal400}/400` : ""}
              {summary.mock.deltaFromPrevious != null && summary.mock.fullMocks >= 2
                ? ` · ${summary.mock.deltaFromPrevious >= 0 ? "+" : ""}${summary.mock.deltaFromPrevious} on the previous mock`
                : ""}
            </p>
          )}
        </section>

        <section aria-label="Focus area" className="rounded-3xl border border-border bg-card shadow-soft p-5">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <Target className="w-4 h-4 text-indigo-600" aria-hidden="true" /> Focus now
          </h2>
          {summary.weakest && (
            <p className="text-sm mt-2">
              Weakest topic so far: <span className="font-semibold">{summary.weakest.concept}</span>
              {summary.weakest.subject ? ` (${summary.weakest.subject})` : ""} at {summary.weakest.mastery}% mastery —
              that's exactly what practice is targeting.
            </p>
          )}
          <p className="text-sm mt-1">
            Next target: <span className="font-semibold">{summary.nextTarget}</span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-3">
            Numbers come from the student's real practice evidence. Mastery is deliberately strict —
            it means repeated, near-perfect answers, not one lucky quiz.
          </p>
        </section>

        <A11yToggle readAloudText={shareReportText(summary)} />

        <a
          href="/"
          className="block text-center text-sm font-semibold px-4 py-3 rounded-full bg-indigo-600 text-white hover:bg-indigo-700"
        >
          Open Alpha Study
        </a>
      </div>
    </main>
  );
}
