import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { GraduationCap, Home as HomeIcon, Map, Wrench } from "lucide-react";
import Welcome from "@/components/game/Welcome";
import Onboarding from "@/components/game/Onboarding";
import Diagnostic from "@/components/game/Diagnostic";
import Diagnosis from "@/components/game/Diagnosis";
import Roadmap from "@/components/game/Roadmap";
import TopicPath, { topicState } from "@/components/game/TopicPath";
import SubtopicList from "@/components/game/SubtopicList";
import GateQuiz from "@/components/game/GateQuiz";
import Relearn from "@/components/game/Relearn";
import FinalExam from "@/components/game/FinalExam";
import Results from "@/components/game/Results";
import ContinueHome from "@/components/game/ContinueHome";
import ToolsMenu from "@/components/game/ToolsMenu";
import { findCurrentNode, formatProgressPct, gateKey, loadProfile, overallExact, saveProfile } from "@/components/game/shared";
import PortalRouter from "@/components/portals/PortalRouter";
import ChatMessage from "@/components/alpha/ChatMessage";
import ChatInput from "@/components/alpha/ChatInput";
import { buildJourney } from "@/lib/journey";
import {
  loadLearningState, recordAttempt, markLearningStarted, buildMemorySummary,
} from "@/lib/learning";
import { getAlphaResponse, isAllowedPortalAction } from "@/lib/alphaEngine";
import { celebrate, funSummary } from "@/lib/fun";
import { loadStudySettings, saveStudySettings } from "@/lib/studyPlan";
import { db } from "@/api/alphaClient";
import { hasApi } from "@/lib/apiConfig";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "@/components/ui/use-toast";

const learningOpts = async () => ({ db: (await hasApi()) ? db : null });
const STORAGE_KEY = "alpha_conversation";
const DEFAULT_WAEC = ["Use of English", "Mathematics", "Physics", "Chemistry", "Biology", "Economics", "Government", "Geography"];
const DEFAULT_JAMB = ["Use of English", "Mathematics", "Physics", "Chemistry"];

/**
 * Alpha Study game shell: one linear 0 → 100 path
 * (Welcome → Onboarding → Diagnostic → Diagnosis → Roadmap → Topics →
 * Subtopics → Gate quiz / Relearn → Final → Results/Certificate),
 * with Continue home + nested Tools for returning students.
 * Existing records/portals/auth flows are preserved; onboarding never
 * wipes progress.
 */
export default function Home() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [screen, setScreen] = useState("continue");
  const [profile, setProfile] = useState(() => loadProfile());
  const [records, setRecords] = useState([]);
  const [mistakes, setMistakes] = useState([]);
  const [dueReviews, setDueReviews] = useState([]);
  const [activePortal, setActivePortal] = useState(null);
  const [sel, setSel] = useState(null); // { journey, topic, node }
  const [gateFail, setGateFail] = useState(null);
  const [finalResult, setFinalResult] = useState(null);
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
  });
  const [thinking, setThinking] = useState(false);
  const finalQa = useRef(new URLSearchParams(window.location.search).get("final") === "1");
  const scrollRef = useRef(null);
  // Every screen/portal change starts at the top (QA: diagnostic result
  // and other screens opened scrolled mid-page under the header).
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [screen, activePortal?.launchKey]);

  const updateProfile = useCallback((patch) => {
    setProfile((cur) => {
      const next = { ...(cur || {}), ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  // ── Load learning state (API truth, cache fallback — as before) ────
  useEffect(() => {
    (async () => {
      const state = await loadLearningState(await learningOpts())
        .catch(() => ({ records: [], mistakes: [], dueReviews: [] }));
      setRecords(state.records || []);
      setMistakes(state.mistakes || []);
      setDueReviews(state.dueReviews || []);
      const p = loadProfile();
      setProfile(p);
      if (p?.finalResult) setFinalResult(p.finalResult);
      const hasRecords = (state.records || []).length > 0;
      if (finalQa.current && (p?.onboarded || hasRecords)) setScreen("final");
      else if (p?.onboarded && p?.diagnostic && !p?.roadmapSeen) setScreen("roadmap");
      else if (p?.onboarded && p?.diagnostic) setScreen("continue");
      else if (p?.onboarded) setScreen("diagnostic");
      else if (hasRecords) setScreen("continue"); // existing user: never forced/wiped
      else setScreen("welcome");
      setLoading(false);
    })();
  }, []);

  const exam = profile?.pathExam || profile?.exam || loadStudySettings().track || "WAEC";
  // Header only names a path once the student has actually chosen an
  // exam (onboarding/roadmap); before that it is just the journey —
  // the study-settings default must not claim "JAMB path" pre-choice.
  const chosenExam = profile?.pathExam || profile?.exam || (records.length ? exam : null);
  const subjects = profile?.subjects?.length
    ? profile.subjects
    : (exam === "JAMB" ? DEFAULT_JAMB : DEFAULT_WAEC);
  const journeys = useMemo(
    () => subjects.map((subject) => buildJourney(records, { exam, subject })),
    [records, exam, subjects.join("|")], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const gatesPassed = profile?.gatesPassed || {};
  const overall = overallExact(journeys, gatesPassed);
  const allTopicsComplete = journeys.some((j) => j.topics?.length)
    && journeys.every((j) => (j.topics || []).every((t) => topicState(t, j, gatesPassed).complete));
  const finalUnlocked = overall >= 90 || allTopicsComplete || finalQa.current;
  const fun = useMemo(() => funSummary(records), [records]);

  // Same helper/order as SubtopicList's "Now" — Continue must point at
  // the actual next subtopic, not a later journey-"available" node.
  const current = useMemo(() => findCurrentNode(journeys, gatesPassed), [journeys, gatesPassed]);

  const roadmapTotals = useMemo(() => {
    if (screen !== "roadmap") return {};
    const totalFor = (track, subs) => subs.reduce(
      (a, s) => a + (buildJourney(records, { exam: track, subject: s }).totals?.total || 0), 0);
    return {
      WAEC: totalFor("WAEC", profile?.exam === "WAEC" && profile?.subjects?.length ? profile.subjects : DEFAULT_WAEC),
      JAMB: totalFor("JAMB", profile?.exam === "JAMB" && profile?.subjects?.length ? profile.subjects : DEFAULT_JAMB),
    };
  }, [screen, records, profile]);

  // ── Portal plumbing (preserved from the previous Home) ─────────────
  const launchPortal = useCallback((action) => {
    const sessionId = String(Date.now());
    setActivePortal({ type: action.portal, config: action, sessionId, launchKey: sessionId });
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
  }, []);

  const persistPortalResult = useCallback(({ cfg, portalType, result, sessionId }) => {
    const run = (async () => {
      let outcome = null;
      const opts = await learningOpts();
      if (result.learned && cfg.concept) {
        await markLearningStarted(cfg, opts).catch(() => {});
      } else if (!result.aborted && result.evidence_recorded) {
        const state = await loadLearningState(opts).catch(() => null);
        if (state) {
          setRecords(state.records); setMistakes(state.mistakes || []); setDueReviews(state.dueReviews);
          outcome = { records: state.records };
        }
      } else if (!result.aborted && cfg.concept && (result.total || 0) > 0 && portalType !== "flashcards") {
        outcome = await recordAttempt(cfg, result, { ...opts, portalType });
        setRecords(outcome.records);
        if (outcome.mistakes) setMistakes(outcome.mistakes);
        setDueReviews(outcome.dueReviews);
        if (opts.db && outcome.persisted !== "api") {
          toast({ title: "Saved on this device", description: "Couldn't reach the server — your result is kept locally and will sync later." });
        }
      }
      if (sessionId && await hasApi()) {
        await db.entities.PortalSession.update(sessionId, { status: "completed", result })
          .catch((e) => console.warn("PortalSession update failed:", e?.message));
      }
      return outcome;
    })();
    run.catch((e) => {
      console.error("Portal persistence failed:", e);
      toast({ title: "Result kept on this device", description: "Saving hit a snag — your score is still exact.", variant: "destructive" });
    });
    return run;
  }, []);

  const lessonAction = (journey, topic, node, stage = "lesson") => ({
    type: "portal", portal: "lesson", concept: node.name, subject: journey.subject,
    exam: journey.exam, question_count: 3, difficulty: "beginner", assessmentMode: "lesson",
    title: `${stage === "relearn" ? "Relearn" : "Lesson"} — ${node.name}`, cta: "Start lesson",
    gameFlow: { stage, subject: journey.subject, topic: topic?.name, concept: node.name },
    journey: { exam: journey.exam, subject: journey.subject, conceptId: node.id, stage: "lesson", format: node.format },
  });
  const practiceAction = (journey, topic, node) => ({
    type: "portal", portal: "practice", concept: node.name, subject: journey.subject,
    exam: journey.exam, question_count: 5, difficulty: "intermediate", assessmentMode: "practice",
    title: `Practice — ${node.name}`, cta: "Start practice",
    gameFlow: { stage: "practice", subject: journey.subject, topic: topic?.name, concept: node.name },
    journey: { exam: journey.exam, subject: journey.subject, conceptId: node.id, stage: "practice", format: node.format },
  });

  const startNode = ({ journey, topic, node }) => {
    setSel({ journey, topic, node });
    launchPortal(lessonAction(journey, topic, node));
  };

  const handlePortalComplete = async (result) => {
    const portal = activePortal;
    if (!portal) return;
    const cfg = portal.config;
    const stage = cfg.gameFlow?.stage;
    setActivePortal(null);
    persistPortalResult({ cfg, portalType: portal.type, result, sessionId: portal.sessionId });
    if (result.aborted) {
      toast({ title: "Stopped", description: "Nothing was marked as learned. Your path is waiting." });
      setScreen(sel ? "subtopics" : "continue");
      return;
    }
    if (stage === "lesson" && sel) {
      toast({ title: `Lesson done — ${cfg.concept}`, description: "Now practise it, then pass the gate." });
      launchPortal(practiceAction(sel.journey, sel.topic, sel.node));
      return;
    }
    if (stage === "practice" && sel) {
      toast({ title: `Practice: ${result.correct ?? 0}/${result.total} (${result.score}%)`, description: "Gate quiz time — 70%+ unlocks the next subtopic." });
      setScreen("gate");
      return;
    }
    if (stage === "relearn" && sel) {
      toast({ title: "Relearned", description: "Retake the gate — you've got this." });
      setScreen("gate");
      return;
    }
    if (result.total > 0) {
      toast({ title: `${cfg.concept || cfg.title || portal.type}: ${result.correct ?? 0}/${result.total} (${result.score}%)`, description: "Result recorded." });
      if ((result.score || 0) >= 80) celebrate("session");
    } else if (result.learned) {
      toast({ title: `Lesson done — ${cfg.concept}`, description: "Nice work." });
    }
    setScreen("tools");
  };
  const handlePortalExit = () => {
    const sessionId = activePortal?.sessionId;
    const stage = activePortal?.config?.gameFlow?.stage;
    setActivePortal(null);
    if (sessionId) {
      hasApi().then((api) => api && db.entities.PortalSession.update(sessionId, { status: "abandoned" })).catch(() => {});
    }
    setScreen(stage && sel ? "subtopics" : screen === "tools" ? "tools" : "continue");
  };

  // ── Gate result: evidence always recorded; pass unlocks next ───────
  const handleGateResult = (outcome) => {
    const { journey, node } = sel;
    const cfg = {
      exam: journey.exam, subject: journey.subject, concept: node.name,
      portal: "quiz", duration_minutes: 5, assessmentMode: "quiz",
    };
    const result = {
      correct: outcome.correct, total: outcome.total, score: outcome.pct, timed: true,
      mistakes: outcome.rows.filter((r) => !r.isCorrect).map((r) => ({
        question: r.question,
        student: r.student != null ? r.question.options[r.student] : "",
        correct: r.question.options[r.question.correct_index],
      })),
      questions: outcome.rows.map((r) => ({ ...r.question, isCorrect: r.isCorrect, student: r.student })),
      question_ids: outcome.questions.map((q) => q.id),
    };
    persistPortalResult({ cfg, portalType: "quiz", result, sessionId: null });
    if (outcome.passed) {
      updateProfile({ gatesPassed: { ...gatesPassed, [gateKey(journey.exam, journey.subject, node.name)]: true } });
      celebrate("levelup");
      toast({
        title: `Gate passed — ${outcome.correct}/${outcome.total} (${outcome.pct}%) 🎉`,
        description: "Next subtopic unlocked. Keep climbing!",
      });
      setGateFail(null);
      setScreen("subtopics");
    } else {
      setGateFail(outcome);
      setScreen("relearn");
    }
  };

  // ── Tools launchers ────────────────────────────────────────────────
  const seenQuestions = useMemo(
    () => [...new Set(records.flatMap((r) => r.seen_questions || []))].slice(-2000), [records]);
  const launchFlashcards = useCallback(() => launchPortal({
    type: "portal", portal: "flashcards", exam, records, mistakes,
    examDate: loadStudySettings().examDate || undefined, title: "Flashcards",
  }), [launchPortal, exam, records, mistakes]);
  const launchStep = (step) => {
    if (!step) return;
    if (step.kind === "flashcards") return launchFlashcards();
    if (step.kind === "speed" || step.challenge) {
      return launchPortal({
        type: "portal", portal: "speed_drill", exam: step.exam || exam,
        subject: step.subject, concept: step.concept, seenQuestions,
        question_count: step.challenge?.count || step.question_count || 10,
        challenge: step.challenge || null, title: "Speed drill",
      });
    }
    const kind = step.kind === "learn" ? "lesson" : step.kind || "practice";
    if (kind === "lesson") {
      return launchPortal({
        type: "portal", portal: "lesson", concept: step.concept, subject: step.subject,
        exam: step.exam || exam, question_count: 3, difficulty: "beginner",
        assessmentMode: "lesson", title: `Lesson — ${step.concept}`,
        journey: step.journey || null,
      });
    }
    return launchPortal({
      type: "portal", portal: kind, concept: step.concept, subject: step.subject,
      exam: step.exam || exam, question_count: kind === "mastery_check" ? 20 : 8,
      difficulty: kind === "mastery_check" ? "advanced" : "intermediate",
      assessmentMode: kind, seenQuestions, journey: step.journey || null,
      title: `${kind.replace(/_/g, " ")} — ${step.concept}`,
    });
  };
  const launchMock = () => launchPortal({
    type: "portal", portal: "mock_exam", exam: "JAMB",
    subjects: DEFAULT_JAMB, seenQuestions, title: "Full CBT mock exam",
  });
  const launchDrill = () => launchPortal({
    type: "portal", portal: "speed_drill", exam, seenQuestions, title: "Speed drill",
  });

  // ── Ask Alpha chat (nested in Tools; conversation preserved) ───────
  const pushMessage = (msg) => setMessages((m) => {
    const next = [...m, msg].slice(-100);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const sendChat = async (text) => {
    pushMessage({ id: String(Date.now()), role: "user", content: text, createdAt: new Date().toISOString() });
    setThinking(true);
    try {
      const res = await getAlphaResponse({
        userMessage: text,
        history: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        memorySummary: buildMemorySummary({ records, mistakes }, dueReviews),
        attachments: [],
      });
      let action = null;
      if (res?.action && isAllowedPortalAction(res.action)) {
        const cfg = res.action_config || {};
        action = typeof res.action === "object" ? res.action : {
          type: "portal", portal: res.action,
          concept: cfg.concept || cfg.subject || "Mathematics",
          subject: cfg.subject || cfg.concept || "Mathematics",
          exam: cfg.exam || exam, question_count: cfg.count || cfg.question_count || 8,
          difficulty: cfg.difficulty || "intermediate",
          title: cfg.title || `${res.action.replace(/_/g, " ")} — ${cfg.concept || ""}`,
        };
      }
      pushMessage({
        id: String(Date.now() + 1), role: "alpha",
        content: res?.reply || "I'm here — tell me what you'd like to learn.",
        createdAt: new Date().toISOString(), action,
        note_offer: res?.note_offer ? { content: res.reply, title: res.action_config?.concept || "Alpha note", concept: res.action_config?.concept } : null,
      });
    } catch (e) {
      pushMessage({
        id: String(Date.now() + 1), role: "alpha",
        content: `I hit a snag: ${e.message || "could not reach Alpha AI"}. Your path still works — keep climbing.`,
        createdAt: new Date().toISOString(),
      });
    } finally { setThinking(false); }
  };
  const saveNote = (note) => {
    const o = typeof note === "string" ? { title: "Alpha note", content: note, concept: "General" } : (note || {});
    try {
      const notes = JSON.parse(localStorage.getItem("alpha_notes") || "[]");
      notes.push({ id: String(Date.now()), title: o.title || "Note", content: o.content || "", concept: o.concept || "General", createdAt: new Date().toISOString() });
      localStorage.setItem("alpha_notes", JSON.stringify(notes));
      toast({ title: "Saved to My Notes" });
    } catch { toast({ title: "Could not save note", variant: "destructive" }); }
    hasApi().then((api) => api && db.entities.Note.create({ title: o.title || "Note", content: o.content || "", concept: o.concept || "General" })).catch(() => {});
  };
  const chatPanel = (
    <div className="game-card flex max-h-[70dvh] flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-gray-400">Hi, I&apos;m <strong className="text-white">Alpha</strong> — ask me anything about your subjects, or say a topic and I&apos;ll teach it.</p>
        )}
        {messages.slice(-30).map((m) => (
          <ChatMessage key={m.id} message={m}
            onAction={(action) => action?.portal && launchPortal(action)}
            onSaveNote={saveNote} noteSaved={false} />
        ))}
        {thinking && <p className="text-sm text-gray-400" role="status">Alpha is thinking…</p>}
      </div>
      <div className="border-t border-white/5">
        <ChatInput onSend={sendChat} thinking={thinking} />
      </div>
    </div>
  );

  const userName = user?.["name"] || user?.["full_name"] || user?.email?.split("@")[0] || "";
  const nav = [
    { id: "continue", label: "Home", Icon: HomeIcon },
    { id: "path", label: "My Path", Icon: Map },
    { id: "tools", label: "Tools", Icon: Wrench },
  ];
  const navActive = ["path", "subtopics", "gate", "relearn"].includes(screen)
    ? "path" : screen === "tools" ? "tools" : "continue";
  const inFlow = ["welcome", "onboarding", "diagnostic", "diagnosis", "roadmap"].includes(screen);

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#0B1210]">
        <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-game-gradient text-2xl font-extrabold text-white" aria-hidden="true">α</span>
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/10 border-t-emerald-500" role="status" aria-label="Loading Alpha Study" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-[#0B1210] text-white">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-[#0B1210]/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-game-gradient text-white" aria-hidden="true">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold leading-none">Alpha Study</p>
            <p className="mt-0.5 truncate text-xs text-gray-400">
              {chosenExam ? `0 → 100 · ${chosenExam} path · ${formatProgressPct(overall)}%` : "0 → 100 journey"}
            </p>
          </div>
          {!inFlow && (
            <nav className="hidden gap-1 md:flex" aria-label="Main">
              {nav.map(({ id, label, Icon }) => (
                <button key={id} type="button" onClick={() => setScreen(id)}
                  aria-current={navActive === id ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition ${navActive === id ? "bg-game-gradient text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />{label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {activePortal ? (
            <motion.div key={`portal-${activePortal.launchKey}`}
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.24, ease: "easeOut" }} ref={scrollRef} data-game-scroll
              className="absolute inset-0 overflow-y-auto">
              <PortalRouter portal={activePortal} onComplete={handlePortalComplete} onExit={handlePortalExit} />
            </motion.div>
          ) : (
            <motion.div key={screen}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              ref={scrollRef} data-game-scroll
              className="absolute inset-0 overflow-y-auto overscroll-contain">
              <div className="mx-auto max-w-3xl px-4 py-6 pb-10">
                {screen === "welcome" && <Welcome onStart={() => setScreen("onboarding")} onLogin={() => setScreen("continue")} />}
                {screen === "onboarding" && (
                  <Onboarding initial={profile}
                    onBack={() => setScreen(records.length ? "continue" : "welcome")}
                    onDone={(p) => {
                      updateProfile({ ...p, roadmapSeen: false });
                      saveStudySettings({ ...loadStudySettings(), track: p.exam, subjects: p.subjects });
                      setScreen("diagnostic");
                    }} />
                )}
                {screen === "diagnostic" && (
                  <Diagnostic profile={profile} onBack={() => setScreen("onboarding")}
                    onDone={(diagnostic) => { updateProfile({ diagnostic }); setScreen("diagnosis"); }} />
                )}
                {screen === "diagnosis" && (
                  <Diagnosis profile={profile} onBack={() => setScreen("diagnostic")}
                    onRoadmap={() => setScreen("roadmap")} />
                )}
                {screen === "roadmap" && (
                  <Roadmap profile={profile} overall={overall} totals={roadmapTotals}
                    onBack={() => setScreen("diagnosis")}
                    onChoose={(path) => {
                      updateProfile({ pathChosen: path, roadmapSeen: true });
                      saveStudySettings({ ...loadStudySettings(), track: path });
                      setScreen("path");
                    }} />
                )}
                {screen === "continue" && (
                  <ContinueHome name={userName} profile={profile} overall={overall}
                    current={current} xp={fun.xp} streak={fun.streak?.streak || 0}
                    finalUnlocked={finalUnlocked}
                    needsOnboarding={!profile?.onboarded && records.length > 0}
                    onContinue={startNode}
                    onPath={() => setScreen("path")}
                    onTools={() => setScreen("tools")}
                    onFinal={() => setScreen("final")}
                    onOnboarding={() => setScreen("onboarding")} />
                )}
                {screen === "path" && (
                  <TopicPath journeys={journeys} gatesPassed={gatesPassed} overall={overall}
                    onBack={() => setScreen("continue")}
                    onOpenTopic={(journey, topic) => { setSel({ journey, topic, node: null }); setScreen("subtopics"); }} />
                )}
                {screen === "subtopics" && sel && (
                  <SubtopicList journey={sel.journey} topic={sel.topic} gatesPassed={gatesPassed}
                    onBack={() => setScreen("path")}
                    onStart={(node) => startNode({ journey: sel.journey, topic: sel.topic, node })}
                    onGate={(node) => { setSel({ ...sel, node }); setScreen("gate"); }} />
                )}
                {screen === "gate" && sel?.node && (
                  <GateQuiz journey={sel.journey} topic={sel.topic} node={sel.node}
                    onBack={() => setScreen("subtopics")}
                    onLesson={(node) => startNode({ journey: sel.journey, topic: sel.topic, node })}
                    onResult={handleGateResult} />
                )}
                {screen === "relearn" && sel?.node && gateFail && (
                  <Relearn node={sel.node} topic={sel.topic} result={gateFail}
                    onBack={() => setScreen("subtopics")}
                    onRelearn={() => launchPortal(lessonAction(sel.journey, sel.topic, sel.node, "relearn"))} />
                )}
                {screen === "final" && (
                  <FinalExam profile={{ ...profile, subjects, pathExam: exam }}
                    onBack={() => setScreen("continue")}
                    onDone={(result) => {
                      setFinalResult(result);
                      updateProfile({ finalResult: result });
                      setScreen("results");
                    }} />
                )}
                {screen === "results" && finalResult && (
                  <Results profile={profile} result={finalResult} name={userName}
                    onHome={() => setScreen("continue")}
                    onRetake={() => setScreen("final")} />
                )}
                {screen === "tools" && (
                  <ToolsMenu records={records} mistakes={mistakes} dueReviews={dueReviews}
                    exam={exam} userName={userName} overall={overall}
                    finalUnlocked={finalUnlocked}
                    onLaunchStep={launchStep}
                    onFlashcards={launchFlashcards} onMock={launchMock} onDrill={launchDrill}
                    onFinal={() => setScreen("final")}
                    onLogout={() => { logout(); navigate("/login"); }}
                    chatPanel={chatPanel} />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {!activePortal && !inFlow && (
        <nav className="shrink-0 border-t border-white/5 bg-[#101915] pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
          <div className="grid grid-cols-3">
            {nav.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => setScreen(id)}
                aria-current={navActive === id ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold transition ${navActive === id ? "text-emerald-400" : "text-gray-400"}`}>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${navActive === id ? "bg-emerald-600/20" : ""}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
