import React, { useMemo } from "react";
import { funSummary } from "@/lib/fun";
import { roadTo398 } from "@/lib/vision";
import { calculateExamReadiness } from "@/lib/readiness";
import { loadMockHistory, DEFAULT_MOCK_SUBJECTS } from "@/lib/mockExam";
import { subjectTheme, shortSubject } from "@/lib/subjectTheme";

/**
 * Home HUD strip: level + XP progress, strong-session streak, mastered
 * count, due reviews, and per-subject mini bars — all derived from the
 * already-loaded learning records (fun.js). Wraps cleanly at 360px.
 *
 * @param {{ records: any[], dueCount?: number }} props
 */
export default function StudyHud({ records, dueCount = 0 }) {
  const summary = useMemo(() => funSummary(records || []), [records]);
  const { level, streak, counts, subjects } = summary;
  const pct = Math.round(level.progress * 100);
  // Road to 398: rank journey + the honest readiness/target line.
  // Readiness comes from readiness.js (coverage + repeated-mock trend,
  // untouched = 0) exactly as the mock/drill reports compute it — never
  // a predicted exam score.
  const road = useMemo(() => {
    let readiness = null;
    try {
      readiness = calculateExamReadiness("JAMB", records || [], null, null, {
        mockHistory: loadMockHistory(),
        subjects: DEFAULT_MOCK_SUBJECTS,
      });
    } catch { readiness = null; }
    return roadTo398(records || [], readiness);
  }, [records]);
  const journeyPct = Math.round(road.journeyProgress * 100);

  return (
    <div className="shrink-0">
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-3">
        <div className="rounded-3xl border border-border bg-card shadow-soft px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 text-white text-xs font-semibold px-2.5 py-1 shrink-0"
            title={`${summary.xp} XP total — 10 per correct answer, 20 per session`}
          >
            Lv {level.level}
            <span className="font-medium opacity-90 max-w-[7.5rem] truncate">{level.title}</span>
          </span>

          <div className="flex items-center gap-2 flex-1 min-w-[9rem]">
            <div
              className="h-2.5 flex-1 rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={level.isMax ? "Top level reached" : `${level.xpForNextLevel} XP to level ${level.level + 1}`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">
              {summary.xp} XP
              {level.isMax ? " · top level" : ` · ${level.xpForNextLevel} to Lv ${level.level + 1}`}
            </span>
          </div>

          {streak.streak >= 2 && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-semibold px-2.5 py-1"
              title={`${streak.streak} consecutive strong (≥80%) sessions${streak.concept ? ` on ${streak.concept}` : ""}`}
            >
              {streak.streak} strong sessions in a row
              {streak.concept && <span className="hidden md:inline font-medium">· {streak.concept}</span>}
            </span>
          )}
          {counts.mastered > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold px-2.5 py-1"
              title={counts.proficient ? `Plus ${counts.proficient} proficient` : undefined}
            >
              {counts.mastered} mastered
              {counts.proficient > 0 && <span className="font-medium">· {counts.proficient} proficient</span>}
            </span>
          )}
          {dueCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold px-2.5 py-1">
              {dueCount} due for review
            </span>
          )}
          {!summary.hasStarted && (
            <span className="text-xs text-muted-foreground">Your first session starts the climb to 398.</span>
          )}
        </div>

        {/* Road to 398 — current rank → next rank, journey bar
            Foundation → 398 Contender, honest readiness/target line. */}
        <div className="mt-1.5" title={`${road.xp} XP of ${road.ranks[road.ranks.length - 1].xp} to 398 Contender. Readiness is coverage + repeated-mock evidence, not a promised score.`}>
          <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] leading-tight">
            <span className="font-semibold text-indigo-700">Road to 398</span>
            <span className="font-medium truncate">
              Lv {road.currentRank.level} {road.currentRank.title}
              {road.nextRank
                ? <> → Lv {road.nextRank.level} {road.nextRank.title}</>
                : <> · top rank</>}
            </span>
            <span className="text-muted-foreground">{road.readinessLine}</span>
          </div>
          <div
            className="relative h-1.5 rounded-full bg-muted mt-1"
            role="progressbar"
            aria-valuenow={journeyPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Road to 398: level ${road.currentRank.level} ${road.currentRank.title}, ${journeyPct}% of the XP journey to 398 Contender`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-amber-400 transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: `${journeyPct}%` }}
            />
            {road.ranks.slice(1, -1).map((rank) => (
              <span
                key={rank.level}
                aria-hidden="true"
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${
                  rank.level <= road.currentRank.level ? "bg-white/90" : "bg-muted-foreground/40"
                }`}
                style={{ left: `${(rank.xp / road.ranks[road.ranks.length - 1].xp) * 100}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
            <span>Foundation</span>
            <span>398 Contender</span>
          </div>
        </div>

        {subjects.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 mt-1.5">
            {subjects.slice(0, 4).map((s) => {
              const theme = subjectTheme(s.subject);
              return (
                <div key={s.subject} title={`${s.subject}: average mastery ${s.averageMastery}% over ${s.topics} topic${s.topics === 1 ? "" : "s"} started`}>
                  <div className="flex items-center justify-between text-[11px] leading-tight">
                    <span className="inline-flex items-center gap-1 font-medium truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`} />
                      {shortSubject(s.subject)}
                    </span>
                    <span className="text-muted-foreground">{s.averageMastery}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-0.5">
                    <div
                      className={`h-full rounded-full ${theme.bar} transition-[width] duration-700 ease-out motion-reduce:transition-none`}
                      style={{ width: `${Math.min(100, Math.max(0, s.averageMastery))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
