import React, { Suspense, lazy } from "react";
import PortalShell from "./PortalShell";
// Lazy: keeps KaTeX + portal code out of the initial bundle.
const QuestionRunner = lazy(() => import("./QuestionRunner"));
const LessonPortal = lazy(() => import("./LessonPortal"));
const MockExamPortal = lazy(() => import("./MockExamPortal"));
const SpeedDrillPortal = lazy(() => import("./SpeedDrillPortal"));
const FlashcardsPortal = lazy(() => import("./FlashcardsPortal"));
import { ListChecks, FileText, Stethoscope, RefreshCw, Swords, ClipboardCheck, ShieldCheck, Timer, Gauge, Layers } from "lucide-react";
import { questionsForSubject, secondsPerQuestion, UTME_GEOMETRY } from "@/lib/curriculum";

const META = {
  quiz: { icon: ListChecks, accent: "indigo" },
  practice: { icon: ListChecks, accent: "indigo" },
  diagnostic: { icon: ClipboardCheck, accent: "emerald" },
  exam: { icon: FileText, accent: "rose" },
  review: { icon: RefreshCw, accent: "emerald" },
  challenge: { icon: Swords, accent: "amber" },
  mistake_clinic: { icon: Stethoscope, accent: "rose" },
  mastery_check: { icon: ShieldCheck, accent: "indigo" },
  mock_exam: { icon: Timer, accent: "rose" },
  speed_drill: { icon: Gauge, accent: "amber" },
  flashcards: { icon: Layers, accent: "indigo" },
};

// Real UTME pace: 180 questions / 120 minutes = ~40 seconds per question.
// Timed portals train at that pace unless the config explicitly asks for
// slower practice pace; untimed portals are labelled practice pace so a
// slow set is never mistaken for exam readiness.
const EXAM_PACE = UTME_GEOMETRY.secondsPerQuestion; // 40
const PRACTICE_PACE = 90; // seconds/question when a slower timed set is requested

function normalizeConfig(type, config = {}) {
  const exam = config.exam || "JAMB";
  const subject = config.subject;
  const pace = secondsPerQuestion(exam) || EXAM_PACE;
  let count = config.question_count || config.count || null;
  let durationSeconds =
    config.duration_seconds ||
    (config.duration_minutes ? Math.round(config.duration_minutes * 60) : null) ||
    config.duration ||
    null;
  let paceLabel;
  let paceSecondsPerQuestion = pace;
  let isExamPace = false;

  switch (type) {
    case "exam": {
      // A subject paper at real size and pace: English 60Q, others 40Q.
      const paperSize = questionsForSubject(subject, exam);
      if (paperSize) count = paperSize;
      count = count || 40;
      durationSeconds = count * pace;
      isExamPace = true;
      paceLabel =
        exam === "JAMB"
          ? `Exam pace — ${pace}s/question. Single-subject paper; the full UTME is ${UTME_GEOMETRY.totalQuestions} questions in ${UTME_GEOMETRY.durationMinutes} minutes.`
          : `Exam pace — ${pace}s/question.`;
      break;
    }
    case "mastery_check": {
      count = count || 20;
      durationSeconds = count * pace;
      isExamPace = true;
      paceLabel = `Exam pace — ${pace}s/question, no hints.`;
      break;
    }
    case "quiz":
    case "challenge": {
      count = count || 10;
      if (config.pace === "practice") {
        paceSecondsPerQuestion = PRACTICE_PACE;
        durationSeconds = count * PRACTICE_PACE;
        paceLabel = `Practice pace — ${PRACTICE_PACE}s/question, slower than real exam pace (${pace}s/question).`;
      } else {
        // Quiz defaults train exam pace, not 112s/question.
        durationSeconds = count * pace;
        isExamPace = true;
        paceLabel = `Exam pace — ${pace}s/question, like the real UTME.`;
      }
      break;
    }
    case "diagnostic": {
      count = count || 10;
      paceSecondsPerQuestion = 60;
      durationSeconds = count * 60;
      paceLabel = `Diagnostic pace — 60s/question. Real exam pace is ${pace}s/question; this set is for finding gaps, not speed.`;
      break;
    }
    default: {
      // practice / review / mistake_clinic: untimed unless configured.
      count = count || 8;
      paceSecondsPerQuestion = null;
      paceLabel = `Practice pace — untimed while you learn. Real exam pace is ${pace}s/question.`;
      break;
    }
  }

  return {
    ...config,
    exam,
    subject,
    assessmentMode: config.assessmentMode || type,
    question_count: count,
    duration_seconds: durationSeconds,
    duration_minutes: durationSeconds ? durationSeconds / 60 : undefined,
    paceLabel,
    paceSecondsPerQuestion,
    isExamPace,
    // Seen-question exclusion, however the caller named it.
    seenQuestions: config.seenQuestions || config.seen_questions || config.exclude || config.seen || [],
  };
}

export default function PortalRouter({ portal, onComplete, onExit }) {
  const { type, config = {} } = portal;
  if (type === "lesson")
    return (
      <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Alpha is preparing your lesson…</div>}>
        <LessonPortal config={config} onComplete={onComplete} onExit={onExit} />
      </Suspense>
    );

  // Phase 4 modes own their whole flow (assembly, strict exam state,
  // per-concept timed evidence) — they only need the shell + seen list.
  const seenQuestions =
    config.seenQuestions || config.seen_questions || config.exclude || config.seen || [];
  if (type === "mock_exam" || type === "full_mock" || type === "cbt_mock") {
    const m = META.mock_exam;
    return (
      <PortalShell
        title={config.title || "Full CBT mock exam"}
        subtitle="English 60 + 40/40/40 · 120 minutes · /400"
        icon={m.icon}
        accent={m.accent}
        onExit={onExit}
      >
        <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Alpha is assembling your mock…</div>}><MockExamPortal config={{ ...config, seenQuestions }} onComplete={onComplete} /></Suspense>
      </PortalShell>
    );
  }
  if (type === "speed_drill") {
    const m = META.speed_drill;
    return (
      <PortalShell
        title={config.title || "Speed drill"}
        subtitle={config.concept || config.subject || "Real UTME pace training"}
        icon={m.icon}
        accent={m.accent}
        onExit={onExit}
      >
        <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Alpha is preparing your drill…</div>}><SpeedDrillPortal config={{ ...config, seenQuestions }} onComplete={onComplete} /></Suspense>
      </PortalShell>
    );
  }

  if (type === "flashcards") {
    const m = META.flashcards;
    return (
      <PortalShell title={config.title || "Flashcards"} subtitle={config.subject || "Recall practice + formula sheets"} icon={m.icon} accent={m.accent} onExit={onExit}>
        <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Alpha is shuffling your cards…</div>}>
          <FlashcardsPortal mistakes={config.mistakes || []} records={config.records || []} config={config} onComplete={onComplete} onExit={onExit} />
        </Suspense>
      </PortalShell>
    );
  }

  const m = META[type] || META.quiz;
  // Tutoring (hint ladder / Socratic / immediate feedback) is practice-only.
  // Exam, mastery_check, quiz and diagnostic measure unaided performance.
  const tutorEnabled = type === "practice" || type === "review" || type === "mistake_clinic";
  const normalized = normalizeConfig(type, config);
  return (
    <PortalShell
      title={config.title || `${type.replace(/_/g, " ")} portal`}
      subtitle={config.concept}
      icon={m.icon}
      accent={m.accent}
      onExit={onExit}
    >
      <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Alpha is preparing your questions…</div>}>
        <QuestionRunner config={{ ...normalized, tutorEnabled }} onComplete={onComplete} />
      </Suspense>
    </PortalShell>
  );
}
