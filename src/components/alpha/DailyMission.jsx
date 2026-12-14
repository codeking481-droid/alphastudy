import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { Target, CheckCircle2, Circle, ArrowRight, HeartHandshake } from "lucide-react";
import { dailyMission, oneMoreLabel } from "@/lib/vision";

/**
 * Continue card — the ONE primary action on Home. Today's 3 goals are
 * derived from real records (due reviews, weakest concept, XP to next
 * level); a goal shows checked only when records prove it (vision.js).
 * Full-width thumb-friendly button, label wraps instead of truncating.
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
      className="shrink-0"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-3">
        <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-card to-teal-50 shadow-soft p-4">
          {mission.comeback && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1 mb-3 w-fit max-w-full">
              <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
              <span>{mission.comeback}</span>
            </p>
          )}
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Target className="w-4 h-4 text-primary" />
            Continue — today's mission
            <span className="text-[11px] font-medium text-muted-foreground">
              {doneCount}/{mission.goals.length} done
            </span>
          </h2>
          {mission.step && (
            <button
              type="button"
              onClick={() => onLaunchStep(mission.step)}
              className="mt-3 flex w-full items-center justify-center gap-2 text-sm sm:text-base font-bold px-4 min-h-12 rounded-full bg-primary text-white hover:bg-indigo-700 active:scale-[0.98] transition shadow-lift"
            >
              <span className="text-left leading-snug">{oneMoreLabel(mission.step)}</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          )}
          <ul className="grid gap-1.5 sm:grid-cols-3 sm:gap-2 mt-3">
            {mission.goals.map((goal) => (
              <li
                key={goal.id}
                className={`flex items-start gap-1.5 rounded-xl border px-2.5 py-2 text-xs ${
                  goal.done
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-card/80 border-border"
                }`}
              >
                {goal.done
                  ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-px" aria-label="Done" />
                  : <Circle className="w-4 h-4 shrink-0 text-muted-foreground mt-px" aria-label="Today's plan" />}
                <span className="min-w-0">
                  <span className="font-medium block leading-snug" title={goal.label}>
                    {goal.label}
                  </span>
                  <span className="text-[11px] text-muted-foreground block leading-snug" title={goal.detail}>
                    {goal.detail}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </motion.section>
  );
}
