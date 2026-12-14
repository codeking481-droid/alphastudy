import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Volume2, VolumeX, Notebook, History, Trash2, Plus, Timer, Gauge, LogOut, Layers, Home as HomeIcon, Compass, LayoutGrid, CalendarCheck2, NotebookPen, Map as MapIcon, Swords, Trophy, Share2, BookOpenText, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import ChatMessage from "@/components/alpha/ChatMessage";
import StudyHud from "@/components/alpha/StudyHud";
import DailyMission from "@/components/alpha/DailyMission";
import StudyPlanCard from "@/components/alpha/StudyPlanCard";
import MistakeBook from "@/components/alpha/MistakeBook";
import MasteryHeatmap from "@/components/alpha/MasteryHeatmap";
import ChallengeCard from "@/components/alpha/ChallengeCard";
import LeagueCard from "@/components/alpha/LeagueCard";
import ShareReportCard from "@/components/alpha/ShareReportCard";
import A11yToggle from "@/components/alpha/A11yToggle";
import SyllabusJourney from "@/components/alpha/SyllabusJourney";
import { mockTrendFromHistory } from "@/lib/readiness";
import { loadMockHistory } from "@/lib/mockExam";
import { loadStudySettings, saveStudySettings } from "@/lib/studyPlan";
import { journeyNextStep } from "@/lib/journey";
import { nextActionStep, oneMoreLabel } from "@/lib/vision";
import { celebrate, shouldCelebrateSession, studyXp, levelUpBetween } from "@/lib/fun";
import ChatInput from "@/components/alpha/ChatInput";
import PortalRouter from "@/components/portals/PortalRouter";
import { getAlphaResponse, analyzeResult, welcomeBack, isAllowedPortalAction } from "@/lib/alphaEngine";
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
import { hasApi } from "@/lib/apiConfig";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/ui/use-toast";

// Same-origin production has an API even though VITE_API_URL is unset —
// hasApi() probes /api/health once (see lib/apiConfig.js). The old
// `HAS_API = !!VITE_API_URL` disabled all server persistence in prod.
const learningOpts = async () => ({ db: (await hasApi()) ? db : null });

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
const STUDY_INTENT_RE = /\b(jamb|waec|neco|maths?|mathematics|physics|chemistry|english|biology|economics|study|learn|prepare|quiz|practice|exam|teach|topic|lesson|start|continue|next|journey|syllabus)\b/i;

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
    cta: "Start diagnostic · find your level",
  };
}

function reviewAction(step) {
  return {
    type: "portal", portal: "review",
    concept: step.concept, subject: step.subject, exam: step.exam || "JAMB",
    question_count: 8, duration_minutes: 10,
    difficulty: "intermediate", assessmentMode: "review",
    title: `Review first — ${step.concept}${step.overdueDays ? ` (${step.overdueDays}d overdue)` : ""}`,
    cta: "Review now · lock it in",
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
    title: "Full CBT mock exam", cta: "Start mock · 180 questions, /400",
  };
}
function speedDrillAction(records) {
  return {
    type: "portal", portal: "speed_drill",
    exam: "JAMB", seenQuestions: seenQuestionsOf(records),
    title: "Speed drill", cta: "Start drill · beat the clock",
  };
}

function flashcardsAction(records, mistakes, track = "JAMB") {
  return {
    type: "portal", portal: "flashcards", exam: track,
    records, mistakes, examDate: loadStudySettings().examDate || undefined,
    title: "Flashcards", cta: "Review cards",
  };
}

function lessonAction(exam, subject, concept, title) {
  return {
    type: "portal", portal: "lesson", concept, subject, exam: exam || "JAMB",
    question_count: 3, difficulty: "beginner", assessmentMode: "lesson",
    title: title || `Lesson — ${concept}`, cta: "Start lesson",
  };
}

// Vision loop: turn a nextActionStep (vision.js — due review → weakest
// attempted → next unlocked concept) into a launchable portal action.
// Practice/review rounds are tutor-enabled question sets; a brand-new
// concept starts with its lesson.
function stepAction(step, seenQuestions = []) {
  if (!step?.concept) return null;
  if (step.kind === "learn" || step.kind === "lesson") {
    return {
      ...lessonAction(step.exam, step.subject, step.concept),
      journey: step.journey || null,
      cta: step.journey ? `Start lesson — ${step.concept}` : oneMoreLabel(step),
    };
  }
  const portal = step.kind === "review" ? "review"
    : step.kind === "mastery_check" ? "mastery_check" : "practice";
  return {
    type: "portal", portal,
    concept: step.concept, subject: step.subject, exam: step.exam || "JAMB",
    journey: step.journey || null,
    question_count: portal === "mastery_check" ? 20 : 8,
    difficulty: portal === "mastery_check" ? "advanced" : "intermediate",
    assessmentMode: portal,
    seenQuestions,
    title: portal === "mastery_check"
      ? `Mastery check — ${step.concept} (20 questions, no hints)`
      : step.kind === "review"
        ? `Review — ${step.concept}${step.overdueDays ? ` (${step.overdueDays}d overdue)` : ""}`
        : `Practice — ${step.concept}`,
    cta: step.journey
      ? `${portal === "mastery_check" ? "Prove it" : "Start"} — ${step.concept}`
      : oneMoreLabel(step),
  };
}

// The guaranteed one-more-round action after a session, so results never
// dead-end waiting on the AI: weakest due/next concept, excluding the
// concept just finished (unless it is due for review).
function oneMoreAction(records, dueReviews, excludeCfg = null) {
  const excludeKey = excludeCfg?.subject && excludeCfg?.concept
    ? `${excludeCfg.subject}::${excludeCfg.concept}` : null;
  const step = nextActionStep(records || [], { dueReviews: dueReviews || [], excludeKey });
  return stepAction(step, seenQuestionsOf(records));
}

// Map an AI action+config to the portal ActionCard shape.
function mapAiAction(res, fallback = {}) {
  if (!res?.action || res.action === "null") return null;
  // Allowlist: an invented/injected portal name never reaches the router.
  if (!isAllowedPortalAction(res.action)) return null;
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
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-teal-600 flex items-center justify-center">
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
  const [learningMistakes, setLearningMistakes] = useState([]);
  const [toolbox, setToolbox] = useState(null); // journey|plan|mistakes|map|challenge|league|share|reading
  const [track, setTrack] = useState(() => loadStudySettings().track || "JAMB");
  const [journeySubject, setJourneySubject] = useState(() => loadStudySettings().journeySubject || null);
  const changeTrack = (next) => {
    const clean = next === "WAEC" ? "WAEC" : "JAMB";
    setTrack(clean);
    const settings = loadStudySettings();
    saveStudySettings({ ...settings, track: clean,
      subjects: clean === "WAEC"
        ? ["Use of English", "Mathematics", "Physics", "Chemistry", "Biology", "Economics"]
        : settings.subjects });
  };
  const changeJourneySubject = (subject) => {
    setJourneySubject(subject);
    saveStudySettings({ ...loadStudySettings(), track, journeySubject: subject });
  };
  const [activeMission, setActiveMission] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedNoteKeys, setSavedNoteKeys] = useState(() => new Set());
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const scrollRef = useRef(null);
  const messageRefs = useRef({});
  const welcomedRef = useRef(false);
  const diagnosticRef = useRef(null); // { queue: [...remaining], results: [...] }

  // Show the message FIRST; persistence is background and can never
  // block (or silently swallow) the UI. Server field is noteOffer
  // (camelCase) — note_offer was dropped by the API schema.
  const pushAlpha = useCallback(async (content, extra = {}) => {
    const msg = makeMsg("alpha", content, extra);
    setMessages((m) => { const next = [...m, msg]; saveLocal(next); return next; });
    hasApi().then((api) => {
      if (!api) return;
      return db.entities.ConversationMessage.create({
        role: "alpha", content, action: msg.action || null,
        noteOffer: msg.note_offer || null, report: msg.report || null, kind: "message",
      });
    }).catch((e) => console.warn("Conversation persist failed (kept locally):", e?.message));
    return msg;
  }, []);

  // ── Load Messages + learning state (reconciled: API truth, cache fallback)
  const loadMessages = useCallback(async () => {
    try {
      const state = await loadLearningState(await learningOpts()).catch(() => ({ records: [], mistakes: [], dueReviews: [] }));
      setLearningRecords(state.records);
      setLearningMistakes(state.mistakes || []);
      setDueReviews(state.dueReviews);

      let list = [];
      if (await hasApi()) {
        try {
          // Newest 200 first (desc), then reverse to chronological.
          // Ascending+limit loaded the OLDEST 200 forever once a
          // student passed 200 messages.
          const rows = await db.entities.ConversationMessage.list("-created_date", 200);
          list = (rows || []).slice().reverse().map((r) => ({
            ...r,
            createdAt: r.createdAt || r.created_at || r.created_date || new Date().toISOString(),
            // Server returns camelCase; the UI shape is note_offer.
            note_offer: r.note_offer ?? r.noteOffer ?? null,
          }));
        } catch { list = loadLocal(); }
      } else {
        list = loadLocal();
      }

      if (list.length === 0) {
        // New student: diagnostic first, before free chat. They can override
        // in chat ("skip diagnostic") or pick another subject.
        const action = diagnosticAction("Mathematics", loadStudySettings().track || "JAMB", state.records);
        const greeting = makeMsg("alpha",
          "Hi, I'm **Alpha** — your personal learning orchestrator. 🌟\n\nBefore we start teaching, I need to see where you actually are. This **Mathematics diagnostic** samples every topic — a few questions per concept — so we build your path from evidence, not guessing.\n\nPreparing for a different subject first? Just say so (e.g. *\"Physics\"*). Want to skip it? Say *\"skip diagnostic\"*.",
          { action });
        setMessages([greeting]);
        hasApi().then((api) => api && db.entities.ConversationMessage.create(
          { role: "alpha", content: greeting.content, action, kind: "message" }
        )).catch(() => {});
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
              ? diagnosticAction("Mathematics", loadStudySettings().track || "JAMB", state.records) : null;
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
    // Never persist data-URL attachments (multi-MB) to localStorage/DB.
    saveLocal(afterUser.map((m) => ({ ...m, attachments: [] })));
    hasApi().then((api) => api && db.entities.ConversationMessage.create(
      { role: "user", content: text, attachments: [], kind: "message" }
    )).catch(() => {});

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
      const msgTrack = /\bwaec\b/i.test(text) ? "WAEC"
        : /\bjamb\b/i.test(text) ? "JAMB" : track;
      if (msgTrack !== track) changeTrack(msgTrack);
      if (subject && needsDiagnostic(learningRecords, msgTrack, subject)) {
        const action = diagnosticAction(subject, msgTrack, learningRecords);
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
    // Open the portal immediately — session-row creation is background
    // bookkeeping and must never delay (or block) the student.
    const sessionId = String(Date.now());
    // launchKey keys the portal transition/remount per launch. It must
    // NOT be sessionId: that is swapped for the server id in the
    // background below, which would remount a live portal mid-session.
    setToolbox(null); // portal takes the full screen; Home is the way back
    setActivePortal({ type: action.portal, config: action, sessionId, launchKey: sessionId });
    // Server enum has no mock_exam/speed_drill; store nearest value and
    // keep the real portal name inside config.
    const enumType = { mock_exam: "exam", speed_drill: "practice", flashcards: "practice" }[action.portal] || action.portal;
    hasApi().then(async (api) => {
      if (!api) return;
      const session = await db.entities.PortalSession.create({
        portalType: enumType, concept: action.concept, config: action, status: "active",
      });
      if (session?.id) {
        setActivePortal((cur) => (cur && cur.sessionId === sessionId ? { ...cur, sessionId: session.id } : cur));
      }
    }).catch((e) => console.warn("PortalSession create failed:", e?.message));
  };

  const handleAction = async (action) => {
    if (!action || action.type !== "portal") return;

    if (action.mission) {
      // Local mission shape stays snake_case (UI reads it); the API
      // payload is camelCase (totalMinutes/currentStep) or the server
      // silently drops those fields.
      const missionState = {
        id: String(Date.now()), goal: action.mission.goal, exam: action.exam,
        deadline: action.mission.deadline,
        total_minutes: action.mission.total_minutes ?? action.mission.totalMinutes,
        steps: action.mission.steps, current_step: 0, status: "active",
      };
      setActiveMission(missionState);
      hasApi().then(async (api) => {
        if (!api) return;
        const created = await db.entities.Mission.create({
          goal: missionState.goal, exam: missionState.exam, deadline: missionState.deadline,
          totalMinutes: missionState.total_minutes, steps: missionState.steps,
          currentStep: 0, status: "active",
        });
        if (created?.id) setActiveMission((cur) => (cur && cur.id === missionState.id ? { ...cur, id: created.id } : cur));
      }).catch((e) => console.warn("Mission create failed:", e?.message));
    }
    await launchPortal(action);
  };

  // Toolbox step launcher: plan/mistake/heatmap/challenge steps all
  // funnel through the same portal actions as the mission loop.
  const launchStep = (step) => {
    if (!step) return;
    if (step.kind === "flashcards") { handleAction(flashcardsAction(learningRecords, learningMistakes, step.exam || track)); return; }
    if (step.kind === "speed" || step.challenge) {
      handleAction({
        ...speedDrillAction(learningRecords),
        exam: step.exam || track,
        subject: step.subject, concept: step.concept,
        question_count: step.challenge?.count || step.question_count || 10,
        challenge: step.challenge || null,
        title: step.challenge ? "60-second sprint challenge" : "Speed drill",
      });
      return;
    }
    handleAction(stepAction(step, seenQuestionsOf(learningRecords)));
  };

  // ── Portal Complete ─────────────────────────────────────────────
  // ORDER IS THE FIX: close the portal and show the result FIRST.
  // Persistence (recordAttempt, PortalSession/Mission updates) runs in
  // the background with its own catch + toast — it can never trap the
  // student in a finished exam again (the 60s-CBT Submit bug: this
  // function used to await recordAttempt before setActivePortal(null),
  // and QuestionRunner had already latched its submit guard).
  const handlePortalComplete = async (result) => {
    const portal = activePortal;
    if (!portal) return;
    const cfg = portal.config;
    const portalType = portal.type;
    const prevRecord = learningRecords.find(
      (r) => recordKey(r.exam, r.subject, r.concept) === recordKey(cfg.exam, cfg.subject, cfg.concept)
    ) || null;
    const evidence = buildEvidenceReport(cfg, result, prevRecord);
    const sessionLabel = result.summary_label || cfg.concept || cfg.title || portalType;
    // FUN: XP before this session, so a level-up can be spotted once the
    // evidence lands (records are the source of truth — see lib/fun.js).
    const xpBefore = studyXp(learningRecords);
    const watchLevelUp = (persistedPromise) => {
      if (result.aborted) return;
      Promise.resolve(persistedPromise).then((outcome) => {
        if (!outcome?.records) return;
        const up = levelUpBetween(xpBefore, studyXp(outcome.records));
        if (up) {
          celebrate("levelup");
          toast({
            title: `🎉 Level up! Lv ${up.level} — ${up.title}`,
            description: up.isMax
              ? "Top level. Now prove it in a full mock."
              : `${up.xpForNextLevel} XP to Lv ${up.level + 1} (${up.nextTitle}). Keep going.`,
          });
        }
      }).catch(() => {});
    };

    // Mission advance is decided synchronously from the result.
    let missionState = activeMission;
    let missionUpdate = null;
    if (activeMission) {
      const step = activeMission.steps && activeMission.steps[activeMission.current_step];
      if (step && step.concept === cfg.concept && (result.learned || (result.score || 0) >= 80)) {
        const nextStep = activeMission.current_step + 1;
        const done = nextStep >= (activeMission.steps?.length || 0);
        missionState = done ? null : { ...activeMission, current_step: nextStep };
        missionUpdate = { id: activeMission.id, currentStep: nextStep, status: done ? "completed" : "active" };
        setActiveMission(missionState);
      }
    }

    // Flashcards are self-graded recall: close, celebrate honestly, and
    // never route through recordAttempt/mastery evidence.
    if (portalType === "flashcards") {
      setActivePortal(null);
      persistPortalResult({ cfg, portalType, result, sessionId: portal.sessionId, missionUpdate });
      if (!result.aborted && result.total > 0) {
        celebrate("session");
        await pushAlpha(
          `**${sessionLabel}** — recall practice done. Cards you marked Again/Hard will return sooner; Easy cards space out. ` +
          `Self-graded cards don't move mastery — prove it in a timed round when you're ready.`,
          { action: oneMoreAction(learningRecords, dueReviews) });
      }
      return;
    }

    // Diagnostic queue: next sampled concept opens immediately; the
    // finished concept's evidence persists in the background.
    if (portalType === "diagnostic" && diagnosticRef.current && !result.aborted) {
      const diag = diagnosticRef.current;
      diag.results.push({ concept: cfg.concept, subject: cfg.subject, exam: cfg.exam || "JAMB", result });
      const next = diag.queue.shift();
      watchLevelUp(persistPortalResult({ cfg, portalType, result, sessionId: portal.sessionId, missionUpdate }));
      if (next) {
        launchPortal({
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
        launchPortal({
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
      // No weak concept found still gets an obvious next round, not a dead end.
      if (!action) action = oneMoreAction(learningRecords, dueReviews);
      await pushAlpha(
        `Diagnostic done. ${buildDiagnosticSummary(analysis)}\n\n` +
        (action?.portal === "lesson"
          ? `We start by repairing the foundation: **${action.concept}**.`
          : action
            ? `Your next round is ready: **${action.concept}**.`
            : "No weak concepts found — tell me which subject to push next."),
        { action, report: evidence });
      return;
    }
    if (result.aborted) diagnosticRef.current = null;

    // 1) Close the portal + show the result NOW.
    setActivePortal(null);
    if (!result.aborted && result.total > 0) {
      toast({
        title: `${sessionLabel}: ${result.correct ?? 0}/${result.total} (${result.score}%)`,
        description: "Result recorded — Alpha is working out your next step.",
      });
    } else if (result.learned) {
      toast({ title: `Lesson done — ${sessionLabel}`, description: "Alpha is working out your next step." });
    }

    // FUN: small confetti for a strong session. Mock/drill already
    // celebrated (or not) on their report screens — no double burst.
    if (portalType !== "mock_exam" && portalType !== "speed_drill" &&
        shouldCelebrateSession(result.score, result.total)) {
      celebrate("session");
    }

    // 2) Persist in the background (never blocks, failures toast).
    const persisted = persistPortalResult({
      cfg, portalType, result, sessionId: portal.sessionId, missionUpdate,
    });
    watchLevelUp(persisted);

    // Explicit one-more-round choice from a drill/mock report ("Run it
    // back" / weakest-concept round): honour it immediately — evidence
    // persists in the background, seen questions are excluded so the
    // rerun is fresh questions, not a memorised repeat.
    if (!result.aborted && result.follow_up) {
      const fu = result.follow_up;
      const seen = [...new Set([
        ...seenQuestionsOf(learningRecords),
        ...(fu.seenQuestions || []),
      ])].slice(-2000);
      let followAction = null;
      if (fu.kind === "speed_drill") {
        followAction = {
          ...speedDrillAction(learningRecords),
          subject: fu.subject || cfg.subject,
          concept: fu.concept || cfg.concept,
          question_count: fu.question_count || cfg.question_count,
          seenQuestions: seen,
          title: `Speed drill — run it back${fu.subject ? ` (${fu.subject})` : ""}`,
          cta: "Run it back",
        };
      } else if (fu.concept && fu.subject) {
        followAction = stepAction(
          { kind: "practice", concept: fu.concept, subject: fu.subject, exam: cfg.exam || "JAMB" },
          seen
        );
      }
      if (followAction) {
        await pushAlpha(
          `Locked in: **${sessionLabel}** (${result.score}%). Straight into the next round — **${followAction.concept || followAction.subject || "speed drill"}**. This is how 398 is built: one more round, every time.`,
          { report: evidence });
        await launchPortal(followAction);
        return;
      }
    }

    // 2b) Journey chaining: lesson -> practice -> mastery check -> next
    // syllabus node, deterministic (no AI needed, no dead end).
    if (!result.aborted && cfg.journey) {
      const nextStep = journeyNextStep({ cfg, result, records: learningRecords });
      if (nextStep) {
        const nextAction = stepAction(nextStep, seenQuestionsOf(learningRecords));
        await pushAlpha(
          result.learned
            ? `Lesson done on **${cfg.concept}**. Now prove it sticks — practice is next on your ${cfg.journey.exam} journey.`
            : `**${sessionLabel}**: ${result.score}%. Your ${cfg.journey.exam} journey continues — next is **${nextStep.concept}**. One topic at a time, no skipping foundations.`,
          { action: nextAction, report: evidence });
        return;
      }
    }

    // 3) Deterministic forcing: failure → repair (prerequisite first);
    // overdue weak elsewhere → review before new content. No AI needed.
    if (!result.aborted && !result.learned && (result.score ?? 100) < 50 && cfg.concept && result.total > 0) {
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
    const step = deterministicNextStep(learningRecords, {
      excludeKey: recordKey(cfg.exam, cfg.subject, cfg.concept),
    });
    if (!result.aborted && step && step.reason === "overdue_weak") {
      await pushAlpha(
        `Good work on **${sessionLabel}** (${result.score}%). Next is non-negotiable review: **${step.concept}** is ${step.overdueDays}d overdue and still weak. Say *"skip review"* to override.`,
        { action: reviewAction(step), report: evidence });
      return;
    }
    if (result.aborted) {
      await pushAlpha("No problem — we stopped there. Nothing was marked as learned. Tell me when you're ready to continue.", { report: evidence });
      return;
    }
    if (result.fallback) {
      await pushAlpha(
        `That was only the offline map for **${cfg.concept}** — Alpha AI couldn't be reached, so I haven't marked it learned. Retry the real lesson when your connection is back.`,
        { action: lessonAction(cfg.exam, cfg.subject, cfg.concept), report: evidence });
      return;
    }

    // 4) AI narration of the next step (thinking dots, portal already closed).
    setThinking(true);
    try {
      const outcome = await persisted.catch(() => null);
      const recordsNow = outcome?.records || learningRecords;
      const memorySummary = buildMemorySummary(
        { records: recordsNow, mistakes: outcome?.mistakes || [] },
        outcome?.dueReviews || dueReviews);
      const res = await analyzeResult({
        portalType, concept: cfg.concept || sessionLabel, results: result, history: [],
        config: cfg, result, evidence, memorySummary, mission: missionState,
      });
      // AI suggestion wins when it offers one; otherwise the deterministic
      // weakest-due/next round guarantees results never dead-end.
      const nextAction = mapAiAction(res, cfg) ||
        oneMoreAction(recordsNow, outcome?.dueReviews || dueReviews, cfg);
      const note2 = res.note_offer ? { content: res.reply, title: res.action_config?.concept || cfg.concept, concept: cfg.concept } : null;
      await pushAlpha(res.reply || "Nice work. What's next?", {
        action: nextAction, note_offer: note2, report: evidence,
      });
      if (ttsOn) speak(res.reply);
    } catch (e) {
      console.error("Post-portal analysis error:", e);
      const outcome = await persisted.catch(() => null);
      await pushAlpha(`Session recorded: **${sessionLabel}** — ${result.score}%` +
        (outcome?.record ? `, mastery now ${outcome.record.mastery_score}% (${outcome.record.status}), next review ${new Date(outcome.record.next_review).toLocaleDateString()}.` : "."),
        {
          report: evidence,
          action: oneMoreAction(outcome?.records || learningRecords,
            outcome?.dueReviews || dueReviews, cfg),
        });
    } finally {
      setThinking(false);
    }
  };

  // Background persistence for a completed portal. Returns the
  // recordAttempt outcome (or null); NEVER rejects into the UI path —
  // failures are logged + toasted, local cache still holds the evidence.
  const persistPortalResult = ({ cfg, portalType, result, sessionId, missionUpdate }) => {
    const run = (async () => {
      let outcome = null;
      const opts = await learningOpts();
      if (result.learned && cfg.concept) {
        await markLearningStarted(cfg, opts).catch(() => {});
      } else if (!result.aborted && result.evidence_recorded) {
        // Mock/drill recorded per-concept timed evidence themselves.
        const state = await loadLearningState(opts).catch(() => null);
        if (state) {
          setLearningRecords(state.records);
          setLearningMistakes(state.mistakes || []);
          setDueReviews(state.dueReviews);
          outcome = { records: state.records, mistakes: state.mistakes, dueReviews: state.dueReviews };
        }
      } else if (!result.aborted && cfg.concept && (result.total || 0) > 0) {
        outcome = await recordAttempt(cfg, result, { ...opts, portalType });
        setLearningRecords(outcome.records);
        if (outcome.mistakes) setLearningMistakes(outcome.mistakes);
        setDueReviews(outcome.dueReviews);
        if (opts.db && outcome.persisted !== "api") {
          toast({
            title: "Saved on this device",
            description: "Couldn't reach the server just now — your result is kept locally and will sync on a later session.",
          });
        }
      }
      if (await hasApi()) {
        if (sessionId) {
          await db.entities.PortalSession.update(sessionId, { status: "completed", result })
            .catch((e) => console.warn("PortalSession update failed:", e?.message));
        }
        if (missionUpdate?.id) {
          await db.entities.Mission.update(missionUpdate.id, {
            currentStep: missionUpdate.currentStep, status: missionUpdate.status,
          }).catch((e) => console.warn("Mission update failed:", e?.message));
        }
      }
      return outcome;
    })();
    run.catch((e) => {
      console.error("Portal persistence failed:", e);
      toast({
        title: "Result kept on this device",
        description: "Saving to the server hit a snag — your score above is still exact.",
        variant: "destructive",
      });
    });
    return run;
  };

  const handlePortalExit = () => {
    diagnosticRef.current = null;
    const sessionId = activePortal?.sessionId;
    setActivePortal(null); // close first; bookkeeping in background
    if (sessionId) {
      hasApi().then((api) => api && db.entities.PortalSession.update(sessionId, { status: "abandoned" }))
        .catch(() => {});
    }
  };

  const noteKeyOf = (note) => {
    const o = typeof note === 'string' ? { title: 'Alpha note', content: note } : (note || {});
    return `${o.title || ''}::${String(o.content || '').slice(0, 200)}`;
  };

  const handleSaveNote = async (note) => {
    const noteObj = typeof note === 'string' ? { title: 'Alpha note', content: note, concept: 'General' } : note;
    const key = noteKeyOf(note);
    if (savedNoteKeys.has(key)) {
      toast({ title: "Already saved", description: "That note is already in My Notes." });
      return;
    }
    const entry = {
      id: String(Date.now()), title: noteObj.title || 'Note',
      content: noteObj.content || String(noteObj),
      concept: noteObj.concept || 'General', createdAt: new Date().toISOString(),
    };
    let localOk = false;
    try {
      const notes = JSON.parse(localStorage.getItem("alpha_notes") || "[]");
      if (!notes.some((n) => noteKeyOf(n) === key)) {
        notes.push(entry);
        localStorage.setItem("alpha_notes", JSON.stringify(notes));
      }
      localOk = true;
    } catch {}
    let serverOk = false;
    if (await hasApi()) {
      try {
        await db.entities.Note.create({ title: entry.title, content: entry.content, concept: entry.concept });
        serverOk = true;
      } catch (e) {
        console.warn("Note server save failed:", e?.message);
      }
    }
    if (localOk || serverOk) {
      setSavedNoteKeys((prev) => new Set(prev).add(key));
      toast({
        title: "Saved to My Notes",
        description: serverOk ? "Synced to your account." : "Saved on this device.",
      });
    } else {
      toast({ title: "Could not save note", description: "Storage is unavailable right now — try again.", variant: "destructive" });
    }
  };

  const handleNewChat = () => {
    if (confirm('Start a new chat? Current conversation will be kept in history.')) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      setMessages([makeMsg("alpha", "Hi, I'm **Alpha** — your personal learning orchestrator. 🌟\n\nAlpha Study covers **JAMB (UTME)** and the **WAEC** syllabus journey (English, Maths, Physics, Chemistry, Biology, Economics). Tell me your exam and subjects, or open the 🧭 Journey tab and resume topic by topic. WAEC v1 is lessons + objective practice + theory/practical prep — no grade prediction or WAEC mock yet.")]);
      setHistoryOpen(false);
    }
  };
  const handleClearHistory = async () => {
    const api = await hasApi();
    const scope = api
      ? 'Clear all history on this device AND your account? This cannot be undone.'
      : 'Clear history on this device? This cannot be undone.';
    if (!confirm(scope)) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('alpha_memory');
    localStorage.removeItem('alpha_learning_records_v1');
    localStorage.removeItem('alpha_learning_mistakes_v1');
    setMessages([]);
    setLearningRecords([]);
    setDueReviews([]);
    setHistoryOpen(false);
    if (api) {
      // Entity API supports per-row delete; clear server conversation too
      // (learning records on the server are kept — this is chat history).
      try {
        let rows = await db.entities.ConversationMessage.list("-created_date", 200);
        while (rows?.length) {
          await Promise.all(rows.map((r) => db.entities.ConversationMessage.delete(r.id).catch(() => {})));
          if (rows.length < 200) break;
          rows = await db.entities.ConversationMessage.list("-created_date", 200);
        }
        toast({ title: "History cleared", description: "Removed from this device and your account." });
      } catch (e) {
        toast({
          title: "Cleared on this device",
          description: "Server history could not be fully deleted — it may reappear on reload.",
          variant: "destructive",
        });
      }
    }
    loadMessages();
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const jumpToMessage = (id) => {
    setHistoryOpen(false);
    // Let the sheet close, then scroll the message into view + flash it.
    setTimeout(() => {
      const el = messageRefs.current[id];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("ring-2", "ring-teal-400", "rounded-2xl");
        setTimeout(() => el.classList.remove("ring-2", "ring-teal-400", "rounded-2xl"), 1600);
      }
    }, 250);
  };

  // Calm IA: 5 destinations everywhere. Home = continue + chat,
  // Journey/Practice open focused panels, Cards launches flashcards,
  // More holds the tidy toolbox grid. Portals hide the nav (exam focus).
  const navItems = [
    { id: "home", label: "Home", Icon: HomeIcon },
    { id: "journey", label: "Journey", Icon: Compass },
    { id: "practice", label: "Practice", Icon: Gauge },
    { id: "cards", label: "Cards", Icon: Layers },
    { id: "more", label: "More", Icon: LayoutGrid },
  ];
  const toolboxTitles = {
    journey: "Your journey", practice: "Practice", more: "Study tools",
    plan: "Daily plan", mistakes: "Mistake notebook", map: "Mastery map",
    challenge: "Challenge", league: "League", share: "Share your report",
    reading: "Reading comfort",
  };
  const moreTiles = [
    { id: "plan", label: "Daily plan", desc: "Today's steps to exam day.", Icon: CalendarCheck2 },
    { id: "mistakes", label: "Mistakes", desc: "Beat every wrong answer.", Icon: NotebookPen },
    { id: "map", label: "Mastery map", desc: "See strong and weak topics.", Icon: MapIcon },
    { id: "challenge", label: "Challenge", desc: "Race a friend, same questions.", Icon: Swords },
    { id: "league", label: "League", desc: "Your weekly study league.", Icon: Trophy },
    { id: "share", label: "Share report", desc: "Show family your progress.", Icon: Share2 },
    { id: "reading", label: "Reading", desc: "Large text and easy-read.", Icon: BookOpenText },
  ];
  const navActive = !toolbox ? "home"
    : toolbox === "journey" ? "journey"
    : toolbox === "practice" ? "practice" : "more";
  const goNav = (id) => {
    if (id === "home") setToolbox(null);
    else if (id === "cards") handleAction(flashcardsAction(learningRecords, learningMistakes, track));
    else setToolbox(id);
  };

  return (
    <div className="h-[100dvh] h-screen flex flex-col bg-background overflow-hidden">
      <header className="flex items-center justify-between px-3 sm:px-4 py-2.5 border-b border-border bg-card/90 backdrop-blur sticky top-0 z-10 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0 text-white font-extrabold shadow-soft" aria-hidden="true">α</div>
          <div className="min-w-0">
            <div className="font-bold leading-none text-sm sm:text-base truncate">Alpha Study</div>
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate mt-0.5">Calm steps to 398 — one thing at a time</div>
          </div>
          {activeMission && activeMission.steps && (
            <Badge variant="outline" className="hidden sm:inline-flex text-indigo-700 border-indigo-200 bg-indigo-50">
              Mission · {Math.min((activeMission.current_step || 0) + 1, activeMission.steps.length)}/{activeMission.steps.length}
            </Badge>
          )}
        </div>
        {/* Desktop top nav — same 5 destinations as the mobile bottom bar */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main">
          {navItems.map(({ id, label, Icon }) => (
            <button key={id} type="button" onClick={() => goNav(id)} aria-current={navActive === id ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full text-sm font-semibold transition ${navActive === id ? "bg-primary text-white shadow-soft" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-0.5 md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setTtsOn((v) => !v)} title="Toggle Alpha's voice" aria-label="Toggle Alpha's voice">
            {ttsOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setHistoryOpen(true)} title="History" aria-label="History">
            <History className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {!activePortal && !toolbox && <StudyHud records={learningRecords} dueCount={dueReviews.length} />}
      {!activePortal && !toolbox && !loading && (
        <DailyMission
          records={learningRecords}
          dueReviews={dueReviews}
          onLaunchStep={(step) => handleAction(stepAction(step, seenQuestionsOf(learningRecords)))}
        />
      )}

      <div className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {activePortal ? (
            <motion.div
              key={`portal-${activePortal.launchKey || activePortal.type}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="absolute inset-0 overflow-y-auto"
            >
              <PortalRouter portal={activePortal} onComplete={handlePortalComplete} onExit={handlePortalExit} />
            </motion.div>
          ) : toolbox ? (
            <motion.div
              key={`toolbox-${toolbox}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 overflow-y-auto overscroll-contain"
            >
              <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3 pb-6">
                <div className="flex items-center gap-2 mb-3">
                  <button type="button" onClick={() => setToolbox(null)} aria-label="Back to Home"
                    className="inline-flex items-center justify-center h-11 w-11 rounded-full border border-border bg-card shadow-soft hover:bg-accent transition">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-bold">{toolboxTitles[toolbox] || "Study tools"}</h2>
                </div>
                {toolbox === "journey" && <SyllabusJourney records={learningRecords} track={track} onTrackChange={changeTrack} subject={journeySubject} onSubjectChange={changeJourneySubject} onLaunchStep={launchStep} />}
                {toolbox === "plan" && <StudyPlanCard records={learningRecords} dueReviews={dueReviews} mistakes={learningMistakes} onLaunchStep={launchStep} />}
                {toolbox === "mistakes" && <MistakeBook mistakes={learningMistakes} onRetry={launchStep} />}
                {toolbox === "map" && <MasteryHeatmap records={learningRecords} exam={track} onLaunchStep={launchStep} />}
                {toolbox === "challenge" && <ChallengeCard records={learningRecords} exam={track} onLaunchStep={launchStep} challengerName={user?.email?.split("@")[0]} />}
                {toolbox === "league" && <LeagueCard />}
                {toolbox === "share" && <ShareReportCard records={learningRecords} name={user?.email?.split("@")[0]} mockTrend={mockTrendFromHistory(loadMockHistory())} />}
                {toolbox === "reading" && <A11yToggle />}
                {toolbox === "practice" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button type="button" onClick={() => handleAction({ ...speedDrillAction(learningRecords), exam: track })}
                      className="text-left rounded-3xl border border-border bg-card shadow-soft p-5 hover:border-indigo-300 active:scale-[0.99] transition">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-primary"><Gauge className="w-5 h-5" /></span>
                      <span className="mt-3 block font-bold">Speed drill</span>
                      <span className="mt-1 block text-sm text-muted-foreground">Timed objective practice — train real CBT pace, about 40 seconds a question.</span>
                    </button>
                    <button type="button" onClick={() => handleAction(mockExamAction(learningRecords))}
                      className="text-left rounded-3xl border border-border bg-card shadow-soft p-5 hover:border-indigo-300 active:scale-[0.99] transition">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Timer className="w-5 h-5" /></span>
                      <span className="mt-3 block font-bold">Full CBT mock</span>
                      <span className="mt-1 block text-sm text-muted-foreground">180 questions, 120 minutes, scored /400 — the real UTME before the real UTME.</span>
                    </button>
                  </div>
                )}
                {toolbox === "more" && (
                  <div className="grid grid-cols-2 gap-3">
                    {moreTiles.map(({ id, label, desc, Icon }) => (
                      <button key={id} type="button" onClick={() => setToolbox(id)}
                        className="text-left rounded-3xl border border-border bg-card shadow-soft p-4 min-h-24 hover:border-indigo-300 active:scale-[0.99] transition">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-primary"><Icon className="w-5 h-5" /></span>
                        <span className="mt-2.5 block font-bold text-sm">{label}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground leading-snug">{desc}</span>
                      </button>
                    ))}
                    <Link to="/notes" className="rounded-3xl border border-border bg-card shadow-soft p-4 min-h-24 hover:border-indigo-300 active:scale-[0.99] transition">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-primary"><Notebook className="w-5 h-5" /></span>
                      <span className="mt-2.5 block font-bold text-sm">My notes</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground leading-snug">Everything you saved while learning.</span>
                    </Link>
                    <button type="button" onClick={() => setHistoryOpen(true)}
                      className="text-left rounded-3xl border border-border bg-card shadow-soft p-4 min-h-24 hover:border-indigo-300 active:scale-[0.99] transition">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-primary"><History className="w-5 h-5" /></span>
                      <span className="mt-2.5 block font-bold text-sm">History</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground leading-snug">Past conversations with Alpha.</span>
                    </button>
                    <button type="button" onClick={() => setTtsOn((v) => !v)}
                      className="text-left rounded-3xl border border-border bg-card shadow-soft p-4 min-h-24 hover:border-indigo-300 active:scale-[0.99] transition">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-primary">{ttsOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}</span>
                      <span className="mt-2.5 block font-bold text-sm">Alpha's voice {ttsOn ? "on" : "off"}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground leading-snug">Tap to turn spoken replies {ttsOn ? "off" : "on"}.</span>
                    </button>
                    <button type="button" onClick={handleLogout}
                      className="text-left rounded-3xl border border-border bg-card shadow-soft p-4 min-h-24 hover:border-rose-300 active:scale-[0.99] transition">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-700"><LogOut className="w-5 h-5" /></span>
                      <span className="mt-2.5 block font-bold text-sm">Log out</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground leading-snug">Your progress stays saved to your account.</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 flex flex-col"
            >
              <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
                <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
                  {loading ? (
                    <div className="text-center text-muted-foreground">Loading…</div>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} ref={(el) => { messageRefs.current[m.id] = el; }}>
                        <ChatMessage
                          message={m}
                          onAction={handleAction}
                          onSaveNote={handleSaveNote}
                          noteSaved={m.note_offer ? savedNoteKeys.has(noteKeyOf(m.note_offer)) : false}
                        />
                      </div>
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

      {!activePortal && (
        <nav className="md:hidden shrink-0 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]" aria-label="Main">
          <div className="grid grid-cols-5">
            {navItems.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => goNav(id)} aria-current={navActive === id ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${navActive === id ? "text-primary" : "text-muted-foreground"}`}>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${navActive === id ? "bg-indigo-100" : ""}`}>
                  <Icon className="w-5 h-5" />
                </span>
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="w-[85vw] max-w-[320px] sm:max-w-sm p-0 flex flex-col">
          <SheetHeader className="p-4 border-b text-left shrink-0">
            <SheetTitle className="flex items-center gap-2 text-base"><History className="w-4 h-4" /> History</SheetTitle>
            <SheetDescription className="text-xs">Your conversations and notes</SheetDescription>
          </SheetHeader>
          <div className="flex gap-2 p-3 border-b">
            <Button size="sm" className="flex-1" onClick={handleNewChat}><Plus className="w-4 h-4 mr-1" /> New chat</Button>
            <Button size="sm" variant="outline" onClick={handleClearHistory} title="Clear history (device + account when signed in to the server)"><Trash2 className="w-4 h-4 mr-1" /> Clear</Button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {messages.length === 0 ? <div className="text-sm text-muted-foreground p-4 text-center">No history yet</div> : messages.slice(-30).reverse().map((m) => (
              <button key={m.id} type="button" className="w-full text-left rounded-lg border p-3 text-sm hover:bg-muted/50 cursor-pointer" onClick={() => jumpToMessage(m.id)} title="Jump to this message">
                <div className="text-xs text-muted-foreground mb-1">{m.role === 'user' ? 'You' : 'Alpha'} · {new Date(m.createdAt).toLocaleTimeString()}</div>
                <div className="line-clamp-2 text-xs leading-relaxed">{typeof m.content === 'string' ? m.content.slice(0, 120) : JSON.stringify(m.content).slice(0, 120)}</div>
              </button>
            ))}
          </div>
          <div className="p-3 border-t space-y-2">
            <Link to="/notes" onClick={() => setHistoryOpen(false)} className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline min-h-11"><Notebook className="w-4 h-4" /> View all notes</Link>
            <button type="button" onClick={handleLogout} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <LogOut className="w-4 h-4" /> Log out
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
