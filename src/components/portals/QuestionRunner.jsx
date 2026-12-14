import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, ChevronRight, Flag, Play, Mic, MicOff, CheckCircle2, AlertTriangle, RotateCcw } from "lucide-react";
import { Button as ButtonBase } from "@/components/ui/button";

const Button = /** @type {any} */ (ButtonBase);
const Progress = /** @type {any} */ (ProgressBase);
const Badge = /** @type {any} */ (BadgeBase);
import { Progress as ProgressBase } from "@/components/ui/progress";
import { Badge as BadgeBase } from "@/components/ui/badge";
import { fetchQuestions } from "@/lib/questions";
import MathText from "./MathText";
import HintLadder from "./HintLadder";
import SocraticPanel from "./SocraticPanel";
import EnglishContext from "./EnglishContext";
import {
  buildHintLadder,
  gradeQuestionSet,
  summarizeAssistance,
  flattenEnglishSet,
  isTutorMode,
} from "@/lib/teaching";
import { generateHintLadder } from "@/lib/alphaEngine";
import { shouldAskReasoning } from "@/lib/reasoning";
import { getRecognition } from "@/lib/voice";
import { createSubmitGuard } from "@/lib/submitGuard";
import { correctLine } from "@/lib/fun";
import {
  CONFIDENCE_LEVELS, isConfidenceMode, recordConfidence,
  calibrationStats, calibrationLine,
} from "@/lib/confidence";

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

// ============================================================================
// VOICE INPUT COMPONENT
// ============================================================================

function VoiceReasoning({ onTranscript, disabled }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState(null);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Check if speech recognition is available
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
    }
  }, []);

  const startListening = useCallback(() => {
    setError(null);
    setInterim("");

    const recognition = getRecognition(
      (result) => {
        setTranscript(prev => prev ? `${prev} ${result}` : result);
        setInterim("");
        setListening(false);
      },
      () => {
        setListening(false);
      }
    );

    if (!recognition) {
      setError("Speech recognition is not supported in this browser.");
      setSupported(false);
      return;
    }

    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (e) => {
      let finalTranscript = "";
      let interimTranscript = "";
      for (let i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          finalTranscript += e.results[i][0].transcript;
        } else {
          interimTranscript += e.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
        setTranscript(prev => prev ? `${prev} ${finalTranscript}` : finalTranscript);
      }
      setInterim(interimTranscript);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setListening(false);
  }, []);

  const reset = useCallback(() => {
    setTranscript("");
    setInterim("");
    setError(null);
  }, []);

  const submit = useCallback(() => {
    if (transcript.trim()) {
      onTranscript(transcript.trim());
    }
  }, [transcript, onTranscript]);

  if (!supported) {
    return (
      <div className="bg-muted/50 rounded-xl p-4 text-center">
        <p className="text-sm text-muted-foreground mb-2">Voice input is not available in this browser.</p>
        <p className="text-xs text-muted-foreground">Type your reasoning below instead.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Voice button */}
      <div className="flex items-center gap-3">
        <button
          onClick={listening ? stopListening : startListening}
          disabled={disabled}
          className={`flex items-center justify-center w-14 h-14 rounded-full transition-all ${
            listening
              ? "bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/30"
              : "bg-indigo-100 text-indigo-600 hover:bg-indigo-200"
          }`}
          title={listening ? "Stop recording" : "Start speaking"}
        >
          {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>
        <div className="flex-1">
          {listening ? (
            <div className="text-sm text-muted-foreground">
              <span className="inline-block w-2 h-2 rounded-full bg-red-500 mr-2 animate-pulse" />
              Listening...
              {interim && <span className="block text-foreground mt-1 italic">{interim}</span>}
            </div>
          ) : transcript ? (
            <div className="text-sm text-foreground">{transcript}</div>
          ) : (
            <div className="text-sm text-muted-foreground">
              Tap the mic and speak your reasoning
            </div>
          )}
        </div>
      </div>

      {/* Transcript area */}
      {(transcript || interim) && (
        <div className="bg-muted/50 rounded-xl p-3">
          <div className="text-xs text-muted-foreground mb-1">Your reasoning:</div>
          <div className="text-sm">
            {transcript}
            {interim && <span className="text-muted-foreground italic">{interim}</span>}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="text-sm text-destructive flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {transcript && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="w-3 h-3 mr-1" /> Re-record
          </Button>
        )}
        <Button
          size="sm"
          onClick={submit}
          disabled={!transcript.trim()}
          className="ml-auto"
        >
          <CheckCircle2 className="w-3 h-3 mr-1" /> Submit reasoning
        </Button>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN QUESTION RUNNER
// ============================================================================

export default function QuestionRunner({ config, onComplete }) {
  const {
    concept, subject, exam,
    question_count: configuredCount,
    count: countAlias,
    duration_minutes,
    duration_seconds,
    difficulty,
    assessmentMode = 'practice',
    title,
    paceLabel = null,
    paceSecondsPerQuestion = null,
    isExamPace = false,
    seenQuestions = [],
    studentHistory = [],
    conceptMasteryLevel = null,
    previousRecords = {},
    examEnvironment = null,
    tutorEnabled: tutorEnabledConfig,
    questions: injectedQuestions = null,
    portal: configPortal = null,
  } = config;
  const question_count = configuredCount || countAlias || 8;
  // PortalRouter sets duration_seconds at real pace (~40s/question for
  // timed exam/quiz sets); duration_minutes remains as a legacy fallback.
  const totalSeconds = duration_seconds || (duration_minutes ? Math.round(duration_minutes * 60) : 0);
  const timed = totalSeconds > 0;
  const strictMode = assessmentMode === 'exam' || assessmentMode === 'mastery_check';
  // Tutoring (hint ladder, Socratic checks, immediate feedback) exists ONLY
  // in practice-like modes. Exam/mastery/quiz/diagnostic stay strict.
  const tutorEnabled = !strictMode && (tutorEnabledConfig ?? isTutorMode(assessmentMode));
  // Confidence tap (Sure/Unsure/Guessing before checking): practice/quiz-like
  // modes only. NEVER in mock_exam or other timed-exam modes — exam pace is
  // not slowed for metadata (confidence.js owns the mode list).
  const showConfidenceTap = isConfidenceMode({ assessmentMode, portal: configPortal });
  const [questions, setQuestions] = useState(null);
  const [phase, setPhase] = useState("ready");
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const answersRef = useRef({});
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [questionMeta, setQuestionMeta] = useState(null);
  const [error, setError] = useState(null);
  const [confidence, setConfidence] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const submitGuard = useRef(createSubmitGuard());
  const qEnteredAt = useRef(0);
  const perTimes = useRef([]);
  const startedAt = useRef(0);

  // Reasoning state
  const [reasoningRequired, setReasoningRequired] = useState(false);
  const [reasoningTranscript, setReasoningTranscript] = useState("");
  const [answerChangedCount, setAnswerChangedCount] = useState({});
  const answerChangeCountsRef = useRef({});
  const reasoningData = useRef({}); // { [questionIndex]: { transcript, category, required } }
  const [reasoningPhase, setReasoningPhase] = useState(false); // true when showing reasoning input

  // Tutor state (practice-like modes only): hint levels, AI-upgraded
  // ladders, per-question check outcome, and the assistance ledger that
  // travels in the completion payload (hint-assisted != independent).
  const [hintLevelByIdx, setHintLevelByIdx] = useState({});
  const [ladderByIdx, setLadderByIdx] = useState({});
  const [checkStateByIdx, setCheckStateByIdx] = useState({}); // idx -> 'correct'|'wrong'|'revealed'
  const [combo, setCombo] = useState(0); // consecutive unaided correct (tutor mode)
  const assistanceRef = useRef({}); // idx -> { hintLevel, retries, revealed }

  // Confidence calibration state: per-question tap (default null = untagged,
  // zero friction — Check/Next/Submit never wait on it), the entries already
  // persisted this session (tutor checks), and which indices are recorded so
  // a retry/recheck/resubmit can never double-count an answer.
  const [confidenceByIdx, setConfidenceByIdx] = useState({});
  const confidenceByIdxRef = useRef({});
  const [sessionConfidence, setSessionConfidence] = useState([]);
  const sessionConfidenceRef = useRef([]);
  const recordedConfidenceRef = useRef(new Set());

  const confidenceEntryFor = useCallback((index, isCorrect) => {
    const level = confidenceByIdxRef.current[index];
    if (!level || recordedConfidenceRef.current.has(index)) return null;
    const a = assistanceRef.current[index];
    return {
      level,
      correct: Boolean(isCorrect),
      concept, subject, exam,
      questionText: questions?.[index]?.question_text || null,
      assisted: Boolean(a?.hintLevel || a?.retries || a?.revealed),
    };
  }, [concept, subject, exam, questions]);

  // Persist one tagged answer exactly once (tutor first-check path).
  const recordConfidenceOnce = useCallback((index, isCorrect) => {
    const entry = confidenceEntryFor(index, isCorrect);
    if (!entry) return null;
    const saved = recordConfidence(entry);
    if (!saved) return null;
    recordedConfidenceRef.current.add(index);
    sessionConfidenceRef.current = [...sessionConfidenceRef.current, saved];
    setSessionConfidence(sessionConfidenceRef.current);
    return saved;
  }, [confidenceEntryFor]);

  // Submit must NEVER silently do nothing. Early submit (before the
  // timer ends) and timeout auto-submit take this same path: grade,
  // show Submitting…, await onComplete, and on ANY failure release the
  // latch + show a visible error with a Retry button. The old code
  // latched doneRef before the async onComplete, so one hung/failed
  // persistence call trapped the student in a finished exam forever.
  const submit = useCallback(
    async (ans) => {
      if (!questions || !submitGuard.current.tryStart()) return;
      setSubmitting(true);
      setSubmitError(null);
      try {
        if (qEnteredAt.current) {
          perTimes.current[idx] = (perTimes.current[idx] || 0) + (Date.now() - qEnteredAt.current) / 1000;
          qEnteredAt.current = 0;
        }
        const arr = questions.map((_, i) => ans[i]);
        const result = gradeQuestionSet(questions, arr);
        // Honest assistance accounting: hint/retry/reveal-assisted correct
        // answers are learning, not independent mastery evidence.
        const assistance = summarizeAssistance(questions, arr, assistanceRef.current);
        result.hint_usage = assistance;
        result.hint_assisted_count = assistance.hint_assisted_count;
        result.hint_assisted_correct = assistance.hint_assisted_correct;
        result.assisted_correct = assistance.assisted_correct;
        result.independent_correct = assistance.independent_correct;
        result.independent_total = assistance.independent_total;
        result.independent_score = assistance.independent_score;
        result.perQuestionTimes = perTimes.current.slice(0, questions.length);
        result.totalTime = startedAt.current ? (Date.now() - startedAt.current) / 1000 : 0;
        result.startedAt = startedAt.current ? new Date(startedAt.current).toISOString() : null;
        result.question_ids = questions.map((q) => q.id).filter(Boolean);
        result.confidence = confidence;
        // Confidence calibration: tagged answers not yet recorded (quiz mode,
        // or practice answers never checked) are graded against the final
        // answers. Stats ride in the result for the results screen; entries
        // persist only AFTER onComplete succeeds, so a failed submit + retry
        // (possibly with changed answers) can never double-count or log
        // answers that were never submitted. Tutor-checked answers were
        // already recorded at first check and are excluded via the guard set.
        // Calibration must NEVER break submit: any failure here degrades to
        // "no calibration data", the graded result still goes through.
        let pendingConfidence = [];
        try {
          pendingConfidence = showConfidenceTap
            ? questions
                .map((q, i) => (arr[i] === undefined || arr[i] === null
                  ? null
                  : confidenceEntryFor(i, arr[i] === q.correct_index)))
                .filter(Boolean)
            : [];
          const sessionCalibration = calibrationStats(
            [...sessionConfidenceRef.current, ...pendingConfidence]);
          result.confidenceByQuestion = { ...confidenceByIdxRef.current };
          result.calibration = sessionCalibration;
          result.calibrationLine = calibrationLine(sessionCalibration);
        } catch {
          pendingConfidence = [];
          result.confidenceByQuestion = {};
          result.calibration = null;
          result.calibrationLine = null;
        }
        // Tag mistakes with the student's stated confidence so the mistake
        // notebook can classify guess/confident-wrong (extra fields only —
        // existing mistake consumers are unaffected).
        result.mistakes = result.mistakes.map((m) => {
          const qi = questions.indexOf(m.question);
          return qi >= 0 && confidenceByIdxRef.current[qi]
            ? { ...m, confidence: confidenceByIdxRef.current[qi] }
            : m;
        });
        // Honest set size: a short set is labelled, never passed off as full.
        result.requested_count = questionMeta?.requested ?? question_count;
        result.delivered_count = questions.length;
        result.shortfall = questionMeta ? questionMeta.shortfall : questions.length < question_count;
        result.pace_seconds_per_question = paceSecondsPerQuestion;
        result.is_exam_pace = isExamPace;

        // Attach reasoning data
        result.reasoningData = reasoningData.current;
        result.reasoningAnalysis = null; // Will be computed by caller
        result.assessmentMode = assessmentMode;
        await onComplete(result);
        // Submit landed — now persist the pending confidence entries.
        for (const entry of pendingConfidence) {
          const saved = recordConfidence(entry);
          if (saved) sessionConfidenceRef.current = [...sessionConfidenceRef.current, saved];
        }
        if (pendingConfidence.length) setSessionConfidence(sessionConfidenceRef.current);
        submitGuard.current.succeed();
      } catch (e) {
        submitGuard.current.fail();
        setSubmitError(
          "Your answers are safe on this screen, but submitting hit a snag" +
            (e?.message ? ` (${e.message})` : "") +
            ". Tap Retry submit — do not close this page."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [questions, onComplete, idx, confidence, assessmentMode, questionMeta, question_count, paceSecondsPerQuestion, isExamPace, showConfidenceTap, confidenceEntryFor]
  );

  useEffect(() => {
    (async () => {
      try {
        // Caller-supplied set (e.g. an English passage/cloze set): validate
        // + flatten locally, never render unvalidated items.
        if (Array.isArray(injectedQuestions) && injectedQuestions.length) {
          const qs = flattenEnglishSet(injectedQuestions, { concept, subject, exam, difficulty });
          if (!qs.length) {
            setError(`No valid questions are available for "${concept}" yet. Ask Alpha to teach it first, or try another topic.`);
            return;
          }
          setQuestionMeta({ requested: question_count, delivered: qs.length, shortfall: qs.length < question_count });
          setQuestions(qs);
          return;
        }
        const qs = await fetchQuestions({
          concept, difficulty, count: question_count, exam, subject,
          exclude: seenQuestions,
        });
        setQuestionMeta(/** @type {any} */ (qs).meta || null);
        if (!qs.length) {
          setError(`No questions are available for "${concept}" yet. Ask Alpha to teach it first, or try another topic.`);
          return;
        }
        setQuestions(qs);
      } catch (e) {
        setError("Could not load questions right now. Returning to Alpha.");
      }
    })();
  }, []);

  useEffect(() => {
    if (!questions || phase !== "running" || !timed) return;
    if (timeLeft <= 0) { if (!submitError) submit(answersRef.current); return; }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, questions, phase, timed, submit, submitError]);

  const start = () => {
    setPhase("running");
    startedAt.current = Date.now();
    qEnteredAt.current = Date.now();

    // Check if first question needs reasoning
    if (questions && questions.length > 0) {
      checkReasoningNeeded(0);
    }
  };

  const checkReasoningNeeded = (questionIndex) => {
    if (!questions || strictMode) { setReasoningRequired(false); setReasoningPhase(false); return; }
    const q = questions[questionIndex];
    const fastAnswer = perTimes.current[questionIndex] != null && perTimes.current[questionIndex] < 5;
    const changedCount = answerChangeCountsRef.current[questionIndex] || 0;

    // Previous answers in the shape the reasoning engine reads
    // ({ selected, correct }) — passing the transcript map here meant the
    // consecutive-correct trigger never saw a correct answer and never fired.
    const previousAnswers = {};
    for (let i = 0; i < questionIndex; i++) {
      const selected = answersRef.current[i];
      if (selected !== undefined && questions[i]) {
        previousAnswers[i] = { selected, correct: selected === questions[i].correct_index };
      }
    }
    const decision = shouldAskReasoning(q, questionIndex, {
      assessmentMode,
      previousAnswers,
      questionCount: questions.length,
      studentHistory,
      suspiciousFastAnswer: fastAnswer,
      answerChangedCount: changedCount,
      conceptMasteryLevel,
      diagnosticPhase: assessmentMode === 'diagnostic' && questionIndex < 3,
    });

    setReasoningRequired(decision.required);
    if (!decision.required) {
      setReasoningPhase(false);
    }
  };

  const goTo = (i) => {
    if (qEnteredAt.current)
      perTimes.current[idx] = (perTimes.current[idx] || 0) + (Date.now() - qEnteredAt.current) / 1000;
    setIdx(i);
    qEnteredAt.current = Date.now();
    setReasoningPhase(false);
    setReasoningTranscript("");
    checkReasoningNeeded(i);
  };

  const recordAssistance = (index, patch) => {
    const prev = assistanceRef.current[index] || { hintLevel: 0, retries: 0, revealed: false };
    assistanceRef.current[index] = { ...prev, ...patch };
  };

  const revealHint = (level) => {
    if (!tutorEnabled) return;
    const index = idx;
    setHintLevelByIdx((h) => ({ ...h, [index]: Math.max(h[index] || 0, level) }));
    recordAssistance(index, {
      hintLevel: Math.max(assistanceRef.current[index]?.hintLevel || 0, level),
      revealed: level >= 4 || assistanceRef.current[index]?.revealed || false,
    });
    if (level >= 4) setCheckStateByIdx((c) => ({ ...c, [index]: 'revealed' }));
    // First hint: ask Alpha for a smarter ladder in the background. The
    // deterministic ladder shows instantly; AI only replaces unshown levels
    // (and falls back silently with no key — never blocks the student).
    if (level === 1 && !ladderByIdx[index]) {
      generateHintLadder(questions[index], { concept, subject, exam })
        .then((aiLadder) => {
          setLadderByIdx((prev) => {
            if (prev[index]) return prev;
            const shownLevel = assistanceRef.current[index]?.hintLevel || 1;
            const deterministic = buildHintLadder(questions[index]);
            return {
              ...prev,
              [index]: aiLadder.map((hint, i) =>
                hint.level <= shownLevel ? deterministic[i] : hint
              ),
            };
          });
        })
        .catch(() => {});
    }
  };

  const checkAnswer = () => {
    if (!tutorEnabled || answers[idx] === undefined) return;
    const correct = answers[idx] === questions[idx].correct_index;
    const a = assistanceRef.current[idx];
    const assisted = Boolean(a?.hintLevel || a?.retries || a?.revealed);
    // Combo counts consecutive UNAIDED correct only; help or a miss resets it.
    setCombo((c) => (correct && !assisted ? c + 1 : 0));
    setCheckStateByIdx((c) => ({ ...c, [idx]: correct ? 'correct' : 'wrong' }));
    // First check is the calibrated event: confidence was stated before the
    // feedback, so record it now (retry/recheck cannot re-record — guard set).
    if (showConfidenceTap) recordConfidenceOnce(idx, correct);
  };

  // Optional confidence tap: tapping the active level again clears it back
  // to untagged (null). Never gates Check/Next/Submit.
  const tapConfidence = (level) => {
    const next = { ...confidenceByIdxRef.current };
    if (next[idx] === level) delete next[idx];
    else next[idx] = level;
    confidenceByIdxRef.current = next;
    setConfidenceByIdx(next);
  };

  const retryAfterWrong = () => {
    recordAssistance(idx, { retries: (assistanceRef.current[idx]?.retries || 0) + 1 });
    setCheckStateByIdx((c) => {
      const next = { ...c };
      delete next[idx];
      return next;
    });
  };

  const choose = (i) => {
    // In tutor mode a checked answer is locked until retry/reveal, so the
    // Socratic flow (not option-hopping) does the teaching.
    if (tutorEnabled && checkStateByIdx[idx]) return;
    // Track answer changes
    if (answers[idx] !== undefined && answers[idx] !== i) {
      answerChangeCountsRef.current[idx] = (answerChangeCountsRef.current[idx] || 0) + 1;
    }
    setAnswers((a) => {
      const next = { ...a, [idx]: i };
      answersRef.current = next;
      return next;
    });
  };

  const handleReasoningSubmit = (transcript) => {
    setReasoningTranscript(transcript);
    // Store reasoning for this question
    reasoningData.current[idx] = {
      transcript,
      required: reasoningRequired,
      timestamp: Date.now(),
    };
    setReasoningPhase(false);
  };

  const handleSkipReasoning = () => {
    reasoningData.current[idx] = {
      transcript: "",
      required: reasoningRequired,
      skipped: true,
      timestamp: Date.now(),
    };
    setReasoningPhase(false);
  };

  const handleNext = () => {
    // If reasoning is required and we haven't done it yet, show reasoning input
    if (reasoningRequired && !reasoningData.current[idx] && answers[idx] !== undefined) {
      setReasoningPhase(true);
      return;
    }
    // Save current reasoning if we have it
    if (reasoningTranscript) {
      reasoningData.current[idx] = {
        transcript: reasoningTranscript,
        required: reasoningRequired,
        timestamp: Date.now(),
      };
    }
    goTo(idx + 1);
  };

  // Determine if we should show reasoning phase for current question
  const showReasoningInput = reasoningPhase && reasoningRequired && answers[idx] !== undefined;

  // Environment class for visual transformation
  const envClass = getEnvironmentClass(assessmentMode, examEnvironment);

  if (error) {
    return (
      <div className="p-6 text-center text-muted-foreground max-w-md mx-auto">
        {error}
        <div className="mt-4">
          <Button onClick={() => onComplete({ total: 0, correct: 0, score: 0, mistakes: [], unanswered: 0, aborted: true })}>
            Back to Alpha
          </Button>
        </div>
      </div>
    );
  }
  if (!questions) return <div className="p-10 text-center text-muted-foreground">Alpha is preparing your questions…</div>;

  if (phase === "ready") {
    const modeLabel = getModeLabel(assessmentMode);
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md mx-auto p-6 text-center"
      >
        <div className="text-xs font-medium text-indigo-600 mb-1 uppercase tracking-wider">{modeLabel}</div>
        <div className="text-sm text-muted-foreground mb-1">{title || "Assessment"}</div>
        <div className="text-xl font-semibold mb-5">{concept}</div>
        <div className="flex justify-center gap-3 mb-6">
          <Stat label="Questions" value={questions.length} />
          {timed ? <Stat label="Time limit" value={formatDuration(totalSeconds)} /> : <Stat label="Mode" value="Untimed" />}
          {paceSecondsPerQuestion ? (
            <Stat label="Pace" value={`~${paceSecondsPerQuestion}s/question`} />
          ) : null}
        </div>
        {questionMeta?.shortfall && (
          <p className="text-sm text-amber-600 mb-4">
            Only {questionMeta.delivered} of {questionMeta.requested} questions are available for
            this topic right now — this is a short set, not a full {strictMode ? "paper" : "set"}.
          </p>
        )}
        {paceLabel && <p className="text-xs text-muted-foreground mb-3">{paceLabel}</p>}
        <p className="text-sm text-muted-foreground mb-6">
          {timed
            ? strictMode
              ? "The timer starts when you press Start. When time is up the assessment ends automatically — no extensions, no hints."
              : "The timer starts when you press Start and ends the set automatically when it runs out."
            : tutorEnabled
              ? "Practice mode: use the hint ladder when stuck, check answers as you go, and Alpha will question you Socratically when you miss. Hint-assisted answers count as learning, not unaided mastery."
              : "Take your time. Alpha will still grade every answer honestly."}
        </p>
        {timed && (
          <div className="mb-6">
            <div className="text-sm font-medium mb-2">How confident are you? (1–5)</div>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setConfidence(n)}
                  className={`w-10 h-10 rounded-full border text-sm font-semibold transition ${
                    confidence === n ? "bg-indigo-600 text-white border-indigo-600" : "bg-card hover:border-indigo-300"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">This won't affect your score — it helps Alpha understand you.</div>
          </div>
        )}
        <Button size="lg" onClick={start} disabled={timed && confidence === null} className="w-full">
          <Play className="w-4 h-4 mr-2" /> Start
        </Button>
      </motion.div>
    );
  }

  const q = questions[idx];
  const mm = String(Math.floor(Math.max(0, timeLeft) / 60)).padStart(2, "0");
  const ss = String(Math.max(0, timeLeft) % 60).padStart(2, "0");
  const answeredCount = Object.keys(answers).length;

  // Check if reasoning was already provided for this question
  const hasReasoning = !!reasoningData.current[idx];

  return (
    <div className={`max-w-2xl mx-auto p-4 sm:p-6 ${envClass}`}>
      {/* Sticky top bar — timer/progress never scroll away on mobile */}
      <div className="sticky top-0 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-1 pb-2 mb-4 bg-background/85 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <Badge variant="secondary">
            {answeredCount}/{questions.length} answered
          </Badge>
          {tutorEnabled && combo >= 3 && (
            <motion.span
              key={combo}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold px-2.5 py-1"
            >
              🔥 {combo} in a row
            </motion.span>
          )}
          {timed && (
            <div className={`flex items-center gap-1 font-mono text-sm ${timeLeft < 60 ? "text-red-500 font-bold" : "text-muted-foreground"}`}>
              <Clock className="w-4 h-4" /> {mm}:{ss}
            </div>
          )}
        </div>
        <Progress value={(answeredCount / questions.length) * 100} className="h-2.5" />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {/* Question header */}
          <div className="text-xs text-muted-foreground mb-1 capitalize">
            Question {idx + 1} · {q.provenance ? q.provenance.replace(/_/g, " ") : "practice"}
            {q.format && q.format !== "standard" ? ` · ${q.format}` : ""}
          </div>
          {q.source_label && <div className="text-[10px] text-amber-600 mb-2">⚠ {q.source_label}</div>}

          {/* English format context: passage / cloze / novel / register */}
          <EnglishContext question={q} />

          {/* Question text (KaTeX maths aware) */}
          <MathText text={q.question_text} className="text-base font-medium mb-4 block break-words" as="div" />

          {/* Answer choices */}
          <div className="space-y-2">
            {q.options.map((opt, i) => (
              <motion.button
                key={i}
                whileTap={{ scale: 0.98 }}
                onClick={() => choose(i)}
                disabled={showReasoningInput || hasReasoning || submitting}
                className={`w-full min-h-12 text-left px-4 py-3.5 rounded-2xl border text-[15px] leading-relaxed transition break-words shadow-soft ${
                  tutorEnabled && checkStateByIdx[idx] === "wrong" && answers[idx] === i ? "fun-shake " : ""
                }${
                  tutorEnabled && checkStateByIdx[idx] && i === q.correct_index && checkStateByIdx[idx] !== "wrong"
                    ? "border-emerald-500 bg-emerald-50"
                    : tutorEnabled && checkStateByIdx[idx] === "wrong" && answers[idx] === i
                      ? "border-rose-500 bg-rose-50"
                      : answers[idx] === i
                        ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200"
                        : "hover:border-indigo-300 bg-card"
                } ${showReasoningInput || hasReasoning ? "opacity-70 cursor-not-allowed" : ""}`}
              >
                <span className="font-mono mr-2 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
                <MathText text={opt} className="break-words" />
              </motion.button>
            ))}
          </div>

          {/* Confidence tap — optional, before checking, practice/quiz only.
              Never shown in mock_exam/timed-exam modes, never blocks progress. */}
          {showConfidenceTap && answers[idx] !== undefined && !checkStateByIdx[idx] && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">
                How sure are you? <span className="text-[10px]">(optional — won't affect your score)</span>
              </span>
              {CONFIDENCE_LEVELS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={confidenceByIdx[idx] === id}
                  onClick={() => tapConfidence(id)}
                  className={`text-xs font-semibold px-3.5 min-h-11 rounded-full border transition active:scale-[0.98] ${
                    confidenceByIdx[idx] === id
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-card hover:border-indigo-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Session calibration so far (tutor feedback area) — only once
              enough tagged answers exist to say something honest. The full
              line also rides in the submit result for the results screen. */}
          {showConfidenceTap && checkStateByIdx[idx] && sessionConfidence.length >= 3 &&
            calibrationLine(sessionConfidence) && (
            <p aria-live="polite" className="mt-3 text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
              {calibrationLine(sessionConfidence)}
            </p>
          )}

          {/* Tutor layer — practice-like modes only, never in exam/mastery */}
          {tutorEnabled && (
            <div>
              {!checkStateByIdx[idx] && (
                <>
                  <HintLadder
                    ladder={ladderByIdx[idx] || buildHintLadder(q)}
                    level={hintLevelByIdx[idx] || 0}
                    onReveal={revealHint}
                  />
                  <Button
                    className="mt-4"
                    disabled={answers[idx] === undefined}
                    onClick={checkAnswer}
                  >
                    Check answer
                  </Button>
                </>
              )}

              {checkStateByIdx[idx] === "correct" && (() => {
                const assisted = Boolean(assistanceRef.current[idx]?.hintLevel || assistanceRef.current[idx]?.retries);
                return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 24 }}
                  aria-live="polite"
                  className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2 font-medium text-emerald-800 mb-1">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{correctLine(combo, assisted)}</span>
                    <span className="fun-pop inline-flex items-center rounded-full bg-emerald-600 text-white text-[11px] font-bold px-2 py-0.5">
                      +{assisted ? 5 : 10} XP{assisted ? " assisted" : ""}
                    </span>
                  </div>
                  {assisted && (
                    <div className="text-xs text-emerald-700 mb-1">Alpha will retest this unaided later — that's where the other 5 XP lives.</div>
                  )}
                  <MathText text={q.explanation} className="leading-relaxed whitespace-pre-line block break-words" as="div" />
                </motion.div>
                );
              })()}

              {checkStateByIdx[idx] === "wrong" && (
                <div className="fun-shake">
                <SocraticPanel
                  question={q}
                  chosenIndex={answers[idx]}
                  config={{ concept, subject, exam }}
                  onRetry={retryAfterWrong}
                  onReveal={() => revealHint(4)}
                />
                </div>
              )}

              {checkStateByIdx[idx] === "revealed" && (
                <HintLadder
                  ladder={ladderByIdx[idx] || buildHintLadder(q)}
                  level={4}
                  onReveal={revealHint}
                  disabled
                />
              )}
            </div>
          )}

          {/* Reasoning checkpoint */}
          {showReasoningInput && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 p-4 rounded-xl border-2 border-indigo-200 bg-indigo-50/50"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center">
                  <Mic className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-sm font-medium text-indigo-900">Why did you choose this answer?</div>
              </div>
              <VoiceReasoning onTranscript={handleReasoningSubmit} disabled={false} />
              <div className="mt-2 flex justify-end">
                <Button variant="ghost" size="sm" onClick={handleSkipReasoning} className="text-muted-foreground text-xs">
                  Skip reasoning
                </Button>
              </div>
            </motion.div>
          )}

          {/* Reasoning provided indicator */}
          {hasReasoning && !showReasoningInput && (
            <div className="mt-4 flex items-center gap-2 text-xs text-emerald-600">
              <CheckCircle2 className="w-3 h-3" />
              Reasoning recorded
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {submitError && (
        <div role="alert" className="mt-6 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <div className="flex items-center gap-2 font-medium mb-1">
            <AlertTriangle className="w-4 h-4" /> Submit didn't go through
          </div>
          <p className="mb-3">{submitError}</p>
          <Button onClick={() => submit(answersRef.current)} disabled={submitting}>
            <RotateCcw className="w-4 h-4 mr-1" /> {submitting ? "Submitting…" : "Retry submit"}
          </Button>
        </div>
      )}

      {/* Navigation — Submit is available from ANY question (early submit
          always works), not only the last one. */}
      <div className="flex items-center justify-between mt-6 gap-2">
        <Button variant="ghost" disabled={idx === 0 || submitting} onClick={() => goTo(idx - 1)}>
          Back
        </Button>
        <div className="flex items-center gap-2">
          {idx < questions.length - 1 && (
            <Button variant="outline" onClick={() => submit(answersRef.current)} disabled={submitting}>
              <Flag className="w-4 h-4 mr-1" /> {submitting ? "Submitting…" : "Submit now"}
            </Button>
          )}
          {idx < questions.length - 1 ? (
            <Button onClick={handleNext} disabled={submitting}>
              {reasoningRequired && !hasReasoning ? "Explain reasoning" : "Next"}
              <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button onClick={() => submit(answersRef.current)} disabled={submitting}>
              <Flag className="w-4 h-4 mr-1" /> {submitting ? "Submitting…" : "Submit"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDuration(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const sec = totalSeconds % 60;
  if (!sec) return `${m} min`;
  return `${m}:${String(sec).padStart(2, "0")} min`;
}

function getModeLabel(mode) {
  const labels = {
    practice: "Practice",
    diagnostic: "Diagnostic Assessment",
    quiz: "Quiz",
    exam: "Exam Simulation",
    mastery_check: "Mastery Check",
    challenge: "Challenge",
    review: "Review",
    mock_exam: "Mock Exam",
    speed_drill: "Speed Drill",
    lesson: "Lesson Check",
    mistake_clinic: "Mistake Clinic",
  };
  return labels[mode] || "Assessment";
}

function getEnvironmentClass(mode, envTheme) {
  if (envTheme) return envTheme;

  const classes = {
    exam: "bg-slate-50 dark:bg-slate-950",
    mastery_check: "bg-indigo-50/30 dark:bg-indigo-950/30",
    challenge: "bg-amber-50/30 dark:bg-amber-950/30",
    diagnostic: "bg-emerald-50/30 dark:bg-emerald-950/30",
  };
  return classes[mode] || "";
}
