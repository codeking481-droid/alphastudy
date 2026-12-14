import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock, Flag, Play, Calculator, AlertTriangle, CheckCircle2, XCircle,
  ChevronLeft, ChevronRight, Trophy, TrendingUp,
} from "lucide-react";
import { fetchQuestions } from "@/lib/questions";
import { recordAttempt } from "@/lib/learning";
import { calculateExamReadiness } from "@/lib/readiness";
import { db } from "@/api/alphaClient";
import { hasApi } from "@/lib/apiConfig";
import ExamCalculator from "./ExamCalculator";
import MathText from "./MathText";
import ScoreReveal from "@/components/ScoreReveal";
import { celebrate, shouldCelebrateMock, scoreHeadline } from "@/lib/fun";
import { subjectTheme, shortSubject } from "@/lib/subjectTheme";
import {
  assembleMock,
  flattenMockQuestions,
  createMockState,
  answerMockQuestion,
  toggleMockFlag,
  goToMockQuestion,
  switchMockSubject,
  mockProgress,
  mockGridCells,
  mockTimeLeftSeconds,
  formatClock,
  scoreMock,
  recordMockEvidence,
  loadMockHistory,
  appendMockHistory,
  mockHistoryEntry,
  mockTrend,
} from "@/lib/mockExam";


// Full CBT mock: strict exam mode — no hints, no tutor, no reasoning
// checkpoints, countdown auto-submits. If the question bank cannot supply
// 180 questions the pre-flight screen says exactly what is missing and
// offers a clearly labelled partial mock instead of faking a full one.
export default function MockExamPortal({ config, onComplete }) {
  const [phase, setPhase] = useState("assembling");
  const [progress, setProgress] = useState({});
  const [assembly, setAssembly] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [state, setState] = useState(null);
  const stateRef = useRef(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showCalculator, setShowCalculator] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [score, setScore] = useState(null);
  const [history, setHistory] = useState(() => loadMockHistory());
  const [readiness, setReadiness] = useState(null);
  const [evidenceNote, setEvidenceNote] = useState("");
  const startedAt = useRef(0);
  const enteredAt = useRef(0);
  const perTimes = useRef([]);
  const doneRef = useRef(false);
  const doneClickedRef = useRef(false);
  const celebratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await assembleMock({
        subjects: config.subjects,
        fetchFn: fetchQuestions,
        seenQuestions: config.seenQuestions || [],
        onProgress: (p) => {
          if (!cancelled) setProgress((prev) => ({ ...prev, [p.subject]: p }));
        },
      });
      if (cancelled) return;
      setAssembly(result);
      setQuestions(flattenMockQuestions(result.plan, result.questionsBySubject));
      setPhase("preflight");
    })();
    return () => { cancelled = true; };
    // config is fixed for the life of the portal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bankTime = useCallback((index) => {
    if (enteredAt.current) {
      perTimes.current[index] = (perTimes.current[index] || 0) + (Date.now() - enteredAt.current) / 1000;
    }
    enteredAt.current = Date.now();
  }, []);

  const finish = useCallback(async (autoSubmitted) => {
    if (doneRef.current || !assembly || !stateRef.current) return;
    doneRef.current = true;
    bankTime(stateRef.current.currentIndex);
    setPhase("scoring");
    const durationUsed = startedAt.current ? (Date.now() - startedAt.current) / 1000 : 0;
    const scored = scoreMock({
      plan: assembly.plan,
      questions,
      answers: stateRef.current.answers,
      perQuestionTimes: perTimes.current,
      shortfall: assembly.shortfall,
      durationUsedSeconds: durationUsed,
    });
    scored.autoSubmitted = Boolean(autoSubmitted);
    setScore(scored);

    // History first (trend/readiness include this mock), then SHOW THE
    // REPORT immediately. Evidence recording is background work — the
    // old code awaited it before setPhase("report"), so a hung API left
    // the student staring at "scoring" after a 2-hour mock.
    const entry = mockHistoryEntry(scored);
    const newHistory = appendMockHistory(entry);
    setHistory(newHistory);
    setEvidenceNote("Recording mistakes and concept evidence for spaced review…");
    setPhase("report");
    let records = [];
    try {
      const recorded = await recordMockEvidence({
        questions,
        answers: stateRef.current.answers,
        perQuestionTimes: perTimes.current,
        recordAttemptFn: recordAttempt,
        db: (await hasApi()) ? db : null,
      });
      records = recorded.records;
      setEvidenceNote(
        `Mistakes and concept evidence recorded for spaced review (${recorded.groupsRecorded} concept groups, ${recorded.questionsRecorded} questions, timed).`
      );
    } catch {
      setEvidenceNote("Could not record concept evidence — your score above is still exact.");
    }
    try {
      setReadiness(calculateExamReadiness("JAMB", records, null, null, {
        mockHistory: newHistory,
        subjects: assembly.plan.subjects,
      }));
    } catch {
      setReadiness(null);
    }
  }, [assembly, questions, bankTime]);

  // Confetti once for a personal best / positive delta — never the first
  // mock (nothing to beat yet), never a partial (not in the trend).
  useEffect(() => {
    if (phase === "report" && score?.complete && !celebratedRef.current &&
        shouldCelebrateMock(mockTrend(history))) {
      celebratedRef.current = true;
      celebrate("mock");
    }
  }, [phase, score, history]);

  useEffect(() => {
    if (phase !== "running" || !assembly) return;
    const tick = setInterval(() => {
      const left = mockTimeLeftSeconds(startedAt.current, assembly.shortfall.durationSeconds);
      setTimeLeft(left);
      if (left <= 0) finish(true);
    }, 500);
    return () => clearInterval(tick);
  }, [phase, assembly, finish]);

  const start = () => {
    const initial = createMockState(questions);
    stateRef.current = initial;
    setState(initial);
    perTimes.current = [];
    startedAt.current = Date.now();
    enteredAt.current = Date.now();
    setTimeLeft(assembly.shortfall.durationSeconds);
    setPhase("running");
  };

  const updateState = (next) => {
    stateRef.current = next;
    setState(next);
  };

  const navigate = (next) => {
    bankTime(stateRef.current.currentIndex);
    updateState(next);
  };

  const done = (followUp = null) => {
    if (!score || doneClickedRef.current) return;
    doneClickedRef.current = true;
    const weakest = score.weakestConcepts[0] || null;
    onComplete({
      // One more round on the mock's weakest concept: Home launches a
      // tutor practice set on it, excluding the mock questions just sat.
      follow_up: followUp && weakest
        ? {
            kind: "practice", concept: weakest.concept, subject: weakest.subject,
            seenQuestions: questions.map((q) => q.id || q.question_text).filter(Boolean),
          }
        : null,
      total: score.totalQuestions,
      correct: score.correct,
      unanswered: score.unanswered,
      score: score.percent,
      // Lightweight mistakes for Home/LLM — full questions stay in the report.
      mistakes: score.mistakes.map((m) => ({
        question: { question_text: m.question.question_text, concept: m.question.concept || m.subject },
        student: m.student,
        correct: m.correct,
        subject: m.subject,
      })),
      perQuestionTimes: perTimes.current.slice(0, questions.length),
      totalTime: score.durationUsedSeconds,
      timed: true,
      assessmentMode: "mock_exam",
      evidence_recorded: true,
      summary_label: score.complete ? "Full CBT mock" : "Partial mock (bank shortfall)",
      mock: {
        complete: score.complete,
        partial: score.partial,
        total400: score.total400,
        partialTotal: score.partialTotal,
        partialMax: score.partialMax,
        totalQuestions: score.totalQuestions,
        totalRequired: score.totalRequired,
        subjects: score.subjects.map((s) => ({
          subject: s.subject, score100: s.score100, correct: s.correct, total: s.total, required: s.required,
        })),
        weakestConcepts: score.weakestConcepts.map((c) => ({
          concept: c.concept, subject: c.subject, percent: c.percent, total: c.total,
        })),
      },
      readiness: readiness
        ? { level: readiness.overallLevel, score: readiness.overallScore, explanation: readiness.explanation }
        : null,
    });
  };

  if (phase === "assembling") {
    const subjects = config.subjects?.length ? config.subjects : ["Use of English", "Mathematics", "Chemistry", "Physics"];
    return (
      <div className="max-w-md mx-auto p-6">
        <h2 className="text-xl font-semibold mb-2">Assembling your CBT mock…</h2>
        <p className="text-sm text-muted-foreground mb-5">
          Pulling a full paper per subject from the question bank. This can take a while if
          questions must be generated — nothing starts until the papers are ready.
        </p>
        <div className="space-y-2">
          {subjects.map((s) => {
            const p = progress[s];
            return (
              <div key={s} className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm">
                <span className="font-medium">{s}</span>
                <span className="text-muted-foreground">
                  {!p ? "waiting" : p.phase === "fetching" ? `loading ${p.required}…` : `${p.delivered}/${p.required} ready`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (phase === "preflight" && assembly) {
    const { shortfall, plan, errorsBySubject, sourcesBySubject } = assembly;
    const trend = mockTrend(history);
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">CBT mock exam</div>
        <h2 className="text-2xl font-bold mb-2">{shortfall.complete ? "Full UTME simulation" : "Question bank shortfall"}</h2>
        <p className="text-sm text-muted-foreground mb-5">
          {shortfall.complete
            ? "180 questions (English 60 + 40/40/40), 120 minutes, each subject /100, total /400. Strict exam mode: no hints, no interruptions, auto-submit when time ends. Calculator and flag-for-review are available, like the real CBT."
            : "The question bank cannot supply a full 180-question mock yet. Below is exactly what is missing. You can sit a partial mock at real pace — clearly labelled, scored on what you sat, and it will NOT count as a /400 mock in your readiness trend. No questions were repeated to fill the gaps."}
        </p>
        <div className="rounded-2xl border bg-card overflow-hidden mb-5">
          {shortfall.papers.map((paper) => (
            <div key={paper.subject} className="flex items-center justify-between px-4 py-3 border-b last:border-b-0 text-sm">
              <div>
                <div className="font-medium">
                  <span className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${subjectTheme(paper.subject).dot}`} />
                  {paper.subject}
                </div>
                <div className="text-xs text-muted-foreground">
                  {paper.paceTargetSeconds}s/question
                  {sourcesBySubject[paper.subject]
                    ? ` · sources: ${Object.entries(sourcesBySubject[paper.subject]).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(", ")}`
                    : ""}
                  {errorsBySubject[paper.subject] ? ` · pipeline error: ${errorsBySubject[paper.subject]}` : ""}
                </div>
              </div>
              <div className={`font-semibold ${paper.missing ? "text-amber-600" : "text-emerald-600"}`}>
                {paper.delivered}/{paper.required}
                {paper.missing ? ` (${paper.missing} missing)` : " ✓"}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between px-4 py-3 bg-muted/50 text-sm font-semibold">
            <span>Total</span>
            <span>
              {shortfall.totalDelivered}/{shortfall.totalRequired} questions · {formatClock(shortfall.durationSeconds)}
            </span>
          </div>
        </div>
        {trend.fullMocks > 0 && (
          <p className="text-sm text-muted-foreground mb-5 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Mock trend: {trend.fullMocks} full mock{trend.fullMocks > 1 ? "s" : ""}, last {trend.lastTotal400}/400,
            weighted average {trend.weightedAverage400}/400, best {trend.bestTotal400}/400
            {trend.partialMocks ? ` (${trend.partialMocks} partial not counted)` : ""}.
          </p>
        )}
        {shortfall.runnable ? (
          <button
            onClick={start}
            className="w-full h-11 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-500 transition inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            {shortfall.complete
              ? "Start full mock — 120 minutes"
              : `Start partial mock — ${shortfall.totalDelivered} questions, ${formatClock(shortfall.durationSeconds)} (not a full UTME)`}
          </button>
        ) : (
          <div className="text-center">
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              No questions are available for any subject yet, so no mock — full or partial — can
              honestly run. Study with Alpha first; the mock unlocks as the bank fills.
            </p>
            <button
              onClick={() => onComplete({ total: 0, correct: 0, score: 0, mistakes: [], unanswered: 0, aborted: true })}
              className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 transition"
            >
              Back to Alpha
            </button>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground mt-3">
          Subjects: {plan.subjects.join(" · ")}. Leaving mid-exam abandons the sitting.
        </p>
      </div>
    );
  }

  if (phase === "scoring") {
    return <div className="p-10 text-center text-muted-foreground">Scoring your mock and recording concept evidence…</div>;
  }

  if (phase === "report" && score) {
    const trend = mockTrend(history);
    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
          {score.complete ? "Full CBT mock result" : "Partial mock result — not a full UTME simulation"}
        </div>
        <h2 className="text-3xl font-bold mb-1 flex flex-wrap items-center gap-2">
          <Trophy className="w-7 h-7 text-amber-500" />
          {score.complete ? (
            <span><ScoreReveal value={score.total400} /> / 400</span>
          ) : (
            <span><ScoreReveal value={score.partialTotal} /> / {score.partialMax} <span className="text-base font-semibold">(partial — {score.totalQuestions} of {score.totalRequired} questions sat)</span></span>
          )}
        </h2>
        <p className="text-sm font-medium mb-1">{scoreHeadline(score.percent)}</p>
        <p className="text-sm text-muted-foreground mb-5">
          {score.correct} correct of {score.totalQuestions} · {score.unanswered} unanswered ·{" "}
          {formatClock(score.durationUsedSeconds)} used
          {score.autoSubmitted ? " · auto-submitted when time ended" : ""}.
          {score.complete
            ? " This counts in your mock trend and readiness."
            : " This does NOT count as a /400 mock in your trend or readiness — the bank was short, and the score says so."}
        </p>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-5">
          {score.subjects.map((s) => {
            const theme = subjectTheme(s.subject);
            return (
            <div key={s.subject} className="rounded-xl border bg-card px-4 py-3">
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <span className={`inline-block w-2 h-2 rounded-full mr-1 ${theme.dot}`} />
                {shortSubject(s.subject)}
              </div>
              <div className="text-xl font-bold">
                {s.score100 === null ? "not sat" : `${s.score100} / 100`}
              </div>
              <div className="h-2.5 rounded-full bg-muted overflow-hidden my-1.5">
                <div
                  className={`h-full rounded-full ${theme.bar} transition-[width] duration-700 ease-out motion-reduce:transition-none`}
                  style={{ width: `${s.score100 === null ? 0 : Math.min(100, Math.max(0, s.score100))}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground">
                {s.correct}/{s.total} correct{s.total < s.required ? ` of ${s.required} required` : ""}
                {s.avgSecondsPerQuestion ? ` · avg ${s.avgSecondsPerQuestion}s/q (target ${s.paceTargetSeconds}s)` : ""}
              </div>
            </div>
            );
          })}
        </div>

        {trend.fullMocks > 0 && (
          <p className="text-sm mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            Trend: {trend.fullMocks} full mock{trend.fullMocks > 1 ? "s" : ""} · weighted average{" "}
            {trend.weightedAverage400}/400 · best {trend.bestTotal400}/400
            {trend.deltaFromPrevious !== null
              ? ` · ${trend.deltaFromPrevious >= 0 ? "+" : ""}${trend.deltaFromPrevious} vs previous`
              : ""}
            {trend.partialMocks ? ` · ${trend.partialMocks} partial not counted` : ""}
          </p>
        )}
        {readiness && (
          <div className="rounded-xl border bg-indigo-50/60 px-4 py-3 mb-5 text-sm">
            <strong>Exam readiness: {readiness.overallScore}/100 ({readiness.overallLevel.replace(/_/g, " ")})</strong>
            <div className="text-muted-foreground mt-1">{readiness.explanation}</div>
          </div>
        )}
        <p className="text-xs text-muted-foreground mb-5">{evidenceNote}</p>

        {score.weakestConcepts.length > 0 && (
          <>
            <h3 className="font-semibold mb-2">Weakest concepts — these feed your spaced review</h3>
            <div className="space-y-1.5 mb-5">
              {score.weakestConcepts.map((c) => (
                <div key={`${c.subject}-${c.concept}`} className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 text-sm">
                  <span>{c.concept} <span className="text-muted-foreground">({c.subject})</span></span>
                  <span className="font-semibold">{c.percent}% · {c.correct}/{c.total}</span>
                </div>
              ))}
            </div>
          </>
        )}
        {score.untaggedQuestions > 0 && (
          <p className="text-xs text-amber-600 mb-5">
            {score.untaggedQuestions} questions had no concept tag — recorded as subject-level
            evidence, not concept mastery, so they cannot inflate your coverage.
          </p>
        )}

        {score.subjects.some((s) => s.autopsy?.mistakeAnalysis?.rootCauses?.length) && (
          <>
            <h3 className="font-semibold mb-2">Mistake autopsy</h3>
            <div className="space-y-3 mb-5">
              {score.subjects.filter((s) => s.autopsy?.mistakeAnalysis?.rootCauses?.length).map((s) => (
                <div key={s.subject} className="rounded-xl border bg-card p-4">
                  <div className="font-medium mb-2">{s.subject}</div>
                  {s.autopsy.mistakeAnalysis.rootCauses.map((rc) => (
                    <p key={rc.pattern} className="text-sm mb-1">
                      <strong>{rc.pattern.replace(/_/g, " ")}</strong> ×{rc.count} — {rc.description}.{" "}
                      <span className="text-muted-foreground">{rc.recommendation}</span>
                    </p>
                  ))}
                  {s.autopsy.nextAction && (
                    <p className="text-sm text-indigo-700 mt-2">
                      Next action: {s.autopsy.nextAction.type.replace(/_/g, " ")} — {s.autopsy.nextAction.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {score.mistakes.length > 0 && (
          <>
            <h3 className="font-semibold mb-2">Review every mistake ({score.mistakes.length})</h3>
            <div className="space-y-3 mb-6">
              {score.mistakes.map((m, i) => (
                <div key={i} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start gap-2 mb-1">
                    <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <MathText text={m.question.question_text} className="text-sm font-medium break-words" as="div" />
                  </div>
                  <div className="text-xs text-muted-foreground mb-2">
                    {m.subject}
                    {m.question.concept ? ` · ${m.question.concept}` : ""} ·{" "}
                    {m.unanswered ? "unanswered" : (
                      <>you chose {String.fromCharCode(65 + m.student)}. <MathText text={m.question.options[m.student]} className="break-words" /></>
                    )}
                    {" · correct: "}{String.fromCharCode(65 + m.correct)}. <MathText text={m.question.options[m.correct]} className="break-words" />
                  </div>
                  {m.question.explanation && <MathText text={m.question.explanation} className="text-sm block break-words" as="div" />}
                </div>
              ))}
            </div>
          </>
        )}
        {score.mistakes.length === 0 && (
          <p className="flex items-center gap-2 text-emerald-600 font-medium mb-6">
            <CheckCircle2 className="w-5 h-5" /> No mistakes. Repeat it under the same conditions before trusting it.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          {score.weakestConcepts[0] && (
            <button
              onClick={() => done(true)}
              className="flex-1 min-h-11 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 active:scale-[0.98] transition px-4"
            >
              One more round — {score.weakestConcepts[0].concept} (weakest in this mock)
            </button>
          )}
          <button
            onClick={() => done()}
            className="min-h-11 rounded-xl border bg-card font-semibold hover:bg-muted active:scale-[0.98] transition px-4"
          >
            Done — back to Alpha
          </button>
        </div>
      </div>
    );
  }

  // Running — strict exam mode.
  if (!state || !questions.length) return null;
  const q = questions[state.currentIndex];
  const progressNow = mockProgress(state, questions);
  const cells = mockGridCells(state, questions, q.subject);
  const flaggedHere = Boolean(state.flags[state.currentIndex]);

  const theme = subjectTheme(q.subject);
  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 relative">
      <div className="sticky top-0 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-1 pb-2 mb-3 bg-background/85 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium bg-muted rounded-full px-3 py-1">
          {progressNow.answered}/{progressNow.total} answered · {progressNow.flagged} flagged
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-base font-bold ${timeLeft < 300 ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-indigo-50 text-indigo-800 border border-indigo-100"}`} aria-label="Time remaining">
          <Clock className="w-4 h-4" /> {formatClock(timeLeft)}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCalculator((v) => !v)}
            className="inline-flex items-center gap-1 min-h-11 px-3.5 rounded-full border border-border bg-card text-xs font-semibold hover:border-indigo-300 transition"
          >
            <Calculator className="w-4 h-4" /> Calculator
          </button>
          <button
            onClick={() => setConfirmingSubmit(true)}
            className="min-h-11 px-4 rounded-full bg-primary text-white text-sm font-bold shadow-lift hover:bg-indigo-700 active:scale-[0.98] transition"
          >
            Submit exam
          </button>
        </div>
      </div>

      {showCalculator && (
        <div className="absolute right-4 top-full mt-1 z-20">
          <ExamCalculator onClose={() => setShowCalculator(false)} />
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 mb-2">
        {assembly.plan.papers.map((paper) => {
          const entry = progressNow.bySubject.find((b) => b.subject === paper.subject);
          const active = q.subject === paper.subject;
          const paperTheme = subjectTheme(paper.subject);
          return (
            <button
              key={paper.subject}
              disabled={!entry || entry.total === 0}
              onClick={() => navigate(switchMockSubject(state, questions, paper.subject))}
              className={`inline-flex items-center min-h-11 rounded-full px-3 text-xs font-medium border transition disabled:opacity-40 ${
                active ? paperTheme.chipActive : `bg-card ${paperTheme.hoverBorder}`
              }`}
            >
              <span className={`w-2 h-2 rounded-full mr-1.5 ${active ? "bg-white/80" : paperTheme.dot}`} />
              {shortSubject(paper.subject)} · {entry ? `${entry.answered}/${entry.total}` : "0"}
              {entry?.flagged ? ` · ⚑${entry.flagged}` : ""}
            </button>
          );
        })}
      </div>
      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full ${theme.bar} transition-[width] duration-500 ease-out motion-reduce:transition-none`}
          style={{ width: `${progressNow.total ? (progressNow.answered / progressNow.total) * 100 : 0}%` }}
        />
      </div>
      </div>

      <div className="text-xs text-muted-foreground mb-1">
        {q.subject} · Question {q.indexInSubject + 1}
        {q.provenance ? ` · ${q.provenance.replace(/_/g, " ")}` : ""}
      </div>
      {q.source_label && <div className="text-[10px] text-amber-600 mb-2">⚠ {q.source_label}</div>}
      {(q.passage || q.passage_text) && (
        <div className="rounded-xl border bg-muted/40 p-4 mb-4 text-sm whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
          {q.passage || q.passage_text}
        </div>
      )}
      <MathText text={q.question_text} className="text-base font-medium mb-4 block break-words" as="div" />
      <div className="space-y-2 mb-5">
        {q.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => updateState(answerMockQuestion(state, state.currentIndex, i))}
            className={`w-full min-h-11 text-left px-4 py-3 rounded-xl border text-sm transition break-words active:scale-[0.99] ${
              state.answers[state.currentIndex] === i
                ? theme.selected
                : `bg-card ${theme.hoverBorder}`
            }`}
          >
            <span className="font-mono mr-2 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
            <MathText text={opt} className="break-words" />
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 mb-6">
        <button
          disabled={state.currentIndex === 0}
          onClick={() => navigate(goToMockQuestion(state, state.currentIndex - 1))}
          className="inline-flex items-center gap-1 h-10 px-4 rounded-xl border bg-card text-sm font-medium disabled:opacity-40 hover:border-indigo-300 transition"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <button
          onClick={() => updateState(toggleMockFlag(state, state.currentIndex))}
          className={`inline-flex items-center gap-1 h-10 px-4 rounded-xl border text-sm font-medium transition ${
            flaggedHere ? "bg-amber-100 border-amber-300 text-amber-800" : "bg-card hover:border-amber-300"
          }`}
        >
          <Flag className="w-4 h-4" /> {flaggedHere ? "Flagged for review" : "Flag for review"}
        </button>
        <button
          disabled={state.currentIndex >= questions.length - 1}
          onClick={() => navigate(goToMockQuestion(state, state.currentIndex + 1))}
          className="inline-flex items-center gap-1 h-10 px-4 rounded-xl border bg-card text-sm font-medium disabled:opacity-40 hover:border-indigo-300 transition"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          {q.subject} question grid
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cells.map((cell) => (
            <button
              key={cell.globalIndex}
              onClick={() => navigate(goToMockQuestion(state, cell.globalIndex))}
              title={`Question ${cell.numberInSubject}${cell.answered ? " · answered" : " · unanswered"}${cell.flagged ? " · flagged" : ""}`}
              className={`relative w-10 h-10 rounded-lg text-xs font-semibold border transition ${
                cell.current
                  ? "ring-2 ring-indigo-500 border-indigo-500"
                  : cell.answered
                    ? "bg-emerald-100 border-emerald-300 text-emerald-800"
                    : cell.visited
                      ? "bg-amber-50 border-amber-200 text-amber-800"
                      : "bg-muted/60 border-transparent text-muted-foreground"
              }`}
            >
              {cell.numberInSubject}
              {cell.flagged && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white" />}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 mt-3 text-[11px] text-muted-foreground">
          <span><span className="inline-block w-2.5 h-2.5 rounded bg-emerald-200 mr-1" />answered</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded bg-amber-100 mr-1" />seen, unanswered</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded bg-muted mr-1" />not seen</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 mr-1" />flagged</span>
        </div>
      </div>

      {confirmingSubmit && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card rounded-3xl shadow-lift p-6 max-w-sm w-full">
            <h3 className="font-semibold text-lg mb-2">Submit exam?</h3>
            <p className="text-sm text-muted-foreground mb-5">
              {progressNow.answered} of {progressNow.total} answered · {progressNow.unanswered} unanswered ·{" "}
              {progressNow.flagged} flagged for review · {formatClock(timeLeft)} left.
              Unanswered questions score zero. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmingSubmit(false)}
                className="flex-1 min-h-12 rounded-full border border-border bg-card font-semibold hover:border-indigo-300 transition"
              >
                Keep working
              </button>
              <button
                onClick={() => { setConfirmingSubmit(false); finish(false); }}
                className="flex-1 min-h-12 rounded-full bg-primary text-white font-bold shadow-lift hover:bg-indigo-700 active:scale-[0.98] transition"
              >
                Submit now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
