import React, { useMemo, useState } from "react";
import {
  CalendarDays, Clock, Target, ChevronDown, ArrowRight,
  RefreshCw, TrendingDown, Sparkles, Zap, Layers, AlertTriangle,
} from "lucide-react";
import {
  buildTodayPlan, loadStudySettings, saveStudySettings, normalizeSettings,
} from "@/lib/studyPlan";

const BLOCK_ICONS = {
  review: RefreshCw,
  weakest: TrendingDown,
  new_topic: Sparkles,
  speed: Zap,
  flashcards: Layers,
};
const BLOCK_LABELS = {
  review: "Due review",
  weakest: "Weakest topic",
  new_topic: "New topic",
  speed: "Speed set",
  flashcards: "Flashcards",
};
const MINUTE_CHIPS = [30, 45, 60, 90, 120];

/**
 * Today's study plan card: exam countdown + urgency phase, ordered blocks
 * sized to the student's minutes/day (due review → weakest → new topic →
 * speed → flashcards placeholder), and a collapsible settings editor
 * (exam date, minutes, target, if-then plan) persisted via studyPlan.js.
 *
 * Honest copy throughout: the target is a goal, not a promise; block
 * minutes are estimates; triage deferrals are shown, not hidden.
 * Compact + wrapping so 360px stays clean; no animation library needed.
 *
 * @param {{ records?: any[], dueReviews?: any[], mistakes?: any[],
 *           onLaunchStep: (step: any) => void,
 *           initialSettings?: object,
 *           onSettingsChange?: (settings: object) => void }} props
 */
export default function StudyPlanCard({
  records = [], dueReviews = [], mistakes = [], onLaunchStep,
  initialSettings = null, onSettingsChange = null,
}) {
  const [settings, setSettings] = useState(() =>
    initialSettings ? normalizeSettings(initialSettings) : loadStudySettings());
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState(settings);

  const plan = useMemo(
    () => buildTodayPlan({ records, dueReviews, mistakes, settings }),
    [records, dueReviews, mistakes, settings]
  );

  const openEditor = () => { setDraft(settings); setEditorOpen((v) => !v); };
  const save = () => {
    const saved = saveStudySettings(draft);
    setSettings(saved);
    setDraft(saved);
    setEditorOpen(false);
    if (onSettingsChange) onSettingsChange(saved);
  };

  const countdown = plan.daysToExam === null
    ? "No exam date yet"
    : plan.daysToExam < 0
      ? "Exam date passed — update it"
      : plan.daysToExam === 0
        ? "Exam is today. Breathe — review only."
        : `${plan.daysToExam} day${plan.daysToExam === 1 ? "" : "s"} to exam`;

  return (
    <section
      aria-label="Today's study plan"
      className="shrink-0 border-b bg-gradient-to-r from-emerald-50/80 via-background to-teal-50/80"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <CalendarDays className="w-4 h-4 text-emerald-700" />
            Today's plan
          </h2>
          <span className="text-xs font-medium text-emerald-900 bg-emerald-100/80 border border-emerald-200 rounded-full px-2.5 py-1">
            {countdown}
          </span>
          <span className="text-xs text-muted-foreground">
            {plan.phase.label} · {plan.plannedMinutes} of {plan.budgetMinutes} min planned
          </span>
          <button
            type="button"
            onClick={openEditor}
            aria-expanded={editorOpen}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium px-2.5 min-h-9 rounded-full border bg-card/80 hover:border-emerald-300 transition"
          >
            Plan settings
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${editorOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mt-1">{plan.phase.detail}</p>

        {plan.triage.behind && (
          <p className="flex items-start gap-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 mt-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
            <span>
              Triage mode: today can't hold everything, so the highest-yield work comes first
              {plan.triage.deferredCount > 0
                ? ` and ${plan.triage.deferredCount} review${plan.triage.deferredCount === 1 ? " is" : "s are"} deferred to tomorrow`
                : ""}
              {plan.triage.droppedNewTopic ? ". New topics pause until the weak spots are repaired" : ""}.
            </span>
          </p>
        )}

        {plan.ifThenPlan && (
          <p className="text-xs mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5">
            <span className="font-semibold text-emerald-900">Your if-then plan: </span>
            {plan.ifThenPlan}
          </p>
        )}

        <ol className="grid gap-1.5 mt-2.5">
          {plan.blocks.map((block, i) => {
            const Icon = BLOCK_ICONS[block.type] || Sparkles;
            return (
              <li
                key={block.id}
                className="flex items-center gap-2.5 rounded-xl border bg-card/80 px-2.5 py-2"
              >
                <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-xs font-semibold truncate" title={block.title}>
                      {i + 1}. {block.title}
                    </span>
                    {block.placeholder && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 bg-amber-100 border border-amber-200 rounded-full px-1.5 py-px">
                        Coming soon
                      </span>
                    )}
                  </span>
                  <span className="block text-[11px] text-muted-foreground truncate" title={block.detail}>
                    {BLOCK_LABELS[block.type]} · {block.detail}
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-xs font-semibold inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-muted-foreground" />{block.minutes} min
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    ~{block.questionCount} {block.type === "flashcards" ? "cards" : "questions"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onLaunchStep(block.step)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-3 min-h-11 rounded-full bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.98] transition shadow-sm shrink-0"
                >
                  {block.placeholder ? "Retry" : "Start"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
        </ol>

        {plan.plannedMinutes < plan.budgetMinutes && (
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {plan.budgetMinutes - plan.plannedMinutes} min left unplanned on purpose — breaks,
            or a second sitting later. Rest is part of the plan.
          </p>
        )}

        {editorOpen && (
          <div className="mt-3 rounded-xl border bg-card p-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium">
                Exam date
                <input
                  type="date"
                  value={draft.examDate || ""}
                  onChange={(e) => setDraft((d) => ({ ...d, examDate: e.target.value || null }))}
                  className="mt-1 w-full min-h-11 rounded-lg border bg-background px-2.5 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Minutes per day
                <input
                  type="number" inputMode="numeric" min="10" max="480" step="5"
                  value={draft.minutesPerDay}
                  onChange={(e) => setDraft((d) => ({ ...d, minutesPerDay: Number(e.target.value) }))}
                  className="mt-1 w-full min-h-11 rounded-lg border bg-background px-2.5 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Target score (/400)
                <input
                  type="number" inputMode="numeric" min="100" max="400"
                  value={draft.targetScore}
                  onChange={(e) => setDraft((d) => ({ ...d, targetScore: Number(e.target.value) }))}
                  className="mt-1 w-full min-h-11 rounded-lg border bg-background px-2.5 text-sm"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5" aria-label="Quick minutes">
              {MINUTE_CHIPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, minutesPerDay: m }))}
                  className={`text-xs font-medium px-2.5 min-h-9 rounded-full border transition ${
                    draft.minutesPerDay === m
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-background hover:border-emerald-300"
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
            <label className="block text-xs font-medium">
              If-then plan <span className="font-normal text-muted-foreground">(when + where you'll start — it doubles follow-through)</span>
              <input
                type="text"
                value={draft.ifThenPlan}
                maxLength={240}
                placeholder="If it is 7pm after dinner, then I open Alpha Study at my desk"
                onChange={(e) => setDraft((d) => ({ ...d, ifThenPlan: e.target.value }))}
                className="mt-1 w-full min-h-11 rounded-lg border bg-background px-2.5 text-sm"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={save}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 min-h-11 rounded-full bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.98] transition shadow-sm"
              >
                <Target className="w-4 h-4" /> Save plan
              </button>
              <p className="text-[11px] text-muted-foreground">
                Target {draft.targetScore}/400 is your goal, not a promise — the plan just
                makes sure today's minutes go to the highest-yield work first.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
