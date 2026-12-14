import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Lightbulb, AlertTriangle, Brain, Target, CheckCircle2, XCircle, ArrowRight, Scale, Zap,
} from "lucide-react";
import PortalShell from "./PortalShell";
import MathText from "./MathText";
import HintLadder from "./HintLadder";
import SocraticPanel from "./SocraticPanel";
import { teachLesson, generateHintLadder } from "@/lib/alphaEngine";
import { buildHintLadder } from "@/lib/teaching";
import { getConceptByName, getPrerequisites, getDependents, getTopicForConcept } from "@/lib/curriculum";
import { Button as ButtonBase } from "@/components/ui/button";

const Button = /** @type {any} */ (ButtonBase);

const KIND = {
  analogy: { icon: Lightbulb, color: "amber", label: "Think of it like this" },
  explanation: { icon: BookOpen, color: "indigo", label: "The real explanation" },
  example: { icon: Target, color: "emerald", label: "Worked example" },
  trap: { icon: AlertTriangle, color: "rose", label: "Common trap" },
  shortcut: { icon: Zap, color: "emerald", label: "Fast method — under 40 seconds" },
  compare: { icon: Scale, color: "violet", label: "Compare" },
  memory: { icon: Brain, color: "violet", label: "Memory hook" },
  exam: { icon: Target, color: "indigo", label: "Exam connection" },
};
const COLORS = {
  amber: "text-amber-600 bg-amber-50",
  indigo: "text-indigo-600 bg-indigo-50",
  emerald: "text-emerald-600 bg-emerald-50",
  rose: "text-rose-600 bg-rose-50",
  violet: "text-violet-600 bg-violet-50",
};

function TeachCard({ kind, heading, body }) {
  const meta = KIND[kind] || KIND.explanation;
  const Icon = meta.icon;
  return (
    <div>
      <div className="inline-flex items-center gap-2 text-sm font-semibold mb-2">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${COLORS[meta.color]}`}>
          <Icon className="w-4 h-4" />
        </span>
        {heading || meta.label}
      </div>
      <MathText text={body} className="text-sm leading-relaxed pl-9 whitespace-pre-line block" as="div" />
    </div>
  );
}

/**
 * Honest offline fallback when the AI lesson can't load: a map of where
 * this concept sits (topic, prerequisites, what it unlocks) built from
 * the local curriculum graph. It does NOT pretend to teach the concept,
 * and finishing it never marks the concept learned.
 */
function fallbackLesson(config = {}) {
  const exam = config.exam || "JAMB";
  const subject = config.subject;
  const concept = config.concept || "this topic";
  const node = subject ? getConceptByName(exam, subject, concept) : null;
  const topic = subject ? getTopicForConcept(exam, subject, concept) : null;
  const prereqs = subject ? getPrerequisites(exam, subject, concept) : [];
  const dependents = node ? getDependents(exam, subject, concept) : [];
  const sections = [
    {
      kind: "explanation",
      heading: "Alpha AI couldn't be reached",
      body:
        `This is the offline map for **${concept}**${subject ? ` (${subject})` : ""}` +
        `${topic ? `, in the topic "${topic.name}"` : ""} — not the full lesson. ` +
        `Tap "Retry lesson" when your connection is back and Alpha will teach it properly. ` +
        `Nothing here marks ${concept} as learned.`,
    },
  ];
  if (prereqs.length) {
    sections.push({
      kind: "compare",
      heading: "Before this, you need",
      body: prereqs.map((c) => `• **${c.name}**${c.subject && c.subject !== subject ? ` (${c.subject})` : ""}`).join("\n") +
        "\n\nIf any of these feel shaky, repair that first — this concept builds on them.",
    });
  }
  if (dependents.length) {
    sections.push({
      kind: "exam",
      heading: "This unlocks",
      body: dependents.slice(0, 6).map((c) => `• **${c.name}**`).join("\n"),
    });
  }
  if (node && typeof node.examWeight === "number") {
    sections.push({
      kind: "exam",
      heading: "Exam weight",
      body: node.examWeight >= 3
        ? "High — this is heavily tested territory. Worth real mastery, not a skim."
        : node.examWeight === 2
          ? "Medium — regularly tested. Get it solid, then move on."
          : node.examWeight === 1
            ? "Light — appears occasionally. Learn the core idea well."
            : "Foundation — it mainly matters because later topics stand on it.",
    });
  }
  return { title: `${concept} — offline map`, sections, check_question: null, fallback: true };
}

/** @param {{config?: any, onComplete?: any, onExit?: any}} props */
export default function LessonPortal({ config = {}, onComplete, onExit }) {
  const [lesson, setLesson] = useState(null);
  const [err, setErr] = useState(null);
  const [step, setStep] = useState(0);
  const [checkAnswer, setCheckAnswer] = useState(null);
  const [checkRevealed, setCheckRevealed] = useState(false);
  // Socratic/hint assistance on the check question — tracked honestly so a
  // hint-assisted check is never reported as independent understanding.
  const [checkState, setCheckState] = useState(null); // 'correct'|'wrong'|'revealed'
  const [hintLevel, setHintLevel] = useState(0);
  const [ladder, setLadder] = useState(null);
  const [retries, setRetries] = useState(0);
  const [firstAttemptCorrect, setFirstAttemptCorrect] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setErr(null);
    setLesson(null);
    setStep(0);
    teachLesson(config)
      .then((l) => { if (!cancelled) setLesson(l); })
      .catch(() => {
        if (!cancelled) {
          setErr("Alpha AI couldn't be reached, so the full lesson didn't load.");
          setLesson(fallbackLesson(config));
        }
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.concept, config.subject, config.exam, reloadKey]);

  const finishAborted = () =>
    onComplete({
      total: 0, correct: 0, score: 0, mistakes: [],
      learned: false, aborted: true, concept: config.concept,
    });

  const finish = () =>
    onComplete({
      total: 0,
      correct: 0,
      score: 0,
      mistakes: [],
      // The offline fallback map is not a lesson — never mark learned.
      learned: !lesson?.fallback,
      fallback: Boolean(lesson?.fallback),
      concept: config.concept,
      check_correct:
        lesson?.check_question && checkAnswer !== null
          ? checkAnswer === lesson.check_question.correct_index
          : null,
      check_first_attempt_correct: firstAttemptCorrect,
      check_hint_level: hintLevel,
      check_retries: retries,
      check_assisted: hintLevel > 0 || retries > 0 || checkState === "revealed",
      check_independent_correct:
        firstAttemptCorrect === true && hintLevel === 0 && retries === 0,
    });

  if (!lesson) {
    return (
      <PortalShell title="Lesson" subtitle={config.concept} icon={BookOpen} accent="indigo" onExit={onExit}>
        <div className="text-center text-muted-foreground py-10">Alpha is preparing your lesson…</div>
      </PortalShell>
    );
  }

  // One source of truth: teachLesson returns { title, sections[], check_question }.
  const cards = (lesson.sections || [])
    .filter((sec) => sec && sec.body)
    .map((sec) => ({ kind: sec.kind || "explanation", heading: sec.heading, body: sec.body }));
  if (lesson.check_question) {
    cards.push({
      kind: "check",
      question: lesson.check_question.question,
      options: lesson.check_question.options || [],
      correct_index: lesson.check_question.correct_index,
      explanation: lesson.check_question.explanation,
    });
  }

  if (!cards.length) {
    return (
      <PortalShell title="Lesson" subtitle={config.concept} icon={BookOpen} accent="indigo" onExit={onExit}>
        <div className="p-6 text-center text-muted-foreground">
          This lesson came back empty — nothing was marked as learned.
          <div className="mt-4 flex gap-2 justify-center">
            <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Retry lesson</Button>
            <Button onClick={finishAborted}>Back to Alpha</Button>
          </div>
        </div>
      </PortalShell>
    );
  }

  const card = cards[step];
  const isCheck = card && card.kind === "check";
  const isLast = step >= cards.length - 1;

  const checkQuestion = lesson.check_question
    ? {
        question_text: lesson.check_question.question,
        options: lesson.check_question.options || [],
        correct_index: lesson.check_question.correct_index,
        explanation: lesson.check_question.explanation,
        concept: config.concept,
        subject: config.subject,
      }
    : null;

  const revealHint = (level) => {
    setHintLevel((h) => Math.max(h, level));
    if (level >= 4) {
      setCheckState("revealed");
      setCheckRevealed(true);
    }
    if (level === 1 && !ladder && checkQuestion) {
      generateHintLadder(checkQuestion, config)
        .then((aiLadder) => setLadder((prev) => prev || aiLadder))
        .catch(() => {});
    }
  };

  const submitCheck = () => {
    if (!checkQuestion || checkAnswer === null) return;
    const correct = checkAnswer === checkQuestion.correct_index;
    if (firstAttemptCorrect === null) setFirstAttemptCorrect(correct);
    if (correct) {
      setCheckState("correct");
      setCheckRevealed(true);
    } else {
      // Wrong: Socratic first — do not reveal the answer yet.
      setCheckState("wrong");
    }
  };

  const retryCheck = () => {
    setRetries((r) => r + 1);
    setCheckState(null);
  };

  const next = () => {
    if (isLast) { finish(); return; }
    setStep((s) => s + 1);
    setCheckAnswer(null);
    setCheckRevealed(false);
  };

  return (
    <PortalShell
      title={lesson.title || "Lesson"}
      subtitle={config.concept}
      icon={BookOpen}
      accent="indigo"
      onExit={onExit}
      footer={
        <div className="max-w-2xl mx-auto flex gap-2">
          <Button variant="ghost" onClick={onExit}>Leave lesson</Button>
          {(!isCheck || checkRevealed) && (
            <Button onClick={next} className="flex-1">
              {isLast ? "Done — what's next?" : "Continue"}
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      }
    >
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        {err && (
          <div role="alert" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="font-medium mb-1">{err}</div>
            <p className="mb-3">You're seeing the offline concept map instead. It won't mark this as learned.</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>Retry lesson</Button>
              <Button size="sm" variant="outline" onClick={finishAborted}>Back to Alpha</Button>
            </div>
          </div>
        )}
        <div className="flex gap-1 mb-5">
          {cards.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-indigo-500" : "bg-muted"}`} />
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {isCheck ? (
              <div>
                <div className="inline-flex items-center gap-2 text-sm font-semibold mb-3">
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-indigo-100 text-indigo-600">
                    <Target className="w-4 h-4" />
                  </span>
                  Quick check
                </div>
                <MathText text={card.question} className="text-base font-medium mb-4 block" as="div" />
                <div className="space-y-2">
                  {card.options.map((opt, i) => {
                    const isCorrect = i === card.correct_index;
                    const chosen = checkAnswer === i;
                    return (
                      <button
                        key={i}
                        disabled={checkRevealed || checkState === "wrong"}
                        onClick={() => setCheckAnswer(i)}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition ${
                          checkRevealed && isCorrect
                            ? "border-emerald-500 bg-emerald-50"
                            : checkRevealed && chosen && !isCorrect
                            ? "border-rose-500 bg-rose-50"
                            : chosen
                            ? "border-indigo-500 bg-indigo-50"
                            : "hover:border-indigo-300 bg-card"
                        }`}
                      >
                        <span className="font-mono mr-2 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
                        <MathText text={opt} />
                        {checkRevealed && isCorrect && <CheckCircle2 className="inline w-4 h-4 ml-2 text-emerald-600" />}
                        {checkRevealed && chosen && !isCorrect && <XCircle className="inline w-4 h-4 ml-2 text-rose-600" />}
                      </button>
                    );
                  })}
                </div>
                {!checkRevealed && checkState !== "wrong" && checkQuestion && (
                  <>
                    <HintLadder
                      ladder={ladder || buildHintLadder(checkQuestion)}
                      level={hintLevel}
                      onReveal={revealHint}
                    />
                    <Button className="mt-4" disabled={checkAnswer === null} onClick={submitCheck}>
                      Check answer
                    </Button>
                  </>
                )}
                {checkState === "wrong" && checkQuestion && (
                  <SocraticPanel
                    question={checkQuestion}
                    chosenIndex={checkAnswer}
                    config={config}
                    onRetry={retryCheck}
                    onReveal={() => revealHint(4)}
                  />
                )}
                {checkRevealed && (
                  <MathText
                    text={card.explanation}
                    className="mt-3 text-sm text-muted-foreground whitespace-pre-line block"
                    as="div"
                  />
                )}
              </div>
            ) : (
              <TeachCard kind={card.kind} heading={card.heading} body={card.body} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </PortalShell>
  );
}