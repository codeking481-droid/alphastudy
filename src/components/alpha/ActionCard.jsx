import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, ListChecks, FileText, Stethoscope, RefreshCw, Swords, ClipboardCheck, ShieldCheck, Timer, Gauge } from "lucide-react";
import { subjectTheme, shortSubject } from "@/lib/subjectTheme";

const icons = { lesson: BookOpen, quiz: ListChecks, practice: ListChecks, diagnostic: ClipboardCheck, exam: FileText, mistake_clinic: Stethoscope, review: RefreshCw, challenge: Swords, mastery_check: ShieldCheck, mock_exam: Timer, speed_drill: Gauge };
const labels = { lesson: "Lesson", quiz: "Quiz", practice: "Practice", diagnostic: "Diagnostic", exam: "Exam", mistake_clinic: "Mistake Clinic", review: "Review", challenge: "Challenge", mastery_check: "Mastery Check", mock_exam: "Mock Exam", speed_drill: "Speed Drill" };

export default function ActionCard({ action, onAction }) {
  if (!action || action.type !== "portal") return null;
  const Icon = icons[action.portal] || ArrowRight;
  const label = labels[action.portal] || "Start";
  const theme = subjectTheme(action.subject);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`rounded-3xl border border-l-4 ${theme.accentBorder} bg-card p-4 shadow-soft`}
    >
      <div className="flex items-center gap-2 mb-1">
        <div className={`w-9 h-9 rounded-xl ${theme.icon} flex items-center justify-center`}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="font-medium text-sm">{action.title || `${label} Portal`}</div>
      </div>
      <div className="text-xs text-muted-foreground mb-3 flex flex-wrap gap-x-3 gap-y-1">
        {action.subject ? <span className={`font-semibold ${theme.text}`}>{shortSubject(action.subject)}</span> : null}
        {action.question_count ? <span>{action.question_count} questions</span> : null}
        {action.duration_minutes ? <span>{action.duration_minutes} min</span> : null}
        {action.difficulty ? <span className="capitalize">{action.difficulty}</span> : null}
        {action.pattern ? <span className="text-rose-500">{action.pattern.replace(/_/g, " ")}</span> : null}
      </div>
      <button
        onClick={onAction}
        className="flex w-full items-center justify-center gap-2 text-sm font-bold px-5 min-h-12 rounded-full bg-primary text-white hover:bg-indigo-700 active:scale-[0.98] transition shadow-lift"
      >
        {action.cta || `Start ${label}`} <ArrowRight className="w-4 h-4" />
      </button>
    </motion.div>
  );
}