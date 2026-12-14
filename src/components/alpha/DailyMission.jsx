import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { Target, CheckCircle2, Circle, ArrowRight, HeartHandshake } from "lucide-react";
import { dailyMission, oneMoreLabel } from "@/lib/vision";

/**
 * Today's mission card: 3 goals derived from real records (due reviews,
 * weakest concept, XP to next level) + the comeback banner when reviews
 * are due + one obvious primary action. A goal shows checked only when
 * the records prove it (vision.js) — the XP goal is today's plan.
 * Compact + wrapping so 360px stays clean; MotionConfig in App.jsx
 * honours reduced motion for the entrance.
 *
 * @param {{ records: any[], dueReviews?: any[], onLaunchStep: (step: any) => void }} props
 */
export default function DailyMission({ records, dueReviews = [], onLaunchStep }) {
  const mission = useMemo(
    () => dailyMission(records || [], dueReviews || []),
    [records, dueReviews]
  );
  const doneCount = mission.goals.filter((g) => g.done).length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      aria-label="Today's mission"
      className="shrink-0 border-b bg-gradient-to-r from-indigo-50/80 via-background to-violet-50/80"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-2.5">
        {mission.comeback && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1 mb-2 w-fit max-w-full">
            <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{mission.comeback}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold shrink-0">
            <Target className="w-4 h-4 text-indigo-600" />
            Today's mission
            <span className="text-[11px] font-medium text-muted-foreground">
              {doneCount}/{mission.goals.length} done
            </span>
          </h2>
          {mission.step && (
            <button
              type="button"
              onClick={() => onLaunchStep(mission.step)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 min-h-10 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] transition shadow-sm max-w-full"
            >
              <span className="truncate">{oneMoreLabel(mission.step)}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
        <ul className="grid gap-1 sm:grid-cols-3 sm:gap-2 mt-2">
          {mission.goals.map((goal) => (
            <li
              key={goal.id}
              className={`flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
                goal.done
                  ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                  : "bg-card/80 border-border"
              }`}
            >
              {goal.done
                ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-px" aria-label="Done" />
                : <Circle className="w-4 h-4 shrink-0 text-muted-foreground mt-px" aria-label="Today's plan" />}
              <span className="min-w-0">
                <span className={`font-medium block truncate ${goal.done ? "line-through decoration-emerald-400" : ""}`} title={goal.label}>
                  {goal.label}
                </span>
                <span className="text-[11px] text-muted-foreground block truncate" title={goal.detail}>
                  {goal.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </motion.section>
  );
}
