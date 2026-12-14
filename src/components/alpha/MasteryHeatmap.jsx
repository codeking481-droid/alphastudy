import React, { useMemo, useState } from "react";
import { LayoutGrid, BookOpen, PencilLine } from "lucide-react";
import { subjectsForExam } from "@/lib/curriculum";
import { buildHeatmap, HEATMAP_STATUSES, heatmapStatusLabel } from "@/lib/heatmap";
import { shortSubject, subjectTheme } from "@/lib/subjectTheme";

// Cell colours per band — static strings so Tailwind's scanner sees them.
const CELL_CLASSES = {
  not_started: "bg-muted hover:bg-muted-foreground/30",
  attempted: "bg-amber-300 hover:bg-amber-400",
  familiar: "bg-lime-300 hover:bg-lime-400",
  proficient: "bg-emerald-400 hover:bg-emerald-500",
  mastered: "bg-emerald-700 hover:bg-emerald-800",
};
const LEGEND_DOTS = {
  not_started: "bg-muted-foreground/40",
  attempted: "bg-amber-300",
  familiar: "bg-lime-300",
  proficient: "bg-emerald-400",
  mastered: "bg-emerald-700",
};

/**
 * Visual syllabus map: one cell per curriculum concept, coloured by real
 * mastery evidence (heatmap.js). Tap a cell for detail + lesson/practice
 * launch through onLaunchStep({ kind, concept, subject, exam }).
 *
 * @param {{ records: any[], onLaunchStep: (step: any) => void,
 *           exam?: string, initialSubject?: string }} props
 */
export default function MasteryHeatmap({ records, onLaunchStep, exam = "JAMB", initialSubject = "Mathematics" }) {
  const subjects = subjectsForExam(exam);
  const [picked, setSubject] = useState(initialSubject);
  const subject = subjects.includes(picked) ? picked : "Mathematics";
  const [selectedId, setSelectedId] = useState(null);
  const map = useMemo(
    () => buildHeatmap(records || [], { exam, subject }),
    [records, exam, subject],
  );
  const selected = useMemo(
    () => map.topics.flatMap((t) => t.cells).find((c) => c.id === selectedId) || null,
    [map, selectedId],
  );

  const launch = (kind) => {
    if (!selected || typeof onLaunchStep !== "function") return;
    onLaunchStep({
      kind,
      concept: selected.concept,
      subject: selected.subject,
      exam,
      reason: "heatmap",
    });
  };

  return (
    <section aria-label="Mastery map" className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <LayoutGrid className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          Mastery map
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {map.counts.mastered}/{map.total} concepts mastered · {map.pctMastered}% of {shortSubject(subject)}
          {" "}· {map.pctStarted}% started
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2" role="tablist" aria-label="Subject">
        {subjects.map((s) => {
          const theme = subjectTheme(s);
          const active = s === subject;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => { setSubject(s); setSelectedId(null); }}
              className={`text-xs font-semibold px-2.5 min-h-9 rounded-full border transition ${
                active ? theme.chipActive : "bg-background hover:bg-muted"
              }`}
            >
              {shortSubject(s)}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2" aria-label="Legend">
        {HEATMAP_STATUSES.map(({ key, label }) => (
          <span key={key} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className={`w-2.5 h-2.5 rounded-sm ${LEGEND_DOTS[key]}`} aria-hidden="true" />
            {label} ({map.counts[key]})
          </span>
        ))}
      </div>

      <div className="mt-3 space-y-3">
        {map.topics.map((topic) => (
          <div key={topic.name}>
            <h3 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
              {topic.name}
              {topic.tier === "foundation" && <span className="normal-case font-medium"> · foundation</span>}
            </h3>
            <div className="grid grid-cols-8 sm:grid-cols-12 gap-1 mt-1">
              {topic.cells.map((cell) => (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => setSelectedId(cell.id === selectedId ? null : cell.id)}
                  aria-pressed={cell.id === selectedId}
                  aria-label={`${cell.name} — ${heatmapStatusLabel(cell.status)}${cell.rawStatus === "needs_review" ? ", needs review" : ""}, mastery ${cell.mastery}%`}
                  title={`${cell.name} — ${heatmapStatusLabel(cell.status)} · ${cell.mastery}%`}
                  className={`h-8 rounded-md transition active:scale-95 ${CELL_CLASSES[cell.status]} ${
                    cell.id === selectedId ? "ring-2 ring-indigo-600 ring-offset-1" : ""
                  }`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {selected ? (
        <div className="mt-3 rounded-xl border bg-background p-3" aria-live="polite">
          <p className="text-sm font-semibold">{selected.name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {selected.topic} · {heatmapStatusLabel(selected.status)}
            {selected.rawStatus === "needs_review" && " · needs review"}
            {" "}· mastery {selected.mastery}%
            {selected.questions > 0
              ? ` · ${selected.correct}/${selected.questions} correct (${selected.accuracy}%) · ${selected.sessions} session${selected.sessions === 1 ? "" : "s"}`
              : " · no questions attempted yet"}
          </p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button
              type="button"
              onClick={() => launch("learn")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-10 rounded-full border hover:bg-muted transition"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Learn it
            </button>
            <button
              type="button"
              onClick={() => launch("practice")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-10 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              <PencilLine className="w-3.5 h-3.5" aria-hidden="true" /> Practice it
            </button>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground mt-3">Tap any square to see the concept and jump straight into it.</p>
      )}
    </section>
  );
}
