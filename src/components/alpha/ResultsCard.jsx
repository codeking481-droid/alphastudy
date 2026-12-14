import React from "react";
import { TrendingUp, TrendingDown, Clock, Swords, AlertTriangle, ArrowRight } from "lucide-react";
import ScoreReveal from "@/components/ScoreReveal";
import { scoreHeadline } from "@/lib/fun";

// One-more-round label: practice/review rounds say so plainly; a repair
// lesson or diagnostic keeps its own honest CTA instead of pretending
// to be another round of questions.
function nextActionLabel(action) {
  if (!action) return null;
  if (["practice", "review", "quiz"].includes(action.portal) && action.concept) {
    return action.portal === "review"
      ? `One more round — review ${action.concept}`
      : `One more round — ${action.concept}`;
  }
  return action.cta || action.title || "Continue";
}

export default function ResultsCard({ report, action = null, onAction = null }) {
  if (!report) return null;
  const scoreColor =
    report.score >= 70 ? "text-emerald-600" : report.score >= 50 ? "text-amber-600" : "text-rose-600";
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm space-y-3 w-full max-w-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Session results</div>
          <div className="text-xs text-muted-foreground mt-0.5">{scoreHeadline(report.score)}</div>
        </div>
        <ScoreReveal value={report.score} suffix="%" className={`text-2xl font-bold ${scoreColor}`} />
      </div>
      <div className="text-xs text-muted-foreground">
        {report.correct}/{report.total} correct · {report.unanswered} unanswered
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {report.improvement !== null && (
          <div className="flex items-center gap-1">
            {report.improvement >= 0 ? (
              <TrendingUp className="w-3 h-3 text-emerald-600" />
            ) : (
              <TrendingDown className="w-3 h-3 text-rose-600" />
            )}
            {report.improvement >= 0 ? `+${report.improvement}` : report.improvement} vs last attempt
          </div>
        )}
        {report.timeProblem && (
          <div className="flex items-center gap-1 text-amber-600">
            <Clock className="w-3 h-3" /> Time pressure
          </div>
        )}
        {report.readyForHarder && (
          <div className="flex items-center gap-1 text-indigo-600">
            <Swords className="w-3 h-3" /> Ready for harder
          </div>
        )}
      </div>
      {report.calibrationLine && (
        <p className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2">{report.calibrationLine}</p>
      )}
      {report.patterns && report.patterns.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-rose-500" /> Recurring patterns
          </div>
          {report.patterns.map((p, i) => (
            <div key={i} className="text-xs capitalize text-rose-600 pl-4">
              • {p.pattern.replace(/_/g, " ")} ({p.count})
            </div>
          ))}
        </div>
      )}
      {action && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="w-full inline-flex items-center justify-center gap-2 text-sm font-semibold px-4 min-h-11 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] transition shadow-sm"
        >
          <span className="truncate">{nextActionLabel(action)}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      )}
    </div>
  );
}