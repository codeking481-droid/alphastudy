import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Layers, BookOpen, RotateCcw, CheckCircle2, Search, Keyboard, Eye, PartyPopper,
} from "lucide-react";
import MathText from "./MathText";
import {
  buildDeck, gradeCard, previewIntervals, formatInterval, summarizeSession,
  loadFlashcardState, saveFlashcardState, DEFAULT_DAILY_CAP,
} from "@/lib/flashcards";
import { FORMULA_SUBJECTS, sheetSections } from "@/lib/formulas";
import { subjectTheme, shortSubject } from "@/lib/subjectTheme";

// Flashcards portal — self-graded recall practice.
//
// Honesty: grades here schedule future reviews (FSRS-lite in
// src/lib/flashcards.js). They are NOT mastery evidence — this portal
// deliberately never calls recordAttempt, and the copy says so, so a
// student cannot inflate readiness by tapping "Easy".
//
// Props: { mistakes = [], records = [], config?, onComplete?, onExit? }
// config may carry { subject, examDate, dailyCap } from PortalRouter.

const SOURCE_LABEL = {
  mistake: "From your mistake",
  formula: "Formula card",
  vocab: "Vocab / idiom",
  concept: "Rule card",
};

const GRADE_BUTTONS = [
  { grade: "again", label: "Again", hint: "I blanked", classes: "border-red-300 bg-red-50 text-red-700 hover:border-red-400" },
  { grade: "hard", label: "Hard", hint: "Barely got it", classes: "border-amber-300 bg-amber-50 text-amber-700 hover:border-amber-400" },
  { grade: "good", label: "Good", hint: "Got it", classes: "border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-400" },
  { grade: "easy", label: "Easy", hint: "Too easy", classes: "border-sky-300 bg-sky-50 text-sky-700 hover:border-sky-400" },
];

/** @param {{mistakes?: any[], records?: any[], config?: any, onComplete?: any, onExit?: any}} props */
export default function FlashcardsPortal({ mistakes = [], records = [], config = {}, onComplete, onExit }) {
  const reduceMotion = useReducedMotion();
  const examDate = config.examDate || config.exam_date || null;
  const dailyCap = config.dailyCap || config.daily_cap || DEFAULT_DAILY_CAP;

  const [savedList, setSavedList] = useState(() => loadFlashcardState().list);
  const [filter, setFilter] = useState(config.subject || "All");
  const [mode, setMode] = useState("cards"); // 'cards' | 'sheet'
  const [phase, setPhase] = useState("study"); // 'study' | 'summary'
  const [search, setSearch] = useState("");
  const [flipped, setFlipped] = useState(false);
  const [grades, setGrades] = useState([]);
  const [idx, setIdx] = useState(0);
  const requeuedRef = useRef(new Set());
  const doneRef = useRef(false);

  const buildSession = useCallback((subjectFilter, saved) => buildDeck({
    mistakes,
    records,
    subject: subjectFilter === "All" ? null : subjectFilter,
    exam: config.exam === "WAEC" || config.exam === "JAMB" ? config.exam : null,
    savedCards: saved,
    dailyCap,
  }), [mistakes, records, dailyCap]);

  const [queue, setQueue] = useState(() => buildSession(config.subject || "All", loadFlashcardState().list));
  const current = queue[idx] || null;
  const summary = useMemo(() => summarizeSession(grades), [grades]);
  const previews = useMemo(
    () => (current ? previewIntervals(current, { examDate }) : null),
    [current, examDate]
  );

  const startSession = useCallback((subjectFilter, saved) => {
    requeuedRef.current = new Set();
    setQueue(buildSession(subjectFilter, saved));
    setIdx(0);
    setFlipped(false);
    setGrades([]);
    setPhase("study");
  }, [buildSession]);

  const changeFilter = (subjectFilter) => {
    setFilter(subjectFilter);
    if (mode === "cards") startSession(subjectFilter, savedList);
  };

  const grade = useCallback((g) => {
    if (!current || phase !== "study") return;
    const graded = gradeCard(current, g, { examDate });
    const saved = saveFlashcardState([graded]);
    setSavedList(saved.list);
    setGrades((prev) => [...prev, g]);

    // 'Again' returns once more at the end of this session (learning step),
    // so the student leaves having actually recalled it, not just seen it.
    let nextQueue = queue;
    if (g === "again" && !requeuedRef.current.has(current.id)) {
      requeuedRef.current.add(current.id);
      nextQueue = [...queue, graded];
      setQueue(nextQueue);
    }
    setFlipped(false);
    if (idx + 1 >= nextQueue.length) setPhase("summary");
    else setIdx(idx + 1);
  }, [current, phase, examDate, queue, idx]);

  // Keyboard: Space/Enter flips, 1–4 grade once the answer is showing.
  useEffect(() => {
    if (mode !== "cards" || phase !== "study") return undefined;
    const onKey = (e) => {
      if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (!flipped && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        grade(GRADE_BUTTONS[Number(e.key) - 1].grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, phase, flipped, grade]);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (onComplete) {
      onComplete({
        type: "flashcards",
        assessmentMode: "flashcards",
        // Self-graded recall: schedules reviews, never mastery evidence.
        self_graded: true,
        evidence_recorded: false,
        total: summary.total,
        correct: summary.recalled,
        score: summary.recalledPercent,
        mistakes: [],
        grades: summary.counts,
        subject: filter === "All" ? null : filter,
        summary_label: `Flashcards${filter !== "All" ? ` — ${filter}` : ""}: ` +
          `${summary.recalled}/${summary.total} recalled well (self-graded)`,
      });
    } else if (onExit) {
      onExit();
    }
  };

  const exitEarly = () => {
    if (onExit) onExit();
    else if (onComplete) onComplete({ type: "flashcards", total: 0, correct: 0, score: 0, mistakes: [], aborted: true });
  };

  const sheetSubjects = filter === "All" ? FORMULA_SUBJECTS : [filter];
  const query = search.trim().toLowerCase();
  const matches = (entry) => !query ||
    `${entry.name} ${entry.topic} ${entry.formula}`.toLowerCase().includes(query);

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6">
      <div className="flex items-center gap-2 text-indigo-600 mb-1">
        <Layers className="w-5 h-5" />
        <span className="text-xs font-semibold uppercase tracking-wider">Flashcards</span>
      </div>
      <h2 className="text-xl font-semibold mb-1">Recall it before you see it</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Say the answer in your head first, then flip and grade yourself honestly.
        Your grades schedule the next review — they do not change your mastery score.
        Small daily reps, big exam-day memory. You fit run am. 💪
      </p>

      {/* Subject filter chips */}
      <div className="flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Subject filter">
        {["All", ...FORMULA_SUBJECTS].map((s) => {
          const theme = subjectTheme(s === "All" ? "" : s);
          const active = filter === s;
          return (
            <button
              key={s}
              role="tab"
              aria-selected={active}
              onClick={() => changeFilter(s)}
              className={`min-h-11 px-3.5 rounded-full border text-sm transition active:scale-[0.97] ${
                active ? `${theme.chipActive} font-semibold` : `bg-card ${theme.hoverBorder}`
              }`}
            >
              {s === "All" ? "All subjects" : shortSubject(s)}
            </button>
          );
        })}
      </div>

      {/* Cards / formula-sheet toggle */}
      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setMode("cards")}
          className={`flex-1 min-h-11 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
            mode === "cards" ? "border-indigo-500 bg-indigo-50 font-semibold" : "bg-card hover:border-indigo-300"
          }`}
        >
          <Layers className="w-4 h-4" /> Review cards
        </button>
        <button
          onClick={() => setMode("sheet")}
          className={`flex-1 min-h-11 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
            mode === "sheet" ? "border-indigo-500 bg-indigo-50 font-semibold" : "bg-card hover:border-indigo-300"
          }`}
        >
          <BookOpen className="w-4 h-4" /> Formula sheets
        </button>
      </div>

      {mode === "sheet" && (
        <div>
          <label className="flex items-center gap-2 rounded-xl border bg-card px-3 mb-4">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search a formula, word or topic…"
              className="w-full min-h-11 bg-transparent text-sm outline-none"
            />
          </label>
          {sheetSubjects.map((subject) => {
            const theme = subjectTheme(subject);
            const sections = sheetSections(subject)
              .map((sec) => ({ ...sec, entries: sec.entries.filter(matches) }))
              .filter((sec) => sec.entries.length > 0);
            if (!sections.length) return null;
            return (
              <div key={subject} className="mb-6">
                <h3 className={`font-semibold mb-2 ${theme.text}`}>
                  <span className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${theme.dot}`} />
                  {subject}
                </h3>
                {sections.map((sec) => (
                  <div key={sec.topic} className="mb-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      {sec.topic}
                    </div>
                    <div className="space-y-2">
                      {sec.entries.map((entry) => (
                        <div key={entry.id} className={`rounded-xl border border-l-4 ${theme.accentBorder} bg-card p-3.5`}>
                          <div className="font-medium text-sm mb-1">{entry.name}</div>
                          <MathText text={entry.formula} className="text-sm block break-words mb-2" as="div" />
                          <p className="text-xs text-muted-foreground mb-1">
                            <strong className="text-foreground">When:</strong> {entry.whenToUse}
                          </p>
                          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1.5">
                            <strong>Trap:</strong> {entry.trap}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
          {query && sheetSubjects.every((s) =>
            sheetSections(s).every((sec) => sec.entries.every((e) => !matches(e)))) && (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nothing matches “{search}” on the sheets. Try a shorter word.
            </p>
          )}
        </div>
      )}

      {mode === "cards" && phase === "study" && !current && (
        <div className="text-center py-10">
          <PartyPopper className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <h3 className="font-semibold mb-1">All caught up — nothing due right now</h3>
          <p className="text-sm text-muted-foreground mb-5 max-w-sm mx-auto">
            Every card{filter !== "All" ? ` in ${filter}` : ""} is scheduled for a future
            review. That is the system working. Browse the formula sheet, or come
            back tomorrow and the due cards will be waiting.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              onClick={() => setMode("sheet")}
              className="min-h-11 px-5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 active:scale-[0.98] transition"
            >
              Browse formula sheets
            </button>
            <button
              onClick={finish}
              className="min-h-11 px-5 rounded-xl border bg-card font-semibold hover:bg-muted active:scale-[0.98] transition"
            >
              Done — back to Alpha
            </button>
          </div>
        </div>
      )}

      {mode === "cards" && phase === "study" && current && (
        <div>
          <div className="flex items-center justify-between gap-2 mb-2 text-xs text-muted-foreground">
            <span className="font-medium bg-muted rounded-full px-3 py-1">
              Card {idx + 1} of {queue.length}
            </span>
            <span className="inline-flex items-center gap-1">
              <Keyboard className="w-3.5 h-3.5" /> Space flips · 1–4 grade
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden mb-4">
            <div
              className={`h-full ${subjectTheme(current.subject).bar} transition-[width] duration-500 ease-out motion-reduce:transition-none`}
              style={{ width: `${queue.length ? (idx / queue.length) * 100 : 0}%` }}
            />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${current.id}-${idx}`}
              initial={reduceMotion ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, x: -24 }}
              transition={{ duration: 0.2 }}
              className="[perspective:1200px]"
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={flipped ? "Answer showing" : "Tap to reveal the answer"}
                onClick={() => !flipped && setFlipped(true)}
                onKeyDown={(e) => {
                  if (!flipped && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setFlipped(true);
                  }
                }}
                className="relative min-h-[300px] cursor-pointer select-none"
              >
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeInOut" }}
                  className="absolute inset-0 [transform-style:preserve-3d]"
                >
                  {/* Front */}
                  <div className="absolute inset-0 [backface-visibility:hidden] rounded-2xl border bg-card shadow-sm p-5 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className={`text-[11px] font-semibold rounded-full px-2.5 py-1 ${subjectTheme(current.subject).soft} ${subjectTheme(current.subject).text}`}>
                        {shortSubject(current.subject || "General")}
                      </span>
                      <span className="text-[11px] font-medium rounded-full px-2.5 py-1 bg-muted text-muted-foreground">
                        {SOURCE_LABEL[current.source] || "Flashcard"}
                      </span>
                      {current.concept && (
                        <span className="text-[11px] text-muted-foreground">{current.concept}</span>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto">
                      <MathText text={current.front} className="text-lg font-medium leading-relaxed block break-words whitespace-pre-line" as="div" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-3 inline-flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" /> Answer it in your head, then tap the card to flip.
                    </p>
                  </div>
                  {/* Back */}
                  <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-2xl border border-indigo-200 bg-indigo-50/60 shadow-sm p-5 flex flex-col">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 mb-3">
                      Answer
                    </div>
                    <div className="flex-1 overflow-y-auto">
                      <MathText text={current.back} className="text-base leading-relaxed block break-words whitespace-pre-line" as="div" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-3">
                      Grade yourself honestly below — “Again” is not failure, it is how the card learns you.
                    </p>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </AnimatePresence>

          {!flipped ? (
            <button
              onClick={() => setFlipped(true)}
              className="w-full min-h-12 mt-4 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 active:scale-[0.98] transition"
            >
              Show answer
            </button>
          ) : (
            <div className="grid grid-cols-4 gap-2 mt-4">
              {GRADE_BUTTONS.map(({ grade: g, label, hint, classes }, i) => (
                <button
                  key={g}
                  onClick={() => grade(g)}
                  className={`min-h-14 rounded-xl border px-1 py-2 transition active:scale-[0.97] ${classes}`}
                >
                  <span className="block text-sm font-bold">{label}</span>
                  <span className="block text-[11px] opacity-80">{hint}</span>
                  <span className="block text-[11px] font-medium mt-0.5">
                    {previews ? formatInterval(previews[g]) : ""} · {i + 1}
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={exitEarly}
            className="mt-4 text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Stop for now — progress is saved
          </button>
        </div>
      )}

      {mode === "cards" && phase === "summary" && (
        <div className="text-center py-6">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <h3 className="text-xl font-bold mb-1">
            Session done — {summary.recalled}/{summary.total} recalled well
          </h3>
          <p className="text-sm text-muted-foreground mb-5 max-w-md mx-auto">
            {summary.recalledPercent >= 80
              ? "Strong recall. Those cards will now space out — trust the schedule and rest."
              : summary.recalledPercent >= 50
                ? "Good reps. The shaky ones will return sooner, exactly when you need them."
                : "Honest grading is the win here. Every “Again” card comes back soon so it can stick next time. No shame — na so memory dey build."}
            {" "}This was self-graded practice; your mastery score only moves on real questions.
          </p>
          <div className="grid grid-cols-4 gap-2 mb-6 max-w-md mx-auto">
            {GRADE_BUTTONS.map(({ grade: g, label }) => (
              <div key={g} className="rounded-xl border bg-card px-2 py-3">
                <div className="text-lg font-bold">{summary.counts[g]}</div>
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              onClick={() => startSession(filter, savedList)}
              className="min-h-11 px-5 rounded-xl border bg-card font-semibold hover:bg-muted active:scale-[0.98] transition inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> More cards
            </button>
            <button
              onClick={() => setMode("sheet")}
              className="min-h-11 px-5 rounded-xl border bg-card font-semibold hover:bg-muted active:scale-[0.98] transition"
            >
              Browse formula sheets
            </button>
            <button
              onClick={finish}
              className="min-h-11 px-5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 active:scale-[0.98] transition"
            >
              Done — back to Alpha
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
