import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronLeft, Clock, XCircle } from "lucide-react";
import * as game from "../../lib/game.js";
import { selectSeedQuestions } from "../../lib/seedBank/index.js";
import { subjectLabelForExam } from "../../lib/curriculum.js";

// ── Defensive adapters over the game.js contract (built in parallel).
// Every helper tolerates string/object/number return shapes and falls
// back to an honest local computation, so contract drift can't break UI.
export const GATE_PASS_PCT = Number(game.GATE_PASS_PCT) || 70;

// game.js normalizeGameProfile keeps only contract fields and coerces
// pathChosen to boolean; UI-only state (gate passes, roadmap seen,
// chosen path exam, full diagnostic detail) lives in a side key so it
// survives reloads without fighting the contract.
const EXTRA_KEY = "alpha_game_profile_extra_v1";
function loadExtra() {
  try { return JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}") || {}; } catch { return {}; }
}
function saveExtra(extra) {
  try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extra)); } catch { /* ignore */ }
}
export function loadProfile() {
  let base = null;
  try { base = game.loadGameProfile?.() || null; } catch { base = null; }
  const extra = loadExtra();
  const profile = { ...(base || {}), ...extra };
  if (extra.diagnosticFull) profile.diagnostic = extra.diagnosticFull;
  else if (profile.diagnostic?.bySubject && !Array.isArray(profile.diagnostic.bySubject)) {
    profile.diagnostic = {
      ...profile.diagnostic,
      bySubject: Object.entries(profile.diagnostic.bySubject).map(([subject, v]) => ({
        subject, correct: v?.correct ?? 0, total: v?.total ?? 0,
        pct: v?.pct ?? (v?.total ? Math.round(((v.correct || 0) / v.total) * 100) : 0),
      })),
    };
  }
  if (!profile.onboarded && !extra.gatesPassed) return profile;
  return profile;
}
export function saveProfile(profile) {
  const input = { ...(profile || {}) };
  const extra = { ...loadExtra() };
  if (typeof input.pathChosen === "string") {
    extra.pathExam = input.pathChosen;
    input.pathChosen = true;
  }
  for (const k of ["gatesPassed", "roadmapSeen", "pathExam"]) {
    if (input[k] !== undefined) extra[k] = input[k];
  }
  let known = { ...input };
  if (input.diagnostic) {
    extra.diagnosticFull = input.diagnostic;
    const rows = Array.isArray(input.diagnostic.bySubject) ? input.diagnostic.bySubject : [];
    known = {
      ...input,
      diagnostic: {
        pct: input.diagnostic.pct ?? 0,
        bySubject: Object.fromEntries(rows.map((r) => [r.subject, { correct: r.correct, total: r.total, pct: r.pct }])),
        at: input.diagnostic.at || input.diagnostic.takenAt || null,
      },
    };
  }
  saveExtra(extra);
  let saved = known;
  try { saved = game.saveGameProfile?.(known) || known; } catch { saved = known; }
  return { ...saved, ...extra, diagnostic: extra.diagnosticFull || saved.diagnostic };
}
export function gradeOf(pct) {
  try {
    const g = game.gradeForScore?.(pct);
    if (typeof g === "string" && g) return g;
    if (g?.grade) return g.grade;
  } catch { /* fall through */ }
  const p = Number(pct) || 0;
  return p >= 75 ? "A1" : p >= 70 ? "B2" : p >= 65 ? "B3" : p >= 60 ? "C4"
    : p >= 55 ? "C5" : p >= 50 ? "C6" : p >= 45 ? "D7" : p >= 40 ? "E8" : "F9";
}
export function levelLabel(pct) {
  try {
    const l = game.diagnosticLevel?.(pct);
    if (typeof l === "string" && l) return l;
    if (l?.label || l?.level || l?.name) return l.label || l.level || l.name;
  } catch { /* fall through */ }
  const p = Number(pct) || 0;
  return p >= 75 ? "Advanced" : p >= 55 ? "Intermediate" : p >= 35 ? "Foundation" : "Beginner";
}
export function weeksLabel(total, hours) {
  try {
    const w = game.pathWeeks?.(total, hours);
    if (typeof w === "string" && w) return w;
    if (typeof w === "number" && w > 0) return `~${Math.round(w)} weeks`;
    if (w?.label) return w.label;
    if (w?.min && w?.max) return `${w.min}–${w.max} weeks`;
    if (w?.weeks) return `~${w.weeks} weeks`;
  } catch { /* fall through */ }
  const h = Math.max(1, Number(hours) || 6);
  const nodes = Number(total) || 100;
  // Blended ~10–15 min per subtopic node (see game.js pathWeeks).
  const min = Math.max(1, Math.ceil((nodes * (10 / 60)) / h));
  const max = Math.max(min, Math.ceil((nodes * 0.25) / h));
  return min === max ? `${min} weeks` : `${min}–${max} weeks`;
}
/**
 * Exact (unrounded) overall progress, counting gate passes on top of
 * journey proficiency. The ring/bar use this exact value and displays
 * format it with formatProgressPct, so the first gate pass on a long
 * path shows 0.2% instead of rounding to a demotivating 0%.
 */
export function overallExact(journeys, gatesPassed = {}) {
  let total = 0, done = 0;
  for (const j of journeys || []) {
    for (const t of j?.topics || []) for (const n of t.nodes || []) {
      total += 1;
      if (["proficient", "mastered"].includes(n.state) || gatesPassed[gateKey(j.exam, j.subject, n.name)]) done += 1;
    }
  }
  const own = total ? (done / total) * 100 : 0;
  try {
    const v = game.overallProgress?.(journeys);
    const n = typeof v === "number" ? v : (v?.pctExact ?? v?.pct0to100 ?? v?.pct);
    if (Number.isFinite(Number(n))) return Math.max(own, Math.min(100, Number(n)));
  } catch { /* use own */ }
  return own;
}
export function overallPct(journeys, gatesPassed = {}) {
  return Math.round(overallExact(journeys, gatesPassed));
}
/** "0.4" while small-but-nonzero (<10%), whole number otherwise. */
export function formatProgressPct(pct) {
  try {
    const v = game.formatProgressPct?.(pct);
    if (typeof v === "string" && v) return v;
  } catch { /* fall through */ }
  const value = Math.max(0, Math.min(100, Number(pct) || 0));
  return value > 0 && value < 9.95 ? value.toFixed(1) : String(Math.round(value));
}
export function gateOutcome(correct, total) {
  const pct = total ? Math.round((correct / total) * 100) : 0;
  try {
    const r = game.gateResult?.({ correct, total });
    if (r && typeof r === "object") {
      return { correct, total, pct: Number.isFinite(Number(r.pct)) ? Math.round(Number(r.pct)) : pct,
        passed: typeof r.passed === "boolean" ? r.passed : pct >= GATE_PASS_PCT };
    }
  } catch { /* fall through */ }
  return { correct, total, pct, passed: pct >= GATE_PASS_PCT };
}
export function focusList(bySubjectRows) {
  const local = [...(bySubjectRows || [])].sort((a, b) => a.pct - b.pct).slice(0, 3);
  try {
    const map = Object.fromEntries((bySubjectRows || []).map((r) => [r.subject, r]));
    const v = game.focusAreas?.(map);
    if (Array.isArray(v) && v.length) {
      const rows = v.map((r) => {
        const subject = typeof r === "string" ? r : (r.subject || r["name"]);
        const localRow = bySubjectRows.find((x) => x.subject === subject) || {};
        return { ...localRow, subject, pct: (typeof r === "object" ? r.pct : null) ?? localRow.pct ?? 0,
          correct: localRow.correct ?? 0, total: localRow.total ?? 0,
          gapLabel: typeof r === "object" ? r.gapLabel : undefined };
      }).filter((r) => r.subject);
      if (rows.length) return rows.slice(0, 3);
    }
  } catch { /* use local */ }
  return local;
}
export function certData(input) {
  try {
    const v = game.certificateData?.(input);
    if (v && typeof v === "object") return { ...input, ...v };
  } catch { /* use input */ }
  return input;
}
const asOptions = (list, fallback) => {
  if (!Array.isArray(list) || !list.length) return fallback;
  return list.map((o, i) => (typeof o === "string" || typeof o === "number"
    ? { id: o, label: String(o) }
    : { id: o.id ?? o.value ?? o.hours ?? i, label: o.label || o.name || String(o.id ?? o.hours ?? i), desc: o.desc || o.description, hours: o.hours, subjects: o.subjects }));
};
export const onboardingLevels = () => asOptions(game.ONBOARDING_LEVELS, [
  { id: "zero", label: "Just starting — I'm at 0", desc: "We start from zero, no shame." },
  { id: "some", label: "I know some basics", desc: "A little, with big gaps." },
  { id: "mid", label: "I'm in the middle", desc: "Sometimes pass — want consistency." },
  { id: "strong", label: "I'm already strong", desc: "Chasing top grades." },
]);
export const hoursOptions = () => asOptions(game.HOURS_OPTIONS, [
  { id: 3, label: "2–4 hours", hours: 3 }, { id: 6, label: "5–8 hours", hours: 6 },
  { id: 10, label: "9–12 hours", hours: 10 }, { id: 15, label: "13+ hours", hours: 15 },
]).map((o) => ({ ...o, hours: Number(o.hours ?? o.id) || 6 }));
export const waecChoices = () => asOptions(game.WAEC_SUBJECT_CHOICES, [
  "Use of English", "Mathematics", "Physics", "Chemistry", "Biology", "Economics",
  "Government", "Geography", "Agricultural Science", "Literature in English",
]).map((o) => o.label === "English Language" ? "Use of English" : o.label);
export const jambCombos = () => {
  const v = asOptions(game.JAMB_COMBOS, []);
  const withSubjects = v.filter((o) => Array.isArray(o.subjects) && o.subjects.length);
  return withSubjects.length ? withSubjects : [
    { id: "science", label: "Science (Medicine / Engineering)", subjects: ["Use of English", "Mathematics", "Physics", "Chemistry"] },
    { id: "bio", label: "Science (Biology route)", subjects: ["Use of English", "Biology", "Chemistry", "Physics"] },
    { id: "commercial", label: "Commercial", subjects: ["Use of English", "Mathematics", "Economics", "Commerce"] },
    { id: "arts", label: "Arts / Law", subjects: ["Use of English", "Literature in English", "Government", "Economics"] },
  ];
};

export const displaySubject = (exam, subject) => {
  try { return subjectLabelForExam(exam || "WAEC", subject); } catch { return subject; }
};
// Pure helpers live in game.js (unit-tested); re-exported here so game
// components keep one import surface.
export const gateKey = game.gateKey;
export const nodeState = game.nodeState;
export const topicNodeRows = game.topicNodeRows;
export const findCurrentNode = game.findCurrentNode;

// ── Question picking (seed bank; honest provenance on every item) ────
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const GATE_MAX_QUESTION_CHARS = game.GATE_MAX_QUESTION_CHARS;
export function pickSeed({ subject, concept = null, topic = null, count = 5, exam = null, preferShort = false }) {
  let pool = [];
  try { pool = selectSeedQuestions({ subject, concept, exam }) || []; } catch { pool = []; }
  if (pool.length < count && topic && topic !== concept) {
    try {
      const byTopic = selectSeedQuestions({ subject, concept: topic, exam }) || [];
      const seen = new Set(pool.map((q) => q.id || q.question_text));
      pool = [...pool, ...byTopic.filter((q) => !seen.has(q.id || q.question_text))];
    } catch { /* keep pool */ }
  }
  let scope = concept ? "concept" : "subject";
  if (pool.length < Math.min(count, 3)) {
    try {
      const subjectPool = selectSeedQuestions({ subject, exam }) || [];
      const seen = new Set(pool.map((q) => q.id || q.question_text));
      const extra = subjectPool.filter((q) => !seen.has(q.id || q.question_text));
      if (extra.length) { pool = [...pool, ...extra]; scope = "subject"; }
    } catch { /* keep pool */ }
  }
  if (preferShort) {
    // Gates: a long comprehension passage pushes the options below the
    // fold and tests reading stamina, not this subtopic. Short
    // questions first; long ones only fill a genuine shortfall.
    return { questions: game.orderShortFirst(shuffle(pool)).slice(0, count), scope, available: pool.length };
  }
  return { questions: shuffle(pool).slice(0, count), scope, available: pool.length };
}
export const normalizeQ = (q, subject) => ({
  id: q.id || q.question_text,
  subject: q.subject || subject,
  concept: q.curriculum_concept || q.concept || null,
  topic: q.curriculum_topic || q.topic || null,
  question_text: q.question_text || q.questionText || q.question || "",
  options: q.options || [],
  correct_index: q.correct_index ?? q.correctIndex ?? q.answer_index ?? 0,
  explanation: q.explanation || "",
  source_label: q.source_label || q.sourceLabel || "Alpha Study original practice — not a past question",
  difficulty: q.difficulty,
});

// ── Scroll reset ─────────────────────────────────────────────────────
/** Scroll the game shell's scroll container (Home marks it) to top. */
export function scrollGameToTop() {
  try { document.querySelector("[data-game-scroll]")?.scrollTo({ top: 0 }); } catch { /* no DOM */ }
}

// ── UI primitives ────────────────────────────────────────────────────
export function Ring({ pct = 0, size = 132, stroke = 10, children, gold = false }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}
      role="img" aria-label={`${formatProgressPct(p)} percent`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={gold ? "#D4AF37" : "#10B981"} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (p / 100) * c}
          style={{ transition: "stroke-dashoffset 600ms ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">{children}</div>
    </div>
  );
}
export function ProgressBar({ pct = 0, label = null, precise = false }) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <div>
      {label && <div className="mb-1.5 flex justify-between text-xs font-semibold text-gray-400"><span>{label}</span><span className="text-emerald-400">{precise ? formatProgressPct(p) : Math.round(p)}%</span></div>}
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={label || "Progress"}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${p}%`, backgroundImage: "linear-gradient(90deg,#00A86B,#10B981)" }} />
      </div>
    </div>
  );
}
export function StepHeader({ step, total, title = null, onBack = null }) {
  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1A2420] text-white transition hover:border-emerald-500/50">
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : <span className="w-11 shrink-0" aria-hidden="true" />}
        <div className="flex-1">
          <div className="text-center text-sm font-semibold text-gray-400">Step {step} of {total}</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${(step / total) * 100}%` }} />
          </div>
        </div>
        <span className="w-11 shrink-0" aria-hidden="true" />
      </div>
      {title && <h1 className="text-center text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{title}</h1>}
    </div>
  );
}
export function PrimaryButton({ children, ...props }) {
  return <button type="button" className="game-btn" {...props}>{children}<ArrowRight className="h-5 w-5" aria-hidden="true" /></button>;
}
export const fmtTime = (s) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/**
 * Timed MCQ runner shared by Diagnostic / GateQuiz / FinalExam.
 * One question at a time, immediate lock-in per question for gate-style
 * feedback is optional; answers are reported honestly with explanations.
 */
export function QuizRunner({ questions, secondsPerQuestion = 60, title, subtitle, onFinish, instantFeedback = false }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [picked, setPicked] = useState(null);
  const [left, setLeft] = useState(questions.length * secondsPerQuestion);
  const doneRef = useRef(false);
  const q = questions[idx];

  const finish = (finalAnswers) => {
    if (doneRef.current) return;
    doneRef.current = true;
    const rows = questions.map((qq, i) => ({
      question: qq, student: finalAnswers[i] ?? null,
      isCorrect: finalAnswers[i] === qq.correct_index,
    }));
    onFinish({
      rows,
      correct: rows.filter((r) => r.isCorrect).length,
      total: questions.length,
      answers: finalAnswers,
    });
  };
  useEffect(() => {
    if (!questions.length) return undefined;
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [questions.length]);
  useEffect(() => { if (left === 0 && questions.length) finish(answers); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each question (and the first) starts at the top — a long previous
  // question must not leave the next one scrolled mid-page.
  useEffect(() => { scrollGameToTop(); }, [idx]);

  if (!questions.length) return null;
  const choose = (i) => {
    if (picked !== null && instantFeedback) return;
    setPicked(i);
    if (!instantFeedback) {
      const next = [...answers]; next[idx] = i; setAnswers(next);
    }
  };
  const next = () => {
    const nextAnswers = [...answers]; nextAnswers[idx] = picked; setAnswers(nextAnswers);
    setPicked(null);
    if (idx + 1 >= questions.length) finish(nextAnswers);
    else setIdx(idx + 1);
  };
  const revealed = instantFeedback && picked !== null;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-extrabold text-white">{title}</h2>
          {subtitle && <p className="truncate text-sm text-gray-400">{subtitle}</p>}
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${left < 60 ? "bg-rose-600/20 text-rose-400" : "bg-[#1A2420] text-gray-600"}`} aria-label={`Time left ${fmtTime(left)}`}>
          <Clock className="h-4 w-4" aria-hidden="true" />{fmtTime(left)}
        </span>
      </div>
      <ProgressBar pct={((idx) / questions.length) * 100} label={`Question ${idx + 1} of ${questions.length}`} />
      <div className="game-card mt-4 p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-400">
          {displaySubject(null, q.subject)}{q.topic ? ` · ${q.topic}` : ""}
        </p>
        <div className="mt-2 text-lg font-semibold leading-relaxed text-white">{q.question_text}</div>
        <div className="mt-5 grid gap-2.5" role="radiogroup" aria-label="Answer options">
          {q.options.map((opt, i) => {
            const isPicked = picked === i;
            const isCorrect = i === q.correct_index;
            const cls = revealed
              ? isCorrect ? "border-emerald-500 bg-emerald-600/20 text-white"
                : isPicked ? "border-rose-500 bg-rose-600/20 text-white"
                : "border-white/10 bg-[#1A2420] text-gray-400"
              : isPicked ? "border-emerald-500 bg-emerald-600/20 text-white"
              : "border-white/10 bg-[#1A2420] text-gray-700 hover:border-emerald-500/50";
            return (
              <button key={i} type="button" role="radio" aria-checked={isPicked} onClick={() => choose(i)}
                className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-left font-medium transition active:scale-[0.99] ${cls}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold">
                  {revealed && isCorrect ? <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                    : revealed && isPicked ? <XCircle className="h-5 w-5 text-rose-400" aria-hidden="true" />
                    : "ABCD"[i] || i + 1}
                </span>
                <span>{String(opt)}</span>
              </button>
            );
          })}
        </div>
        {revealed && (
          <p className={`mt-4 rounded-2xl px-4 py-3 text-sm font-semibold ${picked === q.correct_index ? "bg-emerald-600/15 text-emerald-800" : "bg-rose-600/15 text-rose-400"}`} role="status">
            {picked === q.correct_index ? "Correct. " : "Incorrect. "}{q.explanation}
          </p>
        )}
        <p className="mt-4 text-xs text-gray-500">{q.source_label}</p>
      </div>
      <div className="mt-5">
        <PrimaryButton onClick={next} disabled={picked === null}>
          {idx + 1 >= questions.length ? "Finish" : "Next question"}
        </PrimaryButton>
      </div>
    </div>
  );
}

export function useMemoQuestions(factory, deps) {
  return useMemo(factory, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
