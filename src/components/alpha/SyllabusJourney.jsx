import React, { useMemo, useState } from "react";
import { Compass, Lock, Play, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { buildJourney } from "@/lib/journey";
import { subjectsForExam, subjectLabelForExam } from "@/lib/curriculum";
import { shortSubject, subjectTheme } from "@/lib/subjectTheme";

const STATE_ICON = {
  locked: <Lock className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />,
  available: <Play className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />,
  in_progress: <Loader2 className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />,
  proficient: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />,
  mastered: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />,
};
const STAGE_LABEL = {
  lesson: "Lesson", practice: "Practice",
  mastery_check: "Mastery check", review: "Review",
};

/**
 * Guided syllabus journey: ordered topics for one subject+track, with
 * locked/available/in-progress/proficient/mastered states, honest
 * progress (started / proficient+ / mastered over ALL nodes) and a
 * Resume button. Tapping an unlocked node launches its next stage
 * through onLaunchStep({kind, concept, subject, exam, journey}).
 * Track switcher + subject are persisted by the parent (study-plan
 * settings) via onTrackChange/onSubjectChange.
 */
export default function SyllabusJourney({
  records = [], track = "JAMB", onTrackChange, subject: subjectProp,
  onSubjectChange, onLaunchStep,
}) {
  const subjects = subjectsForExam(track);
  const [localSubject, setLocalSubject] = useState(subjectProp || subjects[1] || subjects[0]);
  const subject = subjects.includes(subjectProp) ? subjectProp
    : subjects.includes(localSubject) ? localSubject : subjects[0];
  const journey = useMemo(
    () => buildJourney(records || [], { exam: track, subject }),
    [records, track, subject],
  );
  const { totals, resume } = journey;

  const pickSubject = (s) => { setLocalSubject(s); onSubjectChange?.(s); };
  const launch = (node) => {
    if (!node || node.state === "locked" || typeof onLaunchStep !== "function") return;
    const stage = node.nextStage || "lesson";
    onLaunchStep({
      kind: stage === "lesson" ? "learn" : stage,
      concept: node.name, conceptId: node.id,
      subject, exam: track, reason: "journey",
      journey: { exam: track, subject, conceptId: node.id, stage, format: node.format },
    });
  };
  const launchResume = () => {
    if (!resume) return;
    launch({
      id: resume.conceptId, name: resume.concept, state: "available",
      nextStage: resume.nextStage, format: resume.format,
    });
  };

  return (
    <section aria-label="Syllabus journey" className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Compass className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          Syllabus journey
        </h2>
        <div className="flex rounded-full border overflow-hidden" role="tablist" aria-label="Exam track">
          {["JAMB", "WAEC"].map((t) => (
            <button key={t} type="button" role="tab" aria-selected={track === t}
              onClick={() => onTrackChange?.(t)}
              className={`text-xs font-bold px-3.5 min-h-9 transition ${track === t ? "bg-indigo-600 text-white" : "bg-background hover:bg-muted"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {track === "WAEC" && (
        <p className="text-[11px] text-muted-foreground mt-1.5">
          WAEC track: full syllabus journey, lessons, objective practice and
          theory/practical preparation. No grade prediction or mock yet — we
          will not pretend otherwise.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 mt-2" role="tablist" aria-label="Journey subject">
        {subjects.map((s) => {
          const theme = subjectTheme(s);
          const active = s === subject;
          return (
            <button key={s} type="button" role="tab" aria-selected={active}
              onClick={() => pickSubject(s)}
              className={`text-xs font-semibold px-2.5 min-h-9 rounded-full border transition ${active ? theme.chipActive : "bg-background hover:bg-muted"}`}>
              {shortSubject(subjectLabelForExam(track, s))}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
          <span className="font-bold text-sm">{journey.subjectLabel}</span>
          <span className="text-muted-foreground">
            {totals.proficient}/{totals.total} proficient+ · {totals.pctStarted}% started
            {" "}· {totals.pctMastered}% mastered
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-muted mt-1.5 overflow-hidden" role="progressbar"
          aria-valuenow={totals.progressPct} aria-valuemin={0} aria-valuemax={100}
          aria-label={`${journey.subjectLabel} progress`}>
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
            style={{ width: `${Math.max(totals.progressPct, totals.pctStarted ? 2 : 0)}%` }} />
        </div>
        {resume ? (
          <button type="button" onClick={launchResume}
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold px-4 min-h-11 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] transition">
            <Play className="w-4 h-4" aria-hidden="true" />
            Resume: {STAGE_LABEL[resume.nextStage] || "Lesson"} — {resume.concept}
          </button>
        ) : (
          <p className="text-xs font-semibold text-emerald-700 mt-2">
            Every unlocked topic here is proficient or better. Keep reviewing to hold it. 🏆
          </p>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {journey.topics.map((topic) => (
          <div key={topic.name}>
            <h3 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide flex flex-wrap gap-x-2">
              <span>{topic.name}</span>
              {topic.tier === "foundation" && <span className="normal-case font-medium">· foundation</span>}
              {topic.format !== "objective" && (
                <span className="normal-case font-medium text-amber-700">· {topic.format} prep</span>
              )}
              <span className="normal-case font-medium">{topic.progressPct}% proficient+</span>
            </h3>
            <ul className="mt-1 space-y-1">
              {topic.nodes.map((node) => {
                const locked = node.state === "locked";
                return (
                  <li key={node.id}>
                    <button type="button" disabled={locked} onClick={() => launch(node)}
                      aria-label={`${node.name} — ${node.state.replace("_", " ")}${locked ? `, locked by ${node.blockers.map((b) => b.name).join(", ")}` : `, next: ${STAGE_LABEL[node.nextStage] || "lesson"}`}`}
                      className={`w-full flex items-center gap-2 text-left rounded-xl border px-2.5 py-2 min-h-11 transition ${
                        locked ? "opacity-55 bg-muted/40 cursor-not-allowed"
                          : node.state === "mastered" ? "bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                            : node.state === "proficient" ? "bg-emerald-50/60 hover:bg-emerald-50"
                              : "bg-background hover:bg-accent active:scale-[0.99]"
                      }`}>
                      {STATE_ICON[node.state] || <Circle className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs sm:text-sm font-medium leading-snug">{node.name}</span>
                        <span className="block text-[11px] text-muted-foreground leading-snug">
                          {locked
                            ? `Locked — first: ${node.blockers.map((b) => b.name).slice(0, 2).join(", ")}`
                            : node.questions > 0
                              ? `${node.state.replace("_", " ")} · mastery ${node.mastery}% · ${node.questions} questions`
                              : "Not started yet"}
                          {node.format !== "objective" && ` · ${node.format} prep`}
                        </span>
                      </span>
                      {!locked && (
                        <span className="shrink-0 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2 py-1">
                          {STAGE_LABEL[node.nextStage] || "Lesson"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
