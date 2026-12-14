import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Volume2, VolumeX, Notebook, Menu, History, Trash2, Plus, Timer, Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import ChatMessage from "@/components/alpha/ChatMessage";
import ChatInput from "@/components/alpha/ChatInput";
import PortalRouter from "@/components/portals/PortalRouter";
import { getAlphaResponse, analyzeResult, welcomeBack } from "@/lib/alphaEngine";
import { buildEvidenceReport } from "@/lib/report";
import {
  loadLearningState, recordAttempt, markLearningStarted, buildMemorySummary,
  deterministicNextStep, needsDiagnostic, recordKey,
} from "@/lib/learning";
import {
  buildDiagnosticPlan, buildDiagnosticQueue, analyzeDiagnosticResults,
  buildDiagnosticSummary, subjectQuestionCount,
} from "@/lib/diagnostic";
import { speak } from "@/lib/voice";
import { db } from "@/api/alphaClient";

const API_BASE = import.meta.env.VITE_API_URL || '';
const HAS_API = !!API_BASE;
const learningOpts = () => ({ db: HAS_API ? db : null });

// ── Local Storage Helpers (conversation only; learning evidence lives in
//    learning.js — one persistence path, API source of truth + cache) ────
const STORAGE_KEY = "alpha_conversation";

function loadLocal() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}

function saveLocal(msgs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs));
}

let _msgId = Date.now();

/**
 * One chat message. `action` launches a portal (ActionCard shape),
 * `note_offer` is a saveable note, `report` is an evidence report —
 * all optional; plain user/Alpha messages carry none of them.
 *
 * @typedef {{
 *   id: string,
 *   role: string,
 *   content: string,
 *   createdAt: string,
 *   action?: Record<string, unknown> | null,
 *   action_config?: Record<string, unknown> | null,
 *   note_offer?: { title?: string, content?: string, concept?: string } | string | null,
 *   report?: Record<string, unknown> | null,
 *   attachments?: string[],
 * }} ChatMessage
 */

/**
 * @param {string} role
 * @param {string} content
 * @param {Partial<ChatMessage>} [extra]
 * @returns {ChatMessage}
 */
function makeMsg(role, content, extra = {}) {
  return { id: String(++_msgId), role, content, createdAt: new Date().toISOString(), ...extra };
}

// Explicit user override: the deterministic gates (diagnostic-first,
// overdue-review-first) yield to these phrases in chat.
const OVERRIDE_RE = /\b(skip (the )?(diagnostic|review)|ignore (the )?review|new topic anyway|just teach|free chat|skip it|not now)\b/i;
const STUDY_INTENT_RE = /\b(jamb|waec|neco|maths?|mathematics|physics|chemistry|english|biology|study|learn|prepare|quiz|practice|exam|teach|topic|lesson|start|continue|next)\b/i;

function detectSubject(text) {
  const t = String(text || "").toLowerCase();
  if (/\b(maths?|mathematics)\b/.test(t)) return "Mathematics";
  if (/\bphysics\b/.test(t)) return "Physics";
  if (/\bchemistry\b/.test(t)) return "Chemistry";
  if (/\b(use of english|english)\b/.test(t)) return "Use of English";
  if (/\bbiology\b/.test(t)) return "Biology";
  if (/\beconomics\b/.test(t)) return "Economics";
  if (/\bgovernment\b/.test(t)) return "Government";
  return null;
}

// Diagnostic entry action: a queue of short per-concept portals sampled
// across every topic of the subject (diagnostic.js), run through the
// existing question pipeline — no AI key needed for the flow itself.
function diagnosticAction(subject, exam, records) {
  const plan = buildDiagnosticPlan(exam, [subject], records || []);
  const queue = buildDiagnosticQueue(plan);
  if (!queue.length) return null;
  const first = queue[0];
  return {
    type: "portal", portal: "diagnostic",
    concept: first.concept, subject, exam,
    question_count: first.question_count, duration_minutes: 5,
    difficulty: "intermediate", assessmentMode: "diagnostic",
    diagnosticQueue: queue,
    title: `Diagnostic — ${subject} (${queue.length} concepts, ${queue.length * first.question_count} questions)`,
    cta: "Start diagnostic",
  };
}

function reviewAction(step) {
  return {
    type: "portal", portal: "review",
    concept: step.concept, subject: step.subject, exam: step.exam || "JAMB",
    question_count: 8, duration_minutes: 10,
    difficulty: "intermediate", assessmentMode: "review",
    title: `Review first — ${step.concept}${step.overdueDays ? ` (${step.overdueDays}d overdue)` : ""}`,
    cta: "Review now",
  };
}

// Phase 4 entry actions: full CBT mock + speed drill. Seen questions from
// every learning record are excluded so mocks/drills never silently repeat.
function seenQuestionsOf(records) {
  return [...new Set((records || []).flatMap((r) => r.seen_questions || []))].slice(-2000);
}
function mockExamAction(records) {
  return {
    type: "portal", portal: "mock_exam",
    exam: "JAMB", subjects: ["Use of English", "Mathematics", "Chemistry", "Physics"],
    seenQuestions: seenQuestionsOf(records),
    title: "Full CBT mock exam", cta: "Start mock",
  };
}
function speedDrillAction(records) {
  return {
    type: "portal", portal: "speed_drill",
    exam: "JAMB", seenQuestions: seenQuestionsOf(records),
    title: "Speed drill", cta: "Start drill",
  };
}

function lessonAction(exam, subject, concept, title) {
  return {
    type: "portal", portal: "lesson", concept, subject, exam: exam || "JAMB",
    question_count: 3, difficulty: "beginner", assessmentMode: "lesson",
    title: title || `Lesson — ${concept}`, cta: "Start lesson",
  };
}

// Map an AI action+config to the portal ActionCard shape.
function mapAiAction(res, fallback = {}) {
  if (!res?.action || res.action === "null") return null;
  if (typeof res.action === "object" && res.action.type === "portal") return res.action;
  if (typeof res.action !== "string") return null;
  const cfg = res.action_config || {};
  const concept = cfg.concept || cfg.subject || cfg.topic || fallback.concept || "English";
  const subject = cfg.subject || fallback.subject || concept;
  const exam = cfg.exam || fallback.exam || "JAMB";
  return {
    ...cfg, type: "portal", portal: res.action, concept, subject, exam,
    question_count: cfg.count || cfg.question_count ||
      (res.action === "exam" ? subjectQuestionCount(exam, subject) : res.action === "diagnostic" ? 10 : 8),
    duration_minutes: cfg.duration ? Math.round(cfg.duration / 60) : (cfg.duration_minutes || (res.action === "exam" ? 60 : res.action === "quiz" ? 15 : undefined)),
    difficulty: cfg.difficulty || "intermediate",
    pattern: cfg.pattern,
    title: cfg.title || `${res.action.replace(/_/g, " ")} — ${concept}`,
    cta: cfg.cta,
    assessmentMode: cfg.assessmentMode || res.action,
  };
}

// ── Alpha Thinking Animation ───────────────────────────────────────────
function AlphaThinking() {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
        <Sparkles className="w-4 h-4 text-white" />
      </div>
      <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

// ── Main Home Component ────────────────────────────────────────────────
export default function Home() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [thinking, setThinking] = useState(false);
  const [activePortal, setActivePortal] = useState(null);
  const [ttsOn, setTtsOn] = useState(false);
  const [dueReviews, setDueReviews] = useState([]);
  const [learningRecords, setLearningRecords] = useState([]);
  const [activeMission, setActiveMission] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const scrollRef = useRef(null);
  const welcomedRef = useRef(false);
  const diagnosticRef = useRef(null); // { queue: [...remaining], results: [...] }

  const pushAlpha = useCallback(async (content, extra = {}) => {
    const msg = makeMsg("alpha", content, extra);
    if (HAS_API) {
      try { await db.entities.ConversationMessage.create({ role: "alpha", content, action: msg.action || null, note_offer: msg.note_offer || null, report: msg.report || null, kind: "message" }); } catch {}
    }
    setMessages((m) => { const next = [...m, msg]; saveLocal(next); return next; });
    return msg;
  }, []);

  // ── Load Messages + learning state (reconciled: API truth, cache fallback)
  const loadMessages = useCallback(async () => {
    try {
      const state = await loadLearningState(learningOpts()).catch(() => ({ records: [], mistakes: [], dueReviews: [] }));
      setLearningRecords(state.records);
      setDueReviews(state.dueReviews);

      let list = [];
      if (HAS_API) {
        try { list = await db.entities.ConversationMessage.list("created_date", 200); }
        catch { list = loadLocal(); }
      } else {
        list = loadLocal();
      }

      if (list.length === 0) {
        // New student: diagnostic first, before free chat. They can override
        // in chat ("skip diagnostic") or pick another subject.
        const action = diagnosticAction("Mathematics", "JAMB", state.records);
        const greeting = makeMsg("alpha",
          "Hi, I'm **Alpha** — your personal learning orchestrator. 🌟\n\nBefore we start teaching, I need to see where you actually are. This **Mathematics diagnostic** samples every topic — a few questions per concept — so we build your path from evidence, not guessing.\n\nPreparing for a different subject first? Just say so (e.g. *\"Physics\"*). Want to skip it? Say *\"skip diagnostic\"*.",
          { action });
        if (HAS_API) {
          try { await db.entities.ConversationMessage.create({ role: "alpha", content: greeting.content, action, kind: "message" }); } catch {}
        }
        setMessages([greeting]);
        saveLocal([greeting]);
      } else {
        setMessages(list);
        saveLocal(list);
        if (!welcomedRef.current && list.length > 0) {
          welcomedRef.current = true;
          (async () => {
            // Deterministic next step gates the welcome action: overdue weak
            // concepts are reviewed before any new content.
            const step = deterministicNextStep(state.records);
            const forced = step && step.reason === "overdue_weak" ? reviewAction(step) : null;
            const diag = !forced && state.records.length === 0
              ? diagnosticAction("Mathematics", "JAMB", state.records) : null;
            try {
              const res = await welcomeBack({
                history: list.slice(-10).map((m) => ({ role: m.role, content: m.content })),
                memorySummary: buildMemorySummary(state, state.dueReviews),
                dueReviews: state.dueReviews,
              });
              const action = forced || diag || mapAiAction(res);
              await pushAlpha(res.reply || "Welcome back.", { action, report: res.report || null });
            } catch (e) {
              if (forced || diag) {
                await pushAlpha(
                  forced
                    ? `Welcome back. **${step.concept}** is ${step.overdueDays}d overdue for review and still weak — we fix that before new content. (Say *"skip review"* if you really want something else.)`
                    : "Welcome back. Let's start with a quick diagnostic so I can see where you are.",
                  { action: forced || diag });
              }
            }
          })();
        }
      }
    } catch (e) {
      console.error("Failed to load messages:", e);
      setMessages([makeMsg("alpha", "Welcome to Alpha Study! Tell me what you'd like to learn.")]);
    } finally {
      setLoading(false);
    }
  }, [pushAlpha]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, thinking]);

  // ── Send Message ───────────────────────────────────────────────
  const send = async (text, attachments = []) => {
    const userMsg = makeMsg("user", text, { attachments });
    const afterUser = [...messages, userMsg];
    setMessages(afterUser);
    saveLocal(afterUser);
    if (HAS_API) {
      try { await db.entities.ConversationMessage.create({ role: "user", content: text, attachments, kind: "message" }); } catch {}
    }

    // Deterministic gates (not just display): overdue weak review and
    // diagnostic-for-new-subject come before new content / free chat,
    // unless the student explicitly overrides.
    const override = OVERRIDE_RE.test(text);
    if (!override && STUDY_INTENT_RE.test(text)) {
      const step = deterministicNextStep(learningRecords);
      if (step && step.reason === "overdue_weak" &&
          !text.toLowerCase().includes(String(step.concept).toLowerCase())) {
        await pushAlpha(
          `Before new content: **${step.concept}** (${step.subject}) is ${step.overdueDays}d overdue and still weak (mastery ${step.mastery_score}%). Reviewing it now is what makes it stick. Say *"skip review"* if you want to override.`,
          { action: reviewAction(step) });
        return;
      }
      const subject = detectSubject(text);
      if (subject && needsDiagnostic(learningRecords, "JAMB", subject)) {
        const action = diagnosticAction(subject, "JAMB", learningRecords);
        if (action) {
          await pushAlpha(
            `New subject — let's diagnose first. This **${subject} diagnostic** samples every topic so your path starts from evidence. Say *"skip diagnostic"* to go straight to chat.`,
            { action });
          return;
        }
      }
    }

    setThinking(true);
    try {
      const memorySummary = buildMemorySummary(
        { records: learningRecords, mistakes: [] }, dueReviews);
      const history = afterUser.slice(-10).map((m) => ({ role: m.role, content: m.content }));
      const res = await getAlphaResponse({ userMessage: text, history, memorySummary, attachments });
      const portalAction = mapAiAction(res);
      const noteOffer = res.note_offer ? { content: res.reply, title: res.action_config?.concept || 'Alpha note', concept: res.action_config?.concept } : null;
      await pushAlpha(res.reply || "…", {
        action: portalAction, action_config: res.action_config || null,
        note_offer: noteOffer, report: res.report || null,
      });
      if (ttsOn) speak(res.reply);
    } catch (e) {
      console.error("Alpha response error:", e);
      await pushAlpha("I hit a snag: " + (e.message || 'Could not reach Alpha AI. Please check your connection and try again.') + " Let's try that again — could you rephrase?");
    } finally {
      setThinking(false);
    }
  };

  // ── Handle Portal Action ────────────────────────────────────────
  const launchPortal = async (action) => {
    if (action.diagnosticQueue?.length) {
      diagnosticRef.current = { queue: action.diagnosticQueue.slice(1), results: [] };
    }
    let sessionId = String(Date.now());
    if (HAS_API) {
      try {
        const session = await db.entities.PortalSession.create({
          portal_type: action.portal, concept: action.concept, config: action, status: "active",
        });
        sessionId = session.id;
      } catch {}
    }
    setActivePortal({ type: action.portal, config: action, sessionId });
  };

  const handleAction = async (action) => {
    if (!action || action.type !== "portal") return;

    let missionState = activeMission;
    if (action.mission) {
      missionState = {
        id: String(Date.now()), goal: action.mission.goal, exam: action.exam,
        deadline: action.mission.deadline, total_minutes: action.mission.total_minutes,
        steps: action.mission.steps, current_step: 0, status: "active",
      };
      if (HAS_API) {
        try {
          const created = await db.entities.Mission.create({
            goal: missionState.goal, exam: missionState.exam, deadline: missionState.deadline,
            total_minutes: missionState.total_minutes, steps: missionState.steps,
            current_step: 0, status: "active",
          });
          missionState.id = created.id;
        } catch {}
      }
      setActiveMission(missionState);
    }
    await launchPortal(action);
  };

  // ── Portal Complete: ONE persistence path via learning.js recordAttempt ──
  const handlePortalComplete = async (result) => {
    const cfg = activePortal.config;
    const portalType = activePortal.type;
    let outcome = null;
    let prevRecord = null;

    if (result.learned && cfg.concept) {
      await markLearningStarted(cfg, learningOpts()).catch(() => {});
    } else if (!result.aborted && result.evidence_recorded) {
      // Mock/drill portals recorded per-concept timed evidence themselves;
      // just refresh local state so due reviews/badges reflect it.
      const state = await loadLearningState(learningOpts()).catch(() => null);
      if (state) {
        setLearningRecords(state.records);
        setDueReviews(state.dueReviews);
      }
    } else if (!result.aborted && cfg.concept && (result.total || 0) > 0) {
      outcome = await recordAttempt(cfg, result, { ...learningOpts(), portalType });
      prevRecord = outcome.prevRecord;
      setLearningRecords(outcome.records);
      setDueReviews(outcome.dueReviews);
    }

    const evidence = buildEvidenceReport(cfg, result, prevRecord);

    if (HAS_API) {
      try { await db.entities.PortalSession.update(activePortal.sessionId, { status: "completed", result }); } catch {}
    }

    // Mission steps advance only on a real pass — no name-match free pass.
    let missionState = activeMission;
    if (activeMission) {
      const step = activeMission.steps && activeMission.steps[activeMission.current_step];
      if (step && step.concept === cfg.concept && (result.learned || (result.score || 0) >= 80)) {
        const nextStep = activeMission.current_step + 1;
        const done = nextStep >= (activeMission.steps?.length || 0);
        missionState = done ? null : { ...activeMission, current_step: nextStep };
        setActiveMission(missionState);
        if (HAS_API) {
          try { await db.entities.Mission.update(activeMission.id, { current_step: nextStep, status: done ? "completed" : "active" }); } catch {}
        }
      }
    }

    // Diagnostic queue: move straight to the next sampled concept; at the
    // end, analyse deterministically and repair missing prerequisites first.
    if (portalType === "diagnostic" && diagnosticRef.current && !result.aborted) {
      const diag = diagnosticRef.current;
      diag.results.push({ concept: cfg.concept, subject: cfg.subject, exam: cfg.exam || "JAMB", result });
      const next = diag.queue.shift();
      if (next) {
        await launchPortal({
          type: "portal", portal: "diagnostic", concept: next.concept,
          subject: next.subject, exam: next.exam, question_count: next.question_count,
          duration_minutes: 5, difficulty: "intermediate", assessmentMode: "diagnostic",
          title: `Diagnostic — ${next.subject}: ${next.concept}`,
        });
        return;
      }
      const analysis = analyzeDiagnosticResults(diag.results, cfg.exam || "JAMB");
      // Adaptive probes: a missed gateway probes its prerequisites before
      // the diagnostic concludes (once — probes never spawn more probes).
      if (!diag.probed && analysis.probes?.length) {
        diag.probed = true;
        diag.queue.push(...analysis.probes.map((pr) => ({
          concept: pr.concept, subject: pr.subject, exam: pr.exam || cfg.exam || "JAMB",
          question_count: pr.question_count || 2,
        })));
        const probe = diag.queue.shift();
        await launchPortal({
          type: "portal", portal: "diagnostic", concept: probe.concept,
          subject: probe.subject, exam: probe.exam, question_count: probe.question_count,
          duration_minutes: 5, difficulty: "beginner", assessmentMode: "diagnostic",
          title: `Diagnostic probe — ${probe.subject}: ${probe.concept}`,
        });
        return;
      }
      diagnosticRef.current = null;
      setActivePortal(null);
      let action = null;
      if (analysis.nextStep?.type === "prerequisite_repair") {
        action = lessonAction(analysis.nextStep.exam, analysis.nextStep.subject,
          analysis.nextStep.concept,
          `Repair foundation — ${analysis.nextStep.concept} (needed for ${analysis.nextStep.repairFor})`);
      } else if (analysis.nextStep?.concept) {
        action = lessonAction(cfg.exam, analysis.nextStep.subject, analysis.nextStep.concept);
      }
      await pushAlpha(
        `Diagnostic done. ${buildDiagnosticSummary(analysis)}\n\n` +
        (action
          ? `We start by repairing the foundation: **${action.concept}**.`
          : "No weak concepts found — tell me which subject to push next."),
        { action, report: evidence });
      return;
    }
    if (result.aborted) diagnosticRef.current = null;

    setActivePortal(null);

    // Deterministic forcing after a session: failure → repair (prerequisite
    // first); overdue weak elsewhere → review before new content. These do
    // not depend on the AI being reachable.
    const recordsNow = outcome?.records || learningRecords;
    if (!result.aborted && !result.learned && (result.score ?? 100) < 50 && cfg.concept) {
      const analysis = analyzeDiagnosticResults(
        [{ concept: cfg.concept, subject: cfg.subject, exam: cfg.exam || "JAMB", result }], cfg.exam || "JAMB");
      const repair = analysis.nextStep?.type === "prerequisite_repair"
        ? lessonAction(analysis.nextStep.exam, analysis.nextStep.subject, analysis.nextStep.concept,
            `Repair foundation — ${analysis.nextStep.concept} (needed for ${cfg.concept})`)
        : lessonAction(cfg.exam, cfg.subject, cfg.concept, `Relearn — ${cfg.concept}`);
      await pushAlpha(
        `That was ${result.score}% on **${cfg.concept}** — we don't move on from a gap like that. ` +
        (analysis.nextStep?.type === "prerequisite_repair"
          ? `The foundation under it (**${repair.concept}**) is missing, so we repair that first.`
          : `We relearn it properly, then retest.`),
        { action: repair, report: evidence });
      return;
    }
    const step = deterministicNextStep(recordsNow, {
      excludeKey: recordKey(cfg.exam, cfg.subject, cfg.concept),
    });
    const sessionLabel = result.summary_label || cfg.concept || cfg.title || portalType;
    if (step && step.reason === "overdue_weak") {
      await pushAlpha(
        `Good work on **${sessionLabel}** (${result.score}%). Next is non-negotiable review: **${step.concept}** is ${step.overdueDays}d overdue and still weak. Say *"skip review"* to override.`,
        { action: reviewAction(step), report: evidence });
      return;
    }

    setThinking(true);
    try {
      const memorySummary = buildMemorySummary({ records: recordsNow, mistakes: outcome?.mistakes || [] }, outcome?.dueReviews || dueReviews);
      const res = await analyzeResult({
        portalType, concept: cfg.concept || sessionLabel, results: result, history: [],
        config: cfg, result, evidence, memorySummary, mission: missionState,
      });
      const nextAction = mapAiAction(res, cfg);
      const note2 = res.note_offer ? { content: res.reply, title: res.action_config?.concept || cfg.concept, concept: cfg.concept } : null;
      await pushAlpha(res.reply || "Nice work. What's next?", {
        action: nextAction, note_offer: note2, report: evidence,
      });
      if (ttsOn) speak(res.reply);
    } catch (e) {
      console.error("Post-portal analysis error:", e);
      await pushAlpha(`Session recorded: **${sessionLabel}** — ${result.score}%` +
        (outcome ? `, mastery now ${outcome.record.mastery_score}% (${outcome.record.status}), next review ${new Date(outcome.record.next_review).toLocaleDateString()}.` : "."),
        { report: evidence });
    } finally {
      setThinking(false);
    }
  };

  const handlePortalExit = async () => {
    diagnosticRef.current = null;
    if (HAS_API && activePortal?.sessionId) {
      try { await db.entities.PortalSession.update(activePortal.sessionId, { status: "abandoned" }); } catch {}
    }
    setActivePortal(null);
  };

  const handleSaveNote = async (note) => {
    const noteObj = typeof note === 'string' ? { title: 'Alpha note', content: note, concept: 'General' } : note;
    try {
      const notes = JSON.parse(localStorage.getItem("alpha_notes") || "[]");
      notes.push({ id: String(Date.now()), title: noteObj.title || 'Note', content: noteObj.content || String(noteObj), concept: noteObj.concept || 'General', createdAt: new Date().toISOString() });
      localStorage.setItem("alpha_notes", JSON.stringify(notes));
    } catch {}
    if (HAS_API) {
      try { await db.entities.Note.create({ title: noteObj.title || 'Alpha note', content: noteObj.content || String(noteObj), concept: noteObj.concept || 'General' }); } catch {}
    }
  };

  const handleNewChat = () => {
    if (confirm('Start a new chat? Current conversation will be kept in history.')) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      setMessages([makeMsg("alpha", "Hi, I'm **Alpha** — your personal learning orchestrator. 🌟\n\nAlpha Study is built for **JAMB (UTME)** first — tell me your subjects (Use of English plus three others) or just say *\"help me prepare for JAMB\"* and I'll take it from here. (WAEC/NECO support is not here yet — I won't pretend otherwise.)")]);
      setHistoryOpen(false);
    }
  };
  const handleClearHistory = () => {
    if (confirm('Clear all history? This cannot be undone.')) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('alpha_memory');
      localStorage.removeItem('alpha_learning_records_v1');
      localStorage.removeItem('alpha_learning_mistakes_v1');
      setMessages([]);
      setLearningRecords([]);
      setDueReviews([]);
      setHistoryOpen(false);
      loadMessages();
    }
  };

  return (
    <div className="h-[100dvh] h-screen flex flex-col bg-background overflow-hidden">
      <header className="flex items-center justify-between px-2 sm:px-4 py-3 border-b bg-background/80 backdrop-blur sticky top-0 z-10 gap-1">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => setHistoryOpen(true)} title="History">
            <Menu className="w-5 h-5" />
          </Button>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0 hidden xs:block sm:block">
            <div className="font-semibold leading-none text-sm sm:text-base truncate">Alpha Study</div>
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">Your learning orchestrator</div>
          </div>
          <div className="xs:hidden font-semibold text-sm truncate sm:hidden">Alpha</div>
        </div>
        <div className="flex items-center gap-1">
          {activeMission && activeMission.steps && (
            <Badge variant="outline" className="text-indigo-600 border-indigo-200">
              Mission · {Math.min((activeMission.current_step || 0) + 1, activeMission.steps.length)}/{activeMission.steps.length}
            </Badge>
          )}
          {dueReviews.length > 0 && <Badge variant="secondary">{dueReviews.length} due for review</Badge>}
          <button className="h-8 px-2 inline-flex items-center rounded-md text-sm hover:bg-accent transition" title="Speed drill — train at real UTME pace"
            onClick={() => handleAction(speedDrillAction(learningRecords))}>
            <Gauge className="w-4 h-4" /><span className="hidden sm:inline ml-1">Drill</span>
          </button>
          <button className="h-8 px-2 inline-flex items-center rounded-md text-sm hover:bg-accent transition" title="Full CBT mock — 180 questions, 120 minutes, /400"
            onClick={() => handleAction(mockExamAction(learningRecords))}>
            <Timer className="w-4 h-4" /><span className="hidden sm:inline ml-1">Mock</span>
          </button>
          <Button variant="ghost" size="icon" onClick={() => setTtsOn((v) => !v)} title="Toggle Alpha's voice">
            {ttsOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </Button>
          <Link to="/notes">
            <Button variant="ghost" size="icon" title="My notes">
              <Notebook className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </header>

      <div className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {activePortal ? (
            <motion.div key="portal" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="absolute inset-0 overflow-y-auto">
              <PortalRouter portal={activePortal} onComplete={handlePortalComplete} onExit={handlePortalExit} />
            </motion.div>
          ) : (
            <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col">
              <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
                <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
                  {loading ? (
                    <div className="text-center text-muted-foreground">Loading…</div>
                  ) : (
                    messages.map((m) => (
                      <ChatMessage key={m.id} message={m} onAction={handleAction} onSaveNote={handleSaveNote} />
                    ))
                  )}
                  {thinking && <AlphaThinking />}
                </div>
              </div>
              <div className="shrink-0 border-t bg-background p-2 sm:p-0 pb-[env(safe-area-inset-bottom)]">
                <ChatInput onSend={send} thinking={thinking} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="w-[85vw] max-w-[320px] sm:max-w-sm p-0 flex flex-col">
          <SheetHeader className="p-4 border-b text-left shrink-0">
            <SheetTitle className="flex items-center gap-2 text-base"><History className="w-4 h-4" /> History</SheetTitle>
            <SheetDescription className="text-xs">Your conversations and notes</SheetDescription>
          </SheetHeader>
          <div className="flex gap-2 p-3 border-b">
            <Button size="sm" className="flex-1" onClick={handleNewChat}><Plus className="w-4 h-4 mr-1" /> New chat</Button>
            <Button size="sm" variant="outline" onClick={handleClearHistory} title="Clear history"><Trash2 className="w-4 h-4" /></Button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {messages.length === 0 ? <div className="text-sm text-muted-foreground p-4 text-center">No history yet</div> : messages.slice(-30).reverse().map((m) => (
              <div key={m.id} className="rounded-lg border p-3 text-sm hover:bg-muted/50 cursor-pointer" onClick={() => setHistoryOpen(false)}>
                <div className="text-xs text-muted-foreground mb-1">{m.role === 'user' ? 'You' : 'Alpha'} · {new Date(m.createdAt).toLocaleTimeString()}</div>
                <div className="line-clamp-2 text-xs leading-relaxed">{typeof m.content === 'string' ? m.content.slice(0, 120) : JSON.stringify(m.content).slice(0, 120)}</div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t">
            <Link to="/notes" onClick={() => setHistoryOpen(false)} className="flex items-center gap-2 text-sm text-indigo-600 hover:underline"><Notebook className="w-4 h-4" /> View all notes</Link>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
