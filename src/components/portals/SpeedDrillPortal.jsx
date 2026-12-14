import React, { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Gauge, Play, Zap, AlertTriangle, CheckCircle2, XCircle, Lightbulb } from "lucide-react";
import { fetchQuestions } from "@/lib/questions";
import { recordAttempt } from "@/lib/learning";
import { calculateExamReadiness } from "@/lib/readiness";
import { loadMockHistory, DEFAULT_MOCK_SUBJECTS, formatClock } from "@/lib/mockExam";
import {
  drillPlan,
  paceStatus,
  paceTargetForSubject,
  scoreDrill,
  groupTimedEvidence,
  recordTimedEvidence,
} from "@/lib/speedDrill";
import { db } from "@/api/alphaClient";
import { hasApi } from "@/lib/apiConfig";
import MathText from "./MathText";
import ScoreReveal from "@/components/ScoreReveal";
import { celebrate, scoreHeadline } from "@/lib/fun";
import { subjectTheme } from "@/lib/subjectTheme";


const DRILL_SUBJECTS = ["Use of English", "Mathematics", "Chemistry", "Physics"];
const DRILL_SIZES = [10, 20, 40];

const VERDICTS = {
  exam_ready_pace: "Exam-ready pace — fast AND accurate. 🔥 This is the standard to repeat.",
  accurate_too_slow: "Accurate but too slow — you know it, now make it automatic. The shortcuts below are the fix.",
  fast_but_inaccurate: "Fast but inaccurate — speed bought with errors scores nothing. Slow to the target, not past it. You can do both.",
  well_behind_pace: "Well behind pace for now — first rebuild accuracy untimed, then re-drill at target pace. One step at a time.",
  building: "Building — pace and accuracy are both moving. Repeat drills on this topic and watch it climb.",
  no_questions: "No questions were sat.",
};

export default function SpeedDrillPortal({ config, onComplete }) {
  const [subject, setSubject] = useState(config.subject || null);
  const [count, setCount] = useState(config.question_count || config.count || 20);
  const [phase, setPhase] = useState(config.subject ? "loading" : "setup");
  const [questions, setQuestions] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const answersRef = useRef({});
  const [elapsed, setElapsed] = useState(0);
  const [report, setReport] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [evidenceNote, setEvidenceNote] = useState("");
  const startedAt = useRef(0);
  const enteredAt = useRef(0);
  const perTimes = useRef([]);
  const doneRef = useRef(false);
  const doneClickedRef = useRef(false);
  const celebratedRef = useRef(false);

  const plan = subject ? drillPlan({ subject, count }) : null;
  const durationSeconds = questions && plan ? questions.length * plan.paceTargetSeconds : 0;

  const load = useCallback(async (subj, n) => {
    setPhase("loading");
    setError(null);
    try {
      const qs = await fetchQuestions({
        concept: config.concept,
        subject: subj,
        exam: config.exam || "JAMB",
        count: n,
        difficulty: config.difficulty || "exam",
        exclude: config.seenQuestions || [],
      });
      setMeta(qs.meta || null);
      if (!qs.length) {
        setError(
          `No ${subj} questions are available yet${config.concept ? ` for "${config.concept}"` : ""}. ` +
          "The bank cannot supply this drill — nothing has been faked or repeated."
        );
        setPhase("error");
        return;
      }
      setQuestions(qs);
      setPhase("ready");
    } catch {
      setError("Could not load drill questions right now. Returning to Alpha.");
      setPhase("error");
    }
    // config is fixed for the life of the portal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (config.subject) load(config.subject, config.question_count || config.count || 20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = useCallback(async (finalAnswers) => {
    if (doneRef.current || !questions || !plan) return;
    doneRef.current = true;
    if (enteredAt.current) {
      perTimes.current[idx] = (perTimes.current[idx] || 0) + (Date.now() - enteredAt.current) / 1000;
    }
    const answerList = questions.map((_, i) => finalAnswers[i] ?? null);
    const scored = scoreDrill(questions, answerList, perTimes.current, plan.paceTargetSeconds);
    setReport(scored);
    setPhase("report");
    setEvidenceNote("Recording timed evidence for mastery and spaced review…");

    // Timed evidence into the existing mastery/spaced path, per concept.
    let records = [];
    try {
      const groups = groupTimedEvidence(
        questions.map((q, i) => ({ question: q, subject, student: answerList[i], seconds: perTimes.current[i] || 0 })),
        { exam: config.exam || "JAMB", fallbackConcept: config.concept || null }
      );
      const recorded = await recordTimedEvidence(groups, {
        recordAttemptFn: recordAttempt,
        db: (await hasApi()) ? db : null,
        portalType: "speed_drill",
      });
      records = recorded.records;
      setEvidenceNote("Recorded as timed evidence — it feeds mastery and spaced review per concept, labelled as a drill, not untimed practice.");
    } catch {
      records = [];
      setEvidenceNote("Could not record timed evidence — your drill score above is still exact.");
    }
    try {
      setReadiness(calculateExamReadiness(config.exam || "JAMB", records, null, null, {
        mockHistory: loadMockHistory(),
        subjects: DEFAULT_MOCK_SUBJECTS,
      }));
    } catch {
      setReadiness(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, plan, idx, subject]);

  useEffect(() => {
    if (phase !== "running") return;
    const tick = setInterval(() => {
      const secs = (Date.now() - startedAt.current) / 1000;
      setElapsed(secs);
      if (secs >= durationSeconds) finish(answersRef.current);
    }, 250);
    return () => clearInterval(tick);
  }, [phase, durationSeconds, finish]);

  // Confetti once, only for a genuine exam-ready-pace verdict.
  useEffect(() => {
    if (phase === "report" && report?.verdict === "exam_ready_pace" && !celebratedRef.current) {
      celebratedRef.current = true;
      celebrate("drill");
    }
  }, [phase, report]);

  const start = () => {
    startedAt.current = Date.now();
    enteredAt.current = Date.now();
    setElapsed(0);
    setPhase("running");
  };

  const goTo = (i) => {
    if (enteredAt.current) {
      perTimes.current[idx] = (perTimes.current[idx] || 0) + (Date.now() - enteredAt.current) / 1000;
    }
    setIdx(i);
    enteredAt.current = Date.now();
  };

  const choose = (option) => {
    const next = { ...answersRef.current, [idx]: option };
    answersRef.current = next;
    setAnswers(next);
    // Speed drill: answering moves you on. Back is there if you must change.
    if (idx < questions.length - 1) goTo(idx + 1);
  };

  const done = (followUp = null) => {
    if (!report || doneClickedRef.current) return;
    doneClickedRef.current = true;
    onComplete({
      // "Run it back": Home relaunches a fresh drill on this subject,
      // excluding the questions just sat so it is not a memorised repeat.
      follow_up: followUp
        ? {
            kind: "speed_drill", subject, concept: config.concept || null,
            question_count: questions.length,
            seenQuestions: questions.map((q) => q.id || q.question_text).filter(Boolean),
          }
        : null,
      total: report.total,
      correct: report.correct,
      unanswered: report.unanswered,
      score: report.score,
      mistakes: report.mistakes,
      perQuestionTimes: perTimes.current.slice(0, questions.length),
      totalTime: report.totalSeconds,
      timed: true,
      assessmentMode: "speed_drill",
      evidence_recorded: true,
      summary_label: `${subject} speed drill${config.concept ? ` — ${config.concept}` : ""}`,
      drill: {
        subject,
        paceTargetSeconds: report.paceTargetSeconds,
        avgSecondsPerQuestion: report.avgSecondsPerQuestion,
        withinTargetPercent: report.withinTargetPercent,
        rushedErrors: report.rushedErrors,
        verdict: report.verdict,
        shortfall: Boolean(meta?.shortfall),
        requested: meta?.requested ?? count,
        delivered: questions.length,
      },
      readiness: readiness
        ? { level: readiness.overallLevel, score: readiness.overallScore, explanation: readiness.explanation }
        : null,
    });
  };

  if (phase === "setup") {
    return (
      <div className="max-w-md mx-auto p-6">
        <div className="flex items-center gap-2 text-indigo-600 mb-1">
          <Gauge className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">Speed drill</span>
        </div>
        <h2 className="text-xl font-semibold mb-2">Train at real UTME pace</h2>
        <p className="text-sm text-muted-foreground mb-5">
          English at 30s/question banks time for Mathematics, Physics and Chemistry at
          45s/question — together exactly 180 questions in 120 minutes. Pick a subject:
        </p>
        <div className="grid grid-cols-2 gap-2 mb-5">
          {DRILL_SUBJECTS.map((s) => {
            const theme = subjectTheme(s);
            return (
            <button
              key={s}
              onClick={() => setSubject(s)}
              className={`rounded-xl border px-3 py-3 min-h-11 text-left text-sm transition active:scale-[0.98] ${
                subject === s ? `${theme.selected} font-semibold` : `bg-card ${theme.hoverBorder}`
              }`}
            >
              <span className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${theme.dot}`} />
              {s}
              <span className="block text-xs text-muted-foreground mt-0.5">{paceTargetForSubject(s)}s/question</span>
            </button>
            );
          })}
        </div>
        <div className="flex gap-2 mb-6">
          {DRILL_SIZES.map((n) => (
            <button
              key={n}
              onClick={() => setCount(n)}
              className={`flex-1 rounded-xl border px-3 min-h-11 text-sm transition active:scale-[0.98] ${
                count === n ? "border-indigo-500 bg-indigo-50 font-semibold" : "bg-card hover:border-indigo-300"
              }`}
            >
              {n} questions
            </button>
          ))}
        </div>
        <button
          disabled={!subject}
          onClick={() => load(subject, count)}
          className="w-full h-11 rounded-xl bg-indigo-600 text-white font-semibold disabled:opacity-40 hover:bg-indigo-500 transition"
        >
          Load drill
        </button>
      </div>
    );
  }

  if (phase === "loading") {
    return <div className="p-10 text-center text-muted-foreground">Alpha is preparing your drill…</div>;
  }

  if (phase === "error") {
    return (
      <div className="p-6 text-center max-w-md mx-auto">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-4">{error}</p>
        <button
          onClick={() => onComplete({ total: 0, correct: 0, score: 0, mistakes: [], unanswered: 0, aborted: true })}
          className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 transition"
        >
          Back to Alpha
        </button>
      </div>
    );
  }

  if (phase === "ready" && questions && plan) {
    return (
      <div className="max-w-md mx-auto p-6 text-center">
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">Speed drill</div>
        <div className="text-xl font-semibold mb-1">{subject}{config.concept ? ` — ${config.concept}` : ""}</div>
        <p className="text-sm text-muted-foreground mb-5">
          {questions.length} questions · {formatClock(durationSeconds)} · target {plan.paceTargetSeconds}s/question.
          Answering moves you to the next question. The drill ends itself when time runs out.
        </p>
        {meta?.shortfall && (
          <p className="text-sm text-amber-600 mb-4">
            Only {meta.delivered} of {meta.requested} questions are available — this is a short
            drill at the same pace, not a full set. Nothing was repeated to fill it.
          </p>
        )}
        <button
          onClick={start}
          className="w-full h-11 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 transition inline-flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" /> Start drill
        </button>
      </div>
    );
  }

  if (phase === "report" && report) {
    const missedOrSlow = report.perQuestion.filter((p) => !p.correct || p.slowCorrect);
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">Drill report</div>
        <h2 className="text-2xl font-bold mb-1">
          {report.correct}/{report.total} correct · <ScoreReveal value={report.score} suffix="%" />
        </h2>
        <p className="text-sm font-medium mb-1">{scoreHeadline(report.score)}</p>
        <p className="text-sm text-muted-foreground mb-5">{VERDICTS[report.verdict]}</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
          {[
            ["Avg pace", `${report.avgSecondsPerQuestion}s/q`],
            ["Target", `${report.paceTargetSeconds}s/q`],
            ["Within target", `${report.withinTargetPercent}%`],
            ["Median", `${report.medianSecondsPerQuestion}s/q`],
            ["Rushed errors", String(report.rushedErrors)],
            ["Slow but right", String(report.slowCorrect)],
            ["Unanswered", String(report.unanswered)],
            ["Time used", formatClock(report.totalSeconds)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border bg-card px-3 py-2">
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
              <div className="font-semibold">{value}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mb-5">
          {evidenceNote}
          {readiness && (
            <> Exam readiness now <strong>{readiness.overallScore}/100 ({readiness.overallLevel.replace(/_/g, " ")})</strong> — {readiness.explanation}</>
          )}
        </p>
        {missedOrSlow.length > 0 && (
          <>
            <h3 className="font-semibold mb-2">Shortcut training — missed or slow questions</h3>
            <div className="space-y-3 mb-6">
              {missedOrSlow.map((p) => (
                <div key={p.index} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start gap-2 mb-1">
                    {p.correct
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                      : <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />}
                    <MathText text={p.question.question_text} className="text-sm font-medium break-words" as="div" />
                  </div>
                  <div className="text-xs text-muted-foreground mb-2">
                    {p.seconds}s (target {report.paceTargetSeconds}s)
                    {p.rushedError ? " · rushed error" : p.slowCorrect ? " · correct but slow" : !p.answered ? " · unanswered" : ""}
                    {" · correct: "}{String.fromCharCode(65 + p.question.correct_index)}. <MathText text={p.question.options[p.question.correct_index]} className="break-words" />
                  </div>
                  {p.explanation && <MathText text={p.explanation} className="text-sm mb-2 block break-words" as="div" />}
                  {p.shortcut && (
                    <p className="text-sm text-indigo-700 bg-indigo-50 rounded-lg px-3 py-2 flex gap-2">
                      <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="break-words">
                        <strong>{p.shortcut.source === "question" ? "Shortcut:" : "Fast method:"}</strong> <MathText text={p.shortcut.text} className="break-words" />
                      </span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => done(true)}
            className="flex-1 min-h-11 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 active:scale-[0.98] transition px-4"
          >
            Run it back — {subject} drill, fresh questions
          </button>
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

  // Running
  const q = questions[idx];
  const answeredCount = Object.keys(answers).length;
  const pace = paceStatus({
    elapsedSeconds: elapsed,
    answeredCount,
    totalQuestions: questions.length,
    paceTargetSeconds: plan.paceTargetSeconds,
  });
  const timeLeft = Math.max(0, durationSeconds - elapsed);
  const paceStyles = {
    ahead: "bg-emerald-50 text-emerald-700 border-emerald-200",
    on_pace: "bg-indigo-50 text-indigo-700 border-indigo-200",
    behind: "bg-red-50 text-red-700 border-red-200",
  };
  const paceText =
    pace.status === "ahead"
      ? `${Math.abs(pace.deltaSeconds)}s ahead of pace`
      : pace.status === "behind"
        ? `${Math.abs(pace.deltaSeconds)}s behind pace — need ${pace.requiredPaceSeconds}s/question from here`
        : "On pace";

  const theme = subjectTheme(subject);
  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6">
      <div className="sticky top-0 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-1 pb-2 mb-3 bg-background/85 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium bg-muted rounded-full px-3 py-1">
          {answeredCount}/{questions.length} answered
        </span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold border rounded-full px-3 py-1 ${paceStyles[pace.status]}`}>
          <Zap className="w-3.5 h-3.5" /> {paceText}
        </span>
        <span className={`inline-flex items-center gap-1 font-mono text-sm ${timeLeft < 30 ? "text-red-500 font-bold" : "text-muted-foreground"}`}>
          <Clock className="w-4 h-4" /> {formatClock(timeLeft)}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full ${theme.bar} transition-[width] duration-500 ease-out motion-reduce:transition-none`}
          style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
        />
      </div>
      </div>
      <div className="text-xs text-muted-foreground mb-1">
        Question {idx + 1} of {questions.length} · target {plan.paceTargetSeconds}s
        {q.provenance ? ` · ${q.provenance.replace(/_/g, " ")}` : ""}
      </div>
      {q.source_label && <div className="text-[10px] text-amber-600 mb-2">⚠ {q.source_label}</div>}
      {(q.passage || q.passage_text) && (
        <div className="rounded-xl border bg-muted/40 p-4 mb-4 text-sm whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
          {q.passage || q.passage_text}
        </div>
      )}
      <MathText text={q.question_text} className="text-base font-medium mb-4 block break-words" as="div" />
      <div className="space-y-2 mb-6">
        {q.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => choose(i)}
            className={`w-full min-h-11 text-left px-4 py-3 rounded-xl border text-sm transition break-words active:scale-[0.98] ${
              answers[idx] === i ? theme.selected : `bg-card ${theme.hoverBorder}`
            }`}
          >
            <span className="font-mono mr-2 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
            <MathText text={opt} className="break-words" />
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <button
          disabled={idx === 0}
          onClick={() => goTo(idx - 1)}
          className="h-10 px-4 rounded-xl border bg-card text-sm font-medium disabled:opacity-40 hover:border-indigo-300 transition"
        >
          Back
        </button>
        {idx < questions.length - 1 ? (
          <button
            onClick={() => goTo(idx + 1)}
            className="h-10 px-4 rounded-xl border bg-card text-sm font-medium hover:border-indigo-300 transition"
          >
            Skip
          </button>
        ) : (
          <button
            onClick={() => finish(answersRef.current)}
            className="h-10 px-5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 transition"
          >
            Finish drill
          </button>
        )}
      </div>
    </div>
  );
}
